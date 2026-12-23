import { Crop } from "./crop.model.js";
import { Batch } from "../batch/batch.model.js";
import { runTransaction } from "../../config/db.js";
import { CROP_CATEGORIES } from "../../lib/constants.js";
import { isObjectId, pick } from "../../lib/helpers.js";

const EDITABLE_FIELDS = [
  "name",
  "category",
  "image",
  "season",
  "description",
  "isActive",
];

const listActive = (category) => {
  const filter = { isActive: true };
  if (CROP_CATEGORIES.includes(category)) filter.category = category;
  return Crop.find(filter).sort({ name: 1 }).lean();
};

const listAll = () => Crop.find().sort({ createdAt: -1 }).lean();

const create = async (body) => {
  const crop = await Crop.create(pick(body, EDITABLE_FIELDS));
  return crop.toObject();
};

const update = async (id, body) => {
  if (!isObjectId(id)) return { status: "not_found" };

  return runTransaction(async (session) => {
    const crop = await Crop.findByIdAndUpdate(
      id,
      { $set: pick(body, EDITABLE_FIELDS) },
      { new: true, runValidators: true, session },
    ).lean();

    if (!crop) return { status: "not_found" };

    await Batch.updateMany(
      { cropId: crop._id },
      { $set: { cropName: crop.name, category: crop.category } },
      { session },
    );

    return { status: "updated", crop };
  });
};

const remove = async (id) => {
  if (!isObjectId(id)) return { status: "not_found" };

  const crop = await Crop.findById(id).lean();
  if (!crop) return { status: "not_found" };

  const usedByBatch = await Batch.exists({ cropId: id });
  if (usedByBatch) return { status: "in_use" };

  await Crop.deleteOne({ _id: id });
  return { status: "deleted" };
};

export default { listActive, listAll, create, update, remove };
