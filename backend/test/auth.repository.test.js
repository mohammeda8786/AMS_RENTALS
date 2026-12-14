import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthRepository } from "../src/modules/auth/auth.repository.js";

function createRepository({ owner, businesses = [] }) {
  const records = [...businesses];
  const repository = new AuthRepository({
    userModel: {
      findOne: async ({ email, role }) => (
        owner.email === email && owner.role === role ? owner : null
      ),
      updateOne: async (filter, update) => {
        if (filter._id !== owner._id || owner.role !== filter.role || owner.business) {
          return { modifiedCount: 0 };
        }
        owner.business = update.$set.business;
        owner.sessionVersion = (owner.sessionVersion || 0) + update.$inc.sessionVersion;
        return { modifiedCount: 1 };
      },
    },
    businessModel: {
      findById: async (id) => records.find((business) => business._id === id) || null,
      find: ({ owner: ownerId }) => ({
        limit: () => ({
          lean: async () => records.filter((business) => business.owner === ownerId).slice(0, 2),
        }),
      }),
      create: async (values) => {
        const business = { ...values, _id: `business-${records.length + 1}` };
        records.push(business);
        return business;
      },
      deleteOne: async ({ _id }) => {
        const index = records.findIndex((business) => business._id === _id);
        if (index >= 0) records.splice(index, 1);
      },
    },
  });
  return { repository, records };
}

test("owner business repair links only the unique business already owned by that owner", async () => {
  const owner = { _id: "owner-1", email: "owner@example.com", role: "owner", business: null, sessionVersion: 4 };
  const { repository, records } = createRepository({
    owner,
    businesses: [{ _id: "business-1", owner: owner._id, name: "Existing" }],
  });

  const result = await repository.repairOwnerBusiness({ email: owner.email });

  assert.deepEqual(result, { linked: true, created: false });
  assert.equal(owner.business, "business-1");
  assert.equal(owner.sessionVersion, 5);
  assert.equal(records.length, 1);
});

test("owner business repair refuses to create a business without explicit confirmation", async () => {
  const owner = { _id: "owner-1", email: "owner@example.com", role: "owner", business: null };
  const { repository, records } = createRepository({ owner });

  await assert.rejects(
    repository.repairOwnerBusiness({ email: owner.email }),
    /Confirm the business name and rerun with --create/
  );
  assert.equal(owner.business, null);
  assert.equal(records.length, 0);
});

test("owner business repair creates and links a business only when explicitly named", async () => {
  const owner = { _id: "owner-1", email: "owner@example.com", role: "owner", business: null };
  const { repository, records } = createRepository({ owner });

  const result = await repository.repairOwnerBusiness({
    email: owner.email,
    createBusinessName: "AMS Rentals",
  });

  assert.deepEqual(result, { linked: true, created: true });
  assert.equal(owner.business, "business-1");
  assert.equal(records.length, 1);
  assert.equal(records[0].owner, owner._id);
});

test("owner business repair refuses to replace a reference owned by another account", async () => {
  const owner = { _id: "owner-1", email: "owner@example.com", role: "owner", business: "business-1" };
  const { repository, records } = createRepository({
    owner,
    businesses: [{ _id: "business-1", owner: "owner-2", name: "Other" }],
  });

  await assert.rejects(
    repository.repairOwnerBusiness({ email: owner.email, createBusinessName: "AMS Rentals" }),
    /refusing to replace it/
  );
  assert.equal(owner.business, "business-1");
  assert.equal(records.length, 1);
});

test("owner business repair refuses to choose between multiple owned businesses", async () => {
  const owner = { _id: "owner-1", email: "owner@example.com", role: "owner", business: null };
  const { repository, records } = createRepository({
    owner,
    businesses: [
      { _id: "business-1", owner: owner._id, name: "First" },
      { _id: "business-2", owner: owner._id, name: "Second" },
    ],
  });

  await assert.rejects(
    repository.repairOwnerBusiness({ email: owner.email }),
    /Multiple businesses belong to this owner/
  );
  assert.equal(owner.business, null);
  assert.equal(records.length, 2);
});
