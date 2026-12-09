/* ApisSight service worker: offline app shell + versioned model cache.
 * HTML/pages are network-first so copy fixes arrive promptly. Converted
 * model files and TF.js WASM files are cache-first under a versioned cache
 * name, so the detector works offline after its first successful load.
 * Bump MODEL_CACHE when the published model version changes. */
const SHELL_CACHE = "apissight-shell-v2";
const MODEL_CACHE = "apissight-models-1.0.0-converted";
const CORE_SHELL = [
  "./",
  "./detector/",
  "./project/",
  "./models-data/",
  "./learn/",
  "./credits/",
  "./manifest.webmanifest",
  "./favicon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(CORE_SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== MODEL_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isModelRequest(url) {
  return url.pathname.includes("/models/") || url.pathname.includes("/tfjs-wasm/");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isModelRequest(url)) {
    event.respondWith(
      caches.open(MODEL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request)),
  );
});
