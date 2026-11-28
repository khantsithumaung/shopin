import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { collection, onSnapshot, writeBatch, doc } from "firebase/firestore";
import { db } from "../firebase";
import ProductCard from "../components/ProductCard.jsx";
import { sampleProducts, categoryEmoji } from "../data/sampleProducts";

const slides = [
  { kicker: "Best deal online on smart watches", title: "SMART WEARABLE.", emoji: "⌚", cat: "Tech" },
  { kicker: "Fresh drops this week", title: "RUN FASTER.", emoji: "👟", cat: "Shoes" },
  { kicker: "Sound that follows you", title: "PURE AUDIO.", emoji: "🎧", cat: "Tech" },
];

const collections = [
  { cat: "Tech", tone: "dark", emoji: "🎧" },
  { cat: "Shoes", tone: "sun", emoji: "👟" },
  { cat: "Clothing", tone: "peach", emoji: "🧥" },
];

function Hero({ onShop }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, []);
  const s = slides[i];
  const go = (d) => setI((n) => (n + d + slides.length) % slides.length);

  return (
    <section className="hero-wrap">
      <button className="arrow arrow-l" onClick={() => go(-1)} aria-label="Previous slide">‹</button>
      <div className="hero">
        <div className="hero-copy">
          <p>{s.kicker}</p>
          <h1>{s.title}</h1>
          <p className="hero-off">UP to 80% OFF</p>
          <button className="btn btn-light" onClick={() => onShop(s.cat)}>Shop now</button>
          <div className="dots">
            {slides.map((_, n) => (
              <button key={n} className={n === i ? "on" : ""} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} />
            ))}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">{s.emoji}</div>
      </div>
      <button className="arrow arrow-r" onClick={() => go(1)} aria-label="Next slide">›</button>
    </section>
  );
}

function Head({ plain, accent, right }) {
  return (
    <div className="sec-head">
      <h2>{plain} <span>{accent}</span></h2>
      {right}
    </div>
  );
}

export default function Home() {
  const [params, setParams] = useSearchParams();
  const category = params.get("cat") || "All";
  const query = params.get("q") || "";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const setCategory = (c) => setParams(c === "All" ? {} : { cat: c });

  const categories = useMemo(() => [...new Set(products.map((p) => p.category))], [products]);

  const trending = useMemo(
    () => products.filter((p) => p.trending).sort((a, b) => (b.sold || 0) - (a.sold || 0)),
    [products]
  );

  const items = useMemo(
    () =>
      products.filter(
        (p) =>
          (category === "All" || p.category === category) &&
          p.name.toLowerCase().includes(query.toLowerCase())
      ),
    [products, category, query]
  );

  const seed = async () => {
    try {
      const batch = writeBatch(db);
      sampleProducts.forEach((p) => batch.set(doc(collection(db, "products")), p));
      await batch.commit();
    } catch {
      setError("Couldn't write sample products. Allow writes to /products in your Firestore rules, then try again.");
    }
  };

  if (loading) return <p className="muted center">Loading products…</p>;

  const filtering = category !== "All" || query;

  return (
    <>
      {error && <p className="notice error">{error}</p>}

      {products.length === 0 && !error ? (
        <div className="empty">
          <p>No products in your database yet.</p>
          <button className="btn" onClick={seed}>Load sample products</button>
        </div>
      ) : (
        <>
          <div className="pills">
            {["All", ...categories].map((c) => (
              <button key={c} className={`pill ${c === category ? "pill-on" : ""}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>

          {!filtering && <Hero onShop={setCategory} />}

          {!filtering && trending.length > 0 && (
            <section className="sec">
              <Head plain="Grab the best deals on" accent="Trending" />
              <div className="rail">
                {trending.map((p) => <ProductCard key={p.id} product={p} compact />)}
              </div>
            </section>
          )}

          <section className="sec">
            <Head plain="Shop from" accent="Top Categories" />
            <div className="circles">
              {categories.map((c) => (
                <button key={c} className={`circle ${c === category ? "circle-on" : ""}`} onClick={() => setCategory(c)}>
                  <span className="circle-img">{categoryEmoji[c] || "📦"}</span>
                  <span>{c}</span>
                </button>
              ))}
            </div>
          </section>

          {!filtering && (
            <section className="sec">
              <Head plain="Featured" accent="Collections" />
              <div className="collections">
                {collections.map((c) => (
                  <button key={c.cat} className={`coll coll-${c.tone}`} onClick={() => setCategory(c.cat)}>
                    <span className="coll-tag">{c.cat}</span>
                    <strong>UP to 80% OFF</strong>
                    <span className="coll-emoji">{c.emoji}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="sec">
            <Head
              plain={category === "All" ? "All" : category}
              accent="Items"
              right={filtering && <button className="link" onClick={() => setParams({})}>Clear filters</button>}
            />
            {query && <p className="muted">Results for “{query}”</p>}
            {items.length === 0 ? (
              <p className="muted">Nothing matches. Try another category or search term.</p>
            ) : (
              <div className="grid">
                {items.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
