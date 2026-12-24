import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import { VitePWA } from "vite-plugin-pwa";

const rawPort = process.env.PORT ?? "23633";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/";

// Versiya raqami dasturning ichiga ham, version.json ga ham yoziladi. Ochiq turgan sahifa ikkalasini solishtirib,
// yangi versiya chiqqanini biladi (components/yangilash-oynasi.tsx)
const versiya = (process.env.RENDER_GIT_COMMIT ?? "").slice(0, 12) || String(Date.now());

export default defineConfig({
  base: basePath,
  define: { __VERSIYA__: JSON.stringify(versiya) },
  plugins: [
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    {
      name: "versiya-fayli",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ versiya }) });
      },
    },
    VitePWA({
      // Ro'yxatdan o'tkazish va yangilash oynasi o'zimizda: tayyor skript sahifani so'ramay qayta yuklab yuborardi
      injectRegister: null,
      includeAssets: ["favicon.svg", "logo.png", "pwa-192.png", "pwa-512.png"],
      manifest: {
        name: "Talim Platform — Toshloq tumani",
        short_name: "Talim",
        description: "Toshloq tumani maktablari uchun ta'lim boshqaruvi platformasi",
        theme_color: "#0f1729",
        background_color: "#0f1729",
        display: "standalone",
        scope: "/",
        start_url: "/",
        orientation: "portrait",
        icons: [
          { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "/pwa-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
      workbox: {
        // Yangi versiya oldindan yuklab qo'yiladi. "Yangilash" bosilganda faqat sahifa qayta ochiladi
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        // Faqat Face ID sahifalariga kerak (1,3 MB) — hammaga oldindan yuklanmasin
        globIgnores: ["**/node_modules/**/*", "assets/face-api-*.js"],
        runtimeCaching: [
          {
            urlPattern: /^\/api\//,
            handler: "NetworkFirst",
            options: {
              cacheName: "api-cache",
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 50, maxAgeSeconds: 5 * 60 },
            },
          },
          {
            // Face ID kutubxonasi va modellari (~12 MB) — bir marta yuklanadi, keyin keshdan
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && (url.pathname.startsWith("/models/") || url.pathname.startsWith("/assets/face-api-")),
            handler: "CacheFirst",
            options: {
              cacheName: "faceid-models",
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
    },
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        ws: true,
      },
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
