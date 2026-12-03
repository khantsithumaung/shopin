import { useEffect, useRef, useState } from "react";
import { categoryEmoji } from "../data/sampleProducts";

// Shown until you add photo banners in Admin → Settings → Banners
export const DEFAULT_SLIDES = [
  { kicker: "Best deals on smart watches", title: "Smart wearables.", subtitle: "Up to 80% off this week", cat: "Tech", emoji: "⌚" },
  { kicker: "Fresh drops this week", title: "Run faster.", subtitle: "Up to 80% off this week", cat: "Shoes", emoji: "👟" },
  { kicker: "Sound that follows you", title: "Pure audio.", subtitle: "Up to 80% off this week", cat: "Tech", emoji: "🎧" },
];

// Where to anchor the photo when the banner crops it (wide on desktop, taller on phones)
export const FOCUS = { center: "50% 50%", left: "20% 50%", right: "80% 50%", top: "50% 20%", bottom: "50% 80%" };

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Slide({ s, active, first, onShop, onImgError }) {
  const hasImg = !!s.image;
  return (
    <div className={`hero ${hasImg ? "hero-photo" : ""} ${active ? "on" : ""}`} aria-hidden={!active} role="group" aria-roledescription="slide">
      {hasImg && (
        <img
          className="hero-img"
          src={s.image}
          alt={s.alt || ""}
          // first banner is the page's main image: load it immediately; the rest load after
          loading={first ? "eager" : "lazy"}
          // set as a plain attribute: React 18 and 19 spell this prop differently
          ref={(el) => el && el.setAttribute("fetchpriority", first ? "high" : "auto")}
          decoding="async"
          style={{ objectPosition: FOCUS[s.focus] || FOCUS.center }}
          onError={onImgError}
        />
      )}
      <div className="hero-copy">
        {s.kicker && <p className="hero-kicker">{s.kicker}</p>}
        {s.title && <h1>{s.title}</h1>}
        {s.subtitle && <p className="hero-off">{s.subtitle}</p>}
        {s.cat !== undefined && (
          <button className="btn" onClick={() => onShop?.(s.cat || "All")} tabIndex={active ? 0 : -1}>
            {s.button || "Shop now"}
          </button>
        )}
      </div>
      {!hasImg && <div className="hero-art" aria-hidden="true">{s.emoji || categoryEmoji[s.cat] || "🛍️"}</div>}
    </div>
  );
}

export default function HeroBanner({ slides: input, onShop, autoplay = true }) {
  const [broken, setBroken] = useState(() => new Set());
  // drop photo slides whose image fails to load, so a dead link never shows an empty banner
  const slides = (input?.length ? input : DEFAULT_SLIDES).filter((s) => !s.image || !broken.has(s.image));
  const list = slides.length ? slides : DEFAULT_SLIDES;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef(null);
  const n = list.length;
  const at = i % n;

  useEffect(() => {
    if (!autoplay || paused || n < 2 || reduceMotion()) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 5000);
    return () => clearInterval(t);
  }, [autoplay, paused, n]);

  const go = (d) => setI((x) => (x + d + n) % n);

  // swipe on phones
  const onTouchStart = (e) => (touch.current = e.touches[0].clientX);
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    touch.current = null;
  };

  return (
    <section
      className="hero-wrap"
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="hero-stage">
        {list.map((s, k) => (
          <Slide
            key={`${s.image || s.title}-${k}`}
            s={s}
            active={k === at}
            first={k === 0}
            onShop={onShop}
            onImgError={() => setBroken((b) => new Set(b).add(s.image))}
          />
        ))}
      </div>
      {n > 1 && (
        <>
          <button className="arrow arrow-l" onClick={() => go(-1)} aria-label="Previous slide">‹</button>
          <button className="arrow arrow-r" onClick={() => go(1)} aria-label="Next slide">›</button>
          <div className="dots">
            {list.map((_, k) => (
              <button key={k} className={k === at ? "on" : ""} onClick={() => setI(k)} aria-label={`Slide ${k + 1}`} aria-current={k === at} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
