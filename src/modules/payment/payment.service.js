import { Payment } from "./payment.model.js";
import { Order } from "../order/order.model.js";
import { Batch } from "../batch/batch.model.js";
import { runTransaction } from "../../config/db.js";
import { verifyPaymentActionToken } from "../../lib/helpers.js";
import { stripe } from "../../lib/stripe.js";
import { env } from "../../config/env.js";
import { AppError } from "../../lib/http-error.js";
import {
  BATCH_STATUS,
  ORDER_STATUS,
  PAYMENT_STATUS,
  TRANSACTION_STATUS,
} from "../../lib/constants.js";

const STALE_PENDING_MINUTES = 35;

const clientLink = (path, params = {}) => {
  const url = new URL(path, env.clientUrl);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, String(value));
  }
  return url.toString();
};

const resultUrl = (order) => {
  if (order.paymentStatus === PAYMENT_STATUS.PAID) {
    return clientLink("/payment/success", { orderId: order._id });
  }
  if (order.paymentStatus === PAYMENT_STATUS.REFUND_PENDING) {
    return clientLink("/payment/success", {
      orderId: order._id,
      result: "refund_pending",
    });
  }
  if (order.status === ORDER_STATUS.CANCELLED) {
    return clientLink("/payment/cancel", { orderId: order._id });
  }
  return clientLink("/payment/fail", { orderId: order._id });
};

const buildPayment = (order, status, extra = {}) => ({
  orderId: order._id,
  batchId: order.batchId,
  tranId: order.tranId,
  stripeSessionId: order.stripeSessionId,
  amount: order.totalAmount,
  currency: "BDT",
  usdAmountCents: order.usdAmountCents,
  exchangeRate: env.bdtToUsdRate,
  status,
  batchTitle: order.batchTitle,
  cropName: order.cropName,
  buyerEmail: order.buyerEmail,
  operatorEmail: order.operatorEmail,
  ...extra,
});

const retrieveSession = async (sessionId) => {
  if (typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
    return null;
  }
  return stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent.payment_method"],
  });
};

const findOrderForSession = (checkoutSession) => {
  const tranId =
    checkoutSession.metadata?.tranId || checkoutSession.client_reference_id;
  if (!tranId) return null;
  return Order.findOne({
    tranId,
    stripeSessionId: checkoutSession.id,
  }).lean();
};

const sessionMatchesOrder = (checkoutSession, order) =>
  checkoutSession.id === order.stripeSessionId &&
  checkoutSession.amount_total === order.usdAmountCents &&
  checkoutSession.currency === "usd" &&
  checkoutSession.client_reference_id === order.tranId &&
  checkoutSession.metadata?.tranId === order.tranId &&
  checkoutSession.metadata?.orderId === String(order._id);

// Close an unpaid pending order and record the failed/cancelled transaction atomically.
const closeOrder = async (order, recordStatus) => {
  const orderStatus =
    recordStatus === TRANSACTION_STATUS.CANCELLED
      ? ORDER_STATUS.CANCELLED
      : ORDER_STATUS.FAILED;

  return runTransaction(async (session) => {
    const closed = await Order.findOneAndUpdate(
      {
        _id: order._id,
        status: ORDER_STATUS.PENDING,
        paymentStatus: PAYMENT_STATUS.UNPAID,
      },
      { $set: { status: orderStatus } },
      { new: true, session },
    ).lean();

    if (!closed) {
      return Order.findById(order._id).session(session).lean();
    }

    await Payment.create([buildPayment(order, recordStatus)], { session });
    return closed;
  });
};

// A Stripe-paid session that fails local validation must never be confirmed or
// treated as an ordinary unpaid failure. Keep the order cancelled with a pending
// refund and record a FAILED payment row with Stripe references for reconciliation.
const holdMismatchedPaidOrder = async (order, checkoutSession) => {
  return runTransaction(async (session) => {
    const held = await Order.findOneAndUpdate(
      {
        _id: order._id,
        status: ORDER_STATUS.PENDING,
        paymentStatus: PAYMENT_STATUS.UNPAID,
      },
      {
        $set: {
          status: ORDER_STATUS.CANCELLED,
          paymentStatus: PAYMENT_STATUS.REFUND_PENDING,
        },
      },
      { new: true, session },
    ).lean();

    if (!held) {
      return Order.findById(order._id).session(session).lean();
    }

    const paymentMethod = checkoutSession.payment_intent?.payment_method;
    const cardType = String(
      paymentMethod?.card?.brand || paymentMethod?.type || "",
    ).toUpperCase();

    await Payment.create(
      [
        buildPayment(held, TRANSACTION_STATUS.FAILED, {
          paymentIntentId: checkoutSession.payment_intent?.id,
          cardType,
        }),
      ],
      { session },
    );

    return held;
  });
};

