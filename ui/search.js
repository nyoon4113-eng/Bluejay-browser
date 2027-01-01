// Blue Jay search and answer page. Talks to the engine only through window.cipherPage (cypher-page.js).
// Everything that comes from the web (answers, titles, snippets, page source) is data: it is escaped
// before it is shown, links must be http(s), and nothing from a page is ever run.
(() => {
const P = window.cipherPage;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const params = new URLSearchParams(location.search);
const q = (params.get("q") || "").trim();
const vert = (params.get("t") || "all").toLowerCase();
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const BIRD = '<svg viewBox="0 0 124 128" aria-hidden="true"><path d="M116 46 C108 45 101 44 96 42 C92 30 82 17 60 5 C67 17 69 28 64 37 C52 45 42 57 36 72 C30 86 20 99 4 106 C15 107 23 105 30 101 C30 108 28 114 23 120 C34 114 41 106 45 97 C64 99 84 91 94 74 C99 66 101 59 101 54 C106 51 111 48 116 46 Z" fill="#f2f6ff"/><path d="M90 62 C76 58 58 64 46 76 C42 82 39 88 37 95 C52 92 76 82 90 62 Z" fill="#7ea0ff"/><circle cx="85" cy="43" r="4" fill="#0a1338"/></svg>';
const SKS = ["#e2532d", "#4250c9", "#1f6feb", "#0f9f7a", "#8a6d3b", "#d23b3b", "#7b61ff", "#5b6478", "#c7861a", "#2b7a9e"];

const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "");
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const siteName = (h) => (window.CypherCite && h ? window.CypherCite.siteName(h) : h || "");
const crumb = (u) => { try { const x = new URL(u); return [x.hostname.replace(/^www\./, ""), ...x.pathname.split("/").filter(Boolean).slice(0, 2).map((p) => { try { return decodeURIComponent(p); } catch { return p; } })].join(" › "); } catch { return u; } };
const hash = (s) => { let n = 0; for (const c of String(s)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };
// site icon: a flat letter tile, with the site's real icon on top once it loads (removed again if it fails)
const lt = (h, cls = "", name) => {
  const L = ((name || siteName(h) || "?").trim()[0] || "?").toUpperCase();
  const img = /\./.test(h || "") ? `<img src="/api/icon?of=${encodeURIComponent("https://" + h + "/")}" alt="" referrerpolicy="no-referrer" data-fb="rm">` : "";
  return `<span class="lt ${cls}" style="--k:${SKS[hash(h || L) % SKS.length]}">${esc(L)}${img}</span>`;
};
const firstSentence = (p) => (String(p).match(/^[^.!?]+[.!?]+/) || [String(p)])[0];

// ---------- engine settings ----------
let L = 1, TOUR = true, PREV = true, LIVE = true, DEV = { tier: "balanced", snaps: 2, og: true, rows: 0 };
const live = () => LIVE && !!window.LB && !!P && !!P.siteSource;

// ---------- page state ----------
// mode: loading | answer | paused | sites | nav | instant
let S = { mode: "loading", sites: [], sel: 0 };
let SRC = []; // the sources the answer cites, for APA / MLA
const pics = {}, ogs = {}, ogBad = {}, askedPic = new Set(), askedOg = new Set(), askedSrc = new Set();
// real page pictures (the engine's screenshots): stage per site, when each site was first wanted in the preview,
// and the sites already asked for "now" (hover). NOPIC: the engine takes no pictures here (private window, off).
const picStage = {}, seenAt = {}, askedNow = new Set();
let NOPIC = false, waitT = 0;
const PIC_WAIT = 250; // a picture that comes this fast shows with nothing in between; slower, the words card shows first
const PIC_RE = /^blob:/;

function toSites(sources, web) {
  const used = (sources || []).filter((s) => !s.extra), snip = {};
  (web || []).forEach((w) => { if (w && w.url) snip[w.url] = w.snippet || ""; });
  const seen = new Set(), out = [];
  for (const s of [...used, ...(web || [])]) {
    const url = safeUrl(s && s.url); if (!url || seen.has(url)) continue; seen.add(url);
    const host = s.host ? String(s.host).replace(/^www\./, "") : hostOf(url);
    out.push({ url, host, title: String(s.title || s.name || host), snippet: String(s.snippet || s.what || snip[url] || ""), date: s.date || "" });
  }
  return out.slice(0, 10);
}
const ogOf = (s) => (ogs[s.url] && !ogBad[s.url] ? ogs[s.url] : "");

// ---------- site pictures ----------
// a small white page: the site's picture if we have one, else its title and words (never grey bars)
function pageHtml(s, { big = false, hi = false } = {}) {
  if (pics[s.url]) return `<div class="mp2"><img class="pic fade" data-p src="${esc(pics[s.url])}" alt=""></div>`;
  const og = ogOf(s), p = s.snippet || "", s1 = firstSentence(p), rest = p.slice(s1.length);
  return `<div class="mp2${big ? " big" : ""}"><div class="mb">${lt(s.host, "xs")}<b>${esc(siteName(s.host))}</b><span>${esc(s.host)}</span></div>${og ? `<div class="mh"><img src="${esc(og)}" alt="" referrerpolicy="no-referrer" data-fb="og" data-u="${esc(s.url)}"></div>` : ""}<div class="mt2"><b>${esc(s.title)}</b>${p ? `<p>${hi && rest ? `<mark>${esc(s1)}</mark>${esc(rest)}` : esc(p)}</p>` : ""}</div></div>`;
}
function thumbHtml(s) {
  if (pics[s.url]) return `<img class="pic fade" data-p src="${esc(pics[s.url])}" alt="">`;
  const og = ogOf(s);
  if (og) return `<img class="pic" src="${esc(og)}" alt="" referrerpolicy="no-referrer" data-fb="og" data-u="${esc(s.url)}">`;
  return `<span class="tp">${lt(s.host)}${esc(s.title)}<i>${esc(s.snippet.slice(0, 110))}</i></span>`;
}
// early -> final without a flash: the new picture is decoded first, then the same <img> switches to it
function swapImg(img, src) {
  if (img.getAttribute("src") === src) return;
  img.dataset.want = src;
  const n = new Image(); n.src = src;
  const go = () => { if (img.dataset.want === src) img.setAttribute("src", src); };
  (n.decode ? n.decode() : Promise.resolve()).then(go, go);
}
function repaintSite(url) {
  const s = S.sites.find((x) => x.url === url); if (!s) return;
  document.querySelectorAll("[data-th]").forEach((el) => {
    if (el.dataset.th !== url) return;
    const old = el.querySelector("img[data-p]");
    if (old && pics[url]) swapImg(old, pics[url]); else el.innerHTML = el.classList.contains("th3") ? thumbHtml(s) : pageHtml(s);
  });
  if (S.sites[S.sel] && S.sites[S.sel].url === url) { const b = $("pvbx"); if (b && !(pics[url] && b.dataset.k === "pic" + url)) b.dataset.k = ""; paintPreview(); }
}
function gotPic(url, data, stage) {
  if (!PIC_RE.test(String(data || ""))) return; // pictures are data: images only
  if (picStage[url] === "final" && stage === "early") return;
  pics[url] = data; picStage[url] = stage === "early" ? "early" : "final"; repaintSite(url);
}
function noPics() { if (NOPIC) return; NOPIC = true; const b = $("pvbx"); if (b) b.dataset.k = ""; paintPreview(); }
function askPics(list) {
  if (!PREV || NOPIC || !P || !P.sitePics) return;
  const f = list.slice(0, 10).map((s) => s.url).filter((u) => !askedPic.has(u) && !pics[u]); if (!f.length) return;
  f.forEach((u) => askedPic.add(u));
  P.sitePics(f).then((r) => { if (r && r.ok === false) noPics(); }).catch(() => {});
}
// the pointer is on (or heading for) this result: its picture goes to the front of the line
function picNow(i) {
  const s = S.sites[i]; if (!s || !PREV || NOPIC || !P || !P.sitePicNow || pics[s.url] || askedNow.has(s.url)) return;
  askedNow.add(s.url);
  P.sitePicNow(s.url).then((r) => { if (r && r.data) gotPic(s.url, r.data, r.stage); else if (r && r.ok === false) noPics(); }).catch(() => {});
}
function askOg(list) {
  if (!PREV || DEV.og === false || !P || !P.sitePreviews) return;
  const f = list.map((s) => s.url).filter((u) => /^https:/.test(u) && !askedOg.has(u) && !ogs[u]).slice(0, 8); if (!f.length) return;
  f.forEach((u) => askedOg.add(u)); P.sitePreviews(f).catch(() => {});
}
function askSrc(urls) {
  if (!live()) return;
  const f = urls.filter((u) => /^https:/.test(u) && !askedSrc.has(u) && !window.LB.has(u)).slice(0, 10); if (!f.length) return;
  f.forEach((u) => askedSrc.add(u)); P.siteSource(f).catch(() => {});
}
function askAll() {
  const ss = S.sites; if (!ss.length) return;
  askPics(ss); askOg(ss); askSrc(ss.slice(0, 3).map((s) => s.url));
}
if (P && P.onSitePic) P.onSitePic((url, data, stage) => gotPic(url, data, stage));
if (P && P.onSiteOg) P.onSiteOg((url, img) => { if (/^\/api\/preview\?/.test(String(img || "")) && !ogs[url]) { ogs[url] = img; repaintSite(url); } });
if (P && P.onSiteSrc) P.onSiteSrc((url, d) => {
  if (!window.LB) return;
  const b = window.LB.add(url, d || {});
  if (b && /^https:\/\//.test(b.image || "") && !ogs[url]) ogs[url] = b.image;
  repaintSite(url);
});
// a picture that fails to load: icons just go away (the letter stays), page pictures fall back to the words
document.addEventListener("error", (e) => {
  const i = e.target; if (!i || i.tagName !== "IMG" || !i.dataset.fb) return;
  if (i.dataset.fb === "og") { const u = i.dataset.u; if (u && !ogBad[u]) { ogBad[u] = 1; repaintSite(u); } else i.remove(); }
  else i.remove();
}, true);

// ---------- the answer ----------
const stripStream = (t) => String(t || "").split(/\n?\s*RELATED:/i)[0].replace(/【[^】]*】/g, "").replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "").replace(/\*\*/g, "");
const plain = (t) => stripStream(t).replace(/^\s*#+\s*/gm, "").replace(/\s+([.,;:!?])/g, "$1").trim();
const delay = (i) => Math.min(i * 26, 2600);
function blocks(t) { // paragraphs plus real lists ("- item" or "1. step"), keeping [n]
  const out = []; let list = null;
  const tidy = String(t || "").replace(/【[^】]*】/g, "").replace(/\s+([.,;:!?])/g, "$1").replace(/^#+\s*/gm, "")
    .replace(/((?:\s*\[\d+(?:\s*,\s*\d+)*\])+)([.,;:!?])/g, "$2$1"); // "power [1]." -> "power.[1]": the number sits after the sentence
  for (const raw of tidy.split(/\n+/)) {
    const line = raw.trim(); if (!line) continue;
    if (/^(\s*\[\d+(?:\s*,\s*\d+)*\]\s*)+$/.test(line) && out.length) { const last = out[out.length - 1]; if (typeof last === "string") out[out.length - 1] = last + " " + line; else last.items[last.items.length - 1] += " " + line; continue; }
    const m = /^(?:([-*•])|(\d+)[.)])\s+(.*)$/.exec(line);
    if (m) { const tag = m[1] ? "ul" : "ol"; if (!list || list.tag !== tag) { list = { tag, items: [] }; out.push(list); } list.items.push(m[3]); }
    else { list = null; out.push(line); }
  }
  return out;
}
// source [n] -> the number of that site in the list (the list starts with the sources, in order)
function citeIndex(n) { const s = SRC[n - 1]; return s ? S.sites.findIndex((x) => x.url === s.url) : -1; }
function inline(s, ctx) {
  let html = "";
  for (const part of s.split(/(\s*\[\d+(?:\s*,\s*\d+)*\])/)) {
    const cm = /^\s*\[(\d+(?:\s*,\s*\d+)*)\]$/.exec(part);
    if (cm) {
      for (const n of cm[1].split(/\s*,\s*/)) {
        const i = citeIndex(+n); if (i < 0) continue;
        html += `<button type="button" class="ct in" data-c="${i}" aria-label="Source ${i + 1}" style="animation-delay:${ctx.animate ? delay(ctx.wi) + 200 : 0}ms">${i + 1}</button>`;
      }
      continue;
    }
    part.split("**").forEach((seg, k) => {
      let w = "";
      for (const x of seg.split(/(\s+)/)) { if (!x) continue; if (/^\s+$/.test(x)) { w += " "; continue; } w += ctx.animate ? `<span class="w in" style="animation-delay:${delay(ctx.wi++)}ms">${esc(x)}</span>` : esc(x); }
      html += k % 2 ? `<strong>${w}</strong>` : w;
    });
  }
  return html;
}
function answerHtml(t, animate) {
  const ctx = { wi: 0, animate: animate && !RM };
  return blocks(t).map((b) => (typeof b === "string" ? `<p>${inline(b, ctx)}</p>` : `<${b.tag}>${b.items.map((i) => `<li>${inline(i, ctx)}</li>`).join("")}</${b.tag}>`)).join("");
}
// while Jay writes: whole words fade in as they arrive (the finished, cited answer replaces this)
function streamInto(el, text) {
  const t = stripStream(text).replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, "").replace(/^\s*#+\s*/gm, "");
  const toks = t.replace(/\n{2,}/g, " ¶ ").split(/\s+/).filter(Boolean);
  if (!/\s$/.test(t)) toks.pop(); // the last word may still be half written
  let n = +(el.dataset.n || 0), add = "";
  for (; n < toks.length; n++) add += toks[n] === "¶" ? "<br><br>" : `<span class="w in">${esc(toks[n])}</span> `;
  if (add) { el.insertAdjacentHTML("beforeend", add); el.dataset.n = String(n); }
}

// ---------- pieces of the page ----------
const RIGHT_ARROW = "<span>›</span>";
function abarHtml() {
  const r = S.res || {}, secs = typeof r.ms === "number" ? ` · ${(r.ms / 1000).toFixed(1)} s` : "";
  return `<div class="abar"><button type="button" data-act="copy"><svg width="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>Copy</button>${SRC.length ? `<button type="button" data-act="srcs" class="lnk">${SRC.length} source${SRC.length === 1 ? "" : "s"}</button><button type="button" data-act="apa" aria-expanded="false">APA / MLA</button>` : ""}<span class="wb" title="${esc(r.via || "")}">Written by Jay${secs}</span></div><div class="cites" id="cites" hidden></div>`;
}
function citesHtml() {
  return `<ol>${SRC.map((s, i) => `<li><em>${i + 1}</em><div style="min-width:0"><b>${esc(s.title || s.host)}</b><small>${esc(crumb(s.url))}${s.date ? " · " + esc(String(s.date).slice(0, 10)) : ""}</small></div><span class="cb"><button type="button" data-cite="apa" data-i="${i}">APA</button><button type="button" data-cite="mla" data-i="${i}">MLA</button></span></li>`).join("")}</ol><div class="all"><button type="button" data-cite="apa" data-i="all">Copy all as APA</button><button type="button" data-cite="mla" data-i="all">Copy all as MLA</button></div>`;
}
function fupsHtml() {
  const rel = ((S.res && S.res.related) || []).filter(Boolean).slice(0, 3);
  return rel.length ? `<div class="fq3">${rel.map((t) => `<a href="search.html?q=${encodeURIComponent(t)}">${esc(t)}${RIGHT_ARROW}</a>`).join("")}</div>` : "";
}
function videosHtml() {
  const v = (S.videos || []).slice(0, 3); if (!v.length) return "";
  return `<div class="vh">Videos</div><div class="vrow">${v.map((x) => `<a class="vc" href="${esc(x.url)}"><span class="th"><span class="nv">${esc(x.host)}</span><img src="/api/preview?of=${encodeURIComponent(x.url)}" alt="" data-fb="rm"></span><b>${esc(x.title)}</b><span>${esc(x.host)}</span></a>`).join("")}</div>`;
}
const answerEl = (cls) => S.res ? `<div class="${cls}" id="ans">${answerHtml(S.res.answer, !S.streamed && !S.shown)}</div>` : `<div class="${cls} live" id="ans"></div>`;
function waitHtml() {
  const hs = [...new Set(S.sites.map((s) => s.host))].slice(0, 5);
  return `<div class="wait3" id="wait">${BIRD}${hs.length ? `<span class="ic">${hs.map((h) => lt(h, "xs")).join("")}</span><span>Reading ${hs.length} site${hs.length === 1 ? "" : "s"}…</span>` : "<span>Searching the web…</span>"}</div>`;
}
function untilText() {
  const u = S.until; const d = typeof u === "number" ? new Date(u) : u ? new Date(u) : null;
  return d && !isNaN(d) ? "until " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "until later today";
}
function noteHtml() {
  if (S.mode === "paused") {
    const why = S.reason === "key" ? "Make a free key at console.groq.com/keys and paste it to Jay in the sidebar. It stays on this computer." : S.reason === "limit" ? "Blue Jay uses free AI accounts with a daily limit. When they are all used up, answers pause until the limit resets. Search still works, and nothing you typed was lost." : "Jay's AI service didn't answer just now, so Blue Jay is showing the sites it found instead. Try Jay again in a minute.";
    const msg = S.reason === "key" ? "Give Jay a free Groq key and he writes an answer here. Until then, here are the sites." : S.reason === "limit" ? `AI answers are paused ${untilText()} because today’s free limit is used up. Here are the sites.` : "AI answers are paused for a moment because Jay is busy. Here are the sites.";
    return `<div class="srnote" id="note">${BIRD}<span>${esc(msg)}</span><button type="button" data-act="why">Why?</button><button type="button" data-act="retry">Try Jay anyway</button></div><p class="why" id="why" hidden>${esc(why)}</p>`;
  }
  if (S.mode === "sites") return `<div class="srnote">${BIRD}<span>Sites only, no AI answer.</span><a href="search.html?q=${encodeURIComponent(q)}">Ask Jay</a></div>`;
  return "";
}
const navHtml = () => S.nav ? `<a class="navr" href="${esc(S.nav.url)}">${lt(S.nav.host, "", S.nav.name)}<div><b>${esc(S.nav.name)}</b><span>${esc(S.nav.host)}</span></div><em>Press Enter to go</em></a>` : "";
const webRows = () => S.sites.map((s, i) => `<a class="wr${i === S.sel ? " on" : ""}" href="${esc(s.url)}" data-src="${i}"><div class="sn">${lt(s.host)}<div><i>${esc(s.host)}</i><u>${esc(crumb(s.url))}</u></div></div><b>${esc(s.title)}</b>${s.snippet ? `<p>${esc(s.snippet)}</p>` : ""}</a>`).join("");
const rollRow = (s, i) => `<a class="sr3 rw${i === S.sel ? " on" : ""}" href="${esc(s.url)}" data-src="${i}"><em>${i + 1}</em><span class="th3" data-th="${esc(s.url)}">${thumbHtml(s)}</span><div style="min-width:0"><b>${esc(s.title)}</b><span>${lt(s.host, "xs")}${esc(s.host)}</span></div></a>`;
function pvwHtml() {
  const s = S.sites[S.sel];
  if (!s) return `<div class="pvw"><div class="pvbx" id="pvbx"><div class="mp2 big"><div class="mt2"><div class="ln" style="width:70%"></div><div class="ln"></div><div class="ln" style="width:55%"></div></div></div></div></div>`;
  return `<div class="pvw" id="pvw"><div class="pvbx" id="pvbx"></div><div class="pf" id="pf"></div></div>`;
}
function paintPreview() {
  const s = S.sites[S.sel], box = $("pvbx"), pf = $("pf"); if (!box || !s) return;
  if (pf) pf.innerHTML = `${lt(s.host, "xs")}<div><b>${esc(s.title)}</b>${esc(s.host)}</div><a class="opn" href="${esc(s.url)}">Open ›</a>`;
  // the real picture of the page is the preview: cropped to the top, filling the box, faded in once
  const pic = pics[s.url];
  if (pic) {
    const img = box.querySelector(":scope > img.pic");
    tourSoon(s.url);
    if (img && box.dataset.k === "pic" + s.url) { swapImg(img, pic); return; }
    box.dataset.k = "pic" + s.url; clearTimeout(waitT);
    box.innerHTML = `<img class="pic fade" data-p src="${esc(pic)}" alt="">`;
    return;
  }
  // no picture yet: a moment of plain white (most pictures come in that time), then the title-and-words card.
  // The live build (the page's code rebuilt here) only if it was asked for in Settings.
  const useLive = live() && window.LB.has(s.url);
  if (!seenAt[s.url]) seenAt[s.url] = Date.now();
  const left = PIC_WAIT - (Date.now() - seenAt[s.url]), wait = !useLive && PREV && !NOPIC && !!(P && P.sitePics) && left > 0;
  const key = (useLive ? "live" : wait ? "wait" : ogOf(s) ? "og" : "card") + s.url;
  if (box.dataset.k === key) return; box.dataset.k = key; clearTimeout(waitT);
  if (useLive) { box.innerHTML = ""; const w = window.LB.el(s.url); if (w) { box.append(w); window.LB.tour(w); if (S.glow && S.glow.i === S.sel) setTimeout(() => window.LB.glow(w, S.glow.t), 700); } return; }
  if (wait) { box.innerHTML = ""; waitT = setTimeout(paintPreview, left + 5); }
  else box.innerHTML = pageHtml(s, { big: true, hi: true });
  askSrc([s.url]);
}

/* The live preview: a page that stays picked for a moment rolls slowly down and back up. The picture of all of it is made
   then, and only for that one. */
const talls = {}; let tourT = 0;
const untour = (e) => e.querySelectorAll(".tall").forEach((x) => x.remove());
addEventListener("resize", () => { untour(document); paintPreview(); });   // it is made for the size of the box
function tourSoon(url) {
  clearTimeout(tourT); if (!TOUR || RM || picStage[url] !== "final") return;
  tourT = setTimeout(async () => {
    const box = $("pvbx"), now = () => box && box.isConnected && S.sites[S.sel] && S.sites[S.sel].url === url && !box.querySelector(".tall");
    if (!now() || document.hidden || !P.siteTall) return;
    const src = talls[url] || (talls[url] = await P.siteTall(url)); if (!src || !now()) return;
    const img = new Image(); img.className = "tall"; img.alt = ""; img.src = src;
    try { await img.decode(); } catch { return; } if (!now()) return;
    // exactly over the picture that is there
    const w = Math.max(box.clientWidth, box.clientHeight * 1280 / 860), far = w * img.naturalHeight / img.naturalWidth - box.clientHeight;
    if (far < 40) return; img.style.width = w + "px"; box.append(img);
    img.animate([{ transform: "none" }, { transform: `translateY(${-far}px)` }], { duration: 4000 + far * 9, easing: "cubic-bezier(.35,.02,.4,1)", direction: "alternate", iterations: Infinity });
  }, 700);
}

// ---------- layouts ----------
function leftHtml(one) { // one = layout 1 (the full left column); layouts 2 and 3 show the answer and note only
  if (S.mode === "loading") return `${waitHtml()}${answerEl(one ? "an3" : "an3 an2")}<div id="sk"><div class="ln" style="width:94%"></div><div class="ln" style="width:82%"></div><div class="ln" style="width:58%"></div></div>`;
  if (S.mode === "answer") return `${answerEl(one ? "an3" : "an3 an2")}${abarHtml()}${one ? `${fupsHtml()}<div class="vds" id="vds">${videosHtml()}</div>` : ""}`;
  if (!S.sites.length && S.mode !== "nav") return `${noteHtml()}<div class="fail">${S.failMsg ? esc(S.failMsg) : "No sites came back for this one."}<p>Try again in a moment, or search on <a href="https://duckduckgo.com/?q=${encodeURIComponent(q)}">DuckDuckGo</a>.</p></div>`;
  return navHtml() + noteHtml() + (one ? webRows() : "");
}
// a re-render (the answer arrived, the sites changed) keeps the preview's picture element, so it doesn't blink
function keepBox(old) { if (old) untour(old);
  const nb = $("pvbx"), s = S.sites[S.sel];
  if (old && nb && old !== nb && s && pics[s.url] && old.dataset.k === "pic" + s.url) { nb.replaceWith(old); old.dataset.keep = "1"; }
}
function render() {
  const m = $("main"), na = S.mode === "paused" || S.mode === "sites" || S.mode === "nav", old = $("pvbx");
  document.querySelectorAll("#lays button").forEach((b) => b.classList.toggle("on", +b.dataset.l === L));
  const card = (s, i) => `<a class="sc2${i === S.sel ? " on" : ""}" href="${esc(s.url)}" data-src="${i}"><span data-th="${esc(s.url)}" style="display:block">${pageHtml(s)}</span><span class="tx"><b>${i + 1} · ${esc(s.title)}</b><span>${esc(s.url)}</span></span></a>`;
  const t3 = (s, i) => `<a class="t3b${i === S.sel ? " on" : ""}" href="${esc(s.url)}" data-src="${i}"><span data-th="${esc(s.url)}" style="display:block">${pageHtml(s)}</span><div style="min-width:0"><b><span class="rk">${i + 1}</span>${esc(s.title)}</b><span>${esc(s.url)}</span>${s.snippet ? `<p>${esc(s.snippet.length > 90 ? s.snippet.slice(0, 88) + "…" : s.snippet)}</p>` : ""}</div></a>`;
  if (L === 2) m.innerHTML = `<div class="l2"><div id="lft">${leftHtml(false)}</div><div class="g2c" id="cards">${S.sites.map(card).join("")}</div></div>`;
  else if (L === 3) m.innerHTML = `<div class="g3"><div id="lft">${leftHtml(false)}</div><div id="cards"><div class="top3b">${S.sites.slice(0, 3).map(t3).join("")}</div>${S.sites.length > 3 ? `<div class="gd">GO DEEPER</div><div class="roll" id="roll"><div class="rin">${S.sites.slice(3).map((s, i) => rollRow(s, i + 3)).join("")}</div></div>` : ""}</div></div>`;
  else if (L === 4) m.innerHTML = `<div class="g4${!S.sites.length && S.mode === "answer" ? " lone" : ""}"><div class="rgt" id="rgt">${rightHtml(na)}</div><div class="lft" id="lft">${leftHtml(true)}</div></div>`;
  else m.innerHTML = `<div class="g1n${na ? " na" : ""}"><div class="lft" id="lft">${leftHtml(true)}</div><div class="rgt" id="rgt">${rightHtml(na)}</div></div>`;
  keepBox(old); afterPaint();
}
const tile = (s, i) => `<a class="tl4${i === S.sel ? " on" : ""}" href="${esc(s.url)}" data-src="${i}" title="${esc(s.title)}"><span class="th3" data-th="${esc(s.url)}">${thumbHtml(s)}</span><span>${esc(s.host)}</span></a>`;
const rightHtml = (na) => L === 4 ? pvwHtml() + `<div class="strip" id="roll">${S.sites.map(tile).join("")}</div>` : pvwHtml() + (na ? "" : `<div class="roll" id="roll"><div class="rin">${S.sites.map(rollRow).join("")}</div></div>`);
function paintSites() { // the sites changed while the answer is still being written: leave the answer alone
  const na = S.mode !== "loading" && S.mode !== "answer";
  if ((L === 1 || L === 4) && $("rgt")) { const old = $("pvbx"); $("rgt").innerHTML = rightHtml(na); keepBox(old); const w = $("wait"); if (w) w.outerHTML = waitHtml(); afterPaint(); }
  else if (S.mode === "loading" && $("ans") && $("ans").dataset.n) { const keep = $("ans"); render(); $("ans").replaceWith(keep); }
  else render();
}
function afterPaint() {
  const b = $("pvbx"); if (b) { if (b.dataset.keep) delete b.dataset.keep; else b.dataset.k = ""; }
  paintPreview(); rollCurve($("roll"));
}
function rollCurve(r) { // the gentle curve: rows tip back (up to about 16°) as they move away from the middle
  if (!r) return; const c = r.getBoundingClientRect(); if (!c.height) return; const mid = c.top + c.height / 2;
  r.querySelectorAll(".rw").forEach((e) => {
    const b = e.getBoundingClientRect(), d = Math.max(-1.3, Math.min(1.3, (b.top + b.height / 2 - mid) / (c.height / 2)));
    e.style.transform = true ? "" : `perspective(900px) rotateX(${(-d * 16).toFixed(1)}deg) scale(${(1 - 0.03 * d * d).toFixed(3)})`;
    
  });
}
document.addEventListener("scroll", (e) => { if (e.target.classList && e.target.classList.contains("roll")) rollCurve(e.target); }, true);
addEventListener("resize", () => rollCurve($("roll")));

function select(i, scroll) {
  if (!S.sites.length) return;
  S.sel = Math.max(0, Math.min(S.sites.length - 1, i));
  document.querySelectorAll("[data-src]").forEach((x) => x.classList.toggle("on", +x.dataset.src === S.sel));
  paintPreview();
  if (scroll) { const r = document.querySelector(`[data-src="${S.sel}"]`); if (r) r.scrollIntoView({ block: "nearest", behavior: RM ? "auto" : "smooth" }); }
}
// open a site the same way a click on a result does (cypher-page.js hands it to the engine, which may have it preloaded)
function openUrl(u) {
  if (!safeUrl(u)) return;
  const a = document.createElement("a"); a.href = u; a.hidden = true; document.body.append(a); a.click(); a.remove();
}

// ---------- All: Jay's answer ----------
let hooked = false;
async function runAll() {
  document.title = q + " · Blue Jay Search";
  S = { mode: "loading", sites: [], sel: 0 }; SRC = [];
  render();
  if (!hooked && P) {
    hooked = true;
    P.onSources((d) => {
      if (S.mode !== "loading" || !d) return;
      if (d.checking) { const w = $("wait"); if (w) w.lastElementChild.textContent = "Taking a closer look: checking reviews and prices for " + d.checking.join(", ") + "…"; return; }
      S.early = d;
      const ss = toSites(d.sources, d.web); if (!ss.length) return;
      S.sites = ss; S.sel = 0; askAll(); paintSites();
    });
    P.onAnswerPart((t) => {
      if (S.mode !== "loading") return;
      const el = $("ans"); if (!el) return;
      const sk = $("sk"); if (sk) sk.remove();
      S.streamed = true; streamInto(el, t);
    });
  }
  const res = P ? await P.search(q).catch((e) => ({ error: String((e && e.message) || e) })) : { error: "Open this page in Blue Jay." };
  if (!res || res.limit || res.error || typeof res.answer !== "string") return paused(res || {});
  SRC = (res.sources || []).filter((s) => safeUrl(s.url)).map((s) => ({ ...s, host: s.host || hostOf(s.url) }));
  const ss = toSites(res.sources, res.web);
  const keepSel = S.sites[S.sel] && ss.findIndex((x) => x.url === S.sites[S.sel].url);
  S.res = res; S.sites = ss; S.sel = keepSel > 0 ? keepSel : 0; S.mode = "answer";
  render(); S.shown = true; askAll();
  if (P.videos) P.videos(q).then((r) => {
    S.videos = ((r && r.videos) || []).filter((v) => safeUrl(v.url)).map((v) => ({ url: v.url, yt: /^[\w-]{6,15}$/.test(v.yt || "") ? v.yt : "", host: v.host || hostOf(v.url), title: String(v.title || "").replace(/\s*[-|]\s*YouTube$/, "") }));
    const box = $("vds"); if (box) box.innerHTML = videosHtml();
  }).catch(() => {});
}
async function paused(res) {
  S.mode = "paused"; S.reason = res.key ? "key" : res.limit ? "limit" : "error"; S.until = res.until || res.resetAt || null; S.res = null; SRC = [];
  let ss = S.early ? toSites([], (S.early.web && S.early.web.length ? S.early.web : S.early.sources) || []) : [];
  if (!ss.length && P && P.web) {
    const r = await P.web(q).catch(() => null);
    ss = r && r.results ? toSites([], r.results) : [];
    if (!ss.length) S.failMsg = (r && r.error) || "";
  }
  S.sites = ss; S.sel = 0; render(); askAll();
}

// ---------- Sites only (t=sites): the web results layout, no answer ----------
async function runSites() {
  document.title = q + " · Sites · Blue Jay";
  S = { mode: "sites", sites: [], sel: 0 }; render();
  const r = P ? await P.web(q).catch(() => null) : null;
  S.sites = r && r.results ? toSites([], r.results) : []; if (!S.sites.length) S.failMsg = (r && r.error) || "";
  render(); askAll();
}

// ---------- a website name ("youtube", "x.com"): the real site as one big result ----------
async function runNav(site, quick) {
  document.title = q + " · Blue Jay Search";
  const top = site.top[0];
  S = { mode: "nav", nav: { url: top.url, host: top.host || hostOf(top.url), name: (site.site && site.site.name) || top.name || siteName(hostOf(top.url)) }, sites: toSites([], site.top), sel: 0 };
  render(); askAll();
  const r = await quick; if (!r || !r.top) return;
  const more = toSites([], r.top.filter((c) => !/\.pdf($|\?)/i.test(c.url || "")));
  const have = new Set(S.sites.map((s) => s.url));
  const add = more.filter((s) => !have.has(s.url)); if (!add.length) return;
  S.sites = S.sites.concat(add).slice(0, 10); render(); askAll();
}
function domainSite(v) { // typed an address the engine doesn't know by name
  const m = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com|org|net|io|edu|gov|app|dev|co|ai|tv|me|us|uk))(\/\S*)?$/i.exec(v);
  if (!m) return null;
  const host = m[1].toLowerCase().replace(/^www\./, ""), url = "https://" + m[1].toLowerCase() + (m[2] || "/");
  const name = siteName(host);
  return { site: { name: name.length <= 2 ? host : name }, top: [{ url, name, host, what: "" }] };
}

// ---------- instant answers worked out on this computer (instant.js) ----------
function showInstant(a) {
  document.title = q + " · Blue Jay Search";
  S = { mode: "instant", sites: [], sel: 0 };
  $("main").innerHTML = `<div class="l2"><div class="wait3">${BIRD}<span>${esc(a.title)}</span></div><div class="an3" style="font-size:44px;line-height:1.15">${esc(a.value)}</div><div class="abar"><button type="button" data-act="icopy">Copy</button><a class="lnk" href="search.html?t=sites&q=${encodeURIComponent(q)}" style="color:var(--acc);text-decoration:underline">Search the web instead</a><span class="wb">${esc(a.sub)}</span></div></div>`;
  S.instant = a;
}

// ---------- tabs ----------
function failed(msg, link) { $("main").innerHTML = `<div class="fail">${esc(msg || "That didn't work this time.")}<p>Try again in a moment${safeUrl(link) ? `, or <a href="${esc(link)}">open it on the site itself</a>` : ""}.</p></div>`; }
function tabLoading() { $("main").innerHTML = `<div class="tabb"><div class="ln" style="width:60%"></div><div class="ln" style="width:80%"></div><div class="ln" style="width:70%"></div></div>`; }
async function runImages() {
  document.title = q + " · Images · Blue Jay"; tabLoading();
  const r = await P.images(q, "1").catch(() => ({ error: "Image search is busy. Try again." }));
  if (!r || r.error) return failed(r && r.error, r && r.link);
  const im = (r.images || []).filter((x) => safeUrl(x.thumb) || /^data:image\//.test(x.thumb || ""));
  if (!im.length) return failed("No pictures found for this one.");
  $("main").innerHTML = `<div class="tabb"><div class="igr">${im.map((x) => `<a href="${esc(safeUrl(x.page) || safeUrl(x.full) || "#")}" title="${esc(x.title || "")}"><span class="im"><img src="${esc(x.thumb)}" alt="${esc(x.title || "")}" referrerpolicy="no-referrer" loading="lazy" data-fb="rm"></span><span>${esc(x.source || hostOf(x.page) || "")}</span></a>`).join("")}</div></div>`;
}
async function runVideos() {
  document.title = q + " · Videos · Blue Jay"; tabLoading();
  const r = await P.videos(q).catch(() => ({ error: "Video search is busy. Try again." }));
  if (!r || r.error) return failed(r && r.error, r && r.link);
  const v = (r.videos || []).filter((x) => safeUrl(x.url));
  if (!v.length) return failed("No videos found for this one.");
  $("main").innerHTML = `<div class="tabb">${v.map((x) => { const h = x.host || hostOf(x.url); return `<a class="vr" href="${esc(x.url)}"><span class="th"><span class="nv">${esc(h)}</span><img src="/api/preview?of=${encodeURIComponent(x.url)}" alt="" data-fb="rm"></span><div style="min-width:0"><b>${esc(String(x.title || "").replace(/\s*[-|]\s*YouTube$/, ""))}</b><span>${esc(h)}${x.snippet ? " · " + esc(x.snippet.slice(0, 120)) : ""}</span></div></a>`; }).join("")}</div>`;
}
function listTab(items, withDate) {
  return `<div class="srcs">${items.map((s, i) => `<a class="sr3" href="${esc(s.url)}"><em>${i + 1}</em>${lt(s.host)}<div style="min-width:0"><b>${esc(s.title)}</b><span>${esc(withDate && s.date ? s.host + " · " + String(s.date).slice(0, 10) : crumb(s.url))}</span></div></a>`).join("")}</div>`;
}
async function runNews() {
  document.title = q + " · News · Blue Jay"; tabLoading();
  const r = await P.news(q).catch(() => ({ error: "News search is busy. Try again." }));
  if (!r || r.error) return failed(r && r.error, r && r.link);
  const n = toSites([], r.news || []);
  if (!n.length) return failed("No news found for this one.");
  $("main").innerHTML = `<div class="tabb">${r.brief ? `<p class="brief">${esc(r.brief)}</p>` : ""}${listTab(n, true)}</div>`;
}
async function runShopping() { // no shopping feed in the engine yet: plain web results for buying it
  document.title = q + " · Shopping · Blue Jay"; tabLoading();
  const r = await P.web("buy " + q).catch(() => null);
  const s = r && r.results ? toSites([], r.results) : [];
  if (!s.length) return failed((r && r.error) || "No shops found for this one.");
  $("main").innerHTML = `<div class="tabb">${listTab(s, false)}</div>`;
}

// ---------- clicks, hovers and keys ----------
let dwellT = 0, dwellI = -1;
document.addEventListener("pointerover", (e) => {
  document.querySelectorAll(".hot").forEach((x) => x.classList.remove("hot"));
  const c = e.target.closest && e.target.closest(".ct");
  if (c) { document.querySelectorAll(`[data-src="${c.dataset.c}"],.ct[data-c="${c.dataset.c}"]`).forEach((x) => x.classList.add("hot")); return; }
  const r = e.target.closest && e.target.closest("[data-src]");
  const i = r ? +r.dataset.src : -1;
  if (i !== dwellI) { clearTimeout(dwellT); dwellI = i; if (i >= 0) dwellT = setTimeout(() => picNow(i), 60); } // on the row for 60 ms: its picture first
  if (r && i !== S.sel) select(i);
});
// heading for a row: where the pointer will be in about 150 ms, at its current speed; that row's picture starts now
let mv = null, mvAt = 0;
document.addEventListener("pointermove", (e) => {
  const now = e.timeStamp || performance.now();
  if (now - mvAt < 40) return;
  const prev = mv; mv = { x: e.clientX, y: e.clientY, t: now }; mvAt = now;
  if (!prev || !S.sites.length || now - prev.t > 200) return;
  const dt = now - prev.t || 1, vx = (mv.x - prev.x) / dt, vy = (mv.y - prev.y) / dt;
  if (Math.abs(vx) + Math.abs(vy) < 0.15) return;
  const el = document.elementFromPoint(mv.x + vx * 150, mv.y + vy * 150), r = el && el.closest && el.closest("[data-src]");
  if (r) picNow(+r.dataset.src);
}, { passive: true });
async function copyText(btn, text) {
  let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch {}
  const label = btn.lastChild && btn.lastChild.nodeType === 3 ? btn.lastChild : null, was = label ? label.textContent : btn.textContent;
  if (label) label.textContent = ok ? "Copied" : "Couldn't copy"; else btn.textContent = ok ? "Copied" : "Couldn't copy";
  btn.classList.toggle("ok", ok);
  setTimeout(() => { if (label) label.textContent = was; else btn.textContent = was; btn.classList.remove("ok"); }, 1400);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest ? e.target.closest("button") : null; if (!t) return;
  if (t.classList.contains("ct")) {
    const i = +t.dataset.c, par = t.closest("p,li"), txt = par ? par.cloneNode(true) : null;
    if (txt) txt.querySelectorAll(".ct").forEach((x) => x.remove());
    S.glow = { i, t: txt ? txt.textContent : "" }; select(i, true);
    const w = document.querySelector("#pvbx .lbpage"); if (w) window.LB.glow(w, S.glow.t);
    return;
  }
  const act = t.dataset.act, cite = t.dataset.cite;
  if (act === "copy" && S.res) copyText(t, plain(S.res.answer));
  else if (act === "icopy" && S.instant) copyText(t, S.instant.copy || S.instant.value);
  else if (act === "srcs") {
    const r = $("roll"), box = r || $("cards");
    if (r) { r.scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }); r.classList.add("flash"); setTimeout(() => r.classList.remove("flash"), 900); select(0); }
    else if (box) box.scrollIntoView({ behavior: RM ? "auto" : "smooth" });
  } else if (act === "apa") {
    const c = $("cites"); if (!c) return;
    if (c.hidden) c.innerHTML = citesHtml();
    c.hidden = !c.hidden; t.setAttribute("aria-expanded", String(!c.hidden));
  } else if (cite && window.CypherCite) {
    const C = window.CypherCite;
    C.copy(t.dataset.i === "all" ? C.all(SRC, cite) : (cite === "apa" ? C.apa : C.mla)(SRC[+t.dataset.i]), t);
  } else if (act === "why") { const w = $("why"); if (w) w.hidden = !w.hidden; }
  else if (act === "retry") runAll();
});
$("lays").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || +b.dataset.l === L) return;
  layTo(+b.dataset.l); if (P && P.setLayout) P.setLayout(L).catch(() => {});
});
function layTo(n) {
  L = n;
  if (vert === "all" && ["loading", "answer", "paused", "sites", "nav"].includes(S.mode)) {
    const keep = S.mode === "loading" && $("ans") && $("ans").dataset.n ? $("ans") : null;
    render(); if (keep && $("ans")) { keep.className = (L === 1 || L === 4 ? "an3" : "an3 an2") + " live"; $("ans").replaceWith(keep); }
  } else document.querySelectorAll("#lays button").forEach((x) => x.classList.toggle("on", +x.dataset.l === L));
}
const LAYS = [1, 2, 3, 4], INTO = ["fade", "sharp", "rise", "wipe"];
function looks(i) { TOUR = i.tour !== false; document.documentElement.dataset.into = INTO.includes(i.into) ? i.into : "sharp"; }
/* changed in Settings while this page is open */
window.bjLook = (i) => { looks(i); if (!TOUR) { clearTimeout(tourT); untour(document); } if (LAYS.includes(+i.layout) && +i.layout !== L) layTo(+i.layout); };
const tabOf = vert === "sites" || vert === "web" ? "all" : vert;
document.querySelectorAll("#tabs button").forEach((b) => {
  b.classList.toggle("on", b.dataset.v === tabOf);
  b.addEventListener("click", () => { const v = b.dataset.v, val = $("q").value.trim() || q; if (!val) return; window.bjSearch("?q=" + encodeURIComponent(val) + (v === "all" ? "" : "&t=" + v)); });
});
$("q").value = q;
$("f").addEventListener("submit", (e) => {
  e.preventDefault(); const v = $("q").value.trim(); if (!v) return;
  if (S.nav && v === q) { openUrl(S.nav.url); return; } // a site name: Enter goes straight there
  const keep = vert === "all" ? "" : "&t=" + (vert === "web" ? "sites" : vert);
  window.bjSearch("?q=" + encodeURIComponent(v) + keep);
});
// search while you type: the engine starts on it after a short pause so Enter shows the answer sooner
let warmT = 0, warmT2 = 0;
$("q").addEventListener("input", () => {
  clearTimeout(warmT); clearTimeout(warmT2); const v = $("q").value.trim(); if (!v || !P || !P.warm) return;
  if (v.length < 2 || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v) || (window.cypherInstant && window.cypherInstant(v))) { P.warm(v).catch(() => {}); return; }
  warmT = setTimeout(() => P.warm(v).catch(() => {}), 250);
  if (v.split(/\s+/).length >= 3) warmT2 = setTimeout(() => P.warm(v, true).catch(() => {}), 700);
});
document.addEventListener("keydown", (e) => {
  if (!S.sites.length && !S.nav) return;
  if (document.activeElement === $("q")) { if (e.key === "ArrowDown" && S.sites.length) { $("q").blur(); select(0, true); e.preventDefault(); } return; }
  if (e.target.closest && e.target.closest("input,textarea")) return;
  if (e.key === "ArrowDown") { select(S.sel + 1, true); e.preventDefault(); }
  else if (e.key === "ArrowUp") { if (S.sel === 0) $("q").focus(); else select(S.sel - 1, true); e.preventDefault(); }
  else if (e.key === "Enter" && !e.target.closest("a,button")) { const s = S.sites[S.sel]; if (s) openUrl(s.url); else if (S.nav) openUrl(S.nav.url); }
});

