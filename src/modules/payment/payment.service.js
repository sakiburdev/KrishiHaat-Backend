import { Payment } from "./payment.model.js";
import { Order } from "../order/order.model.js";
import { Batch } from "../batch/batch.model.js";
import { stripe } from "../../lib/stripe.js";
import { env } from "../../config/env.js";
import {
  BATCH_STATUS,
  ORDER_STATUS,
  PAYMENT_STATUS,
  TRANSACTION_STATUS,
} from "../../lib/constants.js";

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
  return clientLink("/payment/fail", { orderId: order._id });
};

const recordTransaction = (order, status, extra = {}) =>
  Payment.create({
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

const closeOrder = async (order, recordStatus) => {
  const closed = await Order.findOneAndUpdate(
    {
      _id: order._id,
      status: ORDER_STATUS.PENDING,
      paymentStatus: PAYMENT_STATUS.UNPAID,
    },
    { $set: { status: ORDER_STATUS.FAILED } },
  ).lean();

  if (closed) await recordTransaction(order, recordStatus);
};

// Success
const handleSuccess = async (sessionId) => {
  if (typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
    return {
      redirectUrl: clientLink("/payment/fail", { reason: "invalid_session" }),
    };
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent.payment_method"],
  });

  const tranId = session.metadata?.tranId;
  const order = tranId
    ? await Order.findOne({ tranId, stripeSessionId: session.id }).lean()
    : null;

  if (!order) {
    return {
      redirectUrl: clientLink("/payment/fail", { reason: "order_not_found" }),
    };
  }

  if (order.paymentStatus !== PAYMENT_STATUS.UNPAID) {
    return { redirectUrl: resultUrl(order) };
  }

  const failUrl = clientLink("/payment/fail", { orderId: order._id });

  if (session.payment_status !== "paid") {
    await closeOrder(order, TRANSACTION_STATUS.FAILED);
    return { redirectUrl: failUrl };
  }

  const matches =
    session.amount_total === order.usdAmountCents &&
    session.currency === "usd" &&
    session.client_reference_id === order.tranId;

  if (!matches) {
    console.error(
      `Payment mismatch for ${order.tranId}: stripe ${session.amount_total} ${session.currency}, expected ${order.usdAmountCents} usd`,
    );
    await closeOrder(order, TRANSACTION_STATUS.FAILED);
    return { redirectUrl: failUrl };
  }

  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: PAYMENT_STATUS.UNPAID },
    {
      $set: {
        status: ORDER_STATUS.CONFIRMED,
        paymentStatus: PAYMENT_STATUS.PAID,
      },
    },
    { new: true },
  ).lean();

  if (!claimed) {
    const latest = await Order.findById(order._id).lean();
    return { redirectUrl: resultUrl(latest) };
  }

  const paymentMethod = session.payment_intent?.payment_method;
  const cardType = String(
    paymentMethod?.card?.brand || paymentMethod?.type || "",
  ).toUpperCase();

  await recordTransaction(claimed, TRANSACTION_STATUS.VALID, {
    paymentIntentId: session.payment_intent?.id,
    cardType,
  });

  const batch = await Batch.findOneAndUpdate(
    {
      _id: claimed.batchId,
      status: BATCH_STATUS.OPEN,
      availableKg: { $gte: claimed.quantityKg },
    },
    { $inc: { availableKg: -claimed.quantityKg } },
    { new: true },
  );

  if (!batch) {
    const refunded = await Order.findByIdAndUpdate(
      claimed._id,
      {
        $set: {
          status: ORDER_STATUS.CANCELLED,
          paymentStatus: PAYMENT_STATUS.REFUND_PENDING,
        },
      },
      { new: true },
    ).lean();
    return { redirectUrl: resultUrl(refunded) };
  }

  return { redirectUrl: resultUrl(claimed) };
};

// Cancel and fail
const closeByTranId = async (tranId, recordStatus, page) => {
  const order =
    typeof tranId === "string" ? await Order.findOne({ tranId }).lean() : null;

  if (!order) return { redirectUrl: clientLink(page) };

  await closeOrder(order, recordStatus);
  return { redirectUrl: clientLink(page, { orderId: order._id }) };
};

const handleCancel = (tranId) =>
  closeByTranId(tranId, TRANSACTION_STATUS.CANCELLED, "/payment/cancel");

const handleFail = (tranId) =>
  closeByTranId(tranId, TRANSACTION_STATUS.FAILED, "/payment/fail");

// Buyer's payment history
const listMine = (buyerEmail) =>
  Payment.find({ buyerEmail }).sort({ createdAt: -1 }).lean();

export default { handleSuccess, handleCancel, handleFail, listMine };
