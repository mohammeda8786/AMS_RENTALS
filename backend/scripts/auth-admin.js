import mongoose from "mongoose";
import argon2 from "argon2";
import { connectDB } from "../src/config/database.js";
import { env } from "../src/config/env.js";
import { User } from "../src/models/User.js";
import { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { Activation } from "../src/modules/auth/activation.model.js";
import { RecoveryService } from "../src/modules/auth/recovery.service.js";
import { ARGON_OPTIONS } from "../src/common/utils/password.util.js";

const command = process.argv[2];
const recovery = new RecoveryService();

async function setupOwner() {
  if (await User.countDocuments({ role: "owner" })) {
    throw new Error("An owner account already exists.");
  }
  const activeSetup = await Activation.exists({
    type: "email_owner_setup",
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (activeSetup) throw new Error("An unexpired owner setup credential already exists.");
  const { credential, expiresAt } = await recovery.issue({
    type: "email_owner_setup",
    expiresInMs: 24 * 60 * 60 * 1000,
  });
  console.log(`Single-use owner setup credential (expires ${expiresAt.toISOString()}):`);
  console.log(credential);
}

async function recoverOwner() {
  const email = String(process.argv[3] || "").trim().toLowerCase();
  if (!email) throw new Error("Provide the owner's email address.");
  const owner = await User.findOne({ email, role: "owner" }).select("+passwordHash");
  if (!owner) throw new Error("No matching owner account exists.");
  if (!owner.passwordHash) throw new Error("This owner account must be activated first with auth:activate-user.");
  const { credential, expiresAt } = await recovery.issue({
    type: "email_owner_recovery",
    user: owner._id,
    expiresInMs: 30 * 60 * 1000,
  });
  console.log(`Single-use owner password recovery credential (expires ${expiresAt.toISOString()}):`);
  console.log(credential);
}

async function activateUser() {
  const id = process.argv[3];
  if (!mongoose.isValidObjectId(id)) throw new Error("Provide an existing MongoDB user ID.");
  const user = await User.findById(id).select("+passwordHash");
  if (!user) throw new Error("No matching account exists.");
  if (user.passwordHash) throw new Error("This account already has password access.");
  const { credential, expiresAt } = await recovery.issue({
    type: "email_migration",
    user: user._id,
    expiresInMs: 72 * 60 * 60 * 1000,
  });
  console.log(`Single-use account activation credential (expires ${expiresAt.toISOString()}):`);
  console.log(credential);
}

async function seedOwner() {
  if (env.nodeEnv === "production") throw new Error("Owner seeding is disabled in production.");
  const email = String(process.env.AUTH_SEED_EMAIL || "").trim().toLowerCase();
  const password = process.env.AUTH_SEED_PASSWORD || "";
  const name = String(process.env.AUTH_SEED_NAME || email.split("@")[0] || "").trim();
  const businessName = String(process.env.AUTH_SEED_BUSINESS_NAME || "VandiRent").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("Set AUTH_SEED_EMAIL to a valid email address.");
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error("Set AUTH_SEED_PASSWORD to a password between 12 and 128 characters.");
  }
  if (name.length < 2 || name.length > 100 || businessName.length < 2 || businessName.length > 120) {
    throw new Error("Set a valid AUTH_SEED_NAME and AUTH_SEED_BUSINESS_NAME.");
  }
  if (await User.countDocuments({ role: "owner" })) {
    throw new Error("An owner account already exists; refusing to seed another owner.");
  }
  if (await User.exists({ email })) {
    throw new Error("An account already exists for AUTH_SEED_EMAIL.");
  }

  const indexes = await User.collection.indexes();
  if (!indexes.some((index) => index.key.email === 1 && index.unique)) {
    throw new Error("Run auth:migrate-email before seeding an account.");
  }
  const passwordHash = await argon2.hash(password, ARGON_OPTIONS);
  await new AuthRepository().createOwner({ email, name, businessName, passwordHash });
  console.log(`Created the initial owner account for ${email}. The password was not displayed.`);
}

async function claimDemoOwner() {
  if (env.nodeEnv === "production" || !env.demoMode || env.authEnabled) {
    throw new Error("Claiming the demo owner is only allowed in local demo mode.");
  }
  const email = String(process.env.AUTH_SEED_EMAIL || "").trim().toLowerCase();
  const password = process.env.AUTH_SEED_PASSWORD || "";
  const name = String(process.env.AUTH_SEED_NAME || "AMS Rent Owner").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("Set AUTH_SEED_EMAIL to a valid email address.");
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error("Set AUTH_SEED_PASSWORD to a password between 12 and 128 characters.");
  }
  if (name.length < 2 || name.length > 100) {
    throw new Error("Set AUTH_SEED_NAME to a valid owner name.");
  }

  const owners = await User.find({ role: "owner" }).select("_id email").lean();
  if (owners.length !== 1 || owners[0].email !== "demo-owner@vandiren.local") {
    throw new Error("Expected exactly one reserved demo owner; refusing to alter another account.");
  }
  const owner = await User.findById(owners[0]._id).select("+passwordHash");
  if (!owner || owner.passwordHash) {
    throw new Error("The reserved demo owner is missing or already has password access.");
  }
  if (await User.exists({ email, _id: { $ne: owner._id } })) {
    throw new Error("An account already exists for AUTH_SEED_EMAIL.");
  }

  const indexes = await User.collection.indexes();
  if (!indexes.some((index) => index.key.email === 1 && index.unique)) {
    throw new Error("Run auth:migrate-email before claiming the demo owner.");
  }

  owner.email = email;
  owner.name = name;
  owner.passwordHash = await argon2.hash(password, ARGON_OPTIONS);
  owner.active = true;
  owner.permissions = [
    "manage:carts",
    "manage:customers",
    "manage:rentals",
    "manage:payments",
    "manage:collectors",
  ];
  owner.sessionVersion = (owner.sessionVersion ?? 0) + 1;
  await owner.save();
  console.log(`Enabled authenticated owner access for ${email}. Existing owner and business IDs were preserved.`);
}

async function repairOwnerBusiness() {
  const email = String(process.argv[3] || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("Provide the production owner's email address.");
  }

  const create = process.argv[4] === "--create";
  if ((create && process.argv.length !== 6) || (!create && process.argv.length !== 4)) {
    throw new Error('Use: auth:repair-owner-business <owner-email> [--create "Business name"]');
  }
  const businessName = create ? String(process.argv[5]).trim() : undefined;
  if (create && (businessName.length < 2 || businessName.length > 120)) {
    throw new Error("The business name must contain 2 to 120 characters.");
  }

  const result = await new AuthRepository().repairOwnerBusiness({
    email,
    createBusinessName: businessName,
  });
  if (!result.linked) {
    console.log("The owner is already linked to their business; no changes were made.");
  } else if (result.created) {
    console.log("Created and linked a business for the owner. Existing records were not modified.");
  } else {
    console.log("Linked the owner's existing business. Existing records were not modified.");
  }
}

async function migrateEmailIndexes() {
  const users = await User.find({}).select("_id email phone").lean();
  const emails = new Map();
  const phones = new Map();
  for (const user of users) {
    if (user.email) {
      const email = user.email.trim().toLowerCase();
      if (emails.has(email) && String(emails.get(email)) !== String(user._id)) {
        throw new Error("Email migration stopped: duplicate email addresses need administrator review.");
      }
      emails.set(email, user._id);
    }
    if (user.phone) {
      const phone = String(user.phone);
      if (phones.has(phone) && String(phones.get(phone)) !== String(user._id)) {
        throw new Error("Email migration stopped: duplicate phone numbers need administrator review.");
      }
      phones.set(phone, user._id);
    }
  }

  for (const user of users) {
    if (user.email && user.email !== user.email.trim().toLowerCase()) {
      await User.updateOne({ _id: user._id }, { $set: { email: user.email.trim().toLowerCase() } });
    }
  }

  await User.updateMany({ pinHash: { $exists: true } }, { $unset: { pinHash: "" } });
  await Activation.updateMany(
    { type: { $in: ["owner_setup", "activation", "reset", "owner_recovery"] }, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );

  const userCollectionExists = await mongoose.connection.db
    .listCollections({ name: User.collection.collectionName }, { nameOnly: true })
    .hasNext();
  const indexes = userCollectionExists ? await User.collection.indexes() : [];
  for (const name of ["email_1", "phone_1"]) {
    if (indexes.some((index) => index.name === name)) await User.collection.dropIndex(name);
  }
  await User.collection.createIndex(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: "string" } }, name: "email_1" }
  );
  await User.collection.createIndex({ phone: 1 }, { unique: true, sparse: true, name: "phone_1" });
  console.log("Email and optional phone indexes are ready. No user or business records were deleted.");
}

try {
  const commands = [
    "setup-owner",
    "recover-owner",
    "activate-user",
    "migrate-email",
    "seed-owner",
    "claim-demo-owner",
    "repair-owner-business",
  ];
  if (!commands.includes(command)) {
    throw new Error(`Use one of: ${commands.join(", ")}.`);
  }
  if (command === "repair-owner-business" && env.nodeEnv !== "production") {
    throw new Error("Set NODE_ENV=production and verify MONGO_URI before repairing a production owner.");
  }
  await connectDB();
  if (command === "setup-owner") await setupOwner();
  else if (command === "recover-owner") await recoverOwner();
  else if (command === "activate-user") await activateUser();
  else if (command === "seed-owner") await seedOwner();
  else if (command === "claim-demo-owner") await claimDemoOwner();
  else if (command === "repair-owner-business") await repairOwnerBusiness();
  else await migrateEmailIndexes();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