// ---------- start ----------
(async () => {
  try {
    const info = P ? await P.theme() : {};
    L = LAYS.includes(+info.layout) ? +info.layout : 1; looks(info);
    PREV = info.previews !== false; LIVE = info.live !== false;
    DEV = info.device || DEV; document.documentElement.classList.add("perf-" + (DEV.tier || "balanced"));
  } catch {}
  document.querySelectorAll("#lays button").forEach((b) => b.classList.toggle("on", +b.dataset.l === L));
  if (!q) { $("main").innerHTML = `<div class="empty"><h1>Ask anything.</h1><p>Jay writes a quick answer, then you pick the site you want.</p></div>`; $("q").focus(); return; }
  if (!P) { $("main").innerHTML = `<div class="fail">Open this page in Blue Jay.</div>`; return; }
  if (vert === "images") return runImages();
  if (vert === "videos") return runVideos();
  if (vert === "news") return runNews();
  if (vert === "shopping") return runShopping();
  if (vert === "sites" || vert === "web") return runSites();
  const inst = window.cypherInstant && window.cypherInstant(q);
  if (inst) return showInstant(inst);
  const known = P.known ? await P.known(q).catch(() => null) : null;
  const site = known && known.top && known.top.length && safeUrl(known.top[0].url) ? known : domainSite(q);
  if (site) return runNav(site, P.quick ? P.quick(q).catch(() => null) : null);
  runAll();
})();
})();
