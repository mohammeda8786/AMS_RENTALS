import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

process.env.NODE_ENV = "test";
process.env.AUTH_ENABLED = "false";
process.env.DEMO_MODE = "true";
process.env.DEMO_MONGO_URI = "mongodb://127.0.0.1:27017/vandiren_test_demo";
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 4).toString("base64");

const { requireAuth } = await import("../src/common/middleware/auth.middleware.js");
const { allowRoles } = await import("../src/common/middleware/role.middleware.js");
const { setDemoOwnerContextForTest } = await import("../src/config/demo-owner.js");
const { Cart } = await import("../src/models/Cart.js");
const { Customer } = await import("../src/models/Customer.js");
const { User } = await import("../src/models/User.js");
const { default: apiRouter } = await import("../src/routes/api.routes.js");
const express = (await import("express")).default;

const demoOwner = {
  _id: "demo-owner-id",
  name: "Demo Owner",
  role: "owner",
  business: "demo-business-id",
};

function responseHarness() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("demo middleware injects the owner context without a JWT and allows owner routes", async () => {
  assert.deepEqual(Cart.schema.path("type").enumValues, ["normal", "normal-with-glass"]);
  setDemoOwnerContextForTest(demoOwner);
  const response = responseHarness();
  let nextCalled = false;
  await requireAuth({ method: "GET", headers: {}, get: () => null }, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body, undefined);

  const roleResponse = responseHarness();
  let ownerRouteReached = false;
  allowRoles("owner")({ user: demoOwner }, roleResponse, () => { ownerRouteReached = true; });
  assert.equal(ownerRouteReached, true);
  assert.equal(roleResponse.statusCode, 200);
});

