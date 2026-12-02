import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Link } from "react-router-dom";

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef();

  const show = useCallback((message, opts = {}) => {
    clearTimeout(timer.current);
    setToast({ message, ...opts, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), opts.duration || 2600);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {toast && (
          <div key={toast.key} className={`toast ${toast.tone || ""}`}>
            <span>{toast.message}</span>
            {toast.action && (
              <Link to={toast.action.to} onClick={() => setToast(null)}>
                {toast.action.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
