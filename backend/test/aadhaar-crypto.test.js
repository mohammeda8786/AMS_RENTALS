import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.AUTH_ENABLED = "false";
process.env.DEMO_MODE = "true";
process.env.DEMO_MONGO_URI = "mongodb://127.0.0.1:27017/vandiren_test_demo";
process.env.AADHAAR_ENCRYPTION_KEY = Buffer.alloc(32, 5).toString("base64");

const { decryptAadhaar, encryptAadhaar } = await import("../src/modules/accounting/aadhaar-crypto.js");
const { createRentalAccountInput } = await import("../src/modules/accounting/accounting.validation.js");
const { RentalAccount } = await import("../src/modules/accounting/rental-account.model.js");

test("Aadhaar encryption uses a fresh authenticated ciphertext and decrypts only with the key", () => {
  const first = encryptAadhaar("123456789012");
  const second = encryptAadhaar("123456789012");

  assert.notEqual(first, second);
  assert.notEqual(first, "123456789012");
  assert.equal(decryptAadhaar(first), "123456789012");
  assert.throws(() => decryptAadhaar(`${first.slice(0, -1)}A`));
});

test("rental validation normalizes formatted Aadhaar and rejects invalid digit counts", () => {
  const valid = createRentalAccountInput.safeParse({
    cartNumber: "CART-1",
    renterName: "Test Renter",
    renterPhone: "9876543210",
    renterAddress: "Test address",
    aadhaarNumber: "1234 5678-9012",
    cartType: "Normal Vandi",
    dailyRate: 20,
    startDate: "2026-12-13T04:30:00.000Z",
  });
  assert.equal(valid.success, true);
  assert.equal(valid.data.aadhaarNumber, "123456789012");

  const invalid = createRentalAccountInput.safeParse({
    cartNumber: "CART-1",
    renterName: "Test Renter",
    renterPhone: "9876543210",
    renterAddress: "Test address",
    aadhaarNumber: "12345678901",
    cartType: "Normal Vandi",
    dailyRate: 20,
    startDate: "2026-12-13T04:30:00.000Z",
  });
  assert.equal(invalid.success, false);
});

test("Aadhaar ciphertext is excluded from default MongoDB queries", () => {
  assert.equal(RentalAccount.schema.path("aadhaarEncrypted").options.select, false);
  assert.equal(RentalAccount.schema.path("aadhaarEncrypted").isRequired, true);
});
