// localStorage that never throws (private mode, quota, disabled storage).
export const load = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
export const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const RECENT = "shopin-recent";
export const pushRecent = (id) => save(RECENT, [id, ...load(RECENT, []).filter((x) => x !== id)].slice(0, 12));
export const getRecent = () => load(RECENT, []);
