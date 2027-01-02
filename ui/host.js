/* The Blue Jay window's host: what stands behind the interface (bj.js).

   bj.js talks to it through engine-bridge.js, with messages marked "up", and hears back with "down". It keeps
   the tabs, Spaces, settings and bookmarks, and asks the program (src/api.rs) to open and draw pages. A website is
   never loaded in this window: PRISM draws it and #bj-page shows the picture. */
(() => {
const $ = (id) => document.getElementById(id);
const ask = (call, body) => fetch("/api/" + call, body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null);
const windowDo = (what) => { try { window.ipc.postMessage(what); } catch { /* not in the real window */ } };
const NOT_YET = "That isn’t in this build yet";
const SEARCH = "bluejay://search?q=", isOwn = (u) => /^bluejay:/.test(u || "");       // Blue Jay's own search page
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
  name: "", theme: "dark", look: {}, agents: false, uiScale: 1, pageZoom: 1, blocker: true, disguise: false, vpn: false,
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
  if (/^https?:\/\//i.test(q) || isOwn(q)) return q;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(q)) return "http://" + q;
  if (/^[^\s/]+\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(q)) return "https://" + q;
  return SEARCH + encodeURIComponent(q);
}
function load(t, q) {
  if (!t || !String(q || "").trim()) return;
  Object.assign(t, { url: resolve(q), title: nameOf(resolve(q)), loading: true, error: "", asleep: false, icon: "", asked: resolve(q) }); newPicture(t); sitePicture(t);
  ask("open", { tab: t.id, url: t.url }).then((r) => { if (r && r.error) toast(r.error); });
  push(); show();
}
/* What to call a page that has not said its name. */
function nameOf(u) { if (!isOwn(u)) return hostOf(u); try { const x = new URL(u), n = x.hostname; return x.searchParams.get("q") || n[0].toUpperCase() + n.slice(1); } catch { return "Blue Jay"; } }
function newTab(url, s = space) {
  const t = { id: next++, space: s, url: "", title: "New tab", scroll: 0, page: -1, change: -1, fields: [], pic: "", site: "" };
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
  tabs = tabs.filter((x) => x !== t); dropSheet(t); dropFrame(t); newPicture(t); ask("close", { tab: t.id }); push();
}
function state() {
  return {
    tabs: tabs.map((t) => ({
      id: t.id, space: t.space, title: t.title || nameOf(t.url) || "New tab", url: t.url, favicon: t.url && !isOwn(t.url) ? t.icon || "" : "icon.png",
      loading: !!t.loading, blocked: 0, trust: null, group: "", asleep: !!t.asleep, canBack: !!t.back, canForward: !!t.forward,
    })),
    activeId: active, activeSpace: space, totalBlocked: shield.barred || 0, plan: {}, vault: { exists: false, unlocked: false },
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
    count = news.count; if (news.born !== born) reborn(news.born); for (const f of news.files) got(f);
    shielded(news.shield); for (const n of news.tabs) heard(n);
    for (const url of news.links) { const t = newTab(url); t.behind = true; }
    push();
  }
}
/* The program that runs pages stopped and is a new one now, with no pages in it: the one in front says so, the others
   open again when they are chosen. */
let born = 0;
function reborn(n) {
  const first = !born; born = n; if (first) return;
  taken.clear();
  for (const t of tabs) { if (!t.url || t.asleep) continue; t.page = t.change = -1; t.loading = false; if (t.id === active) t.error = "This page stopped working. Reload to open it again."; else { t.asleep = true; t.jump = t.scroll; dropSheet(t); } }
  show();
}
/* A file a website gave goes into the Downloads folder. */
const taken = new Set();
async function got(f) {
  if (taken.has(f.n)) return; taken.add(f.n);
  const r = await fetch("/api/keep?" + new URLSearchParams({ n: f.n, name: f.name }), { method: "POST" }), path = await r.text();
  if (!r.ok) { toast(path); return; }
  const name = path.split(/[\\/]/).pop(); (store.downloads ||= []).unshift({ name, path, size: f.size, host: hostOf(f.from), at: Date.now() }); store.downloads.length = Math.min(store.downloads.length, 200); keep();
  toast(`Saved “${name}” to your Downloads folder`);
}
/* Words on the page: every place they are at gets a mark, and one of them is the one looked at. */
let looked = { words: "", places: [], at: 0 };
async function find(words) {
  const t = tab(); looked = { words, places: [], at: 0, tab: t?.id, change: t?.change };
  const mine = looked; if (words && canFind()) mine.places = (await ask("find", { tab: t.id, words })) || [];
  if (mine === looked) marks(); return mine.places.length;
}
const canFind = () => { const t = tab(); return !!(t && t.url && !isOwn(t.url) && !t.error); };
function marks() {
  document.querySelectorAll("#bj-page .finds").forEach((e) => e.remove());
  const s = shown, z = zoom(); if (!s || s.t.id !== looked.tab || !looked.places.length) return;
  const on = document.createElement("div"); on.className = "finds";
  const joined = (boxes) => boxes.reduce((l, [x, y, w, h]) => { const p = l.at(-1); if (p && Math.abs(p[1] - y) < 2 && x >= p[0] && x - p[0] - p[2] < h) p[2] = x + w - p[0]; else l.push([x, y, w, h]); return l; }, []);
  looked.places.forEach((boxes, i) => { for (const [x, y, w, h] of joined(boxes)) { const m = document.createElement("i"); m.style.cssText = `left:${x * z}px;top:${y * z}px;width:${w * z}px;height:${h * z}px`; if (i === looked.at) m.className = "at"; on.append(m); } });
  s.long.append(on);
}
function findShow(i) {
  looked.at = i; marks(); const s = shown, b = looked.places[i]?.[0]; if (!s || !b) return;
  const y = b[1] * zoom(), top = s.el.scrollTop, high = s.el.clientHeight; if (y < top + 60 || y > top + high - 80) s.el.scrollTo({ top: Math.max(0, y - high / 3), behavior: still ? "auto" : "smooth" });
}
/* The page changed under the marks: look again, but stay at the same place. */
const findAgain = later(async () => { const { words, at } = looked; if (words && (await find(words))) { looked.at = Math.min(at, looked.places.length - 1); marks(); } }, 500);
/* The private network: a shield by the address, and a word when it changes. */
let shield = { private: "off", barred: 0 };
function shielded(s) {
  if (!s) return; const was = shield; shield = s;
  if (s.private !== was.private) {
    if (s.private === "on") { toast("Private network is on. Sites can’t see where you are."); for (const t of tabs) if (t.error && t.url) load(t, t.url); }
    if (s.private === "failed") toast("The private network could not connect. Pages stay closed until it does, or you turn it off.");
    document.documentElement.classList.toggle("bj-private", s.private === "on"); document.documentElement.classList.toggle("bj-connecting", s.private === "starting");
  }
  const text = s.private === "starting" ? `Private network: connecting, ${s.more || 0}%` : s.private === "failed" ? "Private network: not working" : s.private === "on" ? "Private network is on" : "Private network is off";
  document.querySelectorAll("[data-vpnsay]").forEach((e) => { e.textContent = text; }); url.querySelector(".safe").title = text + (settings().disguise ? ". Mask is on" : "");
  url.classList.toggle("shown", s.private !== "off" || !!settings().disguise);
}
/* The page of a link the mouse rests on is asked for, so that it is there when it is clicked. */
let resting = 0, rest = "";
function soon(url) { if (url === rest) return; rest = url; clearTimeout(resting); if (url && !settings().disguise) resting = setTimeout(() => ask("soon", { url }), 80); }
function heard(n) {
  const t = tab(n.id); if (!t || !n.url) return;               // no address yet: its page is only starting
  const was = { loading: t.loading, page: t.page, change: t.change, error: t.error, jumps: t.jumps };
  Object.assign(t, { url: n.url, loading: n.loading, error: n.error, back: n.back, forward: n.forward, page: n.page, change: n.change, height: n.height, over: n.over, fields: n.fields, hover: n.hover, jumps: n.jumps });
  if (!n.loading || n.page !== was.page) t.title = n.title || nameOf(n.url);
  if (n.loading && !was.loading && n.url !== t.asked) { t.asked = n.url; newPicture(t); sitePicture(t); }
  const own = isOwn(n.url);
  if (n.page !== was.page) { t.icon = ""; if (!own) iconOf(t); if (!n.error && !own) remember(t); }
  if (was.loading && !n.loading && !n.error && !own && !settings().disguise) jay.remember(t);
  if (t.id === active) soon(n.hover);
  if (n.jumps !== was.jumps) { t.jump = n.jump; if (t.sheet) t.sheet.to = n.jump; }
  if (n.says[0] !== (t.said || 0)) { t.said = n.says[0]; if (t.id === active) toast(n.says[1]); }
  if (n.copies[0] !== (t.copied || 0)) { t.copied = n.copies[0]; if (t.id === active) navigator.clipboard.writeText(n.copies[1]).catch(() => {}); }
  if (n.focus[0] !== (t.focused || 0)) { t.focused = n.focus[0]; t.wantsFocus = t.id === active ? n.focus[1] : null; if (t.sheet) placeBoxes(t.sheet, zoom()); }
  if (t.id !== active) { if (!n.loading && (was.loading || n.change !== was.change)) snapSoon(t); return; }
  page.classList.toggle("loading", n.loading);
  if (n.error !== was.error || n.page !== was.page) show();
  if (looked.words && n.change !== was.change) findAgain();
  if (n.change !== was.change || n.jumps !== was.jumps || n.loading !== was.loading) wake();
  const s = t.sheet; if (s) s.el.style.cursor = n.hover ? "pointer" : ""; under.textContent = n.hover || ""; under.classList.toggle("on", !!n.hover);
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
  if (settings().disguise) return;                              // masked: nothing is written down
  store.history = [{ url: t.url, title: t.title, host: hostOf(t.url), at: Date.now() }, ...(store.history || []).filter((x) => x.url !== t.url)].slice(0, 400);
  // And every visit by itself, for the visual history.
  const l = visits(), one = { u: t.url, t: t.title, s: t.space, at: Date.now(), k: t.id }; if (l[0] && (l[0].u === t.url && one.at - l[0].at < 300000 || l[0].k === t.id && one.at - l[0].at < 2500)) l.shift();   // the same page again, or one that only led here
  l.unshift(one); const gone = new Set(l.splice(500).map((v) => v.u)); for (const v of l) gone.delete(v.u); gone.forEach(dropShot); keep();
}
const visits = () => store.visits || (store.visits = (store.history || []).map((h) => ({ u: h.url, t: h.title, s: settings().spaces[0].id, at: h.at })));
/* The picture of a page in the history is a small file on this computer. Pages with a password box get none. */
function shotId(u) { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < u.length; i++) { const c = u.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b) + i | 0; } return "shot-" + (a >>> 0).toString(16) + (b >>> 0).toString(16); }
const dropShot = (u) => fetch("/api/file?id=" + shotId(u) + "&gone=1").catch(() => {});
function shotSoon(t, image) {
  clearTimeout(t.shotAt); const u = t.url, had = (t.fields || []).some((f) => f.kind === "password"); if (had || settings().disguise) return;
  t.shotAt = setTimeout(async () => {
    if (!visits().some((v) => v.u === u)) return; const c = new OffscreenCanvas(image.width, image.height), s = new OffscreenCanvas(560, Math.round(560 * image.height / image.width)); c.getContext("2d").putImageData(image, 0, 0);
    const g = s.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, s.width, s.height); const b = await s.convertToBlob({ type: "image/jpeg", quality: 0.8 });
    if (visits().some((v) => v.u === u) && !settings().disguise) fetch("/api/file?id=" + shotId(u), { method: "POST", body: b }).catch(() => {});
  }, 900);
}
/* The words of a page that may not be open: a tab that is there is read as it is, any other page is opened out of sight. */
let unseen = 1e6;
async function readPage(u) {
  const t = tabs.find((x) => x.url === u && x.page > 0 && !x.error); if (t) { const v = await ask("look", { tab: t.id }); if (v && v.text) return v.text; }
  const id = ++unseen; await ask("open", { tab: id, url: u }); let was = "";
  for (let i = 0; i < 24; i++) { await new Promise((r) => setTimeout(r, 500)); const v = await ask("look", { tab: id }); if (v && v.text && v.text.length > 200 && v.text.length === was.length) break; was = (v && v.text) || was; }
  ask("close", { tab: id }); return was;
}

