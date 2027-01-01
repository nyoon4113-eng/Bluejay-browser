/* What the search page (search.js) stands on in Blue Jay: results from the program, answers from Jay, and pictures of
   the pages drawn by PRISM. The page keeps its design; this only gives it the calls it makes. */
(() => {
const page = window.cipherPage, get = (call, q) => fetch("/api/" + call + "?" + new URLSearchParams(q));
const found = {}, web = (q) => (found[q] = found[q] || get("search", { q }).then((r) => r.json()).then((r) => { if (r.error) delete found[q]; return r; }).catch(() => ({ results: [], error: "The search did not come back. Try again." })));
let sources = () => {}, part = () => {}, pic = () => {}, og = () => {};
/* Pictures: a few pages at a time, and the one under the mouse at once. Every page shows its first look, its words and
   colors, before any of them goes on to what its scripts and pictures add. */
const line = [], rest = new Map(), asked = new Set(); let busy = 0;
async function first(url) { const f = await look(url, 0); if (f && !f.done) rest.set(url, f.seen); }
async function finish(url, seen) { rest.delete(url); for (let last = false; !last;) { const f = await look(url, seen); if (!f) return; ({ seen, done: last } = f); } }
async function draw(url) { if (!rest.has(url)) await first(url); if (rest.has(url)) await finish(url, rest.get(url)); }
async function look(url, seen) {
  const got = await picture({ of: url, seen }); if (!got) return null;
  pic(url, got.src, got.f.done ? "final" : "early");
  return got.f;
}
async function picture(q) {
  const r = await get("peek", { w: 1280, h: 860, scale: 0.7, ...q }); if (!r.ok) return null;
  const f = JSON.parse(r.headers.get("x-frame")), [w, h] = f.size, px = new Uint8ClampedArray(await r.arrayBuffer());
  // One that comes out blank is worth less than the page's title and words.
  let ink = 0, all = 0; for (let i = 4000; i < px.length; i += 404) { all++; if (Math.abs(px[i] - px[0]) + Math.abs(px[i + 1] - px[1]) + Math.abs(px[i + 2] - px[2]) > 24) ink++; }
  if (ink < all * 0.006) return f;
  const c = new OffscreenCanvas(w, h); c.getContext("2d").putImageData(new ImageData(px, w, h), 0, 0);
  return { f, src: URL.createObjectURL(await c.convertToBlob({ type: "image/jpeg", quality: 0.9 })) };
}
function next() { if (line.length) return first(line.shift()); const [url, seen] = rest.entries().next().value; return finish(url, seen); }
function more() { while (busy < 4 && (line.length || rest.size)) { busy++; next().catch(() => {}).finally(() => { busy--; more(); }); } }
const want = (urls) => { for (const u of urls) if (!asked.has(u)) { asked.add(u); line.push(u); } more(); };
const calls = {
  theme: async () => { const l = (await page.look()) || {}; document.documentElement.dataset.theme = l.light ? "light" : "dark"; return { layout: l.layout, into: l.into, tour: l.tour, previews: l.previews, live: false, device: { tier: "balanced", snaps: 4, og: true } }; },
  setLayout: async (n) => page.layout(n),
  web, known: async () => null, warm: async (q) => { await web(q); },
  search: async (q) => {
    // The sites show as soon as they come, if they are about the question; Jay looks it up himself at the same time.
    const from = performance.now(), first = web(q).then((w) => { if (w.good) sources({ sources: [], web: w.results }); return w; });
    const a = await page.answer({ q }); if (a && !a.error) part(a.answer + "\n"); // it does not wait for a slow search
    const w = await first, list = w.good || !a || a.error || !a.sources.length ? w.results || [] : [];
    if (!a || a.error) { sources({ sources: [], web: list }); return { key: /Groq key/i.test((a || {}).error || ""), limit: /out of free messages/i.test((a || {}).error || ""), error: (a || {}).error || "no answer" }; }
    const words = Object.fromEntries((w.results || []).map((r) => [r.url, r.snippet]));
    return { ...a, sources: a.sources.map((s) => ({ ...s, snippet: words[s.url] || "" })), web: list, ms: performance.now() - from, via: "Jay" };
  },
  onSources: (f) => { sources = f; }, onAnswerPart: (f) => { part = f; },
  videos: async (q) => { const r = await web(q + " youtube video"); return { videos: (r.good ? r.results : []).filter((x) => /(youtube\.com\/watch|youtu\.be\/|vimeo\.com\/\d)/.test(x.url)) }; },
  news: async (q) => { const r = await web(q + " latest news"); return { news: r.good ? r.results : [], error: r.error }; },
  sitePics: async (urls) => { want(urls); return { ok: true }; }, sitePicNow: async (u) => { if (line.includes(u) || rest.has(u) || !asked.has(u)) { asked.add(u); const at = line.indexOf(u); if (at >= 0) line.splice(at, 1); draw(u).catch(() => {}); } return { ok: true }; }, onSitePic: (f) => { pic = f; },
  sitePreviews: async (urls) => { for (const u of urls) { const src = "/api/preview?of=" + encodeURIComponent(u), i = new Image(); i.onload = () => { if (i.naturalWidth >= 200) og(u, src); }; i.src = src; } }, onSiteOg: (f) => { og = f; },
  siteTall: async (u) => { const t = await picture({ of: u, deep: 2600 }).catch(() => null); return t && t.src; },   // the page further down than it shows
  onSiteSrc: () => {},
};
window.cipherPage = calls;
/* Links and new searches open in the tab, so Back comes back here. */
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]"); if (!a) return; e.preventDefault(); const u = new URL(a.href);
  if (u.origin !== location.origin) page.go(a.href); else if (/search\.html$/.test(u.pathname)) page.go("bluejay://search" + u.search);
});
/* A result the mouse rests on is asked for before it is clicked. */
let resting = 0;
document.addEventListener("mouseover", (e) => {
  clearTimeout(resting); const a = e.target.closest("a[href]"); if (!a || new URL(a.href).origin === location.origin) return;
  resting = setTimeout(() => fetch("/api/soon", { method: "POST", body: JSON.stringify({ url: a.href }) }), 80);
});
window.bjSearch = (s) => page.go("bluejay://search" + s);
})();
