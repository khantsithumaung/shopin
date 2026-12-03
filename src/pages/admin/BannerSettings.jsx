import { useEffect, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { useToast } from "../../context/ToastContext";
import HeroBanner, { FOCUS } from "../../components/HeroBanner.jsx";

const MAX = 6;
const NONE = [];
const blank = { image: "", focus: "center", kicker: "", title: "", subtitle: "", button: "Shop now", cat: "", alt: "" };

// Admin → Settings → Banners: photo slides for the home page carousel, with a live preview.
export default function BannerSettings({ banners = NONE, categories }) {
  const toast = useToast();
  const [list, setList] = useState(banners);
  const [open, setOpen] = useState(0);
  const [broken, setBroken] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setList(banners);
  }, [banners]);

  const set = (i, k, v) => setList((l) => l.map((b, n) => (n === i ? { ...b, [k]: v } : b)));
  const move = (i, d) =>
    setList((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      setOpen(j);
      return n;
    });

  const save = async () => {
    const clean = list
      .map((b) => ({ ...blank, ...b, image: b.image.trim(), title: b.title.trim(), kicker: b.kicker.trim(), subtitle: b.subtitle.trim(), button: b.button.trim() || "Shop now", alt: (b.alt || b.title).trim() }))
      .filter((b) => b.image);
    if (clean.some((b) => !/^https:\/\//.test(b.image))) return setError("Photo links must start with https://");
    if (clean.some((b) => broken.has(b.image))) return setError("A banner photo link doesn't open as an image. Fix or remove it (marked in red).");
    setBusy(true);
    setError("");
    try {
      await setDoc(doc(db, "settings", "store"), { banners: clean.slice(0, MAX) }, { merge: true });
      toast(clean.length ? `Saved ${clean.length} banner${clean.length > 1 ? "s" : ""}` : "Banners cleared. The default slides will show.");
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  const preview = list.filter((b) => b.image.trim());

  return (
    <section className="panel banners">
      <div className="row" style={{ alignItems: "center" }}>
        <h2 className="h-sm" style={{ margin: 0 }}>Home page banners</h2>
        <button className="btn btn-sm btn-ghost" disabled={list.length >= MAX} onClick={() => { setList([...list, { ...blank }]); setOpen(list.length); }}>
          + Add banner
        </button>
      </div>
      <p className="muted">
        Use wide photos (about 1600 × 700 px or larger). They're cropped to fit every screen: wide on computers, square on phones.
        Pick a focus point to keep the important part in view. Only use photos you own or that are free to use commercially.
      </p>

      {preview.length > 0 && (
        <div className="banner-preview">
          <span className="label-sm">Preview</span>
          <HeroBanner slides={preview} autoplay={false} />
        </div>
      )}

      {list.length === 0 && <p className="muted">No photo banners yet, so the store shows the default emoji slides.</p>}

      {list.map((b, i) => (
        <details key={i} className="banner-item" open={open === i} onToggle={(e) => e.currentTarget.open && setOpen(i)}>
          <summary>
            <span className="banner-thumb">
              {b.image && !broken.has(b.image) ? (
                <img src={b.image} alt="" onError={() => setBroken((s) => new Set(s).add(b.image))} />
              ) : (
                <span className={broken.has(b.image) ? "neg" : "muted"}>{broken.has(b.image) ? "✕" : "No photo"}</span>
              )}
            </span>
            <b>{b.title || `Banner ${i + 1}`}</b>
            <span className="banner-tools" onClick={(e) => e.preventDefault()}>
              <button className="link" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
              <button className="link" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down">↓</button>
              <button className="link link-muted" onClick={() => setList(list.filter((_, n) => n !== i))}>Remove</button>
            </span>
          </summary>
          <div className="pform-grid">
            <label className="span2">
              Photo link (right-click a photo → Copy image address)
              <input value={b.image} onChange={(e) => set(i, "image", e.target.value)} placeholder="https://…/banner.jpg" inputMode="url" />
            </label>
            {broken.has(b.image) && (
              <p className="span2 notice error img-hint">This link doesn't open as a photo, or the site blocks its photos from other websites. Try another image link.</p>
            )}
            <label>
              Focus point
              <select value={b.focus} onChange={(e) => set(i, "focus", e.target.value)}>
                {Object.keys(FOCUS).map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
              </select>
            </label>
            <label>
              Button opens
              <select value={b.cat} onChange={(e) => set(i, "cat", e.target.value)}>
                <option value="">All products</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>Small heading<input value={b.kicker} onChange={(e) => set(i, "kicker", e.target.value)} maxLength={60} placeholder="New season" /></label>
            <label>Title<input value={b.title} onChange={(e) => set(i, "title", e.target.value)} maxLength={60} placeholder="Run faster." /></label>
            <label>Subtitle<input value={b.subtitle} onChange={(e) => set(i, "subtitle", e.target.value)} maxLength={90} placeholder="Up to 40% off running shoes" /></label>
            <label>Button text<input value={b.button} onChange={(e) => set(i, "button", e.target.value)} maxLength={24} /></label>
          </div>
        </details>
      ))}

      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="actions" style={{ justifyContent: "flex-start" }}>
        <button className="btn" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save banners"}</button>
      </div>
    </section>
  );
}
