import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useProducts } from "../context/ProductsContext";
import { ProductImage, QtyStepper } from "../components/ProductCard.jsx";
import AddressForm, { EMPTY_ADDRESS, addressError, formatAddress, toAddress } from "../components/AddressForm.jsx";
import { money, discount, deliveryWindow, etaFor, shippingFor, MAX_ORDER_LINES } from "../lib/format";
import { createOrder } from "../lib/orders";

const productLink = (l) => `/product/${l.id}${l.variantId ? `?v=${encodeURIComponent(l.variantId)}` : ""}`;
const lineImage = (l) => ({ image: l.image, emoji: l.product?.emoji, id: l.key });

function Line({ line }) {
  const { remove, saveForLater } = useCart();
  const p = line.product;
  const off = line.variant ? 0 : discount(p);
  return (
    <li className="cline">
      <Link to={productLink(line)} className="thumb"><ProductImage product={lineImage(line)} /></Link>
      <div className="grow">
        <Link to={productLink(line)} className="cline-name">{p.name}</Link>
        <span className="muted">{line.variant ? <span className="cline-opt">{line.variant.name}</span> : p.category}</span>
        <p className="prices">
          <strong>{money(line.price)}</strong>
          {off > 0 && <s>{money(p.oldPrice)}</s>}
          {off > 0 && <span className="pct">{off}% off</span>}
        </p>
        <div className="cline-actions">
          <QtyStepper id={line.key} qty={line.qty} />
          <button className="link" onClick={() => saveForLater(line.key)}>Save for later</button>
          <button className="link link-muted" onClick={() => remove(line.key)}>Remove</button>
        </div>
      </div>
      <div className="cline-side">
        <strong>{money(line.price * line.qty)}</strong>
        <small className="muted">Delivery {etaFor(p)}</small>
      </div>
    </li>
  );
}

