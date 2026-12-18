import mongoose from "mongoose";
import { CROP_CATEGORIES } from "../../lib/constants.js";

const cropSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Crop name is required."],
      trim: true,
      maxlength: 80,
    },
    category: {
      type: String,
      required: [true, "Category is required."],
      enum: {
        values: CROP_CATEGORIES,
        message: "Please select a valid category.",
      },
    },
    image: {
      type: String,
      required: [true, "Crop image is required."],
      trim: true,
    },
    season: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

cropSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);
cropSchema.index({ category: 1 });

export const Crop = mongoose.model("Crop", cropSchema);
