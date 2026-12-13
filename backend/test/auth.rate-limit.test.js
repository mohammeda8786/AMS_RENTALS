import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { createAuthRateLimiters } from "../src/modules/auth/rate-limit.js";

async function createApp(limits) {
  const app = express();
  app.use(express.json());
  app.post("/login", limits.loginIpLimiter, limits.loginEmailLimiter, (_req, res) => res.sendStatus(204));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/login`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    }),
  };
}

async function request(url, email) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });
  await response.arrayBuffer();
  return response.status;
}

test("login requests are limited by normalized email", async (t) => {
  const app = await createApp(createAuthRateLimiters({ loginIpLimit: 20, loginEmailLimit: 3 }));
  t.after(() => app.close());

  assert.equal(await request(app.url, "user@example.com"), 204);
  assert.equal(await request(app.url, "User@Example.com"), 204);
  assert.equal(await request(app.url, " user@example.com "), 204);
  assert.equal(await request(app.url, "USER@example.com"), 429);
});

test("login requests are independently limited by client IP", async (t) => {
  const app = await createApp(createAuthRateLimiters({ loginIpLimit: 3, loginEmailLimit: 20 }));
  t.after(() => app.close());

  assert.equal(await request(app.url, "one@example.com"), 204);
  assert.equal(await request(app.url, "two@example.com"), 204);
  assert.equal(await request(app.url, "three@example.com"), 204);
  assert.equal(await request(app.url, "four@example.com"), 429);
});
