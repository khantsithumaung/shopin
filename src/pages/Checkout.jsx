import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import Stepper from "../components/Stepper.jsx";
import {
  SHIPPING_METHODS,
  COUPONS,
  discountAmount,
  luhn,
  cardBrand,
  formatCard,
  formatExpiry,
  validExpiry,
} from "../data/checkout";

const BRANDS = ["Visa", "Mastercard", "Amex", "Discover"];

function Field({ id, label, error, className = "", children }) {
  return (
    <label className={`fld ${className}`} htmlFor={`f-${id}`}>
      <span>{label}</span>
      {children}
      {error && <em className="ferr" role="alert">{error}</em>}
    </label>
  );
}

export default function Checkout() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { items, total: subtotal, checkout } = useCart();

  const [f, setF] = useState({ firstName: "", lastName: "", email: "", phone: "", street: "", city: "", state: "", zip: "" });
  const [save, setSave] = useState(false);
  const [method, setMethod] = useState("free");
  const [pay, setPay] = useState("card");
  const [card, setCard] = useState({ number: "", name: "", exp: "", cvv: "" });
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponMsg, setCouponMsg] = useState({ ok: true, text: "" });
  const [errors, setErrors] = useState({});
  const [placing, setPlacing] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Prefill from the saved profile
  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "users", user.uid)).then((s) => {
      const d = s.data() || {};
      const [first = "", ...rest] = (d.name || user.displayName || "").split(" ");
      setF((prev) => ({
        ...prev,
        firstName: first,
        lastName: rest.join(" "),
        email: user.email || "",
        phone: d.phone || "",
        ...(d.shippingInfo || {}),
      }));
    });
  }, [user]);

  if (loading) return null;

  if (!user)
    return (
      <div className="empty">
        <p>Sign in to check out.</p>
        <Link className="btn" to="/profile">Sign in</Link>
      </div>
    );

  if (items.length === 0 && !placing)
    return (
      <div className="empty">
        <p>Your cart is empty.</p>
        <Link className="btn" to="/">Browse items</Link>
      </div>
    );

  const ship = SHIPPING_METHODS.find((m) => m.id === method);
  const discount = coupon ? discountAmount(coupon, subtotal) : 0;
  const grand = Math.max(0, subtotal + ship.cost - discount);
  const brand = cardBrand(card.number);

  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: undefined });
  };
  const setC = (k, fmt = (v) => v) => (e) => {
    setCard({ ...card, [k]: fmt(e.target.value) });
    const ek = "card" + k[0].toUpperCase() + k.slice(1);
    if (errors[ek]) setErrors({ ...errors, [ek]: undefined });
  };
  const inp = (k) => ({ id: `f-${k}`, value: f[k], onChange: set(k), "aria-invalid": Boolean(errors[k]) });

  const applyCode = () => {
    const c = code.trim().toUpperCase();
    if (COUPONS[c]) {
      setCoupon(c);
      setCouponMsg({ ok: true, text: `${c} applied.` });
    } else {
      setCoupon("");
      setCouponMsg({ ok: false, text: "That code isn't valid." });
    }
  };

  const validate = () => {
    const e = {};
    if (!f.firstName.trim()) e.firstName = "Enter your first name.";
    if (!f.lastName.trim()) e.lastName = "Enter your last name.";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email address.";
    if (f.phone.replace(/\D/g, "").length < 7) e.phone = "Enter a valid phone number.";
    if (!f.street.trim()) e.street = "Enter your street address.";
    if (!f.city.trim()) e.city = "Enter your city.";
    if (!f.state.trim()) e.state = "Enter your state or province.";
    if (f.zip.trim().length < 3) e.zip = "Enter your ZIP / postal code.";
    if (pay === "card") {
      const d = card.number.replace(/\D/g, "");
      if (d.length < 13 || !luhn(d)) e.cardNumber = "Enter a valid card number.";
      if (!card.name.trim()) e.cardName = "Enter the name on the card.";
      if (!validExpiry(card.exp)) e.cardExp = "Use a future date as MM/YY.";
      if (!/^\d{3,4}$/.test(card.cvv)) e.cardCvv = "3 or 4 digits.";
    }
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const errs = validate();
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) return document.getElementById(`f-${first}`)?.focus();

    setPlacing(true);
    setSubmitError("");
    try {
      const shipping = {
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        email: f.email.trim(),
        phone: f.phone.trim(),
        street: f.street.trim(),
        city: f.city.trim(),
        state: f.state.trim(),
        zip: f.zip.trim(),
      };
      if (save) {
        const { email, ...info } = shipping;
        await setDoc(
          doc(db, "users", user.uid),
          {
            name: `${shipping.firstName} ${shipping.lastName}`,
            phone: shipping.phone,
            address: `${shipping.street}, ${shipping.city}, ${shipping.state} ${shipping.zip}`,
            shippingInfo: info,
          },
          { merge: true }
        );
      }
      // Only non-sensitive card info is stored: never the full number, expiry or CVV.
      const payment =
        pay === "card"
          ? { method: "card", brand: brand || "Card", last4: card.number.replace(/\D/g, "").slice(-4) }
          : { method: pay };

      const orderId = await checkout({
        shipping,
        shippingMethod: ship.id,
        shippingCost: ship.cost,
        discount,
        coupon,
        payment,
        etaDays: ship.maxDays,
      });
      setCard({ number: "", name: "", exp: "", cvv: "" });
      navigate(`/orders/${orderId}`);
    } catch {
      setSubmitError("Couldn't place the order. Check your connection and try again.");
      setPlacing(false);
    }
  };

  const payLabel = pay === "cod" ? `Place order · $${grand.toFixed(2)}` : `Pay $${grand.toFixed(2)}`;

  return (
    <>
      <Stepper current={2} />
      <form className="checkout" onSubmit={submit} noValidate>
        <div className="co-main">
          <section className="co-sec">
            <h2>Shipping address</h2>
            <div className="fgrid">
              <Field id="firstName" label="First name" error={errors.firstName}>
                <input {...inp("firstName")} autoComplete="given-name" placeholder="Enter first name" />
              </Field>
              <Field id="lastName" label="Last name" error={errors.lastName}>
                <input {...inp("lastName")} autoComplete="family-name" placeholder="Enter last name" />
              </Field>
              <Field id="email" label="Email" error={errors.email}>
                <input {...inp("email")} type="email" autoComplete="email" placeholder="Enter your email" />
              </Field>
              <Field id="phone" label="Phone" error={errors.phone}>
                <input {...inp("phone")} type="tel" autoComplete="tel" placeholder="Enter phone number" />
              </Field>
              <Field id="street" label="Street address" error={errors.street} className="span2">
                <input {...inp("street")} autoComplete="street-address" placeholder="House number, street, apartment" />
              </Field>
              <Field id="city" label="City" error={errors.city}>
                <input {...inp("city")} autoComplete="address-level2" placeholder="City" />
              </Field>
              <Field id="state" label="State / Province" error={errors.state}>
                <input {...inp("state")} autoComplete="address-level1" placeholder="State or province" />
              </Field>
              <Field id="zip" label="ZIP / Postal code" error={errors.zip}>
                <input {...inp("zip")} autoComplete="postal-code" placeholder="ZIP code" />
              </Field>
            </div>
            <label className="check">
              <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
              Save this information for next time
            </label>
          </section>

          <section className="co-sec">
            <h2>Shipping method</h2>
            <div className="opts" role="radiogroup" aria-label="Shipping method">
              {SHIPPING_METHODS.map((m) => (
                <label key={m.id} className={`opt ${method === m.id ? "opt-on" : ""}`}>
                  <input type="radio" name="ship" checked={method === m.id} onChange={() => setMethod(m.id)} />
                  <span>
                    {m.label}
                    <small>{m.days}</small>
                  </span>
                  <span className="opt-price">{m.cost ? `$${m.cost}` : "$0"}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="co-sec">
            <h2>Select payment option</h2>

            <div className={`pay ${pay === "paypal" ? "pay-on" : ""}`}>
              <label className="pay-head">
                <input type="radio" name="pay" checked={pay === "paypal"} onChange={() => setPay("paypal")} />
                PayPal
              </label>
              {pay === "paypal" && (
                <div className="pay-body">
                  <p className="muted pay-note">Demo: no PayPal redirect happens. Your order is placed without a real payment.</p>
                </div>
              )}
            </div>

            <div className={`pay ${pay === "card" ? "pay-on" : ""}`}>
              <label className="pay-head">
                <input type="radio" name="pay" checked={pay === "card"} onChange={() => setPay("card")} />
                Credit / debit card
                <span className="brands" aria-hidden="true">
                  {BRANDS.map((b) => (
                    <span key={b} className={`brand ${brand === b ? "brand-on" : ""}`}>{b}</span>
                  ))}
                </span>
              </label>
              {pay === "card" && (
                <div className="pay-body">
                  <Field id="cardNumber" label="Card number" error={errors.cardNumber}>
                    <input
                      id="f-cardNumber"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="1234 1234 1234 1234"
                      value={card.number}
                      onChange={setC("number", formatCard)}
                      aria-invalid={Boolean(errors.cardNumber)}
                    />
                  </Field>
                  <div className="fgrid fgrid3">
                    <Field id="cardName" label="Name on card" error={errors.cardName}>
                      <input
                        id="f-cardName"
                        autoComplete="cc-name"
                        placeholder="Card name"
                        value={card.name}
                        onChange={setC("name")}
                        aria-invalid={Boolean(errors.cardName)}
                      />
                    </Field>
                    <Field id="cardExp" label="Expiry date" error={errors.cardExp}>
                      <input
                        id="f-cardExp"
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        placeholder="MM/YY"
                        value={card.exp}
                        onChange={setC("exp", formatExpiry)}
                        aria-invalid={Boolean(errors.cardExp)}
                      />
                    </Field>
                    <Field id="cardCvv" label="CVV" error={errors.cardCvv}>
                      <input
                        id="f-cardCvv"
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        placeholder="CVV"
                        maxLength={4}
                        value={card.cvv}
                        onChange={setC("cvv", (v) => v.replace(/\D/g, ""))}
                        aria-invalid={Boolean(errors.cardCvv)}
                      />
                    </Field>
                  </div>
                  <p className="muted pay-note">
                    Demo checkout: card details are checked for format only, never charged or saved. Try 4242 4242 4242 4242.
                  </p>
                </div>
              )}
            </div>

            <div className={`pay ${pay === "cod" ? "pay-on" : ""}`}>
              <label className="pay-head">
                <input type="radio" name="pay" checked={pay === "cod"} onChange={() => setPay("cod")} />
                Cash on delivery
              </label>
            </div>
          </section>
        </div>

        <aside className="co-summary">
          <h2>Order summary</h2>
          <ul className="co-items">
            {items.map((i) => (
              <li key={i.id} className="co-item">
                <span className="co-thumb">{i.emoji}</span>
                <span className="grow">{i.name}</span>
                <span className="muted">×{i.qty}</span>
                <strong>${(i.price * i.qty).toFixed(2)}</strong>
              </li>
            ))}
          </ul>

          <div className="coupon">
            <input
              placeholder="Coupon code (try Welcome10)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyCode())}
              aria-label="Coupon code"
            />
            <button type="button" className="link" onClick={applyCode}>Apply</button>
          </div>
          {couponMsg.text && (
            <p className={`coupon-msg ${couponMsg.ok ? "ok" : "bad"}`}>{couponMsg.text}</p>
          )}

          <div className="row"><span className="muted">Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
          <div className="row"><span className="muted">Shipping</span><span>${ship.cost.toFixed(2)}</span></div>
          <div className="row"><span className="muted">Discount</span><span>{discount ? `- $${discount.toFixed(2)}` : "$0.00"}</span></div>
          <div className="row total"><span>Total</span><span>${grand.toFixed(2)}</span></div>

          {submitError && <p className="notice error">{submitError}</p>}
          <button className="btn btn-block" disabled={placing}>{placing ? "Placing order…" : payLabel}</button>
          <p className="muted center secure">🔒 Demo checkout · nothing is charged</p>
        </aside>
      </form>
    </>
  );
}
