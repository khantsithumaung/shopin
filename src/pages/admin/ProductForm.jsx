import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { addDoc, collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { useToast } from "../../context/ToastContext";
import { categoryEmoji } from "../../data/sampleProducts";
import { money } from "../../lib/format";

const CATS = Object.keys(categoryEmoji).filter((c) => c !== "All");
const blank = { name: "", category: "", price: "", oldPrice: "", images: "", highlights: "", description: "", supplierUrl: "", cost: "", active: true, variants: [] };
const lines = (t) => t.split("\n").map((x) => x.trim()).filter(Boolean);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "opt";

function toForm(p, src) {
  if (!p) return blank;
  return {
    name: p.name || "",
    category: p.category || "",
    price: p.price ?? "",
    oldPrice: p.oldPrice ?? "",
    images: [p.image, ...(p.images || [])].filter((x, i, a) => x && a.indexOf(x) === i).join("\n"),
    highlights: (p.highlights || []).join("\n"),
    description: p.description || "",
    supplierUrl: src?.productLink || "",
    cost: src?.supplierPrice ?? "",
    active: p.active !== false,
    variants: (p.variants || []).map((v) => ({ ...v, price: v.price ?? "" })),
  };
}

// Add a product by hand (any supplier), or edit one that already exists.
export default function ProductForm({ product, source, categories, onDone }) {
  const toast = useToast();
  const [f, setF] = useState(() => toForm(product, source));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setF(toForm(product, source));
    setError("");
  }, [product, source]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const setVariant = (i, k, v) => setF({ ...f, variants: f.variants.map((x, n) => (n === i ? { ...x, [k]: v } : x)) });
  const imgs = useMemo(() => lines(f.images).slice(0, 8), [f.images]);
  // links whose preview failed to load (usually a web page instead of a photo)
  const [broken, setBroken] = useState(() => new Set());
  const markBroken = (u) => setBroken((b) => new Set(b).add(u));
  const brokenNow = imgs.filter((u) => broken.has(u));

  const save = async (e) => {
    e.preventDefault();
    // whole baht only: checkout totals are re-checked by the database rules
    const price = Math.round(Number(f.price));
    const oldPrice = f.oldPrice === "" ? null : Math.round(Number(f.oldPrice));
    const variants = f.variants
      .filter((v) => String(v.name).trim())
      .map((v, i) => ({ ...v, id: v.id || `${slug(v.name)}-${i}`, name: String(v.name).trim().slice(0, 60), price: Math.round(Number(v.price)) || price, image: v.image || "", active: v.active !== false }));
    if (!f.name.trim()) return setError("Add a product name.");
    if (!f.category.trim()) return setError("Pick a category.");
    if (!(price > 0) && !variants.length) return setError("Set a price.");
    if (variants.some((v) => !(v.price > 0))) return setError("Every option needs a price.");
    if (variants.length && !variants.some((v) => v.active)) return setError("Turn on at least one option, or hide the product.");
    if (oldPrice !== null && !(oldPrice > price)) return setError("“Was” price must be higher than the price, or leave it empty.");
    if (new Set(variants.map((v) => v.id)).size !== variants.length) return setError("Two options have the same name.");
    if (brokenNow.length) return setError("Fix or remove the photo links marked ✕. They aren't images.");
    for (const u of [...imgs, f.supplierUrl].filter(Boolean)) {
      if (!/^https:\/\//.test(u)) return setError("Image and supplier links must start with https://");
    }

    const data = {
      name: f.name.trim().slice(0, 140),
      category: f.category.trim().slice(0, 40),
      price: variants.length ? Math.min(...variants.filter((v) => v.active).map((v) => v.price)) : price,
      oldPrice: variants.length ? null : oldPrice,
      image: imgs[0] || "",
      images: imgs,
      emoji: categoryEmoji[f.category.trim()] || "📦",
      highlights: lines(f.highlights).slice(0, 8),
      description: f.description.trim().slice(0, 3000),
      variants,
      // option id → price, for options on sale. The database rules read this to check checkout prices.
      variantPrices: Object.fromEntries(variants.filter((v) => v.active).map((v) => [v.id, v.price])),
      active: f.active,
      updatedAt: serverTimestamp(),
    };

    setBusy(true);
    setError("");
    try {
      let id = product?.id;
      if (id) {
        await setDoc(doc(db, "products", id), data, { merge: true });
      } else {
        id = (await addDoc(collection(db, "products"), { ...data, source: "manual", rating: null, sold: 0 })).id;
      }
      if (f.supplierUrl || f.cost !== "") {
        await setDoc(
          doc(db, "productSources", id),
          { supplier: source?.supplier || "manual", productLink: f.supplierUrl || "", supplierPrice: f.cost === "" ? null : Number(f.cost), lastSyncedAt: serverTimestamp() },
          { merge: true }
        );
      }
      toast(product ? "Product updated" : "Product added", { action: { to: `/product/${id}`, label: "View" } });
      onDone?.(id);
      if (!product) setF(blank);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const margin = Number(f.price) - Number(f.cost);

  return (
    <form className="panel pform" onSubmit={save}>
      <div className="row" style={{ alignItems: "center" }}>
        <h2 className="h-sm" style={{ margin: 0 }}>{product ? "Edit product" : "Add a product"}</h2>
        {product && <Link className="link" to={`/product/${product.id}`}>View in store ↗</Link>}
      </div>

      <div className="pform-grid">
        <label className="span2">Name<input value={f.name} onChange={set("name")} maxLength={140} required /></label>
        <label>
          Category
          <input value={f.category} onChange={set("category")} list="cat-list" required />
          <datalist id="cat-list">{[...new Set([...categories, ...CATS])].map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="switch-label">
          <span>Visible in store</span>
          <span className="switch"><input type="checkbox" checked={f.active} onChange={set("active")} /><i /></span>
        </label>
        <label>Price (฿)<input type="number" min="1" step="1" value={f.price} onChange={set("price")} disabled={f.variants.length > 0} title={f.variants.length ? "Set prices on each option below" : undefined} /></label>
        <label>
          “Was” price (฿, optional)
          <input type="number" min="1" value={f.oldPrice} onChange={set("oldPrice")} disabled={f.variants.length > 0} placeholder="Only if it's really on sale" />
        </label>
        <>
            <label>Your cost (฿, private)<input type="number" min="0" value={f.cost} onChange={set("cost")} placeholder="What you pay the supplier" /></label>
            <label>
              Supplier link (private)
              <input value={f.supplierUrl} onChange={set("supplierUrl")} placeholder="https://… where you buy it" inputMode="url" />
            </label>
            {f.cost !== "" && f.price !== "" && <p className={`span2 margin-note ${margin < 0 ? "neg" : "pos"}`}>Margin per item: {money(margin)}</p>}
        </>
        <label className="span2">
          Photo links (one per line, first is the main photo)
          <textarea rows="3" value={f.images} onChange={set("images")} placeholder="https://…/photo1.jpg" />
        </label>
        {imgs.length > 0 && (
          <div className="span2 img-row">
            {imgs.map((u) =>
              broken.has(u) ? (
                <span key={u} className="img-bad" title={u}>✕</span>
              ) : (
                <img key={u} src={u} alt="" onError={() => markBroken(u)} />
              )
            )}
          </div>
        )}
        {brokenNow.length > 0 && (
          <p className="span2 notice error img-hint">
            {brokenNow.length === 1 ? "This link doesn't open as a photo" : `${brokenNow.length} links don't open as photos`}. Paste the
            address of the image itself: on the product page, right-click the photo → <b>Copy image address</b>. It usually ends in
            .jpg, .png or .webp, or looks like <code>down-th.img.susercontent.com/file/…</code> on Shopee.
          </p>
        )}
        <label className="span2">Highlights (one per line)<textarea rows="3" value={f.highlights} onChange={set("highlights")} /></label>
        <label className="span2">Description<textarea rows="5" value={f.description} onChange={set("description")} /></label>
      </div>

      <div className="opts-edit">
        <div className="row" style={{ alignItems: "center" }}>
          <h3 className="h-sm" style={{ margin: 0 }}>Options (size, colour…)</h3>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setF({ ...f, variants: [...f.variants, { name: "", price: f.price === "" ? "" : Math.round(Number(f.price)) || "", image: "" }] })}>
            + Add option
          </button>
        </div>
        {f.variants.length === 0 ? (
          <p className="muted">No options. Shoppers buy it as one item.</p>
        ) : (
          f.variants.map((v, i) => (
            <div key={v.id || i} className="opt-row">
              <input value={v.name} onChange={(e) => setVariant(i, "name", e.target.value)} placeholder="e.g. Black / M" aria-label="Option name" maxLength={60} />
              <input type="number" min="1" step="1" value={v.price} onChange={(e) => setVariant(i, "price", e.target.value)} aria-label="Option price" />
              <input value={v.image || ""} onChange={(e) => setVariant(i, "image", e.target.value)} placeholder="Photo link (optional)" aria-label="Option photo" />
              <label className="switch" title="Available"><input type="checkbox" checked={v.active !== false} onChange={(e) => setVariant(i, "active", e.target.checked)} aria-label={`${v.name} available`} /><i /></label>
              <button type="button" className="link link-muted" onClick={() => setF({ ...f, variants: f.variants.filter((_, n) => n !== i) })}>Remove</button>
            </div>
          ))
        )}
      </div>

      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="actions" style={{ justifyContent: "flex-start" }}>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : product ? "Save changes" : "Add product"}</button>
        {product && <button type="button" className="btn btn-ghost" onClick={() => onDone?.()}>Close</button>}
      </div>
    </form>
  );
}
