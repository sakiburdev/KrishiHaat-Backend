import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import { verifyOperator, verifyAdmin } from "../../middleware/role-guards.js";
import statsController from "./stats.controller.js";

// GET /api/operator/stats
export const operatorStatsRouter = Router();
operatorStatsRouter.get(
  "/",
  verifyToken,
  verifyOperator,
  statsController.operator,
);

// GET /api/admin/stats
export const adminStatsRouter = Router();
adminStatsRouter.get("/", verifyToken, verifyAdmin, statsController.admin);
