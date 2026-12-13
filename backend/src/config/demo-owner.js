import { User } from "../models/User.js";
import { Business } from "../models/Business.js";
import { AuthRepository } from "../modules/auth/auth.repository.js";

const DEMO_OWNER_EMAIL = "demo-owner@vandiren.local";
let demoOwnerContext;

export async function initializeDemoOwner() {
  await User.collection.createIndex(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: "string" } }, name: "email_1" }
  );
  await User.collection.createIndex({ phone: 1 }, { unique: true, sparse: true, name: "phone_1" });

  let owner = await User.findOne({ email: DEMO_OWNER_EMAIL }).populate("business");
  if (owner && owner.role !== "owner") {
    throw new Error("The reserved demo owner email belongs to a non-owner account.");
  }
  if (!owner) {
    owner = await new AuthRepository().createOwner({
      email: DEMO_OWNER_EMAIL,
      name: "Demo Owner",
      businessName: "VandiRent Demo",
      passwordHash: undefined,
    });
  } else if (!owner.business) {
    const business = await Business.create({ name: "VandiRent Demo", owner: owner._id });
    owner.business = business._id;
    await owner.save();
    await owner.populate("business");
  }
  if (!owner.active || !owner.business) {
    throw new Error("The demo owner account must be active and linked to its demo business.");
  }

  demoOwnerContext = owner.toObject();
  demoOwnerContext.business = owner.business._id;
  return owner;
}

export function getDemoOwnerContext() {
  if (!demoOwnerContext) {
    throw new Error("Demo owner context has not been initialized.");
  }
  return demoOwnerContext;
}

export function setDemoOwnerContextForTest(owner) {
  demoOwnerContext = owner;
}
