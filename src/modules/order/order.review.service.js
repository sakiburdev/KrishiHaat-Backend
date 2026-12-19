import { Order } from "./order.model.js";
import { ORDER_STATUS } from "../../lib/constants.js";
import { isObjectId } from "../../lib/helpers.js";

const submit = async (buyerEmail, id, body) => {
  if (!isObjectId(id)) return { status: "not_found" };

  const rating = Number(body?.rating);
  const review = typeof body?.review === "string" ? body.review.trim() : "";

  const errors = {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = "Rating must be a whole number from 1 to 5.";
  }
  if (review.length > 500)
    errors.review = "Review can be at most 500 characters.";
  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  const updated = await Order.findOneAndUpdate(
    {
      _id: id,
      buyerEmail,
      status: ORDER_STATUS.DELIVERED,
      rating: { $exists: false },
    },
    { $set: { rating, review, reviewedAt: new Date() } },
    { new: true },
  ).lean();

  if (updated) return { status: "reviewed", order: updated };

  const order = await Order.findOne({ _id: id, buyerEmail }).lean();
  if (!order) return { status: "not_found" };
  if (order.status !== ORDER_STATUS.DELIVERED)
    return { status: "not_delivered" };
  return { status: "already_reviewed" };
};

export default { submit };
