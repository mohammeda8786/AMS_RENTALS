import { LoginAttempt } from "./login-attempt.model.js";

export class LoginAttemptRepository {
  constructor({ model = LoginAttempt } = {}) {
    this.Model = model;
  }

  findByEmail(email) {
    return this.Model.findOne({ email }).lean();
  }

  recordFailure({ email, now, maxAttempts, lockoutMs }) {
    const update = [
        {
          $set: {
            email: { $ifNull: ["$email", email] },
            failures: { $add: [{ $ifNull: ["$failures", 0] }, 1] },
            lockouts: { $ifNull: ["$lockouts", 0] },
          },
        },
        {
          $set: {
            lockedUntil: {
              $cond: [
                { $gte: ["$failures", maxAttempts] },
                {
                  $add: [
                    now,
                    { $min: [24 * 60 * 60 * 1000, { $multiply: [lockoutMs, { $pow: [2, "$lockouts"] }] }] },
                  ],
                },
                "$lockedUntil",
              ],
            },
            lockouts: {
              $cond: [
                { $gte: ["$failures", maxAttempts] },
                { $add: ["$lockouts", 1] },
                "$lockouts",
              ],
            },
            failures: {
              $cond: [{ $gte: ["$failures", maxAttempts] }, 0, "$failures"],
            },
            updatedAt: now,
          },
        },
      ];
    return this.Model.findOneAndUpdate({ email }, update, { upsert: true, new: true })
      .catch((error) => {
        if (error.code !== 11000) throw error;
        return this.Model.findOneAndUpdate({ email }, update, { new: true });
      });
  }

  clear(email) {
    return this.Model.deleteOne({ email });
  }
}