// Confirm a verified paid Stripe session. All order/payment/stock changes commit together,
// so retries and duplicate webhook events cannot double-record or double-deduct stock.
const settlePaidOrder = async (checkoutSession, order) => {
  try {
    return await runTransaction(async (session) => {
      const current = await Order.findById(order._id).session(session).lean();
      if (!current) return null;
      if (current.paymentStatus !== PAYMENT_STATUS.UNPAID) return current;

      const claimed = await Order.findOneAndUpdate(
        { _id: current._id, paymentStatus: PAYMENT_STATUS.UNPAID },
        {
          $set: {
            status: ORDER_STATUS.CONFIRMED,
            paymentStatus: PAYMENT_STATUS.PAID,
          },
        },
        { new: true, session },
      ).lean();

      if (!claimed) {
        return Order.findById(current._id).session(session).lean();
      }

      const paymentMethod = checkoutSession.payment_intent?.payment_method;
      const cardType = String(
        paymentMethod?.card?.brand || paymentMethod?.type || "",
      ).toUpperCase();

      await Payment.create(
        [
          buildPayment(claimed, TRANSACTION_STATUS.VALID, {
            paymentIntentId: checkoutSession.payment_intent?.id,
            cardType,
          }),
        ],
        { session },
      );

      const batch = await Batch.findOneAndUpdate(
        {
          _id: claimed.batchId,
          status: BATCH_STATUS.OPEN,
          availableKg: { $gte: claimed.quantityKg },
        },
        { $inc: { availableKg: -claimed.quantityKg } },
        { new: true, session },
      ).lean();

      if (!batch) {
        return Order.findByIdAndUpdate(
          claimed._id,
          {
            $set: {
              status: ORDER_STATUS.CANCELLED,
              paymentStatus: PAYMENT_STATUS.REFUND_PENDING,
            },
          },
          { new: true, session },
        ).lean();
      }

      return claimed;
    });
  } catch (error) {
    if (error?.code === 11000) {
      const latest = await Order.findById(order._id).lean();
      if (latest && latest.paymentStatus !== PAYMENT_STATUS.UNPAID) {
        return latest;
      }
    }
    throw error;
  }
};

const reconcilePaidSession = async (checkoutSession) => {
  const order = await findOrderForSession(checkoutSession);
  if (!order) return null;
  if (order.paymentStatus !== PAYMENT_STATUS.UNPAID) return order;
  if (checkoutSession.payment_status !== "paid") return order;

  if (!sessionMatchesOrder(checkoutSession, order)) {
    console.error(
      `Payment mismatch for ${order.tranId}: stripe ${checkoutSession.amount_total} ${checkoutSession.currency}, expected ${order.usdAmountCents} usd`,
    );
    return holdMismatchedPaidOrder(order, checkoutSession);
  }

  return settlePaidOrder(checkoutSession, order);
};

const reconcileUnpaidSession = async (
  checkoutSession,
  recordStatus,
  { allowComplete = false } = {},
) => {
  const order = await findOrderForSession(checkoutSession);
  if (!order) return null;
  if (order.paymentStatus !== PAYMENT_STATUS.UNPAID) return order;

  // A late/out-of-order event must never cancel or fail a session that was actually paid.
  if (checkoutSession.payment_status === "paid") {
    if (!sessionMatchesOrder(checkoutSession, order)) {
      console.error(
        `Payment mismatch for ${order.tranId}: stripe ${checkoutSession.amount_total} ${checkoutSession.currency}, expected ${order.usdAmountCents} usd`,
      );
      return holdMismatchedPaidOrder(order, checkoutSession);
    }
    return settlePaidOrder(checkoutSession, order);
  }

  if (checkoutSession.status === "open") return order;
  if (checkoutSession.status === "complete" && !allowComplete) return order;
  return closeOrder(order, recordStatus);
};

