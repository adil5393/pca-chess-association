import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// In dev, /api is proxied to FastAPI so the session cookie is same-origin
// (no CORS setup needed). In Docker the target is the backend service.
const apiTarget = process.env.API_PROXY_TARGET || "http://localhost:8001";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: apiTarget, changeOrigin: true } },
  },
  preview: { host: true, port: 5173 },
});
