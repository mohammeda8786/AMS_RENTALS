import jwt from "jsonwebtoken";
import { timingSafeEqual } from "node:crypto";
import { User } from "../../models/User.js";
import { env } from "../../config/env.js";
import { getDemoOwnerContext } from "../../config/demo-owner.js";
export { allowRoles, requireMenuAccess } from "./role.middleware.js";

const SESSION_COOKIE = "vandiren_session";
const CSRF_COOKIE = "vandiren_csrf";

const readCookie = (request, name) => {
  const cookie = request.headers.cookie?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return cookie ? cookie.slice(name.length + 1) : null;
};

const matchesToken = (actual, expected) => {
  const actualBytes = Buffer.from(actual || "");
  const expectedBytes = Buffer.from(expected || "");
  return actualBytes.length === expectedBytes.length
    && actualBytes.length > 0
    && timingSafeEqual(actualBytes, expectedBytes);
};

export const setSessionCookies = (res, session) => {
  const options = {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: env.nodeEnv === "production" ? "none" : "lax",
    path: "/api/v1",
    maxAge: env.jwtExpiresMs,
  };
  res.cookie(SESSION_COOKIE, session.token, options);
  res.cookie(CSRF_COOKIE, session.csrfToken, { ...options, httpOnly: false });
};

export const clearSessionCookies = (res) => {
  const options = {
    secure: env.nodeEnv === "production",
    sameSite: env.nodeEnv === "production" ? "none" : "lax",
    path: "/api/v1",
  };
  res.clearCookie(SESSION_COOKIE, { ...options, httpOnly: true });
  res.clearCookie(CSRF_COOKIE, { ...options, httpOnly: false });
};

export const requireAuth = async (req, res, next) => {
  try {
    if (env.demoMode && !env.authEnabled) {
      req.user = getDemoOwnerContext();
      req.csrfToken = null;
      return next();
    }

    const token = readCookie(req, SESSION_COOKIE);
    if (!token) return res.status(401).json({ success: false, message: "Please sign in to continue" });

    const payload = jwt.verify(token, env.jwtSecret);
    if (!payload.sub || (payload.tokenType && payload.tokenType !== "session")) {
      return res.status(401).json({ success: false, message: "Your session is no longer valid" });
    }
    const user = await User.findById(payload.sub);
    if (
      !user
      || !user.active
      || (payload.ver ?? 0) !== (user.sessionVersion ?? 0)
    ) {
      return res.status(401).json({ success: false, message: "Your session is no longer valid" });
    }

    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      const csrfCookie = readCookie(req, CSRF_COOKIE);
      if (!matchesToken(req.get("x-csrf-token"), payload.csrf)
        || !matchesToken(csrfCookie, payload.csrf)) {
        return res.status(403).json({ success: false, message: "Request could not be verified" });
      }
    }

    req.user = user;
    req.csrfToken = payload.csrf;
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Your session has expired. Please sign in again." });
    }
    return next(error);
  }
};

