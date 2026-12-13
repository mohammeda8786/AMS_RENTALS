import mongoose from "mongoose";
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, default: undefined },
    phone: { type: String, trim: true, default: undefined },
    role: { type: String, enum: ["owner", "collector", "customer"], required: true },
    passwordHash: { type: String, select: false, default: undefined },
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", default: null },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", default: null },
    permissions: [{ type: String, trim: true }],
    menuAccess: {
      type: [{ type: String, enum: ["rent-collector", "catalogue"] }],
      default: undefined,
    },
    sessionVersion: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, autoIndex: false }
);

userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
userSchema.index({ phone: 1 }, { unique: true, sparse: true });

export const User = mongoose.model("User", userSchema);
