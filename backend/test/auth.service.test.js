import assert from "node:assert/strict";
import { test } from "node:test";
import argon2 from "argon2";
import jwt from "jsonwebtoken";

const SECRET = "a".repeat(48);
process.env.NODE_ENV = "test";
process.env.AUTH_ENABLED = "true";
process.env.DEMO_MODE = "false";
process.env.MONGO_URI ??= "mongodb://127.0.0.1:27017/vandiren-auth-tests";
process.env.JWT_SECRET = SECRET;
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString("base64");
const { allowRoles } = await import("../src/common/middleware/role.middleware.js");
const { AuthService } = await import("../src/modules/auth/auth.service.js");

class MemoryAttempts {
  records = new Map();

  findByEmail(email) {
    return Promise.resolve(this.records.get(email) || null);
  }

  async recordFailure({ email, now, maxAttempts, lockoutMs }) {
    const record = this.records.get(email) || { failures: 0, lockouts: 0, lockedUntil: null };
    record.failures += 1;
    if (record.failures >= maxAttempts) {
      record.failures = 0;
      record.lockouts += 1;
      record.lockedUntil = new Date(now.getTime() + lockoutMs * (2 ** (record.lockouts - 1)));
    }
    this.records.set(email, record);
    return record;
  }

  clear(email) {
    this.records.delete(email);
    return Promise.resolve();
  }
}

class MemoryUsers {
  constructor(users = [], customers = []) {
    this.users = new Map(users.map((user) => [String(user._id), user]));
    this.customers = new Map(customers.map((customer) => [String(customer._id), customer]));
  }

  findByEmail(email) {
    return Promise.resolve([...this.users.values()].find((user) => user.email === email) || null);
  }

  findByPhone(phone) {
    return Promise.resolve([...this.users.values()].find((user) => user.phone === phone) || null);
  }

  findById(id) {
    return Promise.resolve(this.users.get(String(id)) || null);
  }

  findByCustomer(customerId, business) {
    return Promise.resolve([...this.users.values()].find((user) => user.customerId === customerId
      && user.business === business && user.role === "customer") || null);
  }

  async linkCustomerAccount({ userId, customerId, businessId }) {
    const user = this.users.get(String(userId));
    if (!user || user.role !== "customer" || user.business || user.customerId) return false;
    user.business = businessId;
    user.customerId = customerId;
    user.sessionVersion += 1;
    return true;
  }

  countOwners() {
    return Promise.resolve([...this.users.values()].filter((user) => user.role === "owner").length);
  }

  async createOwner(values) {
    const user = {
      _id: "owner-created",
      id: "owner-created",
      sessionVersion: 0,
      role: "owner",
      business: "biz-created",
      ...values,
    };
    this.users.set(user._id, user);
    return user;
  }

  async createAccount(values) {
    const id = `user-${this.users.size + 1}`;
    const user = { _id: id, id, sessionVersion: 0, ...values };
    this.users.set(id, user);
    return user;
  }

  async reserveEmail({ userId, email }) {
    const user = this.users.get(String(userId));
    const duplicate = [...this.users.values()].some((candidate) => candidate.email === email && candidate !== user);
    if (!user || user.passwordHash || (user.email && user.email !== email) || duplicate) return false;
    user.email = email;
    return true;
  }

  async setPassword({ userId, email, passwordHash }) {
    const user = this.users.get(String(userId));
    if (!user || user.email !== email || user.passwordHash) return false;
    user.passwordHash = passwordHash;
    user.active = true;
    user.sessionVersion += 1;
    return true;
  }

  async changePassword({ userId, passwordHash, expectedPasswordHash }) {
    const user = this.users.get(String(userId));
    if (!user || user.passwordHash !== expectedPasswordHash) return false;
    user.passwordHash = passwordHash;
    user.sessionVersion += 1;
    return true;
  }

  findCustomer(id, business) {
    const customer = this.customers.get(String(id));
    return Promise.resolve(customer?.business === business ? customer : null);
  }

  async incrementSessionVersion(id) {
    const user = this.users.get(String(id));
    user.sessionVersion += 1;
  }
}

class MemoryRecovery {
  records = new Map();
  sequence = 0;

  add({ credential, type, email = null, user = null, expiresAt = null }) {
    this.records.set(credential, { credential, type, email, user, expiresAt, consumedAt: null });
  }

  async issue({ type, email = null, user = null, issuedBy = null, expiresInMs = null }) {
    const credential = `test-credential-${++this.sequence}-` + "x".repeat(32);
    const expiresAt = expiresInMs ? new Date(Date.now() + expiresInMs) : null;
    this.add({ credential, type, email, user, expiresAt });
    return { credential, expiresAt, issuedBy };
  }

