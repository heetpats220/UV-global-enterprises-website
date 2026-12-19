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

  const checkoutForm = document.getElementById("checkoutForm");
  if (checkoutForm) {
    initCheckoutPage(checkoutForm);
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

const CART_STORAGE_KEY = "uv_shop_cart";

/** Reads persisted cart items from localStorage. */
function loadShopCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Saves cart items to localStorage. */
function saveShopCart(cart) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

/** Formats an INR price value with two decimal places. */
function formatInr(amount) {
  return `₹${amount.toFixed(2)}`;
}

/** Creates a DOM row with quantity controls for cart/checkout item lists. */
function buildQtyControls(item, onUpdate) {
  const qtyBox = document.createElement("div");
  qtyBox.className = "qty-control";

  const decBtn = document.createElement("button");
  decBtn.type = "button";
  decBtn.textContent = "−";
  decBtn.setAttribute("aria-label", `Decrease quantity of ${item.name}`);
  decBtn.addEventListener("click", () => onUpdate(item.qty - 1));

  const qtyVal = document.createElement("span");
  qtyVal.textContent = String(item.qty);

  const incBtn = document.createElement("button");
  incBtn.type = "button";
  incBtn.textContent = "+";
  incBtn.setAttribute("aria-label", `Increase quantity of ${item.name}`);
  incBtn.addEventListener("click", () => onUpdate(item.qty + 1));

  qtyBox.append(decBtn, qtyVal, incBtn);
  return qtyBox;
}

/** Initializes shop cart state, drawer UI, and Checkout.html redirect. */
function initShopCart(shopCards, cartDrawer) {
  const cartBackdrop = document.getElementById("cartBackdrop");
  const openCartBtn = document.getElementById("openCartBtn");
  const closeCartBtn = document.getElementById("closeCartBtn");
  const cartCount = document.getElementById("cartCount");
  const cartItemsEl = document.getElementById("cartItems");
  const cartTotalEl = document.getElementById("cartTotal");
  const proceedCheckoutBtn = document.getElementById("proceedCheckoutBtn");
  const clearCartBtn = document.getElementById("clearCartBtn");

  let cart = loadShopCart();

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
    if (proceedCheckoutBtn) proceedCheckoutBtn.disabled = cart.length === 0;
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
      const qtyBox = buildQtyControls(item, (nextQty) => {
        if (nextQty > 0) {
          item.qty = nextQty;
        } else {
          cart = cart.filter((entry) => entry.id !== item.id);
        }
        saveShopCart(cart);
        renderCart();
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "cart-remove";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        cart = cart.filter((entry) => entry.id !== item.id);
        saveShopCart(cart);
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

      saveShopCart(cart);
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
      saveShopCart(cart);
      renderCart();
    });
  }

  if (proceedCheckoutBtn) {
    proceedCheckoutBtn.addEventListener("click", () => {
      if (!cart.length) return;
      window.location.href = "Checkout.html";
    });
  }

  renderCart();
}

