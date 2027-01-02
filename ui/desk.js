/* The workstation (desk.js): anything can be dropped or pasted on the canvas of a Space, next to its pages: pictures, PDFs,
   links, text, files and notes. Each thing is kept on this computer, the list of them in "desk" and what is in them in
   "desk-<id>" (the same store Blue Jay's own apps use). */
{
const B = window.__bjDesk, { THINGS, S, world, view, esc, toast } = B, $ = (id) => document.getElementById(id);
const MOST = 100 * 1024 * 1024, PAPERS = ["#ffe27a", "#ffc9a3", "#ffc2d4", "#cfc6ff", "#b5dcff", "#bfeac4", "#ffffff"];
const X = '<svg width="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m2.5 2.5 7 7M9.5 2.5l-7 7"/></svg>';
const GRIP = '<svg width="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M10 4v6H4M10 10 3 3"/></svg>';
const at = (id) => "/api/file?id=" + id;
const keep = () => fetch(at("desk"), { method: "POST", body: JSON.stringify(THINGS.map(({ id, s, k, at, w, r, t, url, mime, size, paper, wires, a }) => ({ id, space: S[s].id, k, at, w, r, t, url, mime, size, paper, wires, a }))) }).catch(() => {});
let keepT = 0; const keepSoon = () => { clearTimeout(keepT); keepT = setTimeout(keep, 250); };
const big = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
const site = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const INKS = { pdf: "#d9473f", doc: "#2f6bd8", docx: "#2f6bd8", xls: "#1f9254", xlsx: "#1f9254", csv: "#1f9254", ppt: "#d6652b", pptx: "#d6652b", zip: "#80632f", mp3: "#a24bd1", mp4: "#a24bd1" };
const ext = (n) => (/\.(\w{1,5})$/.exec(n || "") || [, "file"])[1].toLowerCase();
const isText = (t) => /^text\/|json|xml|javascript/.test(t.mime || "") || /^(txt|md|csv|json|js|py|rs|css|html|log|yml|yaml|toml)$/.test(ext(t.t));
const blobs = {};
async function blobOf(t) {
  if (blobs[t.id]) return blobs[t.id];
  const r = await fetch(at("desk-" + t.id)); if (!r.ok) return null;
  return blobs[t.id] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: t.mime || "application/octet-stream" }));
}

