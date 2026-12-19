import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import { verifyAdmin } from "../../middleware/role-guards.js";
import adminController from "./admin.controller.js";

export const adminRouter = Router();

adminRouter.use(verifyToken, verifyAdmin);

adminRouter.get("/users", adminController.listUsers);
adminRouter.patch("/users/:id/verify", adminController.setVerified);
adminRouter.get("/batches", adminController.listBatches);
adminRouter.get("/payments", adminController.listPayments);
