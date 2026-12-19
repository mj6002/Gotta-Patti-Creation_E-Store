const form = document.querySelector("#idea-form-element");
const photoInput = document.querySelector("#idea-photos");
const preview = document.querySelector("#idea-preview");
const message = document.querySelector("#idea-message");
const fallbackPanel = document.querySelector("#idea-fallback");
const fallbackText = document.querySelector("#idea-message-copy");
const downloads = document.querySelector("#idea-downloads");
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxPhotoSize = 5 * 1024 * 1024;
const maxPhotoCount = 5;
let previewUrls = [];

function clearPreviews() {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls = [];
  preview.replaceChildren();
  downloads.replaceChildren();
}

function setMessage(text, isError) {
  message.textContent = text;
  message.classList.toggle("is-error", isError);
}

function selectedPhotos() {
  return [...photoInput.files];
}

photoInput.addEventListener("change", () => {
  clearPreviews();
  fallbackPanel.hidden = true;
  setMessage("", false);
  const files = selectedPhotos();
  if (files.length > maxPhotoCount) {
    photoInput.value = "";
    setMessage(`Choose no more than ${maxPhotoCount} reference photos.`, true);
    return;
  }
  const invalidFile = files.find((file) => !allowedTypes.includes(file.type) || file.size > maxPhotoSize);
  if (invalidFile) {
    photoInput.value = "";
    setMessage("Use JPG, PNG or WebP photos, each no larger than 5 MB.", true);
    return;
  }
  files.forEach((file) => {
    const url = URL.createObjectURL(file);
    previewUrls.push(url);
    const image = document.createElement("img");
    image.src = url;
    image.alt = `Preview: ${file.name}`;
    image.title = file.name;
    preview.append(image);
  });
  if (files.length) setMessage(`${files.length} reference ${files.length === 1 ? "photo" : "photos"} ready.`, false);
});

form.addEventListener("input", () => {
  fallbackPanel.hidden = true;
});

function buildRequest(formData) {
  const requestType = String(formData.get("requestType"));
  const product = String(formData.get("product") || "").trim();
  const details = String(formData.get("details") || "").trim();
  const contact = String(formData.get("contact") || "").trim();
  const lines = [
    "Hello Gotta Patti Creation, I have a custom design idea.",
    `Request: ${requestType}`,
    product ? `Product / collection: ${product}` : "",
    details ? `My idea: ${details}` : "I have attached reference photo(s) to explain my idea.",
    contact ? `My contact details: ${contact}` : ""
  ].filter(Boolean);
  return lines.join("\n");
}

function showFallback(request, files) {
  fallbackText.value = request;
  downloads.replaceChildren();
  files.forEach((file, index) => {
    const link = document.createElement("a");
    link.href = previewUrls[index];
    link.download = file.name;
    link.textContent = `Download ${file.name}`;
    downloads.append(link);
  });
  fallbackPanel.hidden = false;
  fallbackPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const files = selectedPhotos();
  const formData = new FormData(form);
  const details = String(formData.get("details") || "").trim();
  if (!details && files.length === 0) {
    setMessage("Add a short description or attach at least one reference photo.", true);
    form.elements.details.focus();
    return;
  }
  const request = buildRequest(formData);
  const canShareFiles = files.length === 0
    || (typeof navigator.canShare === "function" && navigator.canShare({ files }));
  if (typeof navigator.share === "function" && canShareFiles) {
    try {
      await navigator.share({
        title: "Custom idea for Gotta Patti Creation",
        text: request,
        ...(files.length ? { files } : {})
      });
      setMessage("Your share sheet opened. Choose Gotta Patti Creation to send your idea.", false);
      fallbackPanel.hidden = true;
    } catch (error) {
      if (error.name === "AbortError") {
        setMessage("Sharing was cancelled. Your idea has not been sent.", false);
        return;
      }
      console.error("Could not open the device share sheet.", error);
      showFallback(request, files);
      setMessage("Sharing is unavailable here. Use the copy and photo options below.", true);
    }
    return;
  }
  showFallback(request, files);
  setMessage("This browser cannot open a share sheet. Copy your request and attach the photos manually.", false);
});

document.querySelector("#copy-idea").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(fallbackText.value);
    setMessage("Request text copied. Paste it into your message to Gotta Patti Creation.", false);
  } catch (error) {
    fallbackText.focus();
    fallbackText.select();
    setMessage("Select the highlighted request text and copy it, then attach any photos.", false);
  }
});

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");
menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", isExpanded ? "Open menu" : "Close menu");
  mainNav.classList.toggle("is-open", !isExpanded);
});
mainNav.addEventListener("click", (event) => {
  if (!event.target.closest("a")) return;
  mainNav.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open menu");
});
document.querySelector("#year").textContent = new Date().getFullYear();
