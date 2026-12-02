import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { collection, writeBatch, doc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useProducts } from "../context/ProductsContext";
import ProductCard, { DealCard } from "../components/ProductCard.jsx";
import { sampleProducts, categoryEmoji } from "../data/sampleProducts";
import { discount, compact, money } from "../lib/format";
import { getRecent } from "../lib/storage";

const slides = [
  { kicker: "Best deals on smart watches", title: "Smart wearables.", emoji: "⌚", cat: "Tech" },
  { kicker: "Fresh drops this week", title: "Run faster.", emoji: "👟", cat: "Shoes" },
  { kicker: "Sound that follows you", title: "Pure audio.", emoji: "🎧", cat: "Tech" },
];

const collections = [
  { cat: "Tech", tone: "a", emoji: "🎧", line: "Audio, wearables & desk gear" },
  { cat: "Shoes", tone: "b", emoji: "👟", line: "Runners, trainers & everyday pairs" },
  { cat: "Clothing", tone: "c", emoji: "🧥", line: "Layers for every season" },
];

const SORTS = {
  popular: { label: "Popularity", fn: (a, b) => (b.sold || 0) - (a.sold || 0) },
  low: { label: "Price — Low to High", fn: (a, b) => a.price - b.price },
  high: { label: "Price — High to Low", fn: (a, b) => b.price - a.price },
  discount: { label: "Discount", fn: (a, b) => discount(b) - discount(a) },
  rating: { label: "Top rated", fn: (a, b) => (b.rating || 0) - (a.rating || 0) },
};
const PRICE_BANDS = [
  { id: "", label: "Any price" },
  { id: "0-500", label: "Under ฿500", min: 0, max: 500 },
  { id: "500-1000", label: "฿500 – ฿1,000", min: 500, max: 1000 },
  { id: "1000-", label: "Over ฿1,000", min: 1000, max: Infinity },
];
const PAGE = 20;

