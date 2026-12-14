
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  let apiUrlValue = (
    process.env.VITE_API_URL ||
    env.VITE_API_URL ||
    ""
  ).trim();

  if (mode === "production") {
    if (!apiUrlValue) {
      throw new Error("VITE_API_URL is missing");
    }

    let apiUrl;

    try {
      apiUrl = new URL(apiUrlValue);
    } catch {
      throw new Error("VITE_API_URL is not a valid URL");
    }

    if (apiUrl.pathname === "/") {
      apiUrl.pathname = "/api/v1";
      apiUrlValue = apiUrl.toString().replace(/\/$/, "");
    }

    if (
      apiUrl.protocol !== "https:" ||
      apiUrl.username ||
      apiUrl.password ||
      apiUrl.pathname.replace(/\/$/, "") !== "/api/v1" ||
      apiUrl.search ||
      apiUrl.hash
    ) {
      throw new Error(
        "VITE_API_URL must be an HTTPS URL ending in /api/v1"
      );
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    define: mode === "production"
      ? { "import.meta.env.VITE_API_URL": JSON.stringify(apiUrlValue) }
      : undefined,
    server: {
      proxy: {
        "/api": {
          target:
            process.env.VITE_BACKEND_URL ||
            env.VITE_BACKEND_URL ||
            "http://127.0.0.1:5000",
          changeOrigin: true,
        },
      },
    },
  };
});
