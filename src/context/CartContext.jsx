import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, onSnapshot, setDoc, deleteDoc, increment, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "./AuthContext";
import { useProducts } from "./ProductsContext";
import { load, save } from "../lib/storage";

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const GUEST_KEY = "shopin-cart";
export const lineKey = (id, variantId) => (variantId ? `${id}__${variantId}` : id);
const parseKey = (key) => {
  const [id, variantId = null] = key.split("__");
  return { id, variantId };
};
const MAX_QTY = 20;

// Cart stores only { qty, later } per line. A line key is "productId" or "productId__variantId". Name, price and stock are always read
// live from the products list, so the cart can never show a stale price.
//   signed out → localStorage      signed in → users/{uid}/cart/{productId}
// Signing in merges the guest cart into the account.
export function CartProvider({ children }) {
  const { user } = useAuth();
  const { byId, loading: productsLoading } = useProducts();
  const [raw, setRaw] = useState(() => load(GUEST_KEY, {}));
  const merged = useRef(null);

  useEffect(() => {
    if (!user) {
      merged.current = null;
      setRaw(load(GUEST_KEY, {}));
      return;
    }
    const guest = load(GUEST_KEY, {});
    if (merged.current !== user.uid && Object.keys(guest).length) {
      merged.current = user.uid;
      const batch = writeBatch(db);
      Object.entries(guest).forEach(([id, l]) =>
        batch.set(doc(db, "users", user.uid, "cart", id), { qty: increment(l.qty), later: !!l.later }, { merge: true })
      );
      batch.commit().then(() => save(GUEST_KEY, {}), () => {});
    }
    return onSnapshot(collection(db, "users", user.uid, "cart"), (snap) => {
      const next = {};
      snap.docs.forEach((d) => (next[d.id] = { qty: Math.min(MAX_QTY, d.data().qty || 1), later: !!d.data().later }));
      setRaw(next);
    });
  }, [user]);

  // write helper: Firestore when signed in, localStorage otherwise (optimistic in both cases)
  const write = useCallback(
    (id, patch) => {
      setRaw((prev) => {
        const next = { ...prev };
        if (patch === null) delete next[id];
        else next[id] = { qty: 1, later: false, ...prev[id], ...patch };
        if (!user) save(GUEST_KEY, next);
        return next;
      });
      if (user) {
        const ref = doc(db, "users", user.uid, "cart", id);
        return patch === null ? deleteDoc(ref) : setDoc(ref, patch, { merge: true });
      }
    },
    [user]
  );

  const add = useCallback(
    (id, qty = 1, variantId = null) => {
      const key = lineKey(id, variantId);
      const cur = raw[key];
      const nextQty = Math.min(MAX_QTY, (cur && !cur.later ? cur.qty : 0) + qty);
      return write(key, { qty: nextQty, later: false });
    },
    [raw, write]
  );
  const setQty = useCallback((id, qty) => (qty <= 0 ? write(id, null) : write(id, { qty: Math.min(MAX_QTY, qty) })), [write]);
  const remove = useCallback((id) => write(id, null), [write]);
  const saveForLater = useCallback((id, later = true) => write(id, { later }), [write]);
  const clearIds = useCallback(
    (ids) =>
      setRaw((prev) => {
        const next = { ...prev };
        ids.forEach((id) => delete next[id]);
        if (!user) save(GUEST_KEY, next);
        return next;
      }),
    [user]
  );

  const value = useMemo(() => {
    const lines = Object.entries(raw).map(([key, l]) => {
      const { id, variantId } = parseKey(key);
      const product = byId.get(id);
      const variants = product?.variants || [];
      const variant = variantId ? variants.find((v) => v.id === variantId) : null;
      // a line is sellable if the product exists and, when it has options, the chosen option still exists
      const ok = product && (variants.length ? variant && variant.active !== false : !variantId);
      return {
        key, id, variantId, ...l,
        product: ok ? product : null,
        variant,
        price: ok ? variant?.price ?? product.price : 0,
        image: variant?.image || product?.image || "",
      };
    });
    // while products are loading, don't flag lines as unavailable
    const ready = !productsLoading;
    const active = lines.filter((l) => !l.later && l.product);
    const later = lines.filter((l) => l.later && l.product);
    const unavailable = ready ? lines.filter((l) => !l.product) : [];
    const count = active.reduce((s, l) => s + l.qty, 0);
    const subtotal = active.reduce((s, l) => s + l.price * l.qty, 0);
    const mrp = active.reduce((s, l) => s + Math.max(l.variant ? 0 : l.product.oldPrice || 0, l.price) * l.qty, 0);
    const qtyOf = (id, variantId = null) => {
      const r = raw[lineKey(id, variantId)];
      return r && !r.later ? r.qty : 0;
    };
    return { lines: active, later, unavailable, count, subtotal, mrp, qtyOf, add, setQty, remove, saveForLater, clearIds, MAX_QTY };
  }, [raw, byId, productsLoading, add, setQty, remove, saveForLater, clearIds]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
