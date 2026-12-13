import { createHash, randomBytes } from "node:crypto";
import { Activation } from "./activation.model.js";

export const hashCredential = (credential) =>
  createHash("sha256").update(credential).digest("hex");

export class RecoveryService {
  constructor({ activationModel = Activation, clock = () => new Date() } = {}) {
    this.Activation = activationModel;
    this.clock = clock;
  }

  async issue({ type, phone = null, user = null, issuedBy = null, expiresInMs = null }) {
    if (user && [
      "email_activation",
      "email_reset",
      "email_migration",
      "email_owner_recovery",
    ].includes(type)) {
      await this.Activation.updateMany(
        { type, user, consumedAt: null },
        { $set: { consumedAt: this.clock() } }
      );
    }
    const credential = randomBytes(32).toString("base64url");
    const expiresAt = expiresInMs ? new Date(this.clock().getTime() + expiresInMs) : null;
    await this.Activation.create({
      credentialHash: hashCredential(credential),
      type,
      phone,
      user,
      issuedBy,
      expiresAt,
    });
    return { credential, expiresAt };
  }

  findValid({ credential, types }) {
    const now = this.clock();
    return this.Activation.findOne({
      credentialHash: hashCredential(credential),
      type: { $in: types },
      consumedAt: null,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    });
  }

  consume({ credential, types, phone }) {
    const now = this.clock();
    return this.Activation.findOneAndUpdate(
      {
        credentialHash: hashCredential(credential),
        type: { $in: types },
        consumedAt: null,
        ...(phone ? { phone } : {}),
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      },
      { $set: { consumedAt: now } },
      { new: true }
    );
  }

  async createOwnerRecoveryCodes(userId, count = 10) {
    const codes = [];
    for (let index = 0; index < count; index += 1) {
      const { credential } = await this.issue({ type: "owner_recovery", user: userId });
      codes.push(credential);
    }
    return codes;
  }
}
