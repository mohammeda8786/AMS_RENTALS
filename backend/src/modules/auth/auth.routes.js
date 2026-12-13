import { Router } from "express";
import { env } from "../../config/env.js";
import { allowRoles, requireAuth } from "../../common/middleware/auth.middleware.js";
import { AuthRepository } from "./auth.repository.js";
import { AuthService } from "./auth.service.js";
import { LoginAttemptRepository } from "./login-attempt.repository.js";
import { RecoveryService } from "./recovery.service.js";
import { createAuthRateLimiters } from "./rate-limit.js";
import { createAuthController } from "./auth.controller.js";

const router = Router();
const authService = new AuthService({
  userRepository: new AuthRepository(),
  attemptRepository: new LoginAttemptRepository(),
  recoveryService: new RecoveryService(),
  jwtSecret: env.jwtSecret,
  jwtExpiresIn: env.jwtExpiresIn,
  jwtExpiresMs: env.jwtExpiresMs,
  maxAttempts: env.authMaxAttempts,
  lockoutMinutes: env.authLockoutMinutes,
});
const controller = createAuthController({ authService });
const { loginIpLimiter, loginEmailLimiter, credentialIpLimiter } = createAuthRateLimiters();

router.post("/login", loginIpLimiter, loginEmailLimiter, controller.login);
router.post("/register", credentialIpLimiter, loginEmailLimiter, controller.register);
router.post("/register-owner", credentialIpLimiter, controller.registerOwner);
router.post("/activate", credentialIpLimiter, controller.activate);
router.post("/reset-password", credentialIpLimiter, controller.resetPassword);
router.post("/change-password", requireAuth, controller.changePassword);
router.post("/credentials", requireAuth, allowRoles("owner"), controller.issueCredential);
router.get("/me", requireAuth, controller.me);
router.post("/logout", requireAuth, controller.logout);

export default router;