// Expire an open session before closing its order, so a later payment cannot arrive.
const expireAndCloseOrder = async (checkoutSession, order, recordStatus) => {
  if (checkoutSession.status === "open") {
    try {
      await stripe.checkout.sessions.expire(checkoutSession.id);
    } catch (error) {
      // The session may have been paid or expired concurrently; check before closing.
      let latest;
      try {
        latest = await retrieveSession(checkoutSession.id);
      } catch (retryError) {
        console.error(
          `Stripe session re-check failed for ${order.tranId}: ${retryError.message}`,
        );
        return { status: "unverified", order };
      }
      if (latest?.payment_status === "paid") {
        if (sessionMatchesOrder(latest, order)) {
          return { status: "paid", order: await settlePaidOrder(latest, order) };
        }
        return {
          status: "held",
          order: await holdMismatchedPaidOrder(order, latest),
        };
      }
      if (latest?.status !== "expired") {
        console.error(
          `Could not expire Stripe session for ${order.tranId}: ${error.message}`,
        );
        return { status: "unverified", order };
      }
    }
  }

  return { status: "closed", order: await closeOrder(order, recordStatus) };
};

// Success
const handleSuccess = async (sessionId) => {
  const checkoutSession = await retrieveSession(sessionId);
  if (!checkoutSession) {
    return {
      redirectUrl: clientLink("/payment/fail", { reason: "invalid_session" }),
    };
  }

  const order = await findOrderForSession(checkoutSession);
  if (!order) {
    return {
      redirectUrl: clientLink("/payment/fail", { reason: "order_not_found" }),
    };
  }

  if (order.paymentStatus !== PAYMENT_STATUS.UNPAID) {
    return { redirectUrl: resultUrl(order) };
  }

  const failUrl = clientLink("/payment/fail", { orderId: order._id });

  if (checkoutSession.payment_status !== "paid") {
    if (checkoutSession.status === "expired") {
      const latest = await closeOrder(order, TRANSACTION_STATUS.CANCELLED);
      return {
        redirectUrl: latest
          ? resultUrl(latest)
          : clientLink("/payment/cancel", { orderId: order._id }),
      };
    }
    return { redirectUrl: failUrl };
  }

  if (!sessionMatchesOrder(checkoutSession, order)) {
    console.error(
      `Payment mismatch for ${order.tranId}: stripe ${checkoutSession.amount_total} ${checkoutSession.currency}, expected ${order.usdAmountCents} usd`,
    );
    const latest = await holdMismatchedPaidOrder(order, checkoutSession);
    if (latest && latest.paymentStatus !== PAYMENT_STATUS.UNPAID) {
      return { redirectUrl: resultUrl(latest) };
    }
    return { redirectUrl: failUrl };
  }

  const settled = await settlePaidOrder(checkoutSession, order);
  return { redirectUrl: resultUrl(settled ?? order) };
};

// Cancel and fail (always verify with Stripe before changing order/payment state)
const closeByTranId = async (tranId, token, recordStatus, page) => {
  if (typeof tranId !== "string" || !tranId) {
    return { redirectUrl: clientLink(page) };
  }
  if (!verifyPaymentActionToken(tranId, token)) {
    return { redirectUrl: clientLink(page, { reason: "invalid_token" }) };
  }

  const order = await Order.findOne({ tranId }).lean();
  if (!order) return { redirectUrl: clientLink(page) };

  if (order.paymentStatus !== PAYMENT_STATUS.UNPAID) {
    return { redirectUrl: resultUrl(order) };
  }

  if (!order.stripeSessionId) {
    const closed = await closeOrder(order, recordStatus);
    const latest = closed ?? (await Order.findById(order._id).lean());
    if (latest && latest.paymentStatus !== PAYMENT_STATUS.UNPAID) {
      return { redirectUrl: resultUrl(latest) };
    }
    return { redirectUrl: clientLink(page, { orderId: order._id }) };
  }

  let checkoutSession;
  try {
    checkoutSession = await retrieveSession(order.stripeSessionId);
  } catch (error) {
    console.error(
      `Stripe status check failed for ${order.tranId}: ${error.message}`,
    );
    return {
      redirectUrl: clientLink("/payment/fail", {
        orderId: order._id,
        reason: "verify_failed",
      }),
    };
  }

  if (!checkoutSession) {
    return {
      redirectUrl: clientLink("/payment/fail", {
        orderId: order._id,
        reason: "verify_failed",
      }),
    };
  }

  if (checkoutSession.payment_status === "paid") {
    if (!sessionMatchesOrder(checkoutSession, order)) {
      const latest = await holdMismatchedPaidOrder(order, checkoutSession);
      return {
        redirectUrl:
          latest?.paymentStatus !== PAYMENT_STATUS.UNPAID
            ? resultUrl(latest)
            : clientLink("/payment/fail", { orderId: order._id }),
      };
    }
    const settled = await settlePaidOrder(checkoutSession, order);
    return { redirectUrl: resultUrl(settled ?? order) };
  }

  // Async payment methods can complete checkout with payment still processing.
  if (checkoutSession.status === "complete") {
    return { redirectUrl: clientLink(page, { orderId: order._id }) };
  }

  const result = await expireAndCloseOrder(checkoutSession, order, recordStatus);

  if (result.status === "unverified") {
    return {
      redirectUrl: clientLink("/payment/fail", {
        orderId: order._id,
        reason: "verify_failed",
      }),
    };
  }

  const latest = result.order ?? (await Order.findById(order._id).lean());
  if (latest && latest.paymentStatus !== PAYMENT_STATUS.UNPAID) {
    return { redirectUrl: resultUrl(latest) };
  }
  return { redirectUrl: clientLink(page, { orderId: order._id }) };
};

