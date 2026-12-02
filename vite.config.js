import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    target: "es2020",
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: app updates don't invalidate React/Firebase in the browser cache.
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("@firebase/firestore") || id.includes("firebase/firestore")) return "firestore";
          if (id.includes("@firebase/functions") || id.includes("firebase/functions")) return "functions";
          if (id.includes("firebase")) return "firebase";
          if (/react|scheduler/.test(id)) return "react";
        },
      },
    },
  },
});
