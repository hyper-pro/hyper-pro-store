// Shared utilities for Hyper Pro Store (classic script — works on file:// & https://)
(function () {
  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isSafeHttpUrl(url) {
    if (!url || typeof url !== "string") return false;
    var trimmed = url.trim();
    if (!trimmed) return false;
    try {
      var parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch (e) {
      return false;
    }
  }

  function formatPrice(price, isFree, currencySymbol) {
    var sym = currencySymbol || "$";
    if (isFree || Number(price) === 0) return "Free";
    var num = Number(price);
    if (!Number.isFinite(num)) return "—";
    var formatted = num % 1 === 0
      ? num.toLocaleString("en-US")
      : num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return sym + formatted;
  }

  function buildWhatsAppUrl(whatsappNumber, product, currencySymbol) {
    var digits = String(whatsappNumber || "").replace(/[^\d]/g, "");
    var priceText = formatPrice(product.price, product.isFree, currencySymbol);
    var lines = [
      "Hello Hyper Pro, I would like to purchase:",
      "",
      "• Product ID: " + (product.productId || "N/A"),
      "• Product: " + (product.name || "Untitled"),
      "• Price: " + priceText,
      "",
      "Please share payment and license delivery details."
    ];
    if (!digits) return "";
    return "https://wa.me/" + digits + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  function getTagClass(tag) {
    var key = String(tag || "").trim().toLowerCase();
    if (key.indexOf("limited") !== -1 || key.indexOf("rare") !== -1 || key.indexOf("exclusive") !== -1) return "tag-limited";
    if (key.indexOf("epic") !== -1 || key.indexOf("flagship") !== -1 || key.indexOf("featured") !== -1) return "tag-epic";
    if (key.indexOf("new") !== -1 || key.indexOf("fresh") !== -1 || key.indexOf("launch") !== -1) return "tag-new";
    if (key.indexOf("free") !== -1 || key.indexOf("open") !== -1) return "tag-free";
    if (key.indexOf("pro") !== -1 || key.indexOf("enterprise") !== -1) return "tag-pro";
    if (key.indexOf("best") !== -1 || key.indexOf("popular") !== -1 || key.indexOf("hot") !== -1) return "tag-popular";
    return "tag-default";
  }

  function generateNextProductId(existingProducts) {
    var list = existingProducts || [];
    var maxNum = 0;
    for (var i = 0; i < list.length; i++) {
      var match = String(list[i].productId || "").match(/(\d+)$/);
      if (match) {
        var n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    var next = String(maxNum + 1).padStart(3, "0");
    return "HP-" + next;
  }

  function formatDescriptionHtml(text) {
    var escaped = escapeHtml(text || "");
    if (!escaped.trim()) return '<p class="muted-text">No detailed description provided yet.</p>';
    return escaped
      .split(/\n{2,}/)
      .map(function (block) {
        return "<p>" + block.replace(/\n/g, "<br />") + "</p>";
      })
      .join("");
  }

  function showToast(message, type, duration) {
    var kind = type || "info";
    var ms = duration || 3400;
    var stack = document.getElementById("toastStack");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "toastStack";
      stack.className = "toast-stack";
      document.body.appendChild(stack);
    }
    var toast = document.createElement("div");
    toast.className = "toast toast-" + kind;
    toast.textContent = message;
    stack.appendChild(toast);

    requestAnimationFrame(function () {
      toast.classList.add("is-visible");
    });

    setTimeout(function () {
      toast.classList.remove("is-visible");
      setTimeout(function () {
        toast.remove();
      }, 260);
    }, ms);
  }

  function normalizeRepoString(raw) {
    if (!raw) return "";
    var s = String(raw).trim();
    s = s.replace(/^https?:\/\/github\.com\//i, "");
    s = s.replace(/\.git$/i, "");
    s = s.replace(/^\/+|\/+$/g, "");
    return s;
  }

  function sanitizeFilename(name) {
    var extMatch = String(name || "image.png").match(/\.([a-zA-Z0-9]+)$/);
    var ext = extMatch ? extMatch[1].toLowerCase() : "png";
    var base = String(name || "image")
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "asset";
    return base + "." + ext;
  }

  window.HP_UTILS = {
    escapeHtml: escapeHtml,
    isSafeHttpUrl: isSafeHttpUrl,
    formatPrice: formatPrice,
    buildWhatsAppUrl: buildWhatsAppUrl,
    getTagClass: getTagClass,
    generateNextProductId: generateNextProductId,
    formatDescriptionHtml: formatDescriptionHtml,
    showToast: showToast,
    normalizeRepoString: normalizeRepoString,
    sanitizeFilename: sanitizeFilename
  };
})();
