const millisecondsPerDay = 86_400_000;

export function getRentDue(rental, paid = 0, now = new Date()) {
  const started = new Date(rental.startDate);
  const startDay = Date.UTC(started.getUTCFullYear(), started.getUTCMonth(), started.getUTCDate());
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Math.max(1, Math.floor((today - startDay) / millisecondsPerDay) + 1);
  return Math.max(0, days * rental.dailyRate - paid);
}
