import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

const Icon = ({ d }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((p, i) => <path key={i} d={p} />)}
  </svg>
);

const SUN = ["M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z", "M12 1v2", "M12 21v2", "M4.2 4.2l1.4 1.4", "M18.4 18.4l1.4 1.4", "M1 12h2", "M21 12h2", "M4.2 19.8l1.4-1.4", "M18.4 5.6l1.4-1.4"];
const MOON = ["M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"];

export default function Navbar() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || "light");

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("shopin-theme", next); } catch {}
    setTheme(next);
  };

  const { count } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const search = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/");
  };

  return (
    <header className="site-header">
      <div className="topbar">
        <div className="wrap topbar-in">
          <span>Welcome to worldwide Shopin!</span>
          <span className="topbar-links">
            <Link to="/profile">Track your order</Link>
            <Link to="/">All offers</Link>
          </span>
        </div>
      </div>

      <div className="wrap nav-in">
        <Link to="/" className="logo">Shopin</Link>

        <form className="searchbar" onSubmit={search} role="search">
          <Icon d={["M21 21l-4.3-4.3", "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z"]} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search for products, categories and more…"
            aria-label="Search products"
          />
        </form>

        <nav className="nav-actions">
          <Link to="/profile">
            <Icon d={["M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"]} />
            {user ? user.displayName?.split(" ")[0] || "Profile" : "Sign up / Sign in"}
          </Link>
          <Link to="/cart">
            <Icon d={["M6 6h15l-1.5 9h-12z", "M6 6L5 3H2", "M9 20h.01", "M18 20h.01"]} />
            Cart
            {count > 0 && <b className="badge">{count}</b>}
          </Link>
          <button
            className="theme-btn"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            <Icon d={theme === "dark" ? SUN : MOON} />
          </button>
        </nav>
      </div>
    </header>
  );
}
