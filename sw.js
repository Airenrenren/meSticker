/* meSticker — cache-first shell.
   Bump CACHE on every deploy or clients keep the old build. */
const CACHE = "mst-shell-v22";
const SHARE_CACHE = "mst-share";
const SHARE_KEY = "incoming";
// Code that must never lag behind the markup. Heavy art/fonts stay cache-first.
const SHELL = ["index.html", "app.js", "i18n.js", "styles.css", "manifest.webmanifest"];
const ASSETS = [
  "./",
  "index.html",
  "styles.css",
  "app.js",
  "i18n.js",
  "manifest.webmanifest",
  "icon.svg",
  "icon-maskable.svg",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "assets/stickers/light-head.webp",
  "assets/stickers/light-head-thumb.webp",
  "assets/stickers/light-bust.webp",
  "assets/stickers/light-bust-thumb.webp",
  "assets/stickers/light-full.webp",
  "assets/stickers/light-full-thumb.webp",
  "assets/stickers/light-portrait.webp",
  "assets/stickers/light-portrait-thumb.webp",
  "assets/stickers/misa-strawberry.webp",
  "assets/stickers/misa-strawberry-thumb.webp",
  "assets/stickers/misa-face.webp",
  "assets/stickers/misa-face-thumb.webp",
  "assets/stickers/misa-full.webp",
  "assets/stickers/misa-full-thumb.webp",
  "assets/stickers/near-figure.webp",
  "assets/stickers/near-figure-thumb.webp",
  "assets/stickers/near-face.webp",
  "assets/stickers/near-face-thumb.webp",
  "assets/stickers/mello.webp",
  "assets/stickers/mello-thumb.webp",
  "assets/stickers/glasses-chibi.webp",
  "assets/stickers/glasses-chibi-thumb.webp",
  "assets/stickers/l-laptop.webp",
  "assets/stickers/l-laptop-thumb.webp",
  "assets/stickers/l-thinking.webp",
  "assets/stickers/l-thinking-thumb.webp",
  "assets/stickers/l-cherry-cat.webp",
  "assets/stickers/l-cherry-cat-thumb.webp",
  "assets/stickers/l-lollipop.webp",
  "assets/stickers/l-lollipop-thumb.webp",
  "assets/stickers/l-face.webp",
  "assets/stickers/l-face-thumb.webp",
  "assets/tutorial/step-1.webp",
  "assets/tutorial/step-2.webp",
  "assets/tutorial/step-3.webp",
  "assets/tutorial/step-4.webp",
  "assets/tutorial/step-5.webp",
  "assets/tutorial/step-6.webp",
  "assets/tutorial/step-7.webp",
  "assets/tutorial/step-8.webp",
  "assets/tutorial/step-9.webp",
  "assets/fonts/silkscreen-400.woff2",
  "assets/fonts/silkscreen-700.woff2",
  "assets/fonts/meow-script-400.woff2",
  "assets/fonts/henny-penny-400.woff2",
  "assets/fonts/bagel-fat-one-400.woff2",
  "assets/fonts/bodoni-moda-700.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

/* Web Share Target: another app POSTs a multipart form here. Keep the file in
   its own cache, then bounce the user to the app, which picks it up on boot. */
async function receiveShare(request) {
  try {
    const form = await request.formData();
    const file = form.get("image");
    if (file && typeof file === "object" && file.size) {
      const cache = await caches.open(SHARE_CACHE);
      await cache.put(SHARE_KEY, new Response(file, {
        headers: { "Content-Type": file.type || "application/octet-stream" }
      }));
    }
  } catch (_) {}
  return Response.redirect(new URL("./?shared=1", self.registration.scope).href, 303);
}

function isShell(url) {
  const path = url.pathname.replace(/\/+$/, "");
  return path === "" || SHELL.some((file) => path.endsWith("/" + file));
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (request.method !== "GET") {
    if (request.method === "POST" && sameOrigin &&
        url.pathname.replace(/\/+$/, "").endsWith("/share-target")) {
      event.respondWith(receiveShare(request));
    }
    return;
  }

  if (request.mode === "navigate" || isShell(url)) {
    // Network-first for the shell: a new index.html next to a cached app.js is
    // how you ship a button that does nothing. Fall back to cache offline.
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match("index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (sameOrigin && response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      }).catch(() => hit);
    })
  );
});
