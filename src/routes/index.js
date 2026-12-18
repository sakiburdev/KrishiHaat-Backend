import { Router } from "express";
import { userRouter } from "../modules/user/user.routes.js";
import { cropRouter, adminCropRouter } from "../modules/crop/crop.routes.js";

const router = Router();

router.use("/users", userRouter);
router.use("/crops", cropRouter);
router.use("/admin/crops", adminCropRouter);

export default router;
