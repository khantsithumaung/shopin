import React from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const root = createRoot(document.getElementById("root"));

// Shown instead of a blank page when the app can't start.
function SetupScreen({ title, children }) {
  return (
    <main className="wrap page">
      <div className="panel empty" style={{ maxWidth: 640, margin: "48px auto", textAlign: "left", justifyItems: "start" }}>
        <span className="empty-icon">⚙️</span>
        <h1 className="title">{title}</h1>
        {children}
      </div>
    </main>
  );
}

class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error(error, info.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <SetupScreen title="Something went wrong">
        <p className="muted">The page hit an error. Reload to try again. Details are in the browser console (F12).</p>
        <pre className="err-pre">{String(this.state.error?.message || this.state.error)}</pre>
        <button className="btn" onClick={() => location.reload()}>Reload</button>
      </SetupScreen>
    );
  }
}

const REQUIRED = ["VITE_FIREBASE_API_KEY", "VITE_FIREBASE_AUTH_DOMAIN", "VITE_FIREBASE_PROJECT_ID", "VITE_FIREBASE_APP_ID"];
const missing = REQUIRED.filter((k) => !import.meta.env[k]);

if (missing.length) {
  root.render(
    <SetupScreen title="Add your Firebase settings">
      <p>Shopin can't connect to Firebase because these values are missing:</p>
      <pre className="err-pre">{missing.join("\n")}</pre>
      <ol className="setup-steps">
        <li>In the project folder, create a file named <code>.env</code> (next to <code>package.json</code>).</li>
        <li>Open Firebase Console → Project settings → Your apps → Web app, and paste each value into <code>.env</code>.</li>
        <li>Stop the dev server (Ctrl + C) and run <code>npm run dev</code> again. Vite only reads <code>.env</code> at start-up.</li>
      </ol>
    </SetupScreen>
  );
} else {
  // Firebase is imported only after the config check, so a bad config can't blank the page.
  Promise.all([
    import("react-router-dom"),
    import("./App.jsx"),
    import("./context/AuthContext.jsx"),
    import("./context/ProductsContext.jsx"),
    import("./context/CartContext.jsx"),
    import("./context/ToastContext.jsx"),
  ])
    .then(([{ BrowserRouter }, { default: App }, { AuthProvider }, { ProductsProvider }, { CartProvider }, { ToastProvider }]) =>
      root.render(
        <React.StrictMode>
          <ErrorBoundary>
            <BrowserRouter>
              <AuthProvider>
                <ProductsProvider>
                  <CartProvider>
                    <ToastProvider>
                      <App />
                    </ToastProvider>
                  </CartProvider>
                </ProductsProvider>
              </AuthProvider>
            </BrowserRouter>
          </ErrorBoundary>
        </React.StrictMode>
      )
    )
    .catch((e) => {
      console.error(e);
      root.render(
        <SetupScreen title="Shopin couldn't start">
          <p className="muted">Usually this means a Firebase value in <code>.env</code> is wrong, or packages are missing. Check the values, run <code>npm install</code>, then restart <code>npm run dev</code>.</p>
          <pre className="err-pre">{String(e?.message || e)}</pre>
        </SetupScreen>
      );
    });
}
