const SHARE_TARGET_PATH = new URL(self.registration.scope).pathname;
const SHARE_CACHE = "mosaic-shares-v1";
const SHARE_FILES_URL = new URL("shared-images/", self.registration.scope).href;
const SHARE_MAX_AGE = 5 * 60 * 1000;

const clearExpiredShares = async (cache) => {
  for (const request of await cache.keys()) {
    const response = await cache.match(request);
    const sharedAt = Number(response?.headers.get("X-Shared-At"));
    if (Date.now() - sharedAt >= SHARE_MAX_AGE) await cache.delete(request);
  }
};

const removeExpiredShares = () =>
  caches.open(SHARE_CACHE).then(clearExpiredShares).catch((error) => {
    console.error("Shared image cleanup failed:", error);
  });

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([self.clients.claim(), removeExpiredShares()]));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (event.request.method === "POST" && url.pathname === SHARE_TARGET_PATH) {
    event.respondWith(
      (async () => {
        const destination = new URL(self.registration.scope);
        try {
          const formData = await event.request.formData();
          const file = formData.get("shared_image");
          if (file instanceof File) {
            const id = crypto.randomUUID();
            const cache = await caches.open(SHARE_CACHE);
            await clearExpiredShares(cache);
            await cache.put(
              SHARE_FILES_URL + id,
              new Response(file, {
                headers: {
                  "Content-Type": file.type || "application/octet-stream",
                  "X-File-Name": encodeURIComponent(file.name),
                  "X-Shared-At": String(Date.now())
                }
              })
            );
            destination.searchParams.set("share", id);
          }
        } catch (error) {
          console.error("Shared image processing failed:", error);
        }
        return Response.redirect(destination.href, 303);
      })()
    );
  } else if (
    event.request.method === "GET" &&
    url.href.startsWith(SHARE_FILES_URL)
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHARE_CACHE);
        const response = await cache.match(event.request);
        if (!response) return new Response(null, { status: 404 });
        await cache.delete(event.request);
        const sharedAt = Number(response.headers.get("X-Shared-At"));
        return Date.now() - sharedAt < SHARE_MAX_AGE
          ? response
          : new Response(null, { status: 404 });
      })()
    );
  } else if (
    event.request.mode === "navigate" &&
    url.href.startsWith(self.registration.scope)
  ) {
    event.waitUntil(removeExpiredShares());
  }
});