  async findValid({ credential, types }) {
    const record = this.records.get(credential);
    if (!record || record.consumedAt || !types.includes(record.type)
      || (record.expiresAt && record.expiresAt <= new Date())) return null;
    return record;
  }

  async consume({ credential, types }) {
    const record = await this.findValid({ credential, types });
    if (!record) return null;
    record.consumedAt = new Date();
    return record;
  }
}

const testHasher = {
  hash: async (password) => `$test$${password}`,
  verify: async (hash, password) => hash === `$test$${password}`,
};

function createService({ users = [], customers = [], now = () => new Date(), hasher = testHasher } = {}) {
  const userRepository = new MemoryUsers(users, customers);
  const attemptRepository = new MemoryAttempts();
  const recoveryService = new MemoryRecovery();
  const service = new AuthService({
    userRepository,
    attemptRepository,
    recoveryService,
    jwtSecret: SECRET,
    jwtExpiresIn: "1h",
    jwtExpiresMs: 3_600_000,
    maxAttempts: 5,
    lockoutMinutes: 15,
    hasher,
    clock: now,
  });
  return { service, userRepository, attemptRepository, recoveryService };
}

test("login normalizes email and uses the database role without exposing password hashes", async () => {
  const { service } = createService({
    users: [{
      _id: "collector-1",
      name: "Collector",
      email: "worker@example.com",
      role: "collector",
      passwordHash: "$test$correct horse battery staple",
      active: true,
      sessionVersion: 4,
    }],
  });
  const session = await service.login("Worker@Example.com", "correct horse battery staple");
  const claims = jwt.verify(session.token, SECRET);

  assert.equal(session.user.role, "collector");
  assert.equal(session.user.id, "collector-1");
  assert.equal(session.user.passwordHash, undefined);
  assert.equal(claims.sub, "collector-1");
  assert.equal(claims.ver, 4);
  assert.equal(typeof claims.csrf, "string");
});

test("incorrect and unknown-account logins use one generic error", async () => {
  const { service } = createService({
    users: [{ _id: "user-1", email: "user@example.com", passwordHash: "$test$correct-password", active: true }],
  });
  await assert.rejects(service.login("user@example.com", "incorrect-password"), { message: "Email or password is incorrect." });
  await assert.rejects(service.login("unknown@example.com", "correct-password"), { message: "Email or password is incorrect." });
});

test("five failures persist progressive lockouts across service instances", async () => {
  let now = new Date("2026-01-01T00:00:00Z");
  const first = createService({
    users: [{ _id: "user-1", email: "owner@example.com", passwordHash: "$test$correct-password", active: true }],
    now: () => now,
  });
  for (let index = 0; index < 5; index += 1) {
    await assert.rejects(first.service.login("owner@example.com", "incorrect-password"));
  }
  assert.equal(
    (await first.attemptRepository.findByEmail("owner@example.com")).lockedUntil.getTime(),
    now.getTime() + 15 * 60_000
  );
  await assert.rejects(first.service.login("owner@example.com", "correct-password"));

  const restartedService = new AuthService({
    userRepository: first.userRepository,
    attemptRepository: first.attemptRepository,
    recoveryService: first.recoveryService,
    jwtSecret: SECRET,
    hasher: testHasher,
    clock: () => now,
  });
  await assert.rejects(restartedService.login("owner@example.com", "correct-password"));

  now = new Date(now.getTime() + 15 * 60_000);
  for (let index = 0; index < 5; index += 1) {
    await assert.rejects(first.service.login("owner@example.com", "incorrect-password"));
  }
  assert.equal(
    (await first.attemptRepository.findByEmail("owner@example.com")).lockedUntil.getTime(),
    now.getTime() + 30 * 60_000
  );
});

test("public registration hashes passwords and cannot grant privileged roles", async () => {
  const { service, userRepository } = createService({ hasher: argon2 });
  const session = await service.registerCustomer({
    name: "New Customer",
    email: "  Customer@Example.com ",
    password: "a-unique-and-long-passphrase",
  });
  const account = await userRepository.findById(session.user.id);

  assert.equal(account.email, "customer@example.com");
  assert.equal(account.role, "customer");
  assert.equal(account.business, null);
  assert.match(account.passwordHash, /^\$argon2id\$/);
  assert.equal(await argon2.verify(account.passwordHash, "a-unique-and-long-passphrase"), true);
  assert.equal(session.user.passwordHash, undefined);
});

