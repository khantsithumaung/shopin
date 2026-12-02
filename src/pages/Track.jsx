import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { arrayUnion, doc, onSnapshot, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { STEPS, stepIndex } from "../data/orderSteps";

const when = (ts) =>
  ts
    ? ts.toDate().toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

const shipText = (s) =>
  typeof s === "string"
    ? s
    : `${s.firstName} ${s.lastName}\n${s.street}\n${s.city}, ${s.state} ${s.zip}\n${s.phone}`;

const payText = (p) =>
  !p ? "" : p.method === "card" ? `${p.brand} card ending ${p.last4}` : p.method === "paypal" ? "PayPal" : "Cash on delivery";

export default function Track() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  const [order, setOrder] = useState(undefined); // undefined = loading, null = not found

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(db, "users", user.uid, "orders", id),
      (s) => setOrder(s.exists() ? { id: s.id, ...s.data() } : null),
      () => setOrder(null)
    );
  }, [user, id]);

  if (loading) return null;

  if (!user)
    return (
      <div className="empty">
        <p>Sign in to track your order.</p>
        <Link className="btn" to="/profile">Sign in</Link>
      </div>
    );

  if (order === undefined) return <p className="muted center">Loading order…</p>;

  if (order === null)
    return (
      <div className="empty">
        <p>We couldn't find that order.</p>
        <Link className="btn" to="/profile">Back to profile</Link>
      </div>
    );

  const status = order.status || "placed";
  const current = stepIndex(status);
  const delivered = status === "delivered";
  const eventTime = (key) =>
    order.events?.find((e) => e.status === key)?.at || (key === "placed" ? order.createdAt : null);

  // Demo only: a real store would update this from a warehouse/courier system or an admin tool.
  const advance = () => {
    const next = STEPS[current + 1];
    if (!next) return;
    updateDoc(doc(db, "users", user.uid, "orders", order.id), {
      status: next.key,
      events: arrayUnion({ status: next.key, at: Timestamp.now() }),
    });
  };

  return (
    <>
      <p className="crumbs muted">
        <Link to="/profile">Profile</Link> / Order #{order.id.slice(0, 8).toUpperCase()}
      </p>
      <h1 className="title">{delivered ? "Delivered" : STEPS[current].label}</h1>
      <p className="muted eta">
        {delivered
          ? `Arrived ${when(eventTime("delivered"))}`
          : order.eta
          ? `Estimated delivery ${order.eta.toDate().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}`
          : ""}
      </p>

      <div className="track">
        <section className="track-card">
          <ol className="steps">
            {STEPS.map((s, i) => {
              const state = i < current || delivered ? "done" : i === current ? "current" : "todo";
              return (
                <li key={s.key} className={`step step-${state}`}>
                  <span className="dot" aria-hidden="true">{state === "done" ? "✓" : ""}</span>
                  <div>
                    <h3>{s.label}</h3>
                    <p className="muted">{state === "todo" ? "Pending" : s.note}</p>
                    {state !== "todo" && <p className="muted step-time">{when(eventTime(s.key))}</p>}
                  </div>
                </li>
              );
            })}
          </ol>

          {!delivered && (
            <div className="demo-box">
              <button className="btn btn-ghost btn-sm" onClick={advance}>Move to next step (demo)</button>
              <p className="muted">Demo control. In a real store, your warehouse or courier system updates the status.</p>
            </div>
          )}
        </section>

        <aside className="summary">
          <h2>Order summary</h2>
          <ul className="sum-items">
            {order.items.map((i) => (
              <li key={i.id} className="row">
                <Link to={`/product/${i.id}`}>{i.emoji} {i.qty}× {i.name}</Link>
                <span>${(i.price * i.qty).toFixed(2)}</span>
              </li>
            ))}
          </ul>
          {order.subtotal !== undefined && (
            <>
              <div className="row"><span className="muted">Subtotal</span><span>${order.subtotal.toFixed(2)}</span></div>
              <div className="row"><span className="muted">Shipping{order.shippingMethod === "express" ? " (express)" : ""}</span><span>${(order.shippingCost || 0).toFixed(2)}</span></div>
              {order.discount > 0 && (
                <div className="row"><span className="muted">Discount{order.coupon ? ` (${order.coupon})` : ""}</span><span>- ${order.discount.toFixed(2)}</span></div>
              )}
            </>
          )}
          <div className="row total"><span>Total</span><span>${order.total.toFixed(2)}</span></div>
          <h4>Shipping to</h4>
          <p className="muted pre">{shipText(order.shipping)}</p>
          {order.payment && (
            <>
              <h4>Payment</h4>
              <p className="muted">{payText(order.payment)}</p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
