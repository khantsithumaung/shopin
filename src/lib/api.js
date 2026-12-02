// Cloud Functions calls. Imported lazily (cart checkout, admin) so the functions SDK
// stays out of the first page load.
import { getFunctions, httpsCallable, connectFunctionsEmulator } from "firebase/functions";
import { app } from "../firebase";

const fns = getFunctions(app, "asia-southeast1");
if (import.meta.env.VITE_USE_EMULATORS === "true") connectFunctionsEmulator(fns, "127.0.0.1", 5001);

const call = (name) => async (data) => (await httpsCallable(fns, name)(data)).data;

export const placeOrder = call("placeOrder");
export const shopeeSearch = call("shopeeSearch");
export const shopeeImport = call("shopeeImport");
export const shopeeSyncNow = call("shopeeSyncNow");