/* ---------- the page box ---------- */
const page = document.createElement("div"); page.id = "bj-page";
page.innerHTML = '<div class="sheets"></div><div class="load"></div><div class="under"></div>';
$("content").after(page);
const sheets = page.querySelector(".sheets"), under = page.querySelector(".under");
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
function show() {
  const t = tab(); if (!t) return;
  const at = t.error ? "error.html?u=" + encodeURIComponent(t.url) + "&desc=" + why(t.error) : isOwn(t.url) ? ownFile(t.url) : t.url ? "" : "newtab.html?" + t.id;
  page.classList.toggle("own", !!at); page.classList.toggle("loading", !!t.loading);
  if (at) frameOf(t, at); else dropFrame(t);
  for (const x of tabs) if (x.frame) x.frame.classList.toggle("on", x === t);
  under.classList.remove("on");
  const from = document.activeElement && document.activeElement.tagName === "IFRAME";
  if (at) turnTo(null); else { turnTo(sheetOf(t)); wake(); }
  if (from && !at) shown.el.focus({ preventScroll: true });
  pill();
}
/* Blue Jay's own pages (new tab, search, Jay's apps, errors). Each tab keeps its page, so going back to it finds it as
   it was, with nothing lost and nothing asked again. */
const APPS = ["watch", "docs", "slides", "cloud", "notes", "calendar", "study", "forms"];
function ownFile(u) { const x = new URL(u), n = x.hostname; if (n === "docs" && !x.searchParams.get("id")) return "cloud.html?show=docs"; return (APPS.includes(n) ? n : "search") + ".html" + x.search + x.hash; }
function frameOf(t, at) {
  const f = t.frame; if (f && t.frameAt === at) return f;
  if (f && f.contentWindow) { flush(f); f.contentWindow.location.replace(new URL(at, location.href)); }
  else { const n = t.frame = document.createElement("iframe"); n.title = "Blue Jay page"; n.src = at; n.addEventListener("load", () => ready(t, n)); page.querySelector(".load").before(n); }
  t.frameAt = at; return t.frame;
}
const flush = (f) => { try { f.contentWindow.CK.flushAll(); } catch { /* not one of the apps */ } };
/* What it still had to save goes out before it does. */
function dropFrame(t) { const f = t.frame; if (!f) return; t.frame = null; t.frameAt = ""; flush(f); f.classList.remove("on"); setTimeout(() => f.remove(), 1500); }
function why(e) {
  if (/private network/i.test(e)) return "ERR_PRIVATE_NETWORK";
  if (/crash/i.test(e)) return "ERR_FAILED";
  if (/resolve|dns|lookup|not known|no such host|host not found/i.test(e)) return "ERR_NAME_NOT_RESOLVED";
  if (/time/i.test(e)) return "ERR_CONNECTION_TIMED_OUT";
  if (/cert|tls|ssl/i.test(e)) return "ERR_CERT_INVALID";
  if (/refused/i.test(e)) return "ERR_CONNECTION_REFUSED";
  return "ERR_FAILED";
}

