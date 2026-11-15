// Caché mínima para que la versión web abra sin conexión. Los datos viven en
// localStorage. Dentro del APK no se usa: los archivos ya están en el teléfono.
// Este archivo es JavaScript plano: no se transpila, así que no lleva sintaxis TS.
//
// Para publicar una versión nueva del service worker, cambia CACHE (v2, v3…):
// la app mostrará "Hay una versión nueva disponible" y la persona decide.
const CACHE = "nowly-v2";
const SHELL = [
  "/",
  "/now",
  "/today",
  "/capture",
  "/routines",
  "/settings",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  // No se llama a skipWaiting aquí: la versión nueva espera hasta que la
  // persona pulse "Actualizar ahora" (mensaje SKIP_WAITING).
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// El cliente pide activar la versión nueva en espera.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

// Primero la red (así siempre se ve lo último); si no hay conexión, la caché.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches
            .open(CACHE)
            .then((cache) => cache.put(request, copy))
            .catch(() => undefined);
        }
        return response;
      })
      .catch(() =>
        caches
          .match(request)
          .then((cached) => cached || caches.match("/now"))
          .then((fallback) => fallback || Response.error()),
      ),
  );
});
