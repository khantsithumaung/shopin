import { memo, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { money, discount, compact, thumb } from "../lib/format";

// Lazy image with emoji fallback; falls back to the full-size URL if the thumbnail fails.
export function ProductImage({ product, size = "thumb", className = "" }) {
  const [src, setSrc] = useState(product.image ? (size === "thumb" ? thumb(product.image) : product.image) : "");
  const [failed, setFailed] = useState(false);
  if (!src || failed)
    return <span className={`pimg-emoji ${className}`} aria-hidden="true">{product.emoji || "📦"}</span>;
  return (
    <img
      className={`pimg ${className}`}
      src={src}
      alt=""
      loading={size === "thumb" ? "lazy" : "eager"}
      decoding="async"
      width={size === "thumb" ? 240 : 560}
      height={size === "thumb" ? 240 : 560}
      onError={() => (src !== product.image && product.image ? setSrc(product.image) : setFailed(true))}
    />
  );
}

export function Rating({ value, count }) {
  if (!value) return null;
  return (
    <span className="rating">
      <b>{value.toFixed(1)} ★</b>
      {count > 0 && <span>{compact(count)} sold</span>}
    </span>
  );
}

export function QtyStepper({ id, qty, small }) {
  const { setQty, MAX_QTY } = useCart();
  return (
    <div className={`qty ${small ? "qty-sm" : ""}`} role="group" aria-label="Quantity">
      <button type="button" aria-label="Decrease quantity" onClick={() => setQty(id, qty - 1)}>{qty === 1 ? "🗑" : "−"}</button>
      <span aria-live="polite">{qty}</span>
      <button type="button" aria-label="Increase quantity" onClick={() => setQty(id, qty + 1)} disabled={qty >= MAX_QTY}>+</button>
    </div>
  );
}

function useQuickAdd(product) {
  const { add, qtyOf } = useCart();
  const toast = useToast();
  const qty = qtyOf(product.id);
  const onAdd = (e) => {
    e.preventDefault();
    add(product.id);
    toast(`Added ${product.name}`, { action: { to: "/cart", label: "View cart" } });
  };
  return { qty, onAdd };
}

// Full card for grids. Whole card links to the product page; the cart control sits outside the link.
function ProductCardBase({ product }) {
  const { qty, onAdd } = useQuickAdd(product);
  const off = discount(product);
  return (
    <article className="pcard">
      <Link to={`/product/${product.id}`} className="pcard-link">
        <div className="pcard-img">
          {product.trending && <span className="tag">Trending</span>}
          <ProductImage product={product} />
        </div>
        <div className="pcard-body">
          <span className="pcard-cat">{product.category}</span>
          <h3 title={product.name}>{product.name}</h3>
          <Rating value={product.rating} count={product.sold} />
          <p className="prices">
            <strong>{money(product.price)}</strong>
            {off > 0 && <s>{money(product.oldPrice)}</s>}
            {off > 0 && <span className="pct">{off}% off</span>}
          </p>
        </div>
      </Link>
      <div className="pcard-foot">
        {qty > 0 ? (
          <QtyStepper id={product.id} qty={qty} small />
        ) : (
          <button className="btn btn-sm btn-quiet btn-block" onClick={onAdd}>Add to cart</button>
        )}
      </div>
    </article>
  );
}
export default memo(ProductCardBase);

// Compact tile for rails.
function DealCardBase({ product }) {
  const { qty, onAdd } = useQuickAdd(product);
  const off = discount(product);
  return (
    <article className="deal">
      <Link to={`/product/${product.id}`} className="deal-link">
        <span className="deal-img"><ProductImage product={product} /></span>
        <h3 title={product.name}>{product.name}</h3>
        <span className="deal-off">
          {off > 0 && <><span className="grad-text">{off}% off</span> · </>}
          {money(product.price)}
        </span>
      </Link>
      <button
        className={`add-mini ${qty ? "done" : ""}`}
        onClick={onAdd}
        aria-label={qty ? `${qty} in cart — add one more ${product.name}` : `Add ${product.name} to cart`}
        title={qty ? `${qty} in cart` : "Add to cart"}
      >
        {qty ? qty : "+"}
      </button>
    </article>
  );
}
export const DealCard = memo(DealCardBase);
