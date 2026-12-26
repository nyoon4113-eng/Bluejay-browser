/* The Blue Jay window's host: what stands behind the interface (bj.js).

   bj.js talks to it through engine-bridge.js, with messages marked "up", and hears back with "down". It keeps
   the tabs, Spaces, settings and bookmarks, and asks the program (src/api.rs) to open and draw pages. A website is
   never loaded in this window: PRISM draws it and #bj-page shows the picture. */
(() => {
const $ = (id) => document.getElementById(id);
const ask = (call, body) => fetch("/api/" + call, body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null);
const windowDo = (what) => { try { window.ipc.postMessage(what); } catch { /* not in the real window */ } };
const NOT_YET = "That isn’t in this build yet";
const SEARCH = "https://www.bing.com/search?q=";
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const later = (fn, ms) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- talking to the interface ---------- */
const subs = new Set();
const down = (msg, to = window) => to.postMessage({ cy: true, dir: "down", ...msg }, location.origin === "null" ? "*" : location.origin);
const emit = (name, data) => { if (subs.has(name)) down({ type: "event", name, data }); };
const toast = (text) => emit("toast", text);

/* ---------- what is kept between runs ---------- */
let store = {};
const keep = later(() => ask("store", store), 400);
const settings = () => store.settings;
const DEFAULTS = {
  name: "", theme: "dark", look: {}, agents: false, uiScale: 1, pageZoom: 1, blocker: false,
  spaces: [{ id: "personal", name: "Home", color: "#2F6BFF" }, { id: "school", name: "School", color: "#FF5FB4" }, { id: "projects", name: "Projects", color: "#22D68A" }],
  pins: [{ name: "Wikipedia", url: "https://en.wikipedia.org" }, { name: "Hacker News", url: "https://news.ycombinator.com" }, { name: "Lobsters", url: "https://lobste.rs" }, { name: "Python", url: "https://www.python.org" }, { name: "Rust", url: "https://blog.rust-lang.org" }, { name: "PRISM", url: "https://github.com/nyoon4113-eng/PRISM-Browser-Engine" }],
};

/* ---------- tabs ---------- */
let tabs = [], active = 0, space = "personal", next = 1;
const lastIn = {};                       // Space -> the tab last shown in it
const tab = (id = active) => tabs.find((t) => t.id === +id);
const inSpace = (s = space) => tabs.filter((t) => t.space === s);
const zoom = () => Math.min(2, Math.max(0.5, +settings().pageZoom || 1));

/* An address, or words to search for. */
function resolve(q) {
  q = String(q || "").trim();
  const search = /^resource:\/\/cypherui\/search\.html\?q=(.*)$/.exec(q);
  if (search) return SEARCH + search[1];
  if (/^https?:\/\//i.test(q)) return q;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(q)) return "http://" + q;
  if (/^[^\s/]+\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(q)) return "https://" + q;
  return SEARCH + encodeURIComponent(q);
}
function load(t, q) {
  if (!t || !String(q || "").trim()) return;
  Object.assign(t, { url: resolve(q), title: hostOf(resolve(q)), loading: true, error: "", asleep: false, icon: "", pic: "", asked: resolve(q) }); sitePicture(t);
  ask("open", { tab: t.id, url: t.url }).then((r) => { if (r && r.error) toast(r.error); });
  push(); show();
}
function newTab(url, s = space) {
  const t = { id: next++, space: s, url: "", title: "New tab", scroll: 0, page: -1, change: -1, fields: [], pic: "" };
  tabs.push(t); choose(t); if (url) load(t, url);
  return t;
}
function choose(t) {
  if (!t) return;
  active = t.id; space = t.space; lastIn[space] = t.id;
  if (t.asleep) load(t, t.url);
  push(); show();
}
function closeTab(id) {
  const t = tab(id); if (!t) return;
  const list = inSpace(t.space), at = list.indexOf(t);
  if (list.length === 1) newTab("", t.space); else if (t.id === active) choose(list[at + 1] || list[at - 1]);
  tabs = tabs.filter((x) => x !== t); ask("close", { tab: t.id }); push();
}
function state() {
  return {
    tabs: tabs.map((t) => ({
      id: t.id, space: t.space, title: t.title || hostOf(t.url) || "New tab", url: t.url, favicon: t.url ? t.icon || "" : "icon.png",
      loading: !!t.loading, blocked: 0, trust: null, group: "", asleep: !!t.asleep, canBack: !!t.back, canForward: !!t.forward,
    })),
    activeId: active, activeSpace: space, totalBlocked: 0, plan: {}, vault: { exists: false, unlocked: false },
    focus: { on: false, until: 0, minutes: 25, sites: [] }, vpn: { state: "off" }, today: 0, week: [0, 0, 0, 0, 0, 0, 0].map((n) => ({ n })),
  };
}
let sent = "", queued = false;
function push() {
  if (queued) return; queued = true;
  queueMicrotask(() => {
    queued = false; const s = state(), k = JSON.stringify(s);
    if (k === sent || !subs.has("state")) return;
    sent = k; emit("state", s); pill();
    store.session = { tabs: tabs.map((t) => ({ space: t.space, url: t.url, title: t.title, on: t.id === active })) }; keep();
  });
}

/* News from the program, for as long as the window is open. */
async function listen() {
  for (let count = 0; ;) {
    const news = await ask("news?count=" + count);
    if (!news) { await new Promise((r) => setTimeout(r, 500)); continue; }
    count = news.count;
    for (const n of news.tabs) heard(n);
    for (const url of news.links) { const t = newTab(url); t.behind = true; }
    push();
  }
}
function heard(n) {
  const t = tab(n.id); if (!t || !n.url) return;               // no address yet: its page is only starting
  const was = { loading: t.loading, page: t.page, change: t.change, error: t.error, jumps: t.jumps };
  Object.assign(t, { url: n.url, loading: n.loading, error: n.error, back: n.back, forward: n.forward, page: n.page, change: n.change, height: n.height, fields: n.fields, hover: n.hover, jumps: n.jumps });
  if (!n.loading || n.page !== was.page) t.title = n.title || hostOf(n.url);
  if (n.loading && !was.loading && n.url !== t.asked) { t.asked = n.url; t.pic = ""; sitePicture(t); }
  if (n.page !== was.page) { t.icon = ""; iconOf(t); if (!n.error) remember(t); }
  if (was.loading && !n.loading && !n.error) jay.remember(t);
  if (n.jumps !== was.jumps) { t.scroll = t.goal = n.jump; }
  if (t.id !== active) return;
  page.classList.toggle("loading", n.loading);
  if (n.error !== was.error || n.page !== was.page) show();
  if (n.change !== was.change || n.jumps !== was.jumps) wake();
  canvas.style.cursor = n.hover ? "pointer" : ""; under.textContent = n.hover || ""; under.classList.toggle("on", !!n.hover);
}
/* A site's own icon, once it is known to load. */
const icons = {};
function iconOf(t) {
  const h = hostOf(t.url); if (!h) return;
  const src = new URL("/api/icon?of=" + encodeURIComponent(t.url), location.href).href;
  icons[h] = icons[h] || new Promise((done) => { const i = new Image(); i.onload = () => done(src); i.onerror = () => done(""); i.src = src; });
  icons[h].then((s) => { if (hostOf(t.url) === h && t.icon !== s) { t.icon = s; push(); } });
}
function remember(t) {
  store.history = [{ url: t.url, title: t.title, host: hostOf(t.url), at: Date.now() }, ...(store.history || []).filter((x) => x.url !== t.url)].slice(0, 400); keep();
}

/* ---------- the page box ---------- */
const page = document.createElement("div"); page.id = "bj-page";
page.innerHTML = '<canvas tabindex="0" aria-label="Web page"></canvas><div class="boxes"></div><i class="bar"></i><iframe title="Blue Jay page"></iframe><div class="load"></div><div class="under"></div>';
$("content").after(page);
const canvas = page.querySelector("canvas"), boxes = page.querySelector(".boxes"), own = page.querySelector("iframe"), bar = page.querySelector(".bar"), under = page.querySelector(".under");
const paint = canvas.getContext("2d", { willReadFrequently: true });
let box = { w: 0, h: 0 };
function layout(r) {
  if (!r || !(r.width > 0)) return;
  Object.assign(page.style, { left: r.x - 1 + "px", top: r.y - 1 + "px", width: r.width + 2 + "px", height: r.height + 2 + "px" });
  const w = Math.round(r.width + 2), h = Math.round(r.height + 2);
  if (w !== box.w || h !== box.h) { box = { w, h }; sizes(); }
  pill();
}
function sizes() { if (box.w) ask("size", { w: box.w / zoom(), h: box.h / zoom() }); wake(); }

/* Shows the open tab: a website as PRISM's picture, Blue Jay's own pages in a frame. */
let ownAt = "";
function show() {
  const t = tab(); if (!t) return;
  const at = t.error ? "error.html?u=" + encodeURIComponent(t.url) + "&desc=" + why(t.error) : t.url ? "" : "newtab.html?" + t.id;
  page.classList.toggle("own", !!at); page.classList.toggle("loading", !!t.loading);
  if (at && at !== ownAt) own.src = at; else if (!at && ownAt) own.src = "about:blank";
  if (at !== ownAt) ownAt = at;
  if (!at) { shown = ""; if (t.page < 1) paint.clearRect(0, 0, canvas.width, canvas.height); wake(); }
  pill();
}
function why(e) {
  if (/crash/i.test(e)) return "ERR_FAILED";
  if (/resolve|dns|lookup|not known|no such host|host not found/i.test(e)) return "ERR_NAME_NOT_RESOLVED";
  if (/time/i.test(e)) return "ERR_CONNECTION_TIMED_OUT";
  if (/cert|tls|ssl/i.test(e)) return "ERR_CERT_INVALID";
  if (/refused/i.test(e)) return "ERR_CONNECTION_REFUSED";
  return "ERR_FAILED";
}

/* Frames: one is asked for at a time, and only while something changes. */
let awake = false, stale = false, shown = "", last = 0;
function wake() { stale = true; if (!awake) { awake = true; requestAnimationFrame(frame); } }
async function frame(now) {
  const t = tab(), step = Math.min(64, now - last); last = now;
  if (!t || !t.url || t.error || t.page < 1 || !box.w) { awake = false; return; }
  const z = zoom(), most = Math.max(0, (t.height || 0) - box.h / z);
  t.goal = Math.min(most, Math.max(0, t.goal ?? t.scroll));
  const left = t.goal - t.scroll;
  t.scroll = still || Math.abs(left) < 0.5 ? t.goal : t.scroll + left * (1 - Math.exp(-step / 60));
  const d = devicePixelRatio || 1, w = Math.round(box.w * d), h = Math.round(box.h * d);
  const key = [t.id, t.page, t.change, t.scroll, w, h, z].join();
  let moving = false; stale = false;
  if (key !== shown || t.moving) {
    try {
      const r = await fetch(`/api/frame?tab=${t.id}&w=${w}&h=${h}&scale=${d * z}&scroll=${t.scroll}`);
      if (!r.ok) throw new Error(await r.text());
      const [fw, fh, m] = r.headers.get("x-frame").split(",").map(Number), px = new Uint8ClampedArray(await r.arrayBuffer());
      moving = t.moving = !!m;
      if (t.id === active) {
        if (canvas.width !== fw || canvas.height !== fh) { canvas.width = fw; canvas.height = fh; }
        paint.putImageData(new ImageData(px, fw, fh), 0, 0); shown = key; page.classList.remove("blank");
        placeBoxes(t, z); const part = box.h / z / Math.max(1, t.height);
        bar.style.cssText = part < 1 ? `height:${Math.max(6, part * 100)}%;top:${(t.scroll / Math.max(1, most)) * (100 - Math.max(6, part * 100))}%` : "display:none";
        picture(t);
      }
    } catch (e) { console.error("frame:", e); awake = false; toast("PRISM could not draw this page"); return; }
  }
  if (stale || moving || t.scroll !== t.goal || t.id !== active) requestAnimationFrame(frame); else awake = false;
}
/* Small pictures of the tabs, for the sidebar and the canvas. */
const picture = later(() => { const t = tab(); if (t && shown.startsWith(t.id + ",")) { snap(t); emit("pics", 1); } }, 120);
/* A page PRISM draws blank keeps the site's own picture instead. */
function snap(t) { t.pic = blank() ? "" : shrink(); }
function blank() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 48; const g = c.getContext("2d"); g.drawImage(canvas, 0, 0, 64, 48);
  const d = g.getImageData(0, 0, 64, 48).data; for (let i = 4; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 24) return false; return true;
}
/* The picture a site gives for links to it, to show at once while the page itself is still on its way. */
const given = {};
function sitePicture(t) {
  const u = t.url; t.site = "";
  given[u] = given[u] || new Promise((done) => {
    const i = new Image(); i.onerror = () => done("");
    i.onload = () => { const c = document.createElement("canvas"); c.width = 640; c.height = 474; const k = Math.max(640 / i.width, 474 / i.height), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 640, 474); g.drawImage(i, (640 - i.width * k) / 2, (474 - i.height * k) / 2, i.width * k, i.height * k); done(c.toDataURL("image/jpeg", 0.85)); };
    i.src = "/api/preview?of=" + encodeURIComponent(u);
  });
  given[u].then((p) => { if (p && t.url && t.asked === u) { t.site = p; emit("pics", 1); } });
}
function shrink() {
  const c = document.createElement("canvas"); c.width = 640; c.height = Math.round((640 * canvas.height) / canvas.width);
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.82);
}
const light = () => document.documentElement.classList.contains("lm");
function newTabPicture() {
  const day = new Date().toLocaleDateString("en-US", { weekday: "long" }), [bg, ink, card, line] = light() ? ["#f7f7fa", "#1d1d1f", "#fff", "#dcdce2"] : ["#17171a", "#f2f2f4", "#242428", "#3a3a40"];
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1134 840" width="1134" height="840"><rect width="1134" height="840" fill="${bg}"/><text x="567" y="160" text-anchor="middle" font-family="Georgia,serif" font-size="82" fill="${ink}">${day}</text><rect x="320" y="258" width="494" height="148" rx="22" fill="${card}" stroke="${line}"/><text x="358" y="355" font-family="Georgia,serif" font-size="26" fill="${ink}">Good to see you.</text><rect x="320" y="481" width="494" height="46" rx="23" fill="${card}" stroke="${line}"/><rect x="731" y="485" width="79" height="38" rx="19" fill="#0a84ff"/></svg>`);
}

