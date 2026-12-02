import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  arrayUnion, collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useProducts } from "../context/ProductsContext";
import { useToast } from "../context/ToastContext";
import { formatAddress } from "../components/AddressForm.jsx";
import { categoryEmoji } from "../data/sampleProducts";
import { money, compact, ORDER_STEPS, STATUS_LABEL, thumb } from "../lib/format";

const api = () => import("../lib/api.js");
const TABS = ["Orders", "Import from Shopee", "Products", "Settings"];

// Same rounding as functions/shopee.js retailPrice (preview only; the server sets the real price).
const retail = (cost, m) => Math.max(9, Math.ceil((cost * (1 + m / 100) + 1) / 10) * 10 - 1);

function useAdminData(enabled) {
  const [sources, setSources] = useState(new Map());
  const [all, setAll] = useState([]);
  useEffect(() => {
    if (!enabled) return;
    const a = onSnapshot(collection(db, "productSources"), (s) => setSources(new Map(s.docs.map((d) => [d.id, d.data()]))));
    const b = onSnapshot(collection(db, "products"), (s) => setAll(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
    return () => { a(); b(); };
  }, [enabled]);
  return { sources, all };
}

// ── Import ──────────────────────────────────────────────────
function ImportTab({ settings, categories }) {
  const toast = useToast();
  const [keyword, setKeyword] = useState("");
  const [sortType, setSortType] = useState(2);
  const [page, setPage] = useState(1);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState({}); // itemId → category
  const [markup, setMarkup] = useState(settings.markupPct);

  useEffect(() => {
    setMarkup(settings.markupPct);
  }, [settings.markupPct]);

  const search = async (p = 1) => {
    setBusy(true);
    setError("");
    try {
      const { shopeeSearch } = await api();
      setRes(await shopeeSearch({ keyword, page: p, sortType }));
      setPage(p);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  useEffect(() => { search(1); /* initial best-sellers */ }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (n) =>
    setPicked((s) => {
      const next = { ...s };
      if (next[n.itemId]) delete next[n.itemId];
      else next[n.itemId] = { shopId: n.shopId, category: n.mockCategory || categories[0] || "Other" };
      return next;
    });

  const doImport = async () => {
    const items = Object.entries(picked).map(([itemId, v]) => ({ itemId, ...v }));
    setBusy(true);
    try {
      const { shopeeImport } = await api();
      const r = await shopeeImport({ items, markupPct: Number(markup) });
      toast(`Imported ${r.imported.length} product${r.imported.length === 1 ? "" : "s"}`, { action: { to: "/", label: "View store" } });
      setPicked({});
      search(page);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  const n = Object.keys(picked).length;

  return (
    <>
      <form className="admin-search" onSubmit={(e) => { e.preventDefault(); search(1); }}>
        <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Search Shopee Thailand, e.g. earbuds, tote bag" aria-label="Search Shopee" />
        <select value={sortType} onChange={(e) => setSortType(+e.target.value)} aria-label="Sort">
          <option value={2}>Best selling</option>
          <option value={1}>Relevance</option>
          <option value={4}>Price: low to high</option>
          <option value={3}>Price: high to low</option>
          <option value={5}>Highest commission</option>
        </select>
        <label className="inline">Markup<input type="number" min="0" max="500" value={markup} onChange={(e) => setMarkup(e.target.value)} />%</label>
        <button className="btn" disabled={busy}>{busy ? "Searching…" : "Search"}</button>
      </form>

      {res?.mock && (
        <p className="notice info">
          Demo mode: these are sample Shopee results. Set <code>SHOPEE_APP_ID</code> and <code>SHOPEE_APP_SECRET</code> in Firebase secrets to search live.
        </p>
      )}
      {error && <p className="notice error">{error}</p>}

      {res && (
        <div className="offer-list">
          {res.nodes.map((o) => {
            const sel = picked[o.itemId];
            const price = retail(o.supplierPrice, +markup || 0);
            return (
              <div key={o.itemId} className={`offer ${sel ? "sel" : ""} ${o.imported ? "done" : ""}`}>
                <label className="offer-check">
                  <input type="checkbox" checked={!!sel} disabled={o.imported} onChange={() => toggle(o)} aria-label={`Select ${o.name}`} />
                </label>
                <span className="offer-img">
                  {o.image ? <img src={thumb(o.image)} alt="" loading="lazy" width="64" height="64" /> : categoryEmoji[o.mockCategory] || "📦"}
                </span>
                <div className="offer-main">
                  <b>{o.name}</b>
                  <span className="muted">{o.shopName} · ★ {o.rating || "–"} · {compact(o.sold)} sold{o.discountRate ? ` · ${o.discountRate}% off on Shopee` : ""}</span>
                </div>
                <div className="offer-num"><small>Cost</small><b>{money(o.supplierPrice)}</b></div>
                <div className="offer-num"><small>Your price</small><b>{money(price)}</b></div>
                <div className="offer-num"><small>Margin</small><b className="pos">+{money(price - o.supplierPrice)}</b></div>
                {o.imported ? (
                  <span className="pill-ok">In store</span>
                ) : sel ? (
                  <select
                    value={sel.category}
                    onChange={(e) => setPicked((s) => ({ ...s, [o.itemId]: { ...sel, category: e.target.value } }))}
                    aria-label="Category"
                  >
                    {[...new Set([...categories, ...Object.keys(categoryEmoji).filter((c) => c !== "All"), "Other"])].map((c) => <option key={c}>{c}</option>)}
                  </select>
                ) : (
                  <a className="link" href={o.productLink} target="_blank" rel="noreferrer">View ↗</a>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="pager">
        <button className="btn btn-ghost btn-sm" disabled={busy || page <= 1} onClick={() => search(page - 1)}>‹ Prev</button>
        <span className="muted">Page {page}</span>
        <button className="btn btn-ghost btn-sm" disabled={busy || !res?.hasNextPage} onClick={() => search(page + 1)}>Next ›</button>
      </div>

      {n > 0 && (
        <div className="admin-bar">
          <span><b>{n}</b> selected · {markup}% markup</span>
          <button className="btn" onClick={doImport} disabled={busy}>Import {n} to store</button>
        </div>
      )}
    </>
  );
}

// ── Products ────────────────────────────────────────────────
function ProductsTab({ all, sources }) {
  const toast = useToast();
  const [filter, setFilter] = useState("");
  const [syncing, setSyncing] = useState(false);
  const list = useMemo(
    () => all.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)),
    [all, filter]
  );

  const patch = (id, data) => updateDoc(doc(db, "products", id), { ...data, updatedAt: serverTimestamp() }).catch((e) => toast(e.message, { tone: "bad" }));

  const sync = async () => {
    setSyncing(true);
    try {
      const { shopeeSyncNow } = await api();
      const r = await shopeeSyncNow();
      toast(r.mock ? "Demo mode: nothing to sync" : `Checked ${r.checked} · updated ${r.updated} · hidden ${r.hidden}`);
    } catch (e) {
      toast(e.message, { tone: "bad" });
    }
    setSyncing(false);
  };

  return (
    <>
      <div className="admin-search">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter products" aria-label="Filter products" />
        <button className="btn btn-ghost" onClick={sync} disabled={syncing}>{syncing ? "Syncing…" : "Sync Shopee prices now"}</button>
      </div>
      <p className="muted" style={{ marginBottom: 12 }}>Prices and stock also sync automatically every night at 03:00. Items removed on Shopee are hidden.</p>
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr><th>Product</th><th>Category</th><th>Cost</th><th>Price</th><th>Margin</th><th>Visible</th><th /></tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const s = sources.get(p.id);
              return (
                <tr key={p.id} className={p.active ? "" : "off"}>
                  <td><Link to={`/product/${p.id}`}>{p.emoji} {p.name}</Link>{s?.unavailable && <span className="pill-bad">Gone on Shopee</span>}</td>
                  <td>{p.category}</td>
                  <td>{s ? money(s.supplierPrice) : "—"}</td>
                  <td>
                    <input
                      className="price-in"
                      type="number"
                      min="1"
                      defaultValue={p.price}
                      onBlur={(e) => +e.target.value !== p.price && +e.target.value > 0 && patch(p.id, { price: +e.target.value })}
                      aria-label={`Price for ${p.name}`}
                    />
                  </td>
                  <td className={s && p.price - s.supplierPrice < 0 ? "neg" : "pos"}>{s ? money(p.price - s.supplierPrice) : "—"}</td>
                  <td>
                    <label className="switch">
                      <input type="checkbox" checked={p.active === true} onChange={(e) => patch(p.id, { active: e.target.checked })} aria-label={`Show ${p.name} in store`} />
                      <i />
                    </label>
                  </td>
                  <td>{s?.productLink && <a className="link" href={s.productLink} target="_blank" rel="noreferrer">Shopee ↗</a>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ── Orders (fulfilment queue) ───────────────────────────────
function OrderCard({ o, sources }) {
  const toast = useToast();
  const [supplierOrderNo, setSupplierNo] = useState(o.supplierOrderNo || "");
  const [tracking, setTracking] = useState(o.tracking || "");
  const cost = o.items.reduce((t, i) => t + (sources.get(i.id)?.supplierPrice || 0) * i.qty, 0);
  const next = ORDER_STEPS[ORDER_STEPS.indexOf(o.status) + 1];

  const move = async (status) => {
    try {
      await updateDoc(doc(db, "orders", o.id), {
        status,
        supplierOrderNo,
        tracking,
        statusHistory: arrayUnion({ status, at: Timestamp.now() }),
        updatedAt: serverTimestamp(),
      });
      toast(`#${o.id.slice(-8).toUpperCase()} → ${STATUS_LABEL[status]}`);
    } catch (e) {
      toast(e.message, { tone: "bad" });
    }
  };

  return (
    <article className="panel ocard">
      <header className="row">
        <div>
          <b>#{o.id.slice(-8).toUpperCase()}</b>
          <span className="muted"> · {o.createdAt?.toDate().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>
        </div>
        <span className={`status s-${o.status}`}>{STATUS_LABEL[o.status]}</span>
      </header>
      <div className="ocard-grid">
        <div>
          <h3 className="label-sm">Ship to</h3>
          <p><b>{o.address?.name}</b> · <a href={`tel:${o.address?.phone}`}>{o.address?.phone}</a></p>
          <p className="muted">{o.address && formatAddress(o.address)}</p>
          <button className="link" onClick={() => navigator.clipboard?.writeText(`${o.address.name}\n${o.address.phone}\n${formatAddress(o.address)}`).then(() => toast("Address copied"))}>Copy address</button>
          {o.note && <p className="muted">Note: {o.note}</p>}
        </div>
        <div>
          <h3 className="label-sm">Buy from supplier</h3>
          <ul className="o-lines">
            {o.items.map((i) => {
              const s = sources.get(i.id);
              return (
                <li key={i.id}>
                  <span>{i.qty}× {i.name}</span>
                  {s?.productLink ? <a className="link" href={s.productLink} target="_blank" rel="noreferrer">Buy on Shopee ↗</a> : <span className="muted">No supplier link</span>}
                </li>
              );
            })}
          </ul>
          <p className="muted">
            COD {money(o.total)} · cost {money(cost)} · profit <b className={o.subtotal - cost >= 0 ? "pos" : "neg"}>{money(o.subtotal - cost)}</b>
          </p>
        </div>
      </div>
      {o.status !== "delivered" && o.status !== "cancelled" && (
        <footer className="ocard-foot">
          <input value={supplierOrderNo} onChange={(e) => setSupplierNo(e.target.value)} placeholder="Shopee order no." aria-label="Shopee order number" />
          <input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Tracking no." aria-label="Tracking number" />
          {next && <button className="btn btn-sm" onClick={() => move(next)}>Mark {STATUS_LABEL[next].toLowerCase()}</button>}
          <button className="btn btn-sm btn-ghost" onClick={() => move("cancelled")}>Cancel</button>
        </footer>
      )}
    </article>
  );
}

function OrdersTab({ sources }) {
  const [orders, setOrders] = useState(null);
  const [status, setStatus] = useState("pending");
  useEffect(
    () => onSnapshot(query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(200)), (s) => setOrders(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
    []
  );
  if (!orders) return <div className="skeleton" style={{ height: 200, borderRadius: 12 }} />;
  const counts = Object.fromEntries([...ORDER_STEPS, "cancelled"].map((s) => [s, orders.filter((o) => o.status === s).length]));
  const list = orders.filter((o) => o.status === status);
  return (
    <>
      <div className="chips" role="tablist">
        {[...ORDER_STEPS, "cancelled"].map((s) => (
          <button key={s} role="tab" aria-selected={status === s} className={`chip ${status === s ? "on" : ""}`} onClick={() => setStatus(s)}>
            {s === "pending" ? "To buy" : STATUS_LABEL[s]} <b>{counts[s]}</b>
          </button>
        ))}
      </div>
      {list.length === 0 ? <p className="muted center" style={{ padding: 40 }}>Nothing here.</p> : list.map((o) => <OrderCard key={o.id} o={o} sources={sources} />)}
    </>
  );
}

// ── Settings ────────────────────────────────────────────────
function SettingsTab({ settings }) {
  const toast = useToast();
  const [s, setS] = useState(settings);
  useEffect(() => {
    setS(settings);
  }, [settings]);
  const set = (k) => (e) => setS({ ...s, [k]: +e.target.value });
  const save = async (e) => {
    e.preventDefault();
    await setDoc(doc(db, "settings", "store"), { markupPct: s.markupPct, shippingFee: s.shippingFee, freeShippingOver: s.freeShippingOver }, { merge: true });
    toast("Settings saved");
  };
  return (
    <form className="panel settings" onSubmit={save}>
      <label>Default markup (%)<input type="number" min="0" max="500" value={s.markupPct} onChange={set("markupPct")} /></label>
      <label>Delivery fee (฿)<input type="number" min="0" value={s.shippingFee} onChange={set("shippingFee")} /></label>
      <label>Free delivery over (฿)<input type="number" min="0" value={s.freeShippingOver} onChange={set("freeShippingOver")} /></label>
      <button className="btn">Save</button>
    </form>
  );
}

export default function Admin() {
  const { user, isAdmin, loading } = useAuth();
  const { settings, categories } = useProducts();
  const [tab, setTab] = useState(TABS[0]);
  const { sources, all } = useAdminData(isAdmin);

  if (loading) return null;
  if (!user || !isAdmin)
    return (
      <div className="panel empty">
        <span className="empty-icon">🔒</span>
        <p>This page is for store admins.</p>
        <p className="muted">To make an account an admin, create a document at <code>admins/{user?.uid || "<uid>"}</code> in Firestore.</p>
        <Link className="btn" to={user ? "/" : "/profile?next=/admin"}>{user ? "Back to store" : "Sign in"}</Link>
      </div>
    );

  return (
    <>
      <div className="admin-head">
        <h1 className="title">Store admin</h1>
        <div className="chips" role="tablist">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`chip ${tab === t ? "on" : ""}`} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
      </div>
      {tab === "Orders" && <OrdersTab sources={sources} />}
      {tab === "Import from Shopee" && <ImportTab settings={settings} categories={categories} />}
      {tab === "Products" && <ProductsTab all={all} sources={sources} />}
      {tab === "Settings" && <SettingsTab settings={settings} />}
    </>
  );
}