export default function Cart() {
  const { user, loading } = useAuth();
  const { settings } = useProducts();
  const { lines, later, unavailable, count, subtotal, mrp, remove, saveForLater, clearIds } = useCart();
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [savedAddress, setSavedAddress] = useState(null);
  const [editing, setEditing] = useState(false);
  const [remember, setRemember] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "users", user.uid)).then((s) => {
      const d = s.data() || {};
      const a = toAddress(d.address, d.name || user.displayName || "", d.phone || "");
      setAddress(a);
      const complete = !addressError(a);
      setSavedAddress(complete ? a : null);
      setEditing(!complete);
    });
  }, [user]);

  if (loading) return null;

  if (done)
    return (
      <div className="panel empty">
        <span className="empty-icon">🎉</span>
        <h1 className="title">Order placed</h1>
        <p>Order <b>#{done.orderId.slice(-8).toUpperCase()}</b> · {money(done.total)} · Cash on delivery</p>
        <p className="muted">We'll confirm it shortly. Expected delivery {deliveryWindow()}.</p>
        <div className="actions">
          <Link className="btn" to="/profile#orders">Track order</Link>
          <Link className="btn btn-ghost" to="/">Keep shopping</Link>
        </div>
      </div>
    );

  const shipping = shippingFor(subtotal, settings);
  const total = subtotal + shipping;
  const saved = Math.max(0, mrp - subtotal);
  const toFree = settings.freeShippingOver - subtotal;

  const place = async () => {
    const err = addressError(address);
    if (err) {
      setEditing(true);
      return setError(err);
    }
    setPlacing(true);
    setError("");
    try {
      const res = await createOrder({ user, lines, address, settings });
      if (remember) setDoc(doc(db, "users", user.uid), { address, name: address.name, phone: address.phone }, { merge: true });
      clearIds(lines.map((l) => l.key));
      setDone(res);
      window.scrollTo(0, 0);
    } catch (e) {
      setError(
        e.code === "permission-denied"
          ? "A price or item in your cart just changed. Refresh the page to see the latest prices, then try again."
          : e.message || "Couldn't place the order. Check your connection and try again."
      );
    }
    setPlacing(false);
  };

  if (lines.length === 0 && later.length === 0 && unavailable.length === 0)
    return (
      <div className="panel empty">
        <span className="empty-icon">🛒</span>
        <p>Your cart is empty.</p>
        <Link className="btn" to="/">Browse products</Link>
      </div>
    );

  return (
    <div className="cart">
      <div className="cart-main">
        {lines.length > 0 ? (
          <section className="panel cart-items">
            <div className="cart-items-head">
              <h2>My cart ({count})</h2>
              {toFree > 0 ? (
                <span className="ship-hint">Add <b>{money(toFree)}</b> more for free delivery</span>
              ) : (
                <span className="ship-hint ok">✓ Free delivery unlocked</span>
              )}
            </div>
            <div className="ship-meter"><i style={{ width: `${Math.min(100, (subtotal / settings.freeShippingOver) * 100)}%` }} /></div>
            <ul className="lines">{lines.map((l) => <Line key={l.key} line={l} />)}</ul>
          </section>
        ) : (
          <div className="panel empty" style={{ padding: 32 }}>
            <p className="muted">No items in your cart. Move something from Saved for later or keep browsing.</p>
          </div>
        )}

        {unavailable.length > 0 && (
          <section className="panel">
            <h2 className="h-sm">No longer available ({unavailable.length})</h2>
            <ul className="lines">
              {unavailable.map((l) => (
                <li key={l.key} className="cline cline-off">
                  <span className="thumb">📦</span>
                  <div className="grow"><span className="muted">This item was removed from the store.</span></div>
                  <button className="link" onClick={() => remove(l.key)}>Remove</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {later.length > 0 && (
          <section className="panel">
            <h2 className="h-sm">Saved for later ({later.length})</h2>
            <ul className="lines">
              {later.map((l) => (
                <li key={l.key} className="cline">
                  <Link to={productLink(l)} className="thumb"><ProductImage product={lineImage(l)} /></Link>
                  <div className="grow">
                    <Link to={productLink(l)} className="cline-name">{l.product.name}</Link>
                    {l.variant && <span className="muted cline-opt">{l.variant.name}</span>}
                    <p className="prices"><strong>{money(l.price)}</strong></p>
                    <div className="cline-actions">
                      <button className="btn btn-sm btn-quiet" onClick={() => saveForLater(l.key, false)}>Move to cart</button>
                      <button className="link link-muted" onClick={() => remove(l.key)}>Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {lines.length > 0 && (
        <aside className="cart-side">
          <section className="panel">
            <div className="row" style={{ alignItems: "center", marginBottom: 12 }}>
              <h2 className="h-sm" style={{ margin: 0 }}>Deliver to</h2>
              {user && savedAddress && !editing && <button className="link" onClick={() => setEditing(true)}>Change</button>}
            </div>
            {!user ? (
              <div className="signin-cta">
                <p className="muted">Sign in to add your address and check out. Your cart is kept.</p>
                <Link className="btn btn-block" to="/profile?next=/cart">Sign in to check out</Link>
              </div>
            ) : editing || !savedAddress ? (
              <>
                <AddressForm value={address} onChange={setAddress} />
                <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Save this address to my account</label>
                {savedAddress && (
                  <button className="link" onClick={() => { setAddress(savedAddress); setEditing(false); setError(""); }}>Use saved address</button>
                )}
              </>
            ) : (
              <div className="addr-card">
                <b>{address.name}</b> · {address.phone}
                <p className="muted">{formatAddress(address)}</p>
              </div>
            )}
          </section>

          <section className="panel summary">
            <h2>Price details</h2>
            <div className="row"><span>Price ({count} item{count === 1 ? "" : "s"})</span><span>{money(mrp)}</span></div>
            {saved > 0 && <div className="row"><span>Discount</span><span className="disc">− {money(saved)}</span></div>}
            <div className="row"><span>Delivery</span>{shipping ? <span>{money(shipping)}</span> : <span className="disc">Free</span>}</div>
            <div className="row"><span>Payment</span><span>Cash on delivery</span></div>
            <div className="row total"><span>Total amount</span><span>{money(total)}</span></div>
            {saved > 0 && <p className="saving">You'll save {money(saved)} on this order</p>}
            {lines.length > MAX_ORDER_LINES && (
              <p className="notice info">One order can have up to {MAX_ORDER_LINES} different items. Use “Save for later” on {lines.length - MAX_ORDER_LINES} to continue.</p>
            )}
            {error && <p className="notice error" role="alert">{error}</p>}
            {user && (
              <button className="btn btn-block btn-lg" onClick={place} disabled={placing || lines.length > MAX_ORDER_LINES}>
                {placing ? "Placing order…" : `Place order · ${money(total)}`}
              </button>
            )}
            <p className="trust">🔒 Prices are checked again when you place the order · 7-day returns</p>
          </section>
        </aside>
      )}
    </div>
  );
}