function useCountdown() {
  const left = () => {
    const end = new Date();
    end.setHours(24, 0, 0, 0);
    return Math.max(0, end - Date.now());
  };
  const [ms, setMs] = useState(left);
  useEffect(() => {
    const t = setInterval(() => setMs(left()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.floor(ms / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

function Timer() {
  // isolated so the 1-second tick re-renders only this element, not the whole page
  return <span className="timer">⏱ <b>{useCountdown()}</b> left</span>;
}

function Hero({ onShop }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [paused]);
  const s = slides[i];
  const go = (d) => setI((n) => (n + d + slides.length) % slides.length);

  return (
    <section className="hero-wrap" aria-roledescription="carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)}>
      <button className="arrow arrow-l" onClick={() => go(-1)} aria-label="Previous slide">‹</button>
      <div className="hero">
        <div className="hero-copy">
          <p className="hero-kicker">{s.kicker}</p>
          <h1>{s.title}</h1>
          <p className="hero-off">Up to <b className="grad-text">80% off</b> this week</p>
          <button className="btn" onClick={() => onShop(s.cat)}>Shop now</button>
          <div className="dots">
            {slides.map((_, n) => (
              <button key={n} className={n === i ? "on" : ""} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} aria-current={n === i} />
            ))}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">{s.emoji}</div>
      </div>
      <button className="arrow arrow-r" onClick={() => go(1)} aria-label="Next slide">›</button>
    </section>
  );
}

function Stats({ products, settings }) {
  const s = useMemo(() => {
    const discounted = products.filter((p) => discount(p) > 0);
    const byCat = {};
    products.forEach((p) => (byCat[p.category] = (byCat[p.category] || 0) + (p.sold || 0)));
    return {
      discounted: discounted.length,
      avgOff: discounted.length ? Math.round(discounted.reduce((t, p) => t + discount(p), 0) / discounted.length) : 0,
      sold: products.reduce((t, p) => t + (p.sold || 0), 0),
      saved: products.reduce((t, p) => t + (p.oldPrice > p.price ? (p.oldPrice - p.price) * (p.sold || 0) : 0), 0),
      top: Object.entries(byCat).sort((a, b) => b[1] - a[1])[0]?.[0],
      pct: products.length ? Math.round((discounted.length / products.length) * 100) : 0,
    };
  }, [products]);

  return (
    <aside className="stats" aria-label="Store stats">
      <div className="stats-head">
        <h2>Shopin at a glance</h2>
        <span className="live">Live</span>
      </div>
      <div className="stat-big">
        <strong className="grad-text">฿{compact(s.saved)}</strong>
        <span>saved by shoppers on deals</span>
      </div>
      <div className="stat-grid">
        <div className="stat"><strong>{s.avgOff}%</strong><span>Avg. discount</span></div>
        <div className="stat"><strong>{compact(s.sold)}</strong><span>Items sold</span></div>
        <div className="stat"><strong>{money(settings.freeShippingOver)}+</strong><span>Free delivery</span></div>
        <div className="stat"><strong>{s.top ? `${categoryEmoji[s.top] || ""} ${s.top}` : "—"}</strong><span>Top category</span></div>
      </div>
      <div>
        <div className="row muted" style={{ fontSize: "0.75rem", marginBottom: 6 }}>
          <span>Products on sale</span>
          <span>{s.pct}%</span>
        </div>
        <div className="meter"><i style={{ width: `${s.pct}%` }} /></div>
      </div>
    </aside>
  );
}

function SkeletonHome() {
  return (
    <div aria-busy="true" aria-label="Loading products" className="skeleton-stack">
      <div className="panel skeleton" style={{ height: 112 }} />
      <div className="hero-row">
        <div className="skeleton" style={{ height: 280, borderRadius: 14 }} />
        <div className="skeleton" style={{ height: 280, borderRadius: 14 }} />
      </div>
      <div className="grid">{Array.from({ length: 10 }, (_, i) => <div key={i} className="skeleton" style={{ height: 300, borderRadius: 12 }} />)}</div>
    </div>
  );
}

export default function Home() {
  const { products, byId, categories, loading, error, settings } = useProducts();
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const category = params.get("cat") || "All";
  const query = params.get("q") || "";
  const band = params.get("price") || "";
  const sort = params.get("sort") || "popular";
  const [shown, setShown] = useState(PAGE);
  const [seedError, setSeedError] = useState("");
  const dQuery = useDeferredValue(query);

  // keep filters in the URL so they survive refresh, back button and sharing
  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== "All" && !(k === "sort" && v === "popular") ? next.set(k, v) : next.delete(k)));
    // sort/price tweaks replace the history entry; category and search changes add one
    setParams(next, { replace: "sort" in patch || "price" in patch });
    setShown(PAGE);
  };
  const setCategory = (c) => {
    update({ cat: c, q: "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deals = useMemo(() => products.filter((p) => discount(p) > 0).sort((a, b) => discount(b) - discount(a)).slice(0, 16), [products]);
  const recent = useMemo(() => getRecent().map((id) => byId.get(id)).filter(Boolean), [byId]);

  const rows = useMemo(
    () =>
      categories
        .map((c) => ({ cat: c, items: products.filter((p) => p.category === c).sort(SORTS.popular.fn) }))
        .filter((r) => r.items.length >= 2)
        .sort((a, b) => b.items.length - a.items.length)
        .slice(0, 3),
    [categories, products]
  );

  const items = useMemo(() => {
    const k = dQuery.trim().toLowerCase();
    const b = PRICE_BANDS.find((x) => x.id === band);
    return products
      .filter(
        (p) =>
          (category === "All" || p.category === category) &&
          (!k || p.name.toLowerCase().includes(k) || p.category.toLowerCase().includes(k)) &&
          (!b?.max || (p.price >= b.min && p.price < b.max))
      )
      .sort((SORTS[sort] || SORTS.popular).fn);
  }, [products, category, dQuery, band, sort]);

  const seed = async () => {
    try {
      const batch = writeBatch(db);
      sampleProducts.forEach((p) => batch.set(doc(collection(db, "products")), p));
      await batch.commit();
    } catch {
      setSeedError("Couldn't write sample products. Check that your account is listed in the admins collection.");
    }
  };

  if (loading) return <SkeletonHome />;

  const filtering = category !== "All" || query || band;

  if (products.length === 0)
    return (
      <div className="panel empty">
        <span className="empty-icon">🛍️</span>
        {error && <p className="notice error">{error}</p>}
        {isAdmin ? (
          <>
            <p>Your store has no products yet.</p>
            <div className="actions">
              <Link className="btn" to="/admin">Import from Shopee</Link>
              <button className="btn btn-ghost" onClick={seed}>Load sample products</button>
            </div>
            {seedError && <p className="notice error">{seedError}</p>}
          </>
        ) : (
          <p>New products are on the way. Check back soon.</p>
        )}
      </div>
    );

  return (
    <>
      <nav className="panel catstrip" aria-label="Categories">
        {["All", ...categories].map((c) => (
          <button key={c} className={`cat ${c === category ? "on" : ""}`} onClick={() => setCategory(c)} aria-pressed={c === category}>
            <span className="cat-icon">{categoryEmoji[c] || "📦"}</span>
            <span>{c === "All" ? "For you" : c}</span>
          </button>
        ))}
      </nav>

      {!filtering && (
        <div className="hero-row">
          <Hero onShop={setCategory} />
          <Stats products={products} settings={settings} />
        </div>
      )}

      {!filtering && recent.length > 0 && (
        <section className="panel">
          <div className="sec-head"><h2>Recently viewed</h2></div>
          <div className="rail">{recent.map((p) => <DealCard key={p.id} product={p} />)}</div>
        </section>
      )}

      {!filtering && deals.length > 0 && (
        <section className="panel">
          <div className="sec-head">
            <div className="sub">
              <h2>Deals of the Day</h2>
              <Timer />
            </div>
            <button
              className="round-btn"
              onClick={() => { update({ sort: "discount" }); document.getElementById("all-items")?.scrollIntoView({ behavior: "smooth" }); }}
              aria-label="View all deals"
            >›</button>
          </div>
          <div className="rail">{deals.map((p) => <DealCard key={p.id} product={p} />)}</div>
        </section>
      )}

      {!filtering && (
        <div className="collections">
          {collections.filter((c) => categories.includes(c.cat)).map((c) => (
            <button key={c.cat} className={`coll coll-${c.tone}`} onClick={() => setCategory(c.cat)}>
              <span className="coll-tag">{c.cat}</span>
              <strong>Up to 80% off</strong>
              <small>{c.line}</small>
              <span className="coll-emoji" aria-hidden="true">{c.emoji}</span>
            </button>
          ))}
        </div>
      )}

      {!filtering && rows.length > 0 && (
        <div className="bestof">
          {rows.map((r) => (
            <section key={r.cat} className="panel">
              <div className="sec-head">
                <h2>Best of {r.cat}</h2>
                <button className="round-btn" onClick={() => setCategory(r.cat)} aria-label={`View all ${r.cat}`}>›</button>
              </div>
              <div className="bestof-tiles">
                {r.items.slice(0, 4).map((p) => <DealCard key={p.id} product={p} />)}
              </div>
            </section>
          ))}
        </div>
      )}

      <section className="panel" id="all-items">
        <div className="sec-head">
          <h2>
            {query ? <>Results for “{query}”</> : category === "All" ? "All products" : category}
            <span className="muted" style={{ fontWeight: 400, marginLeft: 10 }}>({items.length})</span>
          </h2>
          {filtering && <button className="link" onClick={() => setParams({})}>Clear filters</button>}
        </div>
        <div className="sortbar">
          <span>Sort by</span>
          <div role="tablist" aria-label="Sort products" className="sort-tabs">
            {Object.entries(SORTS).map(([k, s]) => (
              <button key={k} role="tab" aria-selected={sort === k} className={sort === k ? "on" : ""} onClick={() => update({ sort: k })}>
                {s.label}
              </button>
            ))}
          </div>
          <select className="price-filter" value={band} onChange={(e) => update({ price: e.target.value })} aria-label="Price range">
            {PRICE_BANDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
        </div>
        {items.length === 0 ? (
          <div className="empty" style={{ padding: 40 }}>
            <p className="muted">Nothing matches. Try another category, price range or search term.</p>
            <button className="btn btn-ghost" onClick={() => setParams({})}>Clear filters</button>
          </div>
        ) : (
          <>
            <div className="grid">
              {items.slice(0, shown).map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
            {items.length > shown && (
              <div className="center" style={{ marginTop: 20 }}>
                <button className="btn btn-ghost" onClick={() => setShown((n) => n + PAGE)}>
                  Show more ({items.length - shown} left)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