const handleCancel = (tranId, token) =>
  closeByTranId(tranId, token, TRANSACTION_STATUS.CANCELLED, "/payment/cancel");

const handleFail = (tranId, token) =>
  closeByTranId(tranId, token, TRANSACTION_STATUS.FAILED, "/payment/fail");

// Stripe webhook (raw request body must be verified before any JSON parsing)
const handleWebhook = async (payload, signature) => {
  if (!env.stripeWebhookSecret) {
    throw new AppError(
      500,
      "WEBHOOK_NOT_CONFIGURED",
      "Stripe webhook signing secret is not configured.",
    );
  }
  if (!Buffer.isBuffer(payload)) {
    throw new AppError(
      400,
      "INVALID_WEBHOOK",
      "Webhook payload must be the raw request body.",
    );
  }
  if (typeof signature !== "string" || !signature) {
    throw new AppError(
      400,
      "INVALID_SIGNATURE",
      "Missing Stripe webhook signature.",
    );
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      payload,
      signature,
      env.stripeWebhookSecret,
    );
  } catch {
    throw new AppError(
      400,
      "INVALID_SIGNATURE",
      "Invalid Stripe webhook signature.",
    );
  }

  const objectId = event.data?.object?.id;

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      if (!objectId) break;
      const checkoutSession = await retrieveSession(objectId);
      if (checkoutSession) await reconcilePaidSession(checkoutSession);
      break;
    }
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      if (!objectId) break;
      const checkoutSession = await retrieveSession(objectId);
      if (checkoutSession) {
        await reconcileUnpaidSession(
          checkoutSession,
          event.type === "checkout.session.async_payment_failed"
            ? TRANSACTION_STATUS.FAILED
            : TRANSACTION_STATUS.CANCELLED,
          { allowComplete: event.type === "checkout.session.async_payment_failed" },
        );
      }
      break;
    }
    default:
      break;
  }

  return { received: true, type: event.type };
};

// Called when a buyer loads their orders: check Stripe before closing stale pending orders.
const reconcileStalePendingOrders = async (buyerEmail) => {
  const staleBefore = new Date(
    Date.now() - STALE_PENDING_MINUTES * 60 * 1000,
  );
  const staleOrders = await Order.find({
    buyerEmail,
    status: ORDER_STATUS.PENDING,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    createdAt: { $lt: staleBefore },
  })
    .limit(20)
    .lean();

  for (const order of staleOrders) {
    if (!order.stripeSessionId) {
      await closeOrder(order, TRANSACTION_STATUS.CANCELLED);
      continue;
    }

    let checkoutSession;
    try {
      checkoutSession = await retrieveSession(order.stripeSessionId);
    } catch (error) {
      console.error(
        `Stripe lookup failed for stale order ${order.tranId}: ${error.message}`,
      );
      continue;
    }

    if (!checkoutSession) {
      console.error(
        `Stripe session not found for stale order ${order.tranId}`,
      );
      continue;
    }

    if (checkoutSession.payment_status === "paid") {
      if (!sessionMatchesOrder(checkoutSession, order)) {
        await holdMismatchedPaidOrder(order, checkoutSession);
        continue;
      }
      await settlePaidOrder(checkoutSession, order);
      continue;
    }

    if (checkoutSession.status === "complete") continue;

    const result = await expireAndCloseOrder(
      checkoutSession,
      order,
      TRANSACTION_STATUS.CANCELLED,
    );
    if (result.status === "unverified") continue;
  }
};

// Buyer's payment history
const listMine = (buyerEmail) =>
  Payment.find({ buyerEmail }).sort({ createdAt: -1 }).lean();

export default {
  handleSuccess,
  handleCancel,
  handleFail,
  handleWebhook,
  reconcileStalePendingOrders,
  listMine,
};
