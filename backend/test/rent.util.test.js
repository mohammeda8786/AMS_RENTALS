import test from "node:test";
import assert from "node:assert/strict";
import { getRentDue } from "../src/common/utils/rent.util.js";

test("calculates today's rent and subtracts recorded payments", () => {
  const rental = { startDate: new Date("2026-12-12T08:30:00.000Z"), dailyRate: 150 };
  assert.equal(getRentDue(rental, 40, new Date("2026-12-12T20:00:00.000Z")), 110);
});

test("accrues one daily rate for each UTC calendar rental day", () => {
  const rental = { startDate: new Date("2026-12-11T23:59:00.000Z"), dailyRate: 150 };
  assert.equal(getRentDue(rental, 50, new Date("2026-12-12T00:01:00.000Z")), 250);
});

test("does not produce a negative balance after rent is settled", () => {
  const rental = { startDate: new Date("2026-12-12T08:30:00.000Z"), dailyRate: 150 };
  assert.equal(getRentDue(rental, 200, new Date("2026-12-12T20:00:00.000Z")), 0);
});
