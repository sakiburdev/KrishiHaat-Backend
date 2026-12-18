import cropService from "./crop.service.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";

const listActive = async (req, res) => {
  const crops = await cropService.listActive(req.query.category);
  sendSuccess(res, { message: "Crops loaded.", data: { crops } });
};

const listAll = async (req, res) => {
  const crops = await cropService.listAll();
  sendSuccess(res, { message: "Crops loaded.", data: { crops } });
};

const create = async (req, res) => {
  const crop = await cropService.create(req.body ?? {});
  sendSuccess(res, {
    status: 201,
    message: "Crop created successfully.",
    data: { crop },
  });
};

const update = async (req, res) => {
  const result = await cropService.update(req.params.id, req.body ?? {});

  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "Crop not found.");
    return;
  }

  sendSuccess(res, {
    message: "Crop updated successfully.",
    data: { crop: result.crop },
  });
};

const remove = async (req, res) => {
  const result = await cropService.remove(req.params.id);

  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "Crop not found.");
    return;
  }

  if (result.status === "in_use") {
    sendError(
      res,
      409,
      "CONFLICT",
      "This crop is used by existing batches. You can deactivate it instead of deleting.",
    );
    return;
  }

  sendSuccess(res, { message: "Crop deleted successfully." });
};

export default { listActive, listAll, create, update, remove };
