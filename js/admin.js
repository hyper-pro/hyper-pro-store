// Hyper Pro Store — Admin Console Controller (classic script — works on file://, localhost & GitHub Pages)
(function () {
  var db = window.HP_FIREBASE.db;
  var FieldValue = window.HP_FIREBASE.FieldValue;
  var utils = window.HP_UTILS;
  var gh = window.HP_GITHUB;

  var escapeHtml = utils.escapeHtml;
  var formatPrice = utils.formatPrice;
  var generateNextProductId = utils.generateNextProductId;
  var getTagClass = utils.getTagClass;
  var isSafeHttpUrl = utils.isSafeHttpUrl;
  var normalizeRepoString = utils.normalizeRepoString;
  var showToast = utils.showToast;

  var GITHUB_STORAGE_KEY = "hyper_pro_github_config_v1";

  var state = {
    products: [],
    editingDocId: null,
    tags: [],
    gallery: [],
    storeSettings: {
      storeName: "Hyper Pro",
      tagline: "",
      whatsappNumber: "",
      supportEmail: "",
      currencySymbol: "$",
      currencyCode: "USD"
    },
    githubConfig: {
      repo: "",
      branch: "main",
      folder: "assets/products",
      token: ""
    }
  };

  var adminNotice = document.getElementById("adminNotice");

  function switchView(viewName) {
    document.querySelectorAll(".view-panel").forEach(function (el) {
      el.classList.toggle("is-active", el.id === "view-" + viewName);
    });
    document.querySelectorAll(".admin-tab").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.dataset.view === viewName);
    });
  }

  document.querySelectorAll(".admin-tab").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var view = btn.dataset.view;
      if (view === "editor" && !state.editingDocId) {
        resetProductForm();
      }
      switchView(view);
    });
  });

  function showPermissionNotice(msg) {
    adminNotice.innerHTML = msg;
    adminNotice.hidden = false;
  }

  // ==========================================================================
  // Products Management
  // ==========================================================================
  async function loadProducts() {
    var tbody = document.getElementById("adminProductsTbody");
    try {
      var snap = await db.collection("products").get();
      state.products = snap.docs
        .map(function (d) { return Object.assign({ id: d.id }, d.data()); })
        .sort(function (a, b) {
          var ta = a.createdAt && typeof a.createdAt.toMillis === "function" ? a.createdAt.toMillis() : 0;
          var tb = b.createdAt && typeof b.createdAt.toMillis === "function" ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      updateKPIs();
      renderProductsTable();
    } catch (err) {
      console.error("Failed to load products:", err);
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:32px; color:#b42318;">Permission denied or Firestore error: ' + escapeHtml(err.message) + "</td></tr>";
      if (err.code === "permission-denied") {
        showPermissionNotice(
          "<strong>Firestore rules need updating.</strong> Paste and publish the updated <code>firestore.rules</code> file in Firebase Console &rarr; Firestore Database &rarr; Rules."
        );
      }
    }
  }

  function updateKPIs() {
    var total = state.products.length;
    var published = state.products.filter(function (p) { return p.status === "published"; }).length;
    var free = state.products.filter(function (p) { return p.isFree || Number(p.price) === 0; }).length;
    var paid = total - free;

    document.getElementById("kpiTotal").textContent = String(total);
    document.getElementById("kpiPublished").textContent = String(published);
    document.getElementById("kpiPaid").textContent = String(paid);
    document.getElementById("kpiFree").textContent = String(free);
  }

  function renderProductsTable() {
    var q = document.getElementById("adminSearchInput").value.trim().toLowerCase();
    var tbody = document.getElementById("adminProductsTbody");

    var filtered = state.products.filter(function (p) {
      if (!q) return true;
      return [p.productId, p.name, p.category].concat(p.tags || []).join(" ").toLowerCase().indexOf(q) !== -1;
    });

    document.getElementById("adminTableCount").textContent = filtered.length + " " + (filtered.length === 1 ? "item" : "items");

    if (filtered.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6" style="text-align:center; padding:40px; color:var(--ink-muted);">' +
        (state.products.length === 0
          ? 'No products yet. Click "+ New Product" or "Add Sample Products" to start.'
          : "No products match your search.") +
        "</td></tr>";
      return;
    }

    tbody.innerHTML = filtered.map(function (p) {
      var isFree = Boolean(p.isFree) || Number(p.price) === 0;
      var currency = p.currency || state.storeSettings.currencySymbol || "$";
      var priceText = formatPrice(p.price, isFree, currency);
      var thumb = isSafeHttpUrl(p.coverImage) ? p.coverImage : ((p.gallery && p.gallery[0]) || "");
      var tagsHtml = (Array.isArray(p.tags) ? p.tags : []).slice(0, 3).map(function (t) {
        return '<span class="tag ' + getTagClass(t) + '">' + escapeHtml(t) + "</span>";
      }).join("");

      return (
        "<tr>" +
        '<td><div class="table-product">' +
        (thumb
          ? '<img class="table-thumb" src="' + escapeHtml(thumb) + '" alt="" loading="lazy" />'
          : '<div class="table-thumb" style="display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:9px;color:var(--ink-muted);">NO IMG</div>') +
        "<div>" +
        '<div class="table-product-name">' + escapeHtml(p.name) + "</div>" +
        '<div class="table-product-id">' + escapeHtml(p.productId) + (p.featured ? " · Featured" : "") + "</div>" +
        "</div></div></td>" +
        "<td>" + escapeHtml(p.category || "—") + "</td>" +
        '<td><div class="table-tags">' + (tagsHtml || '<span style="color:var(--ink-muted);font-size:12px;">—</span>') + "</div></td>" +
        '<td style="font-family:var(--font-mono);font-weight:600;color:' + (isFree ? "var(--free)" : "var(--ink)") + ';">' + escapeHtml(priceText) + "</td>" +
        '<td><span class="status-pill ' + (p.status === "published" ? "status-published" : "status-draft") + '">' + (p.status === "published" ? "Published" : "Draft") + "</span></td>" +
        '<td><div class="row-actions">' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="' + escapeHtml(p.id) + '">Edit</button>' +
        '<button type="button" class="btn btn-danger-ghost btn-sm" data-action="delete" data-id="' + escapeHtml(p.id) + '">Delete</button>' +
        "</div></td>" +
        "</tr>"
      );
    }).join("");
  }

  document.getElementById("adminSearchInput").addEventListener("input", renderProductsTable);

  document.getElementById("adminProductsTbody").addEventListener("click", async function (e) {
    var editBtn = e.target.closest('[data-action="edit"]');
    if (editBtn) {
      openEditProduct(editBtn.dataset.id);
      return;
    }
    var delBtn = e.target.closest('[data-action="delete"]');
    if (delBtn) {
      var prod = state.products.find(function (p) { return p.id === delBtn.dataset.id; });
      if (!prod) return;
      if (!window.confirm('Delete "' + prod.name + '" (' + prod.productId + ")? This cannot be undone.")) return;
      try {
        await db.collection("products").doc(prod.id).delete();
        showToast("Product removed", "success");
        await loadProducts();
      } catch (err) {
        showToast(err.message || "Failed to delete product.", "error");
      }
    }
  });

  // ==========================================================================
  // Product Editor
  // ==========================================================================
  var prodIsFree = document.getElementById("prodIsFree");
  var paidPriceFields = document.getElementById("paidPriceFields");
  var freeLinkBox = document.getElementById("freeLinkBox");
  var prodPrice = document.getElementById("prodPrice");
  var prodDownloadUrl = document.getElementById("prodDownloadUrl");
  var prodCoverUrl = document.getElementById("prodCoverUrl");
  var coverPreview = document.getElementById("coverPreview");
  var coverPreviewImg = document.getElementById("coverPreviewImg");

  function syncFreeUI() {
    var isFree = prodIsFree.checked;
    paidPriceFields.style.display = isFree ? "none" : "grid";
    freeLinkBox.classList.toggle("is-visible", isFree);
    if (isFree) prodPrice.value = "0";
  }

  prodIsFree.addEventListener("change", syncFreeUI);

  function syncCoverPreview() {
    var url = prodCoverUrl.value.trim();
    if (isSafeHttpUrl(url)) {
      coverPreviewImg.src = url;
      coverPreview.classList.add("is-visible");
    } else {
      coverPreviewImg.src = "";
      coverPreview.classList.remove("is-visible");
    }
  }

  prodCoverUrl.addEventListener("input", syncCoverPreview);
  document.getElementById("removeCoverBtn").addEventListener("click", function () {
    prodCoverUrl.value = "";
    syncCoverPreview();
  });

  function renderSelectedTags() {
    var container = document.getElementById("selectedTagsList");
    if (state.tags.length === 0) {
      container.innerHTML = '<span class="field-hint">No tags added yet.</span>';
      return;
    }
    container.innerHTML = state.tags.map(function (tag, idx) {
      return '<span class="tag ' + getTagClass(tag) + ' tag-removable">' + escapeHtml(tag) +
        '<button type="button" data-remove-tag="' + idx + '" aria-label="Remove ' + escapeHtml(tag) + '">&times;</button></span>';
    }).join("");
  }

  function addTag(raw) {
    var cleaned = String(raw || "").trim().slice(0, 30);
    if (!cleaned) return;
    if (state.tags.length >= 10) {
      showToast("Maximum 10 tags per product.", "warning");
      return;
    }
    if (state.tags.some(function (t) { return t.toLowerCase() === cleaned.toLowerCase(); })) return;
    state.tags.push(cleaned);
    renderSelectedTags();
  }

  document.getElementById("tagPresetRow").addEventListener("click", function (e) {
    var btn = e.target.closest(".tag-preset-btn");
    if (btn) addTag(btn.dataset.preset);
  });

  document.getElementById("addCustomTagBtn").addEventListener("click", function () {
    var input = document.getElementById("customTagInput");
    addTag(input.value);
    input.value = "";
  });

  document.getElementById("customTagInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag(e.target.value);
      e.target.value = "";
    }
  });

  document.getElementById("selectedTagsList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove-tag]");
    if (!btn) return;
    state.tags.splice(Number(btn.dataset.removeTag), 1);
    renderSelectedTags();
  });

  function renderGalleryGrid() {
    var grid = document.getElementById("galleryAdminGrid");
    if (state.gallery.length === 0) {
      grid.innerHTML = "";
      return;
    }
    grid.innerHTML = state.gallery.map(function (url, idx) {
      return (
        '<div class="gallery-admin-item">' +
        '<img src="' + escapeHtml(url) + '" alt="Gallery ' + (idx + 1) + '" />' +
        '<div class="gallery-item-actions">' +
        '<button type="button" class="mini-action-btn" data-set-cover="' + idx + '" title="Use as cover">Cover</button>' +
        '<button type="button" class="mini-action-btn danger" data-remove-gallery="' + idx + '" title="Remove">&times;</button>' +
        "</div></div>"
      );
    }).join("");
  }

  document.getElementById("galleryAdminGrid").addEventListener("click", function (e) {
    var remBtn = e.target.closest("[data-remove-gallery]");
    if (remBtn) {
      state.gallery.splice(Number(remBtn.dataset.removeGallery), 1);
      renderGalleryGrid();
      return;
    }
    var coverBtn = e.target.closest("[data-set-cover]");
    if (coverBtn) {
      var url = state.gallery[Number(coverBtn.dataset.setCover)];
      if (url) {
        prodCoverUrl.value = url;
        syncCoverPreview();
        showToast("Cover photo updated", "info");
      }
    }
  });

  document.getElementById("addGalleryUrlBtn").addEventListener("click", function () {
    var input = document.getElementById("galleryUrlInput");
    var url = input.value.trim();
    if (!isSafeHttpUrl(url)) {
      showToast("Enter a valid https:// or http:// image URL.", "warning");
      return;
    }
    if (state.gallery.length >= 20) {
      showToast("Maximum 20 gallery images allowed.", "warning");
      return;
    }
    if (state.gallery.indexOf(url) === -1) {
      state.gallery.push(url);
      renderGalleryGrid();
    }
    input.value = "";
  });

  function wireDropzone(zoneId, inputId, onFiles) {
    var zone = document.getElementById(zoneId);
    var input = document.getElementById(inputId);

    zone.addEventListener("click", function () { input.click(); });
    zone.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        input.click();
      }
    });
    zone.addEventListener("dragover", function (e) {
      e.preventDefault();
      zone.classList.add("is-dragover");
    });
    zone.addEventListener("dragleave", function () { zone.classList.remove("is-dragover"); });
    zone.addEventListener("drop", function (e) {
      e.preventDefault();
      zone.classList.remove("is-dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        onFiles(Array.from(e.dataTransfer.files));
      }
    });
    input.addEventListener("change", function () {
      if (input.files && input.files.length) {
        onFiles(Array.from(input.files));
        input.value = "";
      }
    });
  }

  wireDropzone("coverDropzone", "coverFileInput", async function (files) {
    var file = files[0];
    if (!file) return;
    var statusEl = document.getElementById("coverUploadStatus");
    statusEl.textContent = 'Uploading "' + file.name + '" to GitHub...';
    try {
      var slug = document.getElementById("prodProductId").value.trim() || "cover";
      var result = await gh.uploadImageToGitHub(file, state.githubConfig, slug);
      prodCoverUrl.value = result.url;
      syncCoverPreview();
      statusEl.textContent = "Uploaded: " + result.path;
      showToast("Cover photo uploaded to GitHub", "success");
    } catch (err) {
      statusEl.textContent = "Error: " + err.message;
      showToast(err.message, "error");
    }
  });

  wireDropzone("galleryDropzone", "galleryFileInput", async function (files) {
    var statusEl = document.getElementById("galleryUploadStatus");
    var slug = document.getElementById("prodProductId").value.trim() || "gallery";
    var uploaded = 0;

    for (var i = 0; i < files.length; i++) {
      if (state.gallery.length >= 20) {
        showToast("Reached max 20 gallery images.", "warning");
        break;
      }
      var file = files[i];
      statusEl.textContent = "Uploading " + (i + 1) + "/" + files.length + ': "' + file.name + '"...';
      try {
        var result = await gh.uploadImageToGitHub(file, state.githubConfig, slug);
        state.gallery.push(result.url);
        renderGalleryGrid();
        uploaded += 1;
      } catch (err) {
        statusEl.textContent = 'Error on "' + file.name + '": ' + err.message;
        showToast(err.message, "error");
        return;
      }
    }

    statusEl.textContent = uploaded > 0 ? "Uploaded " + uploaded + " image(s) to GitHub." : "";
    if (uploaded > 0) showToast("Uploaded " + uploaded + " gallery image(s)", "success");
  });

  function resetProductForm() {
    state.editingDocId = null;
    state.tags = [];
    state.gallery = [];

    document.getElementById("productForm").reset();
    document.getElementById("prodProductId").value = generateNextProductId(state.products);
    document.getElementById("prodStatus").value = "published";
    document.getElementById("prodVersion").value = "1.0.0";
    document.getElementById("coverUploadStatus").textContent = "";
    document.getElementById("galleryUploadStatus").textContent = "";
    document.getElementById("editorHeading").textContent = "Add New Product";
    document.getElementById("editorSubheading").textContent = "Fill out the details below. Photos upload directly to your GitHub repository.";
    document.getElementById("editorNavTab").textContent = "Add Product";

    syncFreeUI();
    syncCoverPreview();
    renderSelectedTags();
    renderGalleryGrid();
  }

  function openEditProduct(docId) {
    var prod = state.products.find(function (p) { return p.id === docId; });
    if (!prod) return;

    state.editingDocId = prod.id;
    state.tags = Array.isArray(prod.tags) ? prod.tags.slice() : [];
    state.gallery = Array.isArray(prod.gallery) ? prod.gallery.slice() : [];

    document.getElementById("prodProductId").value = prod.productId || "";
    document.getElementById("prodName").value = prod.name || "";
    document.getElementById("prodTagline").value = prod.tagline || "";
    document.getElementById("prodDescription").value = prod.description || "";
    document.getElementById("prodCategory").value = prod.category || "Desktop";
    document.getElementById("prodVersion").value = prod.version || "";
    document.getElementById("prodPlatform").value = prod.platform || "";
    document.getElementById("prodIsFree").checked = Boolean(prod.isFree);
    document.getElementById("prodPrice").value = prod.isFree ? "0" : (prod.price !== undefined ? prod.price : "");
    document.getElementById("prodCurrency").value = prod.currency || "";
    document.getElementById("prodDownloadUrl").value = prod.downloadUrl || "";
    document.getElementById("prodCoverUrl").value = prod.coverImage || "";
    document.getElementById("prodStatus").value = prod.status || "published";
    document.getElementById("prodFeatured").checked = Boolean(prod.featured);
    document.getElementById("coverUploadStatus").textContent = "";
    document.getElementById("galleryUploadStatus").textContent = "";

    document.getElementById("editorHeading").textContent = "Edit " + prod.name;
    document.getElementById("editorSubheading").textContent = "Product ID: " + prod.productId;
    document.getElementById("editorNavTab").textContent = "Edit Product";

    syncFreeUI();
    syncCoverPreview();
    renderSelectedTags();
    renderGalleryGrid();
    switchView("editor");
  }

  document.getElementById("newProductBtn").addEventListener("click", function () {
    resetProductForm();
    switchView("editor");
  });
  document.getElementById("cancelEditBtn").addEventListener("click", function () {
    resetProductForm();
    switchView("products");
  });
  document.getElementById("cancelEditBtn2").addEventListener("click", function () {
    resetProductForm();
    switchView("products");
  });

  document.getElementById("productForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var isFree = prodIsFree.checked;
    var priceVal = isFree ? 0 : Number(prodPrice.value);
    var downloadUrl = isFree ? prodDownloadUrl.value.trim() : "";
    var coverImage = prodCoverUrl.value.trim();

    if (!isFree && (!Number.isFinite(priceVal) || priceVal < 0)) {
      showToast("Enter a valid non-negative price.", "warning");
      return;
    }
    if (isFree && !isSafeHttpUrl(downloadUrl)) {
      showToast("Free products require a valid https:// or http:// download link.", "warning");
      return;
    }
    if (coverImage && !isSafeHttpUrl(coverImage)) {
      showToast("Cover image URL must start with https:// or http://.", "warning");
      return;
    }

    var payload = {
      productId: document.getElementById("prodProductId").value.trim(),
      name: document.getElementById("prodName").value.trim(),
      tagline: document.getElementById("prodTagline").value.trim(),
      description: document.getElementById("prodDescription").value.trim(),
      category: document.getElementById("prodCategory").value,
      price: priceVal,
      currency: document.getElementById("prodCurrency").value.trim(),
      isFree: isFree,
      downloadUrl: downloadUrl,
      tags: state.tags.slice(0, 10),
      coverImage: coverImage,
      gallery: state.gallery.filter(isSafeHttpUrl).slice(0, 20),
      version: document.getElementById("prodVersion").value.trim(),
      platform: document.getElementById("prodPlatform").value.trim(),
      featured: document.getElementById("prodFeatured").checked,
      status: document.getElementById("prodStatus").value,
      updatedAt: FieldValue.serverTimestamp()
    };

    var btn = document.getElementById("saveProductBtn");
    btn.disabled = true;
    btn.textContent = "Saving...";

    try {
      if (state.editingDocId) {
        await db.collection("products").doc(state.editingDocId).update(payload);
        showToast("Product updated", "success");
      } else {
        payload.createdAt = FieldValue.serverTimestamp();
        await db.collection("products").add(payload);
        showToast("Product published", "success");
      }
      resetProductForm();
      await loadProducts();
      switchView("products");
    } catch (err) {
      console.error("Save error:", err);
      showToast(err.message || "Failed to save product.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Save Product";
    }
  });

  document.getElementById("seedSamplesBtn").addEventListener("click", async function () {
    if (!window.confirm("Add 4 sample Hyper Pro products to Firestore so you can preview the store immediately?")) return;

    var samples = [
      {
        productId: "HP-001", name: "Hyper Desk Studio",
        tagline: "Focused project workspace with local-first notes, tasks, and build timers.",
        description: "Hyper Desk Studio keeps engineering teams focused in a single distraction-free desktop application.\n\nIncludes instant keyboard navigation, encrypted local storage, smart sprint boards, and native dark/light modes.",
        category: "Desktop", price: 39, currency: "", isFree: false, downloadUrl: "",
        tags: ["Epic", "Pro"], coverImage: "", gallery: [], version: "2.4.0",
        platform: "Windows · macOS", featured: true, status: "published"
      },
      {
        productId: "HP-002", name: "Pulse API Monitor",
        tagline: "Lightweight endpoint uptime watcher and latency visualizer for indie teams.",
        description: "Monitor REST and GraphQL services in real time without heavy enterprise setup.\n\nFeatures multi-region checks, webhook alerts, response diffs, and exportable SLA reports.",
        category: "Web App", price: 24, currency: "", isFree: false, downloadUrl: "",
        tags: ["Limited", "New"], coverImage: "", gallery: [], version: "1.8.2",
        platform: "Web · Self-hosted", featured: true, status: "published"
      },
      {
        productId: "HP-003", name: "Hyper Icon Pack Core",
        tagline: "320 crisp geometric UI icons designed on a 24px grid for modern software.",
        description: "Free forever for personal and commercial software projects.\n\nIncludes SVG, React components, and Figma source library with consistent 1.75px stroke weight.",
        category: "Developer Kit", price: 0, currency: "", isFree: true, downloadUrl: "https://github.com",
        tags: ["Free", "Best Seller"], coverImage: "", gallery: [], version: "3.0.0",
        platform: "SVG · Figma · React", featured: false, status: "published"
      },
      {
        productId: "HP-004", name: "SnapDiff CLI",
        tagline: "Zero-config visual regression checks directly inside your terminal workflow.",
        description: "Compare UI screenshots across branches with sub-pixel precision before shipping to production.\n\nBuilt for fast CI runs and zero external runtime dependencies.",
        category: "Plugin", price: 19, currency: "", isFree: false, downloadUrl: "",
        tags: ["Limited"], coverImage: "", gallery: [], version: "1.2.0",
        platform: "macOS · Linux · Windows", featured: false, status: "published"
      }
    ];

    var btn = document.getElementById("seedSamplesBtn");
    btn.disabled = true;
    btn.textContent = "Adding...";
    try {
      for (var i = 0; i < samples.length; i++) {
        var s = Object.assign({}, samples[i], {
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
        await db.collection("products").add(s);
      }
      showToast("Added 4 sample products", "success");
      await loadProducts();
    } catch (err) {
      showToast(err.message || "Failed to add sample products.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Add Sample Products";
    }
  });

  // ==========================================================================
  // Settings Management
  // ==========================================================================
  async function loadStoreSettings() {
    try {
      var snap = await db.collection("settings").doc("store").get();
      if (snap.exists) {
        state.storeSettings = Object.assign({}, state.storeSettings, snap.data());
      }
    } catch (err) {
      console.warn("Store settings load error:", err.message);
    }

    document.getElementById("setStoreName").value = state.storeSettings.storeName || "Hyper Pro";
    document.getElementById("setTagline").value = state.storeSettings.tagline || "";
    document.getElementById("setWhatsapp").value = state.storeSettings.whatsappNumber || "";
    document.getElementById("setCurrencySymbol").value = state.storeSettings.currencySymbol || "$";
    document.getElementById("setCurrencyCode").value = state.storeSettings.currencyCode || "USD";
    document.getElementById("setSupportEmail").value = state.storeSettings.supportEmail || "";
    updateWaPreviewHint();
  }

  function updateWaPreviewHint() {
    var digits = document.getElementById("setWhatsapp").value.replace(/[^\d]/g, "");
    var hint = document.getElementById("waPreviewHint");
    hint.textContent = digits
      ? "Checkout link preview: https://wa.me/" + digits
      : "Example: 94771234567 (digits only, with country code)";
  }

  document.getElementById("setWhatsapp").addEventListener("input", updateWaPreviewHint);

  document.getElementById("storeSettingsForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var payload = {
      storeName: document.getElementById("setStoreName").value.trim() || "Hyper Pro",
      tagline: document.getElementById("setTagline").value.trim(),
      whatsappNumber: document.getElementById("setWhatsapp").value.replace(/[^\d]/g, ""),
      currencySymbol: document.getElementById("setCurrencySymbol").value.trim() || "$",
      currencyCode: document.getElementById("setCurrencyCode").value.trim() || "USD",
      supportEmail: document.getElementById("setSupportEmail").value.trim(),
      updatedAt: FieldValue.serverTimestamp()
    };

    var btn = document.getElementById("saveStoreSettingsBtn");
    btn.disabled = true;
    btn.textContent = "Saving...";
    try {
      await db.collection("settings").doc("store").set(payload);
      state.storeSettings = Object.assign({}, payload);
      renderProductsTable();
      showToast("Store & WhatsApp settings saved", "success");
    } catch (err) {
      showToast(err.message || "Failed to save store settings.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Save Store Settings";
    }
  });

  async function loadGitHubSettings() {
    try {
      var raw = localStorage.getItem(GITHUB_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state.githubConfig = Object.assign({}, state.githubConfig, parsed);
        }
      }
    } catch (err) {
      console.warn("GitHub localStorage load error:", err.message);
    }

    try {
      var snap = await db.collection("admin_secrets").doc("github").get();
      if (snap.exists) {
        var data = snap.data();
        state.githubConfig = {
          repo: data.repo || state.githubConfig.repo || "",
          branch: data.branch || state.githubConfig.branch || "main",
          folder: data.folder || state.githubConfig.folder || "assets/products",
          token: data.token || state.githubConfig.token || ""
        };
        try {
          localStorage.setItem(GITHUB_STORAGE_KEY, JSON.stringify(state.githubConfig));
        } catch (e) {}
      }
    } catch (err) {
      console.warn("GitHub Firestore load error:", err.message);
    }

    document.getElementById("ghRepo").value = state.githubConfig.repo || "";
    document.getElementById("ghBranch").value = state.githubConfig.branch || "main";
    document.getElementById("ghFolder").value = state.githubConfig.folder || "assets/products";
    document.getElementById("ghToken").value = state.githubConfig.token || "";
  }

  document.getElementById("toggleTokenVisBtn").addEventListener("click", function () {
    var input = document.getElementById("ghToken");
    var btn = document.getElementById("toggleTokenVisBtn");
    var isPwd = input.type === "password";
    input.type = isPwd ? "text" : "password";
    btn.textContent = isPwd ? "Hide" : "Show";
  });

  document.getElementById("testGithubBtn").addEventListener("click", async function () {
    var statusEl = document.getElementById("githubConnectionStatus");
    statusEl.className = "connection-status is-visible";
    statusEl.textContent = "Testing connection to GitHub...";

    var config = {
      repo: normalizeRepoString(document.getElementById("ghRepo").value),
      branch: document.getElementById("ghBranch").value.trim() || "main",
      folder: document.getElementById("ghFolder").value.trim(),
      token: document.getElementById("ghToken").value.trim()
    };

    try {
      var info = await gh.testGitHubConnection(config);
      statusEl.className = "connection-status is-visible ok";
      statusEl.textContent = "Connected to " + info.fullName + " (" + (info.private ? "Private" : "Public") + ") · Write permission: " + (info.canPush ? "OK" : "Missing");
    } catch (err) {
      statusEl.className = "connection-status is-visible err";
      statusEl.textContent = err.message;
    }
  });

  document.getElementById("githubSettingsForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var payload = {
      repo: normalizeRepoString(document.getElementById("ghRepo").value),
      branch: document.getElementById("ghBranch").value.trim() || "main",
      folder: document.getElementById("ghFolder").value.trim().replace(/^\/+|\/+$/g, "") || "assets/products",
      token: document.getElementById("ghToken").value.trim()
    };

    try {
      localStorage.setItem(GITHUB_STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {}
    state.githubConfig = Object.assign({}, payload);

    var btn = document.getElementById("saveGithubSettingsBtn");
    btn.disabled = true;
    btn.textContent = "Saving...";

    try {
      await db.collection("admin_secrets").doc("github").set(Object.assign({}, payload, {
        updatedAt: FieldValue.serverTimestamp()
      }));
      showToast("GitHub settings saved to Firestore & browser", "success");
    } catch (err) {
      console.error("GitHub save error:", err);
      showToast("Saved in this browser, but Firestore save failed: " + err.message, "warning");
    } finally {
      btn.disabled = false;
      btn.textContent = "Save GitHub Settings";
    }
  });

  async function initConsole() {
    adminNotice.hidden = true;
    resetProductForm();
    await Promise.all([loadProducts(), loadStoreSettings(), loadGitHubSettings()]);
  }

  initConsole();
})();
