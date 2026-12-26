// Cypher Slides design system: themes, layouts and the pieces Magic Design builds decks from.
(() => {
  const S = (window.SK = {});
  let n = 0; const id = () => "e" + Date.now().toString(36) + (n++).toString(36);
  S.id = id;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  S.FONTS = ["Fraunces", "Geist", "Geist Mono", "Bahnschrift", "Segoe UI", "Segoe UI Black", "Georgia", "Palatino Linotype", "Cambria", "Impact", "Arial Black", "Trebuchet MS", "Verdana", "Segoe Script", "Ink Free", "Gabriola", "Consolas", "Courier New"];

  // Each theme: colors, fonts and its own decorations.
  S.THEMES = {
    aurora: { name: "Midnight Aurora", bg: "radial-gradient(1100px 600px at 85% 10%,#3b2a8f 0,transparent 60%),radial-gradient(900px 600px at 5% 100%,#0e6a7a 0,transparent 55%),#0b0d1f", c: { ink: "#f4f2ff", muted: "#b9b6d9", accent: "#8f7bff", accent2: "#3fe0d0", surface: "rgba(255,255,255,.07)", line: "rgba(255,255,255,.14)" }, title: "Fraunces", body: "Geist", tw: 500, glass: true,
      deco: (L) => L === "title" || L === "closing" ? [blob(820, -160, 620, 620, "radial-gradient(circle,#8f7bff,#3b2a8f00)", .55, 40), blob(-180, 380, 560, 560, "radial-gradient(circle,#3fe0d0,#0e6a7a00)", .45, 50), ring(1020, 470, 180, "rgba(255,255,255,.18)")] : [blob(1040, -200, 420, 420, "radial-gradient(circle,#8f7bff,#3b2a8f00)", .35, 40)] },
    paper: { name: "Paper & Ink", bg: "#f5f0e6", c: { ink: "#1d1a15", muted: "#6f685c", accent: "#e0632f", accent2: "#2f5e8a", surface: "#fffaf1", line: "rgba(29,26,21,.14)" }, title: "Fraunces", body: "Geist", tw: 400,
      deco: (L) => L === "title" || L === "closing" ? [rect(96, 610, 120, 6, "#e0632f", 3), circ(1080, 90, 110, "#e0632f", .9), circ(1150, 160, 70, "#2f5e8a", .9)] : [rect(96, 690, 1088, 2, "rgba(29,26,21,.12)", 0)] },
    neon: { name: "Neon Pulse", bg: "radial-gradient(800px 500px at 50% 120%,#3a0b4f 0,transparent 70%),#07060c", c: { ink: "#ffffff", muted: "#b3a8cc", accent: "#ff3df2", accent2: "#22e5ff", surface: "rgba(255,255,255,.05)", line: "rgba(255,61,242,.4)" }, title: "Bahnschrift", body: "Geist", tw: 700, titleFx: "neon", upper: true,
      deco: (L) => [line(96, 640, 360, "#ff3df2", 3, 12), line(824, 80, 360, "#22e5ff", 3, 12), ...(L === "title" ? [ring(960, 160, 260, "#22e5ff", 18)] : [])] },
    sunset: { name: "Sunset Pop", bg: "linear-gradient(135deg,#ff8a3d 0%,#ff4f7b 55%,#8a3dff 100%)", c: { ink: "#ffffff", muted: "rgba(255,255,255,.82)", accent: "#fff3c4", accent2: "#2b0f45", surface: "rgba(255,255,255,.16)", line: "rgba(255,255,255,.35)" }, title: "Segoe UI Black", body: "Geist", tw: 900, glass: true,
      deco: (L) => L === "title" || L === "closing" ? [circ(960, -140, 520, "rgba(255,255,255,.14)"), circ(1100, 460, 300, "rgba(255,255,255,.1)"), circ(-120, 520, 300, "rgba(43,15,69,.2)")] : [circ(1120, -120, 320, "rgba(255,255,255,.12)")] },
    mint: { name: "Mint Fresh", bg: "#e9f6ef", c: { ink: "#0f3b2b", muted: "#4f7a68", accent: "#1fae74", accent2: "#ffb547", surface: "#ffffff", line: "rgba(15,59,43,.12)" }, title: "Geist", body: "Geist", tw: 700, radius: 28,
      deco: (L) => L === "title" || L === "closing" ? [shape("blob", 840, 120, 480, 460, "linear-gradient(135deg,#1fae74,#7be0b5)", 1), shape("blob2", 1010, 420, 200, 190, "#ffb547", 1)] : [shape("blob", 1130, 590, 220, 200, "#1fae7422", 1)] },
    mono: { name: "Bold Mono", bg: "#ffffff", c: { ink: "#0a0a0a", muted: "#555", accent: "#ffd400", accent2: "#0a0a0a", surface: "#f3f3f3", line: "#0a0a0a" }, title: "Arial Black", body: "Geist", tw: 900, titleFx: "highlight", fxColor: "#ffd400", upper: false,
      deco: (L) => L === "title" ? [rect(0, 0, 40, 720, "#0a0a0a", 0), rect(1120, 600, 160, 120, "#ffd400", 0)] : [rect(0, 0, 18, 720, "#0a0a0a", 0)] },
    ocean: { name: "Ocean Glass", bg: "linear-gradient(160deg,#0a3d62 0%,#0c6e9e 50%,#38b6d8 100%)", c: { ink: "#ffffff", muted: "rgba(255,255,255,.8)", accent: "#9ff3ff", accent2: "#ffd36b", surface: "rgba(255,255,255,.14)", line: "rgba(255,255,255,.3)" }, title: "Segoe UI", body: "Segoe UI", tw: 700, glass: true,
      deco: (L) => [shape("wave", 0, 520, 1280, 220, "rgba(255,255,255,.08)", 1), shape("wave", -200, 580, 1480, 160, "rgba(255,255,255,.07)", 1, true)] },
    forest: { name: "Forest Gold", bg: "linear-gradient(160deg,#0f2a1f,#173d2c)", c: { ink: "#f3ecd7", muted: "#b9b394", accent: "#d8b45a", accent2: "#7cc58f", surface: "rgba(255,255,255,.06)", line: "rgba(216,180,90,.4)" }, title: "Palatino Linotype", body: "Geist", tw: 400,
      deco: (L) => L === "title" || L === "closing" ? [frame(60, 60, 1160, 600, "#d8b45a55", 2), circ(1010, 120, 140, "rgba(216,180,90,.15)")] : [rect(96, 150, 70, 3, "#d8b45a", 2)] },
    candy: { name: "Candy Pop", bg: "#f3ecff", c: { ink: "#2d1b55", muted: "#6c5a94", accent: "#ff5fa2", accent2: "#5f7bff", surface: "#ffffff", line: "rgba(45,27,85,.12)" }, title: "Bahnschrift", body: "Geist", tw: 700, radius: 26,
      deco: (L) => L === "title" || L === "closing" ? [shape("star", 1030, 90, 140, 140, "#ffcf3d", 1), circ(900, 430, 220, "#ff5fa233"), shape("blob2", 80, 520, 160, 150, "#5f7bff33", 1)] : [shape("star", 1150, 40, 70, 70, "#ffcf3d", 1)] },
    clean: { name: "Clean Pro", bg: "#ffffff", c: { ink: "#111827", muted: "#6b7280", accent: "#2563eb", accent2: "#10b981", surface: "#f5f7fb", line: "#e5e7eb" }, title: "Segoe UI", body: "Segoe UI", tw: 700, radius: 16,
      deco: (L) => L === "title" || L === "closing" ? [rect(0, 0, 1280, 10, "linear-gradient(90deg,#2563eb,#10b981)", 0), rect(780, 0, 500, 720, "linear-gradient(160deg,#2563eb,#1e40af)", 0)] : [rect(96, 140, 60, 5, "#2563eb", 3)] },
    lava: { name: "Lava Lamp", bg: "#120a08", c: { ink: "#fff1e6", muted: "#d2b3a1", accent: "#ff6a3d", accent2: "#ffc23d", surface: "rgba(255,255,255,.06)", line: "rgba(255,106,61,.4)" }, title: "Fraunces", body: "Geist", tw: 600, titleFx: "gradient", grad: "linear-gradient(90deg,#ffc23d,#ff6a3d,#ff3d77)", glass: true,
      deco: (L) => [blob(860, -120, 520, 520, "radial-gradient(circle,#ff6a3d,#ff6a3d00)", .6, 50), blob(-160, 420, 480, 480, "radial-gradient(circle,#ff3d77,#ff3d7700)", .45, 60)] },
    blueprint: { name: "Blueprint", bg: "linear-gradient(rgba(255,255,255,.07) 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,rgba(255,255,255,.07) 1px,transparent 1px) 0 0/40px 40px,#163a7a", c: { ink: "#ffffff", muted: "#bcd0f5", accent: "#7fd6ff", accent2: "#ffe27a", surface: "rgba(255,255,255,.08)", line: "rgba(255,255,255,.35)" }, title: "Consolas", body: "Geist", tw: 700,
      deco: (L) => [frame(40, 40, 1200, 640, "rgba(255,255,255,.35)", 1.5, true)] },
    seriph: { name: "Seriph", bg: "#fbfaf7", c: { ink: "#222", muted: "#666", accent: "#b5452f", accent2: "#222", surface: "#f2efe8", line: "rgba(0,0,0,.12)" }, title: "Georgia", body: "Geist", tw: 400,
      deco: (L) => L === "title" || L === "closing" ? [rect(96, 120, 1088, 1.5, "#222", 0), rect(96, 600, 1088, 1.5, "#222", 0)] : [rect(96, 680, 1088, 1, "rgba(0,0,0,.15)", 0)] },
    basic: { name: "Basic White", bg: "#ffffff", c: { ink: "#1d1d1f", muted: "#6e6e73", accent: "#0071e3", accent2: "#1d1d1f", surface: "#f5f5f7", line: "#e5e5ea" }, title: "Segoe UI", body: "Segoe UI", tw: 700, radius: 22, deco: () => [] },
    bricks: { name: "Bricks", bg: "#fff8ec", c: { ink: "#1b1b1b", muted: "#55524c", accent: "#ff5a36", accent2: "#2d5bff", surface: "#ffffff", line: "#1b1b1b" }, title: "Arial Black", body: "Geist", tw: 900, radius: 0,
      deco: (L) => L === "title" || L === "closing" ? [rect(880, 0, 200, 260, "#ff5a36", 0), rect(1080, 0, 200, 260, "#2d5bff", 0), rect(1080, 260, 200, 200, "#ffc93c", 0), rect(880, 260, 200, 200, "#1b1b1b", 0)] : [rect(1180, 0, 100, 100, "#ff5a36", 0), rect(1180, 100, 100, 100, "#2d5bff", 0)] },
    frame: { name: "Color Frame", bg: "#ffffff", c: { ink: "#111", muted: "#555", accent: "#ff3366", accent2: "#111", surface: "#f6f6f6", line: "#e6e6e6" }, title: "Bahnschrift", body: "Geist", tw: 700,
      deco: () => [frame(0, 0, 1280, 720, "#ff3366", 18)] },
    stripes: { name: "Sunblind", bg: "repeating-linear-gradient(0deg,#f7f3e8 0 36px,#efe7d4 36px 72px)", c: { ink: "#2a2118", muted: "#6b5d4c", accent: "#e8742c", accent2: "#2a2118", surface: "#fffaf0", line: "rgba(42,33,24,.18)" }, title: "Fraunces", body: "Geist", tw: 600, deco: () => [rect(0, 0, 1280, 14, "#e8742c", 0)] },
    dracula: { name: "Night Code", bg: "#282a36", c: { ink: "#f8f8f2", muted: "#bfbfd2", accent: "#bd93f9", accent2: "#50fa7b", surface: "#343746", line: "#44475a" }, title: "Consolas", body: "Geist", tw: 700, radius: 12,
      deco: () => [rect(96, 52, 14, 14, "#ff5555", 7), rect(118, 52, 14, 14, "#f1fa8c", 7), rect(140, 52, 14, 14, "#50fa7b", 7)] },
    solar: { name: "Solar", bg: "#fdf6e3", c: { ink: "#073642", muted: "#586e75", accent: "#268bd2", accent2: "#cb4b16", surface: "#eee8d5", line: "rgba(7,54,66,.15)" }, title: "Geist", body: "Geist", tw: 700, radius: 14, deco: (L) => [circ(1090, -90, 260, "#b5890033")] },
    graphite: { name: "Graphite", bg: "#121317", c: { ink: "#e8ebf0", muted: "#9aa1ad", accent: "#e85a2c", accent2: "#e8ebf0", surface: "#1a1c20", line: "rgba(232,238,255,.12)" }, title: "Geist", body: "Geist", tw: 700, radius: 16,
      deco: (L) => L === "title" || L === "closing" ? [rect(96, 96, 46, 10, "#e85a2c", 0)] : [rect(96, 52, 30, 6, "#e85a2c", 0)] },
  };
  // deco helpers
  function blob(x, y, w, h, fill, op, blur) { return { id: id(), type: "shape", shape: "circle", x, y, w, h, fill, opacity: op, fblur: blur, role: "deco", z: 0 }; }
  function circ(x, y, d, fill, op = 1) { return { id: id(), type: "shape", shape: "circle", x, y, w: d, h: d, fill, opacity: op, role: "deco", z: 0 }; }
  function ring(x, y, d, color, glow) { return { id: id(), type: "shape", shape: "circle", x, y, w: d, h: d, fill: "transparent", stroke: color, strokeW: 3, role: "deco", z: 0, ...(glow ? { shadow: 0 } : {}) }; }
  function rect(x, y, w, h, fill, r) { return { id: id(), type: "shape", shape: "rect", x, y, w, h, fill, radius: r, role: "deco", z: 0 }; }
  function frame(x, y, w, h, color, sw, dash) { return { id: id(), type: "shape", shape: "rect", x, y, w, h, fill: "transparent", stroke: color, strokeW: sw, dash: !!dash, radius: 0, role: "deco", z: 0 }; }
  function line(x, y, w, color, sw, blur) { return { id: id(), type: "shape", shape: "line", x, y, w, h: sw, stroke: color, strokeW: sw, role: "deco", z: 0, ...(blur ? { fblur: 0 } : {}) }; }
  function shape(sh, x, y, w, h, fill, op, flip) { return { id: id(), type: "shape", shape: sh, x, y, w, h, fill, opacity: op, role: "deco", z: 0, ...(flip ? { flipX: true } : {}) }; }
  function emoji(x, y, s, ch) { return { id: id(), type: "emoji", x, y, w: s, h: s, char: ch, role: "deco", z: 3 }; }

  // text helpers carry roles so a theme change can restyle them
  const T = (t) => S.THEMES[t] || S.THEMES.aurora;
  function title(th, html, x, y, w, h, size, extra = {}) { return { id: id(), type: "text", role: "title", html, x, y, w, h, size, font: th.title, weight: th.tw, color: th.c.ink, lh: 1.08, ls: -0.02, fx: th.titleFx || "none", fxColor: th.fxColor, grad: th.grad, upper: !!th.upper, z: 5, ...extra }; }
  function body(th, html, x, y, w, h, size, extra = {}) { return { id: id(), type: "text", role: "body", html, x, y, w, h, size, font: th.body, weight: 400, color: th.c.muted, lh: 1.45, z: 5, ...extra }; }
  function card(th, x, y, w, h, extra = {}) { return { id: id(), type: "shape", shape: "rect", role: "card", x, y, w, h, fill: th.c.surface, radius: th.radius || 20, stroke: th.glass ? th.c.line : th.c.line, strokeW: 1, blur: th.glass ? 14 : 0, z: 2, ...extra }; }
  function photo(x, y, w, h, extra = {}) { return { id: id(), type: "image", role: "photo", x, y, w, h, src: "", fit: "cover", radius: 0, z: 3, ...extra }; }
  function accent(th, x, y, w, h, extra = {}) { return { id: id(), type: "shape", shape: "rect", role: "accent", x, y, w, h, fill: th.c.accent, radius: 4, z: 4, ...extra }; }
  const ICON_GUESS = [[/money|cost|price|budget|revenue|sales|profit|\$/i, "money"], [/grow|increase|chart|data|stat|result/i, "chart"], [/team|people|users|customer|community/i, "users"], [/fast|speed|quick|power|energy/i, "bolt"], [/safe|secur|privacy|protect/i, "shield"], [/idea|creat|innov|think/i, "bulb"], [/goal|target|aim|focus/i, "target"], [/world|global|planet|earth/i, "globe"], [/time|schedule|history|year/i, "clock"], [/learn|school|study|book/i, "book"], [/love|care|health|heart/i, "heart"], [/nature|green|eco|climate|plant/i, "leaf"], [/win|award|best|success/i, "trophy"], [/launch|start|rocket|future/i, "rocket"], [/talk|chat|message|communic/i, "chat"], [/code|tech|software|app/i, "code"]];
  const guessIcon = (t) => { for (const [re, n] of ICON_GUESS) if (re.test(t)) return n; return ["sparkle", "star", "check", "flag"][String(t).length % 4]; };

  // Build one slide from a plain description (from Magic Design or a layout button).
  S.build = (themeId, sp) => {
    const th = T(themeId), L = sp.layout || "bullets", els = [];
    const imgQ = sp.image || "";
    const push = (...a) => els.push(...a);
    if (L === "title") {
      push(title(th, esc(sp.title || "Your big idea"), 96, imgQ ? 200 : 210, imgQ ? 640 : 880, 230, imgQ ? 78 : 92, { valign: "bottom" }));
      push(accent(th, 100, 462, 90, 7));
      push(body(th, esc(sp.subtitle || ""), 98, 492, imgQ ? 600 : 820, 90, 28));
      if (imgQ) push(photo(800, 90, 400, 540, { radius: th.radius ? th.radius * 2 : 24, mask: themeId === "mint" || themeId === "candy" ? "blob" : themeId === "forest" ? "arch" : "none", shadow: 0.35, q: imgQ }));
    } else if (L === "section") {
      push(title(th, esc(sp.num || "01"), 96, 150, 400, 220, 190, { role: "accent-text", color: th.c.accent, fx: "none", font: th.title, weight: 800, lh: 1 }));
      push(title(th, esc(sp.title || "Section"), 96, 380, 1000, 150, 72, { valign: "top" }));
      push(body(th, esc(sp.subtitle || ""), 98, 540, 900, 70, 26));
    } else if (L === "split") {
      push(photo(0, 0, 600, 720, { q: imgQ }));
      push(title(th, esc(sp.title || ""), 672, 96, 520, 170, 52, { valign: "bottom" }));
      push(accent(th, 676, 286, 60, 6));
      (sp.bullets || []).slice(0, 4).forEach((b, i) => { push({ id: id(), type: "shape", shape: "circle", role: "accent", x: 676, y: 336 + i * 78 + 10, w: 12, h: 12, fill: th.c.accent, z: 4 }); push(body(th, esc(b), 704, 330 + i * 78, 490, 70, 23, { color: th.c.ink })); });
    } else if (L === "quote") {
      push(title(th, "“", 86, 40, 300, 260, 300, { role: "accent-text", color: th.c.accent, fx: "none", font: "Georgia", weight: 700, lh: 1 }));
      push(title(th, esc(sp.quote || sp.title || ""), 150, 210, 980, 300, 48, { font: th.title === "Arial Black" ? "Georgia" : th.title, weight: 400, italic: true, lh: 1.25, fx: "none", upper: false }));
      push(accent(th, 154, 540, 60, 5));
      push(body(th, esc(sp.by ? "— " + sp.by : ""), 154, 560, 800, 50, 24));
    } else if (L === "stats") {
      push(title(th, esc(sp.title || ""), 96, 70, 1088, 110, 50));
      const st = (sp.stats || []).slice(0, 4); const nn = Math.max(1, st.length), gap = 28, w = (1088 - gap * (nn - 1)) / nn;
      st.forEach((s, i) => { const x = 96 + i * (w + gap); push(card(th, x, 250, w, 300)); push(title(th, esc(s.value), x + 28, 290, w - 56, 120, nn > 3 ? 64 : 80, { role: "accent-text", color: th.c.accent, fx: th.titleFx === "neon" ? "glow" : "none", fxColor: th.c.accent, upper: false })); push(body(th, esc(s.label), x + 28, 430, w - 56, 100, 22)); });
    } else if (L === "grid") {
      push(title(th, esc(sp.title || ""), 96, 70, 1088, 110, 50));
      const it = (sp.items || []).slice(0, 4); const nn = Math.max(1, it.length), gap = 24, w = (1088 - gap * (nn - 1)) / nn;
      it.forEach((s, i) => { const x = 96 + i * (w + gap); push(card(th, x, 220, w, 380)); push({ id: id(), type: "shape", shape: "rect", role: "accent", x: x + 28, y: 252, w: 64, h: 64, fill: th.c.accent, radius: 18, z: 3, opacity: 0.18 }); push({ id: id(), type: "icon", role: "accent-icon", name: guessIcon(s.title + " " + s.text), x: x + 44, y: 268, w: 32, h: 32, color: th.c.accent, strokeW: 1.8, z: 4 }); push(title(th, esc(s.title), x + 28, 342, w - 56, 70, 28, { lh: 1.15, fx: "none", upper: false })); push(body(th, esc(s.text), x + 28, 414, w - 56, 160, 19)); });
    } else if (L === "closing") {
      push(title(th, esc(sp.title || "Thank you"), 96, 210, 1088, 200, 96, { align: "center", valign: "bottom" }));
      push(accent(th, 600, 432, 80, 7));
      push(body(th, esc(sp.subtitle || ""), 196, 462, 888, 90, 28, { align: "center" }));
    } else if (L === "big") {
      push(title(th, esc(sp.title || ""), 96, 150, 1088, 420, 110, { valign: "middle" }));
    } else if (L === "agenda") {
      push(title(th, esc(sp.title || "Agenda"), 96, 80, 500, 120, 56));
      (sp.bullets || []).slice(0, 6).forEach((b, i) => { const y = 120 + i * 88; push(title(th, String(i + 1).padStart(2, "0"), 640, y, 80, 60, 30, { role: "accent-text", color: th.c.accent, fx: "none", upper: false, valign: "middle" })); push(body(th, esc(b), 730, y, 460, 60, 26, { color: th.c.ink, valign: "middle" })); push({ id: id(), type: "shape", shape: "line", role: "card", x: 640, y: y + 72, w: 550, h: 1, stroke: th.c.line, strokeW: 1, z: 2 }); });
    } else if (L === "timeline") {
      push(title(th, esc(sp.title || "Timeline"), 96, 70, 1088, 110, 50));
      const st = (sp.items || []).slice(0, 5); const nn = Math.max(1, st.length), gap = (1088 - 40) / Math.max(1, nn - 1);
      push(accent(th, 116, 372, 1048, 4, { radius: 2, opacity: 0.5 }));
      st.forEach((s2, i) => { const x = 96 + i * (nn > 1 ? gap : 0); push({ id: id(), type: "shape", shape: "circle", role: "accent", x: x + 8, y: 358, w: 32, h: 32, fill: th.c.accent, z: 4 }); push(title(th, esc(s2.title), x - 40, 260, 200, 80, 26, { align: "center", valign: "bottom", fx: "none", upper: false, role: "accent-text", color: th.c.accent })); push(body(th, esc(s2.text), x - 50, 412, 220, 120, 18, { align: "center", color: th.c.ink })); });
    } else if (L === "team") {
      push(title(th, esc(sp.title || "Team"), 96, 70, 1088, 110, 50));
      const st = (sp.items || []).slice(0, 4); const nn = Math.max(1, st.length), w = 220, gap = (1088 - w * nn) / Math.max(1, nn - 1);
      st.forEach((p, i) => { const x = 96 + i * (w + (nn > 1 ? gap : 0)); push(photo(x + 20, 210, 180, 180, { mask: "circle", q: p.image || "", role: "photo" })); push(title(th, esc(p.title), x, 410, w, 50, 26, { align: "center", fx: "none", upper: false })); push(body(th, esc(p.text), x, 460, w, 70, 18, { align: "center" })); });
    } else if (L === "pricing") {
      push(title(th, esc(sp.title || "Plans"), 96, 60, 1088, 110, 50, { align: "center" }));
      const st = (sp.items || []).slice(0, 3); const nn = Math.max(1, st.length), w = 320, gap = 34, x0 = (1280 - (w * nn + gap * (nn - 1))) / 2;
      st.forEach((p, i) => { const x = x0 + i * (w + gap), hot = i === nn - 1; push(card(th, x, 200, w, 420, hot ? { stroke: th.c.accent, strokeW: 2 } : {})); push(body(th, esc(p.title), x + 32, 232, w - 64, 40, 22, { color: th.c.ink, weight: 600 })); push(title(th, esc(p.value || ""), x + 32, 280, w - 64, 90, 64, { role: "accent-text", color: hot ? th.c.accent : th.c.ink, fx: "none", upper: false })); push(body(th, esc(p.text || ""), x + 32, 390, w - 64, 200, 18, { lh: 1.7 })); });
    } else if (L === "compare") {
      push(title(th, esc(sp.title || "How we compare"), 96, 60, 1088, 110, 50));
      const rows = (sp.rows || []).slice(0, 6), cols = sp.cols || ["", "Us", "Them"];
      cols.forEach((c, j) => { if (c) push(body(th, esc(c), 520 + (j - 1) * 330, 190, 300, 40, 22, { align: "center", color: j === 1 ? th.c.accent : th.c.muted, weight: 700 })); });
      push(card(th, 500 + 0, 180, 300, 70 + rows.length * 70, { stroke: th.c.accent, strokeW: 2, fill: "transparent", blur: 0 }));
      rows.forEach((r, i) => { const y = 250 + i * 70; push(body(th, esc(r[0]), 96, y, 400, 50, 22, { color: th.c.ink, valign: "middle" })); [r[1], r[2]].forEach((v, j) => push(body(th, esc(v), 520 + j * 330, y, 260, 50, 24, { align: "center", valign: "middle", color: v === "✓" ? th.c.accent : v === "✕" ? th.c.muted : th.c.ink, weight: 700 }))); push({ id: id(), type: "shape", shape: "line", role: "card", x: 96, y: y + 60, w: 1088, h: 1, stroke: th.c.line, strokeW: 1, z: 2 }); });
    } else if (L === "gallery") {
      push(title(th, esc(sp.title || ""), 96, 60, 1088, 100, 46));
      const qs = (sp.images || [imgQ, imgQ, imgQ]).slice(0, 3);
      qs.forEach((q, i) => push(photo(96 + i * 370, 190, 348, 440, { radius: th.radius || 16, q, shadow: 0.25 })));
    } else if (L === "bleed") {
      push(photo(0, 0, 1280, 720, { q: imgQ, z: 1 }));
      push({ id: id(), type: "shape", shape: "rect", role: "deco", x: 0, y: 0, w: 1280, h: 720, fill: "linear-gradient(0deg,rgba(0,0,0,.75),rgba(0,0,0,0) 65%)", z: 2 });
      push(title(th, esc(sp.title || ""), 96, 470, 1000, 130, 64, { color: "#ffffff", fx: "none", valign: "bottom" }));
      push(body(th, esc(sp.subtitle || ""), 98, 610, 900, 60, 24, { color: "rgba(255,255,255,.85)" }));
    } else if (L === "device") {
      push(title(th, esc(sp.title || ""), 96, 110, 420, 200, 52, { valign: "bottom" }));
      push(accent(th, 100, 330, 60, 6));
      push(body(th, esc(sp.subtitle || ""), 98, 360, 400, 160, 22));
      push({ id: id(), type: "shape", shape: "rect", role: "deco", x: 560, y: 120, w: 640, h: 420, fill: "#0b0b0d", radius: 22, z: 2, sh: { on: true, x: 0, y: 30, b: 60, c: "#000000", o: 0.35 } });
      push(photo(576, 136, 608, 388, { radius: 10, q: imgQ, z: 3 }));
      push({ id: id(), type: "shape", shape: "rect", role: "deco", x: 500, y: 540, w: 760, h: 22, fill: "#2a2b30", radius: 12, z: 2 });
    } else { // bullets
      const hasImg = !!imgQ;
      push(title(th, esc(sp.title || ""), 96, 70, hasImg ? 660 : 1088, 120, 50, { valign: "bottom" }));
      const bl = (sp.bullets || []).slice(0, 5), lw = hasImg ? 620 : 1040;
      bl.forEach((b, i) => { push(card(th, 96, 216 + i * 88, lw + 40, 72, { radius: (th.radius || 16) * 0.7 })); push(title(th, String(i + 1).padStart(2, "0"), 120, 230 + i * 88, 60, 44, 24, { role: "accent-text", color: th.c.accent, font: th.body === "Geist" ? "Geist Mono" : th.body, weight: 700, fx: "none", upper: false, valign: "middle" })); push(body(th, esc(b), 186, 230 + i * 88, lw - 70, 44, 22, { color: th.c.ink, valign: "middle" })); });
      if (hasImg) push(photo(808, 216, 376, 432, { radius: th.radius || 20, shadow: 0.3, q: imgQ }));
    }
    const deco = (th.deco ? th.deco(L) : []).map((d) => ({ ...d, id: id() }));
    return { id: id(), bg: { type: "color", value: th.bg }, els: [...deco, ...els], notes: sp.notes || "", layout: L, transition: "fade" };
  };
  // Restyle a slide in a new theme, keeping your words, pictures and positions.
  S.reskin = (slide, themeId) => {
    const th = T(themeId);
    const keep = slide.els.filter((e) => e.role !== "deco");
    for (const e of keep) {
      if (e.role === "title") Object.assign(e, { font: th.title, weight: th.tw, color: th.c.ink, fx: th.titleFx || "none", fxColor: th.fxColor, grad: th.grad, upper: !!th.upper && e.size > 40 });
      else if (e.role === "body") Object.assign(e, { font: th.body, color: e.color && e.size < 24 && e.color !== e._ink ? th.c.muted : th.c.ink });
      else if (e.role === "accent-text") Object.assign(e, { color: th.c.accent });
      else if (e.role === "accent") Object.assign(e, { fill: th.c.accent });
      else if (e.role === "accent-icon") Object.assign(e, { color: th.c.accent });
      else if (e.role === "card") Object.assign(e, { fill: th.c.surface, stroke: th.c.line, blur: th.glass ? 14 : 0, radius: th.radius || 20 });
    }
    const deco = (th.deco ? th.deco(slide.layout || "bullets") : []).map((d) => ({ ...d, id: id() }));
    return { ...slide, bg: slide.bg && slide.bg.type === "image" ? slide.bg : { type: "color", value: th.bg }, els: [...deco, ...keep] };
  };
  S.TEMPLATES = [
    { id: "pitch", name: "Startup pitch", theme: "graphite", slides: [
      { layout: "title", title: "Your company", subtitle: "One line on what you do" }, { layout: "big", title: "The problem in one sentence." },
      { layout: "device", title: "The product", subtitle: "Show it. One line under it.", image: "laptop app" }, { layout: "stats", title: "Traction", stats: [{ value: "0", label: "Users" }, { value: "0", label: "Growth" }, { value: "0", label: "Revenue" }] },
      { layout: "compare", title: "Why us", cols: ["", "Us", "Them"], rows: [["Feature one", "✓", "✕"], ["Feature two", "✓", "✕"], ["Price", "Free", "$$"]] },
      { layout: "pricing", title: "Business model", items: [{ title: "Free", value: "$0", text: "What you get" }, { title: "Pro", value: "$7", text: "What you get" }] },
      { layout: "timeline", title: "Roadmap", items: [{ title: "Now", text: "Step" }, { title: "Next", text: "Step" }, { title: "Later", text: "Step" }] },
      { layout: "team", title: "Team", items: [{ title: "Name", text: "Role" }, { title: "Name", text: "Role" }] }, { layout: "closing", title: "The ask", subtitle: "$000K to do X" } ] },
    { id: "school", name: "School report", theme: "seriph", slides: [
      { layout: "title", title: "Report title", subtitle: "Your name · Class" }, { layout: "agenda", title: "Outline", bullets: ["Background", "Main points", "Evidence", "Conclusion"] },
      { layout: "split", title: "Background", bullets: ["Point one", "Point two", "Point three"], image: "library books" }, { layout: "quote", quote: "A strong quote that supports your topic.", by: "Source" },
      { layout: "timeline", title: "Key dates", items: [{ title: "1900", text: "Event" }, { title: "1950", text: "Event" }, { title: "2000", text: "Event" }] }, { layout: "closing", title: "Conclusion", subtitle: "Sources on the next page" } ] },
    { id: "launch", name: "Product launch", theme: "basic", slides: [
      { layout: "bleed", title: "Meet the new thing", subtitle: "Coming soon", image: "product studio" }, { layout: "device", title: "Built for you", subtitle: "One clear benefit.", image: "phone app" },
      { layout: "grid", title: "What's new", items: [{ title: "Fast", text: "Short line" }, { title: "Simple", text: "Short line" }, { title: "Private", text: "Short line" }] }, { layout: "pricing", title: "Pricing", items: [{ title: "Basic", value: "Free", text: "Short line" }, { title: "Plus", value: "$5", text: "Short line" }, { title: "Pro", value: "$9", text: "Short line" }] }, { layout: "closing", title: "Available now" } ] },
    { id: "portfolio", name: "Portfolio", theme: "bricks", slides: [
      { layout: "title", title: "Your name", subtitle: "Designer · Maker" }, { layout: "gallery", title: "Selected work", images: ["poster design", "architecture", "illustration"] },
      { layout: "bleed", title: "Project one", subtitle: "What you made and why", image: "design studio" }, { layout: "closing", title: "Let's work together", subtitle: "you@email.com" } ] },
    { id: "club", name: "Club or event", theme: "candy", slides: [
      { layout: "title", title: "Event name", subtitle: "Date · Place", image: "party crowd" }, { layout: "agenda", title: "What's happening", bullets: ["Welcome", "Main event", "Food", "Wrap up"] }, { layout: "gallery", title: "Last time", images: ["friends group", "concert", "festival"] }, { layout: "closing", title: "See you there" } ] },
    { id: "lesson", name: "Lesson", theme: "solar", slides: [
      { layout: "title", title: "Today's lesson", subtitle: "Subject · Unit" }, { layout: "bullets", title: "Goals", bullets: ["Goal one", "Goal two", "Goal three"] }, { layout: "split", title: "Key idea", bullets: ["Explain it", "Example"], image: "classroom" }, { layout: "stats", title: "Quick facts", stats: [{ value: "1", label: "Fact" }, { value: "2", label: "Fact" }] }, { layout: "closing", title: "Exit ticket", subtitle: "One question" } ] },
    { id: "night", name: "Tech talk", theme: "dracula", slides: [
      { layout: "title", title: "Talk title", subtitle: "Your name" }, { layout: "big", title: "One idea you want people to remember." }, { layout: "compare", title: "Before and after", cols: ["", "After", "Before"], rows: [["Speed", "Fast", "Slow"], ["Setup", "1 step", "10 steps"]] }, { layout: "closing", title: "Questions?" } ] },
  ];
  S.SAMPLE = { layout: "title", title: "Big ideas", subtitle: "Cypher Slides" };

  // Library for the Elements and Text panels
  S.SHAPE_LIST = ["rect", "circle", "pill", "triangle", "diamond", "hexagon", "star", "burst", "heart", "arrow", "blob", "blob2", "arch", "wave", "ring", "cross", "bubble", "line"];
  S.GRADIENTS = ["linear-gradient(135deg,#ff8a3d,#ff4f7b)", "linear-gradient(135deg,#8f7bff,#3fe0d0)", "linear-gradient(135deg,#1fae74,#7be0b5)", "linear-gradient(135deg,#2563eb,#10b981)", "linear-gradient(135deg,#ff3df2,#22e5ff)", "linear-gradient(135deg,#f6d365,#fda085)", "linear-gradient(135deg,#0f2027,#2c5364)", "linear-gradient(135deg,#e0c3fc,#8ec5fc)", "linear-gradient(135deg,#ffc23d,#ff3d77)", "linear-gradient(160deg,#0a3d62,#38b6d8)", "radial-gradient(circle at 30% 30%,#ffffff,#c9d6ff)", "linear-gradient(135deg,#232526,#414345)"];
  S.SWATCHES = ["#ffffff", "#f5f0e6", "#e9f6ef", "#f3ecff", "#111827", "#0a0a0a", "#0b0d1f", "#163a7a", "#ff4f7b", "#ff8a3d", "#ffd400", "#1fae74", "#2563eb", "#8f7bff", "#ff3df2", "#22e5ff", "#e0632f", "#6b7280"];
  S.EMOJI = "✨ 🔥 🚀 💡 🎯 ⭐ ❤️ 👍 🎉 📈 💰 🌍 ⚡ 🧠 🏆 🌱 📚 🎨 🎵 ☕ 🍕 🐱 🌈 ☀️ 🌙 💬 ✅ ❌ 👀 🙌 💪 🤝 📌 🔒 🎁 🧩".split(" ");
  S.TEXT_PRESETS = [
    { label: "Add a heading", el: { html: "Add a heading", size: 72, weight: 800, font: "Geist", w: 760, h: 100, lh: 1.05, ls: -0.02 } },
    { label: "Add a subheading", el: { html: "Add a subheading", size: 40, weight: 600, font: "Geist", w: 620, h: 60 } },
    { label: "Add body text", el: { html: "Add a little bit of body text", size: 24, weight: 400, font: "Geist", w: 520, h: 70, lh: 1.45 } },
  ];
  S.COMBOS = [
    { t: "Editorial", a: { html: "The Future Is Kind", font: "Fraunces", size: 72, weight: 500, ls: -0.02 }, b: { html: "A short story about better tools", font: "Geist", size: 24 } },
    { t: "Neon", a: { html: "LEVEL UP", font: "Bahnschrift", size: 96, weight: 700, fx: "neon", fxColor: "#ff3df2" }, b: { html: "Tonight · 8 PM", font: "Geist Mono", size: 22 } },
    { t: "Loud", a: { html: "BIG NEWS", font: "Impact", size: 120, weight: 400, ls: 0.02 }, b: { html: "You're going to want to hear this", font: "Segoe UI", size: 26 } },
    { t: "Outline", a: { html: "BOLD MOVES", font: "Arial Black", size: 96, fx: "outline" }, b: { html: "Simple, strong, clear", font: "Geist", size: 24 } },
    { t: "Sunset", a: { html: "Golden Hour", font: "Fraunces", size: 88, weight: 600, fx: "gradient", grad: "linear-gradient(90deg,#ffc23d,#ff6a3d,#ff3d77)" }, b: { html: "Summer collection", font: "Geist", size: 24 } },
    { t: "Handwritten", a: { html: "Thank you!", font: "Segoe Script", size: 80 }, b: { html: "for being here", font: "Ink Free", size: 30 } },
    { t: "Highlight", a: { html: "Fact check", font: "Arial Black", size: 80, fx: "highlight", fxColor: "#ffd400" }, b: { html: "What the numbers really say", font: "Geist", size: 24 } },
    { t: "Echo", a: { html: "RETRO", font: "Segoe UI Black", size: 110, weight: 900, fx: "echo", fxColor: "#ff4f7b" }, b: { html: "Est. 1985", font: "Consolas", size: 24 } },
  ];
  S.ANIMS = ["none", "fade", "rise", "zoom", "pop", "slide", "drop", "blur", "spin"];
  S.TRANSITIONS = ["none", "fade", "slide", "zoom", "flip", "dissolve"];
})();
