import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useProducts } from "../context/ProductsContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { DealCard, ProductImage, QtyStepper, Rating } from "../components/ProductCard.jsx";
import { money, discount, deliveryWindow } from "../lib/format";
import { pushRecent } from "../lib/storage";

export default function Product() {
  const { id } = useParams();
  const { byId, products, loading, settings } = useProducts();
  const { add, qtyOf } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const product = byId.get(id);
  const inCart = qtyOf(id);

  useEffect(() => {
    if (!product) return;
    pushRecent(product.id);
    document.title = `${product.name} · Shopin`;
    return () => { document.title = "Shopin"; };
  }, [product]);

  useEffect(() => {
    setQty(1);
  }, [id]);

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

  const off = discount(product);
  const freeShip = product.price * qty >= settings.freeShippingOver;
  const addToCart = () => {
    add(product.id, qty);
    toast(`Added ${qty} × ${product.name}`, { action: { to: "/cart", label: "View cart" } });
  };
  const buyNow = () => {
    if (!inCart) add(product.id, qty);
    navigate("/cart");
  };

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
          <div className="pdp-img">
            {off > 0 && <span className="tag">{off}% off</span>}
            <ProductImage product={product} size="full" />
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
              <strong>{money(product.price)}</strong>
              {off > 0 && <s>{money(product.oldPrice)}</s>}
              {off > 0 && <span className="pct">{off}% off</span>}
            </p>
            {off > 0 && <p className="muted">You save {money(product.oldPrice - product.price)}</p>}
          </div>

          <div className="pdp-qty">
            <span className="label-sm">Quantity</span>
            {inCart ? (
              <QtyStepper id={product.id} qty={inCart} />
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
                <b>Delivery {deliveryWindow()}</b>
                <small>{freeShip ? "Free delivery" : `${money(settings.shippingFee)} delivery · free over ${money(settings.freeShippingOver)}`}</small>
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
          <strong>{money(product.price)}</strong>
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
