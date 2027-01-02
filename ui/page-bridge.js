/* Cypher Core bridge for Cypher's own pages shown in tabs (new tab page...). Same idea as engine-bridge.js:
   the page is unprivileged and asks the browser window for things through messages ("up" / "down"). */
(() => {
  const replies = new Map(); let nextId = 1;
  const post = (msg) => window.postMessage({ cy: true, dir: "up", page: true, ...msg }, "*");
  addEventListener("message", (e) => {
    const m = e.data;
    if (!m || !m.cy || m.dir !== "down" || m.type !== "reply") return;
    const r = replies.get(m.id); if (r) { replies.delete(m.id); r(m.value); }
  });
  // The page can load before the browser window is ready (first tab at startup): ask again until answered.
  const call = (method, args, once) => new Promise((resolve) => {
    const id = nextId++; let tries = 0;
    replies.set(id, (v) => { clearInterval(timer); resolve(v); });
    const ask = () => { if (++tries > 40) { clearInterval(timer); replies.delete(id); resolve(null); } else post({ type: "call", id, method, args }); };
    const timer = once ? 0 : setInterval(ask, 400); ask();
  });
  const send = (method, args) => post({ type: "call", id: 0, method, args });
  const api = { info: () => call("info", []), weather: () => call("weather", []), setArea: (t) => call("setArea", [t]), icons: (h) => call("icons", [h]), go: (q) => send("go", [q]), open: (u) => send("open", [u]), home: () => call("home", []), homeOff: (l) => send("homeOff", [l]), panel: (p) => send("panel", [p]), openRewards: () => send("openRewards", []), openIdentity: () => send("openIdentity", []), switchSpace: (id) => send("switchSpace", [id]), siteWarm: (u) => send("siteWarm", [u]), note: (t) => send("note", [t]), look: () => call("look", []), layout: (n) => send("layout", [n]), answer: (m) => call("answer", [m], true), allowRisky: (u, insecure) => call("allowRisky", [u, !!insecure]) };
  const stub = (name) => new Proxy(function () {}, { apply: () => Promise.resolve(/list$/i.test(name) ? [] : {}), get: (_t, p) => (typeof p !== "string" || p === "then" ? undefined : stub(p)) });
  window.cipherPage = new Proxy(api, { get: (t, n) => (n in t ? t[n] : typeof n !== "string" || n === "then" ? undefined : stub(n)) });
})();
