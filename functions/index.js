import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { setGlobalOptions, logger } from "firebase-functions/v2";
import { defineSecret } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { searchOffers, getOffer, retailPrice, listPrice, isMock } from "./shopee.js";
import { validateAddress, validateItems, quote, STORE_DEFAULTS } from "./order.js";

initializeApp();
const db = getFirestore();
setGlobalOptions({ region: "asia-southeast1", maxInstances: 10 });

// Set with: firebase functions:secrets:set SHOPEE_APP_ID   (use the value "mock" until you have keys)
const SHOPEE_APP_ID = defineSecret("SHOPEE_APP_ID");
const SHOPEE_APP_SECRET = defineSecret("SHOPEE_APP_SECRET");
const secrets = [SHOPEE_APP_ID, SHOPEE_APP_SECRET];
const creds = () => ({ appId: SHOPEE_APP_ID.value(), secret: SHOPEE_APP_SECRET.value() });

const CATEGORY_EMOJI = { Tech: "🎧", Shoes: "👟", Bags: "🎒", Clothing: "👕", Accessories: "🕶️", Home: "🏠" };
const docId = (shopId, itemId) => `sp_${shopId}_${itemId}`;

async function requireAdmin(req) {
  if (!req.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const snap = await db.doc(`admins/${req.auth.uid}`).get();
  if (!snap.exists) throw new HttpsError("permission-denied", "Admins only.");
}

async function storeSettings() {
  const snap = await db.doc("settings/store").get();
  return { ...STORE_DEFAULTS, ...(snap.data() || {}) };
}

// ── Admin: search Shopee ─────────────────────────────────────
export const shopeeSearch = onCall({ secrets }, async (req) => {
  await requireAdmin(req);
  const { keyword = "", page = 1, sortType } = req.data || {};
  try {
    const result = await searchOffers(creds(), { keyword: String(keyword), page, sortType, limit: 24 });
    // flag items that are already in the store
    const refs = result.nodes.map((n) => db.doc(`productSources/${docId(n.shopId, n.itemId)}`));
    const existing = refs.length ? await db.getAll(...refs) : [];
    result.nodes = result.nodes.map((n, i) => ({ ...n, imported: existing[i]?.exists || false }));
    return result;
  } catch (e) {
    logger.error("shopeeSearch failed", e);
    throw new HttpsError("unavailable", e.message);
  }
});

// ── Admin: import selected offers ────────────────────────────
// The client only sends IDs; prices are re-read from Shopee so they can't be tampered with.
export const shopeeImport = onCall({ secrets }, async (req) => {
  await requireAdmin(req);
  const { items = [], markupPct } = req.data || {};
  if (!Array.isArray(items) || items.length === 0 || items.length > 50)
    throw new HttpsError("invalid-argument", "Send 1–50 items.");
  const settings = await storeSettings();
  const markup = Number.isFinite(+markupPct) ? Math.min(500, Math.max(0, +markupPct)) : settings.markupPct;

  const batch = db.batch();
  const imported = [];
  for (const it of items) {
    const offer = await getOffer(creds(), it);
    if (!offer) continue;
    const id = docId(offer.shopId, offer.itemId);
    const category = String(it.category || offer.mockCategory || "Other").slice(0, 40);
    const price = retailPrice(offer.supplierPrice, markup);
    batch.set(
      db.doc(`products/${id}`),
      {
        name: offer.name,
        category,
        price,
        oldPrice: listPrice(price, offer.discountRate),
        image: offer.image,
        emoji: CATEGORY_EMOJI[category] || "📦",
        rating: offer.rating,
        sold: offer.sold,
        trending: offer.sold >= 5000,
        active: true,
        source: "shopee",
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    batch.set(db.doc(`productSources/${id}`), {
      supplier: "shopee",
      itemId: offer.itemId,
      shopId: offer.shopId,
      shopName: offer.shopName,
      supplierPrice: offer.supplierPrice,
      discountRate: offer.discountRate,
      commissionRate: offer.commissionRate,
      productLink: offer.productLink,
      markupPct: markup,
      lastSyncedAt: FieldValue.serverTimestamp(),
    });
    imported.push(id);
  }
  await batch.commit();
  return { imported };
});

// ── Price + availability sync ────────────────────────────────
async function syncSources(limit = 400) {
  const snap = await db.collection("productSources").orderBy("lastSyncedAt").limit(limit).get();
  let updated = 0, hidden = 0;
  const writer = db.bulkWriter();
  for (const doc of snap.docs) {
    const s = doc.data();
    const offer = await getOffer(creds(), s).catch(() => undefined);
    if (offer === undefined) continue; // API error: try again next run
    if (!offer) {
      writer.update(db.doc(`products/${doc.id}`), { active: false, updatedAt: FieldValue.serverTimestamp() });
      writer.update(doc.ref, { unavailable: true, lastSyncedAt: FieldValue.serverTimestamp() });
      hidden++;
      continue;
    }
    const price = retailPrice(offer.supplierPrice, s.markupPct);
    writer.update(db.doc(`products/${doc.id}`), {
      price,
      oldPrice: listPrice(price, offer.discountRate),
      rating: offer.rating,
      sold: offer.sold,
      updatedAt: FieldValue.serverTimestamp(),
    });
    writer.update(doc.ref, {
      supplierPrice: offer.supplierPrice,
      discountRate: offer.discountRate,
      unavailable: false,
      lastSyncedAt: FieldValue.serverTimestamp(),
    });
    updated++;
  }
  await writer.close();
  return { checked: snap.size, updated, hidden };
}

export const shopeeSyncDaily = onSchedule(
  { schedule: "every day 03:00", timeZone: "Asia/Bangkok", secrets, timeoutSeconds: 540 },
  async () => {
    if (isMock(creds())) return logger.info("Shopee keys not set; skipping sync.");
    logger.info("Shopee sync", await syncSources());
  }
);

export const shopeeSyncNow = onCall({ secrets, timeoutSeconds: 300 }, async (req) => {
  await requireAdmin(req);
  if (isMock(creds())) return { checked: 0, updated: 0, hidden: 0, mock: true };
  return syncSources(150);
});

// ── Checkout ─────────────────────────────────────────────────
// Prices always come from Firestore, never from the browser.
export const placeOrder = onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Sign in to place an order.");
  const { items, address, note = "" } = req.data || {};

  const itemErr = validateItems(items);
  if (itemErr) throw new HttpsError("invalid-argument", itemErr);
  const addrErr = validateAddress(address);
  if (addrErr) throw new HttpsError("invalid-argument", addrErr);

  const snaps = await db.getAll(...items.map((i) => db.doc(`products/${i.id}`)));
  const unavailable = snaps.filter((s) => !s.exists || s.data().active !== true).map((s) => s.id);
  if (unavailable.length)
    throw new HttpsError("failed-precondition", "Some items are no longer available.", { unavailable });

  const lines = snaps.map((s, i) => {
    const p = s.data();
    return { id: s.id, name: p.name, price: p.price, qty: items[i].qty, image: p.image || "", emoji: p.emoji || "📦" };
  });
  const settings = await storeSettings();
  const totals = quote(lines, settings);

  const orderRef = db.collection("orders").doc();
  const batch = db.batch();
  batch.set(orderRef, {
    uid: req.auth.uid,
    email: req.auth.token.email || "",
    items: lines,
    ...totals,
    currency: "THB",
    payment: "cod",
    address: {
      name: address.name.trim(),
      phone: address.phone.replace(/\D/g, ""),
      line1: address.line1.trim(),
      district: address.district.trim(),
      province: address.province.trim(),
      postcode: address.postcode.trim(),
    },
    note: String(note).slice(0, 300),
    status: "pending",
    statusHistory: [{ status: "pending", at: Timestamp.now() }],
    createdAt: FieldValue.serverTimestamp(),
  });
  // empty the purchased lines from the user's cart
  lines.forEach((l) => batch.delete(db.doc(`users/${req.auth.uid}/cart/${l.id}`)));
  await batch.commit();
  return { orderId: orderRef.id, total: totals.total };
});
