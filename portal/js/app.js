/* ============================================================================
 * PMS·LAB | 新能源电力现货市场与交易研学系统 — Frontend Application Engine
 * 100% Offline · Zero External Dependencies · file:// & http:// Compatible
 * ============================================================================ */

(function () {
  "use strict";

  // Catalog is lazy-loaded ONLY after successful authentication so unauthenticated
  // visits to HTTPS/Nginx never trigger 401 on protected portal/data/catalog.js
  let CATALOG = window.PMS_CATALOG || null;
  let catalogLoadPromise = null;

  const STORAGE_KEYS = {
    SESSION: "pms_lab_session_v1",
    ROLE: "pms_lab_role_v1",
    PROGRESS: "pms_lab_progress_v1",
    SIDEBAR: "pms_lab_sidebar_collapsed_v1",
    OFFLINE_LOGIN_COUNT: "pms_offline_login_count",
  };

  // True 7-segment chamfered hexagonal SVG geometry (viewBox 0 0 28 48)
  const SEG7_PATHS = {
    a: "M 5,3 L 23,3 L 20,7 L 8,7 Z",
    b: "M 24.5,4.5 L 24.5,22.5 L 20.5,19.5 L 20.5,8.5 Z",
    c: "M 24.5,25.5 L 24.5,43.5 L 20.5,39.5 L 20.5,28.5 Z",
    d: "M 5,45 L 23,45 L 20,41 L 8,41 Z",
    e: "M 3.5,25.5 L 3.5,43.5 L 7.5,39.5 L 7.5,28.5 Z",
    f: "M 3.5,4.5 L 3.5,22.5 L 7.5,19.5 L 7.5,8.5 Z",
    g: "M 5.5,24 L 8.5,21.5 L 19.5,21.5 L 22.5,24 L 19.5,26.5 L 8.5,26.5 Z",
  };

  const SEG7_MAP = {
    "0": "abcdef",
    "1": "bc",
    "2": "abged",
    "3": "abgcd",
    "4": "fgbc",
    "5": "afgcd",
    "6": "afgecd",
    "7": "abc",
    "8": "abcdefg",
    "9": "abcdfg",
  };

  const SEG7_KEYS = ["a", "b", "c", "d", "e", "f", "g"];

  const APP_VERSION = "3.1.3";
  const OFFLINE_DEMO_USER = "powermarket";
  const OFFLINE_DEMO_PASS = "PMS@2026";
  const VALID_ROLES = ["grid-sim", "power-it", "ai-quant"];

  const CHANGELOG_ENTRIES = [
    {
      version: "V3.1.3",
      date: "2026-12-31",
      tag: "功能新增",
      badgeClass: "badge-blue",
      title: "左下角版本说明与维护更新日志浮窗",
      desc: "左下角新增版本号入口与维护记录浮窗，完整沉淀功能演进时间线；静态资源升级 ?v=3.1.3。",
    },
    {
      version: "V3.1.2",
      date: "2026-12-31",
      tag: "体验优化",
      badgeClass: "badge-emerald",
      title: "静态资源防缓存与中屏笔记本适配",
      desc: "全站 CSS/JS 与动态 catalog.js 接入版本号防缓存参数，Nginx 启用 Cache-Control: no-cache 并保留 4 项安全头；修复 1024–1280px 中等视口 KPI 与顶栏裁切。",
    },
    {
      version: "V3.1.1",
      date: "2026-12-31",
      tag: "功能新增",
      badgeClass: "badge-blue",
      title: "双端 6 位 7 段式 SVG 数码管登录计数器",
      desc: "在登录页与左下角上线工业调度台风 6 位 7 段数码管；后端认证服务新增原子落盘持久化接口（/api/auth/stats），容器重启不丢失且离线 file:// 自动回退。",
    },
    {
      version: "V3.1.0",
      date: "2026-12-31",
      tag: "安全发布",
      badgeClass: "badge-amber",
      title: "统一账号登录、GitHub 开源与 ECS HTTPS 上线",
      desc: "精简登录页为统一账号密码登录并新增 copyright 金智科技 2027 落款；上线零依赖 Python PBKDF2 认证 + Nginx :9321 Let's Encrypt IP 证书与 auth_request 全站鉴权；同步公开仓库 RobinZhiBin/powermarket。",
    },
    {
      version: "V3.0.1",
      date: "2026-12-26",
      tag: "内容整合",
      badgeClass: "badge-indigo",
      title: "整合《电力市场推行痛点与瓶颈深度研究报告》",
      desc: "新增一级「深度研究报告」4 模式模块（出版级嵌窗 / 术语浮窗全文 / 4 份底稿与 C1–C13 真源 / 4 图画廊），图谱中心扩容至 36 张 2× 高清图，全库 567 条链接 0 断链。",
    },
    {
      version: "V3.0.0",
      date: "2026-12-26",
      tag: "课程里程碑",
      badgeClass: "badge-emerald",
      title: "五阶段全课程建成与 60 词条纯 Unicode 术语百科",
      desc: "补齐第 03、04、05 课互动课堂、18 组高清图与 3 份 Python 仿真脚本，术语库扩至 60 词条纯 Unicode 上下标，全站汇聚 5 课 / 16 实验室 / 5 脚本。",
    },
    {
      version: "V2.1.0",
      date: "2026-12-26",
      tag: "架构重构",
      badgeClass: "badge-indigo",
      title: "概念图谱中心、分章聚焦模式与术语浮窗",
      desc: "补齐 8 组概念框架/系统/结构图并上线全屏灯箱；课程升级默认「分章聚焦步进模式」与 30 秒核心结论 TL;DR；推出 48 词条悬停/点击专业术语浮窗。",
    },
    {
      version: "V2.0.0",
      date: "2026-12-26",
      tag: "系统上线",
      badgeClass: "badge-slate",
      title: "PMS·LAB 研学系统平台重构与第二课发布",
      desc: "搭建登录页、课题目录、政策中心、文献库、仿真台与 ⌘K 全局检索；发布第 02 课（纯 JS 两阶段单纯形 DC-OPF、SCUC/Uplift 与 CfD 沙盘）。",
    },
    {
      version: "V1.0.0",
      date: "2026-12-26",
      tag: "初始建库",
      badgeClass: "badge-slate",
      title: "五阶段学习清单、25 份一手资料库与第一课发布",
      desc: "落盘 114 项路线清单，归档 14 份 .gov.cn 政策与 7 份 PJM/IEA 原版 PDF（16 份共 2,033 页），上线第 01 课互动网页。",
    },
  ];

  const ROUTE_META = {
    dashboard: { label: "工作台总览", title: "工作台总览" },
    curriculum: { label: "课题目录结构", title: "五阶段课题体系与 114 项学习清单" },
    classroom: { label: "互动课堂", title: "互动课堂" },
    reports: { label: "深度研究报告", title: "中国电力市场推行痛点、工程本质与深层瓶颈深度研究报告" },
    diagrams: { label: "概念图谱中心", title: "电力现货概念框架、系统架构与实证图谱" },
    policies: { label: "政策文件中心", title: "一手官方政策与规则库" },
    literature: { label: "文献资料库", title: "国际经典手册、报告与教材对照库" },
    lab: { label: "仿真实验台", title: "Python 仿真实验台与交互沙盘" },
  };

  const ROLE_QUICK_TARGETS = {
    "grid-sim": {
      focusTitle: "电网仿真视角：把潮流 / N-1 直觉秒级映射到 SCUC / SCED / LMP",
      ctaLabel: "打开 DC-OPF 仿真脚本",
      ctaAction: { type: "route", route: "lab" },
      secondaryLabel: "研读 1217 号现货规则",
      secondaryAction: { type: "policyTag", tag: "1217" },
    },
    "power-it": {
      focusTitle: "电力信息化视角：打通一二三区隔离、TMR 15 分钟计量与 ETRM 交易中台",
      ctaLabel: "查看 Stage 4 系统架构清单",
      ctaAction: { type: "stage", stage: "stage4" },
      secondaryLabel: "研读 20 号令母法",
      secondaryAction: { type: "policyTag", tag: "20" },
    },
    "ai-quant": {
      focusTitle: "AI 交易算法视角：攻克量价负相关（吞噬效应）、电价预测与随机优化/MPC",
      ctaLabel: "查阅公开高频数据源指南",
      ctaAction: { type: "litFile", fileName: "公开数据源与交易中心披露导航.md" },
      secondaryLabel: "研读 136 号文入市机制",
      secondaryAction: { type: "policyTag", tag: "136" },
    },
  };

  const STAGE_LABEL_MAP = {
    stage1: "Stage 1",
    stage2: "Stage 2",
    stage3: "Stage 3",
    stage4: "Stage 4",
    stage5: "Stage 5",
  };

  // Application Mutable State
  const state = {
    authMode: "detecting", // "server" | "offline"
    loginCount: 0,
    session: null, // { account, role, authMode, remember, loginAt }
    route: "dashboard",
    pendingRoute: null,
    progress: {}, // { "chk-001": true, ... }
    curriculumFilter: "all", // all | todo | done
    curriculumStageTab: "stage1", // stage1..stage5 | all
    openStages: { stage1: true, stage2: true, stage3: false, stage4: false, stage5: false },
    activeLessonId: "lesson-01",
    activeReportId: "report-01",
    reportMode: "html", // html | md | notes | gallery
    activeReportNoteIdx: 0,
    classroomExpanded: false,
    dashboardDiagramId: "diag-01",
    diagramCat: "all", // all | framework | architecture | structure | empirical
    diagramScope: "all", // all | global | lesson-01 | lesson-02
    diagramQuery: "",
    lightboxDiagramId: null,
    lightboxZoomed: false,
    policyTab: "all", // all | national | provincial
    policyFormat: "all", // all | pdf | md
    policyStage: "all",
    policyQuery: "",
    litSubTab: "list", // list | matrix
    litGroup: "all", // all | pjm | iea | guide
    litStage: "all",
    litQuery: "",
    activeScriptId: null,
    labSimFilter: "all", // all | lesson-01..lesson-05
    searchResults: [],
    searchFocusIdx: 0,
    confirmCallback: null,
  };

  function normalizeRole(roleKey) {
    if (roleKey === "sim") return "grid-sim";
    return VALID_ROLES.includes(roleKey) ? roleKey : "grid-sim";
  }

  function loadSavedRole() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ROLE);
      if (saved) return normalizeRole(saved);
    } catch (_) {}
    return "grid-sim";
  }

  function saveRole(roleKey) {
    const clean = normalizeRole(roleKey);
    try {
      localStorage.setItem(STORAGE_KEYS.ROLE, clean);
    } catch (_) {}
    return clean;
  }

  function buildSeg7DigitSvg(char, isLeadingZero) {
    const activeSet = SEG7_MAP[char] || "";
    const litClass = isLeadingZero ? "seg7-seg-lead" : "seg7-seg-on";
    let paths = "";
    for (let i = 0; i < SEG7_KEYS.length; i++) {
      const segKey = SEG7_KEYS[i];
      const cls = activeSet.indexOf(segKey) >= 0 ? litClass : "seg7-seg-off";
      paths += '<path class="' + cls + '" d="' + SEG7_PATHS[segKey] + '"/>';
    }
    return '<svg class="seg7-digit" viewBox="0 0 28 48" aria-hidden="true">' + paths + "</svg>";
  }

  function renderDigitalTubeCounter(rawCount) {
    const n = Math.max(0, Math.floor(Number(rawCount) || 0));
    state.loginCount = n;
    const displayVal = Math.min(n, 999999);
    const digits = String(displayVal).padStart(6, "0");
    let firstSignificant = digits.search(/[1-9]/);
    if (firstSignificant === -1) firstSignificant = 5; // show final "0" brightly for 000000

    let html = "";
    for (let i = 0; i < 6; i++) {
      html += buildSeg7DigitSvg(digits[i], i < firstSignificant);
    }

    const targets = [
      document.getElementById("login-seg7-counter"),
      document.getElementById("sidebar-seg7-counter"),
    ];
    for (let j = 0; j < targets.length; j++) {
      const el = targets[j];
      if (!el) continue;
      el.setAttribute("data-count", String(n));
      el.setAttribute("aria-label", "累计登录 " + n + " 次");
      el.innerHTML = html;
    }
  }

  function getOfflineLoginCount() {
    try {
      const val = Number(localStorage.getItem(STORAGE_KEYS.OFFLINE_LOGIN_COUNT) || "0");
      return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
    } catch (_) {
      return 0;
    }
  }

  function incrementOfflineLoginCount() {
    const next = getOfflineLoginCount() + 1;
    try {
      localStorage.setItem(STORAGE_KEYS.OFFLINE_LOGIN_COUNT, String(next));
    } catch (_) {}
    renderDigitalTubeCounter(next);
    return next;
  }

  async function refreshServerLoginStats() {
    try {
      const resp = await fetch("/api/auth/stats", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && typeof data.loginCount === "number") {
          renderDigitalTubeCounter(data.loginCount);
        }
      }
    } catch (_) {}
  }

  function syncCatalogDefaults() {
    if (!CATALOG) return;
    if (Array.isArray(CATALOG.lessons) && CATALOG.lessons.length) {
      const hasCurrent = CATALOG.lessons.some((l) => l.id === state.activeLessonId);
      if (!hasCurrent) {
        state.activeLessonId = (CATALOG.lessons.find((l) => l.status === "ready") || CATALOG.lessons[0]).id;
      }
    }
    if (Array.isArray(CATALOG.reports) && CATALOG.reports.length) {
      const hasRep = CATALOG.reports.some((r) => r.id === state.activeReportId);
      if (!hasRep) state.activeReportId = CATALOG.reports[0].id;
    }
    if (Array.isArray(CATALOG.scripts) && CATALOG.scripts.length && !state.activeScriptId) {
      state.activeScriptId = CATALOG.scripts[0].id;
    }
  }

  function ensureCatalogLoaded() {
    if (CATALOG) {
      syncCatalogDefaults();
      return Promise.resolve(CATALOG);
    }
    if (window.PMS_CATALOG) {
      CATALOG = window.PMS_CATALOG;
      syncCatalogDefaults();
      populateLoginStats();
      return Promise.resolve(CATALOG);
    }
    if (catalogLoadPromise) return catalogLoadPromise;

    catalogLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        window.location.protocol === "file:"
          ? "portal/data/catalog.js"
          : "portal/data/catalog.js?v=" + APP_VERSION;
      script.async = false;
      script.onload = () => {
        if (window.PMS_CATALOG) {
          CATALOG = window.PMS_CATALOG;
          syncCatalogDefaults();
          populateLoginStats();
          resolve(CATALOG);
        } else {
          catalogLoadPromise = null;
          script.remove();
          reject(new Error("CATALOG_EMPTY"));
        }
      };
      script.onerror = () => {
        catalogLoadPromise = null;
        script.remove();
        reject(new Error("CATALOG_LOAD_FAILED"));
      };
      document.body.appendChild(script);
    });
    return catalogLoadPromise;
  }

  function getGlossaryCount() {
    if (window.PMS_GLOSSARY && Array.isArray(window.PMS_GLOSSARY.terms)) {
      return window.PMS_GLOSSARY.terms.length;
    }
    if (window.PMSGlossaryUI && typeof window.PMSGlossaryUI.getStats === "function") {
      return window.PMSGlossaryUI.getStats().termCount || 0;
    }
    return 0;
  }

  function annotateGlossary(rootEl, opts) {
    if (!rootEl || !window.PMSGlossaryUI || typeof window.PMSGlossaryUI.annotateContainer !== "function") {
      return;
    }
    try {
      window.PMSGlossaryUI.annotateContainer(
        rootEl,
        Object.assign({ maxPerTerm: 1, maxTotalPerSection: 22 }, opts || {})
      );
    } catch (_) {}
  }

  function getGlossaryTermObj(termId) {
    if (window.PMSGlossaryUI && typeof window.PMSGlossaryUI.getTerm === "function") {
      return window.PMSGlossaryUI.getTerm(termId);
    }
    const g = window.PMS_GLOSSARY;
    return g && g.terms ? g.terms.find((t) => t.id === termId) : null;
  }

  function renderTermChipsHtml(termIds) {
    if (!Array.isArray(termIds) || !termIds.length) return "";
    return termIds
      .map((tid) => {
        const obj = getGlossaryTermObj(tid);
        const label = obj ? obj.term.replace(/（[^）]*）/g, "").trim() : tid;
        return (
          '<button type="button" class="term-chip-btn no-glossary" data-open-term="' +
          escHtml(tid) +
          '">' +
          escHtml(label) +
          "</button>"
        );
      })
      .join("");
  }

  function bindTermChipClicks(container) {
    if (!container) return;
    container.querySelectorAll("[data-open-term]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const tid = btn.getAttribute("data-open-term");
        if (window.PMSGlossaryUI && typeof window.PMSGlossaryUI.openPopover === "function") {
          window.PMSGlossaryUI.openPopover(tid, btn, { pinned: true });
        }
      });
    });
  }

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

  function encodeRelPath(relPath) {
    if (!relPath) return "#";
    return relPath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
  }

  function cleanPlainMath(text) {
    return String(text || "")
      .replace(/\$\$([^$]+)\$\$/g, "$1")
      .replace(/\$([^$\n]+)\$/g, "$1")
      .replace(/\\text\{([^}]*)\}/g, "$1")
      .replace(/\\mathrm\{([^}]*)\}/g, "$1")
      .replace(/\\bar\{([^}]*)\}/g, "$1̄")
      .replace(/\\lambda/g, "λ")
      .replace(/\\mu/g, "μ")
      .replace(/\\eta/g, "η")
      .replace(/\\theta/g, "θ")
      .replace(/\\Delta/g, "Δ")
      .replace(/\\cdot/g, "·")
      .replace(/\\times/g, "×")
      .replace(/\\approx/g, "≈")
      .replace(/\\ge|\\geq/g, "≥")
      .replace(/\\le|\\leq/g, "≤")
      .replace(/\\neq/g, "≠")
      .replace(/\\in/g, "∈")
      .replace(/\\sim/g, "~")
      .replace(/\\,|\\quad|\\qquad/g, " ")
      .replace(/\\_/g, "_")
      .replace(/[{}]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function resolveRelativePath(baseDir, target) {
    if (!target) return "";
    if (/^(https?:|mailto:|file:|#)/i.test(target)) return target;
    const baseParts = baseDir ? baseDir.split("/").filter(Boolean) : [];
    const targetParts = target.split("/");
    const stack = baseParts.slice();
    for (const part of targetParts) {
      if (!part || part === ".") continue;
      if (part === "..") stack.pop();
      else stack.push(part);
    }
    return stack.join("/");
  }

  function showToast(msg) {
    const stack = document.getElementById("toast-stack");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg || "已复制到剪贴板"),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg || "已复制到剪贴板");
    } catch (_) {
      showToast("复制失败，请手动选中复制");
    }
    ta.remove();
  }

  // --------------------------------------------------------------------------
  // Session & Progress Storage
  // --------------------------------------------------------------------------

  function loadSession() {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEYS.SESSION) ||
        sessionStorage.getItem(STORAGE_KEYS.SESSION);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.account && parsed.role) return parsed;
      }
    } catch (_) {}
    return null;
  }

  function saveSession(session) {
    state.session = session;
    try {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      sessionStorage.removeItem(STORAGE_KEYS.SESSION);
      const store = session.remember ? localStorage : sessionStorage;
      store.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    } catch (_) {}
  }

  function clearSession() {
    state.session = null;
    try {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      sessionStorage.removeItem(STORAGE_KEYS.SESSION);
    } catch (_) {}
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PROGRESS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {}
    return {};
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(state.progress));
    } catch (_) {}
    updateSidebarProgress();
  }

  function getProgressStats() {
    let total = 0;
    let done = 0;
    const byStage = {};
    for (const st of CATALOG.curriculum.stages) {
      let sDone = 0;
      for (const item of st.items) {
        total++;
        if (state.progress[item.id]) {
          done++;
          sDone++;
        }
      }
      byStage[st.id] = {
        done: sDone,
        total: st.items.length,
        pct: st.items.length ? Math.round((sDone / st.items.length) * 100) : 0,
      };
    }
    return {
      done,
      total,
      pct: total ? Math.round((done / total) * 100) : 0,
      byStage,
    };
  }

  function getRoleAnchor(roleKey) {
    return (
      CATALOG.curriculum.anchors.find((a) => a.roleKey === roleKey) ||
      CATALOG.curriculum.anchors[0]
    );
  }

  // --------------------------------------------------------------------------
  // Built-In Zero-Dependency Markdown Renderer & Math Formatter
  // --------------------------------------------------------------------------

  function formatMathExpr(tex) {
    let s = tex.trim();
    const replacements = [
      [/\\underbrace\{([^}]*)\}_\{([^}]*)\}/g, "$1 ($2)"],
      [/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1) / ($2)"],
      [/\\text\{([^}]*)\}/g, "$1"],
      [/\\mathrm\{([^}]*)\}/g, "$1"],
      [/\\mathcal\{([^}]*)\}/g, "$1"],
      [/\\sum_\{([^}]*)\}/g, "Σ_$1"],
      [/\\sum/g, "Σ"],
      [/\\lambda/g, "λ"],
      [/\\mu/g, "μ"],
      [/\\eta/g, "η"],
      [/\\theta/g, "θ"],
      [/\\Delta/g, "Δ"],
      [/\\bar\{([^}]*)\}/g, "$1̄"],
      [/\\cdot/g, "·"],
      [/\\times/g, "×"],
      [/\\approx/g, "≈"],
      [/\\ge|\\geq/g, "≥"],
      [/\\le|\\leq/g, "≤"],
      [/\\neq/g, "≠"],
      [/\\in/g, "∈"],
      [/\\sim/g, "~"],
      [/\\ell/g, "ℓ"],
      [/\\qquad|\\quad|\\,/g, " "],
      [/\\_/g, "_"],
    ];
    for (const [pat, rep] of replacements) {
      s = s.replace(pat, rep);
    }
    // Render simple subscripts and superscripts cleanly
    s = escHtml(s);
    s = s.replace(/_\{([^}]+)\}/g, "<sub>$1</sub>");
    s = s.replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>");
    s = s.replace(/_([A-Za-z0-9ℓ]+)/g, "<sub>$1</sub>");
    s = s.replace(/\^([A-Za-z0-9*]+)/g, "<sup>$1</sup>");
    return s;
  }

  function renderInlineMd(rawText, baseDir) {
    // Protect inline code spans first
    const codeTokens = [];
    let s = rawText.replace(/`([^`]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push("<code>" + escHtml(code) + "</code>");
      return "\u0000CODE" + idx + "\u0000";
    });

    // Protect inline math $...$
    const mathTokens = [];
    s = s.replace(/\$([^$\n]+?)\$/g, (_, expr) => {
      const idx = mathTokens.length;
      mathTokens.push('<span class="md-math-inline">' + formatMathExpr(expr) + "</span>");
      return "\u0000MATH" + idx + "\u0000";
    });

    // Protect images ![alt](url)
    const linkTokens = [];
    s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, href) => {
      const idx = linkTokens.length;
      const resolved = resolveRelativePath(baseDir, href.trim());
      const src = /^https?:/i.test(resolved) ? resolved : encodeRelPath(resolved);
      linkTokens.push(
        '<img src="' + escHtml(src) + '" alt="' + escHtml(alt) + '" loading="lazy" />'
      );
      return "\u0000LNK" + idx + "\u0000";
    });

    // Protect links [label](url)
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
      const idx = linkTokens.length;
      const trimmed = href.trim();
      const isExt = /^(https?:|mailto:|file:)/i.test(trimmed);
      if (isExt) {
        linkTokens.push(
          '<a href="' +
            escHtml(trimmed) +
            '" target="_blank" rel="noopener">' +
            escHtml(label) +
            " ↗</a>"
        );
      } else {
        const hashIdx = trimmed.indexOf("#");
        const rawPath = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
        const frag = hashIdx >= 0 ? trimmed.slice(hashIdx) : "";
        let decodedPath = rawPath;
        try {
          decodedPath = decodeURIComponent(rawPath);
        } catch (_) {}
        const resolved = resolveRelativePath(baseDir, decodedPath);
        linkTokens.push(
          '<a href="' +
            escHtml(encodeRelPath(resolved) + frag) +
            '" data-md-rel="' +
            escHtml(resolved) +
            '" target="_blank" rel="noopener">' +
            escHtml(label) +
            "</a>"
        );
      }
      return "\u0000LNK" + idx + "\u0000";
    });

    // Escape remaining HTML, allow clean <br>
    s = s.replace(/<br\s*\/?>/gi, "\u0000BR\u0000");
    s = escHtml(s);
    s = s.replace(/\u0000BR\u0000/g, "<br>");

    // Bold & Italic
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

    // Auto-link bare https:// URLs outside already-tokenized links
    s = s.replace(/(https?:\/\/[^\s<>"\u0000]+)/g, '<a href="$1" target="_blank" rel="noopener">$1 ↗</a>');

    // Restore tokens
    s = s.replace(/\u0000LNK(\d+)\u0000/g, (_, i) => linkTokens[Number(i)]);
    s = s.replace(/\u0000MATH(\d+)\u0000/g, (_, i) => mathTokens[Number(i)]);
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeTokens[Number(i)]);

    return s;
  }

  function renderMarkdown(mdText, baseDir) {
    const lines = String(mdText || "").replace(/\r\n/g, "\n").split("\n");
    const html = [];
    const toc = [];
    let i = 0;
    let headingCounter = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced code block
      const fence = trimmed.match(/^```([a-zA-Z0-9_-]*)/);
      if (fence) {
        const lang = fence[1] || "text";
        const buf = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          buf.push(lines[i]);
          i++;
        }
        i++;
        const rawCode = buf.join("\n");
        html.push(
          '<div class="md-code-block">' +
            '<div class="md-code-head"><span>' +
            escHtml(lang) +
            '</span><button type="button" class="btn btn-xs btn-ghost" style="color:#CBD5E1" data-copy-code="' +
            escHtml(encodeURIComponent(rawCode)) +
            '">复制</button></div>' +
            "<pre><code>" +
            escHtml(rawCode) +
            "</code></pre></div>"
        );
        continue;
      }

      // Display Math Block $$ ... $$
      if (trimmed.startsWith("$$")) {
        const buf = [];
        if (trimmed.length > 2 && trimmed.endsWith("$$") && trimmed !== "$$") {
          buf.push(trimmed.slice(2, -2));
          i++;
        } else {
          if (trimmed.length > 2) buf.push(trimmed.slice(2));
          i++;
          while (i < lines.length && !lines[i].trim().endsWith("$$")) {
            buf.push(lines[i]);
            i++;
          }
          if (i < lines.length) {
            const endLn = lines[i].trim();
            if (endLn.length > 2) buf.push(endLn.slice(0, -2));
            i++;
          }
        }
        html.push('<div class="md-math-block">' + formatMathExpr(buf.join(" ")) + "</div>");
        continue;
      }

      // Horizontal Rule
      if (/^([-*_]){3,}$/.test(trimmed)) {
        html.push("<hr />");
        i++;
        continue;
      }

      // Headings (# .. ####)
      const hm = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hm) {
        const lvl = hm[1].length;
        const text = hm[2].trim();
        headingCounter++;
        const hid = "md-sec-" + headingCounter;
        if (lvl === 2 || lvl === 3) {
          toc.push({
            id: hid,
            level: lvl,
            text: text.replace(/\*\*/g, "").replace(/`([^`]+)`/g, "$1"),
          });
        }
        html.push(
          "<h" + lvl + ' id="' + hid + '">' + renderInlineMd(text, baseDir) + "</h" + lvl + ">"
        );
        i++;
        continue;
      }

      // Official Chinese Policy Section Headings (e.g. "一、总体思路", "二、推动新能源...")
      if (/^[一二三四五六七八九十]+、[^\n]{2,36}$/.test(trimmed)) {
        headingCounter++;
        const hid = "md-sec-" + headingCounter;
        toc.push({ id: hid, level: 2, text: trimmed });
        html.push('<h2 id="' + hid + '">' + renderInlineMd(trimmed, baseDir) + "</h2>");
        i++;
        continue;
      }

      // Official Chinese Policy Sub-item Headings (e.g. "（一）推动新能源上网电量参与市场交易。...")
      const cnSub = trimmed.match(/^(（[一二三四五六七八九十]+）[^。！？\n]{2,28}。)/);
      if (cnSub && trimmed.length > cnSub[1].length) {
        headingCounter++;
        const hid = "md-sec-" + headingCounter;
        toc.push({ id: hid, level: 3, text: cnSub[1].replace(/。$/, "") });
        const rest = trimmed.slice(cnSub[1].length);
        html.push(
          '<p id="' +
            hid +
            '"><strong>' +
            renderInlineMd(cnSub[1], baseDir) +
            "</strong>" +
            renderInlineMd(rest, baseDir) +
            "</p>"
        );
        i++;
        continue;
      }

      // Blockquote
      if (trimmed.startsWith(">")) {
        const bqLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          bqLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        html.push(
          "<blockquote><p>" +
            bqLines.map((ln) => renderInlineMd(ln, baseDir)).join("<br>") +
            "</p></blockquote>"
        );
        continue;
      }

      // GFM Table
      if (
        trimmed.startsWith("|") &&
        trimmed.endsWith("|") &&
        i + 1 < lines.length &&
        /^\|[\s:\-|]+\|$/.test(lines[i + 1].trim())
      ) {
        const headers = trimmed.slice(1, -1).split("|").map((c) => c.trim());
        i += 2;
        const rows = [];
        while (i < lines.length) {
          const r = lines[i].trim();
          if (!(r.startsWith("|") && r.endsWith("|"))) break;
          rows.push(r.slice(1, -1).split("|").map((c) => c.trim()));
          i++;
        }
        let tbl = '<div class="md-table-wrap"><table><thead><tr>';
        for (const h of headers) {
          tbl += "<th>" + renderInlineMd(h, baseDir) + "</th>";
        }
        tbl += "</tr></thead><tbody>";
        for (const row of rows) {
          tbl += "<tr>";
          for (let c = 0; c < headers.length; c++) {
            tbl += "<td>" + renderInlineMd(row[c] || "", baseDir) + "</td>";
          }
          tbl += "</tr>";
        }
        tbl += "</tbody></table></div>";
        html.push(tbl);
        continue;
      }

      // Unordered List
      if (/^[-*+]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          const itemTxt = lines[i].trim().replace(/^[-*+]\s+/, "");
          items.push("<li>" + renderInlineMd(itemTxt, baseDir) + "</li>");
          i++;
        }
        html.push("<ul>" + items.join("") + "</ul>");
        continue;
      }

      // Ordered List
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          const itemTxt = lines[i].trim().replace(/^\d+\.\s+/, "");
          items.push("<li>" + renderInlineMd(itemTxt, baseDir) + "</li>");
          i++;
        }
        html.push("<ol>" + items.join("") + "</ol>");
        continue;
      }

      // Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !/^(#{1,4}\s|```|\$\$|>|\||[-*+]\s|\d+\.\s|[-*_]{3,}$)/.test(lines[i].trim())
      ) {
        pLines.push(lines[i].trim());
        i++;
      }
      html.push("<p>" + pLines.map((ln) => renderInlineMd(ln, baseDir)).join("<br>") + "</p>");
    }

    return { html: html.join("\n"), toc };
  }

  // --------------------------------------------------------------------------
  // Built-In Zero-Dependency Python Syntax Highlighter
  // --------------------------------------------------------------------------

  const PY_KEYWORDS = new Set([
    "False", "None", "True", "and", "as", "assert", "async", "await", "break",
    "class", "continue", "def", "del", "elif", "else", "except", "finally",
    "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal",
    "not", "or", "pass", "raise", "return", "try", "while", "with", "yield",
  ]);

  function highlightPythonLine(line) {
    // Simple safe single-line tokenizer (handles comments, strings, decorators, keywords, numbers)
    let out = "";
    let i = 0;
    const n = line.length;

    while (i < n) {
      const ch = line[i];

      // Comment
      if (ch === "#") {
        out += '<span class="tok-com">' + escHtml(line.slice(i)) + "</span>";
        break;
      }

      // Decorator
      if (ch === "@" && /^\s*$/.test(line.slice(0, i))) {
        let j = i + 1;
        while (j < n && /[A-Za-z0-9_.]/.test(line[j])) j++;
        out += '<span class="tok-dec">' + escHtml(line.slice(i, j)) + "</span>";
        i = j;
        continue;
      }

      // String literal
      if (
        ch === '"' ||
        ch === "'" ||
        ((ch === "f" || ch === "r" || ch === "b") &&
          i + 1 < n &&
          (line[i + 1] === '"' || line[i + 1] === "'"))
      ) {
        const start = i;
        if (ch !== '"' && ch !== "'") i++;
        const quote = line[i];
        const triple = line.slice(i, i + 3) === quote.repeat(3);
        i += triple ? 3 : 1;
        while (i < n) {
          if (line[i] === "\\" && i + 1 < n) {
            i += 2;
            continue;
          }
          if (triple && line.slice(i, i + 3) === quote.repeat(3)) {
            i += 3;
            break;
          }
          if (!triple && line[i] === quote) {
            i++;
            break;
          }
          i++;
        }
        out += '<span class="tok-str">' + escHtml(line.slice(start, i)) + "</span>";
        continue;
      }

      // Number
      if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(line[i - 1]))) {
        let j = i;
        while (j < n && /[0-9._eE+-]/.test(line[j])) {
          if ((line[j] === "+" || line[j] === "-") && j > i && !/[eE]/.test(line[j - 1])) break;
          j++;
        }
        out += '<span class="tok-num">' + escHtml(line.slice(i, j)) + "</span>";
        i = j;
        continue;
      }

      // Identifier / Keyword
      if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
        const word = line.slice(i, j);
        if (PY_KEYWORDS.has(word)) {
          out += '<span class="tok-kw">' + escHtml(word) + "</span>";
        } else if (j < n && line[j] === "(") {
          out += '<span class="tok-fn">' + escHtml(word) + "</span>";
        } else {
          out += escHtml(word);
        }
        i = j;
        continue;
      }

      out += escHtml(ch);
      i++;
    }
    return out || " ";
  }

  // --------------------------------------------------------------------------
  // Document Reader Drawer (MD + PDF)
  // --------------------------------------------------------------------------

  function openReader(doc) {
    const backdrop = document.getElementById("reader-backdrop");
    const drawer = document.getElementById("reader-drawer");
    const badgesEl = document.getElementById("reader-badges");
    const titleEl = document.getElementById("reader-title");
    const metaEl = document.getElementById("reader-meta");
    const localBtn = document.getElementById("reader-open-local");
    const officialBtn = document.getElementById("reader-open-official");
    const bodyEl = document.getElementById("reader-body");

    drawer.classList.remove("is-fullscreen");
    document.getElementById("btn-reader-fullscreen").textContent = "全屏";

    const badges = [];
    if (doc.typeBadge) badges.push('<span class="badge badge-blue">' + escHtml(doc.typeBadge) + "</span>");
    if (doc.docNumber) badges.push('<span class="badge badge-slate mono">' + escHtml(doc.docNumber) + "</span>");
    if (doc.format === "pdf" && doc.pages) {
      badges.push('<span class="badge badge-emerald tnum">PDF · ' + doc.pages + " 页</span>");
    } else if (doc.format === "md") {
      badges.push('<span class="badge badge-indigo">内置 Markdown 精读</span>');
    }
    badgesEl.innerHTML = badges.join("");
    titleEl.textContent = doc.title || "文档查看";
    metaEl.textContent = doc.metaLine || "";

    if (doc.relPath) {
      localBtn.href = encodeRelPath(doc.relPath);
      localBtn.hidden = false;
      localBtn.textContent = doc.format === "pdf" ? "新窗口打开原版 PDF ↗" : "打开本地文件 ↗";
    } else {
      localBtn.hidden = true;
    }

    if (doc.officialUrl) {
      officialBtn.href = doc.officialUrl;
      officialBtn.hidden = false;
    } else {
      officialBtn.hidden = true;
    }

    if (doc.format === "md" && doc.content) {
      const rendered = renderMarkdown(doc.content, doc.baseDir || "");
      const tocHtml =
        rendered.toc.length > 0
          ? '<aside class="reader-toc"><div class="reader-toc-title">文档目录大纲</div>' +
            rendered.toc
              .map(
                (t) =>
                  '<button type="button" class="toc-link lvl-' +
                  t.level +
                  '" data-toc-target="' +
                  escHtml(t.id) +
                  '">' +
                  escHtml(t.text) +
                  "</button>"
              )
              .join("") +
            "</aside>"
          : "";

      bodyEl.innerHTML =
        tocHtml +
        '<div class="reader-scroll" id="reader-scroll"><article class="md-content">' +
        rendered.html +
        "</article></div>";

      // Wire TOC scroll
      bodyEl.querySelectorAll("[data-toc-target]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = document.getElementById(btn.getAttribute("data-toc-target"));
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });

      // Wire code copy buttons inside markdown
      bodyEl.querySelectorAll("[data-copy-code]").forEach((btn) => {
        btn.addEventListener("click", () => {
          copyToClipboard(decodeURIComponent(btn.getAttribute("data-copy-code")), "代码已复制");
        });
      });

      // Intercept internal relative links (.md / .pdf / lessons / reports / scripts)
      bodyEl.querySelectorAll("a[data-md-rel]").forEach((a) => {
        a.addEventListener("click", (ev) => {
          handleWorkspaceRelLink(a.getAttribute("data-md-rel"), ev, true);
        });
      });

      // Clickable images inside Markdown Reader open Zoomable Lightbox if present in diagrams catalog
      bodyEl.querySelectorAll(".md-content img").forEach((img) => {
        const srcAttr = img.getAttribute("src") || "";
        const matchDiag = (CATALOG.diagrams || []).find(
          (d) => encodeRelPath(d.relPath) === srcAttr
        );
        if (matchDiag) {
          img.style.cursor = "zoom-in";
          img.title = "点击全屏灯箱放大审阅";
          img.addEventListener("click", () => openLightbox(matchDiag.id));
        }
      });

      // Auto-annotate domain terminology inside Markdown Reader (hover/click knowledge popover)
      annotateGlossary(bodyEl.querySelector(".md-content"), {
        maxPerTerm: 1,
        maxTotalPerSection: 26,
        sectionSelector: ".md-content",
      });
    } else if (doc.format === "pdf" && doc.relPath) {
      const pdfUrl = encodeRelPath(doc.relPath) + "#view=FitH";
      bodyEl.innerHTML =
        '<div class="pdf-reader-layout">' +
        '<div class="pdf-info-strip">' +
        '<div class="pdf-summary-text">' +
        escHtml(doc.summary || "官方核验原版 PDF 文件，支持下方内嵌预览或点击右上角新窗口全屏阅读。") +
        "</div>" +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<a class="btn btn-sm btn-primary" href="' +
        escHtml(encodeRelPath(doc.relPath)) +
        '" target="_blank" rel="noopener">浏览器直接打开原版 PDF ↗</a>' +
        (doc.officialUrl
          ? '<a class="btn btn-sm btn-secondary" href="' +
            escHtml(doc.officialUrl) +
            '" target="_blank" rel="noopener">官方原始出处 ↗</a>'
          : "") +
        "</div></div>" +
        '<div class="pdf-iframe-wrap">' +
        '<iframe class="pdf-preview-frame" title="' +
        escHtml(doc.title) +
        '" src="' +
        escHtml(pdfUrl) +
        '"></iframe>' +
        "</div></div>";
    } else {
      bodyEl.innerHTML = '<div class="empty-state">暂无可内嵌预览的文档内容，请点击右上角打开本地原件。</div>';
    }

    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeReader() {
    const backdrop = document.getElementById("reader-backdrop");
    backdrop.hidden = true;
    document.getElementById("reader-body").innerHTML = "";
    document.body.style.overflow = "";
  }

  function handleWorkspaceRelLink(rel, ev, fromReaderDrawer) {
    if (!rel) return false;
    const matchPol = CATALOG.policies.find((p) => p.relPath === rel);
    if (matchPol) {
      ev.preventDefault();
      openPolicyReader(matchPol.id);
      return true;
    }
    const matchLit = CATALOG.literature.find((l) => l.relPath === rel);
    if (matchLit) {
      ev.preventDefault();
      openLiteratureReader(matchLit.id);
      return true;
    }
    const matchLessonHtml = CATALOG.lessons.find((ls) => ls.indexPath === rel);
    if (matchLessonHtml) {
      ev.preventDefault();
      if (fromReaderDrawer) closeReader();
      state.activeLessonId = matchLessonHtml.id;
      navigateTo("classroom");
      return true;
    }
    const matchLessonNotes = CATALOG.lessons.find((ls) => ls.notesPath === rel);
    if (matchLessonNotes) {
      ev.preventDefault();
      openLessonDoc(matchLessonNotes.id, "notes");
      return true;
    }
    const matchLessonBrief = CATALOG.lessons.find((ls) => ls.briefPath === rel);
    if (matchLessonBrief) {
      ev.preventDefault();
      openLessonDoc(matchLessonBrief.id, "brief");
      return true;
    }
    const matchScript = CATALOG.scripts.find((sc) => sc.relPath === rel);
    if (matchScript) {
      ev.preventDefault();
      if (fromReaderDrawer) closeReader();
      state.activeScriptId = matchScript.id;
      navigateTo("lab");
      return true;
    }
    for (const rep of CATALOG.reports || []) {
      if (rep.htmlPath === rel) {
        ev.preventDefault();
        if (fromReaderDrawer) closeReader();
        state.activeReportId = rep.id;
        state.reportMode = "html";
        navigateTo("reports");
        return true;
      }
      if (rep.mdPath === rel) {
        ev.preventDefault();
        if (fromReaderDrawer) closeReader();
        state.activeReportId = rep.id;
        state.reportMode = "md";
        navigateTo("reports");
        return true;
      }
      const nIdx = (rep.notes || []).findIndex((n) => n.relPath === rel);
      if (nIdx >= 0) {
        ev.preventDefault();
        if (fromReaderDrawer) closeReader();
        state.activeReportId = rep.id;
        state.reportMode = "notes";
        state.activeReportNoteIdx = nIdx;
        navigateTo("reports");
        return true;
      }
    }
    return false;
  }

  function openPolicyReader(policyId) {
    const p = CATALOG.policies.find((x) => x.id === policyId);
    if (!p) return;
    openReader({
      typeBadge: p.category,
      docNumber: p.docNumber,
      title: p.title,
      metaLine: [
        p.issuer,
        p.publishDate ? "日期：" + p.publishDate : "",
        p.sizeText,
        p.verifyStatus || "",
      ]
        .filter(Boolean)
        .join(" · "),
      format: p.format,
      pages: p.pages,
      summary: p.summary,
      relPath: p.relPath,
      baseDir: p.baseDir,
      officialUrl: p.officialUrl || p.announceUrl,
      content: p.content,
    });
  }

  function openLiteratureReader(litId) {
    const l = CATALOG.literature.find((x) => x.id === litId);
    if (!l) return;
    openReader({
      typeBadge: l.category,
      docNumber: l.organization,
      title: l.title,
      metaLine: [
        l.fileName,
        l.publishDate ? "版本/日期：" + l.publishDate : "",
        l.pages ? l.pages + " 页" : "",
        l.sizeText,
      ]
        .filter(Boolean)
        .join(" · "),
      format: l.format,
      pages: l.pages,
      summary: l.summary,
      relPath: l.relPath,
      baseDir: l.baseDir,
      officialUrl: l.officialUrl || l.reportUrl,
      content: l.content,
    });
  }

  function openLessonDoc(lessonId, kind) {
    const ls = CATALOG.lessons.find((x) => x.id === lessonId);
    if (!ls) return;
    if (kind === "notes" && ls.notesContent) {
      openReader({
        typeBadge: ls.code + " · 配套精读讲义",
        title: ls.code + "：" + ls.title + "（精读笔记）",
        metaLine: ls.notesPath,
        format: "md",
        relPath: ls.notesPath,
        baseDir: ls.notesBaseDir,
        content: ls.notesContent,
      });
    } else if (kind === "brief" && ls.briefContent) {
      openReader({
        typeBadge: ls.code + " · 一手调研底稿",
        title: ls.code + "深度研究简报（实证与政策核验依据）",
        metaLine: ls.briefPath,
        format: "md",
        relPath: ls.briefPath,
        baseDir: ls.briefBaseDir,
        content: ls.briefContent,
      });
    } else {
      showToast("该课程文档尚未生成");
    }
  }

  function openGalleryModal(lessonId) {
    const ls = CATALOG.lessons.find((x) => x.id === lessonId);
    if (!ls || !ls.visuals || ls.visuals.length === 0) {
      showToast("当前课程暂无实证图表");
      return;
    }
    document.getElementById("gallery-title").textContent =
      ls.code + " 概念与实证图谱画廊（共 " + ls.visuals.length + " 组 2x 高清图）";
    document.getElementById("gallery-grid").innerHTML = ls.visuals
      .map((v) => {
        const matchDiag = (CATALOG.diagrams || []).find((d) => d.relPath === v.relPath);
        return (
          '<div class="gallery-card">' +
          '<img src="' +
          escHtml(encodeRelPath(v.relPath)) +
          '" alt="' +
          escHtml(v.caption) +
          '"' +
          (matchDiag ? ' data-open-lightbox="' + escHtml(matchDiag.id) + '" style="cursor:zoom-in;" title="点击进入全屏灯箱缩放"' : "") +
          " />" +
          '<div class="gallery-caption"><span>' +
          escHtml(v.caption) +
          '</span><div style="display:flex;gap:6px;flex-shrink:0;">' +
          (matchDiag
            ? '<button type="button" class="btn btn-xs btn-primary" data-open-lightbox="' +
              escHtml(matchDiag.id) +
              '">灯箱放大</button>'
            : "") +
          '<a class="btn btn-xs btn-secondary" href="' +
          escHtml(encodeRelPath(v.relPath)) +
          '" target="_blank" rel="noopener">查看原图 ↗</a></div></div></div>'
        );
      })
      .join("");
    document.querySelectorAll("#gallery-grid [data-open-lightbox]").forEach((el) => {
      el.addEventListener("click", () => {
        closeGalleryModal();
        openLightbox(el.getAttribute("data-open-lightbox"));
      });
    });
    document.getElementById("gallery-backdrop").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeGalleryModal() {
    document.getElementById("gallery-backdrop").hidden = true;
    document.body.style.overflow = "";
  }

  // --------------------------------------------------------------------------
  // Fullscreen Zoomable Diagram Lightbox
  // --------------------------------------------------------------------------

  function openLightbox(diagramId) {
    const list = CATALOG.diagrams || [];
    const diag = list.find((d) => d.id === diagramId);
    if (!diag) return;

    state.lightboxDiagramId = diag.id;
    state.lightboxZoomed = false;

    const badgesEl = document.getElementById("lightbox-badges");
    const catCls =
      diag.categoryKey === "framework"
        ? "badge-blue"
        : diag.categoryKey === "architecture"
        ? "badge-indigo"
        : diag.categoryKey === "structure"
        ? "badge-emerald"
        : "badge-amber";
    badgesEl.innerHTML =
      '<span class="badge ' +
      catCls +
      '">' +
      escHtml(diag.category) +
      "</span>" +
      '<span class="badge badge-slate">' +
      escHtml(diag.scope) +
      "</span>" +
      '<span class="badge badge-slate mono tnum">' +
      diag.width +
      "×" +
      diag.height +
      "</span>";

    document.getElementById("lightbox-title").textContent = diag.title;

    const stage = document.getElementById("lightbox-stage");
    stage.classList.remove("is-zoomed");
    stage.scrollTop = 0;
    stage.scrollLeft = 0;

    const img = document.getElementById("lightbox-img");
    img.src = encodeRelPath(diag.relPath);
    img.alt = diag.title;

    document.getElementById("btn-lightbox-zoom").textContent = "100% 原寸";
    document.getElementById("btn-lightbox-raw").href = encodeRelPath(diag.relPath);

    const lessonBtn = document.getElementById("btn-lightbox-lesson");
    if (diag.lessonId) {
      lessonBtn.hidden = false;
      lessonBtn.textContent = "前往 " + diag.scope + " 课堂 →";
      lessonBtn.setAttribute("data-target-lesson", diag.lessonId);
      lessonBtn.removeAttribute("data-target-report");
    } else if (diag.reportId) {
      lessonBtn.hidden = false;
      lessonBtn.textContent = "前往深度研究报告 →";
      lessonBtn.setAttribute("data-target-report", diag.reportId);
      lessonBtn.removeAttribute("data-target-lesson");
    } else {
      lessonBtn.hidden = true;
      lessonBtn.removeAttribute("data-target-lesson");
      lessonBtn.removeAttribute("data-target-report");
    }

    const foot = document.getElementById("lightbox-foot");
    foot.innerHTML =
      '<div class="lightbox-highlights">' +
      (diag.highlights || [])
        .map((h) => '<div class="lightbox-hi-item">' + escHtml(h) + "</div>")
        .join("") +
      "</div>" +
      '<div class="lightbox-foot-bottom">' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
      '<strong style="color:var(--ink-secondary);">点击速查关联术语：</strong>' +
      renderTermChipsHtml(diag.relatedTerms) +
      "</div>" +
      "<div>出处：" +
      escHtml(diag.source || "") +
      "</div></div>";

    bindTermChipClicks(foot);
    document.getElementById("lightbox-backdrop").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (window.PMSGlossaryUI && typeof window.PMSGlossaryUI.closePopover === "function") {
      window.PMSGlossaryUI.closePopover(false);
    }
    document.getElementById("lightbox-backdrop").hidden = true;
    state.lightboxDiagramId = null;
    state.lightboxZoomed = false;
    document.body.style.overflow = "";
  }

  function toggleLightboxZoom() {
    const stage = document.getElementById("lightbox-stage");
    state.lightboxZoomed = !state.lightboxZoomed;
    stage.classList.toggle("is-zoomed", state.lightboxZoomed);
    document.getElementById("btn-lightbox-zoom").textContent = state.lightboxZoomed
      ? "适应屏幕"
      : "100% 原寸";
  }

  function stepLightbox(delta) {
    const list = CATALOG.diagrams || [];
    if (!list.length || !state.lightboxDiagramId) return;
    const idx = list.findIndex((d) => d.id === state.lightboxDiagramId);
    if (idx < 0) return;
    const next = list[(idx + delta + list.length) % list.length];
    openLightbox(next.id);
  }

  // --------------------------------------------------------------------------
  // Confirm Dialog
  // --------------------------------------------------------------------------

  function openConfirm(title, desc, onConfirm) {
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-desc").textContent = desc;
    state.confirmCallback = onConfirm;
    document.getElementById("confirm-backdrop").hidden = false;
  }

  function closeConfirm() {
    document.getElementById("confirm-backdrop").hidden = true;
    state.confirmCallback = null;
  }

  // --------------------------------------------------------------------------
  // Global Quick Search (⌘K / /)
  // --------------------------------------------------------------------------

  function buildSearchCorpus(query) {
    const q = query.trim().toLowerCase();
    const groups = [];

    // 1. Lessons (prioritize title/subtitle match ahead of body notes match)
    const lessonHits = CATALOG.lessons
      .filter(
        (ls) =>
          !q ||
          (
            ls.code +
            " " +
            ls.title +
            " " +
            ls.subtitle +
            " " +
            (ls.simulators || []).map((s) => s.name + " " + s.desc).join(" ") +
            " " +
            (ls.notesContent ? ls.notesContent.slice(0, 6000) : "")
          )
            .toLowerCase()
            .includes(q)
      )
      .sort((a, b) => {
        if (!q) return a.num - b.num;
        const aTitle = (a.code + " " + a.title + " " + a.subtitle).toLowerCase().includes(q) ? 0 : 1;
        const bTitle = (b.code + " " + b.title + " " + b.subtitle).toLowerCase().includes(q) ? 0 : 1;
        return aTitle - bTitle || a.num - b.num;
      });
    if (lessonHits.length) {
      groups.push({
        label: "互动课堂与课程",
        items: lessonHits.map((ls) => ({
          type: "lesson",
          id: ls.id,
          title: ls.code + "：" + ls.title,
          sub: ls.statusLabel + " · " + ls.subtitle,
          badge: ls.status === "ready" ? "已上线" : ls.statusLabel,
        })),
      });
    }

    // 1A. Deep Research Report & 4 Research Notes (SSOT C1-C13)
    const reportHitItems = [];
    for (const rep of CATALOG.reports || []) {
      const repHay = (
        rep.title +
        " " +
        rep.subtitle +
        " " +
        rep.summary +
        " " +
        rep.statsLine +
        " 深度研究报告 痛点 瓶颈 赛博 事实真源 ssot " +
        (rep.mdContent ? rep.mdContent.slice(0, 12000) : "")
      ).toLowerCase();
      if (!q || repHay.includes(q)) {
        reportHitItems.push({
          type: "report",
          id: rep.id,
          title: rep.title,
          sub: rep.statsLine + " · 出版级 HTML + 全文 MD + 4 份底稿",
          badge: "深度研报",
        });
      }
      (rep.notes || []).forEach((nt, idx) => {
        const noteHay = (
          nt.fileName +
          " " +
          nt.trackCode +
          " " +
          nt.title +
          " " +
          nt.shortTitle +
          " " +
          nt.badge +
          " " +
          nt.summary +
          " " +
          (nt.content || "")
        ).toLowerCase();
        if (q && noteHay.includes(q)) {
          reportHitItems.push({
            type: "reportNote",
            reportId: rep.id,
            noteIdx: idx,
            id: nt.id,
            title: nt.trackCode + " · " + nt.shortTitle,
            sub: nt.fileName + " · " + nt.summary,
            badge: nt.badge,
          });
        }
      });
    }
    if (reportHitItems.length) {
      groups.push({
        label: "深度研究报告与事实真源（SSOT）",
        items: reportHitItems.slice(0, q ? 6 : 1),
      });
    }

    // 1B. Diagrams (36 conceptual & empirical high-res visuals)
    const diagHits = (CATALOG.diagrams || []).filter(
      (d) =>
        !q ||
        (d.title + " " + d.category + " " + d.scope + " " + d.summary + " " + (d.highlights || []).join(" "))
          .toLowerCase()
          .includes(q)
    );
    if (diagHits.length) {
      groups.push({
        label: "概念图谱与实证图（" + (CATALOG.diagrams || []).length + " 张）",
        items: diagHits.slice(0, q ? 8 : 2).map((d) => ({
          type: "diagram",
          id: d.id,
          title: d.title,
          sub: d.scope + " · " + d.summary,
          badge: d.category,
        })),
      });
    }

    // 1C. Glossary Terms (dynamic count from window.PMS_GLOSSARY)
    const glossaryTerms =
      window.PMSGlossaryUI && typeof window.PMSGlossaryUI.getAllTerms === "function"
        ? window.PMSGlossaryUI.getAllTerms()
        : (window.PMS_GLOSSARY && window.PMS_GLOSSARY.terms) || [];
    const termHits = glossaryTerms.filter(
      (t) =>
        !q ||
        (t.term + " " + (t.en || "") + " " + (t.aliases || []).join(" ") + " " + t.oneliner + " " + t.category)
          .toLowerCase()
          .includes(q)
    );
    if (termHits.length && q) {
      groups.push({
        label: "专业术语百科（" + glossaryTerms.length + " 词条）",
        items: termHits.slice(0, 8).map((t) => ({
          type: "glossary",
          id: t.id,
          title: t.term + (t.en ? " — " + t.en : ""),
          sub: t.oneliner,
          badge: t.category,
        })),
      });
    }

    // 2. Policies
    const polHits = CATALOG.policies.filter(
      (p) =>
        !q ||
        (
          p.docNumber +
          " " +
          p.title +
          " " +
          p.issuer +
          " " +
          p.summary +
          " " +
          p.category +
          " " +
          (p.content ? p.content.slice(0, 4000) : "")
        )
          .toLowerCase()
          .includes(q)
    );
    if (polHits.length) {
      groups.push({
        label: "政策文件中心（14 份一手官方原件）",
        items: polHits.slice(0, q ? 14 : 5).map((p) => ({
          type: "policy",
          id: p.id,
          title: p.title,
          sub: p.docNumber + " · " + p.issuer,
          badge: p.format === "pdf" ? "PDF " + (p.pages || "") + "页" : "原文 MD",
        })),
      });
    }

    // 3. Literature & Guides
    const litHits = CATALOG.literature.filter(
      (l) =>
        !q ||
        (l.title + " " + l.fileName + " " + l.organization + " " + l.summary)
          .toLowerCase()
          .includes(q)
    );
    if (litHits.length) {
      groups.push({
        label: "文献资料库与教材指南",
        items: litHits.slice(0, q ? 10 : 4).map((l) => ({
          type: "literature",
          id: l.id,
          title: l.title,
          sub: l.organization + " · " + l.fileName,
          badge: l.format === "pdf" ? "PDF " + (l.pages || "") + "页" : "指南 MD",
        })),
      });
    }

    // 4. Simulation Scripts (matches filename, title, subtitle, tags, docstring, benchmarks)
    const scriptHits = CATALOG.scripts.filter(
      (sc) =>
        !q ||
        (
          sc.fileName +
          " " +
          sc.title +
          " " +
          sc.subtitle +
          " " +
          sc.tags.join(" ") +
          " " +
          (sc.docstring || "") +
          " " +
          (sc.benchmarks || []).map((b) => b.case + " " + b.result).join(" ")
        )
          .toLowerCase()
          .includes(q)
    );
    if (scriptHits.length) {
      groups.push({
        label: "仿真实验脚本",
        items: scriptHits.map((sc) => ({
          type: "script",
          id: sc.id,
          title: sc.fileName + " — " + sc.title,
          sub: sc.subtitle,
          badge: sc.lines + " 行",
        })),
      });
    }

    // 5. Checklist Items (when query is entered)
    if (q) {
      const chkHits = [];
      for (const st of CATALOG.curriculum.stages) {
        for (const item of st.items) {
          if (item.text.toLowerCase().includes(q)) {
            chkHits.push({
              type: "checklist",
              stage: st.id,
              id: item.id,
              title: cleanPlainMath(
                item.text.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
              ),
              sub: st.code + " · " + st.shortTitle + " · " + item.subsection,
              badge: state.progress[item.id] ? "已完成" : "待学习",
            });
          }
        }
      }
      if (chkHits.length) {
        groups.push({
          label: "114 项学习清单匹配",
          items: chkHits.slice(0, 8),
        });
      }
    }

    return groups;
  }

  function renderSearchModalResults(query) {
    const groups = buildSearchCorpus(query);
    const flat = [];
    let html = "";
    for (const g of groups) {
      html += '<div class="search-group-label">' + escHtml(g.label) + "</div>";
      for (const it of g.items) {
        const idx = flat.length;
        flat.push(it);
        html +=
          '<button type="button" class="search-result-item' +
          (idx === 0 ? " is-focused" : "") +
          '" data-sidx="' +
          idx +
          '" data-hit-type="' +
          escHtml(it.type) +
          '">' +
          '<div class="search-result-main">' +
          '<div class="search-result-title">' +
          escHtml(it.title) +
          "</div>" +
          '<div class="search-result-sub">' +
          escHtml(it.sub) +
          "</div>" +
          '</div><span class="badge badge-slate">' +
          escHtml(it.badge) +
          "</span></button>";
      }
    }
    state.searchResults = flat;
    state.searchFocusIdx = 0;

    const resEl = document.getElementById("global-search-results");
    resEl.innerHTML =
      html || '<div class="empty-state">未找到匹配结果，请尝试检索“136”、“LMP”、“PJM”、“储能”等关键词。</div>';
    document.getElementById("global-search-count").textContent = "匹配 " + flat.length + " 项";

    resEl.querySelectorAll("[data-sidx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        executeSearchHit(flat[Number(btn.getAttribute("data-sidx"))]);
      });
    });
  }

  function executeSearchHit(hit) {
    if (!hit) return;
    closeSearchModal();
    if (hit.type === "lesson") {
      state.activeLessonId = hit.id;
      navigateTo("classroom");
    } else if (hit.type === "report") {
      state.activeReportId = hit.id;
      state.reportMode = "html";
      navigateTo("reports");
    } else if (hit.type === "reportNote") {
      state.activeReportId = hit.reportId;
      state.reportMode = "notes";
      state.activeReportNoteIdx = hit.noteIdx || 0;
      navigateTo("reports");
    } else if (hit.type === "diagram") {
      navigateTo("diagrams");
      openLightbox(hit.id);
    } else if (hit.type === "glossary") {
      if (window.PMSGlossaryUI && typeof window.PMSGlossaryUI.openDrawer === "function") {
        window.PMSGlossaryUI.openDrawer(hit.id);
      }
    } else if (hit.type === "policy") {
      navigateTo("policies");
      openPolicyReader(hit.id);
    } else if (hit.type === "literature") {
      navigateTo("literature");
      openLiteratureReader(hit.id);
    } else if (hit.type === "script") {
      state.activeScriptId = hit.id;
      navigateTo("lab");
    } else if (hit.type === "checklist") {
      state.curriculumStageTab = hit.stage;
      state.openStages[hit.stage] = true;
      state.curriculumFilter = "all";
      navigateTo("curriculum");
      setTimeout(() => {
        const el = document.querySelector('[data-chk-row="' + hit.id + '"]');
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.style.background = "var(--accent-soft)";
          setTimeout(() => (el.style.background = ""), 1600);
        }
      }, 60);
    }
  }

  function openSearchModal() {
    if (!state.session) return;
    const bd = document.getElementById("search-backdrop");
    const inp = document.getElementById("global-search-input");
    bd.hidden = false;
    inp.value = "";
    renderSearchModalResults("");
    setTimeout(() => inp.focus(), 20);
  }

  function closeSearchModal() {
    document.getElementById("search-backdrop").hidden = true;
  }

  function moveSearchFocus(delta) {
    if (!state.searchResults.length) return;
    const next =
      (state.searchFocusIdx + delta + state.searchResults.length) % state.searchResults.length;
    state.searchFocusIdx = next;
    const btns = document.querySelectorAll("#global-search-results [data-sidx]");
    btns.forEach((b, i) => b.classList.toggle("is-focused", i === next));
    if (btns[next]) btns[next].scrollIntoView({ block: "nearest" });
  }

  // --------------------------------------------------------------------------
  // VIEW RENDERERS (6 Enterprise Views)
  // --------------------------------------------------------------------------

  function renderDashboardView() {
    const stats = CATALOG.stats;
    const prog = getProgressStats();
    const glCount = getGlossaryCount();
    const totalSims = CATALOG.lessons.reduce((acc, ls) => acc + (ls.simulators ? ls.simulators.length : 0), 0);
    const anchor = getRoleAnchor(state.session.role);
    const quickCfg = ROLE_QUICK_TARGETS[state.session.role] || ROLE_QUICK_TARGETS["grid-sim"];

    const featuredLessons = CATALOG.lessons;
    const panoramaDiagrams = (CATALOG.diagrams || []).filter((d) => d.featuredOnDashboard);
    const activePanorama =
      panoramaDiagrams.find((d) => d.id === state.dashboardDiagramId) || panoramaDiagrams[0];

    const stageBarsHtml = CATALOG.curriculum.stages
      .map((st) => {
        const sp = prog.byStage[st.id] || { done: 0, total: st.itemCount, pct: 0 };
        return (
          '<button type="button" class="stage-bar-item" data-jump-stage="' +
          escHtml(st.id) +
          '">' +
          '<div class="stage-bar-top">' +
          '<span class="stage-bar-name"><span class="mono" style="color:var(--accent);margin-right:6px;">' +
          escHtml(st.code) +
          "</span>" +
          escHtml(st.shortTitle) +
          "</span>" +
          '<span class="stage-bar-count">' +
          sp.done +
          " / " +
          sp.total +
          " (" +
          sp.pct +
          "%)</span></div>" +
          '<div class="progress-track"><div class="progress-fill' +
          (sp.pct === 100 ? " is-emerald" : "") +
          '" style="width:' +
          sp.pct +
          '%"></div></div></button>'
        );
      })
      .join("");

    const timelineHtml = CATALOG.milestones
      .map((m) => {
        const isLocal = Boolean(m.policyId);
        return (
          '<button type="button" class="timeline-item' +
          (!isLocal ? " is-future" : "") +
          '" data-milestone-pol="' +
          escHtml(m.policyId || "") +
          '" data-milestone-url="' +
          escHtml(m.externalUrl || "") +
          '">' +
          '<div class="timeline-head">' +
          '<span class="timeline-date">' +
          escHtml(m.date) +
          '</span><span class="timeline-doc">' +
          escHtml(m.docNumber) +
          "</span></div>" +
          '<div class="timeline-title">' +
          escHtml(m.title) +
          (isLocal
            ? ""
            : ' <span class="badge badge-emerald" style="font-size:10.5px;margin-left:4px;">2026 新政 ↗</span>') +
          "</div>" +
          '<div class="timeline-impact">' +
          escHtml(m.impact) +
          "</div></button>"
        );
      })
      .join("");

    const panoramaHtml = activePanorama
      ? '<section class="panorama-panel">' +
        '<div class="panorama-head">' +
        '<div class="panorama-head-left">' +
        '<h2 class="panel-title">电力现货系统全景架构图</h2>' +
        '<div class="pill-group" role="tablist">' +
        panoramaDiagrams
          .map(
            (d) =>
              '<button type="button" class="pill-btn' +
              (d.id === activePanorama.id ? " is-active" : "") +
              '" data-dash-diag="' +
              escHtml(d.id) +
              '">' +
              escHtml(d.shortTitle) +
              "</button>"
          )
          .join("") +
        "</div></div>" +
        '<div class="panorama-head-right">' +
        '<button type="button" class="btn btn-xs btn-secondary" data-open-lightbox="' +
        escHtml(activePanorama.id) +
        '">全屏灯箱放大</button>' +
        '<button type="button" class="btn btn-xs btn-ghost" data-nav="diagrams">全部图谱中心 (' +
        stats.diagramTotal +
        ") →</button></div></div>" +
        '<div class="panorama-stage" data-open-lightbox="' +
        escHtml(activePanorama.id) +
        '" title="点击进入全屏灯箱缩放审阅">' +
        '<img class="panorama-img" src="' +
        escHtml(encodeRelPath(activePanorama.relPath)) +
        '" alt="' +
        escHtml(activePanorama.title) +
        '" />' +
        '<span class="panorama-zoom-badge">点击全屏放大 · ' +
        activePanorama.width +
        "×" +
        activePanorama.height +
        "</span></div>" +
        '<div class="panorama-chips" id="dash-panorama-chips">' +
        (activePanorama.highlights || [])
          .map(
            (h, idx) =>
              '<div class="panorama-chip"><span class="panorama-chip-num">0' +
              (idx + 1) +
              "</span><span>" +
              escHtml(h) +
              "</span></div>"
          )
          .join("") +
        "</div></section>"
      : "";

    const featuredReport = (CATALOG.reports || [])[0] || null;
    const reportFeatureHtml = featuredReport
      ? '<section class="report-feature-card" id="dash-report-feature">' +
        '<div class="report-feature-main">' +
        '<div class="report-feature-badges">' +
        '<span class="badge badge-blue">专题深度研究报告</span>' +
        '<span class="badge badge-emerald mono tnum">' +
        escHtml(featuredReport.statsLine) +
        "</span>" +
        '<span class="badge badge-slate mono">基准日 ' +
        escHtml(featuredReport.benchmarkDate) +
        "</span></div>" +
        '<h3 class="report-feature-title">' +
        escHtml(featuredReport.title) +
        "</h3>" +
        '<p class="report-feature-desc">' +
        escHtml(featuredReport.summary) +
        "</p></div>" +
        '<div class="report-feature-actions">' +
        '<button type="button" class="btn btn-sm btn-primary" data-dash-report-mode="html">出版级阅读</button>' +
        '<button type="button" class="btn btn-sm btn-secondary" data-dash-report-mode="ssot">事实核查真源 C1–C13</button>' +
        '<button type="button" class="btn btn-sm btn-secondary" data-dash-report-mode="gallery">研报 4 图画廊</button>' +
        (featuredReport.htmlPath
          ? '<a class="btn btn-sm btn-ghost" href="' +
            escHtml(encodeRelPath(featuredReport.htmlPath)) +
            '" target="_blank" rel="noopener">独立新窗打开 ↗</a>'
          : "") +
        "</div></section>"
      : "";

    const main = document.getElementById("main-view");
    main.classList.remove("is-classroom");
    main.innerHTML =
      '<div class="view-header">' +
      "<div>" +
      '<h1 class="view-title">研学工作台总览</h1>' +
      '<p class="view-subtitle tnum">V' +
      escHtml(APP_VERSION) +
      " · " +
      stats.lessonReadyCount +
      " 门互动课 · " +
      (stats.reportTotal || 0) +
      " 篇深度研报 · " +
      stats.diagramTotal +
      " 张图谱 · " +
      glCount +
      " 词条百科 · " +
      stats.scriptCount +
      " 脚本 · " +
      stats.totalPdfCount +
      " 份 " +
      stats.totalPdfPages.toLocaleString() +
      " 页 PDF · 同步于 " +
      escHtml(CATALOG.meta.generatedAt.slice(0, 16)) +
      "</p></div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" class="btn btn-secondary" data-nav="reports">深度研究报告 (' +
      (stats.reportTotal || 0) +
      ")</button>" +
      '<button type="button" class="btn btn-secondary" data-nav="diagrams">概念图谱中心 (' +
      stats.diagramTotal +
      ")</button>" +
      '<button type="button" class="btn btn-primary" data-open-lesson="' +
      escHtml(state.activeLessonId) +
      '">继续进入互动课堂 →</button></div></div>' +
      // Compact Role Anchor Strip
      '<section class="role-banner" id="dash-role-banner" style="padding:13px 18px;margin-bottom:14px;">' +
      '<div class="role-banner-left">' +
      '<div class="role-banner-top">' +
      '<span class="badge badge-blue">' +
      escHtml(anchor.roleName) +
      "</span>" +
      '<span class="badge badge-slate mono">' +
      escHtml(anchor.shortTag) +
      "</span>" +
      '<strong style="font-size:14px;color:var(--ink-primary);">' +
      escHtml(quickCfg.focusTitle) +
      "</strong></div>" +
      '<p class="role-banner-desc" style="font-size:12.5px;">' +
      escHtml(anchor.isomorphism) +
      "</p></div>" +
      '<div class="role-banner-actions">' +
      '<button type="button" class="btn btn-sm btn-primary" id="btn-role-primary">' +
      escHtml(quickCfg.ctaLabel) +
      "</button>" +
      '<button type="button" class="btn btn-sm btn-secondary" id="btn-role-secondary">' +
      escHtml(quickCfg.secondaryLabel) +
      "</button></div></section>" +
      // Compact KPI Strip
      '<section class="kpi-grid">' +
      '<div class="kpi-card">' +
      '<div class="kpi-label"><span>系统研学进度</span><span class="badge badge-blue tnum">' +
      prog.pct +
      "%</span></div>" +
      '<div class="kpi-value tnum">' +
      prog.done +
      ' <span style="font-size:14px;font-weight:500;color:var(--ink-muted)">/ ' +
      prog.total +
      " 项</span></div>" +
      '<div class="kpi-meta"><div class="progress-track" style="margin-top:8px;"><div class="progress-fill" style="width:' +
      prog.pct +
      '%"></div></div></div></div>' +
      '<div class="kpi-card">' +
      '<div class="kpi-label"><span>概念与实证图谱</span><span class="badge badge-indigo">2x 高清</span></div>' +
      '<div class="kpi-value tnum">' +
      stats.diagramTotal +
      ' <span style="font-size:14px;font-weight:500;color:var(--ink-muted)">张</span></div>' +
      '<div class="kpi-meta tnum">' +
      stats.diagramConceptualCount +
      " 张概念架构图 + " +
      stats.diagramEmpiricalCount +
      " 张实证数据图</div></div>" +
      '<div class="kpi-card">' +
      '<div class="kpi-label"><span>官方政策与文献库</span><span class="badge badge-emerald">.gov.cn / IEA</span></div>' +
      '<div class="kpi-value tnum">' +
      stats.policyTotal +
      ' <span style="font-size:14px;font-weight:500;color:var(--ink-muted)">政策 · ' +
      stats.totalPdfCount +
      " PDF</span></div>" +
      '<div class="kpi-meta tnum">合计 ' +
      stats.totalPdfPages.toLocaleString() +
      " 页原版 PDF + " +
      glCount +
      " 词条百科</div></div>" +
      '<div class="kpi-card">' +
      '<div class="kpi-label"><span>互动课堂与仿真</span><span class="badge badge-emerald">全线就绪</span></div>' +
      '<div class="kpi-value tnum">' +
      stats.lessonReadyCount +
      ' / ' +
      stats.lessonTotal +
      ' <span style="font-size:14px;font-weight:500;color:var(--ink-muted)">门已上线 · ' +
      stats.scriptCount +
      " 脚本</span></div>" +
      '<div class="kpi-meta tnum">含 ' +
      totalSims +
      " 个纯前端交互实验与 " +
      stats.scriptCount +
      " 份 Python 源码</div></div>" +
      "</section>" +
      // Featured Deep Research Report Promo Card
      reportFeatureHtml +
      // Prominent Visual Panorama Showcase
      panoramaHtml +
      // Two-Column Dashboard Grid
      '<div class="dashboard-grid">' +
      '<div class="dashboard-left-stack">' +
      // Quick-Resume Courses Panel (All 5 Courses in Clean Compact Rows)
      '<section class="panel">' +
      '<div class="panel-head"><h3 class="panel-title">五阶段核心课程快速续学（' +
      stats.lessonReadyCount +
      "/" +
      stats.lessonTotal +
      " 全部上线）</h3>" +
      '<button type="button" class="btn btn-xs btn-ghost" data-nav="curriculum">查看 114 项清单 →</button></div>' +
      '<div class="panel-body"><div class="course-list-stack">' +
      featuredLessons
        .map((ls) => {
          const isReady = ls.status === "ready";
          return (
            '<article class="course-row-card">' +
            '<div class="course-row-main">' +
            '<div class="course-row-head">' +
            '<span class="badge badge-slate mono">' +
            escHtml(ls.code) +
            " · " +
            escHtml(STAGE_LABEL_MAP[ls.stage] || ls.stage) +
            "</span>" +
            '<span class="badge ' +
            (isReady ? "badge-emerald" : "badge-amber") +
            '">' +
            escHtml(ls.statusLabel) +
            "</span>" +
            (ls.simulators && ls.simulators.length
              ? '<span class="mono" style="font-size:11px;color:var(--ink-muted);">' +
                ls.simulators.length +
                " 实验 · " +
                (ls.visuals ? ls.visuals.length : 0) +
                " 图</span>"
              : "") +
            "</div>" +
            '<h4 class="course-row-title">' +
            escHtml(ls.title) +
            "</h4>" +
            '<p class="course-row-sub" title="' +
            escHtml(ls.subtitle) +
            '">' +
            escHtml(ls.subtitle) +
            "</p></div>" +
            '<div class="course-row-actions">' +
            (isReady
              ? '<button type="button" class="btn btn-xs btn-primary" data-open-lesson="' +
                escHtml(ls.id) +
                '">进入课堂</button>' +
                (ls.notesContent
                  ? '<button type="button" class="btn btn-xs btn-secondary" data-open-lesson-doc="' +
                    escHtml(ls.id) +
                    ':notes">讲义</button>'
                  : "") +
                (ls.visuals && ls.visuals.length
                  ? '<button type="button" class="btn btn-xs btn-ghost" data-open-gallery="' +
                    escHtml(ls.id) +
                    '">图谱 (' +
                    ls.visuals.length +
                    ")</button>"
                  : "")
              : '<button type="button" class="btn btn-xs btn-secondary" data-jump-stage="' +
                escHtml(ls.stage) +
                '">查看清单</button>') +
            "</div></article>"
          );
        })
        .join("") +
      "</div></div></section>" +
      // 5-Stage Progress Matrix
      '<section class="panel">' +
      '<div class="panel-head"><h3 class="panel-title">五阶段课题进度追踪（与 114 项清单实时同步）</h3>' +
      '<span class="mono tnum" style="font-size:12px;color:var(--ink-muted)">点击直达单阶段聚焦视图</span></div>' +
      '<div class="panel-body"><div class="stage-bar-list">' +
      stageBarsHtml +
      "</div></div></section>" +
      "</div>" +
      // Right: 2023–2026 Policy Milestone Timeline
      '<section class="panel">' +
      '<div class="panel-head"><h3 class="panel-title">2023–2026 核心政策里程碑</h3>' +
      '<button type="button" class="btn btn-xs btn-ghost" data-nav="policies">全部 14 份 →</button></div>' +
      '<div class="panel-body"><div class="timeline">' +
      timelineHtml +
      "</div></div></section>" +
      "</div>";

    // Annotate glossary terms on Dashboard anchor & panorama takeaway chips
    annotateGlossary(document.getElementById("dash-role-banner"), { maxTotalPerSection: 8 });
    annotateGlossary(document.getElementById("dash-panorama-chips"), { maxTotalPerSection: 10 });

    // Wire Dashboard Interactions
    main.querySelectorAll("[data-dash-report-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-dash-report-mode");
        const rep = (CATALOG.reports || [])[0];
        if (rep) state.activeReportId = rep.id;
        if (mode === "ssot") {
          state.reportMode = "notes";
          const ssotIdx = rep
            ? (rep.notes || []).findIndex((n) => n.fileName.includes("verified_fact_sheet"))
            : 3;
          state.activeReportNoteIdx = ssotIdx >= 0 ? ssotIdx : 0;
        } else {
          state.reportMode = mode || "html";
        }
        navigateTo("reports");
      });
    });
    main.querySelectorAll("[data-dash-diag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dashboardDiagramId = btn.getAttribute("data-dash-diag");
        renderDashboardView();
      });
    });
    main.querySelectorAll("[data-open-lightbox]").forEach((el) => {
      el.addEventListener("click", () => openLightbox(el.getAttribute("data-open-lightbox")));
    });
    main.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.getAttribute("data-nav")));
    });
    main.querySelectorAll("[data-open-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeLessonId = btn.getAttribute("data-open-lesson");
        navigateTo("classroom");
      });
    });
    main.querySelectorAll("[data-open-lesson-doc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [lid, kind] = btn.getAttribute("data-open-lesson-doc").split(":");
        openLessonDoc(lid, kind);
      });
    });
    main.querySelectorAll("[data-open-gallery]").forEach((btn) => {
      btn.addEventListener("click", () => openGalleryModal(btn.getAttribute("data-open-gallery")));
    });
    main.querySelectorAll("[data-jump-stage]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stId = btn.getAttribute("data-jump-stage");
        state.curriculumStageTab = stId;
        state.openStages[stId] = true;
        navigateTo("curriculum");
      });
    });
    main.querySelectorAll("[data-milestone-pol]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-milestone-pol");
        const ext = btn.getAttribute("data-milestone-url");
        if (pid) {
          openPolicyReader(pid);
        } else if (ext) {
          window.open(ext, "_blank", "noopener");
        }
      });
    });

    // Role Banner CTA handlers
    function runRoleAction(act) {
      if (act.type === "route") navigateTo(act.route);
      else if (act.type === "stage") {
        state.curriculumStageTab = act.stage;
        state.openStages[act.stage] = true;
        navigateTo("curriculum");
      } else if (act.type === "policyTag") {
        const pol = CATALOG.policies.find((p) => p.codeTag === act.tag);
        if (pol) openPolicyReader(pol.id);
      } else if (act.type === "litFile") {
        const lit = CATALOG.literature.find((l) => l.fileName === act.fileName);
        if (lit) openLiteratureReader(lit.id);
      }
    }
    const primaryBtn = document.getElementById("btn-role-primary");
    const secBtn = document.getElementById("btn-role-secondary");
    if (primaryBtn) primaryBtn.addEventListener("click", () => runRoleAction(quickCfg.ctaAction));
    if (secBtn) secBtn.addEventListener("click", () => runRoleAction(quickCfg.secondaryAction));
  }

  // --------------------------------------------------------------------------
  // VIEW 2: CURRICULUM TREE & 114-ITEM CHECKLIST (De-flattened Stage Focus Tabs)
  // --------------------------------------------------------------------------

  function renderCurriculumView() {
    const prog = getProgressStats();
    const main = document.getElementById("main-view");
    main.classList.remove("is-classroom");

    const activeTab = state.curriculumStageTab || "stage1";
    const isAllMode = activeTab === "all";
    const visibleStages = isAllMode
      ? CATALOG.curriculum.stages
      : CATALOG.curriculum.stages.filter((s) => s.id === activeTab);

    // Horizontal Stage Focus Tab Strip
    const stageTabsHtml =
      '<div class="stage-tabs-grid" role="tablist" aria-label="阶段聚焦切换">' +
      CATALOG.curriculum.stages
        .map((st) => {
          const sp = prog.byStage[st.id] || { done: 0, total: st.itemCount, pct: 0 };
          const isAct = activeTab === st.id;
          return (
            '<button type="button" class="stage-tab-card' +
            (isAct ? " is-active" : "") +
            '" data-stage-tab="' +
            escHtml(st.id) +
            '" role="tab" aria-selected="' +
            (isAct ? "true" : "false") +
            '">' +
            '<div class="stage-tab-top">' +
            '<span class="stage-tab-code">' +
            escHtml(st.code.toUpperCase()) +
            '</span><span class="stage-tab-count">' +
            sp.done +
            "/" +
            sp.total +
            "</span></div>" +
            '<div class="stage-tab-name">' +
            escHtml(st.shortTitle) +
            "</div>" +
            '<div class="progress-track" style="height:4px;margin-top:2px;"><div class="progress-fill' +
            (sp.pct === 100 ? " is-emerald" : "") +
            '" style="width:' +
            sp.pct +
            '%"></div></div></button>'
          );
        })
        .join("") +
      '<button type="button" class="stage-tab-card' +
      (isAllMode ? " is-active" : "") +
      '" data-stage-tab="all" role="tab" aria-selected="' +
      (isAllMode ? "true" : "false") +
      '">' +
      '<div class="stage-tab-top">' +
      '<span class="stage-tab-code">ALL</span>' +
      '<span class="stage-tab-count">' +
      prog.done +
      "/" +
      prog.total +
      "</span></div>" +
      '<div class="stage-tab-name">全部 5 阶段总览</div>' +
      '<div class="progress-track" style="height:4px;margin-top:2px;"><div class="progress-fill" style="width:' +
      prog.pct +
      '%"></div></div></button>' +
      "</div>";

    const stagesHtml = visibleStages
      .map((st) => {
        const isOpen = !isAllMode || Boolean(state.openStages[st.id]);
        const sp = prog.byStage[st.id] || { done: 0, total: st.itemCount, pct: 0 };
        const lesson = CATALOG.lessons.find((l) => l.stage === st.id);
        const linkedPolicies = CATALOG.policies.filter((p) => p.stages.includes(st.id)).slice(0, 4);
        const linkedLits = CATALOG.literature.filter((l) => l.stages.includes(st.id)).slice(0, 3);
        const linkedDiags = (CATALOG.diagrams || []).filter((d) => d.stage === st.id).slice(0, 3);

        const filteredItems = st.items.filter((it) => {
          const checked = Boolean(state.progress[it.id]);
          if (state.curriculumFilter === "done") return checked;
          if (state.curriculumFilter === "todo") return !checked;
          return true;
        });

        let checklistHtml = "";
        let lastSub = "";
        for (const it of filteredItems) {
          if (it.subsection !== lastSub) {
            lastSub = it.subsection;
            checklistHtml += '<div class="checklist-subhead">' + escHtml(lastSub) + "</div>";
          }
          const checked = Boolean(state.progress[it.id]);
          checklistHtml +=
            '<label class="chk-row level-' +
            it.level +
            (checked ? " is-checked" : "") +
            '" data-chk-row="' +
            escHtml(it.id) +
            '">' +
            '<input type="checkbox" data-chk-id="' +
            escHtml(it.id) +
            '"' +
            (checked ? " checked" : "") +
            " />" +
            '<span class="chk-text">' +
            renderInlineMd(it.text, "") +
            "</span></label>";
        }

        if (!checklistHtml) {
          checklistHtml = '<div class="empty-state" style="padding:18px 0;">当前筛选条件下本阶段无条目</div>';
        }

        const lessonStrip = lesson
          ? '<div class="stage-lesson-strip">' +
            "<div>" +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<span class="badge ' +
            (lesson.status === "ready"
              ? "badge-emerald"
              : lesson.status === "building"
              ? "badge-amber"
              : "badge-slate") +
            '">' +
            escHtml(lesson.statusLabel) +
            "</span>" +
            '<strong style="font-size:14px;">' +
            escHtml(lesson.code) +
            "：" +
            escHtml(lesson.title) +
            "</strong></div>" +
            '<div style="margin-top:4px;font-size:12.5px;color:var(--ink-secondary);">' +
            escHtml(lesson.subtitle) +
            "</div></div>" +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;">' +
            (lesson.status === "ready"
              ? '<button type="button" class="btn btn-sm btn-primary" data-open-lesson="' +
                escHtml(lesson.id) +
                '">进入互动课堂</button>' +
                (lesson.notesContent
                  ? '<button type="button" class="btn btn-sm btn-secondary" data-open-lesson-doc="' +
                    escHtml(lesson.id) +
                    ':notes">配套讲义 MD</button>'
                  : "") +
                (lesson.briefContent
                  ? '<button type="button" class="btn btn-sm btn-ghost" data-open-lesson-doc="' +
                    escHtml(lesson.id) +
                    ':brief">调研底稿</button>'
                  : "")
              : '<span class="mono" style="font-size:12px;color:var(--ink-muted);">交付验收：' +
                escHtml(st.deliverable) +
                "</span>") +
            "</div></div>"
          : "";

        const chipsHtml =
          '<div class="stage-resources-row">' +
          '<span style="font-size:12px;font-weight:600;color:var(--ink-muted);">关联资料直达：</span>' +
          linkedDiags
            .map(
              (d) =>
                '<button type="button" class="resource-chip" data-open-lightbox="' +
                escHtml(d.id) +
                '">图谱 · ' +
                escHtml(d.shortTitle) +
                "</button>"
            )
            .join("") +
          linkedPolicies
            .map(
              (p) =>
                '<button type="button" class="resource-chip" data-open-policy="' +
                escHtml(p.id) +
                '">政策 · ' +
                escHtml(p.docNumber.length > 18 ? p.title.slice(0, 14) : p.docNumber) +
                "</button>"
            )
            .join("") +
          linkedLits
            .map(
              (l) =>
                '<button type="button" class="resource-chip" data-open-lit="' +
                escHtml(l.id) +
                '">文献 · ' +
                escHtml(l.title.slice(0, 18)) +
                "</button>"
            )
            .join("") +
          "</div>";

        if (!isAllMode) {
          // Focused Single-Stage Layout (Clean Focus Hero + Only This Stage's Checklist)
          return (
            '<div data-stage-card="' +
            escHtml(st.id) +
            '">' +
            '<section class="stage-focus-hero">' +
            '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:12px;">' +
            "<div>" +
            '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">' +
            '<span class="stage-num-badge">' +
            escHtml(st.code.toUpperCase()) +
            "</span>" +
            '<span class="badge badge-slate">' +
            escHtml(st.period) +
            " · 预计 " +
            escHtml(st.hours) +
            "</span>" +
            '<span class="badge badge-blue tnum">本阶段完成 ' +
            sp.done +
            " / " +
            sp.total +
            " (" +
            sp.pct +
            "%)</span></div>" +
            '<h2 style="margin:0 0 6px;font-size:18px;font-weight:700;">' +
            escHtml(st.title) +
            "</h2>" +
            '<p class="stage-goal-prose" style="margin:0;font-size:13.5px;color:var(--ink-secondary);line-height:1.62;"><strong>阶段目标：</strong>' +
            renderInlineMd(st.goal, "") +
            "</p></div></div>" +
            lessonStrip +
            chipsHtml +
            "</section>" +
            '<section class="panel"><div class="panel-body"><div class="checklist-items">' +
            checklistHtml +
            "</div></div></section></div>"
          );
        }

        // All-Stages Accordion Mode
        return (
          '<article class="stage-card' +
          (isOpen ? " is-open" : "") +
          '" data-stage-card="' +
          escHtml(st.id) +
          '">' +
          '<button type="button" class="stage-card-head" data-toggle-stage="' +
          escHtml(st.id) +
          '" aria-expanded="' +
          (isOpen ? "true" : "false") +
          '">' +
          '<div class="stage-head-left">' +
          '<span class="stage-num-badge">' +
          escHtml(st.code.toUpperCase()) +
          "</span>" +
          "<div>" +
          '<div class="stage-head-title">' +
          escHtml(st.title) +
          "</div>" +
          '<div class="stage-head-meta">' +
          escHtml(st.period) +
          " · 预计 " +
          escHtml(st.hours) +
          " · 交付：" +
          escHtml(st.deliverable) +
          "</div></div></div>" +
          '<div class="stage-head-right">' +
          '<div style="width:96px;display:flex;flex-direction:column;gap:4px;">' +
          '<div class="mono tnum" style="font-size:12px;text-align:right;color:var(--ink-secondary);">' +
          sp.done +
          " / " +
          sp.total +
          "</div>" +
          '<div class="progress-track"><div class="progress-fill' +
          (sp.pct === 100 ? " is-emerald" : "") +
          '" style="width:' +
          sp.pct +
          '%"></div></div></div>' +
          '<svg class="stage-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
          '<polyline points="6 9 12 15 18 9"/></svg>' +
          "</div></button>" +
          '<div class="stage-card-body"' +
          (isOpen ? "" : " hidden") +
          ">" +
          '<p class="stage-goal-prose" style="margin:0 0 12px;font-size:13px;color:var(--ink-secondary);line-height:1.6;"><strong>阶段目标：</strong>' +
          renderInlineMd(st.goal, "") +
          "</p>" +
          lessonStrip +
          chipsHtml +
          '<div class="checklist-items">' +
          checklistHtml +
          "</div></div></article>"
        );
      })
      .join("");

    main.innerHTML =
      '<div class="view-header">' +
      "<div>" +
      '<h1 class="view-title">课题目录结构与 114 项学习清单</h1>' +
      '<p class="view-subtitle">默认按单阶段聚焦展示（支持切换「全部 5 阶段总览」），同步 <code class="mono">00_学习计划与清单.md</code> 并支持 JSON 备份迁移</p>' +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" class="btn btn-sm btn-secondary" id="btn-open-plan-md">查看原始清单 MD</button>' +
      '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-progress">导出进度 JSON</button>' +
      '<button type="button" class="btn btn-sm btn-secondary" id="btn-import-progress">导入 JSON</button>' +
      '<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-reset-progress">重置进度</button>' +
      "</div></div>" +
      stageTabsHtml +
      '<div class="toolbar-bar">' +
      '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
      '<span class="badge badge-blue tnum" style="font-size:12.5px;padding:4px 10px;">总进度：' +
      prog.done +
      " / " +
      prog.total +
      " 项（" +
      prog.pct +
      "%）</span>" +
      '<div class="pill-group" role="tablist">' +
      '<button type="button" class="pill-btn' +
      (state.curriculumFilter === "all" ? " is-active" : "") +
      '" data-chk-filter="all">全部 (' +
      prog.total +
      ")</button>" +
      '<button type="button" class="pill-btn' +
      (state.curriculumFilter === "todo" ? " is-active" : "") +
      '" data-chk-filter="todo">待学习 (' +
      (prog.total - prog.done) +
      ")</button>" +
      '<button type="button" class="pill-btn' +
      (state.curriculumFilter === "done" ? " is-active" : "") +
      '" data-chk-filter="done">已完成 (' +
      prog.done +
      ")</button>" +
      "</div></div>" +
      (isAllMode
        ? '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-xs btn-ghost" id="btn-expand-all">展开全部</button>' +
          '<button type="button" class="btn btn-xs btn-ghost" id="btn-collapse-all">折叠全部</button></div>'
        : '<span style="font-size:12px;color:var(--ink-muted);">悬停虚线术语可即时查阅背景百科</span>') +
      "</div>" +
      '<div class="stage-accordion-list">' +
      stagesHtml +
      "</div>";

    // Annotate glossary terms on stage goal prose (clean, subtle, non-intrusive)
    main.querySelectorAll(".stage-goal-prose").forEach((el) => {
      annotateGlossary(el, { maxTotalPerSection: 8 });
    });

    // Wire events
    main.querySelectorAll("[data-stage-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.curriculumStageTab = btn.getAttribute("data-stage-tab");
        renderCurriculumView();
      });
    });

    main.querySelectorAll("[data-toggle-stage]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.getAttribute("data-toggle-stage");
        state.openStages[sid] = !state.openStages[sid];
        renderCurriculumView();
      });
    });

    main.querySelectorAll("[data-chk-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.curriculumFilter = btn.getAttribute("data-chk-filter");
        renderCurriculumView();
      });
    });

    main.querySelectorAll("input[data-chk-id]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const cid = cb.getAttribute("data-chk-id");
        if (cb.checked) state.progress[cid] = true;
        else delete state.progress[cid];
        saveProgress();
        renderCurriculumView();
      });
    });

    main.querySelectorAll("[data-open-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeLessonId = btn.getAttribute("data-open-lesson");
        navigateTo("classroom");
      });
    });

    main.querySelectorAll("[data-open-lesson-doc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [lid, kind] = btn.getAttribute("data-open-lesson-doc").split(":");
        openLessonDoc(lid, kind);
      });
    });

    main.querySelectorAll("[data-open-lightbox]").forEach((btn) => {
      btn.addEventListener("click", () => openLightbox(btn.getAttribute("data-open-lightbox")));
    });

    main.querySelectorAll("[data-open-policy]").forEach((btn) => {
      btn.addEventListener("click", () => openPolicyReader(btn.getAttribute("data-open-policy")));
    });

    main.querySelectorAll("[data-open-lit]").forEach((btn) => {
      btn.addEventListener("click", () => openLiteratureReader(btn.getAttribute("data-open-lit")));
    });

    main.querySelectorAll("a[data-md-rel]").forEach((a) => {
      a.addEventListener("click", (ev) => {
        handleWorkspaceRelLink(a.getAttribute("data-md-rel"), ev, false);
      });
    });

    const expBtn = document.getElementById("btn-expand-all");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        CATALOG.curriculum.stages.forEach((s) => (state.openStages[s.id] = true));
        renderCurriculumView();
      });
    }
    const colBtn = document.getElementById("btn-collapse-all");
    if (colBtn) {
      colBtn.addEventListener("click", () => {
        CATALOG.curriculum.stages.forEach((s) => (state.openStages[s.id] = false));
        renderCurriculumView();
      });
    }

    document.getElementById("btn-open-plan-md").addEventListener("click", () => {
      openReader({
        typeBadge: "系统化学习总图",
        title: "00_学习计划与清单.md（原始文档）",
        metaLine: "5 阶段 8 周进阶路线图 · 114 项清单",
        format: "md",
        relPath: CATALOG.curriculum.sourcePath,
        baseDir: "",
        content: CATALOG.curriculum.rawContent,
      });
    });

    document.getElementById("btn-export-progress").addEventListener("click", () => {
      const payload = {
        system: CATALOG.meta.systemCode,
        exportedAt: new Date().toISOString(),
        account: state.session.account,
        role: state.session.role,
        checkedCount: Object.keys(state.progress).length,
        totalItems: CATALOG.curriculum.totalItems,
        progress: state.progress,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pms_lab_progress_" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("已导出学习进度 JSON 文件");
    });

    document.getElementById("btn-import-progress").addEventListener("click", () => {
      document.getElementById("import-progress-file").click();
    });

    document.getElementById("btn-reset-progress").addEventListener("click", () => {
      openConfirm(
        "重置全部 114 项学习进度？",
        "该操作将清空当前浏览器中已勾选的课题完成记录（不会影响登录状态或工作区原文件）。建议先点击“导出进度 JSON”备份。",
        () => {
          state.progress = {};
          saveProgress();
          renderCurriculumView();
          showToast("学习进度已重置");
        }
      );
    });
  }

  // --------------------------------------------------------------------------
  // VIEW 3B: CONCEPT DIAGRAM ATLAS CENTER (#diagrams — 14 High-Res Visuals)
  // --------------------------------------------------------------------------

  function renderDiagramsView() {
    const main = document.getElementById("main-view");
    main.classList.remove("is-classroom");
    const all = CATALOG.diagrams || [];
    const q = state.diagramQuery.trim().toLowerCase();

    const filtered = all.filter((d) => {
      if (state.diagramCat !== "all" && d.categoryKey !== state.diagramCat) return false;
      if (state.diagramScope !== "all" && d.scopeKey !== state.diagramScope) return false;
      if (q) {
        const hay = (
          d.title +
          " " +
          d.category +
          " " +
          d.scope +
          " " +
          d.summary +
          " " +
          (d.highlights || []).join(" ")
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cntByCat = {
      framework: all.filter((d) => d.categoryKey === "framework").length,
      architecture: all.filter((d) => d.categoryKey === "architecture").length,
      structure: all.filter((d) => d.categoryKey === "structure").length,
      empirical: all.filter((d) => d.categoryKey === "empirical").length,
    };

    const cardsHtml = filtered
      .map((d) => {
        const catCls =
          d.categoryKey === "framework"
            ? "badge-blue"
            : d.categoryKey === "architecture"
            ? "badge-indigo"
            : d.categoryKey === "structure"
            ? "badge-emerald"
            : "badge-amber";
        return (
          '<article class="atlas-card">' +
          '<button type="button" class="atlas-thumb-btn" data-open-lightbox="' +
          escHtml(d.id) +
          '" title="点击进入全屏灯箱放大审阅">' +
          '<img class="atlas-thumb-img" src="' +
          escHtml(encodeRelPath(d.relPath)) +
          '" alt="' +
          escHtml(d.title) +
          '" />' +
          '<span class="atlas-thumb-hover">全屏放大 · ' +
          d.width +
          "×" +
          d.height +
          "</span></button>" +
          '<div class="atlas-card-body">' +
          '<div class="atlas-meta-row">' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
          '<span class="badge ' +
          catCls +
          '">' +
          escHtml(d.category) +
          "</span>" +
          '<span class="badge badge-slate">' +
          escHtml(d.scope) +
          "</span></div>" +
          '<span class="mono tnum" style="font-size:11.5px;color:var(--ink-muted);">' +
          escHtml(d.sizeText) +
          "</span></div>" +
          '<h3 class="atlas-title">' +
          escHtml(d.title) +
          "</h3>" +
          '<p class="atlas-summary">' +
          escHtml(d.summary) +
          "</p>" +
          '<div class="atlas-terms-row">' +
          renderTermChipsHtml(d.relatedTerms) +
          "</div>" +
          '<div class="atlas-card-foot">' +
          '<span style="font-size:11.5px;color:var(--ink-muted);max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' +
          escHtml(d.source || "") +
          '">' +
          escHtml(d.source || "") +
          "</span>" +
          '<div style="display:flex;gap:6px;">' +
          '<button type="button" class="btn btn-xs btn-primary" data-open-lightbox="' +
          escHtml(d.id) +
          '">灯箱放大</button>' +
          (d.lessonId
            ? '<button type="button" class="btn btn-xs btn-secondary" data-open-lesson="' +
              escHtml(d.lessonId) +
              '">进课学习</button>'
            : d.reportId
            ? '<button type="button" class="btn btn-xs btn-secondary" data-open-report="' +
              escHtml(d.reportId) +
              '">进入研报</button>'
            : "") +
          "</div></div></div></article>"
        );
      })
      .join("");

    const s = CATALOG.stats;
    main.innerHTML =
      '<div class="view-header">' +
      "<div>" +
      '<h1 class="view-title">概念图谱中心</h1>' +
      '<p class="view-subtitle tnum">收录全部 ' +
      s.diagramTotal +
      " 张 2x Retina 高清图谱（" +
      s.diagramConceptualCount +
      " 张概念框架/系统架构/机理结构图 + " +
      s.diagramEmpiricalCount +
      " 张实证量化图），支持灯箱原寸缩放与术语直查</p></div></div>" +
      '<div class="filter-toolbar">' +
      '<div class="filter-left"><div class="pill-group">' +
      '<button type="button" class="pill-btn' + (state.diagramCat === "all" ? " is-active" : "") + '" data-diag-cat="all">全部 (' + all.length + ")</button>" +
      '<button type="button" class="pill-btn' + (state.diagramCat === "framework" ? " is-active" : "") + '" data-diag-cat="framework">框架与体系图 (' + cntByCat.framework + ")</button>" +
      '<button type="button" class="pill-btn' + (state.diagramCat === "architecture" ? " is-active" : "") + '" data-diag-cat="architecture">系统与架构图 (' + cntByCat.architecture + ")</button>" +
      '<button type="button" class="pill-btn' + (state.diagramCat === "structure" ? " is-active" : "") + '" data-diag-cat="structure">机理结构图 (' + cntByCat.structure + ")</button>" +
      '<button type="button" class="pill-btn' + (state.diagramCat === "empirical" ? " is-active" : "") + '" data-diag-cat="empirical">实证数据图 (' + cntByCat.empirical + ")</button>" +
      "</div></div>" +
      '<div class="filter-right">' +
      '<select class="select-sm" id="diag-scope-select" aria-label="按归属筛选">' +
      '<option value="all"' + (state.diagramScope === "all" ? " selected" : "") + ">全部归属 (" + all.length + ")</option>" +
      '<option value="global"' + (state.diagramScope === "global" ? " selected" : "") + ">全局架构 (" + all.filter((d) => d.scopeKey === "global").length + ")</option>" +
      CATALOG.lessons
        .map((ls) => {
          const cnt = all.filter((d) => d.scopeKey === ls.id).length;
          return (
            '<option value="' +
            escHtml(ls.id) +
            '"' +
            (state.diagramScope === ls.id ? " selected" : "") +
            ">" +
            escHtml(ls.code) +
            " (" +
            cnt +
            ")</option>"
          );
        })
        .join("") +
      (CATALOG.reports || [])
        .map((rep) => {
          const cnt = all.filter((d) => d.scopeKey === rep.id).length;
          return (
            '<option value="' +
            escHtml(rep.id) +
            '"' +
            (state.diagramScope === rep.id ? " selected" : "") +
            ">深度研究报告 (" +
            cnt +
            ")</option>"
          );
        })
        .join("") +
      "</select>" +
      '<input type="search" class="search-input-sm" id="diag-search-input" placeholder="检索框架、IT/OT、SCUC、LMP、CfD..." value="' +
      escHtml(state.diagramQuery) +
      '" /></div></div>' +
      (filtered.length
        ? '<div class="atlas-grid">' + cardsHtml + "</div>"
        : '<div class="empty-state">没有符合当前筛选条件的图谱。</div>');

    main.querySelectorAll("[data-diag-cat]").forEach((b) => {
      b.addEventListener("click", () => {
        state.diagramCat = b.getAttribute("data-diag-cat");
        renderDiagramsView();
      });
    });
    document.getElementById("diag-scope-select").addEventListener("change", (ev) => {
      state.diagramScope = ev.target.value;
      renderDiagramsView();
    });
    const dSearch = document.getElementById("diag-search-input");
    dSearch.addEventListener("input", (ev) => {
      state.diagramQuery = ev.target.value;
      const pos = dSearch.selectionStart;
      renderDiagramsView();
      const ref = document.getElementById("diag-search-input");
      if (ref) {
        ref.focus();
        ref.setSelectionRange(pos, pos);
      }
    });
    main.querySelectorAll("[data-open-lightbox]").forEach((el) => {
      el.addEventListener("click", () => openLightbox(el.getAttribute("data-open-lightbox")));
    });
    main.querySelectorAll("[data-open-lesson]").forEach((b) => {
      b.addEventListener("click", () => {
        state.activeLessonId = b.getAttribute("data-open-lesson");
        navigateTo("classroom");
      });
    });
    main.querySelectorAll("[data-open-report]").forEach((b) => {
      b.addEventListener("click", () => {
        state.activeReportId = b.getAttribute("data-open-report");
        state.reportMode = "html";
        navigateTo("reports");
      });
    });
    bindTermChipClicks(main);
  }

  // --------------------------------------------------------------------------
  // VIEW 3C: DEEP RESEARCH REPORT WORKSPACE (#reports — 4 Modes)
  // --------------------------------------------------------------------------

  function renderReportsView() {
    const reports = CATALOG.reports || [];
    const report =
      reports.find((r) => r.id === state.activeReportId) || reports[0] || null;
    const main = document.getElementById("main-view");

    if (!report) {
      main.classList.remove("is-classroom");
      main.innerHTML =
        '<div class="empty-state">暂未检测到深度研究报告，请检查 <code>03_深度研究报告/</code> 目录并重新运行 <code>python3 portal/build_catalog.py</code>。</div>';
      return;
    }

    const mode = state.reportMode || "html";
    main.classList.toggle("is-classroom", mode === "html");

    const headerHtml =
      '<section class="report-header-card">' +
      '<div class="report-header-top">' +
      '<div class="report-header-title-wrap">' +
      '<h1 class="report-header-title">' +
      escHtml(report.title) +
      "</h1>" +
      '<div class="report-header-meta">' +
      '<span class="badge badge-blue">专题深度研究报告</span>' +
      '<span class="badge badge-emerald mono tnum">' +
      escHtml(report.statsLine) +
      "</span>" +
      '<span class="mono">核验基准日：' +
      escHtml(report.benchmarkDate) +
      "</span></div></div>" +
      (report.htmlPath
        ? '<a class="btn btn-sm btn-primary" href="' +
          escHtml(encodeRelPath(report.htmlPath)) +
          '" target="_blank" rel="noopener">新窗独立打开 / 打印 ↗</a>'
        : "") +
      "</div>" +
      '<div class="report-header-controls">' +
      '<div class="report-mode-tabs" role="tablist" aria-label="研报阅读模式">' +
      '<button type="button" class="pill-btn' +
      (mode === "html" ? " is-active" : "") +
      '" data-report-mode="html">出版级交互版 (report.html 嵌入)</button>' +
      '<button type="button" class="pill-btn' +
      (mode === "md" ? " is-active" : "") +
      '" data-report-mode="md">全文大纲阅读 (Markdown + 术语浮窗)</button>' +
      '<button type="button" class="pill-btn' +
      (mode === "notes" ? " is-active" : "") +
      '" data-report-mode="notes">4 份底稿与事实真源 (01–04)</button>' +
      '<button type="button" class="pill-btn' +
      (mode === "gallery" ? " is-active" : "") +
      '" data-report-mode="gallery">研报图谱画廊 (' +
      (report.visuals ? report.visuals.length : 0) +
      ")</button>" +
      "</div>" +
      '<span class="mono" style="font-size:11.5px;color:var(--ink-muted);">60 词条术语百科实时联动 · 100% 离线</span>' +
      "</div></section>";

    let bodyHtml = "";

    if (mode === "html") {
      bodyHtml =
        '<div class="report-frame-wrap">' +
        '<iframe class="classroom-iframe" id="report-iframe" title="' +
        escHtml(report.title) +
        '" src="' +
        escHtml(encodeRelPath(report.htmlPath)) +
        '"></iframe></div>';
    } else if (mode === "md") {
      const rendered = renderMarkdown(report.mdContent || "", report.mdBaseDir || "");
      const tocBtns = rendered.toc
        .filter((h) => h.level <= 3)
        .map(
          (h) =>
            '<button type="button" class="report-md-toc-btn level-' +
            h.level +
            '" data-rep-toc="' +
            escHtml(h.id) +
            '">' +
            escHtml(cleanPlainMath(h.text)) +
            "</button>"
        )
        .join("");

      bodyHtml =
        '<div class="report-md-shell">' +
        '<aside class="report-md-toc" aria-label="研报章节大纲">' +
        '<div class="report-md-toc-title">全文大纲目录</div>' +
        tocBtns +
        "</aside>" +
        '<div class="report-md-panel">' +
        '<article class="md-content" id="report-md-article">' +
        rendered.html +
        "</article></div></div>";
    } else if (mode === "notes") {
      const notes = report.notes || [];
      const activeIdx = Math.min(Math.max(0, state.activeReportNoteIdx || 0), Math.max(0, notes.length - 1));
      const activeNote = notes[activeIdx] || null;
      const noteBodyMd = activeNote
        ? String(activeNote.content || "").replace(/^\s*#\s+[^\n]+\n+/, "")
        : "";
      const renderedNote = activeNote
        ? renderMarkdown(noteBodyMd, activeNote.baseDir || "")
        : { html: "", toc: [] };

      bodyHtml =
        '<div class="report-notes-layout">' +
        '<div class="report-notes-nav" role="tablist" aria-label="研究底稿与事实真源">' +
        notes
          .map((nt, idx) => {
            const isAct = idx === activeIdx;
            return (
              '<button type="button" class="report-note-card' +
              (isAct ? " is-active" : "") +
              '" data-report-note-idx="' +
              idx +
              '">' +
              '<div class="report-note-head">' +
              '<span class="badge ' +
              escHtml(nt.badgeClass || "badge-slate") +
              '">' +
              escHtml(nt.trackCode) +
              "</span>" +
              '<span class="report-note-meta tnum">' +
              nt.linkCount +
              " 引用</span></div>" +
              '<div class="report-note-title">' +
              escHtml(nt.shortTitle) +
              "</div>" +
              '<div class="report-note-desc">' +
              escHtml(nt.summary) +
              "</div>" +
              '<div class="report-note-meta">' +
              escHtml(nt.fileName) +
              " · " +
              escHtml(nt.sizeText) +
              "</div></button>"
            );
          })
          .join("") +
        "</div>" +
        (activeNote
          ? '<div class="report-md-panel">' +
            '<div class="report-note-reader-head">' +
            "<div>" +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
            '<span class="badge ' +
            escHtml(activeNote.badgeClass || "badge-slate") +
            '">' +
            escHtml(activeNote.badge) +
            "</span>" +
            '<span class="badge badge-slate mono">' +
            escHtml(activeNote.fileName) +
            "</span>" +
            '<span class="badge badge-slate mono tnum">' +
            activeNote.wordCount.toLocaleString() +
            " 字 · " +
            activeNote.linkCount +
            " 条链接</span></div>" +
            '<h2 style="margin:0;font-size:17px;font-weight:700;color:var(--ink-primary);">' +
            escHtml(activeNote.title) +
            "</h2></div>" +
            '<a class="btn btn-xs btn-secondary" href="' +
            escHtml(encodeRelPath(activeNote.relPath)) +
            '" target="_blank" rel="noopener">新窗口打开原稿 ↗</a>' +
            "</div>" +
            '<article class="md-content" id="report-note-article">' +
            renderedNote.html +
            "</article></div>"
          : '<div class="empty-state">暂无底稿文件</div>') +
        "</div>";
    } else if (mode === "gallery") {
      const reportDiags = (CATALOG.diagrams || []).filter((d) => d.reportId === report.id);
      bodyHtml =
        '<div class="atlas-grid">' +
        reportDiags
          .map((d) => {
            const catCls =
              d.categoryKey === "framework"
                ? "badge-blue"
                : d.categoryKey === "architecture"
                ? "badge-indigo"
                : d.categoryKey === "structure"
                ? "badge-emerald"
                : "badge-amber";
            return (
              '<article class="atlas-card">' +
              '<button type="button" class="atlas-thumb-btn" data-open-lightbox="' +
              escHtml(d.id) +
              '" title="点击进入全屏灯箱放大审阅">' +
              '<img class="atlas-thumb-img" src="' +
              escHtml(encodeRelPath(d.relPath)) +
              '" alt="' +
              escHtml(d.title) +
              '" />' +
              '<span class="atlas-thumb-hover">全屏放大 · ' +
              d.width +
              "×" +
              d.height +
              "</span></button>" +
              '<div class="atlas-card-body">' +
              '<div class="atlas-meta-row">' +
              '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
              '<span class="badge ' +
              catCls +
              '">' +
              escHtml(d.category) +
              "</span>" +
              '<span class="badge badge-slate mono tnum">' +
              d.width +
              "×" +
              d.height +
              "</span></div>" +
              '<span class="mono tnum" style="font-size:11.5px;color:var(--ink-muted);">' +
              escHtml(d.sizeText) +
              "</span></div>" +
              '<h3 class="atlas-title">' +
              escHtml(d.title) +
              "</h3>" +
              '<p class="atlas-summary">' +
              escHtml(d.summary) +
              "</p>" +
              '<div class="atlas-terms-row">' +
              renderTermChipsHtml(d.relatedTerms) +
              "</div>" +
              '<div class="atlas-card-foot">' +
              '<span style="font-size:11.5px;color:var(--ink-muted);max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' +
              escHtml(d.source || "") +
              '">' +
              escHtml(d.source || "") +
              "</span>" +
              '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="btn btn-xs btn-primary" data-open-lightbox="' +
              escHtml(d.id) +
              '">灯箱放大</button>' +
              '<a class="btn btn-xs btn-secondary" href="' +
              escHtml(encodeRelPath(d.relPath)) +
              '" target="_blank" rel="noopener">原图 ↗</a>' +
              "</div></div></div></article>"
            );
          })
          .join("") +
        "</div>";
    }

    main.innerHTML = headerHtml + bodyHtml;

    // Mode switch handlers
    main.querySelectorAll("[data-report-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.reportMode = btn.getAttribute("data-report-mode");
        renderReportsView();
      });
    });

    // Note switcher handlers
    main.querySelectorAll("[data-report-note-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeReportNoteIdx = Number(btn.getAttribute("data-report-note-idx"));
        renderReportsView();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // Markdown TOC jump handlers
    main.querySelectorAll("[data-rep-toc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const el = document.getElementById(btn.getAttribute("data-rep-toc"));
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // Gallery / MD Lightbox & Term Chips
    main.querySelectorAll("[data-open-lightbox]").forEach((el) => {
      el.addEventListener("click", () => openLightbox(el.getAttribute("data-open-lightbox")));
    });
    bindTermChipClicks(main);

    // Wire MD & Notes article interactions: copy code, workspace links, image lightbox, glossary
    const mdArticle =
      document.getElementById("report-md-article") ||
      document.getElementById("report-note-article");
    if (mdArticle) {
      mdArticle.querySelectorAll("[data-copy-code]").forEach((btn) => {
        btn.addEventListener("click", () => {
          copyToClipboard(decodeURIComponent(btn.getAttribute("data-copy-code")), "代码已复制");
        });
      });
      mdArticle.querySelectorAll("a[data-md-rel]").forEach((a) => {
        a.addEventListener("click", (ev) => {
          handleWorkspaceRelLink(a.getAttribute("data-md-rel"), ev, false);
        });
      });
      mdArticle.querySelectorAll("img").forEach((img) => {
        const srcAttr = img.getAttribute("src") || "";
        const matchDiag = (CATALOG.diagrams || []).find(
          (d) => encodeRelPath(d.relPath) === srcAttr
        );
        if (matchDiag) {
          img.style.cursor = "zoom-in";
          img.title = "点击全屏灯箱放大审阅";
          img.addEventListener("click", () => openLightbox(matchDiag.id));
        }
      });
      annotateGlossary(mdArticle, {
        maxPerTerm: 1,
        maxTotalPerSection: 36,
        sectionSelector: ".md-content",
      });
    }
  }

  // --------------------------------------------------------------------------
  // VIEW 3: INTERACTIVE CLASSROOM (Embedded Lesson Iframe + Companion Tools)
  // --------------------------------------------------------------------------

  function renderClassroomView() {
    const lesson =
      CATALOG.lessons.find((l) => l.id === state.activeLessonId) || CATALOG.lessons[0];
    const main = document.getElementById("main-view");
    main.classList.add("is-classroom");

    const lessonPills = CATALOG.lessons
      .map((ls) => {
        const active = ls.id === lesson.id;
        return (
          '<button type="button" class="pill-btn' +
          (active ? " is-active" : "") +
          '" data-switch-lesson="' +
          escHtml(ls.id) +
          '">' +
          escHtml(ls.code) +
          (ls.status === "ready" ? "" : "（制作中）") +
          "</button>"
        );
      })
      .join("");

    const isReady = lesson.status === "ready" && lesson.indexPath;

    const frameContent = isReady
      ? '<iframe class="classroom-iframe" id="classroom-iframe" title="' +
        escHtml(lesson.fullHtmlTitle) +
        '" src="' +
        escHtml(encodeRelPath(lesson.indexPath)) +
        '"></iframe>'
      : '<div class="classroom-placeholder"><div class="classroom-placeholder-card">' +
        '<span class="badge badge-amber" style="margin-bottom:10px;">' +
        escHtml(lesson.statusLabel) +
        "</span>" +
        '<h2 style="margin:0 0 8px;font-size:19px;">' +
        escHtml(lesson.code) +
        "：" +
        escHtml(lesson.title) +
        "</h2>" +
        '<p style="margin:0 0 16px;font-size:13.5px;color:var(--ink-secondary);line-height:1.65;">' +
        escHtml(lesson.subtitle) +
        "</p>" +
        '<div style="padding:12px 14px;background:#FFF;border:1px solid var(--border);border-radius:8px;margin-bottom:16px;font-size:13px;color:var(--ink-secondary);">' +
        '当课程 HTML 生成至 <code class="mono">02_课程学习/</code> 后，只需执行 <code class="mono">python3 portal/build_catalog.py</code>，本互动课堂将自动激活全功能内嵌视图与配套 Python 实验脚本。' +
        "</div>" +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-primary" data-switch-lesson="lesson-01">切换到第 01 课互动课堂</button>' +
        '<button type="button" class="btn btn-secondary" data-nav="lab">先修：3 节点 DC-OPF 仿真</button>' +
        '<button type="button" class="btn btn-secondary" data-open-policy-tag="1217">研读 1217 号现货规则</button>' +
        "</div></div></div>";

    main.innerHTML =
      '<div class="classroom-toolbar">' +
      '<div class="classroom-toolbar-left">' +
      '<div class="pill-group">' +
      lessonPills +
      "</div>" +
      '<span style="font-size:13px;font-weight:600;color:var(--ink-primary);">' +
      escHtml(lesson.title) +
      "</span>" +
      '<span class="badge ' +
      (isReady ? "badge-emerald" : "badge-amber") +
      '">' +
      escHtml(lesson.statusLabel) +
      "</span></div>" +
      '<div class="classroom-toolbar-right">' +
      (lesson.notesContent
        ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-cls-notes">配套讲义 (MD)</button>'
        : "") +
      (lesson.briefContent
        ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-cls-brief">一手调研底稿</button>'
        : "") +
      (lesson.visuals && lesson.visuals.length
        ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-cls-gallery">课程图谱画廊 (' +
          lesson.visuals.length +
          ")</button>"
        : "") +
      (isReady
        ? '<a class="btn btn-sm btn-primary" href="' +
          escHtml(encodeRelPath(lesson.indexPath)) +
          '" target="_blank" rel="noopener">新标签页独立打开 ↗</a>'
        : "") +
      "</div></div>" +
      '<div class="classroom-frame-wrap">' +
      frameContent +
      "</div>";

    // Wire classroom toolbar actions
    main.querySelectorAll("[data-switch-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeLessonId = btn.getAttribute("data-switch-lesson");
        renderClassroomView();
      });
    });
    main.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.getAttribute("data-nav")));
    });
    main.querySelectorAll("[data-open-policy-tag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = CATALOG.policies.find((x) => x.codeTag === btn.getAttribute("data-open-policy-tag"));
        if (p) openPolicyReader(p.id);
      });
    });

    const notesBtn = document.getElementById("btn-cls-notes");
    if (notesBtn) notesBtn.addEventListener("click", () => openLessonDoc(lesson.id, "notes"));
    const briefBtn = document.getElementById("btn-cls-brief");
    if (briefBtn) briefBtn.addEventListener("click", () => openLessonDoc(lesson.id, "brief"));
    const galBtn = document.getElementById("btn-cls-gallery");
    if (galBtn) galBtn.addEventListener("click", () => openGalleryModal(lesson.id));
  }

  // --------------------------------------------------------------------------
  // VIEW 4: POLICY & REGULATION CENTER (14 Official .gov.cn Docs)
  // --------------------------------------------------------------------------

  function renderPoliciesView() {
    const main = document.getElementById("main-view");
    main.classList.remove("is-classroom");

    const q = state.policyQuery.trim().toLowerCase();
    const filtered = CATALOG.policies.filter((p) => {
      if (state.policyTab !== "all" && p.categoryKey !== state.policyTab) return false;
      if (state.policyFormat !== "all" && p.format !== state.policyFormat) return false;
      if (state.policyStage !== "all" && !p.stages.includes(state.policyStage)) return false;
      if (q) {
        const hay = (
          p.docNumber +
          " " +
          p.title +
          " " +
          p.issuer +
          " " +
          p.summary +
          " " +
          p.year +
          " " +
          (p.content || "")
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const rowsHtml = filtered
      .map((p) => {
        const isPdf = p.format === "pdf";
        const scaleLabel = isPdf
          ? "PDF · " + (p.pages || "—") + " 页 · " + p.sizeText
          : "原文 MD · " + (p.wordCount ? p.wordCount.toLocaleString() + " 字" : p.sizeText);
        return (
          '<tr data-open-policy="' +
          escHtml(p.id) +
          '">' +
          '<td style="width:170px;">' +
          '<div class="mono" style="font-size:12px;font-weight:700;color:var(--navy-deep);">' +
          escHtml(p.docNumber) +
          "</div>" +
          '<div style="margin-top:4px;display:flex;gap:5px;flex-wrap:wrap;">' +
          '<span class="badge ' +
          (p.categoryKey === "national" ? "badge-blue" : "badge-indigo") +
          '" style="font-size:10.5px;">' +
          escHtml(p.category === "国家顶层规则" ? "国家顶层" : "省级/区域") +
          "</span>" +
          '<span class="badge badge-slate mono tnum" style="font-size:10.5px;">' +
          escHtml(String(p.year)) +
          "</span></div></td>" +
          "<td>" +
          '<div class="doc-title-cell">' +
          escHtml(p.title) +
          "</div>" +
          '<div class="doc-summary-cell">' +
          escHtml(p.summary) +
          "</div></td>" +
          '<td style="width:150px;color:var(--ink-secondary);font-size:12.5px;">' +
          escHtml(p.issuer) +
          "</td>" +
          '<td style="width:158px;">' +
          '<span class="badge ' +
          (isPdf ? "badge-emerald" : "badge-blue") +
          ' mono tnum">' +
          escHtml(scaleLabel) +
          "</span></td>" +
          '<td style="width:118px;"><div class="stage-tags">' +
          p.stages
            .map((s) => '<span class="stage-tag">' + escHtml(STAGE_LABEL_MAP[s] || s) + "</span>")
            .join("") +
          "</div></td>" +
          '<td style="width:108px;text-align:right;">' +
          '<button type="button" class="btn btn-xs ' +
          (isPdf ? "btn-secondary" : "btn-primary") +
          '" data-open-policy-btn="' +
          escHtml(p.id) +
          '">' +
          (isPdf ? "预览 PDF" : "在线精读") +
          "</button></td></tr>"
        );
      })
      .join("");

    const s = CATALOG.stats;
    main.innerHTML =
      '<div class="view-header">' +
      "<div>" +
      '<h1 class="view-title">政策文件中心</h1>' +
      '<p class="view-subtitle tnum">全部采集自国家发改委与国家能源局派出机构（.gov.cn），共 ' +
      s.policyTotal +
      " 份一手文件（" +
      s.policyPdfCount +
      " 份原版 PDF 计 " +
      s.policyPdfPages.toLocaleString() +
      " 页 + " +
      s.policyMdCount +
      " 份官网逐字全文 MD）</p></div></div>" +
      '<div class="filter-toolbar">' +
      '<div class="filter-left">' +
      '<div class="pill-group">' +
      '<button type="button" class="pill-btn' +
      (state.policyTab === "all" ? " is-active" : "") +
      '" data-pol-tab="all">全部 (' +
      s.policyTotal +
      ")</button>" +
      '<button type="button" class="pill-btn' +
      (state.policyTab === "national" ? " is-active" : "") +
      '" data-pol-tab="national">国家顶层规则 (' +
      s.policyNationalCount +
      ")</button>" +
      '<button type="button" class="pill-btn' +
      (state.policyTab === "provincial" ? " is-active" : "") +
      '" data-pol-tab="provincial">典型省份细则 (' +
      s.policyProvincialCount +
      ")</button></div>" +
      '<div class="pill-group">' +
      '<button type="button" class="pill-btn' +
      (state.policyFormat === "all" ? " is-active" : "") +
      '" data-pol-fmt="all">全部格式</button>' +
      '<button type="button" class="pill-btn' +
      (state.policyFormat === "pdf" ? " is-active" : "") +
      '" data-pol-fmt="pdf">PDF 原件 (' +
      s.policyPdfCount +
      ")</button>" +
      '<button type="button" class="pill-btn' +
      (state.policyFormat === "md" ? " is-active" : "") +
      '" data-pol-fmt="md">官网全文 MD (' +
      s.policyMdCount +
      ")</button></div></div>" +
      '<div class="filter-right">' +
      '<select class="select-sm" id="pol-stage-select" aria-label="按适用阶段筛选">' +
      '<option value="all"' + (state.policyStage === "all" ? " selected" : "") + ">全部适用阶段</option>" +
      '<option value="stage1"' + (state.policyStage === "stage1" ? " selected" : "") + ">Stage 1 · 底层直觉</option>" +
      '<option value="stage2"' + (state.policyStage === "stage2" ? " selected" : "") + ">Stage 2 · 出清机理</option>" +
      '<option value="stage3"' + (state.policyStage === "stage3" ? " selected" : "") + ">Stage 3 · 新能源入市</option>" +
      '<option value="stage4"' + (state.policyStage === "stage4" ? " selected" : "") + ">Stage 4 · 信息化系统</option>" +
      '<option value="stage5"' + (state.policyStage === "stage5" ? " selected" : "") + ">Stage 5 · AI 与趋势</option>" +
      "</select>" +
      '<input type="search" class="search-input-sm" id="pol-search-input" placeholder="搜索文号、关键词或正文..." value="' +
      escHtml(state.policyQuery) +
      '" /></div></div>' +
      '<div class="data-table-wrap">' +
      (filtered.length
        ? '<table class="data-table"><thead><tr>' +
          "<th>文号与年份</th><th>政策文件全称与核心看点</th><th>发文机关</th><th>格式与规模</th><th>适用阶段</th><th style='text-align:right'>操作</th>" +
          "</tr></thead><tbody>" +
          rowsHtml +
          "</tbody></table>"
        : '<div class="empty-state">没有符合当前筛选条件的政策文件。</div>') +
      "</div>";

    main.querySelectorAll("[data-pol-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        state.policyTab = b.getAttribute("data-pol-tab");
        renderPoliciesView();
      });
    });
    main.querySelectorAll("[data-pol-fmt]").forEach((b) => {
      b.addEventListener("click", () => {
        state.policyFormat = b.getAttribute("data-pol-fmt");
        renderPoliciesView();
      });
    });
    document.getElementById("pol-stage-select").addEventListener("change", (ev) => {
      state.policyStage = ev.target.value;
      renderPoliciesView();
    });
    const searchEl = document.getElementById("pol-search-input");
    searchEl.addEventListener("input", (ev) => {
      state.policyQuery = ev.target.value;
      const pos = searchEl.selectionStart;
      renderPoliciesView();
      const refreshed = document.getElementById("pol-search-input");
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(pos, pos);
      }
    });

    main.querySelectorAll("tr[data-open-policy]").forEach((tr) => {
      tr.addEventListener("click", () => openPolicyReader(tr.getAttribute("data-open-policy")));
    });
    main.querySelectorAll("[data-open-policy-btn]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openPolicyReader(btn.getAttribute("data-open-policy-btn"));
      });
    });
  }

  // --------------------------------------------------------------------------
  // VIEW 5: LITERATURE & TEXTBOOK REPOSITORY
  // --------------------------------------------------------------------------

  function renderLiteratureView() {
    const main = document.getElementById("main-view");
    main.classList.remove("is-classroom");
    const s = CATALOG.stats;

    let bodyHtml = "";

    if (state.litSubTab === "list") {
      const q = state.litQuery.trim().toLowerCase();
      const filtered = CATALOG.literature.filter((l) => {
        if (state.litGroup !== "all" && l.groupKey !== state.litGroup) return false;
        if (state.litStage !== "all" && !l.stages.includes(state.litStage)) return false;
        if (q) {
          const hay = (l.title + " " + l.fileName + " " + l.organization + " " + l.summary).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      bodyHtml =
        '<div class="filter-toolbar">' +
        '<div class="filter-left"><div class="pill-group">' +
        '<button type="button" class="pill-btn' + (state.litGroup === "all" ? " is-active" : "") + '" data-lit-grp="all">全部 (' + s.literatureTotal + ")</button>" +
        '<button type="button" class="pill-btn' + (state.litGroup === "pjm" ? " is-active" : "") + '" data-lit-grp="pjm">PJM 手册与 LMP (3)</button>' +
        '<button type="button" class="pill-btn' + (state.litGroup === "iea" ? " is-active" : "") + '" data-lit-grp="iea">IEA 专题报告 (4)</button>' +
        '<button type="button" class="pill-btn' + (state.litGroup === "guide" ? " is-active" : "") + '" data-lit-grp="guide">教材与工具指南 (3)</button>' +
        "</div></div>" +
        '<div class="filter-right">' +
        '<select class="select-sm" id="lit-stage-select">' +
        '<option value="all"' + (state.litStage === "all" ? " selected" : "") + ">全部适用阶段</option>" +
        '<option value="stage1"' + (state.litStage === "stage1" ? " selected" : "") + ">Stage 1</option>" +
        '<option value="stage2"' + (state.litStage === "stage2" ? " selected" : "") + ">Stage 2</option>" +
        '<option value="stage3"' + (state.litStage === "stage3" ? " selected" : "") + ">Stage 3</option>" +
        '<option value="stage4"' + (state.litStage === "stage4" ? " selected" : "") + ">Stage 4</option>" +
        '<option value="stage5"' + (state.litStage === "stage5" ? " selected" : "") + ">Stage 5</option>" +
        "</select>" +
        '<input type="search" class="search-input-sm" id="lit-search-input" placeholder="检索 PJM / IEA / PyPSA / 数据源..." value="' +
        escHtml(state.litQuery) +
        '" /></div></div>' +
        (filtered.length
          ? '<div class="lit-grid">' +
            filtered
              .map((l) => {
                const isPdf = l.format === "pdf";
                return (
                  '<article class="lit-card">' +
                  "<div>" +
                  '<div class="lit-card-top">' +
                  '<span class="badge ' +
                  (l.groupKey === "pjm"
                    ? "badge-blue"
                    : l.groupKey === "iea"
                    ? "badge-emerald"
                    : "badge-indigo") +
                  '">' +
                  escHtml(l.organization) +
                  " · " +
                  escHtml(l.category) +
                  "</span>" +
                  '<span class="badge badge-slate mono tnum">' +
                  escHtml(isPdf ? "PDF · " + (l.pages || "—") + " 页 · " + l.sizeText : "MD 指南 · " + l.sizeText) +
                  "</span></div>" +
                  '<h3 class="lit-card-title">' +
                  escHtml(l.title) +
                  "</h3>" +
                  '<div class="lit-card-sub">' +
                  escHtml(l.fileName) +
                  (l.publishDate ? " · " + escHtml(l.publishDate) : "") +
                  "</div>" +
                  '<p class="lit-card-desc">' +
                  escHtml(l.summary) +
                  "</p></div>" +
                  '<div class="lit-card-foot">' +
                  '<div class="stage-tags">' +
                  l.stages
                    .map((st) => '<span class="stage-tag">' + escHtml(STAGE_LABEL_MAP[st] || st) + "</span>")
                    .join("") +
                  "</div>" +
                  '<div style="display:flex;gap:7px;">' +
                  '<button type="button" class="btn btn-xs ' +
                  (isPdf ? "btn-secondary" : "btn-primary") +
                  '" data-open-lit="' +
                  escHtml(l.id) +
                  '">' +
                  (isPdf ? "内嵌预览 PDF" : "在线精读指南") +
                  "</button>" +
                  (isPdf
                    ? '<a class="btn btn-xs btn-ghost" href="' +
                      escHtml(encodeRelPath(l.relPath)) +
                      '" target="_blank" rel="noopener">新窗打开 ↗</a>'
                    : "") +
                  "</div></div></article>"
                );
              })
              .join("") +
            "</div>"
          : '<div class="empty-state">没有匹配的文献或指南资料。</div>');
    } else {
      // Textbook Chapter-to-Stage Mapping Matrix
      bodyHtml =
        '<div class="panel">' +
        '<div class="panel-head"><h3 class="panel-title">Kirschen & Strbac《电力市场经济学（原书第 2 版）》逐章 × 五阶段对照表</h3>' +
        '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-full-textbook-guide">阅读完整教材导读 MD</button></div>' +
        '<div class="data-table-wrap" style="border:none;border-radius:0;">' +
        '<table class="data-table"><thead><tr>' +
        "<th style='width:84px;'>章节</th><th>英文原章名与核心小节</th><th style='width:140px;'>对应学习阶段</th><th>工程背景阅读策略</th><th style='width:220px;'>配套本地免费 PDF</th>" +
        "</tr></thead><tbody>" +
        CATALOG.textbookMap
          .map((row) => {
            const pdfBtns = row.linkedPdfs
              .map((lp) => {
                const match = CATALOG.literature.find((x) => x.fileName === lp.fileName);
                return match
                  ? '<button type="button" class="resource-chip" style="margin:2px 0;" data-open-lit="' +
                      escHtml(match.id) +
                      '">' +
                      escHtml(lp.label) +
                      "</button>"
                  : '<span class="stage-tag">' + escHtml(lp.label) + "</span>";
              })
              .join(" ");
            return (
              "<tr>" +
              '<td class="mono" style="font-weight:700;color:var(--accent);">' +
              escHtml(row.chapter) +
              "</td>" +
              '<td style="font-weight:500;">' +
              escHtml(row.topic) +
              "</td>" +
              '<td><span class="badge badge-blue">' +
              escHtml(row.stageLabel) +
              "</span></td>" +
              '<td style="color:var(--ink-secondary);font-size:12.5px;">' +
              escHtml(row.strategy) +
              "</td>" +
              "<td>" +
              pdfBtns +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div></div>";
    }

    main.innerHTML =
      '<div class="view-header">' +
      "<div>" +
      '<h1 class="view-title">文献资料库</h1>' +
      '<p class="view-subtitle tnum">7 份经完整性校验的 PJM / IEA 官方开放原版 PDF（合计 ' +
      s.literaturePdfPages +
      " 页）+ 3 份深度教材/数据源/开源仿真导读指南</p></div>" +
      '<div class="pill-group">' +
      '<button type="button" class="pill-btn' + (state.litSubTab === "list" ? " is-active" : "") + '" data-lit-sub="list">文献与指南列表 (' + s.literatureTotal + ")</button>" +
      '<button type="button" class="pill-btn' + (state.litSubTab === "matrix" ? " is-active" : "") + '" data-lit-sub="matrix">教材章节 × 阶段对照矩阵 (Ch.1–8)</button>' +
      "</div></div>" +
      bodyHtml;

    main.querySelectorAll("[data-lit-sub]").forEach((b) => {
      b.addEventListener("click", () => {
        state.litSubTab = b.getAttribute("data-lit-sub");
        renderLiteratureView();
      });
    });
    main.querySelectorAll("[data-lit-grp]").forEach((b) => {
      b.addEventListener("click", () => {
        state.litGroup = b.getAttribute("data-lit-grp");
        renderLiteratureView();
      });
    });
    const stSel = document.getElementById("lit-stage-select");
    if (stSel) {
      stSel.addEventListener("change", (ev) => {
        state.litStage = ev.target.value;
        renderLiteratureView();
      });
    }
    const litSearch = document.getElementById("lit-search-input");
    if (litSearch) {
      litSearch.addEventListener("input", (ev) => {
        state.litQuery = ev.target.value;
        const pos = litSearch.selectionStart;
        renderLiteratureView();
        const ref = document.getElementById("lit-search-input");
        if (ref) {
          ref.focus();
          ref.setSelectionRange(pos, pos);
        }
      });
    }
    main.querySelectorAll("[data-open-lit]").forEach((b) => {
      b.addEventListener("click", () => openLiteratureReader(b.getAttribute("data-open-lit")));
    });
    const fullGuideBtn = document.getElementById("btn-open-full-textbook-guide");
    if (fullGuideBtn) {
      fullGuideBtn.addEventListener("click", () => {
        const g = CATALOG.literature.find((x) => x.fileName === "经典教材导读与学习对照.md");
        if (g) openLiteratureReader(g.id);
      });
    }
  }

  // --------------------------------------------------------------------------
  // VIEW 6: SIMULATION LAB WORKBENCH
  // --------------------------------------------------------------------------

  function renderLabView() {
    const main = document.getElementById("main-view");
    main.classList.remove("is-classroom");

    const activeScript =
      CATALOG.scripts.find((s) => s.id === state.activeScriptId) || CATALOG.scripts[0];

    // Collect interactive browser simulators from ready lessons
    const simCards = [];
    for (const ls of CATALOG.lessons) {
      if (ls.status === "ready" && ls.simulators && ls.simulators.length) {
        for (const sim of ls.simulators) {
          simCards.push({ lesson: ls, sim });
        }
      }
    }
    const visibleSimCards =
      state.labSimFilter === "all"
        ? simCards
        : simCards.filter((x) => x.lesson.id === state.labSimFilter);

    const codeLinesHtml = activeScript
      ? activeScript.code
          .split("\n")
          .map(
            (ln, idx) =>
              '<tr><td class="code-ln">' +
              (idx + 1) +
              '</td><td class="code-src">' +
              highlightPythonLine(ln) +
              "</td></tr>"
          )
          .join("")
      : "";

    main.innerHTML =
      '<div class="view-header">' +
      "<div>" +
      '<h1 class="view-title">仿真实验台</h1>' +
      '<p class="view-subtitle tnum">集成全部 ' +
      CATALOG.scripts.length +
      " 份零外部依赖 Python 仿真源码（" +
      CATALOG.scripts.reduce((acc, s) => acc + s.lines, 0).toLocaleString() +
      " 行）与 " +
      simCards.length +
      " 个浏览器交互实验室，支持一键复制运行</p></div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" class="btn btn-sm btn-secondary" id="btn-lab-toolbox">开源仿真工具箱配置</button>' +
      '<button type="button" class="btn btn-sm btn-secondary" id="btn-lab-datasources">公开高频数据源导航</button>' +
      "</div></div>" +
      // Python Scripts Workbench FIRST (All 5 scripts immediately visible above fold!)
      '<section class="lab-workbench-grid" style="margin-bottom:24px;">' +
      '<div class="script-list">' +
      '<div style="font-size:12px;font-weight:700;color:var(--ink-muted);text-transform:uppercase;letter-spacing:0.05em;padding:2px 4px;">工作区 Python 仿真脚本 (' +
      CATALOG.scripts.length +
      ")</div>" +
      CATALOG.scripts
        .map((sc) => {
          const isAct = activeScript && sc.id === activeScript.id;
          return (
            '<button type="button" class="script-item-btn' +
            (isAct ? " is-active" : "") +
            '" data-select-script="' +
            escHtml(sc.id) +
            '">' +
            '<div class="mono" style="font-size:12.5px;font-weight:700;color:var(--ink-primary);word-break:break-all;">' +
            escHtml(sc.fileName) +
            "</div>" +
            '<div style="margin-top:4px;font-size:12px;color:var(--ink-secondary);">' +
            escHtml(sc.title) +
            "</div>" +
            '<div style="margin-top:7px;display:flex;gap:5px;flex-wrap:wrap;">' +
            '<span class="badge badge-emerald tnum">' +
            sc.lines +
            " 行</span>" +
            '<span class="badge badge-slate mono">' +
            escHtml(STAGE_LABEL_MAP[sc.stage] || sc.stage) +
            "</span></div></button>"
          );
        })
        .join("") +
      "</div>" +
      (activeScript
        ? '<div class="panel"><div class="panel-body">' +
          '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">' +
          "<div>" +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
          activeScript.tags.map((t) => '<span class="badge badge-blue">' + escHtml(t) + "</span>").join("") +
          "</div>" +
          '<h3 style="margin:0;font-size:17px;font-weight:700;">' +
          escHtml(activeScript.title) +
          "</h3>" +
          '<div class="mono" style="margin-top:4px;font-size:12px;color:var(--ink-muted);">' +
          escHtml(activeScript.relPath) +
          " · " +
          activeScript.lines +
          " 行 · " +
          escHtml(activeScript.sizeText) +
          "</div></div>" +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-copy-script-code">复制全部代码</button>' +
          "</div></div>" +
          '<div class="cmd-bar">' +
          "<span>$ " +
          escHtml(activeScript.runCmd) +
          "</span>" +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-copy-run-cmd">复制命令</button>' +
          "</div>" +
          '<div class="benchmark-grid">' +
          activeScript.benchmarks
            .map(
              (b) =>
                '<div class="benchmark-card"><div class="benchmark-case">' +
                escHtml(b.case) +
                '</div><div class="benchmark-res">' +
                escHtml(b.result) +
                "</div></div>"
            )
            .join("") +
          "</div>" +
          '<div class="code-viewer-box">' +
          '<div class="code-viewer-head"><span>' +
          escHtml(activeScript.fileName) +
          '</span><span>Python 3 · UTF-8 · ' +
          activeScript.lines +
          " lines</span></div>" +
          '<div class="code-scroll"><table class="code-table"><tbody>' +
          codeLinesHtml +
          "</tbody></table></div></div>" +
          "</div></div>"
        : '<div class="panel"><div class="empty-state">未扫描到 Python 脚本。</div></div>') +
      "</section>" +
      // Interactive Browser Simulators Quick Launch (Filterable by Lesson)
      "<section>" +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
      '<h2 style="margin:0;font-size:15.5px;font-weight:700;">浏览器内置交互实验室（共 ' +
      simCards.length +
      " 个，即点即用）</h2>" +
      '<div class="pill-group">' +
      '<button type="button" class="pill-btn' +
      (state.labSimFilter === "all" ? " is-active" : "") +
      '" data-lab-sim-filter="all">全部 (' +
      simCards.length +
      ")</button>" +
      CATALOG.lessons
        .filter((l) => l.simulators && l.simulators.length)
        .map(
          (l) =>
            '<button type="button" class="pill-btn' +
            (state.labSimFilter === l.id ? " is-active" : "") +
            '" data-lab-sim-filter="' +
            escHtml(l.id) +
            '">' +
            escHtml(l.code) +
            " (" +
            l.simulators.length +
            ")</button>"
        )
        .join("") +
      "</div></div>" +
      '<div class="sim-cards-grid">' +
      visibleSimCards
        .map(
          ({ lesson, sim }) =>
            '<article class="sim-launch-card">' +
            "<div>" +
            '<span class="badge badge-blue mono">' +
            escHtml(lesson.code) +
            " · 交互实验</span>" +
            '<h3 class="sim-launch-title">' +
            escHtml(sim.name) +
            "</h3>" +
            '<p class="sim-launch-desc">' +
            escHtml(sim.desc) +
            "</p></div>" +
            '<div><button type="button" class="btn btn-sm btn-secondary" data-launch-sim="' +
            escHtml(lesson.id) +
            '">在互动课堂中启动 →</button></div></article>'
        )
        .join("") +
      "</div></section>";

    main.querySelectorAll("[data-lab-sim-filter]").forEach((b) => {
      b.addEventListener("click", () => {
        state.labSimFilter = b.getAttribute("data-lab-sim-filter");
        renderLabView();
      });
    });

    main.querySelectorAll("[data-launch-sim]").forEach((b) => {
      b.addEventListener("click", () => {
        state.activeLessonId = b.getAttribute("data-launch-sim");
        navigateTo("classroom");
      });
    });
    main.querySelectorAll("[data-select-script]").forEach((b) => {
      b.addEventListener("click", () => {
        state.activeScriptId = b.getAttribute("data-select-script");
        renderLabView();
      });
    });

    const copyCodeBtn = document.getElementById("btn-copy-script-code");
    if (copyCodeBtn && activeScript) {
      copyCodeBtn.addEventListener("click", () =>
        copyToClipboard(activeScript.code, "已复制 " + activeScript.fileName + " 完整源码")
      );
    }
    const copyCmdBtn = document.getElementById("btn-copy-run-cmd");
    if (copyCmdBtn && activeScript) {
      copyCmdBtn.addEventListener("click", () =>
        copyToClipboard(activeScript.runCmd, "已复制终端运行命令")
      );
    }

    document.getElementById("btn-lab-toolbox").addEventListener("click", () => {
      const g = CATALOG.literature.find((x) => x.fileName === "开源仿真工具箱与环境配置.md");
      if (g) openLiteratureReader(g.id);
    });
    document.getElementById("btn-lab-datasources").addEventListener("click", () => {
      const g = CATALOG.literature.find((x) => x.fileName === "公开数据源与交易中心披露导航.md");
      if (g) openLiteratureReader(g.id);
    });
  }

  // --------------------------------------------------------------------------
  // Router & Shell Sync
  // --------------------------------------------------------------------------

  function updateSidebarCounts() {
    const s = CATALOG.stats;
    document.getElementById("nav-count-curriculum").textContent = s.stageCount + " 阶段";
    document.getElementById("nav-count-classroom").textContent =
      s.lessonReadyCount + "/" + s.lessonTotal;
    const repEl = document.getElementById("nav-count-reports");
    if (repEl) repEl.textContent = String(s.reportTotal || 0);
    const diagEl = document.getElementById("nav-count-diagrams");
    if (diagEl) diagEl.textContent = String(s.diagramTotal || 0);
    document.getElementById("nav-count-policies").textContent = String(s.policyTotal);
    document.getElementById("nav-count-literature").textContent = String(s.literatureTotal);
    document.getElementById("nav-count-lab").textContent = String(s.scriptCount);
    const glCount = document.getElementById("topbar-glossary-count");
    const glTotal = getGlossaryCount();
    if (glCount && glTotal) {
      glCount.textContent = String(glTotal);
    }
    const glBtn = document.getElementById("btn-open-glossary");
    if (glBtn && glTotal) {
      glBtn.title = "打开 " + glTotal + " 词条电力现货专业术语百科";
    }
  }

  function updateSidebarProgress() {
    const prog = getProgressStats();
    document.getElementById("sidebar-pct").textContent = prog.pct + "%";
    document.getElementById("sidebar-progress-fill").style.width = prog.pct + "%";
    document.getElementById("sidebar-chk-count").textContent = prog.done + " / " + prog.total + " 项";
  }

  function updateHeaderUser() {
    if (!state.session) return;
    const anchor = getRoleAnchor(state.session.role);
    document.getElementById("topbar-role-name").textContent = anchor.roleName;
    document.getElementById("topbar-username").textContent = state.session.account;
    document.getElementById("topbar-avatar").textContent = (
      state.session.account.charAt(0) || "E"
    ).toUpperCase();
    document.querySelectorAll("[data-switch-role]").forEach((opt) => {
      opt.classList.toggle("is-active", opt.getAttribute("data-switch-role") === state.session.role);
    });
  }

  function parseHashRoute() {
    const raw = (window.location.hash || "").replace(/^#/, "").split("?")[0].trim();
    return ROUTE_META[raw] ? raw : "dashboard";
  }

  function navigateTo(route, updateHash = true) {
    const target = ROUTE_META[route] ? route : "dashboard";
    state.route = target;

    if (updateHash && window.location.hash !== "#" + target) {
      window.location.hash = "#" + target;
    }

    // Close mobile sidebar if open
    document.getElementById("app-shell").classList.remove("mobile-nav-open");

    // Highlight active sidebar nav
    document.querySelectorAll("#sidebar-nav .nav-item").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-route") === target);
    });

    // Update breadcrumb
    const meta = ROUTE_META[target];
    document.getElementById("topbar-breadcrumb").innerHTML =
      '<span class="breadcrumb-root">PMS·LAB</span>' +
      '<span class="breadcrumb-sep">/</span>' +
      '<span class="breadcrumb-current">' +
      escHtml(meta.label) +
      "</span>";

    // Render active view
    if (target === "dashboard") renderDashboardView();
    else if (target === "curriculum") renderCurriculumView();
    else if (target === "classroom") renderClassroomView();
    else if (target === "reports") renderReportsView();
    else if (target === "diagrams") renderDiagramsView();
    else if (target === "policies") renderPoliciesView();
    else if (target === "literature") renderLiteratureView();
    else if (target === "lab") renderLabView();

    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function enterApp(session) {
    const cleanSession = Object.assign({}, session, {
      role: normalizeRole(session.role || loadSavedRole()),
    });
    try {
      await ensureCatalogLoaded();
    } catch (_) {
      clearSession();
      enterLogin();
      const errEl = document.getElementById("login-error");
      if (errEl) {
        errEl.textContent =
          state.authMode === "server"
            ? "会话已失效或数据索引加载失败，请重新登录。"
            : "未能加载离线目录索引 portal/data/catalog.js，请先运行 python3 portal/build_catalog.py。";
      }
      return false;
    }

    if (cleanSession.authMode === "offline") {
      saveSession(cleanSession);
    } else {
      state.session = cleanSession;
      try {
        localStorage.removeItem(STORAGE_KEYS.SESSION);
        sessionStorage.removeItem(STORAGE_KEYS.SESSION);
      } catch (_) {}
    }

    document.body.classList.remove("mode-login");
    document.body.classList.add("mode-app");
    updateHeaderUser();
    updateSidebarCounts();
    updateSidebarProgress();
    const dest = state.pendingRoute || parseHashRoute();
    state.pendingRoute = null;
    navigateTo(dest, true);
    return true;
  }

  function updateLoginModeUI() {
    const hintEl = document.getElementById("login-offline-hint");
    if (hintEl) {
      hintEl.hidden = state.authMode !== "offline";
    }
  }

  function renderChangelogList() {
    const listEl = document.getElementById("changelog-list");
    const cntEl = document.getElementById("changelog-count");
    if (!listEl) return;
    listEl.innerHTML =
      '<div class="changelog-timeline">' +
      CHANGELOG_ENTRIES.map(
        (item, idx) =>
          '<article class="changelog-item' +
          (idx === 0 ? " is-latest" : "") +
          '">' +
          '<div class="changelog-item-meta">' +
          '<span class="changelog-ver">' +
          escHtml(item.version) +
          "</span>" +
          '<span class="changelog-date">' +
          escHtml(item.date) +
          "</span>" +
          '<span class="badge ' +
          escHtml(item.badgeClass || "badge-slate") +
          '" style="font-size:10.5px;padding:1px 6px;">' +
          escHtml(item.tag) +
          "</span></div>" +
          '<div class="changelog-item-title">' +
          escHtml(item.title) +
          "</div>" +
          '<p class="changelog-item-desc">' +
          escHtml(item.desc) +
          "</p></article>"
      ).join("") +
      "</div>";
    if (cntEl) cntEl.textContent = "共 " + CHANGELOG_ENTRIES.length + " 条维护记录";
  }

  function positionChangelogPopover() {
    const pop = document.getElementById("version-changelog-popover");
    const btn = document.getElementById("btn-version-changelog");
    const bd = document.getElementById("version-changelog-backdrop");
    if (!pop || pop.hidden) return;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;

    if (vw <= 640) {
      pop.setAttribute("aria-modal", "true");
      if (bd) bd.hidden = false;
      pop.style.left = "";
      pop.style.top = "";
      pop.style.bottom = "";
      return;
    }

    pop.setAttribute("aria-modal", "false");
    if (bd) bd.hidden = true;

    const popRect = pop.getBoundingClientRect();
    const popW = popRect.width || 460;
    const popH = popRect.height || Math.min(560, vh - 48);
    const margin = 16;

    if (btn) {
      const r = btn.getBoundingClientRect();
      let left = r.right + 12;
      if (left + popW > vw - margin) {
        left = Math.max(margin, vw - margin - popW);
      }
      if (left < margin) left = margin;

      let top = r.bottom - popH;
      if (top < margin) top = margin;
      if (top + popH > vh - margin) {
        top = Math.max(margin, vh - margin - popH);
      }
      pop.style.left = Math.round(left) + "px";
      pop.style.top = Math.round(top) + "px";
      pop.style.bottom = "auto";
    } else {
      pop.style.left = margin + "px";
      pop.style.top = Math.max(margin, vh - margin - popH) + "px";
      pop.style.bottom = "auto";
    }
  }

  function openChangelogPopover() {
    const pop = document.getElementById("version-changelog-popover");
    const btn = document.getElementById("btn-version-changelog");
    if (!pop) return;
    renderChangelogList();
    pop.hidden = false;
    if (btn) btn.setAttribute("aria-expanded", "true");
    positionChangelogPopover();
  }

  function closeChangelogPopover() {
    const pop = document.getElementById("version-changelog-popover");
    const btn = document.getElementById("btn-version-changelog");
    const bd = document.getElementById("version-changelog-backdrop");
    if (pop) pop.hidden = true;
    if (bd) bd.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function toggleChangelogPopover() {
    const pop = document.getElementById("version-changelog-popover");
    if (!pop) return;
    if (pop.hidden) openChangelogPopover();
    else closeChangelogPopover();
  }

  function enterLogin() {
    closeReader();
    closeSearchModal();
    closeGalleryModal();
    closeLightbox();
    closeConfirm();
    closeChangelogPopover();
    if (window.PMSGlossaryUI) {
      window.PMSGlossaryUI.closePopover(false);
      window.PMSGlossaryUI.closeDrawer();
    }
    document.getElementById("role-popover").hidden = true;
    document.body.classList.remove("mode-app");
    document.body.classList.add("mode-login");
    updateLoginModeUI();
    const errEl = document.getElementById("login-error");
    if (errEl) errEl.textContent = "";
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // --------------------------------------------------------------------------
  // Login Page Wiring & Initialization
  // --------------------------------------------------------------------------

  function populateLoginStats() {
    if (!CATALOG || !CATALOG.stats) return;
    const s = CATALOG.stats;
    const lessonsEl = document.getElementById("stat-login-lessons");
    const reportsEl = document.getElementById("stat-login-reports");
    const diagramsEl = document.getElementById("stat-login-diagrams");
    const pdfsEl = document.getElementById("stat-login-pdfs");
    if (lessonsEl) lessonsEl.textContent = s.lessonReadyCount + " 门课程";
    if (reportsEl) reportsEl.textContent = (s.reportTotal || 0) + " 篇研报";
    if (diagramsEl) diagramsEl.textContent = s.diagramTotal + " 张图谱";
    if (pdfsEl) pdfsEl.textContent = s.totalPdfCount + " 份 PDF";
  }

  function initEventListeners() {
    // Toggle password visibility
    document.getElementById("btn-toggle-pwd").addEventListener("click", () => {
      const pwd = document.getElementById("login-password");
      pwd.type = pwd.type === "password" ? "text" : "password";
    });

    // Unified Login Form Submit (Server Auth vs Offline Mode)
    document.getElementById("login-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const accEl = document.getElementById("login-account");
      const pwdEl = document.getElementById("login-password");
      const submitBtn = document.getElementById("btn-login-submit");
      const errEl = document.getElementById("login-error");

      const username = accEl.value.trim();
      const password = pwdEl.value;
      const remember = document.getElementById("login-remember").checked;

      if (!username) {
        errEl.textContent = "请输入账号。";
        accEl.focus();
        return;
      }
      if (!password) {
        errEl.textContent = "请输入密码。";
        pwdEl.focus();
        return;
      }

      errEl.textContent = "";
      submitBtn.disabled = true;
      submitBtn.textContent = "登录中...";

      try {
        if (state.authMode === "server") {
          const resp = await fetch("/api/auth/login", {
            method: "POST",
            credentials: "same-origin",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({ username, password, remember }),
          });
          let data = {};
          try {
            data = await resp.json();
          } catch (_) {}

          if (resp.ok && data.authenticated) {
            pwdEl.value = "";
            if (typeof data.loginCount === "number") {
              renderDigitalTubeCounter(data.loginCount);
            }
            const entered = await enterApp({
              account: data.account || username,
              role: loadSavedRole(),
              authMode: "server",
              remember,
              loginAt: new Date().toISOString(),
            });
            if (entered) showToast("欢迎进入 PMS·LAB 研学工作台");
          } else if (resp.status === 401) {
            errEl.textContent = "账号或密码错误，请重新输入。";
            pwdEl.value = "";
            pwdEl.focus();
          } else if (resp.status === 429) {
            errEl.textContent = "登录尝试过于频繁，请稍后再试。";
          } else {
            errEl.textContent = "服务端认证异常，请稍后重试。";
          }
        } else {
          // Offline / static local mode: strict unified demo account check
          if (username !== OFFLINE_DEMO_USER || password !== OFFLINE_DEMO_PASS) {
            errEl.textContent = "账号或密码错误，请检查统一离线凭证。";
            pwdEl.value = "";
            pwdEl.focus();
            return;
          }
          pwdEl.value = "";
          incrementOfflineLoginCount();
          const entered = await enterApp({
            account: username,
            role: loadSavedRole(),
            authMode: "offline",
            remember,
            loginAt: new Date().toISOString(),
          });
          if (entered) showToast("欢迎进入 PMS·LAB 研学工作台");
        }
      } catch (_) {
        errEl.textContent = "无法连接认证服务，请检查网络后重试。";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "登录";
      }
    });

    // Sidebar navigation buttons
    document.querySelectorAll("#sidebar-nav .nav-item").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.getAttribute("data-route")));
    });

    // Sidebar desktop collapse
    document.getElementById("btn-sidebar-collapse").addEventListener("click", () => {
      const shell = document.getElementById("app-shell");
      const collapsed = shell.classList.toggle("sidebar-collapsed");
      try {
        localStorage.setItem(STORAGE_KEYS.SIDEBAR, collapsed ? "1" : "0");
      } catch (_) {}
    });

    // Mobile sidebar drawer toggle
    document.getElementById("btn-mobile-menu").addEventListener("click", () => {
      document.getElementById("app-shell").classList.toggle("mobile-nav-open");
    });
    document.getElementById("sidebar-backdrop").addEventListener("click", () => {
      document.getElementById("app-shell").classList.remove("mobile-nav-open");
    });

    // Role Switcher Dropdown (Post-login perspective switching)
    const roleBtn = document.getElementById("btn-role-switcher");
    const rolePop = document.getElementById("role-popover");
    roleBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const willShow = rolePop.hidden;
      rolePop.hidden = !willShow;
      roleBtn.setAttribute("aria-expanded", String(willShow));
    });
    document.querySelectorAll("[data-switch-role]").forEach((opt) => {
      opt.addEventListener("click", () => {
        if (!state.session) return;
        const newRole = saveRole(opt.getAttribute("data-switch-role"));
        const nextSession = Object.assign({}, state.session, { role: newRole });
        if (nextSession.authMode === "offline") {
          saveSession(nextSession);
        } else {
          state.session = nextSession;
        }
        updateHeaderUser();
        rolePop.hidden = true;
        roleBtn.setAttribute("aria-expanded", "false");
        if (state.route === "dashboard") renderDashboardView();
        showToast("已切换至「" + getRoleAnchor(newRole).roleName + "」研学视角");
      });
    });
    document.addEventListener("click", (ev) => {
      if (!rolePop.hidden && !rolePop.contains(ev.target) && ev.target !== roleBtn) {
        rolePop.hidden = true;
        roleBtn.setAttribute("aria-expanded", "false");
      }
    });

    // Logout (clears server HttpOnly cookie + local session)
    document.getElementById("btn-logout").addEventListener("click", async () => {
      if (state.authMode === "server") {
        try {
          await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin",
          });
        } catch (_) {}
      }
      clearSession();
      const pwdEl = document.getElementById("login-password");
      if (pwdEl) pwdEl.value = "";
      enterLogin();
      if (state.authMode === "server") {
        refreshServerLoginStats();
      } else {
        renderDigitalTubeCounter(getOfflineLoginCount());
      }
      showToast("已安全退出登录");
    });

    // Version Changelog Popover controls
    const verBtn = document.getElementById("btn-version-changelog");
    const verPop = document.getElementById("version-changelog-popover");
    const verClose = document.getElementById("btn-changelog-close");
    const verBd = document.getElementById("version-changelog-backdrop");
    if (verBtn) {
      verBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        toggleChangelogPopover();
      });
    }
    if (verClose) verClose.addEventListener("click", closeChangelogPopover);
    if (verBd) verBd.addEventListener("click", closeChangelogPopover);
    document.addEventListener("click", (ev) => {
      if (
        verPop &&
        !verPop.hidden &&
        !verPop.contains(ev.target) &&
        (!verBtn || !verBtn.contains(ev.target))
      ) {
        closeChangelogPopover();
      }
    });
    window.addEventListener("resize", () => {
      if (verPop && !verPop.hidden) positionChangelogPopover();
    });

    // Global Search Modal & Glossary Drawer
    document.getElementById("btn-open-search").addEventListener("click", openSearchModal);
    const glossaryBtn = document.getElementById("btn-open-glossary");
    if (glossaryBtn) {
      glossaryBtn.addEventListener("click", () => {
        if (window.PMSGlossaryUI && typeof window.PMSGlossaryUI.toggleDrawer === "function") {
          window.PMSGlossaryUI.toggleDrawer();
        }
      });
    }

    // Lightbox controls
    document.getElementById("btn-lightbox-close").addEventListener("click", closeLightbox);
    document.getElementById("btn-lightbox-zoom").addEventListener("click", toggleLightboxZoom);
    document.getElementById("lightbox-img").addEventListener("click", toggleLightboxZoom);
    document.getElementById("btn-lightbox-prev").addEventListener("click", () => stepLightbox(-1));
    document.getElementById("btn-lightbox-next").addEventListener("click", () => stepLightbox(1));
    document.getElementById("btn-lightbox-lesson").addEventListener("click", (ev) => {
      const lid = ev.currentTarget.getAttribute("data-target-lesson");
      const rid = ev.currentTarget.getAttribute("data-target-report");
      if (lid) {
        closeLightbox();
        state.activeLessonId = lid;
        navigateTo("classroom");
      } else if (rid) {
        closeLightbox();
        state.activeReportId = rid;
        state.reportMode = "html";
        navigateTo("reports");
      }
    });
    document.getElementById("lightbox-backdrop").addEventListener("click", (ev) => {
      if (ev.target.id === "lightbox-backdrop") closeLightbox();
    });
    document.getElementById("search-backdrop").addEventListener("click", (ev) => {
      if (ev.target.id === "search-backdrop") closeSearchModal();
    });
    const searchInput = document.getElementById("global-search-input");
    searchInput.addEventListener("input", (ev) => renderSearchModalResults(ev.target.value));
    searchInput.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        moveSearchFocus(1);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        moveSearchFocus(-1);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        executeSearchHit(state.searchResults[state.searchFocusIdx]);
      }
    });

    // Reader Drawer controls
    document.getElementById("btn-reader-close").addEventListener("click", closeReader);
    document.getElementById("reader-backdrop").addEventListener("click", (ev) => {
      if (ev.target.id === "reader-backdrop") closeReader();
    });
    document.getElementById("btn-reader-fullscreen").addEventListener("click", (ev) => {
      const dr = document.getElementById("reader-drawer");
      const full = dr.classList.toggle("is-fullscreen");
      ev.currentTarget.textContent = full ? "还原" : "全屏";
    });

    // Gallery Modal controls
    document.getElementById("btn-gallery-close").addEventListener("click", closeGalleryModal);
    document.getElementById("gallery-backdrop").addEventListener("click", (ev) => {
      if (ev.target.id === "gallery-backdrop") closeGalleryModal();
    });

    // Confirm Modal controls
    document.getElementById("btn-confirm-cancel").addEventListener("click", closeConfirm);
    document.getElementById("confirm-backdrop").addEventListener("click", (ev) => {
      if (ev.target.id === "confirm-backdrop") closeConfirm();
    });
    document.getElementById("btn-confirm-ok").addEventListener("click", () => {
      const cb = state.confirmCallback;
      closeConfirm();
      if (cb) cb();
    });

    // Import progress JSON handler
    document.getElementById("import-progress-file").addEventListener("change", (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          const incoming = parsed.progress && typeof parsed.progress === "object" ? parsed.progress : parsed;
          const validIds = new Set();
          CATALOG.curriculum.stages.forEach((s) => s.items.forEach((it) => validIds.add(it.id)));
          const cleaned = {};
          for (const [k, v] of Object.entries(incoming)) {
            if (validIds.has(k) && v) cleaned[k] = true;
          }
          state.progress = cleaned;
          saveProgress();
          if (state.route === "curriculum") renderCurriculumView();
          else if (state.route === "dashboard") renderDashboardView();
          showToast("已成功导入 " + Object.keys(cleaned).length + " 项学习进度");
        } catch (_) {
          showToast("导入失败：JSON 格式无效");
        }
      };
      reader.readAsText(file);
      ev.target.value = "";
    });

    // Global Keyboard Shortcuts (⌘K / Ctrl+K / / / Escape)
    document.addEventListener("keydown", (ev) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
        if (state.session) {
          ev.preventDefault();
          openSearchModal();
        }
        return;
      }
      if (
        ev.key === "/" &&
        state.session &&
        document.getElementById("search-backdrop").hidden &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
      ) {
        ev.preventDefault();
        openSearchModal();
        return;
      }
      if (ev.key === "Escape") {
        // Yield to Glossary Popover / Glossary Drawer first if open
        if (
          document.querySelector(".pms-glossary-popover.is-open") ||
          document.querySelector(".pms-glossary-drawer.is-open")
        ) {
          return;
        }
        if (!document.getElementById("confirm-backdrop").hidden) closeConfirm();
        else if (verPop && !verPop.hidden) closeChangelogPopover();
        else if (!document.getElementById("search-backdrop").hidden) closeSearchModal();
        else if (!document.getElementById("lightbox-backdrop").hidden) closeLightbox();
        else if (!document.getElementById("gallery-backdrop").hidden) closeGalleryModal();
        else if (!document.getElementById("reader-backdrop").hidden) closeReader();
        else if (!rolePop.hidden) rolePop.hidden = true;
      }
    });

    // Hash change router
    window.addEventListener("hashchange", () => {
      if (!state.session) {
        state.pendingRoute = parseHashRoute();
        return;
      }
      navigateTo(parseHashRoute(), false);
    });
  }

  async function bootstrap() {
    state.progress = loadProgress();
    state.pendingRoute = parseHashRoute();
    renderDigitalTubeCounter(0);
    initEventListeners();

    // Restore sidebar collapsed state
    try {
      if (localStorage.getItem(STORAGE_KEYS.SIDEBAR) === "1") {
        document.getElementById("app-shell").classList.add("sidebar-collapsed");
      }
    } catch (_) {}

    const proto = window.location.protocol;
    if (proto === "http:" || proto === "https:") {
      try {
        const resp = await fetch("/api/auth/session", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (resp.ok) {
          let data = {};
          try {
            data = await resp.json();
          } catch (_) {}
          if (typeof data.loginCount === "number") {
            renderDigitalTubeCounter(data.loginCount);
          } else {
            refreshServerLoginStats();
          }
          if (data && data.authenticated) {
            state.authMode = "server";
            await enterApp({
              account: data.account || "user",
              role: loadSavedRole(),
              authMode: "server",
              remember: true,
              loginAt: new Date().toISOString(),
            });
            return;
          }
          state.authMode = "server";
          clearSession();
          enterLogin();
          return;
        }
        if (resp.status === 401) {
          // Strict server authentication enforced
          let data401 = {};
          try {
            data401 = await resp.json();
          } catch (_) {}
          if (typeof data401.loginCount === "number") {
            renderDigitalTubeCounter(data401.loginCount);
          } else {
            refreshServerLoginStats();
          }
          state.authMode = "server";
          clearSession();
          enterLogin();
          return;
        }
        if (resp.status === 404 || resp.status === 405 || resp.status === 501) {
          // Local static HTTP server (e.g. start_portal.sh) without auth backend
          state.authMode = "offline";
        } else {
          // Upstream 5xx on production gateway: never degrade to client bypass
          state.authMode = "server";
          clearSession();
          enterLogin();
          const errEl = document.getElementById("login-error");
          if (errEl) errEl.textContent = "服务端认证暂不可用，请稍后刷新重试。";
          return;
        }
      } catch (_) {
        // Unreachable auth API under local HTTP -> fallback offline mode
        state.authMode = "offline";
      }
    } else {
      state.authMode = "offline";
    }

    // Offline local mode (file:// or static local HTTP server)
    renderDigitalTubeCounter(getOfflineLoginCount());
    const existing = loadSession();
    if (existing && existing.authMode === "offline" && existing.account === OFFLINE_DEMO_USER) {
      await enterApp(Object.assign({}, existing, { role: loadSavedRole() }));
    } else {
      clearSession();
      enterLogin();
    }
  }

  bootstrap();
})();
