import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useProducts } from "../context/ProductsContext";
import { money } from "../lib/format";

export const Icon = ({ d, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((p, i) => <path key={i} d={p} />)}
  </svg>
);

const SUN = ["M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z", "M12 1v2", "M12 21v2", "M4.2 4.2l1.4 1.4", "M18.4 18.4l1.4 1.4", "M1 12h2", "M21 12h2", "M4.2 19.8l1.4-1.4", "M18.4 5.6l1.4-1.4"];
const MOON = ["M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"];
const SEARCH = ["M21 21l-4.3-4.3", "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z"];
const USER = ["M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"];
const CART = ["M6 6h15l-1.5 9h-12z", "M6 6L5 3H2", "M9 20h.01", "M18 20h.01"];
const GRID = ["M3 3h7v7H3z", "M14 3h7v7h-7z", "M3 14h7v7H3z", "M14 14h7v7h-7z"];

function SearchBox() {
  const { products } = useProducts();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const urlQ = params.get("q") || "";
  const [q, setQ] = useState(urlQ);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef(null);
  const dq = useDeferredValue(q);

  useEffect(() => {
    setQ(urlQ);
  }, [urlQ]);

  // "/" focuses search from anywhere (like most stores and GitHub)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement?.tagName)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const matches = useMemo(() => {
    const k = dq.trim().toLowerCase();
    if (k.length < 2) return [];
    return products.filter((p) => p.name.toLowerCase().includes(k) || p.category.toLowerCase().includes(k)).slice(0, 6);
  }, [dq, products]);

  const go = (path) => {
    setOpen(false);
    setActive(-1);
    input.current?.blur();
    navigate(path);
  };

  const submit = (e) => {
    e.preventDefault();
    if (active >= 0 && matches[active]) return go(`/product/${matches[active].id}`);
    go(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/");
  };

  const onKeyDown = (e) => {
    if (!matches.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % matches.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? matches.length - 1 : a - 1)); }
    if (e.key === "Escape") setOpen(false);
  };

  return (
    <form className="searchbar" onSubmit={submit} role="search" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Icon d={SEARCH} />
      <input
        ref={input}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search for products, brands and more"
        aria-label="Search products"
        aria-autocomplete="list"
        aria-expanded={open && matches.length > 0}
        aria-controls="search-suggest"
        enterKeyHint="search"
      />
      <kbd className="kbd" aria-hidden="true">/</kbd>
      {open && matches.length > 0 && (
        <ul className="suggest" id="search-suggest" role="listbox">
          {matches.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button type="button" className={i === active ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/product/${p.id}`)}>
                <span className="suggest-emoji">{p.emoji || "📦"}</span>
                <span className="suggest-name">{p.name}<small>{p.category}</small></span>
                <b>{money(p.price)}</b>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="suggest-all" onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/?q=${encodeURIComponent(q.trim())}`)}>
              See all results for “{q.trim()}” →
            </button>
          </li>
        </ul>
      )}
    </form>
  );
}

export default function Navbar() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || "dark");
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("shopin-theme", next); } catch {}
    setTheme(next);
  };

  const { count } = useCart();
  const { user, isAdmin } = useAuth();

  return (
    <header className="site-header">
      <div className="wrap nav-in">
        <Link to="/" className="logo" aria-label="Shopin home">
          <span className="logo-stack">
            <span>Shopin<i /></span>
            <small>Shop <span className="grad-text">smarter</span></small>
          </span>
        </Link>

        <SearchBox />

        <nav className="nav-actions">
          {isAdmin && (
            <NavLink to="/admin" className="nav-link">
              <Icon d={GRID} />
              <span className="label">Admin</span>
            </NavLink>
          )}
          <NavLink to="/profile" className="nav-link">
            <Icon d={USER} />
            <span className="label">{user ? user.displayName?.split(" ")[0] || "Account" : "Sign in"}</span>
          </NavLink>
          <NavLink to="/cart" className="nav-link" aria-label={`Cart, ${count} items`}>
            <Icon d={CART} />
            {count > 0 && <b className="badge">{count}</b>}
            <span className="label">Cart</span>
          </NavLink>
          <button
            className="theme-btn"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            <Icon d={theme === "dark" ? SUN : MOON} size={17} />
          </button>
        </nav>
      </div>
    </header>
  );
}
