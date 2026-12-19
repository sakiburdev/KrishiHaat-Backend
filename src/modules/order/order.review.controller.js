import reviewService from "./order.review.service.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";

const submit = async (req, res) => {
  const result = await reviewService.submit(
    req.currentUser.email,
    req.params.id,
    req.body ?? {},
  );

  switch (result.status) {
    case "not_found":
      sendError(res, 404, "NOT_FOUND", "Order not found.");
      return;
    case "invalid":
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Please fix the highlighted fields.",
        result.errors,
      );
      return;
    case "not_delivered":
      sendError(
        res,
        409,
        "CONFLICT",
        "You can review an order after it has been delivered.",
      );
      return;
    case "already_reviewed":
      sendError(res, 409, "CONFLICT", "You have already reviewed this order.");
      return;
    default:
      sendSuccess(res, {
        message: "Thank you for your review!",
        data: { order: result.order },
      });
  }
};

export default { submit };