// ---------- on the canvas ----------
function mount(t) {
  const el = t.el = document.createElement("div"); el.className = "thing " + (t.k === "note" ? "memo" : t.k); el.tabIndex = 0; el.dataset.thing = t.id; el.setAttribute("role", "group"); el.setAttribute("aria-label", { note: "Note", image: "Picture", pdf: "PDF", file: "File", link: "Link", ask: "Ask Jay" }[t.k] + (t.t ? ": " + t.t : ""));
  t.place = () => { const [W] = B.size(); Object.assign(el.style, { left: t.x + "px", top: t.y + "px", width: t.w * W + "px", height: t.w * W * t.r + "px" }); if (t.k === "ask") el.style.setProperty("--k", t.w / ASK.w); wiresSoon(); };
  const foot = (b, s) => `<div class="ft"><b>${esc(b)}</b><small>${esc(s)}</small></div>`;
  if (t.k === "note") { el.style.setProperty("--paper", t.paper || PAPERS[0]); el.innerHTML = '<div class="in"><div class="tx" role="textbox" aria-label="Note"></div></div><button class="tc" aria-label="Another color"><svg width="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="6" cy="6" r="4.200"/><path d="M6 1.800v8.400" /><path d="M6 1.800a4.200 4.200 0 0 1 0 8.400" fill="currentColor"/></svg></button>'; el.querySelector(".tx").textContent = t.t || ""; }
  else if (t.k === "ask") el.innerHTML = `<div class="in"><div class="ah">${$("logo").innerHTML}Ask Jay</div><div class="al"></div><textarea aria-label="What to ask" placeholder="What do you want to know?">${esc(t.t || "")}</textarea><div class="ab"><button data-a="ask">Ask</button><button data-a="report">Make a report</button></div><div class="said" aria-live="polite">${esc(t.a || "")}</div></div>`;
  else if (t.k === "image") { el.innerHTML = '<div class="in"></div>'; blobOf(t).then((u) => { if (u) el.firstChild.innerHTML = `<img src="${u}" alt="${esc(t.t || "")}">`; }); }
  else if (t.k === "link") { el.innerHTML = `<div class="in"><div class="bd"><span class="ext" style="--ink:#4a5f8f">${esc(site(t.url)[0].toUpperCase())}</span></div>${foot(t.t || site(t.url), site(t.url))}</div>`; face(t); }
  else el.innerHTML = `<div class="in"><div class="bd"><span class="ext" style="--ink:${INKS[ext(t.t)] || "#5b6b8c"}">${esc(ext(t.t).toUpperCase().slice(0, 4))}</span></div>${foot(t.t, big(t.size || 0))}</div>`;
  el.insertAdjacentHTML("beforeend", `<button class="tx0" aria-label="Take away">${X}</button><button class="tz" aria-label="Change the size">${GRIP}</button>`);
  world.append(el); hands(t); if (t.k === "ask") asker(t);
}
/* A link shows the site's own picture, or else how the page looks. */
async function face(t) {
  let u = await fetch("/api/file?id=desk-" + t.id).then((r) => (r.ok ? r.blob() : null)).then((b) => b && URL.createObjectURL(b)).catch(() => null);
  if (!u) {
    t.el.classList.add("wait");
    try {
      const r = await fetch("/api/peek?" + new URLSearchParams({ of: t.url, w: 1280, h: 800, scale: 0.6 })); if (!r.ok) throw 0;
      const f = JSON.parse(r.headers.get("x-frame")), [w, h] = f.size, c = new OffscreenCanvas(w, h); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(await r.arrayBuffer()), w, h), 0, 0);
      const p = await c.convertToBlob({ type: "image/jpeg", quality: 0.86 }); u = URL.createObjectURL(p); fetch(at("desk-" + t.id), { method: "POST", body: p });
      if (f.title && !t.named) { t.t = f.title; t.el.querySelector(".ft b").textContent = f.title; keepSoon(); }
    } catch { /* its letter stays */ }
    t.el.classList.remove("wait");
  }
  if (u) t.el.querySelector(".bd").innerHTML = `<img src="${u}" alt="">`;
}
let top = 20, gone = null;
function remove(t) {
  THINGS.splice(THINGS.indexOf(t), 1); t.el.remove(); B.labels(); keep();
  if (gone) wipe(gone); gone = t; toast("Taken off the canvas. Ctrl+Z brings it back");
}
const wipe = (t) => fetch(at("desk-" + t.id) + "&gone=1").catch(() => {});
function back() { if (!gone) return; const t = gone; gone = null; THINGS.push(t); world.append(t.el); B.labels(); keep(); }
addEventListener("pagehide", () => { if (gone) wipe(gone); });

