import { Order } from "../order/order.model.js";
import { isObjectId } from "../../lib/helpers.js";

export const attachFarmRatings = async (batches) => {
  const emails = [...new Set(batches.map((batch) => batch.operatorEmail))];
  if (emails.length === 0) return batches;

  const rows = await Order.aggregate([
    { $match: { operatorEmail: { $in: emails }, rating: { $exists: true } } },
    {
      $group: {
        _id: "$operatorEmail",
        average: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]);

  const byEmail = new Map(
    rows.map((row) => [
      row._id,
      { average: Math.round(row.average * 10) / 10, count: row.count },
    ]),
  );

  return batches.map((batch) => ({
    ...batch,
    farmRating: byEmail.get(batch.operatorEmail) ?? { average: 0, count: 0 },
  }));
};

export const listReviews = async (batchId) => {
  if (!isObjectId(batchId)) return [];

  return Order.find({ batchId, rating: { $exists: true } })
    .sort({ reviewedAt: -1 })
    .select("buyerName rating review reviewedAt")
    .lean();
};
