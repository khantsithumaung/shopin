import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, setDoc, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import AddressForm, { EMPTY_ADDRESS, toAddress } from "../components/AddressForm.jsx";
import { money, ORDER_STEPS, STATUS_LABEL } from "../lib/format";

const friendly = (code = "") =>
  ({
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/popup-closed-by-user": "Google sign-in was closed before finishing.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
  }[code] || "Something went wrong. Please try again.");

function AuthForm() {
  const { signup, login, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") await signup(form.name.trim(), form.email, form.password);
      else await login(form.email, form.password);
    } catch (err) {
      setError(friendly(err.code));
      setBusy(false);
    }
  };

  const google = async () => {
    setError("");
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(friendly(err.code));
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-side">
        <div>
          <h1>{mode === "signup" ? "Looks like you're new here" : "Welcome back"}</h1>
          <p>Sign in to check out, track orders and save your address. Your cart is kept.</p>
        </div>
        <span className="big" aria-hidden="true">🛍️</span>
      </div>
      <div className="auth">
        <button className="btn btn-ghost btn-block" onClick={google}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Continue with Google
        </button>
        <p className="or">or use email</p>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Sign in</button>
          <button role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => setMode("signup")}>Create account</button>
        </div>
        <form onSubmit={submit}>
          {mode === "signup" && (
            <label>Name<input required value={form.name} onChange={set("name")} autoComplete="name" /></label>
          )}
          <label>Email<input required type="email" value={form.email} onChange={set("email")} autoComplete="email" inputMode="email" /></label>
          <label>
            Password
            <span className="pw">
              <input
                required
                type={show ? "text" : "password"}
                minLength={6}
                value={form.password}
                onChange={set("password")}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
              <button type="button" className="link" onClick={() => setShow((s) => !s)}>{show ? "Hide" : "Show"}</button>
            </span>
          </label>
          {error && <p className="notice error" role="alert">{error}</p>}
          <button className="btn btn-block" disabled={busy}>
            {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

function OrderStatus({ status }) {
  if (status === "cancelled") return <p className="status-cancel">Cancelled</p>;
  const at = ORDER_STEPS.indexOf(status);
  return (
    <ol className="steps" aria-label={`Status: ${STATUS_LABEL[status]}`}>
      {ORDER_STEPS.map((s, i) => (
        <li key={s} className={i <= at ? "done" : ""} aria-current={i === at ? "step" : undefined}>
          <i />
          <span>{STATUS_LABEL[s]}</span>
        </li>
      ))}
    </ol>
  );
}

function Account() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({ name: "", phone: "", address: EMPTY_ADDRESS });
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    getDoc(doc(db, "users", user.uid)).then((s) => {
      const d = s.data() || {};
      const name = d.name || user.displayName || "";
      setProfile({ name, phone: d.phone || "", address: toAddress(d.address, name, d.phone || "") });
    });
    const q = query(collection(db, "orders"), where("uid", "==", user.uid), orderBy("createdAt", "desc"), limit(50));
    return onSnapshot(q, (snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setOrders([]));
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    await setDoc(doc(db, "users", user.uid), profile, { merge: true });
    toast("Saved");
  };

  return (
    <div className="account">
      <section className="panel" id="orders">
        <h2>Orders</h2>
        {orders === null ? (
          <div className="skeleton" style={{ height: 120, borderRadius: 10 }} />
        ) : orders.length === 0 ? (
          <div className="empty" style={{ padding: 24 }}>
            <p className="muted">No orders yet.</p>
            <Link className="btn btn-sm" to="/">Start shopping</Link>
          </div>
        ) : (
          <ul className="orders">
            {orders.map((o) => (
              <li key={o.id}>
                <div className="row">
                  <span>
                    <b>#{o.id.slice(-8).toUpperCase()}</b>
                    <span className="muted"> · {o.createdAt?.toDate().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) || "Just now"}</span>
                  </span>
                  <strong>{money(o.total)}</strong>
                </div>
                <div className="order-items">
                  {o.items.map((i) => (
                    <Link key={i.id} to={`/product/${i.id}`} className="order-item">
                      <span className="order-emoji">{i.emoji || "📦"}</span>
                      <span>{i.qty}× {i.name}{i.variantName ? ` · ${i.variantName}` : ""}</span>
                    </Link>
                  ))}
                </div>
                <OrderStatus status={o.status} />
                {o.tracking && <p className="muted">Tracking: <b className="mono">{o.tracking}</b></p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Your details</h2>
        <p className="muted" style={{ marginBottom: 14 }}>{user.email}</p>
        <form onSubmit={save}>
          <AddressForm
            value={profile.address}
            onChange={(address) => setProfile({ ...profile, address, name: address.name, phone: address.phone })}
          />
          <div className="actions">
            <button className="btn">Save changes</button>
            <button type="button" className="btn btn-ghost" onClick={logout}>Sign out</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function Profile() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  if (loading) return null;
  // after signing in from checkout, go straight back to the cart
  const next = params.get("next");
  if (user && next?.startsWith("/")) return <Navigate to={next} replace />;
  return (
    <>
      {user && <h1 className="title">Hi, {user.displayName?.split(" ")[0] || "there"}</h1>}
      {user ? <Account /> : <AuthForm />}
    </>
  );
}
