// Shared navigation and enquiry interactions for UV Global Enterprises.
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const isOpen = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
    });
    nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }));
  }

  // Product category links can prefill the enquiry form.
  const params = new URLSearchParams(window.location.search);
  const product = params.get("product");
  const productField = document.getElementById("productField");
  if (product && productField) productField.value = product;

  const messageField = document.querySelector('#enquiryForm textarea[name="message"]');
  if (product && messageField && !messageField.value) {
    messageField.value = `I want to learn more about ${product}`;
  }

  const form = document.getElementById("enquiryForm");
  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const name = (data.get("name") || "").toString().trim();
      const email = (data.get("email") || "").toString().trim();
      const phone = (data.get("phone") || "").toString().trim() || "Not provided";
      const item = (data.get("product") || "").toString().trim() || "General enquiry";
      const message = (data.get("message") || "").toString().trim();
      const text = encodeURIComponent(
        `Hello UV Global Enterprises,\n\n*Product Enquiry*\nName: ${name}\nNumber: ${phone}\nEmail: ${email}\nProduct: ${item}\n\nMessage:\n${message}`
      );
      const whatsappUrl = `https://wa.me/917389125368?text=${text}`;
      const status = document.getElementById("formStatus");
      if (status) status.textContent = "Opening WhatsApp with your enquiry details...";
      const popup = window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      if (!popup) window.location.href = whatsappUrl;
    });
  }

  const shopCards = document.querySelectorAll(".shop-card");
  const cartDrawer = document.getElementById("cartDrawer");
  if (shopCards.length && cartDrawer) {
    initShopCart(shopCards, cartDrawer);
  }

  const loginModal = document.getElementById("loginModal");
  if (loginModal) {
    initShopAuth(loginModal);
  }
});

const categoryGrid = document.querySelector(".category-grid");
const nextBtn = document.querySelector(".carousel-btn.next");
const prevBtn = document.querySelector(".carousel-btn.prev");

if (categoryGrid && nextBtn && prevBtn) {
  nextBtn.addEventListener("click", () => {
    const card = categoryGrid.querySelector(".category-card");
    const gap = parseFloat(getComputedStyle(categoryGrid).gap);

    categoryGrid.scrollBy({
      left: card.offsetWidth + gap,
      behavior: "smooth"
    });
  });

  prevBtn.addEventListener("click", () => {
    const card = categoryGrid.querySelector(".category-card");
    const gap = parseFloat(getComputedStyle(categoryGrid).gap);

    categoryGrid.scrollBy({
      left: -(card.offsetWidth + gap),
      behavior: "smooth"
    });
  });
}

/** Initializes shop cart state, drawer UI, and WhatsApp order checkout. */
function initShopCart(shopCards, cartDrawer) {
  const CART_KEY = "uv_shop_cart";
  const cartBackdrop = document.getElementById("cartBackdrop");
  const openCartBtn = document.getElementById("openCartBtn");
  const closeCartBtn = document.getElementById("closeCartBtn");
  const cartCount = document.getElementById("cartCount");
  const cartItemsEl = document.getElementById("cartItems");
  const cartTotalEl = document.getElementById("cartTotal");
  const whatsappOrderBtn = document.getElementById("whatsappOrderBtn");
  const clearCartBtn = document.getElementById("clearCartBtn");

  let cart = [];
  try {
    cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(cart)) cart = [];
  } catch {
    cart = [];
  }

  const saveCart = () => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  };

  const formatInr = (amount) => `₹${amount.toFixed(2)}`;

  const openCart = () => {
    cartDrawer.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
    if (cartBackdrop) cartBackdrop.hidden = false;
  };

  const closeCart = () => {
    cartDrawer.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
    if (cartBackdrop) cartBackdrop.hidden = true;
  };

  const renderCart = () => {
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (cartCount) cartCount.textContent = String(totalQty);
    if (cartTotalEl) cartTotalEl.textContent = formatInr(totalAmount);
    if (whatsappOrderBtn) whatsappOrderBtn.disabled = cart.length === 0;
    if (clearCartBtn) clearCartBtn.hidden = cart.length === 0;

    if (!cartItemsEl) return;
    if (!cart.length) {
      cartItemsEl.innerHTML = '<p class="cart-empty">Your cart is empty. Add products from the shop to get started.</p>';
      return;
    }

    cartItemsEl.innerHTML = "";
    cart.forEach((item) => {
      const row = document.createElement("div");
      row.className = "cart-item";

      const img = document.createElement("img");
      img.src = item.image;
      img.alt = item.name;

      const meta = document.createElement("div");
      meta.className = "cart-item-meta";
      const title = document.createElement("h4");
      title.textContent = item.name;
      const price = document.createElement("span");
      price.textContent = formatInr(item.price);
      meta.append(title, price);

      const actions = document.createElement("div");
      actions.className = "cart-item-actions";
      const qtyBox = document.createElement("div");
      qtyBox.className = "qty-control";

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.textContent = "−";
      decBtn.setAttribute("aria-label", `Decrease quantity of ${item.name}`);
      decBtn.addEventListener("click", () => {
        if (item.qty > 1) {
          item.qty -= 1;
        } else {
          cart = cart.filter((entry) => entry.id !== item.id);
        }
        saveCart();
        renderCart();
      });

      const qtyVal = document.createElement("span");
      qtyVal.textContent = String(item.qty);

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.textContent = "+";
      incBtn.setAttribute("aria-label", `Increase quantity of ${item.name}`);
      incBtn.addEventListener("click", () => {
        item.qty += 1;
        saveCart();
        renderCart();
      });

      qtyBox.append(decBtn, qtyVal, incBtn);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "cart-remove";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        cart = cart.filter((entry) => entry.id !== item.id);
        saveCart();
        renderCart();
      });

      actions.append(qtyBox, removeBtn);
      row.append(img, meta, actions);
      cartItemsEl.appendChild(row);
    });
  };

  shopCards.forEach((card) => {
    const addBtn = card.querySelector(".add-to-cart-btn");
    if (!addBtn) return;

    addBtn.addEventListener("click", () => {
      const id = card.dataset.id || "";
      const name = card.querySelector("h3")?.textContent?.trim() || "Product";
      const priceText = card.querySelector(".product-price")?.textContent || "0";
      const price = parseFloat(priceText.replace(/[^0-9.]/g, "")) || 0;
      const image = card.querySelector(".product-image img")?.getAttribute("src") || "";

      const existing = cart.find((item) => item.id === id);
      if (existing) {
        existing.qty += 1;
      } else {
        cart.push({ id, name, price, image, qty: 1 });
      }

      saveCart();
      renderCart();

      addBtn.classList.add("is-added");
      addBtn.innerHTML = "Added ✓";
      setTimeout(() => {
        addBtn.classList.remove("is-added");
        addBtn.innerHTML = "Add to Cart <span>+</span>";
      }, 1100);
    });
  });

  if (openCartBtn) openCartBtn.addEventListener("click", openCart);
  if (closeCartBtn) closeCartBtn.addEventListener("click", closeCart);
  if (cartBackdrop) cartBackdrop.addEventListener("click", closeCart);

  if (clearCartBtn) {
    clearCartBtn.addEventListener("click", () => {
      cart = [];
      saveCart();
      renderCart();
    });
  }

  if (whatsappOrderBtn) {
    whatsappOrderBtn.addEventListener("click", () => {
      if (!cart.length) return;
      const lines = cart.map(
        (item, index) => `${index + 1}. ${item.name} × ${item.qty} (${formatInr(item.price * item.qty)})`
      );
      const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
      const text = encodeURIComponent(
        `Hello UV Global Enterprises,\n\n*Shop Order Enquiry*\n${lines.join("\n")}\n\nEstimated Total: ${formatInr(total)}`
      );
      const url = `https://wa.me/917389125368?text=${text}`;
      const popup = window.open(url, "_blank", "noopener,noreferrer");
      if (!popup) window.location.href = url;
    });
  }

  renderCart();
}

