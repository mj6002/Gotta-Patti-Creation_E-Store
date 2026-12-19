const products = window.GPC_CATALOG || [];
const pageSize = 24;

const productGrid = document.querySelector("#product-grid");
const searchInput = document.querySelector("#search-input");
const filterButtons = [...document.querySelectorAll(".filter-chip")];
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

  productGrid.innerHTML = visibleProducts.map((product) => `
    <article class="product-card">
      <div class="product-photo">
        <img src="${product.image}" alt="${product.name}" loading="lazy">
        <span class="product-label">${product.label}</span>
        <button class="product-add" type="button" data-add="${product.id}" aria-label="Add ${product.name} to your bag">+</button>
      </div>
      <div class="product-info">
        <div>
          <h3 class="product-title">${product.name}</h3>
          <p class="product-category">${product.category}</p>
        </div>
        <p class="product-price">Enquire</p>
      </div>
    </article>
  `).join("");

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
    return `
      <article class="bag-item">
        <img src="${product.image}" alt="">
        <div>
          <h3>${product.name}</h3>
          <p>${product.category} · Price on enquiry</p>
          <div class="quantity-control" aria-label="${product.name} quantity">
            <button type="button" data-quantity="${product.id}" data-change="-1" aria-label="Remove one ${product.name}">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-quantity="${product.id}" data-change="1" aria-label="Add one ${product.name}">+</button>
          </div>
        </div>
        <button class="remove-item" type="button" data-remove="${product.id}" aria-label="Remove ${product.name} from your bag">×</button>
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
  item.quantity += amount;
  if (item.quantity <= 0) cart = cart.filter((entry) => entry.id !== id);
  saveCart();
  updateBag();
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    visibleCount = pageSize;
    filterButtons.forEach((filter) => filter.classList.toggle("is-active", filter === button));
    renderProducts();
  });
});

document.querySelectorAll(".collection-card").forEach((card) => {
  card.addEventListener("click", () => {
    const filter = filterButtons.find((button) => button.dataset.filter === card.dataset.collection);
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
  const item = cart.find((entry) => entry.id === id);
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
    return product ? `• ${product.name} (${product.category}) × ${item.quantity}` : "";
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
renderProducts();
updateBag();
