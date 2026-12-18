import batchService from "./batch.service.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";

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
  sendSuccess(res, { message: "Batches loaded.", data });
};

const getById = async (req, res) => {
  const result = await batchService.getById(req.params.id);
  if (sendFailure(res, result)) return;

  sendSuccess(res, { message: "Batch loaded.", data: { batch: result.batch } });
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

export default { list, getById, myBatches, create, update };
