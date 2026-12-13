import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    rental: { type: mongoose.Schema.Types.ObjectId, ref: "Rental", required: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ["cash", "upi", "bank"], default: "cash" },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    paidAt: { type: Date, default: Date.now },
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", default: null, index: true },
  },
  { timestamps: true }
);

export const Payment = mongoose.model("Payment", paymentSchema);
