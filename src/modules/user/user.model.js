import mongoose from "mongoose";
import { ROLE_LIST, ROLES } from "../../lib/roles.js";
import { DISTRICTS } from "../../lib/constants.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String, default: null },
    role: { type: String, enum: ROLE_LIST, default: ROLES.USER },
    phone: { type: String, trim: true },
    district: { type: String, enum: DISTRICTS },
    address: { type: String, trim: true },
    farmName: { type: String, trim: true },
    isVerified: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
    autoCreate: false,
    autoIndex: false,
  },
);

export const User = mongoose.model("User", userSchema, "user");