/* Text boxes: PRISM says where they are and draws their frames, these hold the words. */
function placeBoxes(t, z) {
  const have = new Map([...boxes.children].map((e) => [e.dataset.k, e])), used = new Set();
  for (const f of t.fields || []) {
    const k = [t.id, t.page, f.node].join(), y = (f.rect[1] - t.scroll) * z; let e = have.get(k); used.add(k);
    if (!e) {
      const area = f.kind === "textarea"; e = document.createElement(area ? "textarea" : "input");
      if (!area) e.type = f.kind === "password" ? "password" : "text";
      e.dataset.k = k; e.autocomplete = "off"; e.spellcheck = false; e.placeholder = f.hint; e.value = f.value; e.setAttribute("aria-label", f.hint || "Text box");
      const tell = later(() => ask("type", { tab: t.id, node: f.node, text: e.value }), 120);
      e.addEventListener("input", tell);
      e.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !area) { ev.preventDefault(); ask("send", { tab: t.id, node: f.node, text: e.value }); } });
      boxes.append(e);
    } else if (document.activeElement !== e && e.value !== f.value) e.value = f.value;
    const [x, , w, h] = f.rect;
    Object.assign(e.style, { left: x * z + "px", top: y + "px", width: w * z + "px", height: h * z + "px", paddingLeft: Math.max(f.pad[0], 3) * z + "px", paddingRight: Math.max(f.pad[1], 3) * z + "px", fontSize: Math.min(16, Math.max(11, h * 0.5)) * z + "px" });
    const at = (n, m) => Math.min(m - 1, Math.max(0, Math.round(n * (devicePixelRatio || 1)))), p = paint.getImageData(at((x + w / 2) * z, canvas.width), at(y + (h * z) / 2, canvas.height), 1, 1).data;
    if (y > -h && y < box.h) e.style.color = e.style.caretColor = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11 < 128 ? "#fff" : "#111";
  }
  for (const [k, e] of have) if (!used.has(k)) e.remove();
}

