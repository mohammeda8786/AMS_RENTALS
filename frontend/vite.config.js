import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  if (mode === "production") {
    let apiUrl;
    try {
      apiUrl = new URL(env.VITE_API_URL?.trim());
    } catch {
      throw new Error("VITE_API_URL must be an HTTPS URL ending in /api/v1 for production builds");
    }
    if (
      apiUrl.protocol !== "https:"
      || apiUrl.username
      || apiUrl.password
      || apiUrl.pathname.replace(/\/$/, "") !== "/api/v1"
      || apiUrl.search
      || apiUrl.hash
    ) {
      throw new Error("VITE_API_URL must be an HTTPS URL ending in /api/v1 for production builds");
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/api": {
          target: env.VITE_BACKEND_URL || "http://127.0.0.1:5000",
          changeOrigin: true,
        },
      },
    },
  };
});
