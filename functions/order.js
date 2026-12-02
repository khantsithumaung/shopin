// Pure helpers shared by placeOrder (and unit-tested in order.test.js).
export const STORE_DEFAULTS = { markupPct: 35, shippingFee: 40, freeShippingOver: 499 };

export function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) return "Your cart is empty.";
  if (items.length > 30) return "Too many different items in one order (max 30).";
  const seen = new Set();
  for (const i of items) {
    if (typeof i?.id !== "string" || !/^[\w-]{1,100}$/.test(i.id)) return "Invalid item.";
    if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > 20) return "Quantity must be between 1 and 20.";
    if (seen.has(i.id)) return "Duplicate item.";
    seen.add(i.id);
  }
  return null;
}

export function validateAddress(a) {
  if (!a || typeof a !== "object") return "Add a shipping address.";
  const req = { name: "full name", phone: "phone number", line1: "address", district: "district", province: "province", postcode: "postcode" };
  for (const [k, label] of Object.entries(req)) {
    if (typeof a[k] !== "string" || !a[k].trim()) return `Enter your ${label}.`;
    if (a[k].length > 200) return `Your ${label} is too long.`;
  }
  if (!/^0[2-9]\d{7,8}$/.test(a.phone.replace(/\D/g, ""))) return "Enter a Thai phone number, e.g. 0812345678.";
  if (!/^\d{5}$/.test(a.postcode.trim())) return "Postcode must be 5 digits.";
  return null;
}

export function quote(lines, settings = STORE_DEFAULTS) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const shipping = subtotal >= settings.freeShippingOver ? 0 : settings.shippingFee;
  return { subtotal, shipping, total: subtotal + shipping };
}
