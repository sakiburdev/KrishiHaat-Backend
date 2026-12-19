import batchService from "./batch.service.js";
import fulfilmentService from "./batch.fulfilment.service.js";
import { attachFarmRatings, listReviews } from "./batch.rating.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";
import { BATCH_STATUS } from "../../lib/constants.js";

const sendFailure = (res, result) => {
  switch (result.status) {
    case "not_found":
      sendError(res, 404, "NOT_FOUND", "Batch not found.");
      return true;
    case "forbidden":
      sendError(res, 403, "FORBIDDEN", "You can only manage your own batches.");
      return true;
    case "not_open":
      sendError(res, 409, "CONFLICT", "Only open batches can be changed.");
      return true;
    case "crop_not_found":
      sendError(res, 404, "NOT_FOUND", "Crop not found.");
      return true;
    case "crop_inactive":
      sendError(
        res,
        409,
        "CONFLICT",
        "This crop is not active, so it cannot be used for a new batch.",
      );
      return true;
    case "conflict":
      sendError(
        res,
        409,
        "CONFLICT",
        "The batch changed while you were saving. Please reload and try again.",
      );
      return true;
    case "has_orders":
      sendError(
        res,
        409,
        "CONFLICT",
        "This batch has paid orders, so it cannot be deleted.",
      );
      return true;
    case "invalid_status":
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Status must be dispatched, delivered or cancelled.",
      );
      return true;
    case "invalid_transition":
      sendError(
        res,
        409,
        "CONFLICT",
        `Cannot change a batch from ${result.from} to ${result.to}.`,
      );
      return true;
    case "invalid":
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Please fix the highlighted fields.",
        result.errors,
      );
      return true;
    default:
      return false;
  }
};

const list = async (req, res) => {
  const data = await batchService.list(req.query);
  data.batches = await attachFarmRatings(data.batches);
  sendSuccess(res, { message: "Batches loaded.", data });
};

const getById = async (req, res) => {
  const result = await batchService.getById(req.params.id);
  if (sendFailure(res, result)) return;

  const [batch] = await attachFarmRatings([result.batch]);
  sendSuccess(res, { message: "Batch loaded.", data: { batch } });
};

const reviews = async (req, res) => {
  const items = await listReviews(req.params.id);
  sendSuccess(res, { message: "Reviews loaded.", data: { reviews: items } });
};

const myBatches = async (req, res) => {
  const batches = await batchService.listMine(req.currentUser.email);
  sendSuccess(res, { message: "Your batches loaded.", data: { batches } });
};

const create = async (req, res) => {
  const result = await batchService.create(req.currentUser, req.body ?? {});
  if (sendFailure(res, result)) return;

  sendSuccess(res, {
    status: 201,
    message: "Batch created successfully.",
    data: { batch: result.batch },
  });
};

const update = async (req, res) => {
  const result = await batchService.update(
    req.currentUser,
    req.params.id,
    req.body ?? {},
  );
  if (sendFailure(res, result)) return;

  sendSuccess(res, {
    message: "Batch updated successfully.",
    data: { batch: result.batch },
  });
};

const remove = async (req, res) => {
  const result = await fulfilmentService.remove(req.currentUser, req.params.id);
  if (sendFailure(res, result)) return;

  sendSuccess(res, { message: "Batch deleted successfully." });
};

const changeStatus = async (req, res) => {
  const result = await fulfilmentService.changeStatus(
    req.currentUser,
    req.params.id,
    req.body?.status,
  );
  if (sendFailure(res, result)) return;

  const message =
    result.batch.status === BATCH_STATUS.CANCELLED
      ? "Batch cancelled. Paid orders are now marked as refund pending."
      : `Batch marked as ${result.batch.status}.`;

  sendSuccess(res, {
    message,
    data: { batch: result.batch, ordersUpdated: result.ordersUpdated },
  });
};

const listOrders = async (req, res) => {
  const result = await fulfilmentService.listOrders(
    req.currentUser.email,
    req.params.id,
  );
  if (sendFailure(res, result)) return;

  sendSuccess(res, {
    message: "Batch orders loaded.",
    data: {
      batch: result.batch,
      summary: result.summary,
      orders: result.orders,
    },
  });
};

export default {
  list,
  getById,
  reviews,
  myBatches,
  create,
  update,
  remove,
  changeStatus,
  listOrders,
};
