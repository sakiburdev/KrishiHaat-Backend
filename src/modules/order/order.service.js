import { Order } from "./order.model.js";
import { Batch } from "../batch/batch.model.js";
import { stripe } from "../../lib/stripe.js";
import { env } from "../../config/env.js";
import { AppError } from "../../lib/http-error.js";
import {
  BATCH_STATUS,
  DISTRICTS,
  ORDER_STATUS,
  ORDER_STATUS_LIST,
  PAYMENT_STATUS,
} from "../../lib/constants.js";
import { generateTranId, isObjectId, roundMoney } from "../../lib/helpers.js";
import { isHarvestPassed } from "../../lib/dates.js";

const PHONE_PATTERN = /^01[3-9]\d{8}$/;
const MIN_STRIPE_CENTS = 50;
const STRIPE_SESSION_MINUTES = 31;
const STALE_PENDING_MINUTES = 35;

const text = (value) => (typeof value === "string" ? value.trim() : "");

const markStalePendingAsFailed = (buyerEmail) =>
  Order.updateMany(
    {
      buyerEmail,
      status: ORDER_STATUS.PENDING,
      createdAt: {
        $lt: new Date(Date.now() - STALE_PENDING_MINUTES * 60 * 1000),
      },
    },
    { $set: { status: ORDER_STATUS.FAILED } },
  );

// Create an order and start the payment
const create = async (buyer, body) => {
  if (!isObjectId(body?.batchId)) return { status: "not_found" };

  const batch = await Batch.findById(body.batchId).lean();
  if (!batch) return { status: "not_found" };

  if (
    batch.status !== BATCH_STATUS.OPEN ||
    isHarvestPassed(batch.harvestDate)
  ) {
    return { status: "batch_closed" };
  }
  if (batch.availableKg <= 0) return { status: "sold_out" };

  const errors = {};

  const quantityKg = Number(body.quantityKg);
  if (!Number.isInteger(quantityKg) || quantityKg < 1) {
    errors.quantityKg = "Quantity must be a whole number of kg.";
  } else if (quantityKg < batch.minOrderKg) {
    errors.quantityKg = `Minimum order is ${batch.minOrderKg} kg.`;
  } else if (quantityKg > batch.availableKg) {
    errors.quantityKg = `Only ${batch.availableKg} kg are available.`;
  }

  const buyerPhone = text(body.buyerPhone);
  if (!PHONE_PATTERN.test(buyerPhone)) {
    errors.buyerPhone = "Enter a valid mobile number (example: 01712345678).";
  }

  const deliveryDistrict = text(body.deliveryDistrict);
  if (!DISTRICTS.includes(deliveryDistrict)) {
    errors.deliveryDistrict = "Please select a valid district.";
  }

  const deliveryAddress = text(body.deliveryAddress);
  if (deliveryAddress.length < 5 || deliveryAddress.length > 250) {
    errors.deliveryAddress = "Address must be between 5 and 250 characters.";
  }

  const totalAmount = roundMoney(
    quantityKg * batch.pricePerKg + batch.deliveryCharge,
  );
  const usdAmountCents = Math.round((totalAmount / env.bdtToUsdRate) * 100);

  if (!errors.quantityKg && usdAmountCents < MIN_STRIPE_CENTS) {
    errors.quantityKg =
      "The order total is too small for online payment. Please order a little more.";
  }

  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  const tranId = generateTranId();

  const order = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone,
    deliveryAddress,
    deliveryDistrict,
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: ORDER_STATUS.PENDING,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    tranId,
    usdAmountCents,
  });

  let session;

  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: tranId,
      customer_email: buyer.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: usdAmountCents,
            product_data: {
              name: `${batch.title} (${quantityKg} kg)`,
              description: `Pre-order from ${batch.farmName}. Total BDT ${totalAmount}, including delivery BDT ${batch.deliveryCharge}.`,
            },
          },
        },
      ],
      metadata: { orderId: String(order._id), tranId },
      expires_at: Math.floor(Date.now() / 1000) + STRIPE_SESSION_MINUTES * 60,
      success_url: `${env.serverUrl}/api/payments/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.serverUrl}/api/payments/cancel?tran_id=${tranId}`,
    });
  } catch (error) {
    console.error("Stripe session creation failed:", error.message);
    await Order.updateOne(
      { _id: order._id },
      { $set: { status: ORDER_STATUS.FAILED } },
    );
    throw new AppError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Could not start the payment. Please try again.",
    );
  }

  await Order.updateOne(
    { _id: order._id },
    { $set: { stripeSessionId: session.id } },
  );

  return {
    status: "created",
    orderId: String(order._id),
    tranId,
    checkoutUrl: session.url,
  };
};

// Buyer's own orders
const listMine = async (buyerEmail, status) => {
  await markStalePendingAsFailed(buyerEmail);

  const filter = { buyerEmail };
  if (ORDER_STATUS_LIST.includes(status)) filter.status = status;

  return Order.find(filter).sort({ createdAt: -1 }).lean();
};

const getMine = async (buyerEmail, id) => {
  if (!isObjectId(id)) return { status: "not_found" };

  const order = await Order.findOne({ _id: id, buyerEmail }).lean();
  if (!order) return { status: "not_found" };

  return { status: "ok", order };
};

const statsMine = async (buyerEmail) => {
  const [row] = await Order.aggregate([
    {
      $match: {
        buyerEmail,
        status: { $nin: [ORDER_STATUS.PENDING, ORDER_STATUS.FAILED] },
      },
    },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        activeOrders: {
          $sum: {
            $cond: [
              {
                $in: [
                  "$status",
                  [ORDER_STATUS.CONFIRMED, ORDER_STATUS.DISPATCHED],
                ],
              },
              1,
              0,
            ],
          },
        },
        totalKg: {
          $sum: {
            $cond: [
              { $eq: ["$paymentStatus", PAYMENT_STATUS.PAID] },
              "$quantityKg",
              0,
            ],
          },
        },
        totalSpent: {
          $sum: {
            $cond: [
              { $eq: ["$paymentStatus", PAYMENT_STATUS.PAID] },
              "$totalAmount",
              0,
            ],
          },
        },
      },
    },
  ]);

  return {
    totalOrders: row?.totalOrders ?? 0,
    activeOrders: row?.activeOrders ?? 0,
    totalKg: row?.totalKg ?? 0,
    totalSpent: row?.totalSpent ?? 0,
  };
};

export default { create, listMine, getMine, statsMine };
