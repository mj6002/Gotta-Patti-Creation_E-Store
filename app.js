const catalogProducts = window.GPC_CATALOG || [];
let products = [...catalogProducts];
const pageSize = 24;

const productGrid = document.querySelector("#product-grid");
const searchInput = document.querySelector("#search-input");
const filterList = document.querySelector(".filter-list");
const countLabel = document.querySelector(".result-count");
const noResults = document.querySelector(".no-results");
const bagDrawer = document.querySelector(".bag-drawer");
const backdrop = document.querySelector(".drawer-backdrop");
const toast = document.querySelector(".toast");
const bagItemsElement = document.querySelector(".bag-items");
const bagEmpty = document.querySelector(".bag-empty");
const drawerFooter = document.querySelector(".drawer-footer");
const bagCount = document.querySelector(".bag-count");
const drawerCount = document.querySelector(".drawer-count");
const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

let activeFilter = "All";
let visibleCount = pageSize;
let cart = loadCart();
let toastTimer;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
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
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(price));
}

function addCategoryFilters() {
  const knownCategories = new Set([...filterList.querySelectorAll(".filter-chip")].map((button) => button.dataset.filter));
  [...new Set(products.map((product) => product.category))].forEach((category) => {
    if (!knownCategories.has(category)) {
      const button = document.createElement("button");
      button.className = "filter-chip";
      button.type = "button";
      button.dataset.filter = category;
      button.textContent = category;
      filterList.append(button);
    }
  });
}

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("gpc-bag") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((entry) => products.some((product) => product.id === entry.id)
      && Number.isInteger(entry.quantity) && entry.quantity > 0);
  } catch (error) {
    console.warn("Could not restore the saved shopping bag.", error);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem("gpc-bag", JSON.stringify(cart));
  } catch (error) {
    console.warn("Could not save the shopping bag in this browser.", error);
    showToast("Your bag is available for this visit, but could not be saved.");
  }
}

function renderProducts() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const matchingProducts = products.filter((product) => {
    const matchesCategory = activeFilter === "All" || product.category === activeFilter;
    const matchesQuery = `${product.name} ${product.category}`.toLocaleLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });
  const visibleProducts = matchingProducts.slice(0, visibleCount);

  productGrid.innerHTML = visibleProducts.map((product) => {
    const name = escapeHtml(product.name);
    const category = escapeHtml(product.category);
    const id = escapeHtml(product.id);
    const image = escapeHtml(safeImageUrl(product.image));
    const label = escapeHtml(product.label || "Handcrafted piece");
    const unavailable = product.stock === 0;
    return `
    <article class="product-card">
      <div class="product-photo">
        <img src="${image}" alt="${name}" loading="lazy">
        <span class="product-label">${unavailable ? "Out of stock" : label}</span>
        <button class="product-add" type="button" data-add="${id}" aria-label="Add ${name} to your bag"${unavailable ? " disabled" : ""}>+</button>
      </div>
      <div class="product-info">
        <div>
          <h3 class="product-title">${name}</h3>
          <p class="product-category">${category}</p>
        </div>
        <p class="product-price">${escapeHtml(formatPrice(product.price))}</p>
      </div>
    </article>
  `;
  }).join("");

  countLabel.textContent = `${matchingProducts.length} ${matchingProducts.length === 1 ? "piece" : "pieces"}`;
  noResults.hidden = matchingProducts.length > 0;
  document.querySelector("#load-more").hidden = visibleProducts.length >= matchingProducts.length;
}