test("demo cart, customer, and inventory API requests work without JWTs and stay in the demo business", async () => {
  setDemoOwnerContextForTest(demoOwner);
  const originalFind = Cart.find;
  const originalCartCreate = Cart.create;
  const originalCustomerCreate = Customer.create;
  const originalUserCreate = User.create;
  let cartFilter;
  let createdCart;
  let createdCustomer;
  let createdCollector;
  Cart.find = (filter) => {
    cartFilter = filter;
    return { sort() { return this; }, lean: async () => [] };
  };
  Cart.create = async (values) => {
    createdCart = values;
    return { _id: "demo-cart-id", ...values };
  };
  Customer.create = async (values) => {
    createdCustomer = values;
    return { _id: "demo-customer-id", ...values };
  };
  User.create = async (values) => {
    createdCollector = values;
    return { _id: "demo-collector-id", ...values };
  };

  const app = express();
  app.use(express.json());
  app.use("/api/v1", apiRouter);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

    const cartsResponse = await fetch(`${baseUrl}/carts`);
    assert.equal(cartsResponse.status, 200);
    assert.deepEqual(cartFilter, { business: demoOwner.business });

    const cartResponse = await fetch(`${baseUrl}/carts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Demo Cart", type: "normal", dailyRate: 100, advance: 200 }),
    });
    assert.equal(cartResponse.status, 201);
    assert.equal(createdCart.business, demoOwner.business);

    const glassCartResponse = await fetch(`${baseUrl}/carts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Glass Demo Cart", type: "normal-with-glass", dailyRate: 120, advance: 240 }),
    });
    assert.equal(glassCartResponse.status, 201);
    assert.equal(createdCart.type, "normal-with-glass");

    const legacyTypeResponse = await fetch(`${baseUrl}/carts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Legacy Demo Cart", type: "glass-stove", dailyRate: 120, advance: 240 }),
    });
    assert.equal(legacyTypeResponse.status, 400);

    const customerResponse = await fetch(`${baseUrl}/customers`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Demo Customer", phone: "9876543210" }),
    });
    assert.equal(customerResponse.status, 201);
    assert.equal(createdCustomer.business, demoOwner.business);

    const collectorResponse = await fetch(`${baseUrl}/users`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Demo Collector" }),
    });
    assert.equal(collectorResponse.status, 201);
    assert.equal(createdCollector.role, "collector");
    assert.equal(createdCollector.business, demoOwner.business);
    assert.equal(createdCollector.passwordHash, undefined);
  } finally {
    Cart.find = originalFind;
    Cart.create = originalCartCreate;
    Customer.create = originalCustomerCreate;
    User.create = originalUserCreate;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("owner account API omits password hashes and revokes sessions on status changes", async () => {
  setDemoOwnerContextForTest(demoOwner);
  const originalFind = User.find;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  let statusFilter;
  let statusUpdate;

  User.find = () => ({
    select() { return this; },
    sort() { return this; },
    lean: async () => [
      {
        _id: "507f1f77bcf86cd799439010",
        name: "Owner",
        email: "owner@example.com",
        role: "owner",
        active: true,
        passwordHash: "$argon2id$owner-hash",
      },
      {
        _id: "507f1f77bcf86cd799439011",
        name: "Collector",
        email: "collector@example.com",
        role: "collector",
        active: true,
        passwordHash: "$argon2id$private-hash",
      },
    ],
  });
  User.findOneAndUpdate = (filter, update) => {
    statusFilter = filter;
    statusUpdate = update;
    return {
      select() { return this; },
      lean: async () => ({
        _id: filter._id,
        name: "Collector",
        email: "collector@example.com",
        role: "collector",
        active: false,
      }),
    };
  };

  const app = express();
  app.use(express.json());
  app.use("/api/v1", apiRouter);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
    const listResponse = await fetch(`${baseUrl}/users`);
    const listBody = await listResponse.json();
    assert.equal(listResponse.status, 200);
    assert.deepEqual(listBody.data.map(({ name, email, role }) => ({ name, email, role })), [
      { name: "Owner", email: "owner@example.com", role: "owner" },
      { name: "Collector", email: "collector@example.com", role: "collector" },
    ]);
    assert.equal(listBody.data.every((user) => user.hasPassword), true);
    assert.equal(listBody.data.some((user) => Object.hasOwn(user, "passwordHash")), false);
    assert.deepEqual(listBody.data.find((user) => user.role === "collector").menuAccess, [
      "rent-collector",
      "catalogue",
    ]);

    const statusResponse = await fetch(`${baseUrl}/users/507f1f77bcf86cd799439011/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: false }),
    });
    const statusBody = await statusResponse.json();
    assert.equal(statusResponse.status, 200);
    assert.equal(statusBody.data.active, false);
    assert.deepEqual(statusFilter, {
      _id: "507f1f77bcf86cd799439011",
      role: { $in: ["collector", "customer"] },
      business: demoOwner.business,
    });
    assert.deepEqual(statusUpdate, {
      $set: { active: false },
      $inc: { sessionVersion: 1 },
    });
  } finally {
    User.find = originalFind;
    User.findOneAndUpdate = originalFindOneAndUpdate;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("owner can assign only role-approved menus and menu changes revoke sessions", async () => {
  setDemoOwnerContextForTest(demoOwner);
  const originalFindOne = User.findOne;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  let assignedRole = "collector";
  let findFilter;
  let updateFilter;
  let updateValue;

  User.findOne = (filter) => {
    findFilter = filter;
    return { select: async () => ({ role: assignedRole }) };
  };
  User.findOneAndUpdate = (filter, update) => {
    updateFilter = filter;
    updateValue = update;
    return {
      select() { return this; },
      lean: async () => ({
        _id: filter._id,
        name: "Account",
        role: assignedRole,
        menuAccess: update.$set.menuAccess,
      }),
    };
  };

  const app = express();
  app.use(express.json());
  app.use("/api/v1", apiRouter);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const url = `http://127.0.0.1:${server.address().port}/api/v1/users/507f1f77bcf86cd799439011/menu-access`;
    const assignedResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ menus: ["catalogue"] }),
    });
    const assignedBody = await assignedResponse.json();
    assert.equal(assignedResponse.status, 200);
    assert.deepEqual(assignedBody.data.menuAccess, ["catalogue"]);
    assert.deepEqual(findFilter, {
      _id: "507f1f77bcf86cd799439011",
      role: { $in: ["collector", "customer"] },
      business: demoOwner.business,
    });
    assert.deepEqual(updateFilter, {
      _id: "507f1f77bcf86cd799439011",
      role: "collector",
      business: demoOwner.business,
    });
    assert.deepEqual(updateValue, {
      $set: { menuAccess: ["catalogue"] },
      $inc: { sessionVersion: 1 },
    });

    assignedRole = "customer";
    const deniedResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ menus: ["rent-collector"] }),
    });
    assert.equal(deniedResponse.status, 400);
  } finally {
    User.findOne = originalFindOne;
    User.findOneAndUpdate = originalFindOneAndUpdate;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("production environment rejects authentication bypass", () => {
  const result = spawnSync(process.execPath, [
    "--input-type=module",
    "-e",
    "import('./src/config/env.js')",
  ], {
    cwd: new URL("..", import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: "production",
      AUTH_ENABLED: "false",
      DEMO_MODE: "true",
      DEMO_MONGO_URI: "mongodb://127.0.0.1:27017/vandiren_test_demo",
    },
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Production requires AUTH_ENABLED=true and DEMO_MODE=false/);
});
