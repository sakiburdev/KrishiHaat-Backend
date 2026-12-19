import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import {
  verifyOperator,
  requireVerifiedOperator,
} from "../../middleware/role-guards.js";
import batchController from "./batch.controller.js";

export const batchRouter = Router();

// Public
batchRouter.get("/", batchController.list);

batchRouter.get("/my", verifyToken, verifyOperator, batchController.myBatches);

batchRouter.get("/:id", batchController.getById);
batchRouter.get("/:id/reviews", batchController.reviews);

batchRouter.get(
  "/:id/orders",
  verifyToken,
  verifyOperator,
  batchController.listOrders,
);

batchRouter.post(
  "/",
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
  batchController.create,
);
batchRouter.patch(
  "/:id",
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
  batchController.update,
);
batchRouter.patch(
  "/:id/status",
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
  batchController.changeStatus,
);
batchRouter.delete(
  "/:id",
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
  batchController.remove,
);
