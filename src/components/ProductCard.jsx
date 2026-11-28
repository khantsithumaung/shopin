import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function ProductCard({ product, compact = false }) {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [added, setAdded] = useState(false);

  const off = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;

  const onAdd = async () => {
    if (!user) return navigate("/profile");
    await addToCart(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className={`pcard ${compact ? "pcard-rail" : ""}`}>
      <div className="pcard-img">
        {off > 0 && <span className="off">{off}%<br />OFF</span>}
        <span className="pcard-emoji">{product.emoji}</span>
      </div>
      <div className="pcard-body">
        <h3>{product.name}</h3>
        <p className="prices">
          <strong>${product.price}</strong>
          {product.oldPrice && <s>${product.oldPrice}</s>}
        </p>
        {off > 0 && <p className="save">Save - ${product.oldPrice - product.price}</p>}
        <button className="btn btn-sm" onClick={onAdd}>
          {added ? "Added" : user ? "Add to cart" : "Sign in to buy"}
        </button>
      </div>
    </article>
  );
}
