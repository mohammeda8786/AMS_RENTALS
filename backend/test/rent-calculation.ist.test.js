import assert from "node:assert/strict";
import test from "node:test";
import { getBillableRentalDays, getRentalAccountTotals } from "../src/modules/accounting/rent-calculation.js";

test("pickup at or before 10 a.m. India time starts rent on that date", () => {
  const pickup = new Date("2026-12-13T04:30:00.000Z");
  const endOfDay = new Date("2026-12-13T18:29:00.000Z");
  assert.equal(getBillableRentalDays(pickup, endOfDay), 1);
});

test("pickup after 10 a.m. India time starts rent the following date", () => {
  const pickup = new Date("2026-12-13T04:31:00.000Z");
  const sameDate = new Date("2026-12-13T18:29:00.000Z");
  const followingDate = new Date("2026-12-14T18:29:00.000Z");
  assert.equal(getBillableRentalDays(pickup, sameDate), 0);
  assert.equal(getBillableRentalDays(pickup, followingDate), 1);
});

test("returned rentals stop accruing at their return date and payments reduce the balance", () => {
  const account = {
    startDate: new Date("2026-12-13T03:30:00.000Z"),
    returnedAt: new Date("2026-12-13T18:30:00.000Z"),
    dailyRate: 75,
    paidTotal: 50,
  };
  const totals = getRentalAccountTotals(account, new Date("2026-12-20T12:00:00.000Z"));
  assert.deepEqual(totals, {
    daysAccrued: 2,
    totalRent: 150,
    paidTotal: 50,
    outstanding: 100,
  });
});
