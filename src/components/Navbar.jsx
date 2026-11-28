import { NavLink, Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { count } = useCart();
  const { user } = useAuth();

  return (
    <header className="nav">
      <Link to="/" className="logo">
        shop<span>in</span>
      </Link>
      <nav>
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/cart">
          Cart {count > 0 && <b className="badge">{count}</b>}
        </NavLink>
        <NavLink to="/profile">{user ? user.displayName?.split(" ")[0] || "Profile" : "Sign in"}</NavLink>
      </nav>
    </header>
  );
}