/* ---------- sheets: a website as strips of picture ----------
   Every tab has a sheet: a box that the system scrolls by itself, holding the page in strips drawn by PRISM. Strips
   are drawn a little ahead of where the page is going, so moving through it, or back to it from another tab, asks
   for nothing. What stays put or moves on the page (a fixed bar, an animation) is one more picture over them. */
const STRIP = 512, KEEP = 8;                 // pixels in a strip; sheets kept at hand
const dots = () => devicePixelRatio || 1;
/* The page's own scripts hear where it is, for lists that go on as one scrolls. */
let toldAt = 0, tellLater = 0;
function told(t) { const tell = () => { toldAt = performance.now(); ask("scroll", { tab: t.id, y: t.scroll, ratio: dots() * zoom() }); }; clearTimeout(tellLater); if (performance.now() - toldAt > 90) tell(); else tellLater = setTimeout(tell, 95); }
/* And the keys, but never what is typed in a password box. */
function keyed(t, e, node) { ask("key", { tab: t.id, down: e.type === "keydown", node, key: e.key, code: e.code, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey, meta: e.metaKey }); }
let shown = null;                            // the sheet in front
function sheetOf(t) {
  if (t.sheet) return t.sheet;
  const el = document.createElement("div"); el.className = "sheet"; el.tabIndex = 0; el.setAttribute("aria-label", "Web page");
  el.innerHTML = '<div class="long"><div class="pin"><canvas></canvas></div><div class="boxes"></div></div>';
  const long = el.firstChild, s = t.sheet = { t, el, long, over: el.querySelector("canvas"), boxes: el.querySelector(".boxes"), strips: new Map(), look: "", to: t.jump ?? t.scroll ?? null, dir: 1, busy: false, again: false, used: 0 };
  el.addEventListener("scroll", () => {
    thumb(s, true); const y = el.scrollTop / zoom(); if (y === t.scroll) return;
    s.dir = y > t.scroll ? 1 : -1; t.scroll = y; told(t); paint(s); if (t.over === "both" || t.over === "scrolls") overlay(s);
    snapSoon(t);
  }, { passive: true });
  /* The page hears of the button and of each move while it is down, in this order, so that one can draw or pull things on it. */
  let down = false, order = Promise.resolve(), drag = null; const inOrder = (what, v) => { order = order.then(() => ask(what, v)).catch(() => {}); }, held = (e) => ({ ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey, meta: e.metaKey }), pull = () => { if (drag) inOrder("drag", drag); drag = null; };
  el.addEventListener("pointerdown", (e) => { if (e.button || !onPage(e)) return; down = true; el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); inOrder("press", { ...spot(e), ...held(e) }); });
  el.addEventListener("pointermove", (e) => { if (!down) return; if (!drag) setTimeout(pull, 8); drag = spot(e); });
  for (const k of ["pointerup", "pointercancel"]) el.addEventListener(k, (e) => { if (!down || e.button > 0) return; down = false; pull(); inOrder("release", { ...spot(e), ...held(e), new: e.ctrlKey || e.metaKey }); });
  /* A page that is no longer than the window may use the wheel itself, as maps do. */
  let turn = null; el.addEventListener("wheel", (e) => { if (e.ctrlKey || el.scrollHeight > el.clientHeight + 1 || !onPage(e)) return; if (!turn) { turn = { dx: 0, dy: 0 }; setTimeout(() => { inOrder("wheel", turn); turn = null; }, 16); } Object.assign(turn, spot(e), held(e), { dx: turn.dx + e.deltaX, dy: turn.dy + e.deltaY }); }, { passive: true });
  el.addEventListener("auxclick", (e) => { if (e.button === 1 && onPage(e)) { e.preventDefault(); ask("click", { ...spot(e), new: true }); } });
  el.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); });
  let moved = 0;
  el.addEventListener("mousemove", (e) => { const n = performance.now(); if (!down && n - moved > 60 && onPage(e)) { moved = n; ask("hover", spot(e)); } });
  /* Out of the page is over nothing. */
  el.addEventListener("mouseleave", () => { if (!down) ask("hover", { tab: active, x: -1, y: -1, scroll: 0 }); });
  for (const k of ["keydown", "keyup"]) el.addEventListener(k, (e) => { if (e.target === el) keyed(t, e); });
  el.addEventListener("contextmenu", (e) => { if (onPage(e)) e.preventDefault(); });
  s.thumb = document.createElement("i"); s.thumb.className = "thumb"; el.after(s.thumb);
  sheets.append(el, s.thumb); grip(s); return s;
}
/* A slim scroll bar that shows while the page moves, and can be dragged. */
function thumb(s, show) {
  const e = s.el, part = e.clientHeight / Math.max(1, e.scrollHeight), high = Math.max(36, (e.clientHeight - 8) * part), room = e.clientHeight - 8 - high;
  s.thumb.hidden = part > 0.995; s.thumb.style.height = high + "px"; s.thumb.style.transform = `translateY(${4 + room * (e.scrollTop / Math.max(1, e.scrollHeight - e.clientHeight))}px)`;
  if (show) { s.thumb.classList.add("on"); clearTimeout(s.rest); s.rest = setTimeout(() => s.thumb.classList.remove("on"), 900); }
  return room;
}
function grip(s) {
  s.thumb.onpointerdown = (e) => {
    e.preventDefault(); s.thumb.setPointerCapture(e.pointerId); s.thumb.classList.add("held"); const y = e.clientY, from = s.el.scrollTop, room = thumb(s, true);
    s.thumb.onpointermove = (m) => { s.el.scrollTop = from + ((m.clientY - y) / Math.max(1, room)) * (s.el.scrollHeight - s.el.clientHeight); };
    s.thumb.onpointerup = s.thumb.onpointercancel = () => { s.thumb.onpointermove = null; s.thumb.classList.remove("held"); };
  };
}
function dropSheet(t) { if (t.sheet) { t.sheet.el.remove(); t.sheet.thumb.remove(); if (shown === t.sheet) shown = null; t.sheet = null; } }
/* Puts a sheet in front. The new one fades in over the old one, so nothing flashes. */
function turnTo(s) {
  if (s === shown) return;
  const old = shown; shown = s;
  for (const e of sheets.children) e.classList.remove("last");
  if (old) { old.el.classList.remove("on"); if (s) old.el.classList.add("last"); }
  if (!s) return;
  s.used = performance.now(); s.el.classList.add("on");
  if (old && !still) s.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, easing: "ease-out" }).onfinish = () => { if (old !== shown) old.el.classList.remove("last"); };
  else if (old) old.el.classList.remove("last");
  const all = tabs.filter((t) => t.sheet).sort((a, b) => b.sheet.used - a.sheet.used);
  for (const t of all.slice(KEEP)) { t.jump = t.scroll; dropSheet(t); }
}
function wake() { const t = tab(); if (t && t.sheet) paint(t.sheet); }

