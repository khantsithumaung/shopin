import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Cart() {
  const { user, loading } = useAuth();
  const { items, total, setQty, removeItem, checkout } = useCart();
  const [placing, setPlacing] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "users", user.uid)).then((s) => setAddress(s.data()?.address || ""));
  }, [user]);

  if (loading) return null;

  if (!user)
    return (
      <div className="empty">
        <p>Sign in to see your cart.</p>
        <Link className="btn" to="/profile">Sign in</Link>
      </div>
    );

  if (done)
    return (
      <div className="empty">
        <p><strong>Order placed.</strong> You can find it under Profile.</p>
        <Link className="btn" to="/">Keep shopping</Link>
      </div>
    );

  if (items.length === 0)
    return (
      <div className="empty">
        <p>Your cart is empty.</p>
        <Link className="btn" to="/">Browse items</Link>
      </div>
    );

  const place = async () => {
    if (!address.trim()) return setError("Add a shipping address to place your order.");
    setPlacing(true);
    setError("");
    try {
      await checkout(address.trim());
      setDone(true);
    } catch (e) {
      setError("Couldn't place the order. Check your connection and try again.");
    }
    setPlacing(false);
  };

  return (
    <>
      <h1 className="title">Cart</h1>
      <div className="cart">
        <ul className="lines">
          {items.map((i) => (
            <li key={i.id}>
              <div className="thumb" style={{ background: i.tint }}>{i.emoji}</div>
              <div className="grow">
                <h3>{i.name}</h3>
                <p className="muted">${i.price} each</p>
              </div>
              <div className="qty">
                <button aria-label="Decrease" onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                <span>{i.qty}</span>
                <button aria-label="Increase" onClick={() => setQty(i.id, i.qty + 1)}>+</button>
              </div>
              <strong className="line-total">${(i.price * i.qty).toFixed(2)}</strong>
              <button className="link" onClick={() => removeItem(i.id)}>Remove</button>
            </li>
          ))}
        </ul>

        <aside className="summary">
          <h2>Summary</h2>
          <div className="row"><span>Subtotal</span><span>${total.toFixed(2)}</span></div>
          <div className="row"><span>Shipping</span><span>Free</span></div>
          <div className="row total"><span>Total</span><span>${total.toFixed(2)}</span></div>
          <label>
            Shipping address
            <textarea rows="3" value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          {error && <p className="notice error">{error}</p>}
          <button className="btn btn-block" onClick={place} disabled={placing}>
            {placing ? "Placing order…" : "Place order"}
          </button>
        </aside>
      </div>
    </>
  );
}
