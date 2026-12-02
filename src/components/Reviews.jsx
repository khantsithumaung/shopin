import { useEffect, useState } from "react";
import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import Stars, { StarInput } from "./Stars.jsx";

const dateOf = (r) => r.createdAt?.toDate?.() ?? new Date();

export default function Reviews({ productId, reviews }) {
  const { user } = useAuth();
  const mine = user ? reviews.find((r) => r.id === user.uid) : null;

  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  // Fill the form with the person's existing review (once per product / sign-in).
  useEffect(() => {
    setRating(mine?.rating || 0);
    setTitle(mine?.title || "");
    setText(mine?.text || "");
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, Boolean(mine), productId]);

  const count = reviews.length;
  const avg = count ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews.filter((r) => r.rating === n).length }));
  const sorted = [...reviews].sort((a, b) => dateOf(b) - dateOf(a));

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return setError("Choose a star rating first.");
    setBusy(true);
    setError("");
    try {
      await setDoc(
        doc(db, "products", productId, "reviews", user.uid),
        {
          uid: user.uid,
          name: (user.displayName || "Shopper").slice(0, 80),
          rating,
          title: title.trim().slice(0, 100),
          text: text.trim().slice(0, 1000),
          ...(mine ? {} : { createdAt: serverTimestamp() }),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setError(
        err.code === "permission-denied"
          ? "Reviews are blocked by your Firestore rules. Publish the updated firestore.rules and try again."
          : "Couldn't save your review. Please try again."
      );
    }
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteDoc(doc(db, "products", productId, "reviews", user.uid));
    } catch {
      setError("Couldn't delete your review. Please try again.");
    }
    setBusy(false);
  };

  return (
    <section className="sec" id="reviews">
      <div className="sec-head">
        <h2>Ratings & <span>Reviews</span></h2>
      </div>

      <div className="rev-top">
        <div className="rev-score">
          <strong>{count ? avg.toFixed(1) : "–"}</strong>
          <Stars value={avg} />
          <p className="muted">{count ? `${count} review${count > 1 ? "s" : ""}` : "No reviews yet"}</p>
        </div>

        <ul className="rev-bars" aria-label="Rating breakdown">
          {dist.map(({ n, c }) => (
            <li key={n}>
              <span>{n} ★</span>
              <div className="bar"><i style={{ width: count ? `${(c / count) * 100}%` : 0 }} /></div>
              <span className="muted">{c}</span>
            </li>
          ))}
        </ul>

        <div className="rev-form-wrap">
          {user ? (
            <form className="rev-form" onSubmit={submit}>
              <h3>{mine ? "Your review" : "Rate this product"}</h3>
              <StarInput value={rating} onChange={setRating} />
              <input
                placeholder="Headline (optional)"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Review headline"
              />
              <textarea
                rows="3"
                placeholder="What did you like or dislike? (optional)"
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="Review text"
              />
              {error && <p className="notice error">{error}</p>}
              <div className="actions">
                <button className="btn btn-sm" disabled={busy}>
                  {saved ? "Saved" : mine ? "Update review" : "Post review"}
                </button>
                {mine && (
                  <button type="button" className="btn btn-sm btn-ghost" onClick={remove} disabled={busy}>
                    Delete
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="rev-form">
              <h3>Share your thoughts</h3>
              <p className="muted">Sign in to rate this product and write a review.</p>
              <Link className="btn btn-sm" to="/profile">Sign in</Link>
            </div>
          )}
        </div>
      </div>

      {count > 0 && (
        <ul className="rev-list">
          {sorted.map((r) => (
            <li key={r.id}>
              <span className="avatar" aria-hidden="true">{(r.name || "S")[0].toUpperCase()}</span>
              <div>
                <div className="rev-meta">
                  <strong>{r.name || "Shopper"}</strong>
                  {user?.uid === r.id && <span className="tag">You</span>}
                  <span className="muted">{dateOf(r).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
                </div>
                <Stars value={r.rating} />
                {r.title && <h4>{r.title}</h4>}
                {r.text && <p>{r.text}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
