import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";

const algorithm = "aes-256-gcm";

function getEncryptionKey() {
  return Buffer.from(env.aadhaarEncryptionKey, "base64");
}

export function encryptAadhaar(aadhaarNumber) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(algorithm, getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(aadhaarNumber, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${authTag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptAadhaar(encryptedValue) {
  const [version, encodedIv, encodedAuthTag, encodedCiphertext, extra] = encryptedValue.split(".");
  if (version !== "v1" || !encodedIv || !encodedAuthTag || !encodedCiphertext || extra !== undefined) {
    throw new Error("Stored Aadhaar data is invalid");
  }

  const decipher = createDecipheriv(
    algorithm,
    getEncryptionKey(),
    Buffer.from(encodedIv, "base64url")
  );
  decipher.setAuthTag(Buffer.from(encodedAuthTag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encodedCiphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
