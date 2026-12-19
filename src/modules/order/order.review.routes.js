import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import { verifyUser } from "../../middleware/role-guards.js";
import reviewController from "./order.review.controller.js";

export const reviewRouter = Router();

reviewRouter.post(
  "/:id/review",
  verifyToken,
  verifyUser,
  reviewController.submit,
);
