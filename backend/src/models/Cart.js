import mongoose from "mongoose";

const cartSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: {
      type: String,
      enum: ["normal", "normal-with-glass"],
      required: true,
    },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    dailyRate: { type: Number, required: true, min: 0 },
    advance: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["available", "rented", "maintenance"], default: "available" },
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", default: null, index: true },
  },
  { timestamps: true }
);

export const Cart = mongoose.model("Cart", cartSchema);
