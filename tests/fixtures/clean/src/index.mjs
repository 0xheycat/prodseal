export function formatMoneyCents(cents) {
  if (!Number.isInteger(cents)) {
    throw new TypeError("Amount must be an integer in minor currency units");
  }
  return `$${(cents / 100).toFixed(2)}`;
}
