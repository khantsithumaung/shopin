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
import { money, ORDER_STEPS, STATUS_LABEL, fromPrice } from "../lib/format";
import ProductForm from "./admin/ProductForm.jsx";
import BannerSettings from "./admin/BannerSettings.jsx";

const TABS = ["Orders", "Add product", "Products", "Settings"];

function useAdminData(enabled) {
  const [sources, setSources] = useState(new Map());
  const [all, setAll] = useState([]);
  useEffect(() => {
    if (!enabled) return;
    const a = onSnapshot(collection(db, "productSources"), (s) => setSources(new Map(s.docs.map((d) => [d.id, d.data()]))));
    const b = onSnapshot(collection(db, "products"), (s) => setAll(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
    return () => {
      a();
      b();
    };
  }, [enabled]);
  return { sources, all };
}

// ── Products ────────────────────────────────────────────────
function ProductsTab({ all, sources, onEdit }) {
  const toast = useToast();
  const [filter, setFilter] = useState("");
  const list = useMemo(
    () => all.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)),
    [all, filter]
  );
  const patch = (id, data) =>
    updateDoc(doc(db, "products", id), { ...data, updatedAt: serverTimestamp() }).catch((e) => toast(e.message, { tone: "bad" }));

  return (
    <>
      <div className="admin-search">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter products" aria-label="Filter products" />
      </div>
      {list.length === 0 ? (
        <div className="panel empty">
          <p className="muted">No products yet. Use <b>Add product</b>, or load the sample products from the home page.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr><th>Product</th><th>Category</th><th>Cost</th><th>Price</th><th>Margin</th><th>Visible</th><th /></tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const s = sources.get(p.id);
                const cost = s?.supplierPrice;
                return (
                  <tr key={p.id} className={p.active ? "" : "off"}>
                    <td className="wrap-cell"><Link to={`/product/${p.id}`}>{p.emoji} {p.name}</Link></td>
                    <td>{p.category}</td>
                    <td>{cost != null ? money(cost) : "—"}</td>
                    <td>
                      {p.variants?.length ? (
                        <span title="Options have their own prices. Use Edit.">from {money(fromPrice(p))}</span>
                      ) : (
                        <input
                          className="price-in"
                          type="number"
                          min="1"
                          defaultValue={p.price}
                          onBlur={(e) => +e.target.value !== p.price && +e.target.value > 0 && patch(p.id, { price: +e.target.value })}
                          aria-label={`Price for ${p.name}`}
                        />
                      )}
                    </td>
                    <td className={cost != null && fromPrice(p) - cost < 0 ? "neg" : "pos"}>{cost != null ? money(fromPrice(p) - cost) : "—"}</td>
                    <td>
                      <label className="switch">
                        <input type="checkbox" checked={p.active === true} onChange={(e) => patch(p.id, { active: e.target.checked })} aria-label={`Show ${p.name} in store`} />
                        <i />
                      </label>
                    </td>
                    <td className="row-actions">
                      <button className="link" onClick={() => onEdit(p.id)}>Edit</button>
                      {s?.productLink && <a className="link" href={s.productLink} target="_blank" rel="noreferrer">Supplier ↗</a>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ── Orders (fulfilment queue) ───────────────────────────────
function OrderCard({ o, sources }) {
  const toast = useToast();
  const [supplierOrderNo, setSupplierNo] = useState(o.supplierOrderNo || "");
  const [tracking, setTracking] = useState(o.tracking || "");
  const known = o.items.every((i) => sources.get(i.id)?.supplierPrice != null);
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
          <button
            className="link"
            onClick={() => navigator.clipboard?.writeText(`${o.address.name}\n${o.address.phone}\n${formatAddress(o.address)}`).then(() => toast("Address copied"))}
          >
            Copy address
          </button>
          {o.note && <p className="muted">Note: {o.note}</p>}
        </div>
        <div>
          <h3 className="label-sm">Fulfil</h3>
          <ul className="o-lines">
            {o.items.map((i) => {
              const s = sources.get(i.id);
              return (
                <li key={`${i.id}-${i.variantId || ""}`}>
                  <span>{i.qty}× {i.name}{i.variantName ? ` · ${i.variantName}` : ""}</span>
                  {s?.productLink ? (
                    <a className="link" href={s.productLink} target="_blank" rel="noreferrer">Buy from supplier ↗</a>
                  ) : (
                    <span className="muted">No supplier link</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="muted">
            COD {money(o.total)}
            {known && <> · cost {money(cost)} · profit <b className={o.subtotal - cost >= 0 ? "pos" : "neg"}>{money(o.subtotal - cost)}</b></>}
          </p>
        </div>
      </div>
      {o.status !== "delivered" && o.status !== "cancelled" && (
        <footer className="ocard-foot">
          <input value={supplierOrderNo} onChange={(e) => setSupplierNo(e.target.value)} placeholder="Supplier order no." aria-label="Supplier order number" />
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
    () =>
      onSnapshot(query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(200)), (s) =>
        setOrders(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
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
            {s === "pending" ? "New" : STATUS_LABEL[s]} <b>{counts[s]}</b>
          </button>
        ))}
      </div>
      {list.length === 0 ? <p className="muted center" style={{ padding: 40 }}>Nothing here.</p> : list.map((o) => <OrderCard key={o.id} o={o} sources={sources} />)}
    </>
  );
}

// ── Settings ────────────────────────────────────────────────
function SettingsTab({ settings, categories }) {
  const toast = useToast();
  const [s, setS] = useState(settings);
  useEffect(() => {
    setS(settings);
  }, [settings]);
  const set = (k) => (e) => setS({ ...s, [k]: Math.max(0, Math.round(+e.target.value || 0)) });
  const save = async (e) => {
    e.preventDefault();
    await setDoc(doc(db, "settings", "store"), { shippingFee: s.shippingFee, freeShippingOver: s.freeShippingOver }, { merge: true });
    toast("Settings saved");
  };
  return (
    <>
    <BannerSettings banners={settings.banners} categories={categories} />
    <form className="panel settings" onSubmit={save}>
      <label>Delivery fee (฿)<input type="number" min="0" step="1" value={s.shippingFee} onChange={set("shippingFee")} /></label>
      <label>Free delivery over (฿)<input type="number" min="0" step="1" value={s.freeShippingOver} onChange={set("freeShippingOver")} /></label>
      <button className="btn">Save</button>
      <p className="muted span-all">Checkout and the database rules both use these values, so a changed fee applies to the next order straight away.</p>
    </form>
    </>
  );
}

export default function Admin() {
  const { user, isAdmin, loading } = useAuth();
  const { settings, categories } = useProducts();
  const [tab, setTab] = useState(TABS[0]);
  const [editing, setEditing] = useState(null);
  const { sources, all } = useAdminData(isAdmin);
  const editProduct = editing ? all.find((p) => p.id === editing) : null;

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
            <button key={t} role="tab" aria-selected={tab === t} className={`chip ${tab === t ? "on" : ""}`} onClick={() => { setTab(t); setEditing(null); }}>{t}</button>
          ))}
        </div>
      </div>
      {tab === "Orders" && <OrdersTab sources={sources} />}
      {tab === "Add product" && <ProductForm categories={categories} />}
      {tab === "Products" &&
        (editProduct ? (
          <ProductForm product={editProduct} source={sources.get(editProduct.id)} categories={categories} onDone={() => setEditing(null)} />
        ) : (
          <ProductsTab all={all} sources={sources} onEdit={setEditing} />
        ))}
      {tab === "Settings" && <SettingsTab settings={settings} categories={categories} />}
    </>
  );
}