function updateBag() {
  const quantity = cart.reduce((total, item) => total + item.quantity, 0);
  bagCount.textContent = quantity;
  drawerCount.textContent = `(${quantity})`;
  bagEmpty.hidden = cart.length > 0;
  drawerFooter.hidden = cart.length === 0;
  bagItemsElement.innerHTML = cart.map((item) => {
    const product = products.find((entry) => entry.id === item.id);
    if (!product) return "";
    const name = escapeHtml(product.name);
    const category = escapeHtml(product.category);
    const id = escapeHtml(product.id);
    const image = escapeHtml(safeImageUrl(product.image));
    const price = escapeHtml(formatPrice(product.price));
    return `
      <article class="bag-item">
        <img src="${image}" alt="">
        <div>
          <h3>${name}</h3>
          <p>${category} · ${price}</p>
          <div class="quantity-control" aria-label="${name} quantity">
            <button type="button" data-quantity="${id}" data-change="-1" aria-label="Remove one ${name}">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-quantity="${id}" data-change="1" aria-label="Add one ${name}">+</button>
          </div>
        </div>
        <button class="remove-item" type="button" data-remove="${id}" aria-label="Remove ${name} from your bag">×</button>
      </article>
    `;
  }).join("");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function openBag() {
  bagDrawer.classList.add("is-open");
  bagDrawer.setAttribute("aria-hidden", "false");
  backdrop.hidden = false;
  document.body.classList.add("drawer-open");
  document.querySelector(".drawer-close").focus();
}

function closeBag() {
  bagDrawer.classList.remove("is-open");
  bagDrawer.setAttribute("aria-hidden", "true");
  backdrop.hidden = true;
  document.body.classList.remove("drawer-open");
}

function changeQuantity(id, amount) {
  const item = cart.find((entry) => entry.id === id);
  if (!item) return;
  const product = products.find((entry) => entry.id === id);
  if (amount > 0 && product && product.stock !== null && product.stock !== undefined && item.quantity >= product.stock) {
    showToast(`Only ${product.stock} available`);
    return;
  }
  item.quantity += amount;
  if (item.quantity <= 0) cart = cart.filter((entry) => entry.id !== id);
  saveCart();
  updateBag();
}

filterList.addEventListener("click", (event) => {
  const button = event.target.closest(".filter-chip");
  if (!button) return;
  activeFilter = button.dataset.filter;
  visibleCount = pageSize;
  filterList.querySelectorAll(".filter-chip").forEach((filter) => filter.classList.toggle("is-active", filter === button));
  renderProducts();
});

document.querySelectorAll(".collection-card").forEach((card) => {
  card.addEventListener("click", () => {
    const filter = [...filterList.querySelectorAll(".filter-chip")].find((button) => button.dataset.filter === card.dataset.collection);
    if (filter) filter.click();
  });
});

searchInput.addEventListener("input", () => {
  visibleCount = pageSize;
  renderProducts();
});

document.querySelector("#load-more").addEventListener("click", () => {
  visibleCount += pageSize;
  renderProducts();
});

productGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-add]");
  if (!button) return;
  const id = button.dataset.add;
  const product = products.find((entry) => entry.id === id);
  if (!product || product.stock === 0) return;
  const item = cart.find((entry) => entry.id === id);
  if (item && product.stock !== null && product.stock !== undefined && item.quantity >= product.stock) {
    showToast(`Only ${product.stock} available`);
    return;
  }
  if (item) item.quantity += 1;
  else cart.push({ id, quantity: 1 });
  saveCart();
  updateBag();
  showToast("Added to your bag");
});

bagItemsElement.addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  if (quantityButton) {
    changeQuantity(quantityButton.dataset.quantity, Number(quantityButton.dataset.change));
    return;
  }
  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) {
    cart = cart.filter((item) => item.id !== removeButton.dataset.remove);
    saveCart();
    updateBag();
  }
});

document.querySelector(".bag-button").addEventListener("click", openBag);
document.querySelector(".drawer-close").addEventListener("click", closeBag);
backdrop.addEventListener("click", closeBag);
document.querySelector(".continue-shopping").addEventListener("click", () => {
  closeBag();
  document.querySelector("#shop").scrollIntoView({ behavior: "smooth" });
});

document.querySelector(".enquiry-button").addEventListener("click", () => {
  const lines = cart.map((item) => {
    const product = products.find((entry) => entry.id === item.id);
    return product ? `• ${product.name} (${product.category}) × ${item.quantity} — ${formatPrice(product.price)}` : "";
  }).filter(Boolean);
  const message = `Hello! I would like to enquire about these Gotta Patti Creation pieces:\n${lines.join("\n")}\nPlease share availability and pricing.`;
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
});

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", isExpanded ? "Open menu" : "Close menu");
  mainNav.classList.toggle("is-open", !isExpanded);
});

mainNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && bagDrawer.classList.contains("is-open")) closeBag();
  if (event.key === "Escape" && mainNav.classList.contains("is-open")) {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();

async function loadStoreProducts() {
  const client = window.GPC_SUPABASE_CLIENT;
  if (!client) {
    renderProducts();
    updateBag();
    return;
  }

  try {
    const [productsResult, settingsResult] = await Promise.all([
      client.from("products").select("id,name,description,category,price,stock,image_url,active,created_at").eq("active", true).order("created_at", { ascending: false }),
      client.from("store_settings").select("catalog_initialized").eq("id", "catalog").maybeSingle(),
    ]);
    if (productsResult.error) throw productsResult.error;
    if (settingsResult.error) throw settingsResult.error;

    const managedProducts = (productsResult.data || []).map((product) => ({
      ...product,
      image: safeImageUrl(product.image_url),
      label: "Handcrafted piece",
    }));

    if (settingsResult.data && settingsResult.data.catalog_initialized) {
      products = managedProducts;
    } else {
      const mergedProducts = new Map(catalogProducts.map((product) => [product.id, product]));
      managedProducts.forEach((product) => mergedProducts.set(product.id, { ...mergedProducts.get(product.id), ...product }));
      products = [...mergedProducts.values()];
    }

    const availableIds = new Set(products.map((product) => product.id));
    cart = cart.filter((item) => availableIds.has(item.id));
    addCategoryFilters();
  } catch (error) {
    console.error("Could not load the live product catalog.", error);
    document.querySelector(".catalog-note").textContent = "Live prices could not be loaded. Please enquire for current pricing and availability.";
  }

  renderProducts();
  updateBag();
}

loadStoreProducts();
