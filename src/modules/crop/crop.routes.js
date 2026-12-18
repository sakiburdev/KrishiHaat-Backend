import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import { verifyAdmin } from "../../middleware/role-guards.js";
import cropController from "./crop.controller.js";

export const cropRouter = Router();

cropRouter.get("/", cropController.listActive);
cropRouter.post("/", verifyToken, verifyAdmin, cropController.create);
cropRouter.patch("/:id", verifyToken, verifyAdmin, cropController.update);
cropRouter.delete("/:id", verifyToken, verifyAdmin, cropController.remove);

export const adminCropRouter = Router();

adminCropRouter.use(verifyToken, verifyAdmin);
adminCropRouter.get("/", cropController.listAll);
