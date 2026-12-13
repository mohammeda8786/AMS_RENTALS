import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, default: undefined },
    phone: { type: String, required: true, trim: true, index: true },
    address: { type: String, trim: true, default: "" },
    language: { type: String, enum: ["en", "ta"], default: "en" },
    assignedCollector: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", default: null, index: true },
  },
  { timestamps: true }
);

export const Customer = mongoose.model("Customer", customerSchema);
