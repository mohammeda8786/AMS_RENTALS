export function normalizePhone(value) {
  if (typeof value !== "string") return null;
  let number = value.trim().replace(/[^\d+]/g, "");
  if (number.startsWith("00")) number = `+${number.slice(2)}`;

  if (/^\d{10}$/.test(number) && /^[6-9]/.test(number)) number = `+91${number}`;
  else if (/^0[6-9]\d{9}$/.test(number)) number = `+91${number.slice(1)}`;
  else if (/^91[6-9]\d{9}$/.test(number)) number = `+${number}`;

  if (number.startsWith("+91") && !/^\+91[6-9]\d{9}$/.test(number)) return null;
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function phoneVariants(phone) {
  const digits = phone.replace(/\D/g, "");
  const variants = new Set([phone, digits]);
  if (phone.startsWith("+91") && digits.length === 12) {
    const nationalNumber = digits.slice(2);
    variants.add(nationalNumber);
    variants.add(`0${nationalNumber}`);
  }
  return [...variants];
}
