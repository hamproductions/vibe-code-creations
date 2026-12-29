async function receiveSharedImage() {
  const url = new URL(window.location.href);
  const id = url.searchParams.get("share");
  if (!id || !("serviceWorker" in navigator)) return;

  const registration = await navigator.serviceWorker.ready;
  const response = await fetch(
    new URL(`shared-images/${encodeURIComponent(id)}`, registration.scope)
  );
  if (!response.ok) throw new Error(`Shared image load failed: ${response.status}`);
  const blob = await response.blob();
  const name = decodeURIComponent(response.headers.get("X-File-Name") || "image");
  const transfer = new DataTransfer();
  transfer.items.add(new File([blob], name, { type: blob.type }));
  const upload = document.getElementById("imageUpload");
  upload.files = transfer.files;
  upload.dispatchEvent(new Event("change", { bubbles: true }));
  url.searchParams.delete("share");
  window.history.replaceState(window.history.state, "", url);
}

const receive = () => {
  receiveSharedImage().catch((error) => {
    console.error("Shared image load failed: ", error);
  });
};

if (document.readyState === "complete") receive();
else window.addEventListener("load", receive, { once: true });
