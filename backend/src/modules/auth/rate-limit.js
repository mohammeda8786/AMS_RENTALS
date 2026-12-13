import { rateLimit } from "express-rate-limit";

export function createAuthRateLimiters({
  loginIpLimit = 30,
  loginEmailLimit = 10,
  credentialIpLimit = 20,
} = {}) {
  const shared = {
    windowMs: 15 * 60 * 1000,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    validate: { forwardedHeader: process.env.VERCEL !== "1" },
  };
  return {
    loginIpLimiter: rateLimit({
      ...shared,
      limit: loginIpLimit,
      message: { success: false, message: "Too many requests. Please wait before trying again." },
    }),
    loginEmailLimiter: rateLimit({
      ...shared,
      limit: loginEmailLimit,
      keyGenerator: (req) => String(req.body?.email ?? "").trim().toLowerCase() || "invalid-email",
      validate: { keyGeneratorIpFallback: false },
      message: { success: false, message: "Too many requests for this email. Please wait before trying again." },
    }),
    credentialIpLimiter: rateLimit({
      ...shared,
      limit: credentialIpLimit,
    }),
  };
}
