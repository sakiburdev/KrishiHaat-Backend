import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import { verifyUser } from "../../middleware/role-guards.js";
import orderController from "./order.controller.js";

export const orderRouter = Router();

orderRouter.use(verifyToken, verifyUser);

orderRouter.post("/", orderController.create);
orderRouter.get("/my", orderController.listMine);
orderRouter.get("/stats", orderController.stats);
orderRouter.get("/:id", orderController.getOne);