function edit(t) { const x = t.el.querySelector(".tx"); t.el.classList.add("edit"); x.contentEditable = "plaintext-only"; x.focus({ preventScroll: true }); const r = document.createRange(); r.selectNodeContents(x); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }
function hands(t) {
  const el = t.el; let d = null;
  el.addEventListener("pointerdown", (e) => {
    if (B.st().lv === "tab") return; if (el.classList.contains("edit")) { e.stopPropagation(); return; }
    e.stopPropagation(); if (e.button || e.target.closest("textarea,.said")) return; const b = e.target.closest("button"); if (b && !b.matches(".tz")) return;
    d = { x: e.clientX, y: e.clientY, ox: t.x, oy: t.y, w: t.w, size: !!b, far: 0 }; el.setPointerCapture(e.pointerId); el.style.zIndex = ++top;
  });
  el.addEventListener("pointermove", (e) => {
    if (!d) return; const k = B.scaleK() * B.cam().s, dx = (e.clientX - d.x) / k, dy = (e.clientY - d.y) / k, [W] = B.size(); d.far = Math.max(d.far, Math.hypot(e.clientX - d.x, e.clientY - d.y)); if (d.far < 5) return;
    if (d.size) t.w = Math.min(4, Math.max(0.2, d.w + Math.max(dx, dy / t.r) / W));
    else { el.classList.add("lift"); t.x = d.ox + dx; t.y = d.oy + dy; B.overSpace(e); }
    t.place();
  });
  const end = (e) => {
    if (!d) return; const was = d; d = null; el.classList.remove("lift"); const to = was.size ? -1 : B.overSpace(e);
    if (was.far < 5) { if (e.type === "pointerup" && !was.size) press(t); return; }
    B.pin(t.s); const [W, H] = B.size();
    if (to >= 0) { t.s = to; t.at = spot(to, t.w, t.r); toast(`Moved to ${S[to].name}`); } else if (!was.size) t.at = [t.x / W, t.y / H];
    B.tidy(); B.labels(); B.ui(); keep();
  };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  el.addEventListener("click", (e) => {
    if (e.target.closest(".tx0")) remove(t);
    else if (e.target.closest(".tc")) { t.paper = PAPERS[(PAPERS.indexOf(t.paper || PAPERS[0]) + 1) % PAPERS.length]; el.style.setProperty("--paper", t.paper); keepSoon(); }
  });
  el.addEventListener("wheel", (e) => { const a = e.target.closest(".said,textarea"); if (el.classList.contains("edit") || a && a.scrollHeight > a.clientHeight + 2 && !e.ctrlKey) e.stopPropagation(); }, { passive: true });
  el.addEventListener("keydown", (e) => {
    if (el.classList.contains("edit")) { e.stopPropagation(); if (e.key === "Escape") { el.querySelector(".tx").blur(); el.focus({ preventScroll: true }); } return; }
    if (e.target !== el) return; if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(t); } else if (e.key === "Enter") { e.preventDefault(); press(t); }
  });
  if (t.k === "note") { const x = el.querySelector(".tx"); x.addEventListener("input", () => { t.t = x.innerText.replace(/\n$/, ""); keepSoon(); }); x.addEventListener("blur", () => { el.classList.remove("edit"); x.contentEditable = "false"; if (!t.t.trim()) { THINGS.splice(THINGS.indexOf(t), 1); el.remove(); B.labels(); } keep(); }); }
}
async function press(t) {
  if (t.k === "note") return edit(t); if (t.k === "ask") return t.el.querySelector("textarea").focus({ preventScroll: true });
  if (t.k === "link") return B.open(t.url);
  const u = await blobOf(t); if (!u) return toast("That file is not there any more");
  if (t.k === "image") return look(`<img src="${u}" alt="${esc(t.t || "")}">`);
  if (t.k === "pdf") return look(`<iframe src="${u}" title="${esc(t.t)}"></iframe>`);
  if (isText(t)) return look(`<pre>${esc(await (await fetch(u)).text())}</pre>`);
  const a = document.createElement("a"); a.href = u; a.download = t.t; a.click(); toast("Saving a copy to open");
}
function look(h) {
  const o = document.createElement("div"); o.className = "dlook"; o.innerHTML = `<div>${h}</div><button aria-label="Close">${X}</button>`; $("stage").append(o); o.lastChild.focus();
  const shut = () => { o.remove(); removeEventListener("keydown", esc2, true); }, esc2 = (e) => { if (e.key === "Escape") { e.stopPropagation(); shut(); } };
  addEventListener("keydown", esc2, true); o.addEventListener("click", (e) => { if (e.target === o || e.target.closest(".dlook>button")) shut(); });
}

// ---------- connecting ----------
/* A wire says what belongs to a question: Jay reads what is connected to his card and nothing else. A page is known by its
   address (tabs get new numbers every time), a thing by its id. */
