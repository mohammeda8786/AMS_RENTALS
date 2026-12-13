import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";

process.env.NODE_ENV = "test";
process.env.AUTH_ENABLED = "true";
process.env.DEMO_MODE = "false";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/vandiren-auth-tests";
process.env.JWT_SECRET = "auth-middleware-test-secret-that-is-long-enough";
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 2).toString("base64");
const { requireAuth } = await import("../src/common/middleware/auth.middleware.js");
const { User } = await import("../src/models/User.js");
const secret = process.env.JWT_SECRET;

function requestFor(token, csrfToken, method = "POST", headerToken = csrfToken) {
  return {
    method,
    headers: {
      cookie: `vandiren_session=${token}; vandiren_csrf=${csrfToken}`,
    },
    get(name) {
      return name.toLowerCase() === "x-csrf-token" ? headerToken : null;
    },
  };
}

function responseHarness() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("cookie sessions require a matching CSRF cookie and request header for writes", async () => {
  const csrfToken = "f".repeat(64);
  const token = jwt.sign({ sub: "user-1", tokenType: "session", ver: 2, csrf: csrfToken }, secret, { expiresIn: "1h" });
  const existingFindById = User.findById;
  User.findById = async () => ({ _id: "user-1", active: true, sessionVersion: 2 });
  try {
    let nextCalled = false;
    const success = responseHarness();
    await requireAuth(requestFor(token, csrfToken), success, () => { nextCalled = true; });
    assert.equal(nextCalled, true);

    nextCalled = false;
    const denied = responseHarness();
    await requireAuth(requestFor(token, csrfToken, "POST", "incorrect"), denied, () => { nextCalled = true; });
    assert.equal(denied.statusCode, 403);
    assert.equal(nextCalled, false);

    const readOnly = responseHarness();
    await requireAuth(requestFor(token, csrfToken, "GET", null), readOnly, () => { nextCalled = true; });
    assert.equal(readOnly.statusCode, 200);
  } finally {
    User.findById = existingFindById;
  }
});

test("revoked session versions and expired JWTs are rejected", async () => {
  const csrfToken = "e".repeat(64);
  const existingFindById = User.findById;
  User.findById = async () => ({ _id: "user-1", active: true, sessionVersion: 3 });
  try {
    const currentToken = jwt.sign({ sub: "user-1", tokenType: "session", ver: 2, csrf: csrfToken }, secret, { expiresIn: "1h" });
    const revoked = responseHarness();
    await requireAuth(requestFor(currentToken, csrfToken, "GET"), revoked, () => assert.fail("revoked session passed"));
    assert.equal(revoked.statusCode, 401);

    const expiredToken = jwt.sign({ sub: "user-1", tokenType: "session", ver: 3, csrf: csrfToken }, secret, { expiresIn: "-1s" });
    const expired = responseHarness();
    await requireAuth(requestFor(expiredToken, csrfToken, "GET"), expired, () => assert.fail("expired session passed"));
    assert.equal(expired.statusCode, 401);
  } finally {
    User.findById = existingFindById;
  }
});
