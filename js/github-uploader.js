// GitHub Repository Image Uploader (Contents API — classic script for file:// & https://)
(function () {
  var utils = window.HP_UTILS;

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result || "");
        var commaIdx = result.indexOf(",");
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = function () {
        reject(new Error("Failed to read file."));
      };
      reader.readAsDataURL(file);
    });
  }

  async function testGitHubConnection(config) {
    var repo = utils.normalizeRepoString(config && config.repo);
    var token = String((config && config.token) || "").trim();
    var branch = String((config && config.branch) || "main").trim() || "main";

    if (!repo || repo.indexOf("/") === -1) {
      throw new Error("Enter a valid repository in owner/repo format.");
    }
    if (!token) {
      throw new Error("Enter a GitHub Personal Access Token.");
    }

    var res = await fetch("https://api.github.com/repos/" + repo, {
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json"
      }
    });

    if (res.status === 401) {
      throw new Error("Invalid or expired GitHub token (401 Unauthorized).");
    }
    if (res.status === 404) {
      throw new Error('Repository "' + repo + '" not found or token lacks access.');
    }
    if (!res.ok) {
      var data = await res.json().catch(function () { return {}; });
      throw new Error(data.message || "GitHub API error (" + res.status + ").");
    }

    var info = await res.json();
    var canPush = info.permissions && typeof info.permissions.push === "boolean"
      ? info.permissions.push
      : true;

    var branchRes = await fetch(
      "https://api.github.com/repos/" + repo + "/branches/" + encodeURIComponent(branch),
      {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/vnd.github+json"
        }
      }
    );

    if (branchRes.status === 404) {
      throw new Error(
        'Connected to "' + info.full_name + '", but branch "' + branch + '" does not exist. Default branch is "' + info.default_branch + '".'
      );
    }

    return {
      fullName: info.full_name,
      defaultBranch: info.default_branch,
      private: Boolean(info.private),
      canPush: canPush
    };
  }

  async function uploadImageToGitHub(file, config, productSlug) {
    var repo = utils.normalizeRepoString(config && config.repo);
    var token = String((config && config.token) || "").trim();
    var branch = String((config && config.branch) || "main").trim() || "main";
    var folder = String((config && config.folder) || "assets/products")
      .trim()
      .replace(/^\/+|\/+$/g, "");

    if (!repo || repo.indexOf("/") === -1 || !token) {
      throw new Error("GitHub storage is not configured. Open Settings to add your repository and token.");
    }

    if (!file.type || file.type.indexOf("image/") !== 0) {
      throw new Error('"' + file.name + '" is not a supported image file.');
    }

    if (file.size > 8 * 1024 * 1024) {
      throw new Error('"' + file.name + '" exceeds 8 MB. Compress the image before uploading.');
    }

    var safeSlug = String(productSlug || "product")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "product";

    var timestamp = Date.now();
    var cleanName = utils.sanitizeFilename(file.name);
    var fileName = safeSlug + "-" + timestamp + "-" + cleanName;
    var pathParts = [folder, fileName].filter(Boolean);
    var filePath = pathParts.join("/");

    var content = await fileToBase64(file);

    var encodedPath = filePath
      .split("/")
      .map(function (segment) { return encodeURIComponent(segment); })
      .join("/");

    var res = await fetch("https://api.github.com/repos/" + repo + "/contents/" + encodedPath, {
      method: "PUT",
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: "Upload product image: " + fileName,
        content: content,
        branch: branch
      })
    });

    if (!res.ok) {
      var err = await res.json().catch(function () { return {}; });
      if (res.status === 401) throw new Error("GitHub token is invalid or expired.");
      if (res.status === 403) throw new Error("GitHub token lacks write permission (Contents: Read and write).");
      if (res.status === 404) throw new Error('Repository "' + repo + '" or branch "' + branch + '" not found.');
      throw new Error(err.message || "Upload failed (" + res.status + ").");
    }

    var result = await res.json();
    var rawUrl = (result.content && result.content.download_url) ||
      ("https://raw.githubusercontent.com/" + repo + "/" + encodeURIComponent(branch) + "/" + encodedPath);

    return {
      url: rawUrl,
      path: filePath,
      sha: (result.content && result.content.sha) || ""
    };
  }

  window.HP_GITHUB = {
    testGitHubConnection: testGitHubConnection,
    uploadImageToGitHub: uploadImageToGitHub
  };
})();
