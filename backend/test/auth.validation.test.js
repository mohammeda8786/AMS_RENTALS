import test from "node:test";
import assert from "node:assert/strict";
import {
  activateSchema,
  issueCredentialSchema,
  loginSchema,
  registerOwnerSchema,
  registerSchema,
} from "../src/modules/auth/auth.validation.js";
import { Activation } from "../src/modules/auth/activation.model.js";
import { User } from "../src/models/User.js";
import { hashCredential, RecoveryService } from "../src/modules/auth/recovery.service.js";

const password = "a-unique-and-long-passphrase";
const email = "owner@example.com";

test("login validates and normalizes email addresses", () => {
  const parsed = loginSchema.safeParse({ email: " Owner@Example.com ", password: "pass" });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.email, email);
  assert.equal(loginSchema.safeParse({ email: "not-an-email", password }).success, false);
  assert.equal(loginSchema.safeParse({ email, password: "" }).success, false);
});

test("public registration requires a strong matching password and cannot select a role", () => {
  const parsed = registerSchema.safeParse({
    name: "Customer",
    email: "CUSTOMER@example.com",
    password,
    confirmPassword: password,
    role: "owner",
  });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.role, undefined);
  assert.equal(parsed.data.email, "customer@example.com");
  assert.equal(registerSchema.safeParse({
    name: "Customer",
    email,
    password: "short",
    confirmPassword: "short",
  }).success, false);
  assert.equal(registerSchema.safeParse({
    name: "Customer",
    email,
    password,
    confirmPassword: "a-different-long-passphrase",
  }).success, false);
});

test("owner setup and account activation require high-entropy credentials and matching passwords", () => {
  assert.equal(registerOwnerSchema.safeParse({
    setupCredential: "x".repeat(32),
    email,
    name: "Owner",
    businessName: "Cart House",
    password,
    confirmPassword: password,
  }).success, true);
  assert.equal(registerOwnerSchema.safeParse({
    email,
    name: "Owner",
    businessName: "Cart House",
    password,
    confirmPassword: password,
  }).success, false);
  assert.equal(activateSchema.safeParse({
    credential: "x".repeat(32),
    email,
    password,
    confirmPassword: password,
  }).success, true);
  assert.equal(activateSchema.safeParse({
    credential: "x".repeat(32),
    email: "invalid",
    password,
    confirmPassword: password,
  }).success, false);
});

test("owner credential issuance requires target email and account binding", () => {
  assert.equal(issueCredentialSchema.safeParse({
    action: "activate",
    role: "collector",
    name: "Collector",
    email,
  }).success, true);
  assert.equal(issueCredentialSchema.safeParse({
    action: "activate",
    role: "customer",
    customerId: "507f1f77bcf86cd799439011",
    email,
  }).success, true);
  assert.equal(issueCredentialSchema.safeParse({ action: "reset", email }).success, true);
  assert.equal(issueCredentialSchema.safeParse({ action: "activate", role: "owner", email }).success, false);
});

test("activation credentials are hashed, one-use, and have a MongoDB TTL index", () => {
  const indexes = Activation.schema.indexes();
  const credentialHash = Activation.schema.path("credentialHash");
  assert.equal(credentialHash.options.select, false);
  assert.equal(Activation.schema.path("type").enumValues.includes("email_migration"), true);
  assert.equal(indexes.some(([keys, options]) => keys.expiresAt === 1 && options.expireAfterSeconds === 0), true);
});

test("activation credentials are hashed, expire, and cannot be consumed twice", async () => {
  let now = new Date("2026-01-01T00:00:00Z");
  const records = new Map();
  const matches = (filter) => {
    const record = records.get(filter.credentialHash);
    if (!record || !filter.type.$in.includes(record.type) || record.consumedAt) return null;
    if (filter.user && String(filter.user) !== String(record.user)) return null;
    return filter.$or.some((condition) => condition.expiresAt === null
      ? record.expiresAt === null
      : record.expiresAt && record.expiresAt > condition.expiresAt.$gt) ? record : null;
  };
  const model = {
    async create(record) {
      records.set(record.credentialHash, { ...record, consumedAt: null });
    },
    async updateMany() {},
    async findOne(filter) { return matches(filter); },
    async findOneAndUpdate(filter, update) {
      const record = matches(filter);
      if (!record) return null;
      record.consumedAt = update.$set.consumedAt;
      return record;
    },
  };
  const recovery = new RecoveryService({ activationModel: model, clock: () => now });
  const issued = await recovery.issue({
    type: "email_migration",
    email,
    user: "legacy-user",
    expiresInMs: 1000,
  });
  const tokenHash = hashCredential(issued.credential);
  assert.equal(records.has(tokenHash), true);
  assert.equal(records.has(issued.credential), false);
  assert.equal((await recovery.consume({
    credential: issued.credential,
    types: ["email_migration"],
  })).user, "legacy-user");
  assert.equal(await recovery.consume({
    credential: issued.credential,
    types: ["email_migration"],
  }), null);

  const expiring = await recovery.issue({ type: "email_owner_setup", expiresInMs: 1000 });
  now = new Date(now.getTime() + 1001);
  assert.equal(await recovery.consume({
    credential: expiring.credential,
    types: ["email_owner_setup"],
  }), null);
});

test("user passwords are excluded from default MongoDB queries and email has a unique index", () => {
  assert.equal(User.schema.path("passwordHash").options.select, false);
  assert.equal(User.schema.indexes().some(([keys, options]) => keys.email === 1 && options.unique), true);
});
