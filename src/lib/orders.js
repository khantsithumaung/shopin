// Checkout on the free Firebase plan (no Cloud Functions).
// The browser writes the order, and firestore.rules re-checks it against the database before accepting it:
// every price must match the product (or option) price, totals must add up, and shipping must match settings/store.
// The order and the cart clean-up go in one batch, so either both happen or neither does.
import { collection, doc, serverTimestamp, Timestamp, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { shippingFor, MAX_ORDER_LINES } from "./format";

export async function createOrder({ user, lines, address, settings, note = "" }) {
  if (!lines.length) throw new Error("Your cart is empty.");
  if (lines.length > MAX_ORDER_LINES)
    throw new Error(`Orders can have up to ${MAX_ORDER_LINES} different items. Save some for later and order them separately.`);

  const items = lines.map((l) => ({
    id: l.id,
    variantId: l.variantId || null,
    variantName: l.variant?.name || "",
    name: l.product.name,
    price: l.price,
    qty: l.qty,
    image: l.image || "",
    emoji: l.product.emoji || "📦",
  }));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = shippingFor(subtotal, settings);
  const total = subtotal + shipping;

  const ref = doc(collection(db, "orders"));
  const batch = writeBatch(db);
  batch.set(ref, {
    uid: user.uid,
    email: user.email || "",
    items,
    subtotal,
    shipping,
    total,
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
    createdAt: serverTimestamp(),
  });
  lines.forEach((l) => batch.delete(doc(db, "users", user.uid, "cart", l.key)));
  await batch.commit();
  return { orderId: ref.id, total };
}