async function picture(q) {
  const r = await fetch("/api/frame?" + new URLSearchParams(q)); if (!r.ok) throw new Error(await r.text());
  const f = JSON.parse(r.headers.get("x-frame")), px = await r.arrayBuffer();
  return { ...f, image: f.same || !f.size[0] ? null : new ImageData(new Uint8ClampedArray(px), f.size[0], f.size[1]) };
}
/* Draws what a sheet is missing: what shows first, then what is next the way it is going. One at a time; asked again
   while busy, it looks again when it is done. */
async function paint(s) {
  if (s.busy) { s.again = true; return; }
  s.busy = true;
  try { do { s.again = false; await pass(s); } while (s.again && s.t.sheet === s); }
  catch (e) { console.error("frame:", e); if (s === shown && s.t.sheet === s) toast("PRISM could not draw this page"); }
  s.busy = false;
}
async function pass(s) {
  const t = s.t; if (!t.url || isOwn(t.url) || t.error || t.page < 1 || !box.w || s !== shown) return;
  const z = zoom(), d = dots(), w = Math.round(box.w * d), look = [t.page, w, d * z].join(), key = look + "," + t.change + "," + (s.calm || 0);
  const tall = Math.max((t.height || 0) * z, box.h), n = Math.ceil((tall * d) / STRIP), fresh = s.look !== look, high = STRIP / d;
  const anew = s.page !== t.page; if (anew) { s.page = t.page; s.calm = 0; if (s.to == null) s.to = 0; }
  const y = Math.min(Math.max(0, tall - box.h), s.to != null ? s.to * z : s.look ? (s.el.scrollTop / s.z) * z : 0);
  const first = Math.max(0, Math.floor(y / high)), last = Math.min(n - 1, Math.floor((y + box.h - 0.5) / high));
  const draw = async (i) => {
    const old = s.strips.get(i), f = await picture({ part: "page", tab: t.id, w, h: STRIP, scale: d * z, scroll: (i * high) / z, had: !fresh && old ? old.print : "" });
    return { i, f };
  };
  const put = ({ i, f }) => {
    let e = s.strips.get(i);
    if (!e) { e = { c: document.createElement("canvas") }; e.c.className = "strip"; s.strips.set(i, e); s.long.prepend(e.c); }
    if (f.image) {
      if (e.c.width !== f.size[0] || e.c.height !== f.size[1]) { e.c.width = f.size[0]; e.c.height = f.size[1]; e.g = e.c.getContext("2d", { willReadFrequently: true }); }
      e.g.putImageData(f.image, 0, 0);
    }
    e.print = f.print; e.key = key; e.top = f.scroll * z;
    e.c.style.cssText = `top:${Math.round(e.top * d) / d}px;width:${f.size[0] / d}px;height:${high}px;z-index:${i === n - 1 ? 0 : 1}`;
    s.long.style.background = `rgb(${f.ground})`;
  };
  const shows = []; for (let i = first; i <= last; i++) if (fresh || s.strips.get(i)?.key !== key) shows.push(i);
  const lay = () => {
    if (fresh) { for (const e of s.strips.values()) e.c.remove(); s.strips.clear(); s.look = look; } s.long.style.height = tall + "px";
  }, there = () => { if (fresh || s.to != null) { if (Math.abs(s.el.scrollTop - y) > 0.5) s.el.scrollTop = y; t.scroll = y / z; s.to = null; } };
  // A page that just opened shows from the top as its strips come; anything else changes all at once.
  let laid = false; const lead = anew && fresh && shows.length ? draw(first) : null;
  const got = await Promise.all(shows.map(async (i) => {
    const g = await (!lead || i === first ? lead || draw(i) : lead.then(() => draw(i)));
    if (anew && fresh && s.t.sheet === s && s.page === t.page && s === shown && (laid || i === first)) { if (!laid) { laid = true; lay(); } put(g); g.put = true; if (i === first) { there(); page.classList.remove("blank"); } }
    return g;
  }));
  if (s.t.sheet !== s) return;
  if (s.page !== t.page) { s.again = true; return; }
  // One that shows already may have been scrolled since.
  const was = laid; if (!was) lay(); for (const g of got) if (!g.put) put(g); if (!was) there();
  s.z = z; thumb(s); placeBoxes(s, z); overlay(s); page.classList.remove("blank");
  if (got.some((g) => g.f.image)) snapSoon(t);
  // Ahead: two screens the way it is going, one behind.
  const reach = Math.ceil(box.h / high), next = [];
  for (let k = 1; k <= 2 * reach; k++) { next.push(s.dir > 0 ? last + k : first - k); if (k <= reach) next.push(s.dir > 0 ? first - k : last + k); }
  for (const i of next) {
    if (s.again || s !== shown || document.documentElement.classList.contains("cv")) break;
    if (i >= 0 && i < n && s.strips.get(i)?.key !== key) { const g = await draw(i); if (s.look === look && s.page === t.page) put(g); }
  }
  for (const [i, e] of s.strips) if (i >= n || i < first - 4 * reach || i > last + 4 * reach) { e.c.remove(); s.strips.delete(i); }
}
/* The picture over the strips. Boxes that stay put are drawn once for each change; what moves is drawn over and over. */
async function overlay(s) {
  const t = s.t; if (!t.over) { s.over.style.display = "none"; s.top = ""; return; }
  if (s.drawing) { s.redraw = true; return; }
  s.drawing = true;
  try {
    for (;;) {
      s.redraw = false; if (s !== shown || t.sheet !== s || !t.over || document.hidden) break;
      const z = zoom(), d = dots(), at = t.scroll, puts = t.over === "fixed";
      const f = await picture({ part: "over", tab: t.id, w: Math.round(box.w * d), h: Math.round(box.h * d), scale: d * z, scroll: at, had: s.top || "" });
      if (s.page !== t.page || t.sheet !== s) break;
      const c = s.over; s.top = f.print; c.style.display = f.size[0] ? "" : "none";
      if (f.image) { if (c.width !== f.size[0] || c.height !== f.size[1]) { c.width = f.size[0]; c.height = f.size[1]; } else c.getContext("2d").clearRect(0, 0, c.width, c.height); c.getContext("2d").putImageData(f.image, 0, 0); }
      // Boxes that scroll go where they were drawn on the page, so they move with it.
      c.parentNode.style.cssText = t.over === "scrolls" ? `position:absolute;top:${f.scroll * z}px` : "";
      Object.assign(c.style, { left: f.at[0] / d + "px", top: f.at[1] / d + "px", width: f.size[0] / d + "px", height: f.size[1] / d + "px" });
      if (s.moving && !f.moving) { s.calm = (s.calm || 0) + 1; paint(s); }         // its animations are over: back into the page
      s.moving = f.moving;
      if (!f.moving && !s.redraw && (puts || t.scroll === at)) break;
      await new Promise(requestAnimationFrame);
    }
  } catch (e) { console.error("over:", e); }
  s.drawing = false; if (s.redraw && s === shown) overlay(s);
}

