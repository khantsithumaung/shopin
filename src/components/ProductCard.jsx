import { memo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { money, discount, compact, thumb, fromPrice } from "../lib/format";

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

// `id` is the cart line key: the product id, or "productId__variantId" for an option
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

// Products with options (size, colour…) open the product page to choose; others add straight to the cart.
function useQuickAdd(product) {
  const { add, qtyOf } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const hasOptions = product.variants?.length > 0;
  const qty = hasOptions ? 0 : qtyOf(product.id);
  const onAdd = (e) => {
    e.preventDefault();
    if (hasOptions) return navigate(`/product/${product.id}`);
    add(product.id);
    toast(`Added ${product.name}`, { action: { to: "/cart", label: "View cart" } });
  };
  return { qty, onAdd, hasOptions };
}

function Price({ product, off }) {
  const hasOptions = product.variants?.length > 1;
  return (
    <p className="prices">
      {hasOptions && <span className="from">from</span>}
      <strong>{money(fromPrice(product))}</strong>
      {off > 0 && !hasOptions && <s>{money(product.oldPrice)}</s>}
      {off > 0 && !hasOptions && <span className="pct">{off}% off</span>}
    </p>
  );
}

// Full card for grids. Whole card links to the product page; the cart control sits outside the link.
function ProductCardBase({ product }) {
  const { qty, onAdd, hasOptions } = useQuickAdd(product);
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
          <Price product={product} off={off} />
          {hasOptions && <span className="opts">{product.variants.length} options</span>}
        </div>
      </Link>
      <div className="pcard-foot">
        {qty > 0 ? (
          <QtyStepper id={product.id} qty={qty} small />
        ) : (
          <button className="btn btn-sm btn-quiet btn-block" onClick={onAdd}>{hasOptions ? "Choose options" : "Add to cart"}</button>
        )}
      </div>
    </article>
  );
}
export default memo(ProductCardBase);

// Compact tile for rails.
function DealCardBase({ product }) {
  const { qty, onAdd, hasOptions } = useQuickAdd(product);
  const off = discount(product);
  return (
    <article className="deal">
      <Link to={`/product/${product.id}`} className="deal-link">
        <span className="deal-img"><ProductImage product={product} /></span>
        <h3 title={product.name}>{product.name}</h3>
        <span className="deal-off">
          {off > 0 && <><span className="grad-text">{off}% off</span> · </>}
          {product.variants?.length > 1 && "from "}
          {money(fromPrice(product))}
        </span>
      </Link>
      <button
        className={`add-mini ${qty ? "done" : ""}`}
        onClick={onAdd}
        aria-label={hasOptions ? `Choose options for ${product.name}` : qty ? `${qty} in cart — add one more ${product.name}` : `Add ${product.name} to cart`}
        title={hasOptions ? "Choose options" : qty ? `${qty} in cart` : "Add to cart"}
      >
        {hasOptions ? "›" : qty ? qty : "+"}
      </button>
    </article>
  );
}
export const DealCard = memo(DealCardBase);
