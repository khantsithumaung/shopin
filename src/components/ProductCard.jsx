import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function ProductCard({ product, compact = false }) {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [added, setAdded] = useState(false);

  const onAdd = async () => {
    if (!user) return navigate("/profile");
    await addToCart(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className={`card ${compact ? "card-compact" : ""}`}>
      <div className="card-img" style={{ background: product.tint }}>
        <span>{product.emoji}</span>
      </div>
      <div className="card-body">
        <h3>{product.name}</h3>
        <p className="muted">{product.category}</p>
        <div className="card-foot">
          <strong>${product.price}</strong>
          <button className="btn btn-sm" onClick={onAdd}>
            {added ? "Added" : user ? "Add to cart" : "Sign in to buy"}
          </button>
        </div>
      </div>
    </article>
  );
}