/* ---------- small pictures of the tabs, for the sidebar and the canvas ---------- */
/* PRISM draws the page again at the size of the picture, so its words stay sharp. */
const SMALL = 960;
function newPicture(t) { if (t.pic.startsWith("blob:")) { const old = t.pic; setTimeout(() => URL.revokeObjectURL(old), 3000); } t.pic = ""; t.print = ""; }
const snaps = new Map();
function snapSoon(t) { clearTimeout(snaps.get(t.id)); snaps.set(t.id, setTimeout(() => snap(t), t.pic ? 350 : 60)); }
async function snap(t) {
  snaps.delete(t.id); if (!tabs.includes(t) || !t.url || isOwn(t.url) || t.error || t.page < 1 || !box.w) return;
  const wide = box.w / zoom(), high = box.h / zoom(), k = SMALL / wide, at = t.page;
  try {
    const f = await picture({ part: "all", tab: t.id, w: SMALL, h: Math.round(high * k), scale: k, scroll: t.scroll || 0, had: t.print || "" });
    if (f.same || t.page !== at) return;
    // A page PRISM draws blank keeps the site's own picture instead.
    const p = blank(f.image) ? "" : await asBlob(f.image); if (t.page !== at) return;
    if (p) shotSoon(t, f.image); newPicture(t); t.pic = p; t.print = f.print; emit("pics", 1);
  } catch { /* closed meanwhile */ }
}
async function asBlob(image) { const c = new OffscreenCanvas(image.width, image.height); c.getContext("2d").putImageData(image, 0, 0); return URL.createObjectURL(await c.convertToBlob({ type: "image/jpeg", quality: 0.9 })); }
function blank({ data: d, width: w, height: h }) {
  for (let y = 0; y < h; y += 5) for (let x = 0; x < w; x += 5) { const i = (y * w + x) * 4; if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 24) return false; }
  return true;
}
/* The picture a site gives for links to it, to show at once while the page itself is still on its way. */
const given = {};
function sitePicture(t) {
  const u = t.url; t.site = ""; if (isOwn(u)) return;
  given[u] = given[u] || new Promise((done) => {
    const i = new Image(); i.onerror = () => done("");
    i.onload = () => { const c = document.createElement("canvas"); c.width = 640; c.height = 474; const k = Math.max(640 / i.width, 474 / i.height), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 640, 474); g.drawImage(i, (640 - i.width * k) / 2, (474 - i.height * k) / 2, i.width * k, i.height * k); done(c.toDataURL("image/jpeg", 0.85)); };
    i.src = "/api/preview?of=" + encodeURIComponent(u);
  });
  given[u].then((p) => { if (p && t.url && t.asked === u) { t.site = p; emit("pics", 1); } });
}
const light = () => document.documentElement.classList.contains("lm");
/* The color Blue Jay's own pages have now (see tone() in bj.js), for their small pictures. */
function pageColor() {
  const s = document.documentElement.style, h = s.getPropertyValue("--th") || 265, c = +s.getPropertyValue("--tc") || 0.01;
  return light() ? `oklch(0.94 ${(c * 0.62).toFixed(3)} ${h})` : `oklch(0.27 ${c} ${h})`;
}
function newTabPicture() {
  const day = new Date().toLocaleDateString("en-US", { weekday: "long" }), [bg, ink, card, line] = light() ? [pageColor(), "#1d1d1f", "#ffffffd0", "#0000001a"] : [pageColor(), "#f2f2f4", "#ffffff14", "#ffffff26"];
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1134 840" width="1134" height="840"><rect width="1134" height="840" fill="${bg}"/><text x="567" y="160" text-anchor="middle" font-family="Georgia,serif" font-size="82" fill="${ink}">${day}</text><rect x="320" y="258" width="494" height="148" rx="22" fill="${card}" stroke="${line}"/><text x="358" y="355" font-family="Georgia,serif" font-size="26" fill="${ink}">Good to see you.</text><rect x="320" y="481" width="494" height="46" rx="23" fill="${card}" stroke="${line}"/><rect x="731" y="485" width="79" height="38" rx="19" fill="#0a84ff"/></svg>`);
}

