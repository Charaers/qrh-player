/*!
 * QRH · Quick Review Helper · Service Worker
 * 仅在 http(s) 下生效（file:// 打开时不会注册），用于 PWA 安装与离线使用。
 * 更新前端文件后，请把 CACHE 版本号 +1，旧缓存会在 activate 时清理。
 */
const CACHE = "qrh-v3.1.0-beta-20261214-11";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./core.js",
  "./qbf.js",
  "./llm-kit.js",
  "./samples.js",
  "./app.js",
  "./vendor/katex/katex.min.js",
  "./vendor/pdfjs/pdf.min.js",
  "./vendor/pdfjs/pdf.worker.min.js",
  "./vendor/fflate/fflate.min.js",
  "./vendor/i18n.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === "navigate") return caches.match("./index.html");
          return Response.error();
        });
    })
  );
});
