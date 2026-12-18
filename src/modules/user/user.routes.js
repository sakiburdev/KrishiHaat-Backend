import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token.js";
import userController from "./user.controller.js";

export const userRouter = Router();

userRouter.get("/me", verifyToken, userController.getMe);
userRouter.patch("/me", verifyToken, userController.updateMe);