/* Mouse and keys on a page. */
const spot = (e) => { const r = canvas.getBoundingClientRect(); return { tab: active, x: (e.clientX - r.left) / zoom(), y: (e.clientY - r.top) / zoom() + tab().scroll, scroll: tab().scroll }; };
canvas.addEventListener("click", (e) => { canvas.focus({ preventScroll: true }); ask("click", { ...spot(e), new: e.ctrlKey || e.metaKey }); });
canvas.addEventListener("auxclick", (e) => { if (e.button === 1) { e.preventDefault(); ask("click", { ...spot(e), new: true }); } });
let moved = 0;
canvas.addEventListener("mousemove", (e) => { const n = performance.now(); if (n - moved > 60) { moved = n; ask("hover", spot(e)); } });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
const scrollBy = (dy) => { const t = tab(); if (t && t.url) { t.goal = (t.goal ?? t.scroll) + dy; wake(); } };
page.addEventListener("wheel", (e) => {
  if (page.classList.contains("own")) return; e.preventDefault();
  if (e.ctrlKey) return;
  scrollBy((e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * box.h : e.deltaY) / zoom());
}, { passive: false });
canvas.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const far = (box.h / zoom()) * 0.9, by = { ArrowDown: 48, ArrowUp: -48, PageDown: far, PageUp: -far, " ": e.shiftKey ? -far : far, Home: -1e9, End: 1e9 }[e.key];
  if (by) { e.preventDefault(); scrollBy(by); }
});
document.addEventListener("visibilitychange", wake);

