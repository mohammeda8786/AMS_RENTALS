import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";

process.env.NODE_ENV = "test";
process.env.AUTH_ENABLED = "true";
process.env.DEMO_MODE = "false";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/vandiren-security-tests";
process.env.JWT_SECRET = "security-middleware-test-secret-that-is-long-enough";
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString("base64");
process.env.CLIENT_URL = "https://ams-rentals.example";

const { securityMiddleware } = await import("../src/common/middleware/security.middleware.js");

test("CORS allows the configured credentialed origin and answers preflight requests", async () => {
  const app = express();
  app.use(...securityMiddleware);
  app.post("/api/v1/auth/login", (_req, res) => res.json({ success: true }));
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const url = `http://127.0.0.1:${server.address().port}/api/v1/auth/login`;
    const preflight = await fetch(url, {
      method: "OPTIONS",
      headers: {
        Origin: process.env.CLIENT_URL,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-csrf-token",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), process.env.CLIENT_URL);
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");
    assert.match(preflight.headers.get("access-control-allow-headers"), /x-csrf-token/i);

    const denied = await fetch(url, {
      method: "OPTIONS",
      headers: {
        Origin: "https://untrusted.example",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