const ASK = { k: "ask", w: 0.82, r: 0.66 };
/* Made as big as it can be read at the zoom it is made in. */
const askNew = () => ({ ...ASK, w: Math.min(2.2, Math.max(ASK.w, 330 / B.cam().s / B.size()[0])) });
const wires = document.createElementNS("http://www.w3.org/2000/svg", "svg"); wires.id = "wires"; wires.setAttribute("aria-hidden", "true"); world.prepend(wires);
const nodes = () => { const si = B.st().sp, [W, H] = B.size(), seen = new Set(); return [...B.tabs().filter((t) => t.s === si && /^https?:/.test(t.url || "") && !seen.has(t.url) && seen.add(t.url)).map((t) => ({ ref: "p:" + t.url, name: t.t, x: t.x, y: t.y, w: W, h: H, el: t.el })), ...THINGS.filter((t) => t.s === si && t.k !== "ask").map((t) => ({ ref: "t:" + t.id, name: t.k === "note" ? (t.t || "Note").split("\n")[0].slice(0, 40) : t.t || site(t.url || "") || "Picture", thing: t, x: t.x, y: t.y, w: t.w * W, h: t.w * W * t.r, el: t.el }))]; };
const asks = () => THINGS.filter((t) => t.k === "ask" && t.s === B.st().sp);
/* A wire leaves from the side that faces the card and arrives at the side that faces back, each at a place of its own. */
const WAY = { r: [1, 0], l: [-1, 0], b: [0, 1], t: [0, -1] }, BACK = { r: "l", l: "r", b: "t", t: "b" };
const facing = (n, a, w, h) => { const gx = Math.max(a.x - n.x - n.w, n.x - a.x - w), gy = Math.max(a.y - n.y - n.h, n.y - a.y - h); return gx >= gy ? (a.x + w / 2 > n.x + n.w / 2 ? "r" : "l") : a.y + h / 2 > n.y + n.h / 2 ? "b" : "t"; };
const edge = (x, y, w, h, side, f = 0.5) => ({ r: [x + w, y + h * f], l: [x, y + h * f], b: [x + w * f, y + h], t: [x + w * f, y] })[side];
const rope = ([a, b], s, [c, d], e) => { const k = Math.min(Math.hypot(c - a, d - b) * 0.5, Math.max(70 / B.cam().s, Math.abs(WAY[s][0] ? c - a : d - b) * 0.5)); return `M${a} ${b}C${a + WAY[s][0] * k} ${b + WAY[s][1] * k} ${c + WAY[e][0] * k} ${d + WAY[e][1] * k} ${c} ${d}`; };
let loose = null, wireQ = 0; const pts = new Map();
function wiresSoon() { if (!wireQ) wireQ = requestAnimationFrame(() => { wireQ = 0; wiresDraw(); }); }
window.bjWires = wiresSoon;
function wiresDraw() {
  const N = nodes(), A = asks(), [W] = B.size(), by = new Map(N.map((n) => [n.ref, n])); let h = "";
  const at = new Map();
  for (const a of A) {
    const w = a.w * W, t = w * a.r, l = (a.wires || []).map((r) => by.get(r)).filter(Boolean).map((n) => ({ n, s: facing(n, a, w, t) }));
    for (const s of "rlbt") {
      const same = l.filter((q) => q.s === s).sort((p, q) => (WAY[s][0] ? p.n.y - q.n.y : p.n.x - q.n.x)), step = Math.min(0.14, 0.7 / same.length);
      same.forEach(({ n }, i) => { const from = edge(n.x, n.y, n.w, n.h, s), to = edge(a.x, a.y, w, t, BACK[s], 0.5 + (i - (same.length - 1) / 2) * step), p = rope(from, s, to, BACK[s]); if (!at.has(n.ref)) at.set(n.ref, from); h += `<path class="bed" d="${p}"/><path class="ln" d="${p}"/>` + (a.busy ? `<path class="busy" d="${p}"/>` : "") + `<circle cx="${to[0]}" cy="${to[1]}"/>`; });
    }
  }
  if (loose) { const [x, y, c, d, n] = loose, s = facing(n, { x: c, y: d }, 0, 0); h += `<path class="bed" d="${rope(edge(n.x, n.y, n.w, n.h, s), s, [c, d], BACK[s])}"/><path class="new" d="${rope(edge(n.x, n.y, n.w, n.h, s), s, [c, d], BACK[s])}"/><circle cx="${c}" cy="${d}"/>`; } if (wires._h !== h) wires.innerHTML = wires._h = h;
  for (const [ref, e] of pts) if (!by.has(ref)) { e.remove(); pts.delete(ref); }
  for (const n of N) {
    let e = pts.get(n.ref); if (!e) { pts.set(n.ref, e = document.createElement("button")); e.className = "pt"; port(e, n.ref); world.append(e); }
    const to = A.some((a) => (a.wires || []).includes(n.ref)); const [px, py] = at.get(n.ref) || [n.x + n.w, n.y + n.h / 2]; e.style.left = px + "px"; e.style.top = py + "px"; e.classList.toggle("to", to); e.classList.toggle("all", !!A.length || !!loose);
    const say = to ? `Disconnect ${n.name}` : `Connect ${n.name} to Jay`; if (e.title !== say) { e.title = say; e.setAttribute("aria-label", say); }
  }
  for (const a of A) chips(a, by);
}
function chips(a, by) {
  const l = (a.wires || []).filter((r) => by.has(r)), h = l.map((r) => `<button data-off="${esc(r)}" aria-label="Disconnect ${esc(by.get(r).name)}"><span>${esc(by.get(r).name)}</span>${X}</button>`).join("") || "Drag the dot on a page, a note or a file to here. I read only what you connect.", e = a.el.querySelector(".al");
  if (e._h !== h) { e.innerHTML = e._h = h; for (const b of a.el.querySelectorAll(".ab button")) b.disabled = !l.length || a.busy; grow(a); }
}
/* His card is as tall as what is in it. */
function grow(a) { const [W] = B.size(), i = a.el.firstChild; a.el.classList.add("sizing"); const h = i.scrollHeight + 46; a.el.classList.remove("sizing"); a.r = Math.min(1.7, Math.max(0.4, h / (ASK.w * W))); a.place(); }
const link = (a, ref, on) => { a.wires = (a.wires || []).filter((r) => r !== ref); if (on) a.wires.push(ref); if (a.wires.length > 12) { a.wires.pop(); toast("Jay reads up to 12 things at once"); } wiresSoon(); keepSoon(); };
function port(e, ref) {
  let d = null; const spotAt = (ev) => { const c = B.cam(), [VW, VH] = B.view0(), [x, y] = B.rel(ev); return [c.cx + (x - VW / 2) / c.s, c.cy + (y - VH / 2) / c.s]; };
  const under = (x, y) => { const [W] = B.size(), m = 24 / B.cam().s; return asks().find((a) => x > a.x - m && x < a.x + a.w * W + m && y > a.y - m && y < a.y + a.w * W * a.r + m); };
  e.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); if (ev.button || B.st().lv === "tab") return; d = { x: ev.clientX, y: ev.clientY, far: 0 }; e.setPointerCapture(ev.pointerId); });
  e.addEventListener("pointermove", (ev) => { if (!d) return; d.far = Math.max(d.far, Math.hypot(ev.clientX - d.x, ev.clientY - d.y)); if (d.far < 5) return; const n = nodes().find((q) => q.ref === ref), [x, y] = spotAt(ev), a = under(x, y); if (!n) return; loose = [0, 0, x, y, n]; asks().forEach((q) => q.el.classList.toggle("aim", q === a)); wiresSoon(); });
  const end = async (ev) => {
    if (!d) return; const was = d; d = null; loose = null; asks().forEach((q) => q.el.classList.remove("aim")); wiresSoon(); if (ev.type !== "pointerup") return;
    const [x, y] = spotAt(ev), a = under(x, y), on = asks().filter((q) => (q.wires || []).includes(ref));
    if (was.far >= 5) { if (a) link(a, ref, true); else if (was.far > 40 && !on.length) { const [W, H] = B.size(); await add(B.st().sp, { ...askNew(), wires: [ref] }, null, null, [x / W, y / H - 0.15]); } else on.forEach((q) => link(q, ref, false)); }
    else if (on.length) on.forEach((q) => link(q, ref, false));
    else if (asks().length) link(asks().at(-1), ref, true); else await add(B.st().sp, { ...askNew(), wires: [ref] }, null);
  };
  e.addEventListener("pointerup", end); e.addEventListener("pointercancel", end); e.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); const on = asks().filter((q) => (q.wires || []).includes(ref)); if (on.length) on.forEach((q) => link(q, ref, false)); else if (asks().length) link(asks().at(-1), ref, true); } });
}
world.addEventListener("pointerover", (e) => { const c = e.target.closest(".card,.thing"); if (!c) return; const n = nodes().find((q) => q.el === c); for (const [r, p] of pts) p.classList.toggle("near", !!n && r === n.ref); });
const PLAIN = { image: "pictures", pdf: "PDFs", file: "that kind of file" };
async function words(n) {
  if (!n.thing) return window.bjHost.readPage(n.ref.slice(2)); const t = n.thing;
  if (t.k === "note") return t.t; if (t.k === "link") return window.bjHost.readPage(t.url); if (t.k === "file" && isText(t)) { const u = await blobOf(t); return u ? (await fetch(u)).text() : ""; } return "";
}
function asker(t) {
  const q = t.el.querySelector("textarea"), out = t.el.querySelector(".said"), say = (s) => { t.a = s; out.textContent = s; grow(t); };
  const go = async (report) => {
    if (t.busy) return; const N = nodes().filter((n) => (t.wires || []).includes(n.ref)); if (!N.length) return toast("Connect something to Jay first");
    t.busy = true; t.el.querySelectorAll(".ab button").forEach((b) => { b.disabled = true; }); wiresSoon(); say(`Reading ${N.length} ${N.length === 1 ? "thing" : "things"}…`);
    try {
      const got = await Promise.all(N.map((n) => words(n).catch(() => ""))), items = N.map((n, i) => ({ name: n.name, url: n.thing ? n.thing.url : n.ref.slice(2), text: got[i] })).filter((x) => x.text && x.text.trim()), none = N.filter((_, i) => !got[i] || !got[i].trim());
      const miss = none.length ? "\n\nI could not read " + none.map((n) => n.name + (n.thing && PLAIN[n.thing.k] ? ` (I can't read ${PLAIN[n.thing.k]} yet)` : "")).join(", ") + "." : "";
      if (!items.length) say(miss.trim()); else { say("Thinking…"); const r = await window.bjHost.fromItems({ question: q.value.trim(), items, report }); say((r.answer || r.error).replace(/\*\*/g, "") + (r.error ? "" : miss)); }
    } catch (e) { console.error("ask:", e); say("That did not work, sir. Ask me again."); }
    t.busy = false; t.el.querySelectorAll(".ab button").forEach((b) => { b.disabled = false; }); wiresSoon(); keep();
  };
  t.go = (text, report) => { q.value = t.t = text; return go(report); };
  q.addEventListener("input", () => { t.t = q.value; keepSoon(); }); q.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(false); } if (e.key === "Escape") q.blur(); });
  t.el.addEventListener("click", (e) => { const o = e.target.closest("[data-off]"), a = e.target.closest("[data-a]"); if (o) link(t, o.dataset.off, false); else if (a) go(a.dataset.a === "report"); });
}