function appPicture(t) {
  const [bg, ink] = [pageColor(), light() ? "#1d1d1f" : "#f5f5f7"], q = String(t.title).slice(0, 30).replace(/[&<>]/g, " ");
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1134 840" width="1134" height="840"><rect width="1134" height="840" fill="${bg}"/><text x="567" y="450" text-anchor="middle" font-family="Georgia,serif" font-size="76" fill="${ink}">${q}</text></svg>`);
}
function searchPicture(t) {
  const [bg, ink, card] = light() ? [pageColor(), "#1d1d1f", "#ffffffc0"] : [pageColor(), "#f5f5f7", "#ffffff18"], q = String(t.title).slice(0, 34).replace(/[&<>]/g, " ");
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1134 840" width="1134" height="840"><rect width="1134" height="840" fill="${bg}"/><rect x="117" y="330" width="900" height="130" rx="65" fill="${card}"/><circle cx="196" cy="390" r="20" fill="none" stroke="#0a84ff" stroke-width="8"/><path d="M211 405l18 18" stroke="#0a84ff" stroke-width="8" stroke-linecap="round"/><text x="262" y="409" font-family="Segoe UI,sans-serif" font-size="44" fill="${ink}">${q}</text></svg>`);
}

/* Text boxes: PRISM says where they are and draws their frames, these hold the words. */
function placeBoxes(s, z) {
  const t = s.t, boxes = s.boxes, have = new Map([...boxes.children].map((e) => [e.dataset.k, e])), used = new Set();
  for (const f of t.fields || []) {
    const k = [t.id, t.page, f.node].join(), y = f.rect[1] * z; let e = have.get(k); used.add(k);
    if (!e) {
      const area = f.kind === "textarea", list = f.kind === "select"; e = document.createElement(area ? "textarea" : list ? "select" : "input");
      if (list) { e.className = "list"; e.addEventListener("change", () => ask("choose", { tab: t.id, node: f.node, option: e.selectedIndex })); }
      else if (!area) e.type = f.kind === "password" ? "password" : "text";
      if (f.kind !== "password") for (const k of ["keydown", "keyup"]) e.addEventListener(k, (ev) => keyed(t, ev, f.node));
      e.dataset.k = k; e.autocomplete = "off"; e.spellcheck = false; e.placeholder = f.hint; e.value = f.value; e.setAttribute("aria-label", f.hint || "Text box");
      const tell = later(() => ask("type", { tab: t.id, node: f.node, text: e.value }), 120);
      e.addEventListener("input", tell);
      e.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !area) { ev.preventDefault(); ask("send", { tab: t.id, node: f.node, text: e.value }); } });
      boxes.append(e);
    } else if (f.kind !== "select" && document.activeElement !== e && e.value !== f.value) e.value = f.value;
    if (f.kind === "select") { const say = f.options.join("\n"); if (e.dataset.o !== say) { e.dataset.o = say; e.replaceChildren(...f.options.map((o) => new Option(o))); } if (document.activeElement !== e) e.selectedIndex = f.chosen; }
    if (t.wantsFocus === f.node) { t.wantsFocus = null; e.focus({ preventScroll: true }); }
    const [x, , w, h] = f.rect;
    Object.assign(e.style, { left: x * z + "px", top: y + "px", width: w * z + "px", height: h * z + "px", paddingLeft: Math.max(f.pad[0], 3) * z + "px", paddingRight: Math.max(f.pad[1], 3) * z + "px", fontSize: Math.min(16, Math.max(11, h * 0.5)) * z + "px" });
    // Light words on a dark box, dark ones on a light box.
    const my = y + (h * z) / 2, under = [...s.strips.values()].find((c) => c.g && my >= c.top && my < c.top + STRIP / dots());
    if (under) { const at = (n, m) => Math.min(m - 1, Math.max(0, Math.round(n * dots()))), p = under.g.getImageData(at((x + w / 2) * z, under.c.width), at(my - under.top, under.c.height), 1, 1).data; e.style.color = e.style.caretColor = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11 < 128 ? "#fff" : "#111"; }
  }
  for (const [k, e] of have) if (!used.has(k)) e.remove();
}

/* Where on the page the mouse is. Keys and the wheel scroll the sheet by themselves. */
const onPage = (e) => !e.target.closest(".boxes>*") && e.clientX < shown.el.getBoundingClientRect().left + shown.el.clientWidth;
const spot = (e) => { const r = shown.el.getBoundingClientRect(), t = tab(); return { tab: active, x: (e.clientX - r.left) / zoom(), y: (e.clientY - r.top) / zoom() + t.scroll, scroll: t.scroll }; };
page.addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
function scrollTo(y) { const s = shown; if (s) s.el.scrollTo({ top: Math.max(0, y) * zoom(), behavior: still ? "auto" : "smooth" }); }
document.addEventListener("visibilitychange", wake);

