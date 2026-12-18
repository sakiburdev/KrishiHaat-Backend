import mongoose from "mongoose";
import {
  DISTRICTS,
  ORDER_STATUS,
  ORDER_STATUS_LIST,
  PAYMENT_STATUS,
  PAYMENT_STATUS_LIST,
} from "../../lib/constants.js";

const orderSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },

    batchTitle: { type: String, required: true },
    cropName: { type: String, required: true },
    image: { type: String, default: "" },
    harvestDate: { type: Date, required: true },
    operatorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    farmName: { type: String, required: true },

    buyerName: { type: String, required: true, trim: true },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true },

    buyerPhone: { type: String, required: true, trim: true },
    deliveryAddress: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    deliveryDistrict: { type: String, required: true, enum: DISTRICTS },

    quantityKg: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isInteger(value) && value > 0,
        message: "Quantity must be a positive whole number.",
      },
    },
    pricePerKg: { type: Number, required: true, min: 0 },
    deliveryCharge: { type: Number, required: true, min: 0 },

    totalAmount: { type: Number, required: true, min: 0 },

    status: {
      type: String,
      enum: ORDER_STATUS_LIST,
      default: ORDER_STATUS.PENDING,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUS_LIST,
      default: PAYMENT_STATUS.UNPAID,
    },

    tranId: { type: String, required: true },

    stripeSessionId: { type: String },
    usdAmountCents: { type: Number },

    rating: { type: Number, min: 1, max: 5 },
    review: { type: String, trim: true, maxlength: 500 },
    reviewedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

orderSchema.index({ tranId: 1 }, { unique: true });
orderSchema.index({ stripeSessionId: 1 });
orderSchema.index({ buyerEmail: 1, createdAt: -1 });
orderSchema.index({ batchId: 1 });
orderSchema.index({ operatorEmail: 1 });

export const Order = mongoose.model("Order", orderSchema);
