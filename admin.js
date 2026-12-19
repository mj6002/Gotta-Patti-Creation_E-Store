const supabaseClient = window.GPC_SUPABASE_CLIENT;
const catalog = window.GPC_CATALOG || [];
const imageBucket = "gpc-product-images";
const maximumImageSize = 8 * 1024 * 1024;
const imageExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const loginPanel = document.querySelector("#login-panel");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const dashboard = document.querySelector("#dashboard");
const productList = document.querySelector("#product-list");
const productSearch = document.querySelector("#product-search");
const visibilityFilter = document.querySelector("#visibility-filter");
const catalogSetup = document.querySelector("#catalog-setup");
const setupMessage = document.querySelector("#setup-message");
const listMessage = document.querySelector("#list-message");
const emptyProducts = document.querySelector("#empty-products");
const productDialog = document.querySelector("#product-dialog");
const productForm = document.querySelector("#product-form");
const formMessage = document.querySelector("#form-message");
const imageInput = document.querySelector("#product-image");
const imagePreview = document.querySelector("#image-preview");
const adminToast = document.querySelector("#admin-toast");

let products = [];
let catalogInitialized = false;
let editingProduct = null;
let previewObjectUrl = null;
let activeUserId = null;
let toastTimer;

function setMessage(element, message, isError) {
  element.textContent = message || "";
  element.classList.toggle("is-error", Boolean(isError));
}

function showToast(message) {
  adminToast.textContent = message;
  adminToast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => adminToast.classList.remove("is-visible"), 2800);
}

function errorMessage(error) {
  return error && error.message ? error.message : "An unexpected error occurred. Please try again.";
}

function safeImageUrl(value) {
  const image = String(value || "");
  try {
    const url = new URL(image, window.location.href);
    if (url.protocol === "https:" || url.origin === window.location.origin) return image;
  } catch (error) {
    return "";
  }
  return "";
}

function formatPrice(price) {
  if (price === null || price === undefined || !Number.isFinite(Number(price))) return "Enquire";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(price));
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderProducts() {
  const query = productSearch.value.trim().toLocaleLowerCase();
  const visibility = visibilityFilter.value;
  const filteredProducts = products.filter((product) => {
    const matchesText = `${product.name} ${product.category} ${product.description}`.toLocaleLowerCase().includes(query);
    const matchesVisibility = visibility === "all"
      || (visibility === "published" && product.active)
      || (visibility === "hidden" && !product.active);
    return matchesText && matchesVisibility;
  });

  document.querySelector("#product-count").textContent = String(products.length);
  document.querySelector("#published-count").textContent = String(products.filter((product) => product.active).length);
  productList.replaceChildren(...filteredProducts.map((product) => {
    const row = makeElement("article", "product-row");
    row.setAttribute("role", "listitem");
    row.dataset.productId = product.id;

    const image = makeElement("img");
    image.src = safeImageUrl(product.image_url);
    image.alt = "";
    image.loading = "lazy";
    row.append(image);

    const details = makeElement("div");
    details.append(makeElement("h3", "", product.name));
    const meta = makeElement("div", "product-row-meta");
    meta.append(makeElement("span", "", product.category));
    meta.append(makeElement("span", `product-state${product.active ? "" : " is-hidden"}`, product.active ? "Published" : "Hidden"));
    if (product.stock !== null && product.stock !== undefined) {
      meta.append(makeElement("span", "", `${product.stock} in stock`));
    }
    details.append(meta);
    row.append(details);

    row.append(makeElement("strong", "product-row-price", formatPrice(product.price)));

    const actions = makeElement("div", "product-row-actions");
    const editButton = makeElement("button", "row-action", "Edit");
    editButton.type = "button";
    editButton.dataset.editProduct = product.id;
    editButton.setAttribute("aria-label", `Edit ${product.name}`);
    const deleteButton = makeElement("button", "row-action", "Delete");
    deleteButton.type = "button";
    deleteButton.dataset.deleteProduct = product.id;
    deleteButton.setAttribute("aria-label", `Delete ${product.name}`);
    actions.append(editButton, deleteButton);
    row.append(actions);
    return row;
  }));
  emptyProducts.hidden = filteredProducts.length > 0;
  emptyProducts.textContent = products.length ? "No products match this search." : "No products yet. Import your gallery or add a product.";
}

function renderCategoryOptions() {
  const categories = new Set([
    ...catalog.map((product) => product.category),
    ...products.map((product) => product.category),
  ]);
  const options = [...categories].sort((first, second) => first.localeCompare(second)).map((category) => {
    const option = makeElement("option");
    option.value = category;
    return option;
  });
  document.querySelector("#category-options").replaceChildren(...options);
}

