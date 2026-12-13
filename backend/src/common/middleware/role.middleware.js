import { env } from "../../config/env.js";
import { getMenuAccess } from "../utils/menu-access.js";

export const allowRoles = (...roles) => (req, res, next) => {
  if (env.demoMode && !env.authEnabled) return next();
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: "You don't have permission to do that" });
  }
  return next();
};

export const requireMenuAccess = (menu) => (req, res, next) => {
  if (env.demoMode && !env.authEnabled) return next();
  if (req.user.role !== "owner" && !getMenuAccess(req.user).includes(menu)) {
    return res.status(403).json({ success: false, message: "This menu has not been assigned to your account" });
  }
  return next();
};
