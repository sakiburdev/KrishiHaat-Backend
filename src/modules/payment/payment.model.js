import mongoose from "mongoose";
import {
  TRANSACTION_STATUS,
  TRANSACTION_STATUS_LIST,
} from "../../lib/constants.js";

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", required: true },
    tranId: { type: String, required: true },

    stripeSessionId: { type: String },
    // Stripe's payment intent id (takes the place of SSLCommerz's valId)
    paymentIntentId: { type: String },

    amount: { type: Number, required: true, min: 0 }, // BDT
    currency: { type: String, default: "BDT" },
    usdAmountCents: { type: Number }, // what was really sent to Stripe
    exchangeRate: { type: Number }, // BDT per 1 USD used for this payment

    status: { type: String, enum: TRANSACTION_STATUS_LIST, required: true },
    cardType: { type: String, default: "" },

    // Copied for history and analytics
    batchTitle: { type: String, default: "" },
    cropName: { type: String, default: "" },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true },
    operatorEmail: { type: String, required: true, lowercase: true, trim: true },
  },
  { timestamps: true, versionKey: false }
);

// A transaction can be VALID only once. This stops double counting
// when the success page is reloaded or opened twice.
paymentSchema.index(
  { tranId: 1 },
  { unique: true, partialFilterExpression: { status: TRANSACTION_STATUS.VALID } }
);
paymentSchema.index({ buyerEmail: 1, createdAt: -1 });
paymentSchema.index({ operatorEmail: 1 });
paymentSchema.index({ status: 1 });

export const Payment = mongoose.model("Payment", paymentSchema);
