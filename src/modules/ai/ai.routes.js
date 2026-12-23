import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import {
  verifyUser,
  verifyOperator,
  requireVerifiedOperator,
} from "../../middleware/role-guards.js";
import aiController from "./ai.controller.js";

export const aiRouter = Router();

// Buyers
aiRouter.post("/chat", verifyToken, verifyUser, aiController.chat);
// Operators
aiRouter.post(
  "/batch-description",
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
  aiController.batchDescription,
);