test("duplicate email registrations are rejected", async () => {
  const { service } = createService({
    users: [{ _id: "user-1", email: "existing@example.com", role: "customer" }],
  });
  await assert.rejects(service.registerCustomer({
    name: "Duplicate",
    email: "EXISTING@example.com",
    password: "a-unique-and-long-passphrase",
  }), { status: 409 });
});

test("initial owner registration requires a single-use setup credential", async () => {
  const { service, userRepository, recoveryService } = createService();
  const expiredCredential = "expired-owner-setup-credential-" + "x".repeat(12);
  recoveryService.add({
    credential: expiredCredential,
    type: "email_owner_setup",
    expiresAt: new Date(Date.now() - 1),
  });
  await assert.rejects(service.registerOwner({
    setupCredential: expiredCredential,
    email: "owner@example.com",
    name: "Owner",
    businessName: "Cart House",
    password: "a-unique-and-long-passphrase",
  }));

  const setupCredential = "valid-owner-setup-credential-" + "x".repeat(16);
  recoveryService.add({ credential: setupCredential, type: "email_owner_setup" });
  const session = await service.registerOwner({
    setupCredential,
    email: "owner@example.com",
    name: "Owner",
    businessName: "Cart House",
    password: "a-unique-and-long-passphrase",
  });
  const created = await userRepository.findById(session.user.id);

  assert.equal(created.role, "owner");
  assert.equal(created.business, "biz-created");
  assert.equal(created.email, "owner@example.com");
  await assert.rejects(service.registerOwner({
    setupCredential,
    email: "other@example.com",
    name: "Other",
    businessName: "Other business",
    password: "a-unique-and-long-passphrase",
  }));
  await assert.rejects(service.registerOwner({
    setupCredential: "another-credential-" + "x".repeat(20),
    email: "other@example.com",
    name: "Other",
    businessName: "Other business",
    password: "a-unique-and-long-passphrase",
  }), { status: 409 });
});

test("activation preserves an existing account ID, role, and business relationship", async () => {
  const legacy = {
    _id: "legacy-user",
    id: "legacy-user",
    name: "Collector",
    phone: "9876543210",
    role: "collector",
    business: "biz-old",
    customerId: null,
    sessionVersion: 0,
    active: true,
  };
  const { service, userRepository, recoveryService } = createService({ users: [legacy] });
  const credential = "single-use-activation-credential-" + "x".repeat(10);
  recoveryService.add({ credential, type: "email_migration", user: legacy._id });

  const session = await service.activate({
    credential,
    email: "collector@example.com",
    password: "a-unique-and-long-passphrase",
  });
  const migrated = await userRepository.findById("legacy-user");
  assert.equal(session.user.id, "legacy-user");
  assert.equal(migrated.business, "biz-old");
  assert.equal(migrated.role, "collector");
  assert.equal(migrated.email, "collector@example.com");
  assert.equal(migrated.passwordHash, "$test$a-unique-and-long-passphrase");
  assert.equal(migrated.sessionVersion, 1);
  await assert.rejects(service.activate({
    credential,
    email: "collector@example.com",
    password: "a-unique-and-long-passphrase",
  }));
});

test("activation credentials cannot be reused for a different email", async () => {
  const legacy = { _id: "legacy-user", role: "customer", business: "biz-1", active: true };
  const { service, recoveryService } = createService({ users: [legacy] });
  const credential = "single-use-activation-credential-" + "x".repeat(10);
  recoveryService.add({ credential, type: "email_activation", email: "bound@example.com", user: legacy._id });
  await assert.rejects(service.activate({
    credential,
    email: "attacker@example.com",
    password: "a-unique-and-long-passphrase",
  }));
  assert.equal((await recoveryService.findValid({ credential, types: ["email_activation"] })).consumedAt, null);
});

