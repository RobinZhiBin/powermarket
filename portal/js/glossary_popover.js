/* ============================================================================
 * PMS·LAB | 专业术语浮窗与抽屉词典交互引擎 (Terminology Popover + Drawer)
 * 100% Offline · Zero External Dependencies · Portal & Standalone Lesson Ready
 * Requires: window.PMS_GLOSSARY (from portal/data/glossary.js)
 * Exposes:  window.PMSGlossaryUI
 * ============================================================================ */

(function (global) {
  "use strict";

  var SKIP_TAGS = {
    SCRIPT: true,
    STYLE: true,
    NOSCRIPT: true,
    SVG: true,
    MATH: true,
    CODE: true,
    PRE: true,
    KBD: true,
    SAMP: true,
    A: true,
    BUTTON: true,
    H1: true,
    H2: true,
    H3: true,
    INPUT: true,
    TEXTAREA: true,
    SELECT: true,
    OPTION: true,
    IFRAME: true,
    CANVAS: true,
    VIDEO: true,
    AUDIO: true
  };

  var DEFAULT_SECTION_SELECTOR =
    "section, article, .lesson-section, .md-body, .card, .panel, .module-card, main";

  var INTERNAL_SKIP_SELECTOR =
    ".no-glossary, .term-tip, .pms-glossary-popover, .pms-glossary-drawer, .pms-glossary-popover-backdrop, .pms-glossary-drawer-backdrop";

  var HOVER_SHOW_DELAY = 120;
  var HOVER_HIDE_DELAY = 190;
  var MOBILE_BREAKPOINT = 640;

  // Internal Singleton State
  var initialized = false;
  var termsList = [];
  var categoriesList = [];
  var termsById = Object.create(null);
  var categoriesByName = Object.create(null);
  var aliasToTermId = Object.create(null);
  var compiledRegex = null;

  // DOM Nodes
  var popoverEl = null;
  var popoverBackdropEl = null;
  var drawerEl = null;
  var drawerBackdropEl = null;
  var drawerSearchInput = null;
  var drawerSearchClear = null;
  var drawerCatsEl = null;
  var drawerMetaCountEl = null;
  var drawerExpandBtn = null;
  var drawerListEl = null;
  var drawerBodyEl = null;

  // Active Popover State
  var activeTermId = null;
  var activeAnchorEl = null;
  var isPopoverOpen = false;
  var isPinned = false;
  var historyStack = [];
  var showTimer = null;
  var hideTimer = null;
  var pendingHoverEl = null;
  var lastPointerType = "mouse";

  // Active Drawer State
  var isDrawerOpen = false;
  var drawerQuery = "";
  var drawerCategory = "all";
  var expandedIds = Object.create(null);
  var highlightedTermId = null;
  var drawerReturnFocusEl = null;

  // --------------------------------------------------------------------------
  // Utilities
  // --------------------------------------------------------------------------

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function isAsciiWordChar(ch) {
    if (!ch) return false;
    var code = ch.charCodeAt(0);
    return (
      (code >= 48 && code <= 57) || // 0-9
      (code >= 65 && code <= 90) || // A-Z
      (code >= 97 && code <= 122) || // a-z
      code === 95 // _
    );
  }

  function isMobileViewport() {
    return (global.innerWidth || document.documentElement.clientWidth || 1024) <= MOBILE_BREAKPOINT;
  }

  function clearTimers() {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function getCategoryStyle(categoryName) {
    var cat = categoriesByName[categoryName];
    if (!cat) {
      return {
        color: "#0F52BA",
        bg: "#EEF4FC",
        border: "#C4D9F7",
        shortName: categoryName || "专业术语"
      };
    }
    return cat;
  }

  function getGlossarySource() {
    return global.PMS_GLOSSARY || null;
  }

  // --------------------------------------------------------------------------
  // Index & Matcher Compilation
  // --------------------------------------------------------------------------

  function buildIndex() {
    var src = getGlossarySource();
    if (!src || !Array.isArray(src.terms)) {
      termsList = [];
      categoriesList = [];
      termsById = Object.create(null);
      categoriesByName = Object.create(null);
      aliasToTermId = Object.create(null);
      compiledRegex = null;
      return false;
    }

    termsList = src.terms.slice();
    categoriesList = Array.isArray(src.categories) ? src.categories.slice() : [];
    termsById = Object.create(null);
    categoriesByName = Object.create(null);
    aliasToTermId = Object.create(null);

    for (var c = 0; c < categoriesList.length; c++) {
      var cat = categoriesList[c];
      if (cat && cat.name) {
        categoriesByName[cat.name] = cat;
      }
    }

    var allAliases = [];
    var seenAlias = Object.create(null);

    for (var i = 0; i < termsList.length; i++) {
      var t = termsList[i];
      if (!t || !t.id) continue;
      termsById[t.id] = t;

      var aliases = Array.isArray(t.aliases) ? t.aliases : [];
      for (var j = 0; j < aliases.length; j++) {
        var alias = String(aliases[j] || "").trim();
        if (!alias) continue;
        if (!seenAlias[alias]) {
          seenAlias[alias] = true;
          aliasToTermId[alias] = t.id;
          allAliases.push(alias);
        }
      }
    }

    // Sort longest-first so compound terms always win over shorter substrings
    allAliases.sort(function (a, b) {
      if (b.length !== a.length) return b.length - a.length;
      return a < b ? -1 : a > b ? 1 : 0;
    });

    if (allAliases.length > 0) {
      var pattern = allAliases.map(escapeRegex).join("|");
      compiledRegex = new RegExp(pattern, "g");
    } else {
      compiledRegex = null;
    }

    return true;
  }

  function resolveTermId(idOrAlias) {
    if (!idOrAlias) return null;
    if (termsById[idOrAlias]) return idOrAlias;
    if (aliasToTermId[idOrAlias]) return aliasToTermId[idOrAlias];
    var trimmed = String(idOrAlias).trim();
    if (termsById[trimmed]) return trimmed;
    if (aliasToTermId[trimmed]) return aliasToTermId[trimmed];
    return null;
  }

  // --------------------------------------------------------------------------
  // DOM Scaffolding (Popover + Slide-over Drawer)
  // --------------------------------------------------------------------------

  function ensureShellDOM() {
    if (!document.body) return;

    if (!popoverBackdropEl) {
      popoverBackdropEl = document.createElement("div");
      popoverBackdropEl.className = "pms-glossary-popover-backdrop";
      popoverBackdropEl.setAttribute("aria-hidden", "true");
      popoverBackdropEl.addEventListener("click", function () {
        closePopover();
      });
      document.body.appendChild(popoverBackdropEl);
    }

    if (!popoverEl) {
      popoverEl = document.createElement("aside");
      popoverEl.className = "pms-glossary-popover";
      popoverEl.setAttribute("role", "dialog");
      popoverEl.setAttribute("aria-modal", "false");
      popoverEl.setAttribute("aria-label", "专业术语解释卡片");
      popoverEl.setAttribute("aria-hidden", "true");

      // Hover bridge: keeping mouse inside popover cancels hide timer
      popoverEl.addEventListener("mouseenter", function () {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
      });

      popoverEl.addEventListener("mouseleave", function () {
        if (!isPinned && !isMobileViewport()) {
          scheduleHide();
        }
      });

      // Delegated clicks inside popover
      popoverEl.addEventListener("click", function (ev) {
        var target = ev.target;
        if (!target || !target.closest) return;

        var closeBtn = target.closest(".pms-gp-close");
        if (closeBtn) {
          ev.preventDefault();
          ev.stopPropagation();
          closePopover(true);
          return;
        }

        var backBtn = target.closest(".pms-gp-back");
        if (backBtn) {
          ev.preventDefault();
          ev.stopPropagation();
          if (historyStack.length > 0) {
            var prevId = historyStack.pop();
            renderPopoverTerm(prevId, activeAnchorEl, { keepPinned: isPinned, pushHistory: false });
          }
          return;
        }

        var drawerBtn = target.closest(".pms-gp-open-drawer");
        if (drawerBtn) {
          ev.preventDefault();
          ev.stopPropagation();
          var targetId = activeTermId;
          closePopover(false);
          openDrawer(targetId || "");
          return;
        }

        var relatedChip = target.closest(".pms-gp-chip[data-related-term]");
        if (relatedChip) {
          ev.preventDefault();
          ev.stopPropagation();
          var nextId = relatedChip.getAttribute("data-related-term");
          if (nextId && termsById[nextId]) {
            if (activeTermId && activeTermId !== nextId) {
              historyStack.push(activeTermId);
            }
            isPinned = true;
            renderPopoverTerm(nextId, activeAnchorEl, { keepPinned: true, pushHistory: false });
          }
        }
      });

      document.body.appendChild(popoverEl);
    }

    if (!drawerBackdropEl) {
      drawerBackdropEl = document.createElement("div");
      drawerBackdropEl.className = "pms-glossary-drawer-backdrop";
      drawerBackdropEl.setAttribute("aria-hidden", "true");
      drawerBackdropEl.addEventListener("click", function () {
        closeDrawer();
      });
      document.body.appendChild(drawerBackdropEl);
    }

    if (!drawerEl) {
      drawerEl = document.createElement("aside");
      drawerEl.className = "pms-glossary-drawer";
      drawerEl.setAttribute("role", "dialog");
      drawerEl.setAttribute("aria-modal", "true");
      drawerEl.setAttribute("aria-label", "电力现货市场专业术语词典");
      drawerEl.setAttribute("aria-hidden", "true");

      drawerEl.innerHTML =
        '<div class="pms-gd-header">' +
          '<div>' +
            '<div class="pms-gd-title-row">' +
              '<h2 class="pms-gd-title">电力现货专业术语词典</h2>' +
              '<span class="pms-gd-badge" id="pms-gd-total-badge">' + termsList.length + ' 词条 · ' + categoriesList.length + ' 领域</span>' +
            '</div>' +
            '<p class="pms-gd-subtitle">面向电网仿真 · 电力信息化 · AI 交易工程师（2025–2026 规则基准）</p>' +
          '</div>' +
          '<button type="button" class="pms-gd-close" aria-label="关闭词典抽屉">&times;</button>' +
        '</div>' +
        '<div class="pms-gd-controls">' +
          '<div class="pms-gd-search-wrap">' +
            '<span class="pms-gd-search-icon" aria-hidden="true">' +
              '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<circle cx="11" cy="11" r="7"></circle>' +
                '<line x1="21" y1="21" x2="16.65" y2="16.65"></line>' +
              '</svg>' +
            '</span>' +
            '<input type="search" class="pms-gd-search-input" placeholder="检索术语、缩写（LMP / SCUC / 136 / MPC / PnL）..." autocomplete="off" />' +
            '<button type="button" class="pms-gd-search-clear" aria-label="清空检索" hidden>&times;</button>' +
          '</div>' +
          '<div class="pms-gd-cats" role="tablist" aria-label="术语分类筛选"></div>' +
          '<div class="pms-gd-meta">' +
            '<span class="pms-gd-meta-count">显示 ' + termsList.length + ' / ' + termsList.length + ' 项</span>' +
            '<button type="button" class="pms-gd-expand-toggle">全部展开</button>' +
          '</div>' +
        '</div>' +
        '<div class="pms-gd-body">' +
          '<div class="pms-gd-list"></div>' +
        '</div>';

      drawerSearchInput = drawerEl.querySelector(".pms-gd-search-input");
      drawerSearchClear = drawerEl.querySelector(".pms-gd-search-clear");
      drawerCatsEl = drawerEl.querySelector(".pms-gd-cats");
      drawerMetaCountEl = drawerEl.querySelector(".pms-gd-meta-count");
      drawerExpandBtn = drawerEl.querySelector(".pms-gd-expand-toggle");
      drawerListEl = drawerEl.querySelector(".pms-gd-list");
      drawerBodyEl = drawerEl.querySelector(".pms-gd-body");

      drawerEl.querySelector(".pms-gd-close").addEventListener("click", function () {
        closeDrawer();
      });

      drawerSearchInput.addEventListener("input", function () {
        drawerQuery = drawerSearchInput.value || "";
        drawerSearchClear.hidden = drawerQuery.length === 0;
        highlightedTermId = null;
        renderDrawerList();
      });

      drawerSearchClear.addEventListener("click", function () {
        drawerQuery = "";
        drawerSearchInput.value = "";
        drawerSearchClear.hidden = true;
        highlightedTermId = null;
        renderDrawerList();
        drawerSearchInput.focus();
      });

      drawerCatsEl.addEventListener("click", function (ev) {
        var chip = ev.target && ev.target.closest ? ev.target.closest(".pms-gd-cat-chip") : null;
        if (!chip) return;
        drawerCategory = chip.getAttribute("data-cat") || "all";
        highlightedTermId = null;
        renderDrawerCategories();
        renderDrawerList();
      });

      drawerExpandBtn.addEventListener("click", function () {
        var filtered = searchTerms(drawerQuery, drawerCategory);
        var allExpanded = filtered.length > 0 && filtered.every(function (t) { return !!expandedIds[t.id]; });
        if (allExpanded) {
          for (var i = 0; i < filtered.length; i++) {
            delete expandedIds[filtered[i].id];
          }
        } else {
          for (var j = 0; j < filtered.length; j++) {
            expandedIds[filtered[j].id] = true;
          }
        }
        renderDrawerList();
      });

      drawerListEl.addEventListener("click", function (ev) {
        var target = ev.target;
        if (!target || !target.closest) return;

        var resetBtn = target.closest(".pms-gd-reset-btn");
        if (resetBtn) {
          drawerQuery = "";
          drawerCategory = "all";
          drawerSearchInput.value = "";
          drawerSearchClear.hidden = true;
          highlightedTermId = null;
          renderDrawerCategories();
          renderDrawerList();
          return;
        }

        var relChip = target.closest(".pms-gp-chip[data-drawer-jump]");
        if (relChip) {
          ev.preventDefault();
          var jumpId = relChip.getAttribute("data-drawer-jump");
          if (jumpId && termsById[jumpId]) {
            jumpToTermInDrawer(jumpId);
          }
          return;
        }

        var headBtn = target.closest(".pms-gd-card-head[data-term-id]");
        if (headBtn) {
          var tid = headBtn.getAttribute("data-term-id");
          if (!tid) return;
          if (expandedIds[tid]) {
            delete expandedIds[tid];
          } else {
            expandedIds[tid] = true;
          }
          highlightedTermId = null;
          var card = headBtn.closest(".pms-gd-card");
          if (card) {
            var nowExpanded = !!expandedIds[tid];
            card.classList.toggle("is-expanded", nowExpanded);
            card.classList.remove("is-highlighted");
            headBtn.setAttribute("aria-expanded", nowExpanded ? "true" : "false");
          }
          updateDrawerExpandBtnLabel(searchTerms(drawerQuery, drawerCategory));
        }
      });

      document.body.appendChild(drawerEl);
      renderDrawerCategories();
      renderDrawerList();
    }
  }

  // --------------------------------------------------------------------------
  // Popover Rendering & Smart Viewport Positioning
  // --------------------------------------------------------------------------

  function buildPopoverHTML(term) {
    var catStyle = getCategoryStyle(term.category);
    var catPillStyle =
      "color:" + escHtml(catStyle.color) +
      ";background:" + escHtml(catStyle.bg) +
      ";border-color:" + escHtml(catStyle.border) + ";";

    var backHtml = "";
    if (historyStack.length > 0) {
      var prevTerm = termsById[historyStack[historyStack.length - 1]];
      var prevLabel = prevTerm ? prevTerm.term.replace(/（[^）]*）/g, "").slice(0, 10) : "上一词条";
      backHtml =
        '<button type="button" class="pms-gp-back" title="返回上一词条">' +
          "← " + escHtml(prevLabel) +
        "</button>";
    }

    var relatedHtml = "";
    if (Array.isArray(term.related) && term.related.length > 0) {
      var chips = [];
      for (var i = 0; i < term.related.length; i++) {
        var rid = term.related[i];
        var rTerm = termsById[rid];
        if (!rTerm) continue;
        chips.push(
          '<button type="button" class="pms-gp-chip" data-related-term="' + escHtml(rTerm.id) + '">' +
            escHtml(rTerm.term) +
          "</button>"
        );
      }
      if (chips.length > 0) {
        relatedHtml =
          '<div class="pms-gp-related">' +
            '<div class="pms-gp-label">关联词条 · 点击直达</div>' +
            '<div class="pms-gp-related-list">' + chips.join("") + "</div>" +
          "</div>";
      }
    }

    return (
      '<div class="pms-gp-sheet-handle" aria-hidden="true"></div>' +
      '<div class="pms-gp-topbar">' +
        '<div class="pms-gp-topbar-left">' +
          '<span class="pms-gp-cat" style="' + catPillStyle + '">' + escHtml(term.category) + "</span>" +
          backHtml +
        "</div>" +
        '<div class="pms-gp-topbar-right">' +
          '<button type="button" class="pms-gp-open-drawer" title="在术语词典中浏览全部">词典 ↗</button>' +
          '<button type="button" class="pms-gp-close" aria-label="关闭术语解释">&times;</button>' +
        "</div>" +
      "</div>" +
      '<div class="pms-gp-scroll">' +
        '<div class="pms-gp-head">' +
          '<h3 class="pms-gp-title">' + escHtml(term.term) + "</h3>" +
          (term.en ? '<div class="pms-gp-en">' + escHtml(term.en) + "</div>" : "") +
        "</div>" +
        '<div class="pms-gp-oneliner">' + escHtml(term.oneliner) + "</div>" +
        '<div class="pms-gp-section">' +
          '<div class="pms-gp-label">专业背景与市场意义</div>' +
          '<p class="pms-gp-text">' + escHtml(term.background) + "</p>" +
        "</div>" +
        '<div class="pms-gp-bridge">' +
          '<div class="pms-gp-bridge-head"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>工程师视角桥接（仿真 · 信息化 · AI）</div>' +
          '<p class="pms-gp-bridge-text">' + escHtml(term.engineerBridge) + "</p>" +
        "</div>" +
        (term.formulaOrPolicy
          ? '<div class="pms-gp-formula">' +
              '<div class="pms-gp-formula-head">核心公式 / 政策文号</div>' +
              '<div class="pms-gp-formula-body">' + escHtml(term.formulaOrPolicy) + "</div>" +
            "</div>"
          : "") +
        relatedHtml +
      "</div>"
    );
  }

  function positionPopover() {
    if (!popoverEl || !isPopoverOpen) return;

    var mobile = isMobileViewport();
    popoverEl.classList.toggle("is-mobile-sheet", mobile);

    if (mobile) {
      popoverEl.classList.remove("is-above", "is-below");
      popoverEl.style.top = "";
      popoverEl.style.left = "";
      popoverEl.style.maxHeight = "";
      if (popoverBackdropEl) {
        popoverBackdropEl.classList.add("is-open");
        popoverBackdropEl.setAttribute("aria-hidden", "false");
      }
      return;
    }

    if (popoverBackdropEl) {
      popoverBackdropEl.classList.remove("is-open");
      popoverBackdropEl.setAttribute("aria-hidden", "true");
    }

    var vw = global.innerWidth || document.documentElement.clientWidth || 1024;
    var vh = global.innerHeight || document.documentElement.clientHeight || 768;
    var margin = 12;
    var gap = 10;

    var popW = popoverEl.offsetWidth || Math.min(380, vw - margin * 2);
    var maxAllowedH = Math.max(180, Math.min(680, vh - margin * 2));
    popoverEl.style.maxHeight = maxAllowedH + "px";
    var popH = Math.min(popoverEl.offsetHeight || 300, maxAllowedH);

    if (!activeAnchorEl || !document.body.contains(activeAnchorEl)) {
      var fallbackLeft = Math.max(margin, Math.round((vw - popW) / 2));
      var fallbackTop = Math.max(margin, Math.round((vh - popH) / 2));
      popoverEl.style.left = fallbackLeft + "px";
      popoverEl.style.top = fallbackTop + "px";
      popoverEl.classList.remove("is-above", "is-below");
      return;
    }

    var rect = activeAnchorEl.getBoundingClientRect();

    // If anchor scrolled completely outside viewport while unpinned, close cleanly
    if (!isPinned && (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw)) {
      closePopover(false);
      return;
    }

    var spaceBelow = vh - rect.bottom - gap - margin;
    var spaceAbove = rect.top - gap - margin;

    var placeBelow = true;
    var top = 0;

    if (spaceBelow >= popH) {
      placeBelow = true;
      top = rect.bottom + gap;
    } else if (spaceAbove >= popH) {
      placeBelow = false;
      top = rect.top - gap - popH;
    } else if (spaceBelow >= spaceAbove) {
      placeBelow = true;
      var availBelow = Math.max(160, vh - Math.max(margin, rect.bottom + gap) - margin);
      if (rect.bottom + gap + 160 <= vh - margin) {
        popoverEl.style.maxHeight = Math.min(maxAllowedH, availBelow) + "px";
        top = rect.bottom + gap;
      } else {
        popoverEl.style.maxHeight = maxAllowedH + "px";
        top = Math.max(margin, vh - margin - Math.min(popoverEl.offsetHeight || popH, maxAllowedH));
      }
    } else {
      placeBelow = false;
      var availAbove = Math.max(160, rect.top - gap - margin);
      if (availAbove >= 180) {
        popoverEl.style.maxHeight = Math.min(maxAllowedH, availAbove) + "px";
        var actualH = Math.min(popoverEl.offsetHeight || popH, availAbove);
        top = Math.max(margin, rect.top - gap - actualH);
      } else {
        popoverEl.style.maxHeight = maxAllowedH + "px";
        top = margin;
      }
    }

    // Final hard clamp vertically so popover NEVER clips top or bottom edge
    var finalH = popoverEl.offsetHeight || popH;
    if (top + finalH > vh - margin) {
      top = Math.max(margin, vh - margin - finalH);
    }
    if (top < margin) {
      top = margin;
    }

    // Horizontal center with viewport clamp
    var anchorCenterX = rect.left + rect.width / 2;
    var left = Math.round(anchorCenterX - popW / 2);
    if (left + popW > vw - margin) {
      left = vw - margin - popW;
    }
    if (left < margin) {
      left = margin;
    }

    var arrowX = Math.max(18, Math.min(popW - 18, Math.round(anchorCenterX - left)));

    popoverEl.style.left = Math.round(left) + "px";
    popoverEl.style.top = Math.round(top) + "px";
    popoverEl.style.setProperty("--arrow-x", arrowX + "px");
    popoverEl.classList.toggle("is-below", placeBelow);
    popoverEl.classList.toggle("is-above", !placeBelow);
  }

  function setActiveAnchor(el) {
    if (activeAnchorEl && activeAnchorEl !== el) {
      activeAnchorEl.classList.remove("is-active");
    }
    activeAnchorEl = el || null;
    if (activeAnchorEl) {
      activeAnchorEl.classList.add("is-active");
    }
  }

  function renderPopoverTerm(termId, anchorEl, opts) {
    ensureInitialized();
    var resolvedId = resolveTermId(termId);
    if (!resolvedId) return false;
    var term = termsById[resolvedId];
    if (!term || !popoverEl) return false;

    clearTimers();

    var options = opts || {};
    if (options.resetHistory) {
      historyStack = [];
    }
    if (typeof options.pinned === "boolean") {
      isPinned = options.pinned;
    } else if (options.keepPinned) {
      isPinned = true;
    }

    setActiveAnchor(anchorEl || activeAnchorEl);
    activeTermId = resolvedId;
    isPopoverOpen = true;

    // Measure off-flash before revealing
    popoverEl.classList.remove("is-open");
    popoverEl.classList.add("is-measuring");
    popoverEl.innerHTML = buildPopoverHTML(term);

    var scrollArea = popoverEl.querySelector(".pms-gp-scroll");
    if (scrollArea) scrollArea.scrollTop = 0;

    popoverEl.classList.toggle("is-pinned", isPinned);
    popoverEl.setAttribute("aria-hidden", "false");
    popoverEl.setAttribute("aria-modal", isMobileViewport() ? "true" : "false");

    positionPopover();

    popoverEl.classList.remove("is-measuring");
    popoverEl.classList.add("is-open");
    return true;
  }

  function openPopover(termId, anchorEl, options) {
    var opts = options || {};
    return renderPopoverTerm(termId, anchorEl, {
      pinned: opts.pinned !== undefined ? !!opts.pinned : true,
      resetHistory: opts.resetHistory !== undefined ? !!opts.resetHistory : true
    });
  }

  function closePopover(restoreFocus) {
    clearTimers();
    pendingHoverEl = null;

    var prevAnchor = activeAnchorEl;
    isPopoverOpen = false;
    isPinned = false;
    activeTermId = null;
    historyStack = [];

    setActiveAnchor(null);

    if (popoverEl) {
      popoverEl.classList.remove("is-open", "is-pinned", "is-measuring", "is-above", "is-below", "is-mobile-sheet");
      popoverEl.setAttribute("aria-hidden", "true");
    }
    if (popoverBackdropEl) {
      popoverBackdropEl.classList.remove("is-open");
      popoverBackdropEl.setAttribute("aria-hidden", "true");
    }

    if (restoreFocus && prevAnchor && typeof prevAnchor.focus === "function" && document.body.contains(prevAnchor)) {
      prevAnchor.focus();
    }
  }

  function scheduleHide() {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      hideTimer = null;
      if (!isPinned) {
        closePopover(false);
      }
    }, HOVER_HIDE_DELAY);
  }

  // --------------------------------------------------------------------------
  // Searchable Slide-over Drawer
  // --------------------------------------------------------------------------

  function searchTerms(query, category) {
    var catFilter = category && category !== "all" ? category : null;
    var q = String(query || "").trim().toLowerCase();
    var out = [];

    for (var i = 0; i < termsList.length; i++) {
      var t = termsList[i];
      if (catFilter && t.category !== catFilter) continue;
      if (q) {
        var haystack = [
          t.id,
          t.term,
          t.en,
          t.category,
          (t.aliases || []).join(" "),
          t.oneliner,
          t.background,
          t.engineerBridge,
          t.formulaOrPolicy
        ]
          .join(" ")
          .toLowerCase();
        if (haystack.indexOf(q) === -1) continue;
      }
      out.push(t);
    }
    return out;
  }

  function renderDrawerCategories() {
    if (!drawerCatsEl) return;
    var counts = Object.create(null);
    for (var i = 0; i < termsList.length; i++) {
      var catName = termsList[i].category;
      counts[catName] = (counts[catName] || 0) + 1;
    }

    var html =
      '<button type="button" class="pms-gd-cat-chip' +
      (drawerCategory === "all" ? " is-active" : "") +
      '" data-cat="all" role="tab" aria-selected="' +
      (drawerCategory === "all" ? "true" : "false") +
      '">全部 (' + termsList.length + ")</button>";

    for (var c = 0; c < categoriesList.length; c++) {
      var cat = categoriesList[c];
      var active = drawerCategory === cat.name;
      html +=
        '<button type="button" class="pms-gd-cat-chip' +
        (active ? " is-active" : "") +
        '" data-cat="' + escHtml(cat.name) +
        '" role="tab" aria-selected="' + (active ? "true" : "false") + '">' +
        escHtml(cat.shortName || cat.name) + " (" + (counts[cat.name] || 0) + ")</button>";
    }

    drawerCatsEl.innerHTML = html;
  }

  function updateDrawerExpandBtnLabel(filtered) {
    if (!drawerExpandBtn) return;
    var allExpanded =
      filtered.length > 0 &&
      filtered.every(function (t) {
        return !!expandedIds[t.id];
      });
    drawerExpandBtn.textContent = allExpanded ? "全部收起" : "全部展开";
    drawerExpandBtn.hidden = filtered.length === 0;
  }

  function renderDrawerList() {
    if (!drawerListEl) return;
    var filtered = searchTerms(drawerQuery, drawerCategory);

    if (drawerMetaCountEl) {
      drawerMetaCountEl.textContent = "显示 " + filtered.length + " / " + termsList.length + " 项";
    }
    updateDrawerExpandBtnLabel(filtered);

    if (filtered.length === 0) {
      drawerListEl.innerHTML =
        '<div class="pms-gd-empty">' +
          '<p class="pms-gd-empty-title">未检索到匹配的电力市场术语</p>' +
          '<p class="pms-gd-empty-sub">试试检索“LMP”、“SCUC”、“136”、“CfD”、“MPC”、“LCOS”或“PnL”</p>' +
          '<button type="button" class="pms-gd-reset-btn">重置筛选条件</button>' +
        "</div>";
      return;
    }

    var parts = [];
    for (var i = 0; i < filtered.length; i++) {
      var t = filtered[i];
      var catStyle = getCategoryStyle(t.category);
      var catPillStyle =
        "color:" + escHtml(catStyle.color) +
        ";background:" + escHtml(catStyle.bg) +
        ";border-color:" + escHtml(catStyle.border) + ";";
      var isExp = !!expandedIds[t.id];
      var isHi = highlightedTermId === t.id;

      var relChips = [];
      if (Array.isArray(t.related)) {
        for (var r = 0; r < t.related.length; r++) {
          var rt = termsById[t.related[r]];
          if (!rt) continue;
          relChips.push(
            '<button type="button" class="pms-gp-chip" data-drawer-jump="' + escHtml(rt.id) + '">' +
              escHtml(rt.term) +
            "</button>"
          );
        }
      }

      parts.push(
        '<article class="pms-gd-card' +
          (isExp ? " is-expanded" : "") +
          (isHi ? " is-highlighted" : "") +
          '" data-card-term="' + escHtml(t.id) + '">' +
          '<button type="button" class="pms-gd-card-head" data-term-id="' + escHtml(t.id) +
            '" aria-expanded="' + (isExp ? "true" : "false") + '">' +
            '<div class="pms-gd-card-main">' +
              '<div class="pms-gd-card-top">' +
                '<span class="pms-gd-card-term">' + escHtml(t.term) + "</span>" +
                '<span class="pms-gd-card-cat" style="' + catPillStyle + '">' + escHtml(catStyle.shortName || t.category) + "</span>" +
              "</div>" +
              (t.en ? '<div class="pms-gd-card-en">' + escHtml(t.en) + "</div>" : "") +
              '<p class="pms-gd-card-oneliner">' + escHtml(t.oneliner) + "</p>" +
            "</div>" +
            '<svg class="pms-gd-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<polyline points="6 9 12 15 18 9"></polyline>' +
            "</svg>" +
          "</button>" +
          '<div class="pms-gd-card-detail">' +
            '<div class="pms-gd-detail-block">' +
              '<div class="pms-gp-label">专业背景与市场意义</div>' +
              '<p class="pms-gp-text">' + escHtml(t.background) + "</p>" +
            "</div>" +
            '<div class="pms-gd-detail-block pms-gp-bridge">' +
              '<div class="pms-gp-bridge-head"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>工程师视角桥接（仿真 · 信息化 · AI）</div>' +
              '<p class="pms-gp-bridge-text">' + escHtml(t.engineerBridge) + "</p>" +
            "</div>" +
            (t.formulaOrPolicy
              ? '<div class="pms-gd-detail-block pms-gp-formula">' +
                  '<div class="pms-gp-formula-head">核心公式 / 政策文号</div>' +
                  '<div class="pms-gp-formula-body">' + escHtml(t.formulaOrPolicy) + "</div>" +
                "</div>"
              : "") +
            (relChips.length > 0
              ? '<div class="pms-gd-detail-block pms-gp-related">' +
                  '<div class="pms-gp-label">关联词条</div>' +
                  '<div class="pms-gp-related-list">' + relChips.join("") + "</div>" +
                "</div>"
              : "") +
          "</div>" +
        "</article>"
      );
    }

    drawerListEl.innerHTML = parts.join("");
  }

  function jumpToTermInDrawer(termId) {
    if (!termsById[termId]) return;
    drawerCategory = "all";
    drawerQuery = "";
    if (drawerSearchInput) drawerSearchInput.value = "";
    if (drawerSearchClear) drawerSearchClear.hidden = true;
    expandedIds[termId] = true;
    highlightedTermId = termId;
    renderDrawerCategories();
    renderDrawerList();

    var cardEl = drawerListEl ? drawerListEl.querySelector('.pms-gd-card[data-card-term="' + termId + '"]') : null;
    if (cardEl && typeof cardEl.scrollIntoView === "function") {
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function openDrawer(initialCategoryOrQuery) {
    ensureInitialized();
    if (!drawerEl) return;

    closePopover(false);
    drawerReturnFocusEl = document.activeElement;

    var arg = typeof initialCategoryOrQuery === "string" ? initialCategoryOrQuery.trim() : "";

    if (!arg) {
      // Keep clean default view showing all terms
      drawerCategory = "all";
      drawerQuery = "";
      highlightedTermId = null;
    } else if (termsById[arg]) {
      drawerCategory = "all";
      drawerQuery = "";
      expandedIds[arg] = true;
      highlightedTermId = arg;
    } else {
      // Check if argument matches a category name or category id
      var matchedCatName = null;
      for (var c = 0; c < categoriesList.length; c++) {
        if (
          categoriesList[c].name === arg ||
          categoriesList[c].id === arg ||
          categoriesList[c].shortName === arg
        ) {
          matchedCatName = categoriesList[c].name;
          break;
        }
      }
      if (matchedCatName) {
        drawerCategory = matchedCatName;
        drawerQuery = "";
        highlightedTermId = null;
      } else {
        drawerCategory = "all";
        drawerQuery = arg;
        highlightedTermId = null;
      }
    }

    if (drawerSearchInput) drawerSearchInput.value = drawerQuery;
    if (drawerSearchClear) drawerSearchClear.hidden = drawerQuery.length === 0;

    renderDrawerCategories();
    renderDrawerList();

    isDrawerOpen = true;
    drawerEl.classList.add("is-open");
    drawerEl.setAttribute("aria-hidden", "false");
    if (drawerBackdropEl) {
      drawerBackdropEl.classList.add("is-open");
      drawerBackdropEl.setAttribute("aria-hidden", "false");
    }

    if (highlightedTermId) {
      var cardEl = drawerListEl.querySelector('.pms-gd-card[data-card-term="' + highlightedTermId + '"]');
      if (cardEl && typeof cardEl.scrollIntoView === "function") {
        setTimeout(function () {
          cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
      }
    } else if (drawerBodyEl) {
      drawerBodyEl.scrollTop = 0;
    }

    if (drawerSearchInput && !isMobileViewport()) {
      setTimeout(function () {
        if (isDrawerOpen && drawerSearchInput) drawerSearchInput.focus();
      }, 80);
    }
  }

  function closeDrawer() {
    if (!isDrawerOpen) return;
    isDrawerOpen = false;
    if (drawerEl) {
      drawerEl.classList.remove("is-open");
      drawerEl.setAttribute("aria-hidden", "true");
    }
    if (drawerBackdropEl) {
      drawerBackdropEl.classList.remove("is-open");
      drawerBackdropEl.setAttribute("aria-hidden", "true");
    }
    if (
      drawerReturnFocusEl &&
      typeof drawerReturnFocusEl.focus === "function" &&
      document.body.contains(drawerReturnFocusEl)
    ) {
      drawerReturnFocusEl.focus();
    }
    drawerReturnFocusEl = null;
  }

  function toggleDrawer(initialCategoryOrQuery) {
    if (isDrawerOpen) {
      closeDrawer();
    } else {
      openDrawer(initialCategoryOrQuery);
    }
  }

  // --------------------------------------------------------------------------
  // Safe Prose Auto-Annotation (First Occurrence Per Section)
  // --------------------------------------------------------------------------

  function shouldSkipElement(el, extraSkipSelector) {
    if (!el || el.nodeType !== 1) return true;
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.isContentEditable) return true;
    if (el.matches && el.matches(INTERNAL_SKIP_SELECTOR)) return true;
    if (extraSkipSelector && el.matches && el.matches(extraSkipSelector)) return true;
    return false;
  }

  function hasSkippedAncestor(node, stopRoot, extraSkipSelector) {
    var cur = node.parentNode;
    while (cur && cur !== stopRoot && cur.nodeType === 1) {
      if (shouldSkipElement(cur, extraSkipSelector)) return true;
      cur = cur.parentNode;
    }
    if (cur === stopRoot && cur && cur.nodeType === 1) {
      if (shouldSkipElement(cur, extraSkipSelector)) return true;
    }
    return false;
  }

  function findSectionScope(node, rootEl, sectionSelector) {
    var cur = node.nodeType === 1 ? node : node.parentNode;
    while (cur && cur !== rootEl && cur.nodeType === 1) {
      if (sectionSelector && cur.matches && cur.matches(sectionSelector)) {
        return cur;
      }
      cur = cur.parentNode;
    }
    return rootEl;
  }

  function enhancePreMarkedTerms(rootEl, sectionCounts, sectionTotals, sectionSelector) {
    var preMarked = rootEl.querySelectorAll(".term-tip[data-term]");
    for (var i = 0; i < preMarked.length; i++) {
      var el = preMarked[i];
      var rawId = el.getAttribute("data-term");
      var resolved = resolveTermId(rawId);
      if (resolved && resolved !== rawId) {
        el.setAttribute("data-term", resolved);
      }
      if (el.tagName !== "BUTTON") {
        if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
        if (!el.hasAttribute("role")) el.setAttribute("role", "button");
      }
      if (!el.hasAttribute("aria-haspopup")) {
        el.setAttribute("aria-haspopup", "dialog");
      }
      if (resolved) {
        var scope = findSectionScope(el, rootEl, sectionSelector);
        var map = sectionCounts.get(scope);
        if (!map) {
          map = Object.create(null);
          sectionCounts.set(scope, map);
        }
        map[resolved] = (map[resolved] || 0) + 1;
        sectionTotals.set(scope, (sectionTotals.get(scope) || 0) + 1);
      }
    }
  }

  function annotateContainer(rootEl, options) {
    ensureInitialized();
    var target =
      typeof rootEl === "string"
        ? document.querySelector(rootEl)
        : rootEl || document.body;

    if (!target || target.nodeType !== 1 || !compiledRegex) {
      return { annotatedCount: 0, uniqueTerms: 0, skipped: true };
    }

    var opts = options || {};
    var maxPerTerm = typeof opts.maxPerTerm === "number" ? opts.maxPerTerm : 1;
    var maxTotalPerSection =
      typeof opts.maxTotalPerSection === "number" ? opts.maxTotalPerSection : 18;
    var sectionSelector =
      typeof opts.sectionSelector === "string" ? opts.sectionSelector : DEFAULT_SECTION_SELECTOR;
    var extraSkipSelector = typeof opts.skipSelector === "string" ? opts.skipSelector : "";
    var excludeMap = Object.create(null);
    if (Array.isArray(opts.excludeTermIds)) {
      for (var e = 0; e < opts.excludeTermIds.length; e++) {
        excludeMap[opts.excludeTermIds[e]] = true;
      }
    }

    var sectionCounts = new WeakMap();
    var sectionTotals = new WeakMap();

    // Respect and enhance any hand-authored <span class="term-tip" data-term="...">
    enhancePreMarkedTerms(target, sectionCounts, sectionTotals, sectionSelector);

    // Phase 1: Collect candidate text nodes without mutating DOM
    var textNodes = [];
    var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null, false);
    var current;
    while ((current = walker.nextNode())) {
      var val = current.nodeValue;
      if (!val || val.length < 2 || !val.trim()) continue;
      if (hasSkippedAncestor(current, target, extraSkipSelector)) continue;
      textNodes.push(current);
    }

    // Phase 2: Replace first valid occurrences per section with accessible <button class="term-tip">
    var annotatedCount = 0;
    var uniqueSet = Object.create(null);

    for (var n = 0; n < textNodes.length; n++) {
      var textNode = textNodes[n];
      var text = textNode.nodeValue;
      if (!text) continue;

      var scope = findSectionScope(textNode, target, sectionSelector);
      var scopeTotal = sectionTotals.get(scope) || 0;
      if (scopeTotal >= maxTotalPerSection) continue;

      var scopeMap = sectionCounts.get(scope);
      if (!scopeMap) {
        scopeMap = Object.create(null);
        sectionCounts.set(scope, scopeMap);
      }

      compiledRegex.lastIndex = 0;
      var matches = [];
      var m;

      while ((m = compiledRegex.exec(text)) !== null) {
        var matchedText = m[0];
        var startIdx = m.index;
        var endIdx = startIdx + matchedText.length;

        // Enforce strict ASCII word boundary on ASCII edges to prevent false partial matches
        var firstCh = matchedText.charAt(0);
        var lastCh = matchedText.charAt(matchedText.length - 1);
        if (isAsciiWordChar(firstCh) && startIdx > 0 && isAsciiWordChar(text.charAt(startIdx - 1))) {
          compiledRegex.lastIndex = startIdx + 1;
          continue;
        }
        if (isAsciiWordChar(lastCh) && endIdx < text.length && isAsciiWordChar(text.charAt(endIdx))) {
          compiledRegex.lastIndex = startIdx + 1;
          continue;
        }

        var termId = aliasToTermId[matchedText];
        if (!termId || excludeMap[termId]) continue;

        var used = scopeMap[termId] || 0;
        if (used >= maxPerTerm) continue;
        if (scopeTotal >= maxTotalPerSection) break;

        scopeMap[termId] = used + 1;
        scopeTotal += 1;
        sectionTotals.set(scope, scopeTotal);
        uniqueSet[termId] = true;
        annotatedCount += 1;

        matches.push({
          start: startIdx,
          end: endIdx,
          text: matchedText,
          termId: termId
        });
      }

      if (matches.length === 0) continue;

      var frag = document.createDocumentFragment();
      var cursor = 0;
      for (var k = 0; k < matches.length; k++) {
        var item = matches[k];
        if (item.start > cursor) {
          frag.appendChild(document.createTextNode(text.slice(cursor, item.start)));
        }
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "term-tip";
        btn.setAttribute("data-term", item.termId);
        btn.setAttribute("aria-haspopup", "dialog");
        btn.textContent = item.text;
        frag.appendChild(btn);
        cursor = item.end;
      }
      if (cursor < text.length) {
        frag.appendChild(document.createTextNode(text.slice(cursor)));
      }

      if (textNode.parentNode) {
        textNode.parentNode.replaceChild(frag, textNode);
      }
    }

    return {
      annotatedCount: annotatedCount,
      uniqueTerms: Object.keys(uniqueSet).length,
      skipped: false
    };
  }

  // --------------------------------------------------------------------------
  // Global Delegated Event Listeners (Hover Intent, Pinning, Keyboard, Scroll)
  // --------------------------------------------------------------------------

  function getTermTipFromEvent(ev) {
    var target = ev.target;
    if (!target || !target.closest) return null;
    var el = target.closest(".term-tip[data-term]");
    if (!el) return null;
    if (popoverEl && popoverEl.contains(el)) return null;
    return el;
  }

  function bindGlobalListeners() {
    document.addEventListener(
      "pointerdown",
      function (ev) {
        if (ev && ev.pointerType) {
          lastPointerType = ev.pointerType;
        }
      },
      true
    );

    // Delegated hover enter (desktop mouse only; respects pinned state)
    document.addEventListener("mouseover", function (ev) {
      if (isMobileViewport() || lastPointerType === "touch") return;
      var tip = getTermTipFromEvent(ev);
      if (!tip) return;
      if (ev.relatedTarget && tip.contains(ev.relatedTarget)) return;

      // Never disrupt a user-pinned popover via casual hover
      if (isPinned) return;

      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }

      var tid = resolveTermId(tip.getAttribute("data-term"));
      if (!tid) return;

      if (isPopoverOpen && activeAnchorEl === tip && activeTermId === tid) {
        return;
      }

      pendingHoverEl = tip;
      if (showTimer) clearTimeout(showTimer);
      showTimer = setTimeout(function () {
        showTimer = null;
        if (pendingHoverEl === tip && !isPinned && document.body.contains(tip)) {
          renderPopoverTerm(tid, tip, { pinned: false, resetHistory: true });
        }
      }, HOVER_SHOW_DELAY);
    });

    // Delegated hover leave
    document.addEventListener("mouseout", function (ev) {
      var tip = getTermTipFromEvent(ev);
      if (!tip) return;
      if (ev.relatedTarget && tip.contains(ev.relatedTarget)) return;

      if (pendingHoverEl === tip) {
        pendingHoverEl = null;
        if (showTimer) {
          clearTimeout(showTimer);
          showTimer = null;
        }
      }

      if (isPopoverOpen && !isPinned && !isMobileViewport()) {
        if (ev.relatedTarget && popoverEl && popoverEl.contains(ev.relatedTarget)) {
          return;
        }
        scheduleHide();
      }
    });

    // Delegated click: pin popover (or toggle off if clicking same pinned trigger)
    document.addEventListener("click", function (ev) {
      var tip = getTermTipFromEvent(ev);
      if (tip) {
        ev.preventDefault();
        ev.stopPropagation();

        var tid = resolveTermId(tip.getAttribute("data-term"));
        if (!tid) return;

        if (isPopoverOpen && isPinned && activeAnchorEl === tip && activeTermId === tid) {
          closePopover(false);
          return;
        }

        renderPopoverTerm(tid, tip, { pinned: true, resetHistory: true });
        return;
      }

      // Click outside popover closes pinned popover
      if (isPopoverOpen && popoverEl && !popoverEl.contains(ev.target)) {
        closePopover(false);
      }
    });

    // Keyboard activation for non-button pre-marked <span class="term-tip" tabindex="0">
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        if (isPopoverOpen) {
          ev.preventDefault();
          closePopover(true);
          return;
        }
        if (isDrawerOpen) {
          ev.preventDefault();
          closeDrawer();
          return;
        }
      }

      if (ev.key === "Enter" || ev.key === " ") {
        var tip = getTermTipFromEvent(ev);
        if (tip && tip.tagName !== "BUTTON") {
          ev.preventDefault();
          var tid = resolveTermId(tip.getAttribute("data-term"));
          if (tid) {
            if (isPopoverOpen && isPinned && activeAnchorEl === tip) {
              closePopover(true);
            } else {
              renderPopoverTerm(tid, tip, { pinned: true, resetHistory: true });
            }
          }
        }
      }
    });

    // Keep popover anchored & clamped on scroll (capture phase catches nested scroll containers)
    var rafPending = false;
    function onViewportMove() {
      if (!isPopoverOpen || rafPending) return;
      rafPending = true;
      global.requestAnimationFrame(function () {
        rafPending = false;
        if (isPopoverOpen) {
          positionPopover();
        }
      });
    }

    global.addEventListener("scroll", onViewportMove, true);
    global.addEventListener("resize", onViewportMove, { passive: true });
  }

  // --------------------------------------------------------------------------
  // Initialization & Public API
  // --------------------------------------------------------------------------

  function ensureInitialized() {
    if (initialized) {
      if (termsList.length === 0 && getGlossarySource()) {
        buildIndex();
      }
      if (!popoverEl && document.body) {
        ensureShellDOM();
      }
      return;
    }
    init();
  }

  function init(options) {
    buildIndex();
    if (document.body) {
      ensureShellDOM();
    }
    if (!initialized) {
      initialized = true;
      bindGlobalListeners();
    }
    if (options && options.autoAnnotate) {
      annotateContainer(
        typeof options.autoAnnotate === "boolean" ? document.body : options.autoAnnotate,
        options.annotateOptions
      );
    }
    return api;
  }

  var api = {
    init: init,
    annotateContainer: annotateContainer,
    openPopover: openPopover,
    closePopover: closePopover,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    toggleDrawer: toggleDrawer,
    getTerm: function (idOrAlias) {
      ensureInitialized();
      var id = resolveTermId(idOrAlias);
      return id ? termsById[id] : null;
    },
    getAllTerms: function () {
      ensureInitialized();
      return termsList.slice();
    },
    getCategories: function () {
      ensureInitialized();
      return categoriesList.slice();
    },
    searchTerms: function (query, category) {
      ensureInitialized();
      return searchTerms(query, category);
    },
    getStats: function () {
      ensureInitialized();
      return {
        version: (getGlossarySource() && getGlossarySource().version) || "1.0.0",
        termCount: termsList.length,
        categoryCount: categoriesList.length
      };
    }
  };

  global.PMSGlossaryUI = api;

  // Auto-initialize cleanly once DOM is ready so pre-marked .term-tip works immediately
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        init();
      });
    } else {
      init();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
