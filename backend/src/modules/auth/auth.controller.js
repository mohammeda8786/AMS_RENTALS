import {
  activateSchema,
  changePasswordSchema,
  issueCredentialSchema,
  loginSchema,
  registerOwnerSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.validation.js";
import { clearSessionCookies, setSessionCookies } from "../../common/middleware/auth.middleware.js";
import { getMenuAccess } from "../../common/utils/menu-access.js";

const validate = (schema, input) => {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const error = new Error(parsed.error.issues[0]?.message || "Invalid request");
    error.status = 400;
    throw error;
  }
  return parsed.data;
};

const sendSession = (res, session, extra = {}) => {
  setSessionCookies(res, session);
  const { token: _token, ...data } = session;
  res.json({ success: true, data: { ...data, ...extra } });
};

export function createAuthController({ authService }) {
  return {
    login: async (req, res) => {
      const input = validate(loginSchema, req.body);
      sendSession(res, await authService.login(input.email, input.password));
    },
    register: async (req, res) => {
      const input = validate(registerSchema, req.body);
      const session = input.credential
        ? await authService.activate(input)
        : await authService.registerCustomer(input);
      sendSession(res, session);
    },
    registerOwner: async (req, res) => {
      const input = validate(registerOwnerSchema, req.body);
      sendSession(res, await authService.registerOwner(input));
    },
    activate: async (req, res) => {
      const input = validate(activateSchema, req.body);
      sendSession(res, await authService.activate(input));
    },
    changePassword: async (req, res) => {
      const input = validate(changePasswordSchema, req.body);
      await authService.changePassword({ user: req.user, ...input });
      clearSessionCookies(res);
      res.json({ success: true, message: "Password changed. Sign in again to continue." });
    },
    resetPassword: async (req, res) => {
      const input = validate(resetPasswordSchema, req.body);
      await authService.resetPassword(input);
      clearSessionCookies(res);
      res.json({ success: true, message: "Password reset. Sign in with your new password." });
    },
    issueCredential: async (req, res) => {
      const input = validate(issueCredentialSchema, req.body);
      const result = await authService.issueCredential({ owner: req.user, input });
      res.status(201).json({ success: true, data: result });
    },
    me: (req, res) => {
      const user = req.user;
      res.json({
        success: true,
        data: {
          csrfToken: req.csrfToken,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            businessId: user.business?._id?.toString?.() || user.business?.toString?.() || null,
            permissions: user.permissions || [],
            menuAccess: getMenuAccess(user),
          },
        },
      });
    },
    logout: async (req, res) => {
      await authService.logout(req.user._id);
      clearSessionCookies(res);
      res.json({ success: true, message: "Signed out successfully." });
    },
  };
}
