/* EDNA global demo navigation — shared menu across all GitHub Pages demos.
   Include on every page:  <script src="/EDNA/nav.js"></script>  (first element after <body>)
   Palette: blue / violet / cyan · metal & sunglass glass. No dependencies. */
(function () {
  "use strict";

  var PAGES = [
    { path: "/",          label: "Overview",     desc: "EDNA Engine · Human Sensoric for AI" },
    { path: "/verify/index.html",   label: "Self-Test",    desc: "Independent verification console — run the engine in your browser" },
    { path: "/sensor/index.html",   label: "Sensor Bridge", desc: "Stream live human sensoric to your AI via MCP (production endpoint)" },
    { path: "/chain/index.html",    label: "EDNA ID Chain", desc: "Chladni continuity chain — persistent human identity, on-device" },
    { path: "/field-test/index.html", label: "Field Test", desc: "Real-human runtime validation — contribute a live session" }
  ];

  var BASE = "/";

  function currentPath() {
    var p = location.pathname;
    return p === "/" || p.endsWith("index.html") ? p : p.replace(/\/$/, "") + "/index.html";
  }

  function build() {
    var cur = currentPath();

    var css = document.createElement("style");
    css.textContent = [
      "#edna-nav{position:sticky;top:0;z-index:9999;display:flex;align-items:center;gap:18px;",
      "padding:10px 22px;font:500 13px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,sans-serif;",
      "background:linear-gradient(180deg,rgba(12,16,28,.92),rgba(10,13,24,.88));",
      "backdrop-filter:blur(14px) saturate(1.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);",
      "border-bottom:1px solid rgba(96,165,250,.22);",
      "box-shadow:0 1px 0 rgba(139,92,246,.12),0 8px 24px rgba(2,6,18,.45);",
      "flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;white-space:nowrap;}",
      "#edna-nav::-webkit-scrollbar{display:none;}",
      "#edna-nav .edna-brand{display:flex;align-items:center;gap:9px;text-decoration:none;color:#e8eefc;",
      "font-weight:700;font-size:14px;letter-spacing:.14em;text-transform:uppercase;flex:0 0 auto;}",
      "#edna-nav .edna-brand .dot{width:10px;height:10px;border-radius:50%;flex:0 0 auto;",
      "background:conic-gradient(from 210deg,#38bdf8,#818cf8,#c084fc,#22d3ee,#38bdf8);",
      "box-shadow:0 0 10px rgba(56,189,248,.8),0 0 18px rgba(139,92,246,.5);}",
      "#edna-nav .edna-links{display:flex;align-items:center;gap:4px;list-style:none;margin:0;padding:0;flex:0 0 auto;}",
      "#edna-nav .edna-links a{display:block;padding:8px 13px;border-radius:8px;color:#9fb3d9;text-decoration:none;",
      "border:1px solid transparent;transition:color .18s,background .18s,border-color .18s;}",
      "#edna-nav .edna-links a:hover{color:#e0f2fe;background:rgba(56,189,248,.08);border-color:rgba(56,189,248,.25);}",
      "#edna-nav .edna-links a[aria-current]{color:#f0f6ff;",
      "background:linear-gradient(135deg,rgba(56,189,248,.16),rgba(139,92,246,.16));",
      "border-color:rgba(139,92,246,.4);box-shadow:inset 0 0 12px rgba(99,102,241,.12);}",
      "#edna-nav .edna-tag{flex:0 0 auto;margin-left:auto;font-size:11px;letter-spacing:.08em;color:#7dd3fc;",
      "padding:5px 10px;border-radius:999px;border:1px solid rgba(56,189,248,.3);",
      "background:rgba(8,20,38,.5);text-transform:uppercase;}",
      "@media (max-width:760px){#edna-nav{gap:10px;padding:9px 14px;}#edna-nav .edna-tag{display:none;}}"
    ].join("");
    document.head.appendChild(css);

    var nav = document.createElement("nav");
    nav.id = "edna-nav";
    nav.setAttribute("aria-label", "EDNA demos");

    var brand = document.createElement("a");
    brand.className = "edna-brand";
    brand.href = BASE;
    brand.innerHTML = '<span class="dot"></span>EDNA';
    nav.appendChild(brand);

    var ul = document.createElement("ul");
    ul.className = "edna-links";
    PAGES.forEach(function (pg) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = pg.path;
      a.textContent = pg.label;
      a.title = pg.desc;
      if (pg.path === cur) a.setAttribute("aria-current", "page");
      li.appendChild(a);
      ul.appendChild(li);
    });
    nav.appendChild(ul);

    var tag = document.createElement("span");
    tag.className = "edna-tag";
    tag.textContent = "1.4.1-main.1 · main live production";
    nav.appendChild(tag);

    document.body.insertBefore(nav, document.body.firstChild);
  }

  if (document.body) build();
  else document.addEventListener("DOMContentLoaded", build);
})();