/** Initializes the shop hero login modal and persisted customer session UI. */
function initShopAuth(loginModal) {
  const USER_KEY = "uv_shop_user";
  const loginBackdrop = document.getElementById("loginBackdrop");
  const openLoginBtn = document.getElementById("openLoginBtn");
  const closeLoginBtn = document.getElementById("closeLoginBtn");
  const shopUserPill = document.getElementById("shopUserPill");
  const shopUserName = document.getElementById("shopUserName");
  const shopLogoutBtn = document.getElementById("shopLogoutBtn");
  const loginForm = document.getElementById("shopLoginForm");
  const loginStatus = document.getElementById("loginStatus");

  const getSavedUser = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(USER_KEY) || "null");
      return parsed && parsed.email ? parsed : null;
    } catch {
      return null;
    }
  };

  const renderUserState = () => {
    const user = getSavedUser();
    if (user) {
      if (openLoginBtn) openLoginBtn.hidden = true;
      if (shopUserPill) shopUserPill.hidden = false;
      if (shopUserName) shopUserName.textContent = `Hi, ${user.name || user.email}`;
    } else {
      if (openLoginBtn) openLoginBtn.hidden = false;
      if (shopUserPill) shopUserPill.hidden = true;
      if (shopUserName) shopUserName.textContent = "";
    }
  };

  const openLogin = () => {
    loginModal.hidden = false;
    if (loginBackdrop) loginBackdrop.hidden = false;
    if (loginStatus) loginStatus.textContent = "";
    loginForm?.querySelector("input")?.focus();
  };

  const closeLogin = () => {
    loginModal.hidden = true;
    if (loginBackdrop) loginBackdrop.hidden = true;
  };

  if (openLoginBtn) openLoginBtn.addEventListener("click", openLogin);
  if (closeLoginBtn) closeLoginBtn.addEventListener("click", closeLogin);
  if (loginBackdrop) loginBackdrop.addEventListener("click", closeLogin);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !loginModal.hidden) closeLogin();
  });

  if (loginForm) {
    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!loginForm.reportValidity()) return;
      const data = new FormData(loginForm);
      const name = (data.get("name") || "").toString().trim();
      const email = (data.get("email") || "").toString().trim();

      localStorage.setItem(USER_KEY, JSON.stringify({ name, email }));
      renderUserState();
      if (loginStatus) loginStatus.textContent = `Signed in as ${name || email}.`;
      loginForm.reset();
      setTimeout(closeLogin, 650);
    });
  }

  if (shopLogoutBtn) {
    shopLogoutBtn.addEventListener("click", () => {
      localStorage.removeItem(USER_KEY);
      renderUserState();
    });
  }

  renderUserState();
}
