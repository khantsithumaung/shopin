import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { STORE_DEFAULTS } from "../lib/format";

const ProductsContext = createContext(null);
export const useProducts = () => useContext(ProductsContext);

// One live listener for the whole app. Home, product pages, search suggestions and the cart
// all read from here, so navigating never refetches.
export function ProductsProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState(STORE_DEFAULTS);

  useEffect(() => {
    const off1 = onSnapshot(
      query(collection(db, "products"), where("active", "==", true)),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      }
    );
    const off2 = onSnapshot(
      doc(db, "settings", "store"),
      (s) => setSettings({ ...STORE_DEFAULTS, ...(s.data() || {}) }),
      () => {}
    );
    return () => {
      off1();
      off2();
    };
  }, []);

  const value = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const categories = [...new Set(products.map((p) => p.category))].sort();
    return { products, byId, categories, loading, error, settings };
  }, [products, loading, error, settings]);

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}
