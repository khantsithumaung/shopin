const thb = new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 0, maximumFractionDigits: 0 });
export const money = (n) => thb.format(Number(n) || 0);

export const discount = (p) => (p?.oldPrice > p?.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);

export const compact = (n) =>
  n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n || 0);

// Shopee's CDN serves a small thumbnail when "_tn" is appended to the file id (photo links copied from Shopee).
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

// Delivery estimate by where the item ships from (working days).
const ETA = { TH: [3, 6], CN: [8, 15] };
export const etaFor = (product) => deliveryWindow(new Date(), ...(ETA[product?.shipsFrom] || [4, 7]));

// Lowest price across options, for "from ฿x" labels
export const fromPrice = (p) => (p?.variants?.length ? Math.min(...p.variants.filter((v) => v.active !== false).map((v) => v.price)) : p?.price);

// Must match the defaults in firestore.rules (used when settings/store doesn't exist yet)
export const STORE_DEFAULTS = { shippingFee: 40, freeShippingOver: 499 };

// The database rules check up to this many different items per order
export const MAX_ORDER_LINES = 10;
export const shippingFor = (subtotal, s = STORE_DEFAULTS) => (subtotal === 0 || subtotal >= s.freeShippingOver ? 0 : s.shippingFee);

export const ORDER_STEPS = ["pending", "confirmed", "shipped", "delivered"];
export const STATUS_LABEL = {
  pending: "Order placed",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
