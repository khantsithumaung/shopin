// Shopee Affiliate Open API client (Thailand).
// Docs: affiliate.shopee.co.th → Open API. Every request is a GraphQL POST signed with
//   Authorization: SHA256 Credential={appId}, Timestamp={unix}, Signature={sha256(appId + ts + body + secret)}
import { createHash } from "node:crypto";

export const ENDPOINT = "https://open-api.affiliate.shopee.co.th/graphql";

// Sort options for productOfferV2
export const SORT = { relevance: 1, sales: 2, priceHigh: 3, priceLow: 4, commission: 5 };

export const sign = (appId, timestamp, payload, secret) =>
  createHash("sha256").update(`${appId}${timestamp}${payload}${secret}`).digest("hex");

export const isMock = (creds) => !creds?.appId || !creds?.secret || creds.appId === "mock" || creds.secret === "mock";

async function gql(creds, query) {
  const payload = JSON.stringify({ query });
  const ts = Math.floor(Date.now() / 1000);
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `SHA256 Credential=${creds.appId}, Timestamp=${ts}, Signature=${sign(creds.appId, ts, payload, creds.secret)}`,
    },
    body: payload,
  });
  if (!res.ok) throw new Error(`Shopee API HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(`Shopee API: ${json.errors[0].message}`);
  return json.data;
}

const FIELDS = "itemId shopId productName shopName imageUrl priceMin priceMax priceDiscountRate ratingStar sales commissionRate productLink offerLink";

// Arguments are inlined (numbers sanitised, strings JSON-escaped) so we don't depend on
// the exact scalar types Shopee uses for IDs.
const int = (n, d) => (Number.isFinite(+n) ? Math.trunc(+n) : d);
const id = (v) => String(v ?? "").replace(/\D/g, "");

export function normalize(n) {
  const supplierPrice = Number(n.priceMin) || 0;
  return {
    itemId: String(n.itemId),
    shopId: String(n.shopId),
    name: n.productName || "",
    shopName: n.shopName || "",
    image: n.imageUrl || "",
    supplierPrice,
    supplierPriceMax: Number(n.priceMax) || supplierPrice,
    discountRate: Number(n.priceDiscountRate) || 0,
    rating: Math.round((Number(n.ratingStar) || 0) * 10) / 10,
    sold: Number(n.sales) || 0,
    commissionRate: Number(n.commissionRate) || 0,
    productLink: n.productLink || "",
    offerLink: n.offerLink || "",
  };
}

export async function searchOffers(creds, { keyword = "", page = 1, limit = 20, sortType = SORT.sales } = {}) {
  if (isMock(creds)) return mockSearch({ keyword, page, limit, sortType });
  const args = [
    keyword.trim() && `keyword: ${JSON.stringify(keyword.trim().slice(0, 100))}`,
    `sortType: ${int(sortType, SORT.sales)}`,
    `page: ${Math.max(1, int(page, 1))}`,
    `limit: ${Math.min(50, Math.max(1, int(limit, 20)))}`,
  ].filter(Boolean);
  const data = await gql(creds, `{ productOfferV2(${args.join(", ")}) { nodes { ${FIELDS} } pageInfo { page limit hasNextPage } } }`);
  const r = data.productOfferV2;
  return { nodes: r.nodes.map(normalize), hasNextPage: !!r.pageInfo?.hasNextPage, mock: false };
}

export async function getOffer(creds, { itemId, shopId }) {
  if (isMock(creds)) return MOCK.find((m) => m.itemId === String(itemId) && m.shopId === String(shopId)) || null;
  const data = await gql(creds, `{ productOfferV2(itemId: ${id(itemId)}, shopId: ${id(shopId)}, limit: 1) { nodes { ${FIELDS} } } }`);
  const node = data.productOfferV2?.nodes?.[0];
  return node ? normalize(node) : null;
}

// ── pricing ────────────────────────────────────────────────
// Round up to a price ending in 9 (฿129, ฿1,299-style), never below cost + markup.
export const retailPrice = (supplierPrice, markupPct) => {
  const raw = supplierPrice * (1 + markupPct / 100);
  return Math.max(9, Math.ceil((raw + 1) / 10) * 10 - 1);
};

// Shopee's discount rate is relative to the original listing price; show the same strike-through on ours.
export const listPrice = (price, discountRate) =>
  discountRate > 0 && discountRate < 95 ? Math.ceil((price / (1 - discountRate / 100) + 1) / 10) * 10 - 1 : null;

// ── mock catalogue (used until real keys are set) ──────────
const MOCK = [
  ["Bluetooth 5.3 Earbuds TWS", "Tech", "AudioPro TH", 289, 52, 4.8, 15400],
  ["Smart Watch AMOLED 1.96\"", "Tech", "GadgetHub Official", 690, 45, 4.7, 8200],
  ["Mechanical Keyboard 68 Keys Hot-swap", "Tech", "KeyLab", 1090, 30, 4.9, 2100],
  ["USB-C Fast Charger 30W GaN", "Tech", "PowerUp Store", 259, 40, 4.8, 22000],
  ["Running Shoes Breathable Mesh", "Shoes", "RunWay Sport", 459, 38, 4.6, 5300],
  ["Canvas Sneakers Classic Low", "Shoes", "Street Kicks", 299, 25, 4.7, 9800],
  ["Waterproof Backpack 15.6\" Laptop", "Bags", "TravelGear TH", 399, 35, 4.8, 7600],
  ["Canvas Tote Bag Minimal", "Bags", "Daily Carry", 149, 20, 4.7, 12000],
  ["Oversized Cotton T-Shirt", "Clothing", "Basic Club", 159, 30, 4.6, 31000],
  ["Windbreaker Jacket Lightweight", "Clothing", "Outdoor Lab", 520, 42, 4.7, 3900],
  ["Polarized Round Sunglasses", "Accessories", "Shade Co", 129, 50, 4.5, 6400],
  ["Ceramic Pour-over Coffee Set", "Home", "Brew Bar", 349, 28, 4.9, 1800],
  ["LED Desk Lamp Touch Dimmer", "Home", "Lumi Home", 239, 33, 4.8, 4500],
  ["Insulated Tumbler 30oz", "Home", "Keep Cool", 199, 45, 4.8, 18000],
].map(([name, cat, shopName, priceMin, rate, rating, sales], i) => ({
  itemId: String(2380000000 + i * 7919),
  shopId: String(91000000 + i * 31),
  name,
  shopName,
  image: "",
  supplierPrice: priceMin,
  supplierPriceMax: priceMin,
  discountRate: rate,
  rating,
  sold: sales,
  commissionRate: 0.05,
  productLink: `https://shopee.co.th/product/${91000000 + i * 31}/${2380000000 + i * 7919}`,
  offerLink: "",
  mockCategory: cat,
}));

function mockSearch({ keyword, page, limit, sortType }) {
  const k = keyword.trim().toLowerCase();
  let list = MOCK.filter((m) => !k || m.name.toLowerCase().includes(k) || m.mockCategory.toLowerCase().includes(k));
  const sorters = {
    [SORT.sales]: (a, b) => b.sold - a.sold,
    [SORT.priceHigh]: (a, b) => b.supplierPrice - a.supplierPrice,
    [SORT.priceLow]: (a, b) => a.supplierPrice - b.supplierPrice,
    [SORT.commission]: (a, b) => b.commissionRate - a.commissionRate,
  };
  if (sorters[sortType]) list = [...list].sort(sorters[sortType]);
  const start = (Math.max(1, page) - 1) * limit;
  return { nodes: list.slice(start, start + limit), hasNextPage: start + limit < list.length, mock: true };
}