async function loadDashboard() {
  const { data: isAdmin, error: authorizationError } = await supabaseClient.rpc("gpc_is_admin");
  if (authorizationError) throw authorizationError;
  if (!isAdmin) throw new Error("This account does not have administrator access. Sign out and use an authorized account.");

  const [productsResult, settingsResult] = await Promise.all([
    supabaseClient.from("products").select("*").order("updated_at", { ascending: false }).limit(2000),
    supabaseClient.from("store_settings").select("catalog_initialized").eq("id", "catalog").maybeSingle(),
  ]);
  if (productsResult.error) throw productsResult.error;
  if (settingsResult.error) throw settingsResult.error;

  products = productsResult.data || [];
  catalogInitialized = Boolean(settingsResult.data && settingsResult.data.catalog_initialized);
  catalogSetup.hidden = catalogInitialized;
  document.querySelector("#add-product").disabled = !catalogInitialized;
  if (!catalogInitialized && !setupMessage.textContent) {
    setMessage(setupMessage, "Import the gallery before adding products. This keeps the current storefront catalog available for you to manage.", false);
  }
  renderCategoryOptions();
  renderProducts();
}

function clearPreview() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
  imagePreview.replaceChildren();
}

function showImagePreview(source, alt) {
  clearPreview();
  if (!source) return;
  const image = makeElement("img");
  image.src = source;
  image.alt = alt || "Product photo preview";
  imagePreview.append(image);
}

function openEditor(product) {
  editingProduct = product || null;
  productForm.reset();
  setMessage(formMessage, "", false);
  document.querySelector("#product-dialog-title").textContent = product ? "Edit product" : "Add a product";
  document.querySelector("#product-name").value = product ? product.name : "";
  document.querySelector("#product-category").value = product ? product.category : "";
  document.querySelector("#product-price").value = product && product.price !== null ? product.price : "";
  document.querySelector("#product-stock").value = product && product.stock !== null ? product.stock : "";
  document.querySelector("#product-description").value = product ? product.description || "" : "";
  document.querySelector("#product-active").checked = product ? product.active : true;
  showImagePreview(product ? safeImageUrl(product.image_url) : "", product ? product.name : "");
  productDialog.showModal();
  document.querySelector("#product-name").focus();
}