// ---------- putting things there ----------
/* Where something goes: under the pointer, or else the free place nearest to the middle of what is looked at. */
function spot(si, w, r, xy) {
  const [W, H] = B.size(), c = B.cam(), [VW, VH] = B.view0(), h = w * r * W / H, seen = B.st().lv !== "tab" && B.st().sp === si;
  if (xy) return [(c.cx + (xy[0] - VW / 2) / c.s) / W - w / 2, (c.cy + (xy[1] - VH / 2) / c.s) / H - h / 2];
  const all = [...THINGS.filter((t) => t.s === si).map((t) => [t.at[0], t.at[1], t.w, t.w * t.r * W / H]), ...B.pages(si)], far = Math.max(0, ...all.map((o) => o[0] + o[2]));
  const mid = seen ? [c.cx / W - w / 2, c.cy / H - h / 2] : [far + 0.11, 0]; let best = mid, d = 1e9;
  for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) {
    const x = mid[0] + i * 0.12, y = mid[1] + j * 0.12, q = i * i + j * j;
    if (q < d && !all.some((o) => o[0] < x + w + 0.06 && o[0] + o[2] > x - 0.06 && o[1] < y + h + 0.06 && o[1] + o[3] > y - 0.14)) { d = q; best = [x, y]; }
  }
  return best;
}
async function add(si, v, xy, body, put) {
  B.pin(si);   // what is there stays there
  const t = { id: crypto.randomUUID(), s: si, w: 0.5, r: 0.75, t: "", ...v }; t.at = put || spot(si, t.w, t.r, xy); const [W, H] = B.size(); t.x = t.at[0] * W; t.y = t.at[1] * H;
  if (body) { const r = await fetch(at("desk-" + t.id), { method: "POST", body }).catch(() => null); if (!r || !r.ok) { toast("That could not be kept"); return null; } blobs[t.id] = URL.createObjectURL(new Blob([body], { type: t.mime })); }
  mount(t); THINGS.push(t); t.el.style.zIndex = ++top; B.tidy(); B.labels(); B.ui(); t.place(); t.el.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" }); keep();
  if (!xy) B.show(t);
  return t;
}
async function file(si, f, xy) {
  if (f.size > MOST) { toast(`${f.name} is too big. The most is 100 MB`); return null; } if (!f.size) { toast(`${f.name || "That"} is empty or a folder`); return null; }
  const name = f.name || "Picture", mime = f.type || "";
  if (/^image\//.test(mime)) { const u = URL.createObjectURL(f), i = new Image(); i.src = u; const ok = await i.decode().then(() => true, () => false), r = ok && i.naturalWidth ? i.naturalHeight / i.naturalWidth : 0; URL.revokeObjectURL(u); if (r) return add(si, { k: "image", t: name, mime, size: f.size, r: Math.min(3, Math.max(0.25, r)), w: r > 1.2 ? 0.55 : 0.85 }, xy, f); }
  return add(si, { k: mime === "application/pdf" || ext(name) === "pdf" ? "pdf" : "file", t: name, mime: mime || (ext(name) === "pdf" ? "application/pdf" : ""), size: f.size, w: 0.56, r: 1.1 }, xy, f);
}
const asLink = (s) => { s = s.trim(); return /^https?:\/\/\S+$/i.test(s) ? s : /^www\.\S+\.\S+$/i.test(s) ? "https://" + s : ""; };
/* Anything that can be dropped or pasted. */
async function take(si, d, xy) {
  const files = [...d.files], uri = (d.getData("text/uri-list") || "").split(/\r?\n/).filter((l) => l && l[0] !== "#"), text = d.getData("text/plain"), html = d.getData("text/html"); let n = 0;
  const step = () => xy && [xy[0] + n * 26, xy[1] + n * 26];
  if (files.length) for (const f of files) n += !!(await file(si, f, step()));
  else {
    const links = uri.map(asLink).filter(Boolean), one = links.length ? "" : asLink(text || ""); if (one) links.push(one);
    const named = links.length === 1 && html ? (new DOMParser().parseFromString(html, "text/html").querySelector("a")?.textContent || "").trim() : "";
    for (const url of links) n += !!(await add(si, { k: "link", url, t: named, named: !!named, w: 0.8, r: 0.8 }, step()));
    if (!links.length && text && text.trim()) { const t = text.trim().slice(0, 20000); n += !!(await add(si, { k: "note", t, paper: PAPERS[6], w: t.length > 400 ? 1 : 0.7, r: t.length > 180 ? 1 : 0.7 }, xy)); }
  }
  return n;
}
const here = (e) => [B.st().sp, B.st().lv === "tab" ? null : B.rel(e)];

// ---------- dropping ----------
const over = document.createElement("div"); over.className = "dover"; over.innerHTML = "<div><b></b><span>Pictures, PDFs, links, text and files</span></div>"; $("stage").append(over);
const some = (d) => d && [...d.types].some((t) => /^(Files|text\/uri-list|text\/plain)$/.test(t));
const typing = (e) => e.target.closest && e.target.closest("input,textarea,[contenteditable=plaintext-only],[contenteditable=true]");
let overT = 0; const overOff = () => over.classList.remove("on");
function hover(e) {
  if (!some(e.dataTransfer) || typing(e) || document.documentElement.classList.contains("bj-open") || e.target.closest && e.target.closest("#car") && [...e.dataTransfer.items].some((x) => x.type.startsWith("image/"))) { overOff(); return; }
  e.preventDefault(); e.dataTransfer.dropEffect = "copy"; if (B.st().lv === "tab") { over.querySelector("b").textContent = `Drop it on ${S[B.st().sp].name}`; over.classList.add("on"); }
  clearTimeout(overT); overT = setTimeout(overOff, 300);
}
async function drop(e) {
  overOff(); if (e.defaultPrevented || !some(e.dataTransfer) || typing(e)) return; e.preventDefault();
  const [si, xy] = e.view && e.view !== window ? [B.st().sp, null] : here(e), tab = B.st().lv === "tab", n = await take(si, e.dataTransfer, xy);
  if (n && tab) B.go("space", si);
}
addEventListener("dragover", hover); addEventListener("drop", drop);
addEventListener("paste", async (e) => { if (!document.documentElement.classList.contains("cv") || typing(e)) return; e.preventDefault(); await take(B.st().sp, e.clipboardData, null); });
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && gone && !typing(e) && document.documentElement.classList.contains("cv")) { e.preventDefault(); back(); } });

