import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.AUTH_ENABLED = "false";
process.env.DEMO_MODE = "true";
process.env.DEMO_MONGO_URI = "mongodb://127.0.0.1:27017/vandiren_test_demo";
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString("base64");

const express = (await import("express")).default;
const { errorHandler } = await import("../src/common/middleware/error.middleware.js");
const { setDemoOwnerContextForTest } = await import("../src/config/demo-owner.js");
const { RentalAccount } = await import("../src/modules/accounting/rental-account.model.js");
const { default: apiRouter } = await import("../src/routes/api.routes.js");

const demoOwner = {
  _id: "demo-owner-id",
  name: "Demo Owner",
  role: "owner",
  business: "demo-business-id",
};

test("owner can create rentals, record partial collections, and mark carts returned", async () => {
  setDemoOwnerContextForTest(demoOwner);
  const originals = {
    create: RentalAccount.create,
    find: RentalAccount.find,
    findOne: RentalAccount.findOne,
    findOneAndUpdate: RentalAccount.findOneAndUpdate,
  };
  let account;
  const recordId = "0123456789abcdef01234567";

  RentalAccount.create = async (values) => {
    account = {
      ...values,
      _id: recordId,
      status: "active",
      paidTotal: 0,
      payments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return account;
  };
  RentalAccount.find = () => ({
    select() { return this; },
    sort() { return this; },
    lean: async () => [account],
  });
  RentalAccount.findOne = () => ({ lean: async () => account });
  RentalAccount.findOneAndUpdate = async (_filter, update) => {
    account = { ...account, ...update.$set };
    if (update.$push?.payments) account.payments = [...account.payments, update.$push.payments];
    return account;
  };

  const app = express();
  app.use(express.json());
  app.use("/api/v1", apiRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/accounting`;
    const createdResponse = await fetch(`${baseUrl}/rentals`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        cartNumber: "cart-12",
        renterName: "Test Renter",
        renterPhone: "+919876543210",
        renterAddress: "Test address",
        aadhaarNumber: "1234 5678 9012",
        cartType: "Normal Vandi",
        dailyRate: 100,
        startDate: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      }),
    });
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json();
    assert.equal(created.data.cartNumber, "CART-12");
    assert.equal(created.data.renterName, "Test Renter");
    assert.equal(created.data.dailyRate, 100);
    assert.equal(created.data.status, "active");
    assert.equal(created.data.aadhaarNumber, undefined);
    assert.notEqual(account.aadhaarEncrypted, "123456789012");

    const sensitiveListResponse = await fetch(`${baseUrl}/rentals?includeSensitive=true`);
    const sensitiveList = await sensitiveListResponse.json();
    assert.equal(sensitiveList.data[0].aadhaarNumber, "123456789012");

    setDemoOwnerContextForTest({
      ...demoOwner,
      _id: "demo-collector-id",
      role: "collector",
    });
    const collectorListResponse = await fetch(`${baseUrl}/rentals?includeSensitive=true`);
    const collectorList = await collectorListResponse.json();
    assert.equal(collectorListResponse.status, 200);
    assert.equal(collectorList.data[0].aadhaarNumber, undefined);

    const paymentResponse = await fetch(`${baseUrl}/rentals/${recordId}/payments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount: 25, mode: "online" }),
    });
    assert.equal(paymentResponse.status, 201);
    const paymentResult = await paymentResponse.json();
    assert.equal(paymentResult.data.paidTotal, 25);
    assert.equal(paymentResult.data.payments[0].amount, 25);
    assert.equal(paymentResult.data.payments[0].mode, "online");
    assert.equal(paymentResult.data.payments[0].balanceAfter, paymentResult.data.outstanding);
    assert.equal(account.payments[0].recordedBy, "demo-collector-id");

    const overpaymentResponse = await fetch(`${baseUrl}/rentals/${recordId}/payments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount: 1_000_000, mode: "cash" }),
    });
    assert.equal(overpaymentResponse.status, 400);

    const returnResponse = await fetch(`${baseUrl}/rentals/${recordId}/return`, { method: "PATCH" });
    assert.equal(returnResponse.status, 200);
    const returned = await returnResponse.json();
    assert.equal(returned.data.status, "returned");
    assert.ok(returned.data.returnedAt);

    const listResponse = await fetch(`${baseUrl}/rentals`);
    assert.equal(listResponse.status, 200);
    const list = await listResponse.json();
    assert.equal(list.data[0].cartNumber, "CART-12");
    assert.equal(list.data[0].paidTotal, 25);
  } finally {
    RentalAccount.create = originals.create;
    RentalAccount.find = originals.find;
    RentalAccount.findOne = originals.findOne;
    RentalAccount.findOneAndUpdate = originals.findOneAndUpdate;
    await new Promise((resolve) => server.close(resolve));
  }
});
