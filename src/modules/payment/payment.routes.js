import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import { verifyUser } from "../../middleware/role-guards.js";
import paymentController from "./payment.controller.js";

export const paymentRouter = Router();

paymentRouter.get("/success", paymentController.success);
paymentRouter.get("/cancel", paymentController.cancel);
paymentRouter.get("/fail", paymentController.fail);

paymentRouter.get("/my", verifyToken, verifyUser, paymentController.listMine);
