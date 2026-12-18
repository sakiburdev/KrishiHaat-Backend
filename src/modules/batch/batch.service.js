import { Batch } from "./batch.model.js";
import { Crop } from "../crop/crop.model.js";
import {
  BATCH_STATUS,
  CROP_CATEGORIES,
  DISTRICTS,
} from "../../lib/constants.js";
import { escapeRegex, isObjectId, pick } from "../../lib/helpers.js";
import { startOfTomorrowDhaka, toDhakaDayStart } from "../../lib/dates.js";

const SORTS = {
  latest: { createdAt: -1, _id: -1 },
  "price-asc": { pricePerKg: 1, _id: 1 },
  "price-desc": { pricePerKg: -1, _id: -1 },
  "harvest-soon": { harvestDate: 1, _id: 1 },
};

const toNumber = (value) =>
  value === undefined || value === null || value === ""
    ? undefined
    : Number(value);

const validationMessages = (error) =>
  Object.fromEntries(
    Object.entries(error.errors).map(([field, e]) => [field, e.message]),
  );

// Public
const list = async (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(query.limit, 10) || 9),
  );

  const filter = { status: BATCH_STATUS.OPEN };

  if (query.inStock === "true") filter.availableKg = { $gt: 0 };
  if (CROP_CATEGORIES.includes(query.category))
    filter.category = query.category;
  if (DISTRICTS.includes(query.district)) filter.district = query.district;

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: pattern }, { cropName: pattern }];
  }

  const sortBy = SORTS[query.sort] || SORTS.latest;

  const [batches, total] = await Promise.all([
    Batch.find(filter)
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Batch.countDocuments(filter),
  ]);

  return { batches, total, page, totalPages: Math.ceil(total / limit) };
};

const getById = async (id) => {
  if (!isObjectId(id)) return { status: "not_found" };

  const batch = await Batch.findById(id).lean();
  if (!batch) return { status: "not_found" };

  return { status: "ok", batch };
};

// Operator
const listMine = (operatorEmail) =>
  Batch.find({ operatorEmail }).sort({ createdAt: -1 }).lean();

const create = async (operator, body) => {
  if (!isObjectId(body?.cropId)) {
    return { status: "invalid", errors: { cropId: "Please select a crop." } };
  }

  const crop = await Crop.findById(body.cropId).lean();
  if (!crop) return { status: "crop_not_found" };
  if (!crop.isActive) return { status: "crop_inactive" };

  const errors = {};

  const harvestDate = toDhakaDayStart(body.harvestDate);
  if (!harvestDate) {
    errors.harvestDate = "Harvest date is required.";
  } else if (harvestDate < startOfTomorrowDhaka()) {
    errors.harvestDate = "Harvest date must be a future date.";
  }

  const totalKg = toNumber(body.totalKg);
  const minOrderKg = toNumber(body.minOrderKg);
  if (
    totalKg !== undefined &&
    minOrderKg !== undefined &&
    minOrderKg > totalKg
  ) {
    errors.minOrderKg = "Minimum order cannot be more than total kg.";
  }

  const batch = new Batch({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: body.title,
    description: body.description,
    image: body.image,
    district: body.district,
    harvestDate: harvestDate ?? undefined,
    totalKg,
    availableKg: totalKg,
    pricePerKg: toNumber(body.pricePerKg),
    minOrderKg,
    deliveryCharge: toNumber(body.deliveryCharge),
    status: BATCH_STATUS.OPEN,
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
  });

  const schemaError = batch.validateSync();
  const allErrors = {
    ...(schemaError ? validationMessages(schemaError) : {}),
    ...errors,
  };
  if (Object.keys(allErrors).length > 0) {
    return { status: "invalid", errors: allErrors };
  }

  await batch.save();
  return { status: "created", batch: batch.toObject() };
};

const EDITABLE_FIELDS = ["title", "description", "image", "district"];
const NUMBER_FIELDS = ["pricePerKg", "minOrderKg", "deliveryCharge"];

const update = async (operator, id, body) => {
  if (!isObjectId(id)) return { status: "not_found" };

  const batch = await Batch.findById(id).lean();
  if (!batch) return { status: "not_found" };
  if (batch.operatorEmail !== operator.email) return { status: "forbidden" };
  if (batch.status !== BATCH_STATUS.OPEN) return { status: "not_open" };

  const errors = {};
  const changes = pick(body, EDITABLE_FIELDS);

  for (const field of NUMBER_FIELDS) {
    const value = toNumber(body?.[field]);
    if (value === undefined) continue;
    if (Number.isNaN(value)) errors[field] = `${field} must be a number.`;
    else changes[field] = value;
  }

  if (body?.harvestDate !== undefined) {
    const harvestDate = toDhakaDayStart(body.harvestDate);
    if (!harvestDate) {
      errors.harvestDate = "Please provide a valid harvest date.";
    } else if (harvestDate.getTime() !== batch.harvestDate.getTime()) {
      if (harvestDate < startOfTomorrowDhaka()) {
        errors.harvestDate = "Harvest date must be a future date.";
      } else {
        changes.harvestDate = harvestDate;
      }
    }
  }

  let newTotal = batch.totalKg;
  if (body?.totalKg !== undefined) {
    newTotal = toNumber(body.totalKg);
    const sold = batch.totalKg - batch.availableKg;
    if (!Number.isInteger(newTotal) || newTotal < 1) {
      errors.totalKg = "Total kg must be a positive whole number.";
    } else if (newTotal < sold) {
      errors.totalKg = `Total kg cannot be lower than the ${sold} kg already sold.`;
    }
  }

  const minOrder = changes.minOrderKg ?? batch.minOrderKg;
  if (!errors.totalKg && minOrder > newTotal) {
    errors.minOrderKg = "Minimum order cannot be more than total kg.";
  }

  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  const diff = newTotal - batch.totalKg;

  const filter = {
    _id: batch._id,
    operatorEmail: operator.email,
    status: BATCH_STATUS.OPEN,
    totalKg: batch.totalKg,
  };
  if (diff < 0) filter.availableKg = { $gte: -diff };

  const updated = await Batch.findOneAndUpdate(
    filter,
    { $set: { ...changes, totalKg: newTotal }, $inc: { availableKg: diff } },
    { new: true, runValidators: true },
  ).lean();

  if (!updated) return { status: "conflict" };
  return { status: "updated", batch: updated };
};

export default { list, getById, listMine, create, update };