/* ---------- Blue Jay's own pages (new tab, error), in the frame ---------- */
const pageCalls = {
  info: () => ({ name: settings().name, tabCount: tabs.filter((t) => t.url).length, spaces: settings().spaces.map((s) => ({ ...s, tabs: inSpace(s.id).length })) }),
  go: (q) => load(tab(), q),
  switchSpace: (id) => switchSpace(id),
  allowRisky: () => ({ error: "PRISM won’t open this address" }),
};
own.addEventListener("load", () => {
  const w = own.contentWindow, d = own.contentDocument; if (!d || !ownAt) return;
  w.addEventListener("message", (e) => {
    const m = e.data; if (e.source !== w || !m || !m.cy || m.dir !== "up" || m.type !== "call") return;
    const f = Object.hasOwn(pageCalls, m.method) ? pageCalls[m.method] : null, v = f ? f(...(m.args || [])) : null;
    if (m.id) down({ type: "reply", id: m.id, value: v ?? null }, w);
  });
  d.addEventListener("keydown", keys, true);
  d.addEventListener("pointerdown", () => page.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), true);
  d.addEventListener("click", (e) => {
    const b = e.target.closest("[data-soon]"); if (!b) return;
    e.stopImmediatePropagation(); if (/apps/i.test(b.textContent)) $("hbApps").click(); else emit("openDisk", 1);
  }, true);
  tint();
});
/* The pages follow the system's light or dark; this makes them follow Blue Jay's. */
function tint() {
  const d = own.contentDocument; if (!d) return;
  for (const s of d.styleSheets) { try { for (const r of s.cssRules) if (r.media && (r.bjTint || /prefers-color-scheme/.test(r.conditionText))) { r.bjTint = true; r.media.mediaText = light() ? "all" : "not all"; } } catch { /* a sheet still loading */ } }
}

