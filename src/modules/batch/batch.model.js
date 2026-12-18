import mongoose from "mongoose";
import {
  CROP_CATEGORIES,
  DISTRICTS,
  BATCH_STATUS,
  BATCH_STATUS_LIST,
} from "../../lib/constants.js";

const positiveInt = () => ({
  type: Number,
  required: [true, "{PATH} is required."],
  validate: {
    validator: (value) => Number.isInteger(value) && value > 0,
    message: "{PATH} must be a positive whole number.",
  },
});

const positiveNumber = () => ({
  type: Number,
  required: [true, "{PATH} is required."],
  validate: {
    validator: (value) => value > 0,
    message: "{PATH} must be greater than 0.",
  },
});

const batchSchema = new mongoose.Schema(
  {
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crop",
      required: true,
    },
    cropName: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: CROP_CATEGORIES },

    title: {
      type: String,
      required: [true, "Title is required."],
      trim: true,
      minlength: [5, "Title must be at least 5 characters."],
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, "Description is required."],
      trim: true,
      minlength: [20, "Description must be at least 20 characters."],
      maxlength: 1500,
    },
    image: {
      type: String,
      required: [true, "Batch image is required."],
      trim: true,
    },
    district: {
      type: String,
      required: [true, "District is required."],
      enum: { values: DISTRICTS, message: "Please select a valid district." },
    },
    harvestDate: { type: Date, required: [true, "Harvest date is required."] },

    totalKg: positiveInt(),
    availableKg: { type: Number, required: true, min: 0 },
    pricePerKg: positiveNumber(),
    minOrderKg: positiveInt(),
    deliveryCharge: positiveNumber(),

    status: {
      type: String,
      enum: BATCH_STATUS_LIST,
      default: BATCH_STATUS.OPEN,
    },

    operatorName: { type: String, required: true, trim: true },
    operatorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    farmName: { type: String, required: true, trim: true },
  },
  { timestamps: true, versionKey: false },
);

batchSchema.index({ status: 1, createdAt: -1 });
batchSchema.index({ operatorEmail: 1, createdAt: -1 });
batchSchema.index({ cropId: 1 });
batchSchema.index({ category: 1 });
batchSchema.index({ district: 1 });
batchSchema.index({ pricePerKg: 1 });
batchSchema.index({ harvestDate: 1 });

export const Batch = mongoose.model("Batch", batchSchema);
