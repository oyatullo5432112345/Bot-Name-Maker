import "./lib/yopiq-xotira"; // birinchi turishi shart
import { createRoot } from "react-dom/client";
import * as Sentry from "@sentry/react";
import App from "./App";
import "./index.css";
import { ruscha } from "./lib/til";

// Platforma xatolarini kuzatish (Sentry). DSN — ochiq (faqat xatolarni yuborish uchun).
const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN ||
  "https://b3f0776826c1c57ae808bc67149a0aa4@o4512643327197184.ingest.de.sentry.io/4512651107172432";
const kalitsiz = (manzil: unknown) => String(manzil ?? "").split("#")[0];
if (SENTRY_DSN && import.meta.env.PROD) {
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: "production",
    tracesSampleRate: 0.1,
    // Shaxsiy ma'lumot (yuz, ism) yuborilmasin
    sendDefaultPii: false,
    // Ota-ona havolasining maxfiy kaliti manzilning # qismida keladi, xato hisobotiga tushmasin
    beforeBreadcrumb: (b) => (b.category === "navigation" ? { ...b, data: { from: kalitsiz(b.data?.["from"]), to: kalitsiz(b.data?.["to"]) } } : b),
    beforeSend: (e) => (e.request?.url ? { ...e, request: { ...e.request, url: kalitsiz(e.request.url) } } : e),
  });
}

// Lug'at yuklanmasa (internet uzilsa) ilova o'zbekcha ochilaveradi
if (ruscha()) await import("./lib/ru/tarjimon").then((t) => t.boshla()).catch(() => {});

createRoot(document.getElementById("root")!).render(
  <Sentry.ErrorBoundary fallback={<div style={{ padding: 24, fontFamily: "sans-serif" }}>Xatolik yuz berdi. Sahifani yangilang.</div>}>
    <App />
  </Sentry.ErrorBoundary>
);
