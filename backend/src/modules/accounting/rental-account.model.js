import mongoose from "mongoose";

const collectionPaymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0.01 },
    balanceAfter: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: ["cash", "online"], required: true },
    paidAt: { type: Date, required: true, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { _id: true }
);

const rentalAccountSchema = new mongoose.Schema(
  {
    cartNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    renterName: { type: String, required: true, trim: true, maxlength: 100 },
    renterPhone: { type: String, required: true, trim: true, maxlength: 20 },
    renterAddress: { type: String, required: true, trim: true, maxlength: 300 },
    aadhaarEncrypted: { type: String, required: true, select: false },
    cartType: { type: String, required: true, trim: true, maxlength: 100 },
    dailyRate: { type: Number, required: true, min: 0.01 },
    startDate: { type: Date, required: true },
    returnedAt: { type: Date, default: null },
    status: { type: String, enum: ["active", "returned"], default: "active", index: true },
    paidTotal: { type: Number, min: 0, default: 0 },
    payments: { type: [collectionPaymentSchema], default: [] },
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
  },
  { timestamps: true }
);

rentalAccountSchema.index(
  { business: 1, cartNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "active" },
    name: "one_active_rental_per_cart_number",
  }
);

export const RentalAccount = mongoose.model("RentalAccount", rentalAccountSchema);
