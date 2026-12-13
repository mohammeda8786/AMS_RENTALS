import mongoose from "mongoose";

const activationSchema = new mongoose.Schema(
  {
    credentialHash: { type: String, required: true, unique: true, select: false },
    type: {
      type: String,
      enum: [
        "owner_setup",
        "activation",
        "reset",
        "owner_recovery",
        "email_owner_setup",
        "email_activation",
        "email_reset",
        "email_owner_recovery",
        "email_migration",
      ],
      required: true,
      index: true,
    },
    email: { type: String, default: null },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    expiresAt: { type: Date, default: null },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

activationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Activation = mongoose.model("Activation", activationSchema);
