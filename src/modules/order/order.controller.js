import orderService from "./order.service.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";

const create = async (req, res) => {
  const result = await orderService.create(req.currentUser, req.body ?? {});

  switch (result.status) {
    case "not_found":
      sendError(res, 404, "NOT_FOUND", "Batch not found.");
      return;
    case "batch_closed":
      sendError(
        res,
        409,
        "BATCH_NOT_OPEN",
        "This batch is no longer open for pre-orders.",
      );
      return;
    case "sold_out":
      sendError(res, 409, "SOLD_OUT", "This batch is sold out.");
      return;
    case "invalid":
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Please fix the highlighted fields.",
        result.errors,
      );
      return;
    default:
      sendSuccess(res, {
        status: 201,
        message: "Order created. Redirecting to secure payment.",
        data: {
          orderId: result.orderId,
          tranId: result.tranId,
          checkoutUrl: result.checkoutUrl,
        },
      });
  }
};

const listMine = async (req, res) => {
  const orders = await orderService.listMine(
    req.currentUser.email,
    req.query.status,
  );
  sendSuccess(res, { message: "Your orders loaded.", data: { orders } });
};

const getOne = async (req, res) => {
  const result = await orderService.getMine(
    req.currentUser.email,
    req.params.id,
  );

  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "Order not found.");
    return;
  }

  sendSuccess(res, { message: "Order loaded.", data: { order: result.order } });
};

const stats = async (req, res) => {
  const data = await orderService.statsMine(req.currentUser.email);
  sendSuccess(res, { message: "Your order summary loaded.", data });
};

export default { create, listMine, getOne, stats };
