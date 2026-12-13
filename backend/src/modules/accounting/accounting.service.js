import { RentalAccount } from "./rental-account.model.js";
import { getRentalAccountTotals } from "./rent-calculation.js";
import { decryptAadhaar, encryptAadhaar } from "./aadhaar-crypto.js";

const toHttpError = (message, status) => Object.assign(new Error(message), { status });
const money = (amount) => Math.round(amount * 100) / 100;

function serializeRentalAccount(account, now = new Date(), includeSensitive = false) {
  const document = typeof account.toObject === "function" ? account.toObject() : account;
  const { aadhaarEncrypted, ...publicDocument } = document;
  return {
    ...publicDocument,
    ...(includeSensitive && aadhaarEncrypted ? { aadhaarNumber: decryptAadhaar(aadhaarEncrypted) } : {}),
    ...getRentalAccountTotals(document, now),
  };
}

export async function listRentalAccounts(business, { includeSensitive = false, now = new Date() } = {}) {
  let query = RentalAccount.find({ business });
  if (includeSensitive) query = query.select("+aadhaarEncrypted");
  const accounts = await query.sort({ createdAt: -1 }).lean();
  return accounts.map((account) => serializeRentalAccount(account, now, includeSensitive));
}

export async function createRentalAccount(values, business) {
  const { aadhaarNumber, ...rentalValues } = values;
  try {
    const account = await RentalAccount.create({
      ...rentalValues,
      aadhaarEncrypted: encryptAadhaar(aadhaarNumber),
      business,
    });
    return serializeRentalAccount(account);
  } catch (error) {
    if (error.code === 11000) {
      throw toHttpError("This cart number already has an active rental", 409);
    }
    throw error;
  }
}

export async function recordCollectionPayment({ rentalId, amount, mode, business, recordedBy }, now = new Date()) {
  const account = await RentalAccount.findOne({
    _id: rentalId,
    business,
  }).lean();
  if (!account) throw toHttpError("Rental account not found", 404);

  const totals = getRentalAccountTotals(account, now);
  const paymentAmount = money(amount);
  if (paymentAmount <= 0) throw toHttpError("Payment must be at least ₹0.01", 400);
  if (paymentAmount > totals.outstanding) {
    throw toHttpError(`Payment exceeds the outstanding rent of ₹${totals.outstanding}`, 400);
  }

  const paidTotal = money(totals.paidTotal + paymentAmount);
  const updated = await RentalAccount.findOneAndUpdate(
    {
      _id: account._id,
      status: account.status,
      paidTotal: account.paidTotal ?? 0,
      business,
    },
    {
      $set: { paidTotal },
      $push: {
        payments: {
          amount: paymentAmount,
          balanceAfter: money(totals.outstanding - paymentAmount),
          mode,
          paidAt: now,
          recordedBy,
        },
      },
    },
    { returnDocument: "after", runValidators: true }
  );
  if (!updated) {
    throw toHttpError("The rental balance changed. Refresh and try again.", 409);
  }
  return serializeRentalAccount(updated, now);
}

export async function markRentalReturned(rentalId, business, now = new Date()) {
  const updated = await RentalAccount.findOneAndUpdate(
    {
      _id: rentalId,
      status: "active",
      business,
    },
    { $set: { status: "returned", returnedAt: now } },
    { returnDocument: "after", runValidators: true }
  );
  if (!updated) throw toHttpError("Active rental account not found", 404);
  return serializeRentalAccount(updated, now);
}
