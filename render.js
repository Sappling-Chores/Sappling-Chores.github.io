/**
 * render.js — Safe static renderer for content.json
 *
 * Shared by index.html (live site) and admin.html (preview iframe).
 * Never injects unescaped HTML strings: all text is HTML-escaped first,
 * then safe inline markup (links, highlights, newlines) is applied.
 */
(function (global) {
  "use strict";

  const CACHE_KEY = "sappling_content_cache";

  const PLATFORM_ICONS = {
    instagram:
      "M176,24H80A56.06,56.06,0,0,0,24,80v96a56.06,56.06,0,0,0,56,56h96a56.06,56.06,0,0,0,56-56V80A56.06,56.06,0,0,0,176,24ZM128,176a48,48,0,1,1,48-48A48.05,48.05,0,0,1,128,176Zm60-96a12,12,0,1,1,12-12A12,12,0,0,1,188,80Zm-28,48a32,32,0,1,1-32-32A32,32,0,0,1,160,128Z",
    twitter:
      "M215,219.85a8,8,0,0,1-7,4.15H160a8,8,0,0,1-6.75-3.71l-40.49-63.63L53.92,221.38a8,8,0,0,1-11.84-10.76l61.77-68L41.25,44.3A8,8,0,0,1,48,32H96a8,8,0,0,1,6.75,3.71l40.49,63.63,58.84-64.72a8,8,0,0,1,11.84,10.76l-61.77,67.95,62.6,98.38A8,8,0,0,1,215,219.85Z",
    github:
      "M216,104v8a56.06,56.06,0,0,1-48.44,55.47A39.8,39.8,0,0,1,176,192v40a8,8,0,0,1-8,8H104a8,8,0,0,1-8-8V216H72a40,40,0,0,1-40-40A24,24,0,0,0,8,152a8,8,0,0,1,0-16,40,40,0,0,1,40,40,24,24,0,0,0,24,24H96v-8a39.8,39.8,0,0,1,8.44-24.53A56.06,56.06,0,0,1,56,112v-8a58.14,58.14,0,0,1,7.69-28.32A59.78,59.78,0,0,1,69.07,28,8,8,0,0,1,76,24a59.75,59.75,0,0,1,48,24h24a59.75,59.75,0,0,1,48-24,8,8,0,0,1,6.93,4,59.74,59.74,0,0,1,5.37,47.68A58,58,0,0,1,216,104Z",
    youtube:
      "M234.33,69.52a24,24,0,0,0-14.49-16.4C185.56,39.88,131,40,128,40s-57.56-.12-91.84,13.12a24,24,0,0,0-14.49,16.4C19.08,79.5,16,97.74,16,128s3.08,48.5,5.67,58.48a24,24,0,0,0,14.49,16.41C69,215.56,120.4,216,127.34,216h1.32c6.94,0,58.37-.44,91.18-13.11a24,24,0,0,0,14.49-16.41c2.59-10,5.67-28.22,5.67-58.48S236.92,79.5,234.33,69.52Zm-73.74,65-40,28A8,8,0,0,1,108,156V100a8,8,0,0,1,12.59-6.55l40,28a8,8,0,0,1,0,13.1Z",
    reddit:
      "M248,104a32,32,0,0,0-52.94-24.19c-16.75-8.9-36.76-14.28-57.66-15.53l5.19-31.17,17.72,2.72a24,24,0,1,0,2.87-15.74l-26-4a8,8,0,0,0-9.11,6.59L121.2,64.16c-21.84.94-42.82,6.38-60.26,15.65a32,32,0,0,0-42.59,47.74A59,59,0,0,0,16,144c0,21.93,12,42.35,33.91,57.49C70.88,216,98.61,224,128,224s57.12-8,78.09-22.51C228,186.35,240,165.93,240,144a59,59,0,0,0-2.35-16.45A32.16,32.16,0,0,0,248,104ZM72,128a16,16,0,1,1,16,16A16,16,0,0,1,72,128Zm91.75,55.07a76.18,76.18,0,0,1-71.5,0,8,8,0,1,1,7.5-14.14,60.18,60.18,0,0,0,56.5,0,8,8,0,1,1,7.5,14.14ZM168,144a16,16,0,1,1,16-16A16,16,0,0,1,168,144Z",
    discord:
      "M247.51,174.39,218,58a16.08,16.08,0,0,0-13-11.88l-36.06-5.92a16.22,16.22,0,0,0-18.26,11.88l-.21.85a4,4,0,0,0,3.27,4.93,155.62,155.62,0,0,1,24.41,5.62,8.2,8.2,0,0,1,5.62,9.7,8,8,0,0,1-10.19,5.64,155.4,155.4,0,0,0-90.8-.1,8.22,8.22,0,0,1-10.28-4.81,8,8,0,0,1,5.08-10.33,156.85,156.85,0,0,1,24.72-5.72,4,4,0,0,0,3.27-4.93l-.21-.85A16.21,16.21,0,0,0,87.08,40.21L51,46.13A16.08,16.08,0,0,0,38,58L8.49,174.39a15.94,15.94,0,0,0,9.06,18.51l67,29.71a16.17,16.17,0,0,0,21.71-9.1l3.49-9.45a4,4,0,0,0-3.27-5.35,158.13,158.13,0,0,1-28.63-6.2,8.2,8.2,0,0,1-5.61-9.67,8,8,0,0,1,10.2-5.66,155.59,155.59,0,0,0,91.12,0,8,8,0,0,1,10.19,5.65,8.19,8.19,0,0,1-5.61,9.68,157.84,157.84,0,0,1-28.62,6.2,4,4,0,0,0-3.27,5.35l3.49,9.45a16.18,16.18,0,0,0,21.71,9.1l67-29.71A15.94,15.94,0,0,0,247.51,174.39ZM92,152a12,12,0,1,1,12-12A12,12,0,0,1,92,152Zm72,0a12,12,0,1,1,12-12A12,12,0,0,1,164,152Z",
    email:
      "M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48Zm-8,144H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z",
    website:
      "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm87.63,96H175.8a139.27,139.27,0,0,0-24.22-72.42A88.24,88.24,0,0,1,215.63,120ZM128,215.86c-15.65-18.37-27.15-45.55-31.34-79.86h62.68C155.15,170.31,143.65,197.49,128,215.86ZM96.66,120c4.19-34.31,15.69-61.49,31.34-79.86,15.65,18.37,27.15,45.55,31.34,79.86Zm7.76-72.42A139.27,139.27,0,0,0,80.2,120H40.37A88.24,88.24,0,0,1,104.42,47.58ZM40.37,136H80.2a139.27,139.27,0,0,0,24.22,72.42A88.24,88.24,0,0,1,40.37,136Zm111.21,72.42A139.27,139.27,0,0,0,175.8,136h39.83A88.24,88.24,0,0,1,151.58,208.42Z"
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function unescapeBasicEntities(str) {
    return String(str)
      .replace(/&amp;/g, "&")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"');
  }

  /**
   * Allow only http(s), mailto, and safe relative URLs.
   * Returns null if the URL is empty or uses a disallowed scheme (e.g. javascript:, data:).
   */
  function sanitizeUrl(rawUrl) {
    if (typeof rawUrl !== "string") return null;
    var cleaned = rawUrl.replace(/[\u0000-\u001F\u007F]/g, "").trim();
    if (!cleaned) return null;
    if (cleaned.indexOf("//") === 0) return null;

    var schemeMatch = cleaned.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
    if (schemeMatch) {
      var scheme = schemeMatch[1].toLowerCase();
      if (scheme !== "http" && scheme !== "https" && scheme !== "mailto") {
        return null;
      }
      return cleaned;
    }

    // Relative URL (e.g., #projects, index.html, ./Projects/, /about)
    if (/^[#./?a-zA-Z0-9_-]/.test(cleaned)) {
      return cleaned;
    }
    return null;
  }

  /**
   * Allow http(s), safe relative image paths, and raster data:image/*;base64 URIs
   * (for image <img> sources only, never for <a> links).
   */
  function sanitizeImageUrl(rawUrl) {
    if (typeof rawUrl !== "string") return null;
    var cleaned = rawUrl.replace(/[\u0000-\u001F\u007F]/g, "").trim();
    if (!cleaned) return null;
    if (/^data:image\/(png|jpeg|jpg|gif|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(cleaned)) {
      return cleaned;
    }
    var url = sanitizeUrl(cleaned);
    if (!url || /^mailto:/i.test(url) || url.indexOf("#") === 0) {
      return null;
    }
    return url;
  }

  /**
   * Escape HTML first, then convert:
   *   [text](url) and [[text]](url) -> <a href="..." class="project-title-link">text</a>
   *   ==text== -> <span class="highlight">text</span>
   *   \n -> <br>
   */
  function parseInlineMarkup(rawText) {
    var escaped = escapeHtml(rawText == null ? "" : String(rawText));
    var linkTokens = [];

    // Extract [text](url) allowing one level of inner brackets and balanced URL parens
    var withPlaceholders = escaped.replace(
      /\[((?:[^\[\]\r\n]|\[[^\[\]\r\n]*\])+)\]\(((?:[^()\s\r\n]|\([^()\s\r\n]*\))+)\)/g,
      function (match, linkLabel, rawEscapedUrl) {
        var decodedUrl = unescapeBasicEntities(rawEscapedUrl);
        var safeUrl = sanitizeUrl(decodedUrl);
        if (!safeUrl) {
          return linkLabel;
        }
        var labelHtml = linkLabel.replace(
          /==([^=\r\n]+(?:=[^=\r\n]+)*)==/g,
          '<span class="highlight">$1</span>'
        );
        var isExternal = /^https?:/i.test(safeUrl);
        var extraAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
        var anchorHtml =
          '<a href="' +
          escapeHtml(safeUrl) +
          '" class="project-title-link"' +
          extraAttrs +
          ">" +
          labelHtml +
          "</a>";
        var token = "\u0000LINK" + linkTokens.length + "\u0000";
        linkTokens.push(anchorHtml);
        return token;
      }
    );

    var withHighlights = withPlaceholders.replace(
      /==([^=\r\n]+(?:=[^=\r\n]+)*)==/g,
      '<span class="highlight">$1</span>'
    );

    var withBreaks = withHighlights.replace(/\r?\n/g, "<br>");

    return withBreaks.replace(/\u0000LINK(\d+)\u0000/g, function (_, idx) {
      return linkTokens[Number(idx)] || "";
    });
  }

  function isPlainObject(val) {
    return val !== null && typeof val === "object" && !Array.isArray(val);
  }

  function validateContent(data) {
    var errors = [];
    if (!isPlainObject(data)) {
      return { valid: false, errors: ["Root content must be a JSON object."] };
    }

    // brand
    if (!isPlainObject(data.brand)) {
      errors.push("Missing 'brand' object.");
    } else {
      if (typeof data.brand.name !== "string" || !data.brand.name.trim()) {
        errors.push("'brand.name' must be a non-empty string.");
      }
      if (typeof data.brand.suffix !== "string") {
        errors.push("'brand.suffix' must be a string.");
      }
      if (typeof data.brand.copyrightName !== "string" || !data.brand.copyrightName.trim()) {
        errors.push("'brand.copyrightName' must be a non-empty string.");
      }
    }

    // nav
    if (!Array.isArray(data.nav) || data.nav.length === 0) {
      errors.push("'nav' must be a non-empty array.");
    } else {
      data.nav.forEach(function (item, idx) {
        if (!isPlainObject(item)) {
          errors.push("nav[" + idx + "] must be an object.");
          return;
        }
        if (typeof item.label !== "string" || !item.label.trim()) {
          errors.push("nav[" + idx + "].label must be a non-empty string.");
        }
        if (!sanitizeUrl(item.href)) {
          errors.push("nav[" + idx + "].href must be a valid http(s), mailto, or relative URL.");
        }
      });
    }

    // hero
    if (!isPlainObject(data.hero)) {
      errors.push("Missing 'hero' object.");
    } else {
      if (typeof data.hero.title !== "string" || !data.hero.title.trim()) {
        errors.push("'hero.title' must be a non-empty string.");
      }
      if (data.hero.profilePic !== undefined) {
        if (typeof data.hero.profilePic !== "string") {
          errors.push("'hero.profilePic' must be a string.");
        } else if (data.hero.profilePic.trim() && !sanitizeImageUrl(data.hero.profilePic)) {
          errors.push("'hero.profilePic' must be a valid image path or http(s) URL.");
        }
      }
      if (data.hero.statusNote !== undefined && typeof data.hero.statusNote !== "string") {
        errors.push("'hero.statusNote' must be a string.");
      }
      if (!Array.isArray(data.hero.paragraphs)) {
        errors.push("'hero.paragraphs' must be an array.");
      } else {
        data.hero.paragraphs.forEach(function (p, idx) {
          if (typeof p !== "string") {
            errors.push("hero.paragraphs[" + idx + "] must be a string.");
          }
        });
      }
      if (!Array.isArray(data.hero.buttons)) {
        errors.push("'hero.buttons' must be an array.");
      } else {
        data.hero.buttons.forEach(function (btn, idx) {
          if (!isPlainObject(btn)) {
            errors.push("hero.buttons[" + idx + "] must be an object.");
            return;
          }
          if (typeof btn.label !== "string" || !btn.label.trim()) {
            errors.push("hero.buttons[" + idx + "].label must be a non-empty string.");
          }
          if (!sanitizeUrl(btn.href)) {
            errors.push("hero.buttons[" + idx + "].href must be a valid URL.");
          }
        });
      }
    }

    // recentActivity
    if (!isPlainObject(data.recentActivity)) {
      errors.push("Missing 'recentActivity' object.");
    } else {
      if (typeof data.recentActivity.title !== "string" || !data.recentActivity.title.trim()) {
        errors.push("'recentActivity.title' must be a non-empty string.");
      }
      if (!Array.isArray(data.recentActivity.items)) {
        errors.push("'recentActivity.items' must be an array.");
      } else {
        data.recentActivity.items.forEach(function (item, idx) {
          if (typeof item !== "string" || !item.trim()) {
            errors.push("recentActivity.items[" + idx + "] must be a non-empty string.");
          }
        });
      }
    }

    // projects
    if (!isPlainObject(data.projects)) {
      errors.push("Missing 'projects' object.");
    } else {
      if (typeof data.projects.title !== "string" || !data.projects.title.trim()) {
        errors.push("'projects.title' must be a non-empty string.");
      }
      if (!Array.isArray(data.projects.items)) {
        errors.push("'projects.items' must be an array.");
      } else {
        data.projects.items.forEach(function (proj, idx) {
          if (!isPlainObject(proj)) {
            errors.push("projects.items[" + idx + "] must be an object.");
            return;
          }
          if (typeof proj.name !== "string" || !proj.name.trim()) {
            errors.push("projects.items[" + idx + "].name must be a non-empty string.");
          }
          if (!sanitizeUrl(proj.url)) {
            errors.push("projects.items[" + idx + "].url must be a valid URL.");
          }
          if (typeof proj.description !== "string") {
            errors.push("projects.items[" + idx + "].description must be a string.");
          }
        });
      }
    }

    // githubChart
    if (!isPlainObject(data.githubChart)) {
      errors.push("Missing 'githubChart' object.");
    } else {
      if (typeof data.githubChart.title !== "string" || !data.githubChart.title.trim()) {
        errors.push("'githubChart.title' must be a non-empty string.");
      }
      if (
        typeof data.githubChart.username !== "string" ||
        !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(data.githubChart.username.trim())
      ) {
        errors.push("'githubChart.username' must be a valid GitHub username.");
      }
    }

    // social
    if (!Array.isArray(data.social)) {
      errors.push("'social' must be an array.");
    } else {
      data.social.forEach(function (soc, idx) {
        if (!isPlainObject(soc)) {
          errors.push("social[" + idx + "] must be an object.");
          return;
        }
        if (typeof soc.platform !== "string" || !soc.platform.trim()) {
          errors.push("social[" + idx + "].platform must be a non-empty string.");
        }
        if (!sanitizeUrl(soc.url)) {
          errors.push("social[" + idx + "].url must be a valid URL.");
        }
      });
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function renderNavLinks(navContainer, navItems, markActive) {
    if (!navContainer) return;
    navContainer.innerHTML = "";
    navItems.forEach(function (item, idx) {
      if (idx > 0) {
        var sep = document.createElement("span");
        sep.className = "nav-separator";
        sep.textContent = "|";
        navContainer.appendChild(sep);
      }
      var link = document.createElement("a");
      link.className = "nav-link" + (markActive && item.active ? " active" : "");
      link.href = sanitizeUrl(item.href) || "#";
      link.textContent = item.label;
      navContainer.appendChild(link);
    });
  }

  function createSvgIcon(platformKey) {
    var key = String(platformKey || "").toLowerCase().trim();
    var pathData = PLATFORM_ICONS[key] || PLATFORM_ICONS.website;
    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("xmlns", svgNS);
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("viewBox", "0 0 256 256");

    var path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", pathData);
    svg.appendChild(path);
    return svg;
  }

  function updateFooterYear() {
    var yearEl = document.getElementById("footer-year");
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
  }

  function renderContent(data) {
    var check = validateContent(data);
    if (!check.valid) {
      console.warn("renderContent skipped invalid data:", check.errors);
      return false;
    }

    // Header & Footer Brand
    var navBrandEl = document.getElementById("nav-brand");
    if (navBrandEl) {
      navBrandEl.textContent = data.brand.name + " ";
      if (data.brand.suffix) {
        var span = document.createElement("span");
        span.textContent = data.brand.suffix;
        navBrandEl.appendChild(span);
      }
    }

    var footerBrandEl = document.getElementById("footer-brand");
    if (footerBrandEl) {
      footerBrandEl.textContent = data.brand.suffix
        ? data.brand.name + " " + data.brand.suffix
        : data.brand.name;
    }

    var copyrightNameEl = document.getElementById("footer-copyright-name");
    if (copyrightNameEl) {
      copyrightNameEl.textContent = data.brand.copyrightName;
    }
    updateFooterYear();

    // Shared Nav Links
    renderNavLinks(document.getElementById("header-nav-links"), data.nav, true);
    renderNavLinks(document.getElementById("footer-nav-links"), data.nav, false);

    // Hero
    var heroTitleEl = document.getElementById("hero-title");
    if (heroTitleEl) {
      heroTitleEl.textContent = data.hero.title;
    }

    var avatarWrapEl = document.getElementById("hero-avatar-wrap");
    var avatarFrameEl = document.getElementById("hero-avatar-frame");
    var avatarImgEl = document.getElementById("hero-avatar-img");
    if (avatarFrameEl && avatarImgEl) {
      var picSource = data.hero._previewProfilePic || data.hero.profilePic || "";
      var safePic = sanitizeImageUrl(picSource);
      if (safePic) {
        avatarImgEl.src = safePic;
        avatarImgEl.alt = (data.hero.title || "Profile") + " profile picture";
        avatarFrameEl.style.display = "";
        if (avatarWrapEl) avatarWrapEl.classList.remove("is-empty");
      } else {
        avatarImgEl.removeAttribute("src");
        avatarFrameEl.style.display = "none";
        if (avatarWrapEl) avatarWrapEl.classList.add("is-empty");
      }
    }

    var statusPillEl = document.getElementById("hero-status-pill");
    var statusNoteEl = document.getElementById("hero-status-note");
    if (statusPillEl && statusNoteEl) {
      var noteText = typeof data.hero.statusNote === "string" ? data.hero.statusNote.trim() : "";
      if (noteText) {
        statusNoteEl.innerHTML = parseInlineMarkup(noteText);
        statusPillEl.style.display = "";
      } else {
        statusNoteEl.textContent = "";
        statusPillEl.style.display = "none";
      }
    }

    var heroParagraphsEl = document.getElementById("hero-paragraphs");
    if (heroParagraphsEl) {
      heroParagraphsEl.innerHTML = "";
      data.hero.paragraphs.forEach(function (paraText) {
        var p = document.createElement("p");
        p.className = "hero-content";
        p.innerHTML = parseInlineMarkup(paraText);
        heroParagraphsEl.appendChild(p);
      });
    }

    var heroButtonsEl = document.getElementById("hero-buttons");
    if (heroButtonsEl) {
      heroButtonsEl.innerHTML = "";
      data.hero.buttons.forEach(function (btn, idx) {
        var a = document.createElement("a");
        var variant = btn.variant === "secondary" || (btn.variant !== "primary" && idx > 0)
          ? "btn-secondary"
          : "btn-primary";
        a.className = "btn " + variant;
        a.href = sanitizeUrl(btn.href) || "#";
        a.textContent = btn.label;
        heroButtonsEl.appendChild(a);
      });
    }

    // Recent Activity
    var activityTitleEl = document.getElementById("recent-activity-title");
    if (activityTitleEl) {
      activityTitleEl.textContent = data.recentActivity.title;
    }

    var activityListEl = document.getElementById("recent-activity-list");
    if (activityListEl) {
      activityListEl.innerHTML = "";
      data.recentActivity.items.forEach(function (itemText) {
        var li = document.createElement("li");
        li.className = "task-item";

        var box = document.createElement("span");
        box.className = "task-checkbox";

        var content = document.createElement("span");
        content.innerHTML = parseInlineMarkup(itemText);

        li.appendChild(box);
        li.appendChild(content);
        activityListEl.appendChild(li);
      });
    }

    // Recent Projects
    var projectsTitleEl = document.getElementById("recent-projects-title");
    if (projectsTitleEl) {
      projectsTitleEl.textContent = data.projects.title;
    }

    var projectsListEl = document.getElementById("recent-projects-list");
    if (projectsListEl) {
      projectsListEl.innerHTML = "";
      data.projects.items.forEach(function (proj) {
        var li = document.createElement("li");
        li.className = "project-item";

        var link = document.createElement("a");
        var safeProjUrl = sanitizeUrl(proj.url) || "#";
        link.href = safeProjUrl;
        if (/^https?:/i.test(safeProjUrl)) {
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        link.className = "project-title-link";
        link.textContent = "[" + proj.name + "]";

        var desc = document.createElement("span");
        desc.className = "project-desc";
        desc.innerHTML = "- " + parseInlineMarkup(proj.description);

        li.appendChild(link);
        li.appendChild(desc);
        projectsListEl.appendChild(li);
      });
    }

    // GitHub Chart Card
    var chartTitleEl = document.getElementById("github-chart-title");
    if (chartTitleEl) {
      chartTitleEl.textContent = data.githubChart.title;
    }
    var username = data.githubChart.username.trim();
    var chartLinkEl = document.getElementById("github-chart-link");
    if (chartLinkEl) {
      chartLinkEl.href = "https://github.com/" + encodeURIComponent(username);
    }
    var chartImgEl = document.getElementById("github-chart-img");
    if (chartImgEl) {
      var expectedSrc = "https://ghchart.rshah.org/E4397D/" + encodeURIComponent(username);
      if (chartImgEl.getAttribute("src") !== expectedSrc) {
        chartImgEl.src = expectedSrc;
      }
      chartImgEl.alt = username + "'s GitHub contributions chart";
    }

    // Social Links
    var socialListEl = document.getElementById("social-list");
    if (socialListEl) {
      socialListEl.innerHTML = "";
      data.social.forEach(function (soc) {
        var a = document.createElement("a");
        a.href = sanitizeUrl(soc.url) || "#";
        a.className = "social-icon";
        if (String(soc.platform).toLowerCase() === "github") {
          a.id = "github-icon-footer";
        }
        a.setAttribute("aria-label", soc.ariaLabel || soc.platform);
        a.appendChild(createSvgIcon(soc.platform));
        socialListEl.appendChild(a);
      });
    }

    document.dispatchEvent(new CustomEvent("contentRendered", { detail: data }));
    return true;
  }

  function loadAndRender() {
    updateFooterYear();

    // 1. Render cached content immediately if available
    try {
      var cachedRaw = global.localStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        var cached = JSON.parse(cachedRaw);
        renderContent(cached);
      }
    } catch (err) {
      console.warn("Could not read cached content:", err);
    }

    // 2. Fetch fresh content.json with cache-busting query
    fetch("content.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) {
          throw new Error("HTTP " + res.status);
        }
        return res.json();
      })
      .then(function (freshData) {
        if (renderContent(freshData)) {
          try {
            global.localStorage.setItem(CACHE_KEY, JSON.stringify(freshData));
          } catch (storageErr) {
            console.warn("Could not cache content:", storageErr);
          }
        }
      })
      .catch(function (err) {
        console.warn("Using fallback/cached content (content.json fetch failed):", err);
      });
  }

  global.SiteRenderer = {
    CACHE_KEY: CACHE_KEY,
    PLATFORM_ICONS: PLATFORM_ICONS,
    escapeHtml: escapeHtml,
    sanitizeUrl: sanitizeUrl,
    sanitizeImageUrl: sanitizeImageUrl,
    parseInlineMarkup: parseInlineMarkup,
    validateContent: validateContent,
    renderContent: renderContent,
  };

  // Auto-run only on the public index page (not when imported into admin.html)
  var isAdminPage = document.body && document.body.dataset.adminPage === "true";
  if (!isAdminPage) {
    var params = new URLSearchParams(global.location.search);
    var isPreview = params.get("preview") === "1";

    if (isPreview) {
      updateFooterYear();
      // Listen for live draft payloads from admin.html
      global.addEventListener("message", function (event) {
        if (event.source !== global.parent) return;
        if (
          global.location.origin &&
          global.location.origin !== "null" &&
          event.origin !== global.location.origin
        ) {
          return;
        }
        if (event.data && event.data.type === "sappling-preview-content") {
          renderContent(event.data.payload);
        }
      });
      if (global.parent && global.parent !== global) {
        global.parent.postMessage({ type: "sappling-preview-ready" }, "*");
      }
    } else {
      loadAndRender();
    }
  }
})(window);
