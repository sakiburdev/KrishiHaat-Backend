import { Batch } from "./batch.model.js";
import { Order } from "../order/order.model.js";
import { runTransaction } from "../../config/db.js";
import {
  BATCH_STATUS,
  BATCH_STATUS_LIST,
  BATCH_STATUS_TRANSITIONS,
  ORDER_STATUS,
  PAYMENT_STATUS,
} from "../../lib/constants.js";
import { isObjectId } from "../../lib/helpers.js";

const ORDER_CHANGES = {
  [BATCH_STATUS.DISPATCHED]: {
    from: ORDER_STATUS.CONFIRMED,
    set: { status: ORDER_STATUS.DISPATCHED },
  },
  [BATCH_STATUS.DELIVERED]: {
    from: ORDER_STATUS.DISPATCHED,
    set: { status: ORDER_STATUS.DELIVERED },
  },
  [BATCH_STATUS.CANCELLED]: {
    from: ORDER_STATUS.CONFIRMED,
    set: {
      status: ORDER_STATUS.CANCELLED,
      paymentStatus: PAYMENT_STATUS.REFUND_PENDING,
    },
  },
};

const findOwnBatch = async (operatorEmail, id) => {
  if (!isObjectId(id)) return { status: "not_found" };

  const batch = await Batch.findById(id).lean();
  if (!batch) return { status: "not_found" };
  if (batch.operatorEmail !== operatorEmail) return { status: "forbidden" };

  return { status: "ok", batch };
};

// Delete
const remove = async (operator, id) => {
  const found = await findOwnBatch(operator.email, id);
  if (found.status !== "ok") return found;

  const hasPaidOrders = await Order.exists({
    batchId: found.batch._id,
    paymentStatus: {
      $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.REFUND_PENDING],
    },
  });
  if (hasPaidOrders) return { status: "has_orders" };

  await Batch.deleteOne({
    _id: found.batch._id,
    operatorEmail: operator.email,
  });
  return { status: "deleted" };
};

// Status change
const changeStatus = async (operator, id, newStatus) => {
  if (!BATCH_STATUS_LIST.includes(newStatus))
    return { status: "invalid_status" };

  const found = await findOwnBatch(operator.email, id);
  if (found.status !== "ok") return found;

  const { batch } = found;

  if (!BATCH_STATUS_TRANSITIONS[batch.status].includes(newStatus)) {
    return { status: "invalid_transition", from: batch.status, to: newStatus };
  }

  return runTransaction(async (session) => {
    const updated = await Batch.findOneAndUpdate(
      { _id: batch._id, operatorEmail: operator.email, status: batch.status },
      { $set: { status: newStatus } },
      { new: true, session },
    ).lean();

    if (!updated) return { status: "conflict" };

    const change = ORDER_CHANGES[newStatus];
    const result = await Order.updateMany(
      { batchId: batch._id, status: change.from },
      { $set: change.set },
      { session },
    );

    return {
      status: "updated",
      batch: updated,
      ordersUpdated: result.modifiedCount,
    };
  });
};

const listOrders = async (operatorEmail, id) => {
  const found = await findOwnBatch(operatorEmail, id);
  if (found.status !== "ok") return found;

  const { batch } = found;

  const match = {
    batchId: batch._id,
    paymentStatus: {
      $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.REFUND_PENDING],
    },
  };

  const [orders, totalsRows] = await Promise.all([
    Order.find(match)
      .sort({ createdAt: -1 })
      .select("-stripeSessionId -usdAmountCents")
      .lean(),
    Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          revenue: {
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
    ]),
  ]);

  const totals = totalsRows[0];

  return {
    status: "ok",
    batch: {
      _id: batch._id,
      title: batch.title,
      cropName: batch.cropName,
      status: batch.status,
      harvestDate: batch.harvestDate,
      totalKg: batch.totalKg,
      availableKg: batch.availableKg,
      pricePerKg: batch.pricePerKg,
    },
    summary: {
      totalOrders: totals?.totalOrders ?? 0,
      kgSold: batch.totalKg - batch.availableKg,
      kgLeft: batch.availableKg,
      revenue: totals?.revenue ?? 0,
    },
    orders,
  };
};

export default { remove, changeStatus, listOrders };
