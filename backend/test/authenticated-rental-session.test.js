import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";

process.env.NODE_ENV = "production";
process.env.AUTH_ENABLED = "true";
process.env.DEMO_MODE = "false";
process.env.CLIENT_URL = "https://ams-rentals-iugl-fawn.vercel.app";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/vandiren-authenticated-rental-tests";
process.env.JWT_SECRET = "authenticated-rental-session-test-secret";
process.env.JWT_EXPIRES_IN = "1h";
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

const express = (await import("express")).default;
const { errorHandler } = await import("../src/common/middleware/error.middleware.js");
const { requireAuth } = await import("../src/common/middleware/auth.middleware.js");
const { securityMiddleware } = await import("../src/common/middleware/security.middleware.js");
const { User } = await import("../src/models/User.js");
const { RentalAccount } = await import("../src/modules/accounting/rental-account.model.js");
const { createAuthController } = await import("../src/modules/auth/auth.controller.js");
const { default: accountingRouter } = await import("../src/modules/accounting/accounting.routes.js");

test("production session cookies persist across rental creation, collection, and logout", async () => {
  const sessionVersion = { value: 0 };
  const user = {
    _id: "507f1f77bcf86cd799439011",
    id: "507f1f77bcf86cd799439011",
    name: "Test Owner",
    email: "owner@example.com",
    role: "owner",
    business: "507f1f77bcf86cd799439012",
    active: true,
    permissions: [],
  };
  const csrfToken = "c".repeat(64);
  const sessionToken = jwt.sign({
    sub: user.id,
    tokenType: "session",
    ver: 0,
    csrf: csrfToken,
  }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const authController = createAuthController({
    authService: {
      login: async () => ({ token: sessionToken, csrfToken, user }),
      logout: async () => { sessionVersion.value += 1; },
    },
  });
  const originals = {
    findById: User.findById,
    create: RentalAccount.create,
    findOne: RentalAccount.findOne,
    findOneAndUpdate: RentalAccount.findOneAndUpdate,
  };
  let account;
  const rentalId = "507f1f77bcf86cd799439013";
  User.findById = async (id) => (id === user.id
    ? { ...user, sessionVersion: sessionVersion.value }
    : null);
  RentalAccount.create = async (values) => {
    account = {
      ...values,
      _id: rentalId,
      status: "active",
      paidTotal: 0,
      payments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return account;
  };
  RentalAccount.findOne = () => ({ lean: async () => account });
  RentalAccount.findOneAndUpdate = async (_filter, update) => {
    account = {
      ...account,
      ...update.$set,
      payments: [...account.payments, update.$push.payments],
    };
    return account;
  };

  const app = express();
  app.use(...securityMiddleware);
  app.use(express.json());
  app.post("/api/v1/auth/login", authController.login);
  app.get("/api/v1/auth/me", requireAuth, authController.me);
  app.post("/api/v1/auth/logout", requireAuth, authController.logout);
  app.use("/api/v1/accounting", accountingRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
    const originHeaders = { Origin: process.env.CLIENT_URL };
    const loginResponse = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { ...originHeaders, "content-type": "application/json" },
      body: JSON.stringify({ email: user.email, password: "valid-password" }),
    });
    assert.equal(loginResponse.status, 200);
    assert.equal(loginResponse.headers.get("access-control-allow-credentials"), "true");
    const setCookies = loginResponse.headers.getSetCookie();
    const sessionCookie = setCookies.find((cookie) => cookie.startsWith("vandiren_session="));
    const csrfCookie = setCookies.find((cookie) => cookie.startsWith("vandiren_csrf="));
    assert.ok(sessionCookie);
    assert.ok(csrfCookie);
    assert.match(sessionCookie, /;\s*Path=\/api\/v1/i);
    assert.match(sessionCookie, /;\s*Secure/i);
    assert.match(sessionCookie, /;\s*HttpOnly/i);
    assert.match(sessionCookie, /;\s*SameSite=None/i);
    assert.doesNotMatch(sessionCookie, /;\s*Domain=/i);
    assert.match(csrfCookie, /;\s*Secure/i);
    assert.doesNotMatch(csrfCookie, /;\s*HttpOnly/i);
    assert.doesNotMatch(csrfCookie, /;\s*Domain=/i);
    const cookieHeader = setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
    const csrfHeader = { "X-CSRF-Token": csrfToken };

    const sessionResponse = await fetch(`${baseUrl}/auth/me`, {
      headers: { ...originHeaders, Cookie: cookieHeader },
    });
    assert.equal(sessionResponse.status, 200);
    assert.equal((await sessionResponse.json()).data.user.id, user.id);

    const csrfDeniedResponse = await fetch(`${baseUrl}/accounting/rentals`, {
      method: "POST",
      headers: { ...originHeaders, "content-type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({}),
    });
    assert.equal(csrfDeniedResponse.status, 403);

    const rentalResponse = await fetch(`${baseUrl}/accounting/rentals`, {
      method: "POST",
      headers: { ...originHeaders, "content-type": "application/json", Cookie: cookieHeader, ...csrfHeader },
      body: JSON.stringify({
        cartNumber: "cart-12",
        renterName: "Test Renter",
        renterPhone: "+919876543210",
        renterAddress: "Test address",
        aadhaarNumber: "1234 5678 9012",
        cartType: "Normal Vandi",
        dailyRate: 100,
        startDate: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      }),
    });
    assert.equal(rentalResponse.status, 201);

    const paymentResponse = await fetch(`${baseUrl}/accounting/rentals/${rentalId}/payments`, {
      method: "POST",
      headers: { ...originHeaders, "content-type": "application/json", Cookie: cookieHeader, ...csrfHeader },
      body: JSON.stringify({ amount: 25, mode: "online" }),
    });
    assert.equal(paymentResponse.status, 201);
    assert.equal((await paymentResponse.json()).data.payments[0].amount, 25);

    const logoutResponse = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: { ...originHeaders, Cookie: cookieHeader, ...csrfHeader },
    });
    assert.equal(logoutResponse.status, 200);
    assert.ok(logoutResponse.headers.getSetCookie().every((cookie) => /;\s*Path=\/api\/v1/i.test(cookie)));
    const expiredSession = logoutResponse.headers.getSetCookie()
      .find((cookie) => cookie.startsWith("vandiren_session="));
    assert.match(expiredSession, /;\s*Expires=Thu, 01 Jan 1970/i);

    const staleSessionResponse = await fetch(`${baseUrl}/auth/me`, {
      headers: { ...originHeaders, Cookie: cookieHeader },
    });
    assert.equal(staleSessionResponse.status, 401);
  } finally {
    User.findById = originals.findById;
    RentalAccount.create = originals.create;
    RentalAccount.findOne = originals.findOne;
    RentalAccount.findOneAndUpdate = originals.findOneAndUpdate;
    await new Promise((resolve) => server.close(resolve));
  }
});
