import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useProducts } from "../context/ProductsContext";
import { useCart, lineKey } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { DealCard, ProductImage, QtyStepper, Rating } from "../components/ProductCard.jsx";
import { money, discount, etaFor } from "../lib/format";
import { pushRecent } from "../lib/storage";

function Gallery({ product, image }) {
  const images = useMemo(() => [...new Set([image, ...(product.images || []), product.image].filter(Boolean))], [product, image]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    setActive(0);
  }, [image, product.id]);
  const shown = images[active];
  return (
    <>
      <div className="pdp-img">
        {shown ? <img className="pimg" src={shown} alt={product.name} width="560" height="560" /> : <ProductImage product={product} size="full" />}
      </div>
      {images.length > 1 && (
        <div className="thumbs" role="list" aria-label="Product images">
          {images.map((src, i) => (
            <button key={src} role="listitem" className={i === active ? "on" : ""} onClick={() => setActive(i)} aria-label={`Image ${i + 1}`}>
              <img src={src} alt="" loading="lazy" width="64" height="64" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export default function Product() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { byId, products, loading, settings } = useProducts();
  const { add, qtyOf } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const [needOption, setNeedOption] = useState(false);
  const product = byId.get(id);

  const variants = useMemo(() => (product?.variants || []).filter((v) => v.active !== false), [product]);
  // the chosen option lives in the URL (?v=) so it survives refresh and can be shared
  const variantId = params.get("v") || (variants.length === 1 ? variants[0].id : null);
  const variant = variants.find((v) => v.id === variantId) || null;
  const needsChoice = variants.length > 0 && !variant;
  const inCart = qtyOf(id, variant?.id || null);
  const price = variant?.price ?? (variants.length ? Math.min(...variants.map((v) => v.price)) : product?.price);

  useEffect(() => {
    if (!product) return;
    pushRecent(product.id);
    document.title = `${product.name} · Shopin`;
    return () => {
      document.title = "Shopin";
    };
  }, [product]);

  useEffect(() => {
    setQty(1);
    setNeedOption(false);
  }, [id, variantId]);

  const similar = useMemo(
    () => (product ? products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 12) : []),
    [products, product]
  );

  if (loading)
    return (
      <div className="pdp" aria-busy="true">
        <div className="skeleton" style={{ height: 460, borderRadius: 14 }} />
        <div className="skeleton" style={{ height: 460, borderRadius: 14 }} />
      </div>
    );

  if (!product)
    return (
      <div className="panel empty">
        <span className="empty-icon">🔎</span>
        <p>This product isn't available any more.</p>
        <Link className="btn" to="/">Browse products</Link>
      </div>
    );

  const off = variants.length ? 0 : discount(product);
  const freeShip = (price || 0) * qty >= settings.freeShippingOver;
  const pick = (vid) => {
    const next = new URLSearchParams(params);
    next.set("v", vid);
    setParams(next, { replace: true });
  };
  const guard = () => {
    if (!needsChoice) return true;
    setNeedOption(true);
    document.getElementById("options")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  };
  const addToCart = () => {
    if (!guard()) return;
    add(product.id, qty, variant?.id || null);
    toast(`Added ${qty} × ${product.name}${variant ? ` (${variant.name})` : ""}`, { action: { to: "/cart", label: "View cart" } });
  };
  const buyNow = () => {
    if (!guard()) return;
    if (!inCart) add(product.id, qty, variant?.id || null);
    navigate("/cart");
  };
  const key = lineKey(product.id, variant?.id || null);

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">›</span>
        <Link to={`/?cat=${encodeURIComponent(product.category)}`}>{product.category}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="pdp">
        <section className="panel pdp-media">
          <div className="pdp-gallery">
            {off > 0 && <span className="tag">{off}% off</span>}
            <Gallery product={product} image={variant?.image} />
          </div>
          <div className="pdp-buy">
            {inCart ? (
              <Link to="/cart" className="btn btn-quiet btn-lg">Go to cart ({inCart})</Link>
            ) : (
              <button className="btn btn-quiet btn-lg" onClick={addToCart}>Add to cart</button>
            )}
            <button className="btn btn-lg" onClick={buyNow}>Buy now</button>
          </div>
        </section>

        <section className="panel pdp-info">
          <span className="pcard-cat">{product.category}</span>
          <h1 className="pdp-title">{product.name}</h1>
          <Rating value={product.rating} count={product.sold} />

          <div className="pdp-price">
            {off > 0 && <span className="pdp-special">Special price</span>}
            <p className="prices">
              {needsChoice && variants.length > 1 && <span className="from">from</span>}
              <strong>{money(price)}</strong>
              {off > 0 && <s>{money(product.oldPrice)}</s>}
              {off > 0 && <span className="pct">{off}% off</span>}
            </p>
            {off > 0 && <p className="muted">You save {money(product.oldPrice - product.price)}</p>}
          </div>

          {variants.length > 0 && (
            <div className={`options ${needOption ? "need" : ""}`} id="options">
              <span className="label-sm">
                Option{variant ? <>: <b className="opt-chosen">{variant.name}</b></> : ""}
              </span>
              <div className="opt-list" role="radiogroup" aria-label="Choose an option">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    role="radio"
                    aria-checked={v.id === variantId}
                    className={`opt ${v.id === variantId ? "on" : ""}`}
                    onClick={() => pick(v.id)}
                  >
                    {v.image && <img src={v.image} alt="" width="28" height="28" loading="lazy" />}
                    <span>{v.name}</span>
                    {variants.some((x) => x.price !== v.price) && <small>{money(v.price)}</small>}
                  </button>
                ))}
              </div>
              {needOption && <p className="opt-hint" role="alert">Choose an option first.</p>}
            </div>
          )}

          <div className="pdp-qty">
            <span className="label-sm">Quantity</span>
            {inCart ? (
              <QtyStepper id={key} qty={inCart} />
            ) : (
              <div className="qty" role="group" aria-label="Quantity">
                <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>−</button>
                <span>{qty}</span>
                <button type="button" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(20, q + 1))} disabled={qty >= 20}>+</button>
              </div>
            )}
          </div>

          <ul className="perks">
            <li>
              <span>🚚</span>
              <div>
                <b>Delivery {etaFor(product)}</b>
                <small>
                  {product.shipsFrom === "CN" ? "Ships from overseas · " : ""}
                  {freeShip ? "Free delivery" : `${money(settings.shippingFee)} delivery · free over ${money(settings.freeShippingOver)}`}
                </small>
              </div>
            </li>
            <li><span>💵</span><div><b>Cash on delivery</b><small>Pay when your parcel arrives</small></div></li>
            <li><span>↩️</span><div><b>7-day returns</b><small>Unused items in original packaging</small></div></li>
            <li><span>🛡️</span><div><b>Sold by Shopin</b><small>Order support in Thai and English</small></div></li>
          </ul>

          {product.highlights?.length > 0 && (
            <div className="pdp-section">
              <h2>Highlights</h2>
              <ul className="bullets">{product.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
            </div>
          )}
          {product.description && (
            <div className="pdp-section">
              <h2>Description</h2>
              <p className="pdp-desc">{product.description}</p>
            </div>
          )}
        </section>
      </div>

      {similar.length > 0 && (
        <section className="panel">
          <div className="sec-head">
            <h2>Similar products</h2>
            <Link className="link" to={`/?cat=${encodeURIComponent(product.category)}`}>View all</Link>
          </div>
          <div className="rail">{similar.map((p) => <DealCard key={p.id} product={p} />)}</div>
        </section>
      )}

      {/* phone: buttons stay reachable while scrolling the details */}
      <div className="buybar">
        <div>
          <strong>{money(price)}</strong>
          {off > 0 && <span className="pct">{off}% off</span>}
        </div>
        {inCart ? (
          <Link to="/cart" className="btn btn-quiet">In cart ({inCart})</Link>
        ) : (
          <button className="btn btn-quiet" onClick={addToCart}>Add to cart</button>
        )}
        <button className="btn" onClick={buyNow}>Buy now</button>
      </div>
    </>
  );
}
