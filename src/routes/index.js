import { Router } from "express";
import { userRouter } from "../modules/user/user.routes.js";
import { cropRouter, adminCropRouter } from "../modules/crop/crop.routes.js";
import { batchRouter } from "../modules/batch/batch.routes.js";
import { orderRouter } from "../modules/order/order.routes.js";

const router = Router();

router.use("/users", userRouter);
router.use("/crops", cropRouter);
router.use("/admin/crops", adminCropRouter);
router.use("/batches", batchRouter);
router.use("/orders", orderRouter);

export default router;
