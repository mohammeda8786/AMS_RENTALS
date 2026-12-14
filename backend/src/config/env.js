import dotenv from "dotenv";

dotenv.config();

const port = Number(process.env.PORT ?? 5000);
const nodeEnv = process.env.NODE_ENV ?? "development";
const isProduction = nodeEnv.toLowerCase() === "production";
const configuredClientUrl = process.env.CLIENT_URL ?? (isProduction ? "" : "http://localhost:5173");
const readBoolean = (name, fallback) => {
  const value = process.env[name];
  if (value === undefined) return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${name} must be "true" or "false"`);
};
const authEnabled = readBoolean("AUTH_ENABLED", true);
const demoMode = readBoolean("DEMO_MODE", false);

if (isProduction && (!authEnabled || demoMode)) {
  throw new Error("Production requires AUTH_ENABLED=true and DEMO_MODE=false.");
}
if (!authEnabled && !demoMode) {
  throw new Error("AUTH_ENABLED=false is only allowed when DEMO_MODE=true.");
}
if (demoMode && authEnabled) {
  throw new Error("DEMO_MODE=true requires AUTH_ENABLED=false.");
}
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Invalid PORT configuration");
}
if (!configuredClientUrl) {
  throw new Error("CLIENT_URL is required in production");
}

let clientUrl;
try {
  const parsedClientUrl = new URL(configuredClientUrl);
  if (
    !["http:", "https:"].includes(parsedClientUrl.protocol)
    || parsedClientUrl.username
    || parsedClientUrl.password
    || parsedClientUrl.pathname !== "/"
    || parsedClientUrl.search
    || parsedClientUrl.hash
  ) {
    throw new Error();
  }
  if (isProduction && parsedClientUrl.protocol !== "https:") {
    throw new Error();
  }
  clientUrl = parsedClientUrl.origin;
} catch {
  throw new Error("CLIENT_URL must be an origin without credentials, path, query, or fragment; production requires HTTPS");
}

const demoMongoUri = process.env.DEMO_MONGO_URI ?? "mongodb://127.0.0.1:27017/vandiren_demo";
const mongoUri = demoMode ? demoMongoUri : process.env.MONGO_URI;
if (!mongoUri) {
  throw new Error("MONGO_URI is missing");
}

const aadhaarEncryptionKey = process.env.AADHAAR_ENCRYPTION_KEY ?? "";
const aadhaarEncryptionKeyBytes = Buffer.from(aadhaarEncryptionKey, "base64");
if (
  aadhaarEncryptionKeyBytes.length !== 32
  || aadhaarEncryptionKeyBytes.toString("base64") !== aadhaarEncryptionKey
) {
  throw new Error("AADHAAR_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
}

if (demoMode) {
  let demoUrl;
  try {
    demoUrl = new URL(demoMongoUri);
  } catch {
    throw new Error("DEMO_MONGO_URI must be a valid local MongoDB URI.");
  }
  if (!["mongodb:", "mongodb+srv:"].includes(demoUrl.protocol)
    || !["localhost", "127.0.0.1", "::1"].includes(demoUrl.hostname)) {
    throw new Error("DEMO_MONGO_URI must point to a local MongoDB server.");
  }
  const demoDatabase = decodeURIComponent(demoUrl.pathname.replace(/^\/+/, "")).split("/")[0];
  if (!/(?:[_-])demo$/i.test(demoDatabase)) {
    throw new Error("DEMO_MONGO_URI must use a dedicated database name ending in _demo or -demo.");
  }
}

const jwtSecret = process.env.JWT_SECRET ?? "";
const jwtExpiresIn = process.env.JWT_EXPIRES_IN ?? "1h";
const authMaxAttempts = Number(process.env.AUTH_MAX_ATTEMPTS ?? 5);
const authLockoutMinutes = Number(process.env.AUTH_LOCKOUT_MINUTES ?? 15);
const jwtDuration = /^(\d+)(s|m|h|d)$/.exec(jwtExpiresIn);
const jwtExpiresMs = jwtDuration
  ? Number(jwtDuration[1]) * ({ s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 })[jwtDuration[2]]
  : 3_600_000;

if (authEnabled && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error("Set JWT_SECRET to a random value of at least 32 characters");
}
if (authEnabled && (!jwtDuration || !Number.isSafeInteger(jwtExpiresMs) || jwtExpiresMs <= 0)) {
  throw new Error("JWT_EXPIRES_IN must be a positive duration such as 1h or 30m");
}
if (
  authEnabled
  && (!Number.isInteger(authMaxAttempts) || authMaxAttempts < 1
    || !Number.isInteger(authLockoutMinutes) || authLockoutMinutes < 1)
) {
  throw new Error("AUTH_MAX_ATTEMPTS and AUTH_LOCKOUT_MINUTES must be positive integers");
}

export const env = {
  port,
  nodeEnv,
  mongoUri,
  aadhaarEncryptionKey,
  jwtSecret,
  jwtExpiresIn,
  jwtExpiresMs,
  clientUrl,
  contactEmail: process.env.CONTACT_EMAIL ?? "",
  contactPhone: process.env.CONTACT_PHONE ?? "",
  authEnabled,
  demoMode,
  authMaxAttempts: Number.isInteger(authMaxAttempts) && authMaxAttempts > 0 ? authMaxAttempts : 5,
  authLockoutMinutes: Number.isInteger(authLockoutMinutes) && authLockoutMinutes > 0 ? authLockoutMinutes : 15,
};