/* ---------- the glass over the page: address, menu, Canvas, window buttons ---------- */
const top = document.createElement("div"); top.id = "bj-top";
top.innerHTML = `<div id="bj-url" class="off" role="button" tabindex="0" aria-label="Page address. Click to edit."><b></b><span></span><i class="keep" role="button" aria-label="Save to bookmarks" title="Save to bookmarks"><svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg></i></div>
<div id="bj-tools" class="off"><button class="m" aria-label="Blue Jay menu" title="Blue Jay menu"><svg viewBox="0 0 16 16" fill="currentColor"><circle cx="3" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="13" cy="8" r="1.5"/></svg></button><button class="c" aria-label="Zoom out to the canvas" title="Canvas"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="1.5" width="5" height="5" rx="1.2"/><rect x="9.5" y="1.5" width="5" height="5" rx="1.2"/><rect x="1.5" y="9.5" width="5" height="5" rx="1.2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.2"/></svg>Canvas</button></div>`;
page.after(top);
const url = $("bj-url"), tools = $("bj-tools");
url.onclick = (e) => { if (e.target.closest(".keep")) emit("hostBtn", "star"); else emit("focusAddress"); };
url.onkeydown = (e) => { if (e.key === "Enter") emit("focusAddress"); };
tools.querySelector(".m").onclick = (e) => { e.stopPropagation(); emit("hostBtn", "menu"); };
tools.querySelector(".c").onclick = (e) => { e.stopPropagation(); emit("hostBtn", "canvas"); };
function pill() {
  const t = tab(), web = t && t.url; url.classList.toggle("off", !web); if (!web) return;
  let host = t.url, rest = ""; try { const u = new URL(t.url); host = u.host.replace(/^www\./, ""); rest = (u.pathname === "/" ? "" : u.pathname) + u.search; } catch { /* shown as it is */ }
  const k = host + rest; if (url.dataset.k !== k) { url.dataset.k = k; url.querySelector("b").textContent = host; url.querySelector("span").textContent = rest; }
  // In the middle, as wide as the design; where the window is narrow, whatever fits before the buttons.
  const r = page.getBoundingClientRect(), left = r.left + 16, end = tools.getBoundingClientRect().left - 14, w = Math.max(90, Math.min(368, end - left)), mid = Math.min(r.left + r.width / 2, end - w / 2);
  url.style.left = mid + "px"; url.style.width = w + "px";
}
const buttons = document.createElement("div"); buttons.id = "bj-win";
buttons.innerHTML = [["min", "Minimize", '<path d="M1.5 8h7"/>'], ["max", "Maximize", '<rect x="1.5" y="1.5" width="7" height="7"/>'], ["close", "Close", '<path d="M1.5 1.5l7 7M8.5 1.5l-7 7"/>']]
  .map(([k, n, p]) => `<button data-w="${k}" aria-label="${n}" title="${n}"><svg viewBox="0 0 10 10">${p}</svg></button>`).join("");
