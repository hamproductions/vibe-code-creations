const SHARE_TARGET_PATH = new URL(self.registration.scope).pathname;
const SHARE_CACHE = "mosaic-shares-v1";
const SHARE_FILES_URL = new URL("shared-images/", self.registration.scope).href;
const SHARE_MAX_AGE = 5 * 60 * 1000;

const readSharedFile = async (request) => {
  const copy = request.clone();
  const value = (await request.formData()).get("shared_image");
  if (value instanceof File || typeof value !== "string") return value;

  const contentType = request.headers.get("Content-Type") || "";
  const boundary = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType);
  if (!boundary) return null;
  const delimiter = `--${boundary[1] || boundary[2]}`;
  const bytes = new Uint8Array(await copy.arrayBuffer());
  const binary = new TextDecoder("iso-8859-1").decode(bytes);
  let start = binary.indexOf(delimiter);

  while (start !== -1) {
    const headerStart = start + delimiter.length + 2;
    const headerEnd = binary.indexOf("\r\n\r\n", headerStart);
    if (headerEnd === -1) return null;
    const dataStart = headerEnd + 4;
    let next = binary.indexOf(`\r\n${delimiter}`, dataStart);
    while (next !== -1) {
      const suffix = binary.slice(next + 2 + delimiter.length, next + 4 + delimiter.length);
      if (suffix === "\r\n" || suffix === "--") break;
      next = binary.indexOf(`\r\n${delimiter}`, next + 2);
    }
    if (next === -1) return null;
    const headers = new TextDecoder().decode(bytes.subarray(headerStart, headerEnd));
    const disposition = /^Content-Disposition:[^\r\n]*/im.exec(headers)?.[0] || "";
    const name = /;\s*name="([^"]*)"/i.exec(disposition)?.[1];
    const filename = /;\s*filename="([^"]*)"/i.exec(disposition)?.[1];
    if (name === "shared_image" && filename !== undefined) {
      const type = /^Content-Type:\s*([^\r\n]+)/im.exec(headers)?.[1] || "application/octet-stream";
      return new File([bytes.subarray(dataStart, next)], filename, { type });
    }
    start = next + 2;
  }
  return null;
};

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
          const file = await readSharedFile(event.request);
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
