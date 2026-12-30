/**
 * PWA segura: o service worker (public/sw.js) só cacheia assets estáticos
 * públicos. HTML de rotas privadas, /api, auth e respostas com cookie
 * NUNCA entram em cache. Esta lista espelha a do sw.js (manter em sincronia).
 */
import { PRIVATE_PATH_PREFIXES } from "./public-portal";

export const PWA_CACHE_VERSION = "matchfy-static-v1";

export function isCacheableRequest(url: URL, method = "GET", hasAuthorization = false): boolean {
  if (method !== "GET" || hasAuthorization) return false;
  const path = url.pathname;
  if (path.startsWith("/api/") || path.includes("supabase")) return false;
  if (
    PRIVATE_PATH_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(p))
  ) {
    // prefixos privados bloqueiam inclusive sub-rotas
    if (path !== "/vagas" && !path.startsWith("/vagas/")) return false;
  }
  return (
    path.startsWith("/assets/") ||
    path.startsWith("/_build/") ||
    path === "/favicon.ico" ||
    path === "/manifest.webmanifest" ||
    path === "/offline.html" ||
    /\.(?:js|css|woff2?|png|jpg|jpeg|svg|ico)$/.test(path)
  );
}

export function registerServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (import.meta.env.DEV) return; // dev sem SW para não mascarar HMR/cache
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // PWA é progressivo: falha de registro não quebra o app.
    });
  });
}