buttons.onclick = (e) => { const b = e.target.closest("[data-w]"); if (b) windowDo(b.dataset.w); };
document.body.append(buttons);
/* The strips the window is dragged by, and its edges. */
const strips = document.createElement("div"); strips.id = "bj-drag"; $("stage").append(strips);
function dragRects(list) {
  strips.replaceChildren(...[{ x: 0, y: 0, width: innerWidth - 100, height: 28 }, ...(Array.isArray(list) ? list : []).filter((r) => r.y < 28)].slice(0, 40).map((r) => {
    const e = document.createElement("i"); Object.assign(e.style, { left: r.x + "px", top: r.y + "px", width: r.width + "px", height: Math.min(28, r.height) + "px" }); return e;
  }));
}
strips.onmousedown = (e) => { if (e.button === 0) windowDo(e.detail === 2 ? "max" : "drag"); };
for (const k of ["n", "s", "e", "w", "ne", "nw", "se", "sw"]) { const e = document.createElement("i"); e.className = "bj-edge to-" + k; e.onmousedown = (ev) => { if (ev.button === 0) windowDo("edge-" + k); }; document.body.append(e); }

/* ---------- what the interface can ask for ---------- */
function switchSpace(id) {
  if (!settings().spaces.some((s) => s.id === id)) return;
  space = id; const list = inSpace(), t = list.find((x) => x.id === lastIn[id]) || list[list.length - 1];
  if (t) choose(t); else newTab("", id);
}
function look() {
  const m = settings().theme || (settings().look || {}).mode || "dark", on = m === "light" || (m === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.toggleAttribute("bj-light", on);
}
const bookmarks = () => store.bookmarks || (store.bookmarks = []);
/* The focus radio. Its card shows only while it plays, and for a moment after a pause. */
const radio = new Audio(); let station = "", hush = 0;
const music = () => { clearTimeout(hush); document.documentElement.classList.toggle("bj-music", !!station); if (station && radio.paused) hush = setTimeout(() => { station = ""; music(); }, 6000); };
radio.addEventListener("play", music); radio.addEventListener("pause", music);
{
  const b = document.createElement("button"); b.className = "gear"; b.id = "bj-note"; b.title = "Focus radio"; b.setAttribute("aria-label", "Play the focus radio");
  b.innerHTML = '<svg width="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.2V3.4l7-1.4v8.6"/><circle cx="4.2" cy="12.2" r="1.8"/><circle cx="11.2" cy="10.6" r="1.8"/></svg>';
  b.onclick = (e) => { e.stopPropagation(); if (station && !radio.paused) radio.pause(); else calls.beatsRadio("https://ice1.somafm.com/groovesalad-128-mp3", "Groove Salad"); };
  $("gear").before(b);
}
const calls = {
  getSettings: () => settings(),
  saveSettings: (p) => {
    const z = zoom(); store.settings = { ...settings(), ...(p || {}) }; keep(); look(); if (zoom() !== z) sizes();
    emit("settings", settings()); return settings();
  },
  layout, dragRects, overlay: () => {}, splashDone: () => {}, pageSnapshot: () => null,
  topButtons: (o) => { tools.classList.toggle("off", !(o && o.tools)); url.classList.toggle("hid", !(o && o.pill)); url.querySelector(".keep").classList.toggle("on", !!(o && o.star)); pill(); },
  navigate: (q) => load(tab(), q), openHere: (u) => load(tab(), u), bmOpen: (u, n) => { if (n) newTab(u); else load(tab(), u); },
  newTab: (u) => { newTab(u); }, closeTab, activate: (id) => choose(tab(id)), switchSpace,
  back: () => ask("back", { tab: active }), forward: () => ask("forward", { tab: active }),
  reload: () => { const t = tab(); if (t.error) load(t, t.url); else ask("reload", { tab: active }); },
  focusPage: () => canvas.focus({ preventScroll: true }),
  sleepTab: (id) => { const t = tab(id); if (t && t.url && t.id !== active) { t.asleep = true; ask("close", { tab: t.id }); push(); } },
  moveTab: (id, s) => { const t = tab(id); if (!t || t.space === s) return; const from = t.space; t.space = s; if (!inSpace(from).length) { const a = active; newTab("", from); active = a; } space = tab().space; push(); show(); },
  currentTabs: () => state().tabs,
  tabPics: (ids) => { const t = tab(); if (t && shown.startsWith(t.id + ",")) snap(t); return Object.fromEntries((ids || []).map((id) => [id, tab(id)]).filter(([, x]) => x).map(([id, x]) => [id, x.url ? x.pic || x.site : newTabPicture()]).filter(([, p]) => p)); },
  bmList: () => ({ items: bookmarks(), current: null }),
  bmHas: (u) => ({ can: /^https?:/.test(u || ""), on: bookmarks().some((b) => b.url === u) }),
  bmAdd: () => { const t = tab(); if (!t || !t.url) return { error: "Open a website first" }; bookmarks().unshift({ url: t.url, title: t.title, host: hostOf(t.url) }); keep(); return { ok: true }; },
  bmRemove: (u) => { store.bookmarks = bookmarks().filter((b) => b.url !== u); keep(); return { ok: true }; },
  barData: () => ({ top: [], recent: (store.history || []).slice(0, 40), archived: [], shot: null }),
  deviceInfo: () => ({ memGB: navigator.deviceMemory || 0, cores: navigator.hardwareConcurrency || 0, mode: "auto", detected: "balanced", tier: "balanced" }),
  extList: () => [], welcomeCloudStatus: () => ({ exists: false }),
  mediaNow: () => (station ? { id: 1, title: station, artist: "Beats · Chill focus radio", playing: !radio.paused } : null),
  mediaCmd: () => { if (radio.paused) radio.play().catch(() => {}); else radio.pause(); },
  beatsRadio: (u, name) => { if (!/^https:\/\/ice1\.somafm\.com\//.test(u)) return; radio.src = u; station = name; music(); radio.play().catch(() => { station = ""; music(); toast("The radio could not start"); }); },
  snipShot: () => (tab().url && canvas.width ? { data: canvas.toDataURL("image/png") } : { error: "Open a website first" }),
  aiChat: (m) => jay.chat(m), agentOk: (id, ok) => jay.answer(id, ok), agentStop: () => jay.stop(),
};
const jay = window.bjJay({
  ask, tab, tabs: () => tabs, spaces: () => settings().spaces, store: () => store, keep, emit, load, newTab, zoom, page, calls,
  scrollTo: (y) => { const t = tab(); if (t) { t.goal = Math.max(0, y); wake(); } },
  music: (on) => { if (on) calls.beatsRadio("https://ice1.somafm.com/groovesalad-128-mp3", "Groove Salad"); else radio.pause(); },
  theme: (mode) => { calls.saveSettings({ theme: mode, look: { ...settings().look, mode } }); },
});
addEventListener("message", async (e) => {
  const m = e.data; if (e.source !== window || !m || !m.cy || m.dir !== "up") return;
  if (m.type === "sub") { subs.add(m.name); if (m.name === "state") { sent = ""; push(); } if (m.name === "settings") down({ type: "event", name: "settings", data: settings() }); return; }
  if (m.type !== "call") return;
  const v = Object.hasOwn(calls, m.method) ? await calls[m.method](...(Array.isArray(m.args) ? m.args : [])) : { error: NOT_YET };
  if (m.id) down({ type: "reply", id: m.id, value: v === undefined ? null : v });
});

/* ---------- keys ---------- */
function cycle(by) { const l = inSpace(); choose(l[(l.indexOf(tab()) + by + l.length) % l.length]); }
function keys(e) {
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(); let f = null;
  if (c && !e.shiftKey && !e.altKey) f = { l: () => emit("focusAddress"), k: () => emit("openBar"), e: () => emit("openBar"), t: () => newTab(), w: () => closeTab(active), b: () => emit("openDisk", 1), r: calls.reload, d: () => { const r = calls.bmAdd(); toast(r.error || "Bookmarked"); emit("bmChanged", 1); } }[k];
  if (c && e.shiftKey) f = { a: () => emit("toggleAI", 1), s: () => emit("snip", 1), r: calls.reload }[k] || f;
  if (c && k === "tab") f = () => cycle(e.shiftKey ? -1 : 1);
  if (c && /^[1-9]$/.test(k)) f = () => choose(k === "9" ? inSpace().pop() : inSpace()[+k - 1]);
  if (e.altKey && k === "arrowleft") f = calls.back;
  if (e.altKey && k === "arrowright") f = calls.forward;
  if (k === "f5") f = calls.reload;
  if (f) { e.preventDefault(); e.stopPropagation(); f(); }
}
addEventListener("keydown", keys, true);
new MutationObserver(tint).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
addEventListener("resize", () => { pill(); wake(); });
matchMedia("(prefers-color-scheme: light)").addEventListener("change", look);

/* ---------- start: the tabs from last time, asleep until they are opened ---------- */
window.bjReady = ask("store").then((s) => {
  store = s && typeof s === "object" ? s : {};
  store.settings = { ...DEFAULTS, ...(store.settings || {}) };
  const ok = new Set(settings().spaces.map((x) => x.id)); let on = null;
  for (const o of ((store.session || {}).tabs || []).filter((x) => ok.has(x.space))) {
    const t = { id: next++, space: o.space, url: String(o.url || ""), title: String(o.title || "New tab"), scroll: 0, page: -1, change: -1, fields: [], pic: "", asleep: !!o.url };
    tabs.push(t); if (o.on) on = t;
  }
  look(); if (tabs.length) choose(on || tabs[0]); else newTab("", settings().spaces[0].id);
  for (const t of tabs) if (t.url) { iconOf(t); if (t.asleep) { t.asked = t.url; sitePicture(t); } }
  listen();
});
window.bjHost = { tab, tabs: () => tabs, load, newTab, state, store: () => store };
})();
