const thb = new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 0, maximumFractionDigits: 0 });
export const money = (n) => thb.format(Number(n) || 0);

export const discount = (p) => (p?.oldPrice > p?.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);

export const compact = (n) =>
  n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n || 0);

// Shopee's CDN serves a small thumbnail when "_tn" is appended to the file id.
export const thumb = (url) => (url && /susercontent\.com|shopee\./.test(url) && !/_tn$/.test(url) ? `${url}_tn` : url);

const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
// Dropship lead time: supplier ships in 1–2 days, delivery 2–4 days. Skips Sundays.
export function deliveryWindow(from = new Date(), min = 4, max = 7) {
  const add = (n) => {
    const d = new Date(from);
    let left = n;
    while (left > 0) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) left--;
    }
    return d;
  };
  return `${day.format(add(min))} – ${day.format(add(max))}`;
}

export const STORE_DEFAULTS = { markupPct: 35, shippingFee: 40, freeShippingOver: 499 };
export const shippingFor = (subtotal, s = STORE_DEFAULTS) => (subtotal === 0 || subtotal >= s.freeShippingOver ? 0 : s.shippingFee);

export const ORDER_STEPS = ["pending", "confirmed", "shipped", "delivered"];
export const STATUS_LABEL = {
  pending: "Order placed",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