function selectedImage() {
  const file = imageInput.files && imageInput.files[0];
  if (!file) return null;
  if (!Object.prototype.hasOwnProperty.call(imageExtensions, file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > maximumImageSize) {
    throw new Error("The image must be 8 MB or smaller.");
  }
  return file;
}

async function uploadImage(file, productId) {
  const extension = imageExtensions[file.type];
  const objectPath = `${productId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabaseClient.storage.from(imageBucket).upload(objectPath, file, {
    cacheControl: "3600",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return {
    objectPath,
    publicUrl: supabaseClient.storage.from(imageBucket).getPublicUrl(objectPath).data.publicUrl,
  };
}

async function saveProduct(event) {
  event.preventDefault();
  if (!productForm.reportValidity()) return;

  const saveButton = productForm.querySelector('button[type="submit"]');
  const originalLabel = saveButton.textContent;
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  setMessage(formMessage, "", false);

  let uploadedPath = null;
  let didSave = false;
  try {
    const imageFile = selectedImage();
    const id = editingProduct ? editingProduct.id : crypto.randomUUID();
    const priceValue = document.querySelector("#product-price").value.trim();
    const stockValue = document.querySelector("#product-stock").value.trim();
    const product = {
      id,
      name: document.querySelector("#product-name").value.trim(),
      category: document.querySelector("#product-category").value.trim(),
      description: document.querySelector("#product-description").value.trim(),
      price: priceValue === "" ? null : Number(priceValue),
      stock: stockValue === "" ? null : Number(stockValue),
      active: document.querySelector("#product-active").checked,
      image_url: editingProduct ? editingProduct.image_url : "",
    };

    if (imageFile) {
      const upload = await uploadImage(imageFile, id);
      uploadedPath = upload.objectPath;
      product.image_url = upload.publicUrl;
    }
    if (!product.image_url) throw new Error("Choose a product photo before saving.");

    const { error } = await supabaseClient.from("products").upsert(product);
    if (error) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabaseClient.storage.from(imageBucket).remove([uploadedPath]);
        if (cleanupError) console.error("Could not remove the unused uploaded image.", cleanupError);
      }
      throw error;
    }
    didSave = true;
    await loadDashboard();
    productDialog.close();
    showToast(editingProduct ? "Product updated." : "Product added.");
  } catch (error) {
    console.error("Could not save product.", error);
    setMessage(formMessage, didSave
      ? `Product saved, but the dashboard could not refresh: ${errorMessage(error)}`
      : errorMessage(error), true);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = originalLabel;
  }
}

async function importCatalog() {
  const importButton = document.querySelector("#sync-catalog");
  importButton.disabled = true;
  setMessage(setupMessage, `Importing ${catalog.length} gallery products. Existing product details will be preserved.`, false);
  try {
    const records = catalog.map((product) => ({
      id: product.id,
      name: product.name,
      description: "",
      category: product.category,
      price: null,
      stock: null,
      image_url: product.image,
      active: true,
    }));
    const { error: importError } = await supabaseClient.from("products").upsert(records, {
      onConflict: "id",
      ignoreDuplicates: true,
    });
    if (importError) throw importError;

    const { error: settingsError } = await supabaseClient.from("store_settings").upsert({
      id: "catalog",
      catalog_initialized: true,
    });
    if (settingsError) throw settingsError;

    setMessage(setupMessage, "Gallery imported. You can now edit prices and product details.", false);
    await loadDashboard();
  } catch (error) {
    console.error("Could not import the existing image catalog.", error);
    setMessage(setupMessage, errorMessage(error), true);
  } finally {
    importButton.disabled = false;
  }
}

async function deleteProduct(product) {
  if (!window.confirm(`Delete "${product.name}" from the catalog? This cannot be undone.`)) return;
  try {
    const { error } = await supabaseClient.from("products").delete().eq("id", product.id);
    if (error) throw error;
    await loadDashboard();
    showToast("Product deleted.");
  } catch (error) {
    console.error("Could not delete product.", error);
    setMessage(listMessage, errorMessage(error), true);
  }
}

async function applySession(session) {
  const user = session && session.user;
  if (!user) {
    activeUserId = null;
    loginPanel.hidden = false;
    dashboard.hidden = true;
    document.querySelector("#sign-out").hidden = true;
    return;
  }
  if (activeUserId === user.id && !dashboard.hidden) return;

  activeUserId = user.id;
  loginPanel.hidden = true;
  dashboard.hidden = false;
  document.querySelector("#sign-out").hidden = false;
  try {
    await loadDashboard();
  } catch (error) {
    console.error("Could not load the admin dashboard.", error);
    setMessage(listMessage, `Could not load products: ${errorMessage(error)}`, true);
  }
}

document.querySelector("#add-product").addEventListener("click", () => openEditor(null));
document.querySelector("#sync-catalog").addEventListener("click", importCatalog);
productSearch.addEventListener("input", renderProducts);
visibilityFilter.addEventListener("change", renderProducts);
productForm.addEventListener("submit", saveProduct);

productList.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) {
    const product = products.find((entry) => entry.id === editButton.dataset.editProduct);
    if (product) openEditor(product);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-product]");
  if (deleteButton) {
    const product = products.find((entry) => entry.id === deleteButton.dataset.deleteProduct);
    if (product) deleteProduct(product);
  }
});

document.querySelector("#close-dialog").addEventListener("click", () => productDialog.close());
document.querySelector("#cancel-dialog").addEventListener("click", () => productDialog.close());
productDialog.addEventListener("close", () => {
  productForm.reset();
  clearPreview();
  editingProduct = null;
});

imageInput.addEventListener("change", () => {
  const file = imageInput.files && imageInput.files[0];
  if (!file) {
    showImagePreview(editingProduct ? safeImageUrl(editingProduct.image_url) : "", editingProduct ? editingProduct.name : "");
    return;
  }
  try {
    selectedImage();
    const nextObjectUrl = URL.createObjectURL(file);
    showImagePreview(nextObjectUrl, file.name);
    previewObjectUrl = nextObjectUrl;
  } catch (error) {
    imageInput.value = "";
    setMessage(formMessage, errorMessage(error), true);
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) {
    setMessage(loginMessage, "Add your Supabase project URL and public key in supabase-config.js, then reload this page.", true);
    return;
  }
  const submitButton = loginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  setMessage(loginMessage, "Signing in...", false);
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: document.querySelector("#login-email").value.trim(),
      password: document.querySelector("#login-password").value,
    });
    if (error) throw error;
    setMessage(loginMessage, data.user ? "Signed in. Loading your products..." : "Signed in.", false);
    await applySession(data.session);
  } catch (error) {
    console.error("Admin sign-in failed.", error);
    setMessage(loginMessage, errorMessage(error), true);
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector("#sign-out").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    setMessage(loginMessage, "You have signed out.", false);
  } catch (error) {
    console.error("Could not sign out.", error);
    setMessage(listMessage, errorMessage(error), true);
  } finally {
    button.disabled = false;
  }
});

if (!supabaseClient) {
  const message = window.GPC_SUPABASE_CONFIGURED
    ? "The Supabase client library did not load. Check your internet connection and reload."
    : "Add your Supabase project URL and public key in supabase-config.js to enable sign-in.";
  setMessage(loginMessage, message, true);
  loginForm.querySelector('button[type="submit"]').disabled = true;
} else {
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => {
      applySession(session).catch((error) => {
        console.error("Could not restore the admin session.", error);
        setMessage(listMessage, errorMessage(error), true);
      });
    }, 0);
  });

  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    return applySession(data.session);
  }).catch((error) => {
    console.error("Could not restore the admin session.", error);
    setMessage(loginMessage, errorMessage(error), true);
  });
}