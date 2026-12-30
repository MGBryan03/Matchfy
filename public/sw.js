/* Matchfy service worker — cache SOMENTE de assets estáticos públicos.
   Nunca cacheia: HTML de rotas privadas, /api, auth/Supabase, POST,
   requisições com Authorization ou respostas com Set-Cookie.
   Espelha src/lib/pwa.ts — manter em sincronia. */
const CACHE = "matchfy-static-v1";
const PRECACHE = ["/offline.html", "/manifest.webmanifest", "/favicon.ico", "/icon.svg"];
const PRIVATE_PREFIXES = [
  "/dashboard", "/jobs", "/matches", "/resume", "/resumes", "/candidaturas", "/applications",
  "/profile", "/settings", "/admin", "/copilot", "/onboarding", "/api/", "/empresas",
  "/notificacoes", "/job-hunter", "/job-alerts", "/interview-simulator", "/smart-application",
  "/company-intelligence", "/salary-intelligence", "/career-score", "/roadmap", "/ats-score",
  "/curriculo-inteligente", "/import-curriculo", "/support", "/em-breve",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/_build/") ||
    PRECACHE.includes(url.pathname) ||
    /\.(?:js|css|woff2?|png|jpg|jpeg|svg|ico)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.headers.has("authorization")) return;
  if (PRIVATE_PREFIXES.some((p) => url.pathname === p || url.pathname.startsWith(p + "/") || url.pathname.startsWith(p))) return;

  if (request.mode === "navigate") {
    // Navegação: sempre rede (HTML pode conter dados privados); offline -> página estática.
    event.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
    return;
  }

  if (!isStaticAsset(url)) return;
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response.ok && !response.headers.has("set-cookie")) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    }),
  );
});
