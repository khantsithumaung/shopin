export const SHIPPING_METHODS = [
  { id: "free", label: "Free shipping", days: "7–10 days", maxDays: 10, cost: 0 },
  { id: "express", label: "Express shipping", days: "1–3 days", maxDays: 3, cost: 9 },
];

// Demo coupons. In a real store, validate codes on a server.
export const COUPONS = {
  WELCOME10: { flat: 10 },
  SAVE15: { percent: 15 },
};

export const discountAmount = (code, subtotal) => {
  const c = COUPONS[code];
  if (!c) return 0;
  const amount = c.flat ?? (subtotal * c.percent) / 100;
  return Math.min(subtotal, Math.round(amount * 100) / 100);
};

export const luhn = (num) => {
  let sum = 0;
  let alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = Number(num[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
};

export const cardBrand = (num) => {
  const d = num.replace(/\D/g, "");
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^6/.test(d)) return "Discover";
  return "";
};

export const formatCard = (v) =>
  v.replace(/\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim();

export const formatExpiry = (v) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export const validExpiry = (v) => {
  const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(v);
  if (!m) return false;
  return new Date(2000 + Number(m[2]), Number(m[1]), 1) > new Date();
};
