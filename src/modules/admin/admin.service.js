import { User } from "../user/user.model.js";
import { toPublicUser } from "../user/user.service.js";
import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";
import { ROLE_LIST, ROLES } from "../../lib/roles.js";
import {
  BATCH_STATUS_LIST,
  PAYMENT_STATUS,
  TRANSACTION_STATUS,
  TRANSACTION_STATUS_LIST,
} from "../../lib/constants.js";
import { isObjectId } from "../../lib/helpers.js";

const listUsers = async (role) => {
  const filter = ROLE_LIST.includes(role) ? { role } : {};
  const users = await User.find(filter).sort({ createdAt: -1 }).lean();
  return users.map(toPublicUser);
};

const setVerified = async (id, isVerified) => {
  if (!isObjectId(id)) return { status: "not_found" };
  if (typeof isVerified !== "boolean") return { status: "invalid" };

  const user = await User.findById(id).lean();
  if (!user) return { status: "not_found" };
  if (user.role !== ROLES.OPERATOR) return { status: "not_operator" };

  const updated = await User.findByIdAndUpdate(
    id,
    { $set: { isVerified } },
    { new: true },
  ).lean();

  return { status: "updated", user: toPublicUser(updated) };
};

const listBatches = (status) => {
  const filter = BATCH_STATUS_LIST.includes(status) ? { status } : {};
  return Batch.find(filter).sort({ createdAt: -1 }).lean();
};

const listPayments = async (status) => {
  const filter = TRANSACTION_STATUS_LIST.includes(status) ? { status } : {};

  const [payments, validRows, refundRows] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).lean(),
    Payment.aggregate([
      { $match: { status: TRANSACTION_STATUS.VALID } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: { paymentStatus: PAYMENT_STATUS.REFUND_PENDING } },
      { $group: { _id: null, total: { $sum: "$totalAmount" } } },
    ]),
  ]);

  return {
    payments,
    summary: {
      totalValidRevenue: validRows[0]?.total ?? 0,
      validPayments: validRows[0]?.count ?? 0,
      refundPendingAmount: refundRows[0]?.total ?? 0,
    },
  };
};

export default { listUsers, setVerified, listBatches, listPayments };
