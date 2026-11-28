import { useEffect, useState } from "react";
import { collection, doc, getDoc, onSnapshot, orderBy, query, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";

const friendly = (code = "") =>
  ({
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/popup-closed-by-user": "Google sign-in was closed before finishing.",
  }[code] || "Something went wrong. Please try again.");

function AuthForm() {
  const { signup, login, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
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
    }
    setBusy(false);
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
    <div className="auth">
      <div className="tabs" role="tablist">
        <button className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Sign in</button>
        <button className={mode === "signup" ? "on" : ""} onClick={() => setMode("signup")}>Create account</button>
      </div>
      <form onSubmit={submit}>
        {mode === "signup" && (
          <label>Name<input required value={form.name} onChange={set("name")} autoComplete="name" /></label>
        )}
        <label>Email<input required type="email" value={form.email} onChange={set("email")} autoComplete="email" /></label>
        <label>
          Password
          <input
            required
            type="password"
            minLength={6}
            value={form.password}
            onChange={set("password")}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
          />
        </label>
        {error && <p className="notice error">{error}</p>}
        <button className="btn btn-block" disabled={busy}>
          {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="muted center">or</p>
      <button className="btn btn-ghost btn-block" onClick={google}>Continue with Google</button>
    </div>
  );
}

function Account() {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState({ name: "", phone: "", address: "" });
  const [saved, setSaved] = useState(false);
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    getDoc(doc(db, "users", user.uid)).then((s) => {
      const d = s.data() || {};
      setProfile({ name: d.name || user.displayName || "", phone: d.phone || "", address: d.address || "" });
    });
    const q = query(collection(db, "users", user.uid, "orders"), orderBy("createdAt", "desc"));
    return onSnapshot(q, (snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    await setDoc(doc(db, "users", user.uid), profile, { merge: true });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const set = (k) => (e) => setProfile({ ...profile, [k]: e.target.value });

  return (
    <div className="account">
      <section>
        <h2>Your details</h2>
        <p className="muted">{user.email}</p>
        <form onSubmit={save}>
          <label>Name<input value={profile.name} onChange={set("name")} /></label>
          <label>Phone<input value={profile.phone} onChange={set("phone")} inputMode="tel" /></label>
          <label>Shipping address<textarea rows="3" value={profile.address} onChange={set("address")} /></label>
          <div className="actions">
            <button className="btn">{saved ? "Saved" : "Save changes"}</button>
            <button type="button" className="btn btn-ghost" onClick={logout}>Sign out</button>
          </div>
        </form>
      </section>

      <section>
        <h2>Orders</h2>
        {orders.length === 0 ? (
          <p className="muted">No orders yet. Items you buy will show up here.</p>
        ) : (
          <ul className="orders">
            {orders.map((o) => (
              <li key={o.id}>
                <div className="row">
                  <strong>${o.total.toFixed(2)}</strong>
                  <span className="muted">{o.createdAt?.toDate().toLocaleDateString() || "Just now"}</span>
                </div>
                <p className="muted">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function Profile() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return (
    <>
      <h1 className="title">{user ? `Hi, ${user.displayName?.split(" ")[0] || "there"}` : "Welcome to Shopin"}</h1>
      {user ? <Account /> : <AuthForm />}
    </>
  );
}