/* ---------- Blue Jay's own pages (new tab, error), in the frame ---------- */
const pageCalls = {
  info: () => ({ name: settings().name, tabCount: tabs.filter((t) => t.url).length, spaces: settings().spaces.map((s) => ({ ...s, tabs: inSpace(s.id).filter((t) => t.url).length })) }),
  go: (q) => load(tab(), q),
  open: (u) => { if (/^(https?|bluejay):\/\//.test(u)) load(tab(), u); },
  home: async () => {
    const read = (id) => fetch("/api/file?id=" + id).then((r) => (r.ok ? r.json() : [])).catch(() => []), [docs, due] = await Promise.all([read("apps-list"), read("reminders")]), end = new Date().setHours(23, 59, 59, 999);
    const l = visits(), here = l.filter((v) => v.s === space), from = here.length ? here : l, recent = [...new Map(from.map((v) => [v.u, v])).values()].slice(0, 4).map((v) => ({ ...v, pic: "/api/file?id=" + shotId(v.u), host: hostOf(v.u) }));
    return { name: settings().name, off: settings().homeOff || [], space: (settings().spaces.find((s) => s.id === space) || {}).name, open: inSpace().filter((t) => t.url).length, recent,
      docs: docs.filter((d) => d.kind === "doc" && !d.trashed).sort((a, b) => b.updated - a.updated).slice(0, 4).map((d) => ({ id: d.id, name: d.name, at: d.updated, report: (d.tags || []).includes("Report") })),
      due: due.filter((x) => !x.fired && x.at <= end).sort((a, b) => a.at - b.at).slice(0, 3).map((x) => ({ title: x.title, at: x.at })) };
  },
  homeOff: (list) => { calls.saveSettings({ homeOff: list.filter((x) => /^[a-z]{1,12}$/.test(x)) }); },
  panel: (p) => { const b = window.__bj; if (p === "canvas") b.go("space", b.st.sp); else if (p === "hist") b.openLib("hist"); },
  look: () => { const b = settings().bjSet || {}; return { light: light(), layout: +(settings().searchLayout || 1), previews: true, into: b.into || "sharp", tour: b.tour !== false }; },
  layout: (n) => { store.settings.searchLayout = +n; keep(); },
  answer: (m) => jay.answerFor(m),
  switchSpace: (id) => switchSpace(id),
  allowRisky: () => ({ error: "PRISM won’t open this address" }),
};
function ready(t, own) {
  const w = own.contentWindow, d = own.contentDocument; if (!d) return;
  w.addEventListener("message", async (e) => {
    const m = e.data; if (e.source !== w || !m || !m.cy || m.dir !== "up" || m.type !== "call") return;
    const f = Object.hasOwn(pageCalls, m.method) ? pageCalls[m.method] : null, v = f ? await f(...(m.args || [])) : null;
    if (m.id) down({ type: "reply", id: m.id, value: v ?? null }, w);
  });
  if (/newtab|search/.test(w.location.pathname)) { d.addEventListener("dragover", (e) => window.bjDesk?.hover(e)); d.addEventListener("drop", (e) => window.bjDesk?.drop(e)); }
  d.addEventListener("keydown", keys, true);
  d.addEventListener("pointerdown", () => page.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), true);
  if (/newtab/.test(w.location.pathname)) d.addEventListener("click", (e) => {
    const b = e.target.closest("[data-soon]"); if (!b) return;
    e.stopImmediatePropagation(); if (/apps/i.test(b.textContent)) $("hbApps").click(); else emit("openDisk", 1);
  }, true);
  if (/^bluejay:\/\/(?!search)/.test(t.url)) { const name = () => { const n = d.title.replace(/ · .*$/, ""); if (n && t.title !== n) { t.title = n; push(); } }; new MutationObserver(name).observe(d.head, { childList: true, subtree: true, characterData: true }); name(); }
  if (t.id === active && /newtab/.test(w.location.pathname) && !document.documentElement.classList.contains("cv") && !(document.activeElement && document.activeElement.matches("input,textarea"))) { w.focus(); const q = d.getElementById("q"); if (q) q.focus(); }  // ready to type
  tint();
}
/* The pages follow the system's light or dark; this makes them follow Blue Jay's. */
function tint() {
  for (const t of tabs) {
    const d = t.frame && t.frame.contentDocument; if (!d) continue;
    if (d.documentElement?.dataset.theme) d.documentElement.dataset.theme = light() ? "light" : "dark";
    if (d.documentElement) d.documentElement.style.colorScheme = light() ? "light" : "dark"; // the window shows through only if they agree
    for (const s of d.styleSheets) { try { for (const r of s.cssRules) if (r.media && (r.bjTint || /prefers-color-scheme/.test(r.conditionText))) { r.bjTint = true; r.media.mediaText = light() ? "all" : "not all"; } } catch { /* a sheet still loading */ } }
  }
}
/* Reminders set in Calendar. */
setInterval(async () => {
  const r = await fetch("/api/file?id=reminders"); if (!r.ok) return; const l = await r.json(), due = l.filter((x) => !x.fired && x.at <= Date.now()); if (!due.length) return;
  for (const x of due) { x.fired = true; toast("Reminder: " + x.title); } ask("file?id=reminders", l);
}, 30000);

/* ---------- the glass over the page: address, menu, Canvas, window buttons ---------- */
const top = document.createElement("div"); top.id = "bj-top";
top.innerHTML = `<div id="bj-url" class="off" role="button" tabindex="0" aria-label="Page address. Click to edit."><i class="safe"><svg viewBox="0 0 24 24"><path d="M12 3l7.5 3v5.4c0 4.5-3.1 8.4-7.5 9.6-4.4-1.2-7.5-5.1-7.5-9.6V6z"/></svg></i><b></b><span></span><i class="keep" role="button" aria-label="Save to bookmarks" title="Save to bookmarks"><svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg></i></div>
<div id="bj-tools" class="off"><button class="m" aria-label="Blue Jay menu" title="Blue Jay menu"><svg viewBox="0 0 16 16" fill="currentColor"><circle cx="3" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="13" cy="8" r="1.5"/></svg></button><button class="c" aria-label="Zoom out to the canvas" title="Canvas"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="1.5" width="5" height="5" rx="1.2"/><rect x="9.5" y="1.5" width="5" height="5" rx="1.2"/><rect x="1.5" y="9.5" width="5" height="5" rx="1.2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.2"/></svg>Canvas</button></div>`;
page.after(top);
const url = $("bj-url"), tools = $("bj-tools");
url.onclick = (e) => { if (e.target.closest(".keep")) emit("hostBtn", "star"); else emit("focusAddress"); };
url.onkeydown = (e) => { if (e.key === "Enter") emit("focusAddress"); };
tools.querySelector(".m").onpointerdown = (e) => e.stopPropagation();        // else the press closes the menu and the click opens it again
tools.querySelector(".m").onclick = (e) => { e.stopPropagation(); emit("hostBtn", "menu"); };
tools.querySelector(".c").onclick = (e) => { e.stopPropagation(); emit("hostBtn", "canvas"); };
function pill() {
  const t = tab(), web = t && t.url && !isOwn(t.url); url.classList.toggle("off", !web); if (!web) return;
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
/* The part of the settings that says how things are fetched. */
const rules = () => { const s = settings(); return JSON.stringify([!!s.vpn, !!s.disguise, !!s.blocker, (s.bjSet || {}).track, (s.bjSet || {}).https]); };
const calls = {
  getSettings: () => settings(),
  saveSettings: (p) => {
    const z = zoom(); const was = rules(); store.settings = { ...settings(), ...(p || {}) }; keep(); if (rules() !== was) ask("rules", settings()); look(); if (zoom() !== z) sizes();
    for (const t of tabs) if (t.frame && /^bluejay:\/\/search/.test(t.url)) try { t.frame.contentWindow.bjLook(pageCalls.look()); } catch { /* it still opens */ }
    emit("settings", settings()); return settings();
  },
  layout, dragRects, overlay: () => {}, splashDone: () => {}, pageSnapshot: () => null,
  topButtons: (o) => { tools.classList.toggle("off", !(o && o.tools)); url.classList.toggle("hid", !(o && o.pill)); url.querySelector(".keep").classList.toggle("on", !!(o && o.star)); pill(); },
  navigate: (q) => load(tab(), q), openHere: (u) => load(tab(), u), bmOpen: (u, n) => { if (n) newTab(u); else load(tab(), u); },
  newTab: (u) => { newTab(u); }, closeTab, activate: (id) => choose(tab(id)), switchSpace,
  back: () => ask("back", { tab: active }), forward: () => ask("forward", { tab: active }),
  reload: () => { const t = tab(); if (t.error) load(t, t.url); else ask("reload", { tab: active }); },
  focusPage: () => { if (shown) shown.el.focus({ preventScroll: true }); },
  sleepTab: (id) => { const t = tab(id); if (t && t.url && t.id !== active) { t.asleep = true; t.jump = t.scroll; dropSheet(t); ask("close", { tab: t.id }); push(); } },
  moveTab: (id, s) => { const t = tab(id); if (!t || t.space === s) return; const from = t.space; t.space = s; if (!inSpace(from).length) { const a = active; newTab("", from); active = a; } space = tab().space; push(); show(); },
  currentTabs: () => state().tabs,
  tabPics: (ids) => { return Object.fromEntries((ids || []).map((id) => [id, tab(id)]).filter(([, x]) => x).map(([id, x]) => [id, isOwn(x.url) ? (/^bluejay:\/\/search/.test(x.url) ? searchPicture(x) : /watch\?v=([\w-]{11})/.test(x.url) ? "/api/picture?of=" + encodeURIComponent("https://i.ytimg.com/vi/" + RegExp.$1 + "/hqdefault.jpg") : appPicture(x)) : x.url ? x.pic || x.site : newTabPicture()]).filter(([, p]) => p)); },
  bmList: () => ({ items: bookmarks(), current: null }),
  bmHas: (u) => ({ can: /^https?:/.test(u || ""), on: bookmarks().some((b) => b.url === u) }),
  bmAdd: () => { const t = tab(); if (!t || !t.url || isOwn(t.url)) return { error: "Open a website first" }; bookmarks().unshift({ url: t.url, title: t.title, host: hostOf(t.url) }); keep(); return { ok: true }; },
  clearHistory: () => { new Set(visits().map((v) => v.u)).forEach(dropShot); store.visits = []; store.history = []; store.memory = []; keep(); ask("forget", {}); return { ok: true }; },
  bmRemove: (u) => { store.bookmarks = bookmarks().filter((b) => b.url !== u); keep(); return { ok: true }; },
  barData: () => ({ top: [], recent: (store.history || []).slice(0, 40), archived: [], shot: null }),
  deviceInfo: () => ({ memGB: navigator.deviceMemory || 0, cores: navigator.hardwareConcurrency || 0, mode: "auto", detected: "balanced", tier: "balanced" }),
  find, findShow, canFind, downloads: () => store.downloads || [],
  extList: () => [], welcomeCloudStatus: () => ({ exists: false }),
  mediaNow: () => (station ? { id: 1, title: station, artist: "Beats · Chill focus radio", playing: !radio.paused } : null),
  mediaCmd: () => { if (radio.paused) radio.play().catch(() => {}); else radio.pause(); },
  beatsRadio: (u, name) => { if (!/^https:\/\/ice1\.somafm\.com\//.test(u)) return; radio.src = u; station = name; music(); radio.play().catch(() => { station = ""; music(); toast("The radio could not start"); }); },
  snipShot: async () => {
    const t = tab(), d = dots(); if (!shown || t.page < 1) return { error: "Open a website first" };
    const f = await picture({ part: "all", tab: t.id, w: Math.round(box.w * d), h: Math.round(box.h * d), scale: d * zoom(), scroll: t.scroll }), c = document.createElement("canvas");
    c.width = f.size[0]; c.height = f.size[1]; c.getContext("2d").putImageData(f.image, 0, 0); return { data: c.toDataURL("image/png") };
  },
  aiChat: (m) => jay.chat(m), agentOk: (id, ok) => jay.answer(id, ok), agentStop: () => jay.stop(),
};
const jay = window.bjJay({
  ask, tab, tabs: () => tabs, spaces: () => settings().spaces, store: () => store, keep, emit, load, newTab, zoom, page, calls,
  scrollTo, openTab: (u) => window.bjHost.openTab(u),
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
window.bjHost = { tab, tabs: () => tabs, load, newTab, state, store: () => store, private: () => shield.private !== "off" || !!settings().vpn, go: (u) => load(tab(), u), lookUp: (q) => jay.lookUp(q), visits, shotOf: (u) => "/api/file?id=" + shotId(u), readPage, fromItems: (o) => jay.fromItems(o),
  reopen: (l, on, s) => { if (settings().spaces.some((x) => x.id === s)) switchSpace(s); for (const u of l) if (!inSpace().some((t) => t.url === u)) newTab(u); const t = inSpace().find((x) => x.url === on); if (t) choose(t); }, openTab: (u) => { const t = tabs.find((x) => x.url === u); if (t) choose(t); else newTab(u); } };
})();