// ---------- the bar ----------
const bar = document.createElement("div"); bar.className = "dbar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Put on the canvas");
const ic = (p) => `<svg width="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
bar.innerHTML = `<button data-d="note">${ic('<path d="M2.500 2.500h11v7l-4 4h-7zM9.500 13.500v-4h4"/>')}Note</button><button data-d="ask">${ic('<circle cx="3.500" cy="4" r="1.800"/><circle cx="3.500" cy="12" r="1.800"/><circle cx="12" cy="8" r="2.300"/><path d="M5.200 4.600 9.900 7M5.200 11.400 9.900 9"/>')}Ask Jay</button><button data-d="file">${ic('<path d="M8 3v10M3 8h10"/>')}Add files</button><button data-d="tidy">${ic('<rect x="2.500" y="2.500" width="4.500" height="4.500" rx="1"/><rect x="9" y="2.500" width="4.500" height="4.500" rx="1"/><rect x="2.500" y="9" width="4.500" height="4.500" rx="1"/><rect x="9" y="9" width="4.500" height="4.500" rx="1"/>')}Tidy pages</button>`; $("stage").append(bar);
const note = async (xy) => { const t = await add(B.st().sp, { k: "note", paper: PAPERS[0], w: 0.6, r: 0.8 }, xy); if (t) edit(t); };
bar.addEventListener("click", (e) => {
  const d = e.target.closest("button")?.dataset.d;
  if (d === "note") note(); else if (d === "ask") add(B.st().sp, { ...askNew(), wires: [] }, null).then((t) => t && press(t)); else if (d === "tidy") { B.loose(); B.tidy(); B.labels(); B.go("space", B.st().sp); }
  else if (d === "file") { const f = document.createElement("input"); f.type = "file"; f.multiple = true; f.onchange = async () => { const si = B.st().sp; for (const x of f.files) await file(si, x, null); }; f.click(); }
});
view.addEventListener("dblclick", (e) => { if (B.st().lv !== "tab" && !e.target.closest(".card,.thing")) note(B.rel(e)); });

// ---------- what was there last time ----------
fetch(at("desk")).then((r) => (r.ok ? r.json() : [])).catch(() => []).then((l) => {
  for (const v of l) { const s = S.findIndex((x) => x.id === v.space); if (s < 0 || !Array.isArray(v.at)) continue; const t = { ...v, s, x: 0, y: 0 }; mount(t); THINGS.push(t); }
  B.tidy(true); THINGS.forEach((t) => t.place()); B.labels(); B.ui(true); wiresSoon();
});
/* What Jay can do on the canvas (jay.js). He names things by their number in the last list. */
let listed = [];
const list = () => { listed = nodes(); return listed.map((n, i) => `[${i + 1}] ${n.thing ? { note: "note", image: "picture", pdf: "PDF", file: "file", link: "link" }[n.thing.k] : "page"} "${n.name}"${n.thing ? "" : " " + n.ref.slice(2)}`).join("\n") || "The canvas is empty."; };
const byJay = {
  list,
  note: async (text) => { const t = await add(B.st().sp, { k: "note", t: String(text).slice(0, 4000), paper: PAPERS[0], w: 0.7, r: text.length > 160 ? 1.1 : 0.75 }, null); return t ? "The note is on the canvas." : "That did not work."; },
  connect: async (numbers, question, report) => {
    const refs = [...new Set(numbers || [])].map((i) => (listed[i - 1] || {}).ref).filter((r) => r && nodes().some((n) => n.ref === r)).slice(0, 12); if (!refs.length) return "None of those numbers are on the canvas now. List it again.";
    // Beside everything else, with room to grow under his answer.
    const N = nodes(), [W, H] = B.size(), v = askNew(), y = Math.min(...N.map((n) => n.y)), low = Math.max(...N.map((n) => n.y + n.h)), t = await add(B.st().sp, { ...v, wires: refs }, null, null, [(Math.max(...N.map((n) => n.x + n.w)) + 0.28 * W) / W, ((y + low) / 2 - v.w * W * 0.5) / H]); if (!t) return "That did not work."; B.go("space", B.st().sp); if (!question && !report) return "Connected.";
    await t.go(String(question || ""), !!report); if (B.st().lv !== "tab") B.go("space", B.st().sp); return `<page>\n${t.a}\n</page>`;
  },
  tidy: () => { B.loose(); B.tidy(); B.labels(); B.go("space", B.st().sp); return "Tidied."; },
};
window.bjDesk = { hover, drop, byJay };
}
