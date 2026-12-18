/**
 * admin.js — No-code content editor for content.json
 *
 * Loads content.json, renders form controls for every editable section,
 * sends live drafts to index.html?preview=1 via postMessage, and commits
 * validated changes directly to GitHub via the REST Contents API.
 */
(function (global) {
  "use strict";

  const SETTINGS_KEY = "sappling_gh_settings";
  const CONTENT_PATH = "content.json";
  const KNOWN_PLATFORMS = [
    "instagram",
    "twitter",
    "github",
    "youtube",
    "reddit",
    "discord",
    "email",
    "website",
  ];

  const Renderer = global.SiteRenderer;
  if (!Renderer) {
    console.error("admin.js requires render.js to be loaded first.");
    return;
  }

  let draft = null;
  let loadedRemoteSha = null;
  let previewReady = false;
  let pendingProfileUpload = null;

  // DOM references
  const statusBanner = document.getElementById("status-banner");
  const previewIframe = document.getElementById("preview-iframe");
  const workspaceEl = document.getElementById("admin-workspace");
  const shaIndicator = document.getElementById("gh-sha-indicator");

  const ghOwnerInput = document.getElementById("gh-owner");
  const ghRepoInput = document.getElementById("gh-repo");
  const ghBranchInput = document.getElementById("gh-branch");
  const ghTokenInput = document.getElementById("gh-token");

  const brandNameInput = document.getElementById("brand-name");
  const brandSuffixInput = document.getElementById("brand-suffix");
  const brandCopyrightInput = document.getElementById("brand-copyright");
  const navListEditor = document.getElementById("nav-list-editor");

  const heroTitleInput = document.getElementById("hero-title-input");
  const heroStatusNoteInput = document.getElementById("hero-status-note-input");
  const heroProfilePicInput = document.getElementById("hero-profile-pic-input");
  const heroProfilePicThumb = document.getElementById("hero-profile-pic-thumb");
  const heroProfilePicFile = document.getElementById("hero-profile-pic-file");
  const profilePicUploadNote = document.getElementById("profile-pic-upload-note");
  const heroParagraphsEditor = document.getElementById("hero-paragraphs-editor");
  const heroButtonsEditor = document.getElementById("hero-buttons-editor");

  const activityTitleInput = document.getElementById("activity-title-input");
  const activityListEditor = document.getElementById("activity-list-editor");

  const projectsTitleInput = document.getElementById("projects-title-input");
  const projectsListEditor = document.getElementById("projects-list-editor");

  const chartTitleInput = document.getElementById("chart-title-input");
  const chartUsernameInput = document.getElementById("chart-username-input");
  const socialListEditor = document.getElementById("social-list-editor");

  /* ── UTF-8 Safe Base64 Helpers ─────────────────────────── */

  function utf8ToBase64(str) {
    var bytes = new TextEncoder().encode(str);
    var binary = "";
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    var clean = String(b64 || "").replace(/\s+/g, "");
    var binary = atob(clean);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  }

  /* ── Status Banner ─────────────────────────────────────── */

  function showStatus(type, message) {
    if (!statusBanner) return;
    statusBanner.className = "status-banner visible status-banner--" + type;
    statusBanner.textContent = message;
  }

  function clearStatus() {
    if (!statusBanner) return;
    statusBanner.className = "status-banner";
    statusBanner.textContent = "";
  }

  function updateShaIndicator(sha) {
    loadedRemoteSha = sha || null;
    if (shaIndicator) {
      shaIndicator.textContent = sha
        ? "Remote SHA: " + sha.slice(0, 7)
        : "Remote SHA: not loaded from GitHub yet";
    }
  }

  /* ── Theme Toggle (Syncs Admin + Preview Iframe) ───────── */

  function initThemeToggle() {
    var btn = document.getElementById("theme-toggle");
    var body = document.body;

    function applyTheme(theme) {
      body.classList.remove("dark-mode", "light-mode");
      body.classList.add(theme);
      try {
        if (previewIframe && previewIframe.contentDocument && previewIframe.contentDocument.body) {
          previewIframe.contentDocument.body.classList.remove("dark-mode", "light-mode");
          previewIframe.contentDocument.body.classList.add(theme);
        }
      } catch (_) {
        // Ignore cross-origin frame access if opened under restrictive origin
      }
    }

    var saved = localStorage.getItem("theme");
    applyTheme(saved === "light-mode" || saved === "light" ? "light-mode" : "dark-mode");

    if (btn) {
      btn.addEventListener("click", function () {
        var next = body.classList.contains("dark-mode") ? "light-mode" : "dark-mode";
        localStorage.setItem("theme", next);
        applyTheme(next);
      });
    }
  }

  /* ── GitHub Settings (localStorage Only) ───────────────── */

  function loadSettings() {
    var defaults = {
      owner: "Sappling-Chores",
      repo: "Sappling-Chores.github.io",
      branch: "main",
      token: "",
    };
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          defaults.owner = parsed.owner || defaults.owner;
          defaults.repo = parsed.repo || defaults.repo;
          defaults.branch = parsed.branch || defaults.branch;
          defaults.token = parsed.token || "";
        }
      }
    } catch (err) {
      console.warn("Could not load GitHub settings:", err);
    }

    ghOwnerInput.value = defaults.owner;
    ghRepoInput.value = defaults.repo;
    ghBranchInput.value = defaults.branch;
    ghTokenInput.value = defaults.token;
  }

  function saveSettings() {
    var settings = {
      owner: ghOwnerInput.value.trim(),
      repo: ghRepoInput.value.trim(),
      branch: ghBranchInput.value.trim(),
      token: ghTokenInput.value.trim(),
    };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (err) {
      console.warn("Could not save GitHub settings:", err);
    }
    return settings;
  }

  function getSettings() {
    return {
      owner: ghOwnerInput.value.trim(),
      repo: ghRepoInput.value.trim(),
      branch: ghBranchInput.value.trim(),
      token: ghTokenInput.value.trim(),
    };
  }

  /* ── Live Preview Sync ─────────────────────────────────── */

  function pushPreview() {
    if (!draft || !previewReady || !previewIframe || !previewIframe.contentWindow) return;
    var targetOrigin =
      global.location.origin && global.location.origin !== "null"
        ? global.location.origin
        : "*";
    var payload = draft;
    if (
      pendingProfileUpload &&
      draft.hero &&
      draft.hero.profilePic === pendingProfileUpload.path
    ) {
      payload = Object.assign({}, draft, {
        hero: Object.assign({}, draft.hero, {
          _previewProfilePic: pendingProfileUpload.dataUrl,
        }),
      });
    }
    previewIframe.contentWindow.postMessage(
      { type: "sappling-preview-content", payload: payload },
      targetOrigin
    );
  }

  function updateProfilePicThumb() {
    if (!heroProfilePicThumb) return;
    var src =
      pendingProfileUpload &&
      draft &&
      draft.hero &&
      draft.hero.profilePic === pendingProfileUpload.path
        ? pendingProfileUpload.dataUrl
        : draft && draft.hero
          ? draft.hero.profilePic
          : "";
    var safeSrc = Renderer.sanitizeImageUrl(src || "");
    if (safeSrc) {
      heroProfilePicThumb.src = safeSrc;
      heroProfilePicThumb.classList.remove("is-empty");
    } else {
      heroProfilePicThumb.removeAttribute("src");
      heroProfilePicThumb.classList.add("is-empty");
    }
  }

  global.addEventListener("message", function (event) {
    if (!previewIframe || event.source !== previewIframe.contentWindow) return;
    if (event.data && event.data.type === "sappling-preview-ready") {
      previewReady = true;
      pushPreview();
    }
  });

  if (previewIframe) {
    previewIframe.addEventListener("load", function () {
      previewReady = true;
      pushPreview();
    });
  }

  /* ── Generic List Helpers ──────────────────────────────── */

  function moveItem(arr, index, delta) {
    var nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= arr.length) return false;
    var item = arr.splice(index, 1)[0];
    arr.splice(nextIndex, 0, item);
    return true;
  }

  function buildItemCard(labelText, index, total, onMove, onDelete, bodyBuilder) {
    var card = document.createElement("div");
    card.className = "list-item-card";

    var bar = document.createElement("div");
    bar.className = "list-item-card__bar";

    var idxLabel = document.createElement("span");
    idxLabel.className = "list-item-card__index";
    idxLabel.textContent = labelText + " #" + (index + 1);

    var actions = document.createElement("div");
    actions.className = "list-item-card__actions";

    var upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "admin-btn admin-btn--small";
    upBtn.textContent = "Up";
    upBtn.disabled = index === 0;
    upBtn.addEventListener("click", function () {
      onMove(-1);
    });

    var downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "admin-btn admin-btn--small";
    downBtn.textContent = "Down";
    downBtn.disabled = index === total - 1;
    downBtn.addEventListener("click", function () {
      onMove(1);
    });

    var delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "admin-btn admin-btn--small admin-btn--danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", onDelete);

    actions.appendChild(upBtn);
    actions.appendChild(downBtn);
    actions.appendChild(delBtn);

    bar.appendChild(idxLabel);
    bar.appendChild(actions);
    card.appendChild(bar);

    bodyBuilder(card);
    return card;
  }

  function createLabeledField(labelText, inputEl) {
    var group = document.createElement("div");
    group.className = "field-group";
    var label = document.createElement("label");
    label.className = "field-label";
    label.textContent = labelText;
    group.appendChild(label);
    group.appendChild(inputEl);
    return group;
  }

  function createTextInput(value, placeholder, onInput) {
    var input = document.createElement("input");
    input.type = "text";
    input.className = "field-input";
    input.value = value || "";
    if (placeholder) input.placeholder = placeholder;
    input.addEventListener("input", function () {
      onInput(input.value);
      pushPreview();
    });
    return input;
  }

  /* ── Render All Form Sections from Draft ───────────────── */

  function renderNavEditor() {
    navListEditor.innerHTML = "";
    draft.nav.forEach(function (item, idx) {
      var card = buildItemCard(
        "Nav Link",
        idx,
        draft.nav.length,
        function (delta) {
          if (moveItem(draft.nav, idx, delta)) {
            renderNavEditor();
            pushPreview();
          }
        },
        function () {
          draft.nav.splice(idx, 1);
          renderNavEditor();
          pushPreview();
        },
        function (container) {
          var grid = document.createElement("div");
          grid.className = "field-grid";

          grid.appendChild(
            createLabeledField(
              "Label",
              createTextInput(item.label, "home", function (val) {
                item.label = val;
              })
            )
          );
          grid.appendChild(
            createLabeledField(
              "URL / Path",
              createTextInput(item.href, "index.html", function (val) {
                item.href = val;
              })
            )
          );
          container.appendChild(grid);

          var activeWrap = document.createElement("label");
          activeWrap.className = "checkbox-inline";
          var checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.checked = Boolean(item.active);
          checkbox.addEventListener("change", function () {
            item.active = checkbox.checked;
            pushPreview();
          });
          activeWrap.appendChild(checkbox);
          activeWrap.appendChild(document.createTextNode("Highlight as active in header nav"));
          container.appendChild(activeWrap);
        }
      );
      navListEditor.appendChild(card);
    });
  }

  function renderHeroParagraphsEditor() {
    heroParagraphsEditor.innerHTML = "";
    draft.hero.paragraphs.forEach(function (text, idx) {
      var card = buildItemCard(
        "Paragraph",
        idx,
        draft.hero.paragraphs.length,
        function (delta) {
          if (moveItem(draft.hero.paragraphs, idx, delta)) {
            renderHeroParagraphsEditor();
            pushPreview();
          }
        },
        function () {
          draft.hero.paragraphs.splice(idx, 1);
          renderHeroParagraphsEditor();
          pushPreview();
        },
        function (container) {
          var textarea = document.createElement("textarea");
          textarea.className = "field-textarea";
          textarea.value = text || "";
          textarea.addEventListener("input", function () {
            draft.hero.paragraphs[idx] = textarea.value;
            pushPreview();
          });
          container.appendChild(textarea);
        }
      );
      heroParagraphsEditor.appendChild(card);
    });
  }

  function renderHeroButtonsEditor() {
    heroButtonsEditor.innerHTML = "";
    draft.hero.buttons.forEach(function (btn, idx) {
      var card = buildItemCard(
        "Button",
        idx,
        draft.hero.buttons.length,
        function (delta) {
          if (moveItem(draft.hero.buttons, idx, delta)) {
            renderHeroButtonsEditor();
            pushPreview();
          }
        },
        function () {
          draft.hero.buttons.splice(idx, 1);
          renderHeroButtonsEditor();
          pushPreview();
        },
        function (container) {
          var grid = document.createElement("div");
          grid.className = "field-grid";

          grid.appendChild(
            createLabeledField(
              "Label",
              createTextInput(btn.label, "Read the blog", function (val) {
                btn.label = val;
              })
            )
          );
          grid.appendChild(
            createLabeledField(
              "Href",
              createTextInput(btn.href, "https://...", function (val) {
                btn.href = val;
              })
            )
          );

          var select = document.createElement("select");
          select.className = "field-select";
          ["primary", "secondary"].forEach(function (optVal) {
            var opt = document.createElement("option");
            opt.value = optVal;
            opt.textContent = optVal;
            if ((btn.variant || (idx === 0 ? "primary" : "secondary")) === optVal) {
              opt.selected = true;
            }
            select.appendChild(opt);
          });
          select.addEventListener("change", function () {
            btn.variant = select.value;
            pushPreview();
          });
          grid.appendChild(createLabeledField("Style", select));

          container.appendChild(grid);
        }
      );
      heroButtonsEditor.appendChild(card);
    });
  }

  function renderActivityEditor() {
    activityListEditor.innerHTML = "";
    draft.recentActivity.items.forEach(function (text, idx) {
      var card = buildItemCard(
        "Item",
        idx,
        draft.recentActivity.items.length,
        function (delta) {
          if (moveItem(draft.recentActivity.items, idx, delta)) {
            renderActivityEditor();
            pushPreview();
          }
        },
        function () {
          draft.recentActivity.items.splice(idx, 1);
          renderActivityEditor();
          pushPreview();
        },
        function (container) {
          container.appendChild(
            createTextInput(
              text,
              "Working on [[gemote]](https://github.com/...).",
              function (val) {
                draft.recentActivity.items[idx] = val;
              }
            )
          );
        }
      );
      activityListEditor.appendChild(card);
    });
  }

  function renderProjectsEditor() {
    projectsListEditor.innerHTML = "";
    draft.projects.items.forEach(function (proj, idx) {
      var card = buildItemCard(
        "Project",
        idx,
        draft.projects.items.length,
        function (delta) {
          if (moveItem(draft.projects.items, idx, delta)) {
            renderProjectsEditor();
            pushPreview();
          }
        },
        function () {
          draft.projects.items.splice(idx, 1);
          renderProjectsEditor();
          pushPreview();
        },
        function (container) {
          var grid = document.createElement("div");
          grid.className = "field-grid";

          grid.appendChild(
            createLabeledField(
              "Name ([brackets] added automatically)",
              createTextInput(proj.name, "PiDoes", function (val) {
                proj.name = val;
              })
            )
          );
          grid.appendChild(
            createLabeledField(
              "URL",
              createTextInput(proj.url, "https://github.com/...", function (val) {
                proj.url = val;
              })
            )
          );
          container.appendChild(grid);

          container.appendChild(
            createLabeledField(
              "Description",
              createTextInput(proj.description, "Short description...", function (val) {
                proj.description = val;
              })
            )
          );
        }
      );
      projectsListEditor.appendChild(card);
    });
  }

  function renderSocialEditor() {
    socialListEditor.innerHTML = "";
    draft.social.forEach(function (soc, idx) {
      var card = buildItemCard(
        "Social",
        idx,
        draft.social.length,
        function (delta) {
          if (moveItem(draft.social, idx, delta)) {
            renderSocialEditor();
            pushPreview();
          }
        },
        function () {
          draft.social.splice(idx, 1);
          renderSocialEditor();
          pushPreview();
        },
        function (container) {
          var grid = document.createElement("div");
          grid.className = "field-grid";

          var select = document.createElement("select");
          select.className = "field-select";
          KNOWN_PLATFORMS.forEach(function (platform) {
            var opt = document.createElement("option");
            opt.value = platform;
            opt.textContent = platform;
            if (String(soc.platform || "").toLowerCase() === platform) {
              opt.selected = true;
            }
            select.appendChild(opt);
          });
          select.addEventListener("change", function () {
            soc.platform = select.value;
            pushPreview();
          });
          grid.appendChild(createLabeledField("Platform Icon", select));

          grid.appendChild(
            createLabeledField(
              "Aria Label",
              createTextInput(soc.ariaLabel, "GitHub", function (val) {
                soc.ariaLabel = val;
              })
            )
          );
          container.appendChild(grid);

          container.appendChild(
            createLabeledField(
              "URL",
              createTextInput(soc.url, "https://... or mailto:...", function (val) {
                soc.url = val;
              })
            )
          );
        }
      );
      socialListEditor.appendChild(card);
    });
  }

  function populateForm(contentObj) {
    draft = JSON.parse(JSON.stringify(contentObj));

    brandNameInput.value = draft.brand.name || "";
    brandSuffixInput.value = draft.brand.suffix || "";
    brandCopyrightInput.value = draft.brand.copyrightName || "";

    heroTitleInput.value = draft.hero.title || "";
    heroStatusNoteInput.value = draft.hero.statusNote || "";
    heroProfilePicInput.value = draft.hero.profilePic || "";
    pendingProfileUpload = null;
    if (profilePicUploadNote) profilePicUploadNote.textContent = "";
    updateProfilePicThumb();
    activityTitleInput.value = draft.recentActivity.title || "";
    projectsTitleInput.value = draft.projects.title || "";
    chartTitleInput.value = draft.githubChart.title || "";
    chartUsernameInput.value = draft.githubChart.username || "";

    renderNavEditor();
    renderHeroParagraphsEditor();
    renderHeroButtonsEditor();
    renderActivityEditor();
    renderProjectsEditor();
    renderSocialEditor();
    pushPreview();
  }

  /* ── Load / Save / Import / Export ─────────────────────── */

  function loadLocalContent() {
    clearStatus();
    return fetch(CONTENT_PATH + "?v=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        var check = Renderer.validateContent(data);
        if (!check.valid) {
          throw new Error("Invalid content.json: " + check.errors.join(" "));
        }
        updateShaIndicator(null);
        populateForm(data);
        showStatus("info", "Loaded content.json from site.");
      })
      .catch(function (err) {
        // Fallback to cached content if offline
        try {
          var cached = localStorage.getItem(Renderer.CACHE_KEY);
          if (cached) {
            var parsed = JSON.parse(cached);
            if (Renderer.validateContent(parsed).valid) {
              populateForm(parsed);
              showStatus(
                "warning",
                "Could not fetch content.json (" + err.message + "). Loaded last cached copy."
              );
              return;
            }
          }
        } catch (_) {}
        showStatus("error", "Failed to load content.json: " + err.message);
      });
  }

  function buildGitHubHeaders(token, hasBody) {
    var headers = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (token) {
      headers.Authorization = "Bearer " + token;
    }
    if (hasBody) {
      headers["Content-Type"] = "application/json";
    }
    return headers;
  }

  function formatGitHubError(status, fallbackText) {
    if (status === 401 || status === 403) {
      return (
        "GitHub rejected credentials (" +
        status +
        "). Check that your Fine-Grained Personal Access Token is valid, not expired, and has 'Contents: Read and write' permission on this repository."
      );
    }
    if (status === 404) {
      return (
        "GitHub returned 404 Not Found. Check Owner, Repository, Branch, and make sure content.json exists on that branch (and your token can access the repo)."
      );
    }
    if (status === 409 || status === 422) {
      return (
        "SHA conflict (" +
        status +
        "): content.json was modified on GitHub since it was loaded."
      );
    }
    return "GitHub API error (" + status + "): " + (fallbackText || "Request failed.");
  }

  async function fetchRemoteFile(settings) {
    var apiUrl =
      "https://api.github.com/repos/" +
      encodeURIComponent(settings.owner) +
      "/" +
      encodeURIComponent(settings.repo) +
      "/contents/" +
      CONTENT_PATH +
      "?ref=" +
      encodeURIComponent(settings.branch);

    var res = await fetch(apiUrl, {
      method: "GET",
      headers: buildGitHubHeaders(settings.token, false),
      cache: "no-store",
    });

    if (!res.ok) {
      var errBody = "";
      try {
        var errJson = await res.json();
        errBody = errJson.message || "";
      } catch (_) {}
      var err = new Error(formatGitHubError(res.status, errBody));
      err.status = res.status;
      throw err;
    }

    var json = await res.json();
    var decoded = base64ToUtf8(json.content || "");
    var parsed = JSON.parse(decoded);
    return { sha: json.sha, data: parsed };
  }

  async function loadFromGitHub(customNotice) {
    var settings = saveSettings();
    if (!settings.owner || !settings.repo || !settings.branch) {
      showStatus("error", "Please fill in GitHub Owner, Repository, and Branch first.");
      return;
    }

    showStatus("info", "Loading content.json from GitHub (" + settings.branch + ")...");
    try {
      var remote = await fetchRemoteFile(settings);
      var check = Renderer.validateContent(remote.data);
      if (!check.valid) {
        showStatus(
          "error",
          "Remote content.json failed validation: " + check.errors.join(" ")
        );
        return;
      }
      updateShaIndicator(remote.sha);
      populateForm(remote.data);
      showStatus(
        customNotice ? "warning" : "success",
        customNotice ||
          "Loaded content.json from GitHub (" +
            settings.owner +
            "/" +
            settings.repo +
            "@" +
            settings.branch +
            ", SHA " +
            remote.sha.slice(0, 7) +
            ")."
      );
    } catch (err) {
      showStatus("error", err.message || "Failed to load from GitHub.");
    }
  }

  function encodeRepoPath(repoPath) {
    return String(repoPath)
      .split("/")
      .map(function (seg) {
        return encodeURIComponent(seg);
      })
      .join("/");
  }

  async function uploadPendingProfilePic(settings) {
    if (
      !pendingProfileUpload ||
      !draft.hero ||
      draft.hero.profilePic !== pendingProfileUpload.path
    ) {
      return;
    }

    var fileApiUrl =
      "https://api.github.com/repos/" +
      encodeURIComponent(settings.owner) +
      "/" +
      encodeURIComponent(settings.repo) +
      "/contents/" +
      encodeRepoPath(pendingProfileUpload.path);

    showStatus("info", "Uploading profile picture to " + pendingProfileUpload.path + "...");

    // Check if target image path already exists so we can pass its SHA if overwriting
    var existingSha = null;
    var checkRes = await fetch(fileApiUrl + "?ref=" + encodeURIComponent(settings.branch), {
      method: "GET",
      headers: buildGitHubHeaders(settings.token, false),
      cache: "no-store",
    });
    if (checkRes.ok) {
      var existingJson = await checkRes.json();
      existingSha = existingJson.sha || null;
    } else if (checkRes.status !== 404) {
      var checkErr = "";
      try {
        checkErr = (await checkRes.json()).message || "";
      } catch (_) {}
      throw new Error(formatGitHubError(checkRes.status, checkErr));
    }

    var bodyPayload = {
      message: "assets: update profile picture via admin (" + new Date().toISOString() + ")",
      content: pendingProfileUpload.base64,
      branch: settings.branch,
    };
    if (existingSha) {
      bodyPayload.sha = existingSha;
    }

    var uploadRes = await fetch(fileApiUrl, {
      method: "PUT",
      headers: buildGitHubHeaders(settings.token, true),
      body: JSON.stringify(bodyPayload),
    });

    if (!uploadRes.ok) {
      var upErr = "";
      try {
        upErr = (await uploadRes.json()).message || "";
      } catch (_) {}
      throw new Error(formatGitHubError(uploadRes.status, upErr));
    }

    pendingProfileUpload = null;
    if (profilePicUploadNote) {
      profilePicUploadNote.textContent = "Uploaded to GitHub.";
    }
  }

  async function saveToGitHub() {
    var settings = saveSettings();
    if (!settings.owner || !settings.repo || !settings.branch || !settings.token) {
      showStatus(
        "error",
        "Please fill in Owner, Repository, Branch, and your Fine-Grained Personal Access Token in GitHub Settings."
      );
      return;
    }

    var check = Renderer.validateContent(draft);
    if (!check.valid) {
      showStatus("error", "Cannot save — fix validation errors first: " + check.errors.join(" | "));
      return;
    }

    var saveBtn = document.getElementById("btn-save-github");
    if (saveBtn) saveBtn.disabled = true;
    showStatus("info", "Checking current SHA on GitHub...");

    try {
      await uploadPendingProfilePic(settings);
      var remote = await fetchRemoteFile(settings);

      // If we previously loaded a remote SHA and it changed behind our back, reload instead of overwriting
      if (loadedRemoteSha && remote.sha !== loadedRemoteSha) {
        if (Renderer.validateContent(remote.data).valid) {
          updateShaIndicator(remote.sha);
          populateForm(remote.data);
        }
        showStatus(
          "warning",
          "Conflict detected: content.json changed on GitHub since you loaded it. Reloaded the latest remote version so your work isn't accidentally overwritten."
        );
        return;
      }

      var formattedJson = JSON.stringify(draft, null, 2) + "\n";
      var encodedContent = utf8ToBase64(formattedJson);
      var timestamp = new Date().toISOString();

      var putUrl =
        "https://api.github.com/repos/" +
        encodeURIComponent(settings.owner) +
        "/" +
        encodeURIComponent(settings.repo) +
        "/contents/" +
        CONTENT_PATH;

      showStatus("info", "Committing content.json to " + settings.branch + "...");

      var putRes = await fetch(putUrl, {
        method: "PUT",
        headers: buildGitHubHeaders(settings.token, true),
        body: JSON.stringify({
          message: "content: update via admin (" + timestamp + ")",
          content: encodedContent,
          sha: remote.sha,
          branch: settings.branch,
        }),
      });

      if (!putRes.ok) {
        var putErrMsg = "";
        try {
          var putErrJson = await putRes.json();
          putErrMsg = putErrJson.message || "";
        } catch (_) {}

        if (putRes.status === 409 || putRes.status === 422) {
          await loadFromGitHub(
            "SHA conflict (" +
              putRes.status +
              "): someone modified content.json on GitHub. Reloaded the latest version instead of overwriting."
          );
          return;
        }

        throw new Error(formatGitHubError(putRes.status, putErrMsg));
      }

      var putJson = await putRes.json();
      var newFileSha = putJson.content && putJson.content.sha ? putJson.content.sha : null;
      var commitSha = putJson.commit && putJson.commit.sha ? putJson.commit.sha.slice(0, 7) : "";

      updateShaIndicator(newFileSha);
      try {
        localStorage.setItem(Renderer.CACHE_KEY, JSON.stringify(draft));
      } catch (_) {}

      showStatus(
        "success",
        "Saved to GitHub" +
          (commitSha ? " (commit " + commitSha + ")" : "") +
          "! GitHub Pages takes about 1–2 minutes to rebuild and redeploy your live site."
      );
    } catch (err) {
      showStatus("error", err.message || "Failed to save to GitHub.");
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  function exportJson() {
    var check = Renderer.validateContent(draft);
    if (!check.valid) {
      showStatus(
        "warning",
        "Exported with validation warnings: " + check.errors.join(" | ")
      );
    } else {
      showStatus("info", "Exported content.json backup.");
    }
    var blob = new Blob([JSON.stringify(draft, null, 2) + "\n"], {
      type: "application/json",
    });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "content.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleImportFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ""));
        var check = Renderer.validateContent(parsed);
        if (!check.valid) {
          showStatus("error", "Imported JSON is invalid: " + check.errors.join(" | "));
          return;
        }
        populateForm(parsed);
        showStatus("success", "Imported JSON into draft. Review preview and click Save to GitHub when ready.");
      } catch (err) {
        showStatus("error", "Could not parse imported JSON: " + err.message);
      }
    };
    reader.readAsText(file, "utf-8");
  }

  /* ── Wire Static Event Listeners ───────────────────────── */

  function bindEvents() {
    [ghOwnerInput, ghRepoInput, ghBranchInput, ghTokenInput].forEach(function (el) {
      el.addEventListener("change", saveSettings);
    });

    document.getElementById("btn-toggle-token").addEventListener("click", function (e) {
      var isHidden = ghTokenInput.type === "password";
      ghTokenInput.type = isHidden ? "text" : "password";
      e.target.textContent = isHidden ? "Hide" : "Show";
    });

    document.getElementById("btn-clear-token").addEventListener("click", function () {
      ghTokenInput.value = "";
      saveSettings();
      showStatus("info", "Cleared stored GitHub token from this browser.");
    });

    document.getElementById("btn-load-github").addEventListener("click", function () {
      loadFromGitHub();
    });
    document.getElementById("btn-reload-local").addEventListener("click", loadLocalContent);
    document.getElementById("btn-save-github").addEventListener("click", saveToGitHub);
    document.getElementById("btn-export-json").addEventListener("click", exportJson);

    var importInput = document.getElementById("import-file-input");
    document.getElementById("btn-import-json").addEventListener("click", function () {
      importInput.value = "";
      importInput.click();
    });
    importInput.addEventListener("change", function () {
      if (importInput.files && importInput.files[0]) {
        handleImportFile(importInput.files[0]);
      }
    });

    // Scalar inputs
    brandNameInput.addEventListener("input", function () {
      draft.brand.name = brandNameInput.value;
      pushPreview();
    });
    brandSuffixInput.addEventListener("input", function () {
      draft.brand.suffix = brandSuffixInput.value;
      pushPreview();
    });
    brandCopyrightInput.addEventListener("input", function () {
      draft.brand.copyrightName = brandCopyrightInput.value;
      pushPreview();
    });
    heroTitleInput.addEventListener("input", function () {
      draft.hero.title = heroTitleInput.value;
      pushPreview();
    });
    heroStatusNoteInput.addEventListener("input", function () {
      draft.hero.statusNote = heroStatusNoteInput.value;
      pushPreview();
    });
    heroProfilePicInput.addEventListener("input", function () {
      draft.hero.profilePic = heroProfilePicInput.value;
      pendingProfileUpload = null;
      if (profilePicUploadNote) profilePicUploadNote.textContent = "";
      updateProfilePicThumb();
      pushPreview();
    });
    document.getElementById("btn-upload-profile-pic").addEventListener("click", function () {
      heroProfilePicFile.value = "";
      heroProfilePicFile.click();
    });
    document.getElementById("btn-clear-profile-pic").addEventListener("click", function () {
      draft.hero.profilePic = "";
      heroProfilePicInput.value = "";
      pendingProfileUpload = null;
      if (profilePicUploadNote) profilePicUploadNote.textContent = "";
      updateProfilePicThumb();
      pushPreview();
    });
    heroProfilePicFile.addEventListener("change", function () {
      var file = heroProfilePicFile.files && heroProfilePicFile.files[0];
      if (!file) return;
      if (!file.type || file.type.indexOf("image/") !== 0) {
        showStatus("error", "Please select an image file (PNG, JPG, WebP, GIF, or AVIF).");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showStatus("error", "Image is larger than 5 MB. Please choose a smaller image.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var dataUrl = String(reader.result || "");
        var commaIdx = dataUrl.indexOf(",");
        if (commaIdx === -1) {
          showStatus("error", "Could not read selected image file.");
          return;
        }
        var rawBase64 = dataUrl.slice(commaIdx + 1);
        var cleanName =
          file.name
            .toLowerCase()
            .replace(/[^a-z0-9._-]+/g, "-")
            .replace(/^-+|-+$/g, "") || "profile.png";
        var targetPath = "Assets/" + cleanName;
        pendingProfileUpload = {
          path: targetPath,
          base64: rawBase64,
          dataUrl: dataUrl,
        };
        draft.hero.profilePic = targetPath;
        heroProfilePicInput.value = targetPath;
        if (profilePicUploadNote) {
          profilePicUploadNote.textContent =
            "Staged " + targetPath + " — will upload to GitHub when you click Save to GitHub.";
        }
        updateProfilePicThumb();
        pushPreview();
        showStatus("info", "Profile picture staged for upload (" + targetPath + "). Click Save to GitHub to publish.");
      };
      reader.readAsDataURL(file);
    });
    activityTitleInput.addEventListener("input", function () {
      draft.recentActivity.title = activityTitleInput.value;
      pushPreview();
    });
    projectsTitleInput.addEventListener("input", function () {
      draft.projects.title = projectsTitleInput.value;
      pushPreview();
    });
    chartTitleInput.addEventListener("input", function () {
      draft.githubChart.title = chartTitleInput.value;
      pushPreview();
    });
    chartUsernameInput.addEventListener("input", function () {
      draft.githubChart.username = chartUsernameInput.value;
      pushPreview();
    });

    // Add item buttons
    document.getElementById("btn-add-nav").addEventListener("click", function () {
      draft.nav.push({ label: "new", href: "#", active: false });
      renderNavEditor();
      pushPreview();
    });
    document.getElementById("btn-add-paragraph").addEventListener("click", function () {
      draft.hero.paragraphs.push("");
      renderHeroParagraphsEditor();
      pushPreview();
    });
    document.getElementById("btn-add-button").addEventListener("click", function () {
      draft.hero.buttons.push({ label: "Button", href: "#", variant: "secondary" });
      renderHeroButtonsEditor();
      pushPreview();
    });
    document.getElementById("btn-add-activity").addEventListener("click", function () {
      draft.recentActivity.items.push("New item");
      renderActivityEditor();
      pushPreview();
    });
    document.getElementById("btn-add-project").addEventListener("click", function () {
      draft.projects.items.push({ name: "Project", url: "https://github.com/Sappling-Chores", description: "" });
      renderProjectsEditor();
      pushPreview();
    });
    document.getElementById("btn-add-social").addEventListener("click", function () {
      draft.social.push({ platform: "website", url: "https://", ariaLabel: "Website" });
      renderSocialEditor();
      pushPreview();
    });

    // Preview viewport width toggle
    var desktopPreviewBtn = document.getElementById("btn-preview-desktop");
    var mobilePreviewBtn = document.getElementById("btn-preview-mobile");
    desktopPreviewBtn.addEventListener("click", function () {
      previewIframe.classList.remove("is-mobile-preview");
      desktopPreviewBtn.classList.add("active");
      mobilePreviewBtn.classList.remove("active");
    });
    mobilePreviewBtn.addEventListener("click", function () {
      previewIframe.classList.add("is-mobile-preview");
      mobilePreviewBtn.classList.add("active");
      desktopPreviewBtn.classList.remove("active");
    });

    // Mobile editor/preview tab switcher
    document.querySelectorAll(".mobile-view-tab").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        var targetTab = tabBtn.dataset.tab;
        workspaceEl.dataset.mobileTab = targetTab;
        document.querySelectorAll(".mobile-view-tab").forEach(function (b) {
          b.classList.toggle("active", b === tabBtn);
        });
        if (targetTab === "preview") {
          pushPreview();
        }
      });
    });
  }

  /* ── Boot ──────────────────────────────────────────────── */
  initThemeToggle();
  loadSettings();
  bindEvents();
  loadLocalContent();
})(window);
