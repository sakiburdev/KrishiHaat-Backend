import adminService from "./admin.service.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";

const listUsers = async (req, res) => {
  const users = await adminService.listUsers(req.query.role);
  sendSuccess(res, { message: "Users loaded.", data: { users } });
};

const setVerified = async (req, res) => {
  const result = await adminService.setVerified(
    req.params.id,
    req.body?.isVerified,
  );

  switch (result.status) {
    case "not_found":
      sendError(res, 404, "NOT_FOUND", "User not found.");
      return;
    case "invalid":
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "isVerified must be true or false.",
      );
      return;
    case "not_operator":
      sendError(
        res,
        409,
        "CONFLICT",
        "Only operator accounts can be verified.",
      );
      return;
    default:
      sendSuccess(res, {
        message: result.user.isVerified
          ? "Operator verified successfully."
          : "Operator verification removed.",
        data: { user: result.user },
      });
  }
};

const listBatches = async (req, res) => {
  const batches = await adminService.listBatches(req.query.status);
  sendSuccess(res, { message: "Batches loaded.", data: { batches } });
};

const listPayments = async (req, res) => {
  const data = await adminService.listPayments(req.query.status);
  sendSuccess(res, { message: "Transactions loaded.", data });
};

export default { listUsers, setVerified, listBatches, listPayments };
