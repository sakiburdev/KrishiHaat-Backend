import { User } from "./user.model.js";
import { Batch } from "../batch/batch.model.js";
import { runTransaction } from "../../config/db.js";
import { DISTRICTS } from "../../lib/constants.js";
import { ROLES } from "../../lib/roles.js";

const PHONE_PATTERN = /^01[3-9]\d{8}$/;
const URL_PATTERN = /^https?:\/\/\S+$/i;

export const toPublicUser = (user) => ({
  _id: String(user._id),
  name: user.name,
  email: user.email,
  image: user.image ?? null,
  role: user.role,
  phone: user.phone ?? "",
  district: user.district ?? "",
  address: user.address ?? "",
  farmName: user.farmName ?? "",
  isVerified: Boolean(user.isVerified),
  createdAt: user.createdAt,
});

const getMe = async (email) => {
  const user = await User.findOne({ email }).lean();
  if (!user) return { status: "not_found" };
  return { status: "ok", user: toPublicUser(user) };
};

const updateMe = async (email, body) => {
  const user = await User.findOne({ email }).lean();
  if (!user) return { status: "not_found" };

  const errors = {};
  const set = {};
  const unset = {};
  const clean = (value) => (typeof value === "string" ? value.trim() : value);

  if (body.name !== undefined) {
    const name = clean(body.name);
    if (typeof name !== "string" || name.length < 2 || name.length > 80) {
      errors.name = "Name must be between 2 and 80 characters.";
    } else {
      set.name = name;
    }
  }

  const optionalFields = {
    image: {
      valid: (v) => URL_PATTERN.test(v),
      message: "Photo must be a valid image link.",
    },
    phone: {
      valid: (v) => PHONE_PATTERN.test(v),
      message: "Enter a valid mobile number (example: 01712345678).",
    },
    district: {
      valid: (v) => DISTRICTS.includes(v),
      message: "Please select a valid district.",
    },
    address: {
      valid: (v) => v.length <= 250,
      message: "Address can be at most 250 characters.",
    },
  };

  for (const [field, rule] of Object.entries(optionalFields)) {
    if (body[field] === undefined) continue;
    const value = clean(body[field]);
    if (typeof value !== "string") errors[field] = rule.message;
    else if (value === "") unset[field] = "";
    else if (!rule.valid(value)) errors[field] = rule.message;
    else set[field] = value;
  }

  if (user.role === ROLES.OPERATOR && body.farmName !== undefined) {
    const farmName = clean(body.farmName);
    if (
      typeof farmName !== "string" ||
      farmName.length < 2 ||
      farmName.length > 100
    ) {
      errors.farmName =
        "Farm / group name must be between 2 and 100 characters.";
    } else {
      set.farmName = farmName;
    }
  }

  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  const update = {};
  if (Object.keys(set).length > 0) update.$set = set;
  if (Object.keys(unset).length > 0) update.$unset = unset;

  if (!update.$set && !update.$unset) {
    return { status: "updated", user: toPublicUser(user) };
  }

  const updated = await runTransaction(async (session) => {
    const updatedUser = await User.findOneAndUpdate({ email }, update, {
      new: true,
      runValidators: true,
      session,
    }).lean();
    if (!updatedUser) return null;

    const batchChanges = {};
    if (set.name !== undefined) batchChanges.operatorName = set.name;
    if (set.farmName !== undefined) batchChanges.farmName = set.farmName;
    if (Object.keys(batchChanges).length > 0) {
      await Batch.updateMany(
        { operatorEmail: email },
        { $set: batchChanges },
        { session },
      );
    }

    return updatedUser;
  });

  if (!updated) return { status: "not_found" };
  return { status: "updated", user: toPublicUser(updated) };
};

export default { getMe, updateMe };
