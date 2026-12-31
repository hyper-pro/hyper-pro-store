// Hyper Pro Store — Public Storefront Application (classic script — works on file:// & https://)
(function () {
  var db = window.HP_FIREBASE.db;
  var utils = window.HP_UTILS;
  var escapeHtml = utils.escapeHtml;
  var isSafeHttpUrl = utils.isSafeHttpUrl;
  var formatPrice = utils.formatPrice;
  var buildWhatsAppUrl = utils.buildWhatsAppUrl;
  var getTagClass = utils.getTagClass;
  var formatDescriptionHtml = utils.formatDescriptionHtml;
  var showToast = utils.showToast;

  var state = {
    products: [],
    settings: {
      storeName: "Hyper Pro",
      tagline: "",
      whatsappNumber: "",
      supportEmail: "",
      currencySymbol: "$",
      currencyCode: "USD"
    },
    category: "all",
    activeTag: "",
    search: "",
    sort: "featured",
    modalGallery: [],
    modalGalleryIndex: 0
  };

  // DOM References
  var productGrid = document.getElementById("productGrid");
  var resultCount = document.getElementById("resultCount");
  var tagFilterRow = document.getElementById("tagFilterRow");
  var searchInput = document.getElementById("searchInput");
  var sortSelect = document.getElementById("sortSelect");
  var categoryTabs = document.getElementById("categoryTabs");

  var modal = document.getElementById("productModal");
  var modalCloseBtn = document.getElementById("modalCloseBtn");
  var galleryStage = document.getElementById("galleryStage");
  var galleryMainImg = document.getElementById("galleryMainImg");
  var galleryPrevBtn = document.getElementById("galleryPrevBtn");
  var galleryNextBtn = document.getElementById("galleryNextBtn");
  var galleryThumbs = document.getElementById("galleryThumbs");

  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightboxImg");
  var lightboxCloseBtn = document.getElementById("lightboxCloseBtn");

  document.getElementById("footerYear").textContent = String(new Date().getFullYear());

  var ICONS = {
    whatsapp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>'
  };

  function getTimestampMillis(ts) {
    if (!ts) return 0;
    if (typeof ts.toMillis === "function") return ts.toMillis();
    if (typeof ts.seconds === "number") return ts.seconds * 1000;
    var d = new Date(ts).getTime();
    return Number.isFinite(d) ? d : 0;
  }

  function getEffectiveCurrency(product) {
    return (product && product.currency && product.currency.trim()) || state.settings.currencySymbol || "$";
  }

  function applyStoreSettings() {
    var s = state.settings;
    var storeName = s.storeName || "Hyper Pro";
    document.getElementById("brandStoreName").textContent = storeName;
    document.getElementById("footerStoreName").textContent = storeName;
    document.title = storeName + " — Precision Software & Digital Products";

    if (s.tagline) {
      document.getElementById("heroTagline").textContent = s.tagline;
    }

    var emailLink = document.getElementById("footerEmailLink");
    if (s.supportEmail) {
      emailLink.href = "mailto:" + s.supportEmail;
      emailLink.textContent = s.supportEmail;
      emailLink.style.display = "inline";
    } else {
      emailLink.style.display = "none";
    }
  }

  function updateStats() {
    var total = state.products.length;
    var freeCount = state.products.filter(function (p) { return p.isFree || Number(p.price) === 0; }).length;
    var featuredCount = state.products.filter(function (p) { return p.featured; }).length;

    document.getElementById("statTotal").textContent = String(total).padStart(2, "0");
    document.getElementById("statFree").textContent = String(freeCount).padStart(2, "0");
    document.getElementById("statTagged").textContent = String(featuredCount).padStart(2, "0");
  }

  function buildTagFilters() {
    var tagCounts = {};
    for (var i = 0; i < state.products.length; i++) {
      var tags = Array.isArray(state.products[i].tags) ? state.products[i].tags : [];
      for (var j = 0; j < tags.length; j++) {
        var t = String(tags[j] || "").trim();
        if (!t) continue;
        var lower = t.toLowerCase();
        if (!tagCounts[lower]) tagCounts[lower] = { key: lower, label: t, count: 0 };
        tagCounts[lower].count += 1;
      }
    }

    var keys = Object.keys(tagCounts);
    if (keys.length === 0) {
      tagFilterRow.innerHTML = "";
      return;
    }

    var items = keys
      .map(function (k) { return tagCounts[k]; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, 10);

    var buttons = [
      '<button type="button" class="tag-chip-btn ' + (state.activeTag === "" ? "is-active" : "") + '" data-tag="">All tags</button>'
    ];
    for (var m = 0; m < items.length; m++) {
      var active = state.activeTag === items[m].key ? "is-active" : "";
      buttons.push('<button type="button" class="tag-chip-btn ' + active + '" data-tag="' + escapeHtml(items[m].key) + '">' + escapeHtml(items[m].label) + "</button>");
    }

    tagFilterRow.innerHTML = buttons.join("");
  }

  function getFilteredProducts() {
    var q = state.search.trim().toLowerCase();
    var list = state.products.filter(function (p) {
      if (state.category !== "all" && String(p.category || "").toLowerCase() !== state.category.toLowerCase()) {
        return false;
      }
      if (state.activeTag) {
        var tags = (Array.isArray(p.tags) ? p.tags : []).map(function (t) { return String(t).trim().toLowerCase(); });
        if (tags.indexOf(state.activeTag) === -1) return false;
      }
      if (q) {
        var haystack = [
          p.productId, p.name, p.tagline, p.description, p.category, p.platform
        ].concat(Array.isArray(p.tags) ? p.tags : []).join(" ").toLowerCase();
        if (haystack.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (state.sort === "newest") {
      list.sort(function (a, b) { return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt); });
    } else if (state.sort === "price-asc") {
      list.sort(function (a, b) {
        return (a.isFree ? 0 : Number(a.price) || 0) - (b.isFree ? 0 : Number(b.price) || 0);
      });
    } else if (state.sort === "price-desc") {
      list.sort(function (a, b) {
        return (b.isFree ? 0 : Number(b.price) || 0) - (a.isFree ? 0 : Number(a.price) || 0);
      });
    } else {
      list.sort(function (a, b) {
        if (Boolean(b.featured) !== Boolean(a.featured)) {
          return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        }
        return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
      });
    }
    return list;
  }

  function handlePurchaseAction(product) {
    var isFree = Boolean(product.isFree) || Number(product.price) === 0;
    if (isFree) {
      if (isSafeHttpUrl(product.downloadUrl)) {
        window.open(product.downloadUrl.trim(), "_blank", "noopener,noreferrer");
      } else {
        showToast("Download link is not configured for this product yet.", "warning");
      }
      return;
    }

    var waUrl = buildWhatsAppUrl(state.settings.whatsappNumber, product, getEffectiveCurrency(product));
    if (!waUrl) {
      showToast("WhatsApp ordering is temporarily unavailable. Please try again later.", "warning");
      return;
    }
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  function renderActionButton(product, fullWidth) {
    var isFree = Boolean(product.isFree) || Number(product.price) === 0;
    var widthStyle = fullWidth ? 'style="width:100%;"' : "";
    var sizeClass = fullWidth ? "btn-lg" : "btn-sm";

    if (isFree) {
      if (isSafeHttpUrl(product.downloadUrl)) {
        return '<a href="' + escapeHtml(product.downloadUrl.trim()) + '" target="_blank" rel="noopener noreferrer" class="btn btn-primary ' + sizeClass + '" ' + widthStyle + ">" + ICONS.download + "<span>Download</span></a>";
      }
      return '<button type="button" class="btn btn-secondary ' + sizeClass + '" ' + widthStyle + ' data-action="buy" data-id="' + escapeHtml(product.id) + '">' + ICONS.download + "<span>Download</span></button>";
    }

    var waUrl = buildWhatsAppUrl(state.settings.whatsappNumber, product, getEffectiveCurrency(product));
    if (waUrl) {
      return '<a href="' + escapeHtml(waUrl) + '" target="_blank" rel="noopener noreferrer" class="btn ' + (fullWidth ? "btn-whatsapp" : "btn-primary") + " " + sizeClass + '" ' + widthStyle + ">" + (fullWidth ? ICONS.whatsapp : "") + "<span>" + (fullWidth ? "Purchase via WhatsApp" : "Purchase") + "</span></a>";
    }

    return '<button type="button" class="btn btn-primary ' + sizeClass + '" ' + widthStyle + ' data-action="buy" data-id="' + escapeHtml(product.id) + '"><span>Purchase</span></button>';
  }

  function getProductImages(product) {
    var urls = [];
    if (isSafeHttpUrl(product.coverImage)) {
      urls.push(product.coverImage.trim());
    }
    if (Array.isArray(product.gallery)) {
      for (var i = 0; i < product.gallery.length; i++) {
        var img = product.gallery[i];
        if (isSafeHttpUrl(img) && urls.indexOf(img.trim()) === -1) {
          urls.push(img.trim());
        }
      }
    }
    return urls;
  }

  function renderProducts() {
    var filtered = getFilteredProducts();
    resultCount.textContent = filtered.length + " " + (filtered.length === 1 ? "product" : "products");

    if (state.products.length === 0) {
      productGrid.innerHTML =
        '<div class="state-panel">' +
        '<div class="state-icon">' + ICONS.layers + "</div>" +
        "<h3>New releases coming soon</h3>" +
        "<p>Our product catalog is currently being updated. Check back shortly for the latest software tools and free utilities from Hyper Pro.</p>" +
        "</div>";
      return;
    }

    if (filtered.length === 0) {
      productGrid.innerHTML =
        '<div class="state-panel">' +
        "<h3>No matching releases</h3>" +
        "<p>Try clearing your search query or selecting a different category or tag.</p>" +
        '<button type="button" class="btn btn-secondary btn-sm" id="resetFiltersBtn">Reset Filters</button>' +
        "</div>";
      var resetBtn = document.getElementById("resetFiltersBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          state.category = "all";
          state.activeTag = "";
          state.search = "";
          searchInput.value = "";
          syncCategoryTabUI();
          buildTagFilters();
          renderProducts();
        });
      }
      return;
    }

    productGrid.innerHTML = filtered.map(function (p) {
      var isFree = Boolean(p.isFree) || Number(p.price) === 0;
      var currency = getEffectiveCurrency(p);
      var priceText = formatPrice(p.price, isFree, currency);
      var cover = isSafeHttpUrl(p.coverImage)
        ? p.coverImage
        : (Array.isArray(p.gallery) && isSafeHttpUrl(p.gallery[0]) ? p.gallery[0] : "");

      var galleryCount = getProductImages(p).length;
      var rawTags = Array.isArray(p.tags) ? p.tags.slice(0, 3) : [];
      var displayTags = rawTags.slice();
      if (isFree && !displayTags.some(function (t) { return String(t).toLowerCase() === "free"; })) {
        displayTags.unshift("Free");
      }

      var tagsHtml = displayTags.slice(0, 3).map(function (t) {
        return '<span class="tag ' + getTagClass(t) + '">' + escapeHtml(t) + "</span>";
      }).join("");

      var specsParts = [p.platform || "Cross-platform"];
      if (p.version) specsParts.push("v" + String(p.version).replace(/^v/i, ""));
      var specs = specsParts.join(" · ");

      return (
        '<article class="product-card" data-product-card="' + escapeHtml(p.id) + '">' +
        '<div class="card-media" data-action="open-modal" data-id="' + escapeHtml(p.id) + '" role="button" tabindex="0" aria-label="View details for ' + escapeHtml(p.name) + '">' +
        (cover
          ? '<img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(p.name) + '" loading="lazy" />'
          : '<div class="card-media-placeholder">' + ICONS.layers + "<span>" + escapeHtml(p.productId || "HYPER PRO") + "</span></div>") +
        (tagsHtml ? '<div class="card-tags-overlay">' + tagsHtml + "</div>" : "") +
        (galleryCount > 1 ? '<div class="card-gallery-count">' + ICONS.image + "<span>" + galleryCount + "</span></div>" : "") +
        "</div>" +
        '<div class="card-body">' +
        '<div class="card-meta-row">' +
        '<span class="card-id">' + escapeHtml(p.productId || "HP") + "</span>" +
        '<span class="card-category">' + escapeHtml(p.category || "Software") + "</span>" +
        "</div>" +
        '<h3 class="card-title" data-action="open-modal" data-id="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + "</h3>" +
        '<p class="card-tagline">' + escapeHtml(p.tagline || p.description || "") + "</p>" +
        '<div class="card-specs">' + escapeHtml(specs) + "</div>" +
        '<div class="card-footer">' +
        '<div class="card-price ' + (isFree ? "is-free" : "") + '">' + escapeHtml(priceText) + "</div>" +
        '<div class="card-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="open-modal" data-id="' + escapeHtml(p.id) + '">Details</button>' +
        renderActionButton(p, false) +
        "</div>" +
        "</div>" +
        "</div>" +
        "</article>"
      );
    }).join("");
  }

  function updateGalleryStage() {
    var imgs = state.modalGallery;
    if (!imgs.length) {
      galleryStage.style.display = "none";
      galleryThumbs.innerHTML = "";
      return;
    }

    galleryStage.style.display = "block";
    var current = imgs[state.modalGalleryIndex] || imgs[0];
    galleryMainImg.src = current;
    galleryMainImg.alt = document.getElementById("modalTitle").textContent + " screenshot " + (state.modalGalleryIndex + 1);

    var showNav = imgs.length > 1;
    galleryPrevBtn.hidden = !showNav;
    galleryNextBtn.hidden = !showNav;

    if (imgs.length > 1) {
      galleryThumbs.innerHTML = imgs.map(function (url, idx) {
        return '<button type="button" class="gallery-thumb ' + (idx === state.modalGalleryIndex ? "is-active" : "") + '" data-gallery-idx="' + idx + '" aria-label="View image ' + (idx + 1) + '"><img src="' + escapeHtml(url) + '" alt="Thumbnail ' + (idx + 1) + '" /></button>';
      }).join("");
    } else {
      galleryThumbs.innerHTML = "";
    }
  }

  function openProductModal(docId) {
    var product = state.products.find(function (p) { return p.id === docId; });
    if (!product) return;

    var isFree = Boolean(product.isFree) || Number(product.price) === 0;
    var currency = getEffectiveCurrency(product);

    document.getElementById("modalProductId").textContent = product.productId || "HP";
    document.getElementById("modalCategory").textContent = product.category || "Software";
    document.getElementById("modalTitle").textContent = product.name || "Untitled";
    document.getElementById("modalTagline").textContent = product.tagline || "";

    var priceEl = document.getElementById("modalPrice");
    priceEl.textContent = formatPrice(product.price, isFree, currency);
    priceEl.classList.toggle("is-free", isFree);

    document.getElementById("modalPriceNote").textContent = isFree
      ? "Opens download link in a new tab"
      : "Order sent via WhatsApp with Product ID";

    document.getElementById("metaId").textContent = product.productId || "—";
    document.getElementById("metaVersion").textContent = product.version || "1.0";
    document.getElementById("metaPlatform").textContent = product.platform || "Cross-platform";
    document.getElementById("metaCategory").textContent = product.category || "Software";

    var tags = Array.isArray(product.tags) ? product.tags.slice() : [];
    if (isFree && !tags.some(function (t) { return String(t).toLowerCase() === "free"; })) {
      tags.unshift("Free");
    }
    document.getElementById("modalTags").innerHTML = tags.map(function (t) {
      return '<span class="tag ' + getTagClass(t) + '">' + escapeHtml(t) + "</span>";
    }).join("");

    document.getElementById("modalDescription").innerHTML = formatDescriptionHtml(product.description);
    document.getElementById("modalActionContainer").innerHTML = renderActionButton(product, true);

    state.modalGallery = getProductImages(product);
    state.modalGalleryIndex = 0;
    updateGalleryStage();

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeProductModal() {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function openLightbox(src) {
    if (!src) return;
    lightboxImg.src = src;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
  }

  function syncCategoryTabUI() {
    categoryTabs.querySelectorAll(".filter-tab").forEach(function (btn) {
      var active = btn.dataset.category === state.category;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  // Event Listeners
  categoryTabs.addEventListener("click", function (e) {
    var btn = e.target.closest(".filter-tab");
    if (!btn) return;
    state.category = btn.dataset.category || "all";
    syncCategoryTabUI();
    renderProducts();
  });

  tagFilterRow.addEventListener("click", function (e) {
    var btn = e.target.closest(".tag-chip-btn");
    if (!btn) return;
    state.activeTag = btn.dataset.tag || "";
    buildTagFilters();
    renderProducts();
  });

  searchInput.addEventListener("input", function () {
    state.search = searchInput.value;
    renderProducts();
  });

  sortSelect.addEventListener("change", function () {
    state.sort = sortSelect.value;
    renderProducts();
  });

  productGrid.addEventListener("click", function (e) {
    var openBtn = e.target.closest('[data-action="open-modal"]');
    if (openBtn) {
      openProductModal(openBtn.dataset.id);
      return;
    }
    var buyBtn = e.target.closest('[data-action="buy"]');
    if (buyBtn) {
      var product = state.products.find(function (p) { return p.id === buyBtn.dataset.id; });
      if (product) handlePurchaseAction(product);
    }
  });

  productGrid.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var target = e.target.closest('[data-action="open-modal"]');
    if (target) {
      e.preventDefault();
      openProductModal(target.dataset.id);
    }
  });

  modal.addEventListener("click", function (e) {
    if (e.target === modal) {
      closeProductModal();
      return;
    }
    var buyBtn = e.target.closest('[data-action="buy"]');
    if (buyBtn) {
      var product = state.products.find(function (p) { return p.id === buyBtn.dataset.id; });
      if (product) handlePurchaseAction(product);
    }
    var thumb = e.target.closest(".gallery-thumb");
    if (thumb) {
      state.modalGalleryIndex = Number(thumb.dataset.galleryIdx) || 0;
      updateGalleryStage();
    }
  });

  modalCloseBtn.addEventListener("click", closeProductModal);

  galleryPrevBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    var len = state.modalGallery.length;
    if (len <= 1) return;
    state.modalGalleryIndex = (state.modalGalleryIndex - 1 + len) % len;
    updateGalleryStage();
  });

  galleryNextBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    var len = state.modalGallery.length;
    if (len <= 1) return;
    state.modalGalleryIndex = (state.modalGalleryIndex + 1) % len;
    updateGalleryStage();
  });

  galleryStage.addEventListener("click", function (e) {
    if (e.target.closest(".gallery-nav-btn")) return;
    if (state.modalGallery[state.modalGalleryIndex]) {
      openLightbox(state.modalGallery[state.modalGalleryIndex]);
    }
  });

  lightbox.addEventListener("click", function (e) {
    if (e.target === lightbox) closeLightbox();
  });
  lightboxCloseBtn.addEventListener("click", closeLightbox);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (lightbox.classList.contains("is-open")) closeLightbox();
      else if (modal.classList.contains("is-open")) closeProductModal();
    } else if (modal.classList.contains("is-open") && state.modalGallery.length > 1) {
      if (e.key === "ArrowLeft") {
        state.modalGalleryIndex = (state.modalGalleryIndex - 1 + state.modalGallery.length) % state.modalGallery.length;
        updateGalleryStage();
      } else if (e.key === "ArrowRight") {
        state.modalGalleryIndex = (state.modalGalleryIndex + 1) % state.modalGallery.length;
        updateGalleryStage();
      }
    }
  });

  async function loadStorefront() {
    try {
      var settingsSnap = await db.collection("settings").doc("store").get();
      if (settingsSnap.exists) {
        state.settings = Object.assign({}, state.settings, settingsSnap.data());
        applyStoreSettings();
      }
    } catch (err) {
      console.warn("Could not load store settings:", err.message);
    }

    try {
      var snap = await db.collection("products").where("status", "==", "published").get();
      state.products = snap.docs.map(function (d) {
        return Object.assign({ id: d.id }, d.data());
      });

      updateStats();
      buildTagFilters();
      renderProducts();
      document.getElementById("catalogSyncLabel").textContent = "Synced";
    } catch (err) {
      console.error("Error loading products:", err);
      document.getElementById("catalogSyncLabel").textContent = "Offline";
      resultCount.textContent = "0 products";
      productGrid.innerHTML =
        '<div class="state-panel">' +
        "<h3>Catalog temporarily unavailable</h3>" +
        "<p>Unable to load software releases right now. Please refresh the page or try again in a moment.</p>" +
        '<button type="button" class="btn btn-secondary btn-sm" onclick="location.reload()">Refresh Page</button>' +
        "</div>";
    }
  }

  loadStorefront();
})();
