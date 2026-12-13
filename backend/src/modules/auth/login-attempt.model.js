import mongoose from "mongoose";

const loginAttemptSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    failures: { type: Number, required: true, default: 0 },
    lockouts: { type: Number, required: true, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

export const LoginAttempt = mongoose.model("EmailLoginAttempt", loginAttemptSchema);