test("owner-issued collector and customer activation credentials remain bound to their accounts", async () => {
  const customer = { _id: "customer-1", name: "Customer", phone: "9876543210", business: "biz-1" };
  const owner = { _id: "owner-1", business: "biz-1", role: "owner" };
  const { service, userRepository, recoveryService } = createService({ customers: [customer] });
  const collectorCredential = await service.issueCredential({
    owner,
    input: { action: "activate", role: "collector", email: "worker@example.com", phone: "+919123456789", name: "Collector" },
  });
  const customerCredential = await service.issueCredential({
    owner,
    input: { action: "activate", role: "customer", customerId: "customer-1", email: "customer@example.com" },
  });
  const collector = await userRepository.findByEmail("worker@example.com");
  const customerAccount = await userRepository.findByEmail("customer@example.com");

  assert.equal(collector.role, "collector");
  assert.equal(customerAccount.customerId, "customer-1");
  assert.equal((await recoveryService.findValid({ credential: collectorCredential.credential, types: ["email_activation"] })).user, collector._id);
  assert.equal((await recoveryService.findValid({ credential: customerCredential.credential, types: ["email_activation"] })).user, customerAccount._id);

  const [activatedCollector, activatedCustomer] = await Promise.all([
    service.activate({
      credential: collectorCredential.credential,
      email: "worker@example.com",
      password: "a-unique-and-long-passphrase",
    }),
    service.activate({
      credential: customerCredential.credential,
      email: "customer@example.com",
      password: "a-unique-and-long-passphrase",
    }),
  ]);
  assert.equal(activatedCollector.user.role, "collector");
  assert.equal(activatedCustomer.user.role, "customer");
});

test("owner can link a public customer login to an existing customer record", async () => {
  const customer = { _id: "customer-1", name: "Customer", phone: "9876543210", business: "biz-1" };
  const account = {
    _id: "public-customer",
    email: "customer@example.com",
    role: "customer",
    business: null,
    customerId: null,
    passwordHash: "$test$already-set",
    sessionVersion: 0,
  };
  const { service, userRepository } = createService({ users: [account], customers: [customer] });
  const result = await service.issueCredential({
    owner: { _id: "owner-1", business: "biz-1", role: "owner" },
    input: { action: "activate", role: "customer", customerId: "customer-1", email: "customer@example.com" },
  });

  assert.deepEqual(result, { linked: true });
  assert.equal((await userRepository.findById(account._id)).business, "biz-1");
  assert.equal((await userRepository.findById(account._id)).customerId, "customer-1");
  assert.equal((await userRepository.findById(account._id)).passwordHash, "$test$already-set");
  assert.equal((await userRepository.findById(account._id)).sessionVersion, 1);
});

test("secure password reset changes the hash and invalidates prior sessions", async () => {
  const owner = {
    _id: "owner-1",
    id: "owner-1",
    name: "Owner",
    email: "owner@example.com",
    role: "owner",
    passwordHash: "$test$old-password",
    active: true,
    sessionVersion: 0,
  };
  const { service, userRepository, recoveryService } = createService({ users: [owner] });
  const oldSession = await service.issueSession(owner);
  const credential = "owner-recovery-credential-" + "x".repeat(20);
  recoveryService.add({ credential, type: "email_owner_recovery", user: owner._id });

  await service.resetPassword({ credential, password: "a-new-unique-and-long-passphrase" });
  const updated = await userRepository.findById(owner._id);
  const oldClaims = jwt.verify(oldSession.token, SECRET);
  assert.equal(updated.passwordHash, "$test$a-new-unique-and-long-passphrase");
  assert.equal(updated.sessionVersion, 1);
  assert.notEqual(oldClaims.ver, updated.sessionVersion);
});

test("changing a password verifies the current secret and revokes sessions", async () => {
  const owner = {
    _id: "owner-1",
    id: "owner-1",
    email: "owner@example.com",
    role: "owner",
    passwordHash: "$test$old-password",
    active: true,
    sessionVersion: 0,
  };
  const { service, userRepository } = createService({ users: [owner] });
  await assert.rejects(service.changePassword({
    user: owner,
    currentPassword: "wrong-password",
    password: "a-new-unique-and-long-passphrase",
  }));
  await service.changePassword({
    user: owner,
    currentPassword: "old-password",
    password: "a-new-unique-and-long-passphrase",
  });
  assert.equal((await userRepository.findById(owner._id)).sessionVersion, 1);
});

test("JWTs expire according to JWT_EXPIRES_IN and role checks stay server-side", async () => {
  const { service } = createService();
  service.jwtExpiresIn = "1s";
  const session = await service.issueSession({ _id: "user-1", role: "owner", sessionVersion: 0 });
  const claims = jwt.verify(session.token, SECRET);
  assert.equal(claims.exp - claims.iat, 1);
  assert.throws(() => jwt.verify(session.token, SECRET, { clockTimestamp: claims.exp + 1 }), { name: "TokenExpiredError" });

  let statusCode;
  let nextCalled = false;
  const response = {
    status(code) { statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
  allowRoles("owner")({ user: { role: "customer" } }, response, () => { nextCalled = true; });
  assert.equal(statusCode, 403);
  assert.equal(nextCalled, false);
});