/** Initializes Checkout.html summary rendering, quantity updates, and Razorpay checkout. */
function initCheckoutPage(checkoutForm) {
  const checkoutItemsEl = document.getElementById("checkoutItems");
  const checkoutItemCountEl = document.getElementById("checkoutItemCount");
  const checkoutSubtotalEl = document.getElementById("checkoutSubtotal");
  const checkoutTotalEl = document.getElementById("checkoutTotal");
  const payNowBtn = document.getElementById("payNowBtn");
  const checkoutStatus = document.getElementById("checkoutStatus");
  const paymentSuccessBox = document.getElementById("paymentSuccessBox");

  let cart = loadShopCart();

  const setStatus = (message, isError = false) => {
    if (!checkoutStatus) return;
    checkoutStatus.textContent = message;
    checkoutStatus.classList.toggle("is-error", isError);
  };

  const setSubmitting = (busy) => {
    if (!payNowBtn) return;
    payNowBtn.disabled = busy || cart.length === 0;
    payNowBtn.innerHTML = busy ? "Processing..." : "Pay Now <span>↗</span>";
  };

  const renderCheckout = () => {
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (checkoutItemCountEl) {
      checkoutItemCountEl.textContent = `${totalQty} ${totalQty === 1 ? "item" : "items"}`;
    }
    if (checkoutSubtotalEl) checkoutSubtotalEl.textContent = formatInr(totalAmount);
    if (checkoutTotalEl) checkoutTotalEl.textContent = formatInr(totalAmount);
    if (payNowBtn) payNowBtn.disabled = cart.length === 0;

    if (!checkoutItemsEl) return;
    if (!cart.length) {
      checkoutItemsEl.innerHTML =
        '<p class="cart-empty">Your cart is empty. <a class="text-link" href="shop.html">Browse Shop →</a></p>';
      return;
    }

    checkoutItemsEl.innerHTML = "";
    cart.forEach((item) => {
      const row = document.createElement("div");
      row.className = "checkout-item";

      const img = document.createElement("img");
      img.src = item.image;
      img.alt = item.name;

      const info = document.createElement("div");
      info.className = "checkout-item-info";
      const title = document.createElement("h4");
      title.textContent = item.name;
      const meta = document.createElement("span");
      meta.textContent = `${formatInr(item.price)} × ${item.qty}`;
      info.append(title, meta);

      const right = document.createElement("div");
      right.className = "checkout-item-right";
      const lineTotal = document.createElement("strong");
      lineTotal.textContent = formatInr(item.price * item.qty);
      const qtyBox = buildQtyControls(item, (nextQty) => {
        if (nextQty > 0) {
          item.qty = nextQty;
        } else {
          cart = cart.filter((entry) => entry.id !== item.id);
        }
        saveShopCart(cart);
        renderCheckout();
      });

      right.append(lineTotal, qtyBox);
      row.append(img, info, right);
      checkoutItemsEl.appendChild(row);
    });
  };

  checkoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!cart.length || !checkoutForm.reportValidity()) return;

    if (typeof Razorpay === "undefined") {
      setStatus("Razorpay checkout failed to load. Please check your internet connection.", true);
      return;
    }

    const data = new FormData(checkoutForm);
    const customer = {
      firstName: (data.get("firstName") || "").toString().trim(),
      lastName: (data.get("lastName") || "").toString().trim(),
      email: (data.get("email") || "").toString().trim(),
      mobile: (data.get("mobile") || "").toString().trim(),
      country: (data.get("country") || "India").toString().trim(),
      address: (data.get("address") || "").toString().trim(),
      city: (data.get("city") || "").toString().trim(),
      state: (data.get("state") || "").toString().trim(),
      pincode: (data.get("pincode") || "").toString().trim(),
    };

    if (paymentSuccessBox) paymentSuccessBox.hidden = true;
    setSubmitting(true);
    setStatus("Creating order with Razorpay...");

    try {
      const orderRes = await fetch("api/create-order.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((item) => ({ id: item.id, qty: item.qty })),
          customer,
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) {
        throw new Error(orderData.message || "Unable to create Razorpay order.");
      }

      setStatus("Opening Razorpay payment window...");
      const fullName = `${customer.firstName} ${customer.lastName}`.trim();

      const rzp = new Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || "INR",
        name: "UV Global Enterprises",
        description: `Order ${orderData.receipt}`,
        order_id: orderData.orderId,
        prefill: {
          name: fullName,
          email: customer.email,
          contact: customer.mobile,
        },
        notes: {
          customer_id: String(orderData.customerId),
          local_order_id: String(orderData.localOrderId),
        },
        theme: { color: "#193a2c" },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setStatus("Payment window closed. You can click Pay Now to try again.", true);
          },
        },
        handler: async (response) => {
          setStatus("Verifying payment...");
          try {
            const verifyRes = await fetch("api/verify-payment.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.message || "Payment verification failed.");
            }

            cart = [];
            saveShopCart(cart);
            renderCheckout();
            checkoutForm.reset();
            setStatus("");
            setSubmitting(false);

            if (paymentSuccessBox) {
              paymentSuccessBox.innerHTML = "";
              const heading = document.createElement("strong");
              heading.textContent = "Payment Successful — Order Confirmed";
              const details = document.createElement("div");
              details.textContent =
                `Payment ID: ${verifyData.paymentId} | Order ID: ${verifyData.orderId} | Customer ID: ${verifyData.customerId}`;
              paymentSuccessBox.append(heading, details);
              paymentSuccessBox.hidden = false;
            }
          } catch (verifyErr) {
            setSubmitting(false);
            setStatus(verifyErr.message || "Could not verify payment.", true);
          }
        },
      });

      rzp.on("payment.failed", async (failEvent) => {
        const reason = failEvent?.error?.description || "Payment failed.";
        try {
          await fetch("api/verify-payment.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: orderData.orderId,
              razorpay_payment_id: failEvent?.error?.metadata?.payment_id || "",
              status: "failed",
              error_reason: reason,
            }),
          });
        } catch {
          // Best-effort failure logging; user still sees the failure reason below.
        }
        setSubmitting(false);
        setStatus(`Payment failed: ${reason}`, true);
      });

      rzp.open();
    } catch (err) {
      setSubmitting(false);
      setStatus(err.message || "Failed to initiate payment.", true);
    }
  });

  renderCheckout();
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
