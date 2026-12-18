import userService from "./user.service.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";

const getMe = async (req, res) => {
  const result = await userService.getMe(req.user.email);

  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  sendSuccess(res, { message: "Profile loaded.", data: { user: result.user } });
};

const updateMe = async (req, res) => {
  const result = await userService.updateMe(req.user.email, req.body ?? {});

  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  if (result.status === "invalid") {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Please fix the highlighted fields.",
      result.errors,
    );
    return;
  }

  sendSuccess(res, {
    message: "Profile updated successfully.",
    data: { user: result.user },
  });
};

export default { getMe, updateMe };
