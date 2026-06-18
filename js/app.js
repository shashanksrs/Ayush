/* ============================================================
   Shared app logic: sidebar, search, TOC, Q&A controls,
   "mark as studied" tracker (localStorage), progress bars.
   Works fully offline from file:// — no dependencies.
   ============================================================ */
(function () {
  "use strict";

  // ----- Site map (order = sidebar order). pri: C/H/M/N -----
  var NAV = [
    { group: "Start here", items: [
      { file: "index.html",          title: "Dashboard & study plan", pri: "C" },
      { file: "gap-analysis.html",   title: "Priority & gap analysis", pri: "C" },
      { file: "panel-map.html",      title: "Panel map & round formats", pri: "H" }
    ]},
    { group: "Core modules", items: [
      { file: "mod-math.html",       title: "Math foundations", pri: "C" },
      { file: "mod-numerical.html",  title: "Numerical techniques", pri: "C" },
      { file: "mod-fea-core.html",   title: "Mathematical FEA — core", pri: "C" },
      { file: "mod-fea-advanced.html", title: "Nonlinear & advanced FEA", pri: "C" },
      { file: "mod-geometry.html",   title: "Computational geometry", pri: "C" },
      { file: "mod-meshing.html",    title: "Mesh generation", pri: "H" },
      { file: "mod-modeling.html",   title: "Mathematical modeling", pri: "H" },
      { file: "mod-python.html",     title: "Python for engineering", pri: "C" },
      { file: "mod-cs.html",         title: "Programming & CS basics", pri: "H" },
      { file: "mod-structures.html", title: "Structures track (strength)", pri: "H" },
      { file: "mod-vv.html",         title: "V&V, QA & testing", pri: "M" }
    ]},
    { group: "Module deep dives (full study)", items: [
      { file: "deep-math.html",      title: "DD-01 · Math foundations", pri: "C" },
      { file: "deep-numerical.html", title: "DD-02 · Numerical techniques", pri: "C" },
      { file: "deep-fea-core.html",  title: "DD-03 · FEA core", pri: "C" },
      { file: "deep-fea-advanced.html", title: "DD-04 · Nonlinear & advanced FEA", pri: "C" },
      { file: "deep-geometry.html",  title: "DD-05 · Computational geometry", pri: "C" },
      { file: "deep-python.html",    title: "DD-08 · Python for engineering", pri: "C" },
      { file: "deep-meshing.html",   title: "DD-06 · Mesh generation", pri: "H" },
      { file: "deep-modeling.html",  title: "DD-07 · Mathematical modeling", pri: "H" },
      { file: "deep-cs.html",        title: "DD-09 · Programming & CS basics", pri: "H" },
      { file: "deep-structures.html",title: "DD-10 · Structures track", pri: "H" },
      { file: "deep-vv.html",        title: "DD-11 · V&V, QA & testing", pri: "M" }
    ]},
    { group: "Project deep-dives", items: [
      { file: "proj-splitcase.html", title: "PW1500G split-case FEA", pri: "C" },
      { file: "proj-nds.html",       title: "PW812 NDS limits", pri: "H" },
      { file: "proj-franc3d.html",   title: "GTFA H-flange / FRANC3D", pri: "C" },
      { file: "proj-design.html",    title: "Design role: OTC, TDP, K-flange", pri: "M" },
      { file: "proj-thesis.html",    title: "M.Tech thesis: phase-field", pri: "C" },
      { file: "proj-ml.html",        title: "ML grain-boundary project", pri: "M" }
    ]},
    { group: "Question banks", items: [
      { file: "bank-likely.html",    title: "Top 100 most likely", pri: "C" },
      { file: "bank-technical.html", title: "Top 100 technical", pri: "C" },
      { file: "bank-hardest.html",   title: "Top 50 hardest", pri: "H" },
      { file: "bank-behavioral.html",title: "Behavioral & ownership", pri: "H" }
    ]},
    { group: "Reference", items: [
      { file: "resources.html",      title: "Books, courses & links", pri: "M" }
    ]}
  ];

  var FLAT = [];
  NAV.forEach(function (g) { g.items.forEach(function (it) { FLAT.push(it); }); });

  function currentFile() {
    var p = location.pathname.split("/").pop();
    return p && p.length ? p : "index.html";
  }

  // ----- storage helpers -----
  function load() {
    try { return JSON.parse(localStorage.getItem("ayush-prep") || "{}"); }
    catch (e) { return {}; }
  }
  function save(d) { try { localStorage.setItem("ayush-prep", JSON.stringify(d)); } catch (e) {} }
  function key(id) { return currentFile() + "#" + id; }

  // ----- build sidebar -----
  function buildSidebar() {
    var sb = document.getElementById("sidebar");
    if (!sb) return;
    var cur = currentFile();
    var html = '<div class="sb-head"><div class="code">DOC NO. ASP-2026 · REV B</div>' +
      "<h1>Ayush Sharma — Prep Portal</h1>" +
      '<div class="sub">Computational engineering &amp; structures interview readiness</div></div>' +
      '<div class="sb-search"><input id="sbSearch" type="search" placeholder="Search pages & questions…" aria-label="Search"></div>' +
      '<div class="sb-progress"><span id="progLabel">SECTIONS STUDIED: …</span><div class="bar"><i id="progBar"></i></div></div>' +
      '<nav class="sb-nav" aria-label="Site">';
    NAV.forEach(function (g) {
      html += '<div class="sb-group">' + g.group + "</div>";
      g.items.forEach(function (it) {
        html += '<a data-file="' + it.file + '" class="' + (it.file === cur ? "active" : "") +
          '" href="' + it.file + '"><span class="pri ' + it.pri + '">' + it.pri +
          "</span><span>" + it.title + '</span><span class="done-tick">✓</span></a>';
      });
    });
    html += "</nav>";
    sb.innerHTML = html;

    var inp = document.getElementById("sbSearch");
    inp.addEventListener("input", function () { applySearch(inp.value.trim().toLowerCase()); });
    refreshProgress();
  }

  // ----- search: filters nav links AND on-page qa/sections -----
  function applySearch(q) {
    document.querySelectorAll(".sb-nav a").forEach(function (a) {
      a.classList.toggle("hidden", q && a.textContent.toLowerCase().indexOf(q) === -1);
    });
    var items = document.querySelectorAll("details.qa, [data-searchable]");
    items.forEach(function (el) {
      var hit = !q || el.textContent.toLowerCase().indexOf(q) !== -1;
      el.classList.toggle("search-hide", !hit);
      if (q && hit && el.tagName === "DETAILS") el.open = true;
    });
  }

  // ----- per-page TOC from h2 -----
  function buildTOC() {
    var slot = document.getElementById("toc");
    var hs = document.querySelectorAll("main h2[id]");
    if (!slot || !hs.length) return;
    var html = '<div class="toc-title">ON THIS PAGE</div><ol>';
    hs.forEach(function (h) {
      var t = h.querySelector(".sec-title");
      html += '<li><a href="#' + h.id + '">' + (t ? t.textContent : h.firstChild.textContent) + "</a></li>";
    });
    slot.innerHTML = html + "</ol>";
  }

  // ----- studied checkboxes injected on every h2[id] -----
  function buildStudyChecks() {
    var data = load();
    document.querySelectorAll("main h2[id]").forEach(function (h) {
      var k = key(h.id);
      var lab = document.createElement("label");
      lab.className = "study-check";
      lab.innerHTML = '<input type="checkbox"' + (data[k] ? " checked" : "") + "> studied";
      lab.querySelector("input").addEventListener("change", function (e) {
        var d = load();
        if (e.target.checked) d[k] = 1; else delete d[k];
        save(d); refreshProgress();
      });
      h.appendChild(lab);
    });
  }

  // ----- progress = studied sections / total sections per page (registered) -----
  // Each page registers its section count on first visit; dashboard shows totals.
  function registerPageSections() {
    var n = document.querySelectorAll("main h2[id]").length;
    var d = load();
    d.__pages = d.__pages || {};
    d.__pages[currentFile()] = n;
    save(d);
  }
  function refreshProgress() {
    var d = load(), done = 0, total = 0, pages = d.__pages || {};
    FLAT.forEach(function (it) {
      var n = pages[it.file];
      if (n == null) n = 6; // estimate until visited
      total += n;
      var cnt = 0;
      Object.keys(d).forEach(function (k) {
        if (k.indexOf(it.file + "#") === 0) cnt++;
      });
      done += Math.min(cnt, n);
      var a = document.querySelector('.sb-nav a[data-file="' + it.file + '"]');
      if (a) a.classList.toggle("page-done", n > 0 && cnt >= n);
    });
    var pct = total ? Math.round(100 * done / total) : 0;
    var bar = document.getElementById("progBar"), lb = document.getElementById("progLabel");
    if (bar) bar.style.width = pct + "%";
    if (lb) lb.textContent = "SECTIONS STUDIED: " + done + " / " + total + " (" + pct + "%)";
    var dash = document.getElementById("dashProgress");
    if (dash) dash.textContent = pct + "%";
  }

  // ----- expand / collapse all -----
  function buildQaTools() {
    document.querySelectorAll(".qa-tools").forEach(function (bar) {
      bar.innerHTML = "<button data-act='open'>Expand all</button><button data-act='close'>Collapse all</button>";
      bar.addEventListener("click", function (e) {
        var act = e.target.getAttribute("data-act");
        if (!act) return;
        var scope = bar.parentElement;
        scope.querySelectorAll("details.qa").forEach(function (d) { d.open = act === "open"; });
      });
    });
  }

  // ----- prev/next footer -----
  function buildPageNav() {
    var slot = document.getElementById("pagenav");
    if (!slot) return;
    var cur = currentFile(), idx = -1;
    FLAT.forEach(function (it, i) { if (it.file === cur) idx = i; });
    if (idx < 0) return;
    var html = "";
    if (idx > 0) html += '<a href="' + FLAT[idx - 1].file + '"><span class="dir">← PREVIOUS</span>' + FLAT[idx - 1].title + "</a>";
    else html += "<span></span>";
    if (idx < FLAT.length - 1) html += '<a class="next" href="' + FLAT[idx + 1].file + '"><span class="dir">NEXT →</span>' + FLAT[idx + 1].title + "</a>";
    slot.innerHTML = html;
  }

  // ----- mobile menu -----
  function buildMenuBtn() {
    var b = document.createElement("button");
    b.id = "menuBtn"; b.textContent = "☰ Menu";
    b.addEventListener("click", function () {
      document.getElementById("sidebar").classList.toggle("open");
    });
    document.body.appendChild(b);
    document.addEventListener("click", function (e) {
      var sb = document.getElementById("sidebar");
      if (sb.classList.contains("open") && !sb.contains(e.target) && e.target !== b) sb.classList.remove("open");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    buildSidebar();
    buildTOC();
    buildStudyChecks();
    registerPageSections();
    buildQaTools();
    buildPageNav();
    buildMenuBtn();
    refreshProgress();
  });
})();
