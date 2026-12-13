import assert from "node:assert/strict";
import { test } from "node:test";

process.env.NODE_ENV = "test";
process.env.AUTH_ENABLED = "true";
process.env.DEMO_MODE = "false";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/vandiren_test";
process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters-long";
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 5).toString("base64");

const { requireMenuAccess } = await import("../src/common/middleware/role.middleware.js");

function responseHarness() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("menu access middleware permits assigned menus and denies unassigned menus", () => {
  const middleware = requireMenuAccess("rent-collector");
  const assignedResponse = responseHarness();
  let assignedNextCalled = false;
  middleware(
    { user: { role: "collector", menuAccess: ["rent-collector"] } },
    assignedResponse,
    () => { assignedNextCalled = true; }
  );
  assert.equal(assignedNextCalled, true);

  const deniedResponse = responseHarness();
  let deniedNextCalled = false;
  middleware(
    { user: { role: "collector", menuAccess: ["catalogue"] } },
    deniedResponse,
    () => { deniedNextCalled = true; }
  );
  assert.equal(deniedNextCalled, false);
  assert.equal(deniedResponse.statusCode, 403);
  assert.match(deniedResponse.body.message, /not been assigned/);
});
