import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, writeBatch, doc } from "firebase/firestore";
import { db } from "../firebase";
import ProductCard from "../components/ProductCard.jsx";
import { sampleProducts, categoryEmoji } from "../data/sampleProducts";

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  useEffect(
    () =>
      onSnapshot(
        collection(db, "products"),
        (snap) => {
          setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          setLoading(false);
        },
        (e) => {
          setError(e.message);
          setLoading(false);
        }
      ),
    []
  );

  const categories = useMemo(
    () => ["All", ...new Set(products.map((p) => p.category))],
    [products]
  );

  const trending = useMemo(
    () =>
      products
        .filter((p) => p.trending)
        .sort((a, b) => (b.sold || 0) - (a.sold || 0)),
    [products]
  );

  const items = useMemo(
    () =>
      products.filter(
        (p) =>
          (category === "All" || p.category === category) &&
          p.name.toLowerCase().includes(query.trim().toLowerCase())
      ),
    [products, category, query]
  );

  const seed = async () => {
    try {
      const batch = writeBatch(db);
      sampleProducts.forEach((p) => batch.set(doc(collection(db, "products")), p));
      await batch.commit();
    } catch (e) {
      setError("Couldn't write sample products. Allow writes to /products in your Firestore rules, then try again.");
    }
  };

  if (loading) return <p className="muted center">Loading products…</p>;

  return (
    <>
      <section className="hero">
        <h1>Find it. Add it. Done.</h1>
        <input
          className="search"
          type="search"
          placeholder="Search products"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search products"
        />
      </section>

      {error && <p className="notice error">{error}</p>}

      {products.length === 0 && !error && (
        <div className="empty">
          <p>No products in your database yet.</p>
          <button className="btn" onClick={seed}>Load sample products</button>
        </div>
      )}

      {products.length > 0 && (
        <>
          <section>
            <h2>Categories</h2>
            <div className="chips">
              {categories.map((c) => (
                <button
                  key={c}
                  className={`chip ${c === category ? "chip-on" : ""}`}
                  onClick={() => setCategory(c)}
                >
                  <span>{categoryEmoji[c] || "📦"}</span> {c}
                </button>
              ))}
            </div>
          </section>

          {trending.length > 0 && category === "All" && !query && (
            <section>
              <h2>Trending now</h2>
              <div className="rail">
                {trending.map((p) => (
                  <ProductCard key={p.id} product={p} compact />
                ))}
              </div>
            </section>
          )}

          <section>
            <h2>{category === "All" ? "All items" : category}</h2>
            {items.length === 0 ? (
              <p className="muted">Nothing matches. Try another category or search term.</p>
            ) : (
              <div className="grid">
                {items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
