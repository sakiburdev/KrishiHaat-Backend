import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { User } from "../user/user.model.js";
import { BATCH_STATUS, PAYMENT_STATUS } from "../../lib/constants.js";
import { ROLES } from "../../lib/roles.js";

const countIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });

// Operator dashboard
const forOperator = async (operatorEmail) => {
  const [batchRows, orderRows] = await Promise.all([
    Batch.aggregate([
      { $match: { operatorEmail } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: countIf({ $eq: ["$status", BATCH_STATUS.OPEN] }),
        },
      },
    ]),
    Order.aggregate([
      { $match: { operatorEmail, paymentStatus: PAYMENT_STATUS.PAID } },
      {
        $group: {
          _id: null,
          totalKgSold: { $sum: "$quantityKg" },
          totalRevenue: { $sum: "$totalAmount" },
        },
      },
    ]),
  ]);

  return {
    totalBatches: batchRows[0]?.totalBatches ?? 0,
    openBatches: batchRows[0]?.openBatches ?? 0,
    totalKgSold: orderRows[0]?.totalKgSold ?? 0,
    totalRevenue: orderRows[0]?.totalRevenue ?? 0,
  };
};

// Admin dashboard
const forAdmin = async () => {
  const [userRows, batchRows, revenueRows, chartRows] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          totalBuyers: countIf({ $eq: ["$role", ROLES.USER] }),
          totalOperators: countIf({ $eq: ["$role", ROLES.OPERATOR] }),
          pendingOperators: countIf({
            $and: [
              { $eq: ["$role", ROLES.OPERATOR] },
              { $ne: ["$isVerified", true] },
            ],
          }),
        },
      },
    ]),
    Batch.aggregate([{ $group: { _id: null, totalBatches: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { paymentStatus: PAYMENT_STATUS.PAID } },
      { $group: { _id: null, totalRevenue: { $sum: "$totalAmount" } } },
    ]),
    Order.aggregate([
      { $match: { paymentStatus: PAYMENT_STATUS.PAID } },
      {
        $lookup: {
          from: Batch.collection.name,
          localField: "batchId",
          foreignField: "_id",
          as: "batch",
        },
      },
      { $unwind: "$batch" },
      {
        $group: {
          _id: "$batch.category",
          revenue: { $sum: "$totalAmount" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
  ]);

  return {
    totalUsers: userRows[0]?.totalUsers ?? 0,
    totalBuyers: userRows[0]?.totalBuyers ?? 0,
    totalOperators: userRows[0]?.totalOperators ?? 0,
    pendingOperators: userRows[0]?.pendingOperators ?? 0,
    totalBatches: batchRows[0]?.totalBatches ?? 0,
    totalRevenue: revenueRows[0]?.totalRevenue ?? 0,
    revenueByCategory: chartRows.map((row) => ({
      category: row._id,
      revenue: row.revenue,
      orders: row.orders,
    })),
  };
};

export default { forOperator, forAdmin };
