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

// Verified operators only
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
