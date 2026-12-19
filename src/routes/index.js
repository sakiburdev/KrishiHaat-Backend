import { Router } from "express";
import { userRouter } from "../modules/user/user.routes.js";
import { cropRouter, adminCropRouter } from "../modules/crop/crop.routes.js";
import { batchRouter } from "../modules/batch/batch.routes.js";
import { orderRouter } from "../modules/order/order.routes.js";
import { reviewRouter } from "../modules/order/order.review.routes.js";
import { paymentRouter } from "../modules/payment/payment.routes.js";
import {
  operatorStatsRouter,
  adminStatsRouter,
} from "../modules/stats/stats.routes.js";
import { adminRouter } from "../modules/admin/admin.routes.js";
import { aiRouter } from "../modules/ai/ai.routes.js";

const router = Router();

router.use("/users", userRouter);
router.use("/crops", cropRouter);
router.use("/batches", batchRouter);
router.use("/orders", orderRouter);
router.use("/orders", reviewRouter);
router.use("/payments", paymentRouter);
router.use("/operator/stats", operatorStatsRouter);
router.use("/ai", aiRouter);

router.use("/admin/crops", adminCropRouter);
router.use("/admin/stats", adminStatsRouter);
router.use("/admin", adminRouter);

export default router;
