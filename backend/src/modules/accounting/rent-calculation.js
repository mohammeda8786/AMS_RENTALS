const millisecondsPerDay = 86_400_000;
const indiaDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function getIndiaDay(date) {
  const parts = Object.fromEntries(
    indiaDateFormatter.formatToParts(new Date(date)).map(({ type, value }) => [type, value])
  );
  const day = Math.floor(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / millisecondsPerDay);
  return {
    day,
    minutesAfterMidnight: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function getBillableRentalDays(startDate, endDate) {
  const start = getIndiaDay(startDate);
  const end = getIndiaDay(endDate);
  const firstBillableDay = start.day + (start.minutesAfterMidnight > 600 ? 1 : 0);
  return Math.max(0, end.day - firstBillableDay + 1);
}

export function getRentalAccountTotals(account, now = new Date()) {
  const endDate = account.returnedAt ?? now;
  const daysAccrued = getBillableRentalDays(account.startDate, endDate);
  const totalRent = Math.round(daysAccrued * account.dailyRate * 100) / 100;
  const paidTotal = Math.round(Number(account.paidTotal ?? 0) * 100) / 100;
  const outstanding = Math.max(0, Math.round((totalRent - paidTotal) * 100) / 100);

  return { daysAccrued, totalRent, paidTotal, outstanding };
}
