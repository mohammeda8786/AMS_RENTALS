import mongoose from "mongoose";

const rentalSchema = new mongoose.Schema(
  {
    cart: { type: mongoose.Schema.Types.ObjectId, ref: "Cart", required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
    dailyRate: { type: Number, required: true, min: 0 },
    advancePaid: { type: Number, required: true, min: 0, default: 0 },
    rentDue: { type: Number, min: 0, default: 0 },
    startDate: { type: Date, default: Date.now },
    status: { type: String, enum: ["active", "closed"], default: "active" },
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", default: null, index: true },
  },
  { timestamps: true }
);

export const Rental = mongoose.model("Rental", rentalSchema);
