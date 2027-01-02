/* Visual history: every page that was visited, as its picture, on a line of time with a row for each Space. Dragging goes
   back in time; the page under the white line is shown big, and its whole sitting can be opened again. */
window.bjTime = (box, { visits, spaces, pic, open, again }) => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"), RM = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const hour = (at) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), day0 = (at) => new Date(at).setHours(0, 0, 0, 0);
  const day = (at) => { const n = Math.round((day0(Date.now()) - day0(at)) / 864e5); return n === 0 ? "Today" : n === 1 ? "Yesterday" : n < 7 ? new Date(at).toLocaleDateString("en-US", { weekday: "long" }) : new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric" }); };
  const all = visits.slice(0, 300).reverse().map((v) => ({ ...v, t: v.t || host(v.u) })), rows = spaces.filter((s) => all.some((v) => v.s === s.id)), TILE = 116, ROW = 104, SIT = 30 * 60e3;
  // An hour away from the computer is not an hour wide: time without pages is drawn short.
  let x = 0, before = null; const end = {}, last = {}, sits = [], marks = [];
  for (const v of all) {
    const gap = before ? v.at - before.at : 0, turn = before && day0(v.at) !== day0(before.at);
    if (before) x += turn ? 190 : gap > SIT ? 110 : 26 + Math.min(40, gap / 6e4);
    x = Math.max(x, (end[v.s] ?? -1e9) + TILE + 8); end[v.s] = v.x = x; v.row = Math.max(0, rows.findIndex((s) => s.id === v.s));
    let sit = last[v.s]; if (!sit || v.at - sit.to > SIT) { sit = last[v.s] = { s: v.s, row: v.row, l: [], from: v.at, to: v.at }; sits.push(sit); }
    sit.l.push(v); sit.to = v.at; v.sit = sit;
    if (!before || turn) marks.push({ x, day: day(v.at), at: hour(v.at) }); else if (x - marks.at(-1).x > 130) marks.push({ x, at: hour(v.at) });
    before = v;
  }
  const esth = (v) => `<span class="tp0">${esc(v.t[0].toUpperCase())}<img src="${esc(pic(v.u))}" alt="" draggable="false" loading="lazy" data-of="${esc(v.u)}"></span>`;
  box.innerHTML = `<div class="tnow"></div><div class="ttrk" tabindex="0" role="slider" aria-label="Time" aria-valuetext=""><div class="tin">${marks.map((m) => `<i class="tmk${m.day ? " d" : ""}" style="left:${m.x}px">${m.day ? `<b>${m.day}</b>` : ""}${m.at}</i>`).join("")}${sits.map((s) => `<i class="tsit" style="left:${s.l[0].x - 6}px;top:${44 + s.row * ROW}px;width:${s.l.at(-1).x - s.l[0].x + TILE + 12}px;--c:${esc(spaces.find((q) => q.id === s.s)?.color || "#888")}"></i>`).join("")}${all.map((v, i) => `<div class="tvs" data-n="${i}" style="left:${v.x}px;top:${50 + v.row * ROW}px">${esth(v)}<small>${esc(v.t)}</small></div>`).join("")}</div>${rows.map((s, i) => `<em style="top:${50 + i * ROW}px">${esc(s.name)}</em>`).join("")}<div class="thd"><b></b></div></div>`;
  // A page without a picture of its own shows the one its site gives, or its letter.
  box.addEventListener("error", (e) => { const i = e.target; if (i.tagName !== "IMG") return; if (!i.dataset.two) { i.dataset.two = 1; i.src = "/api/preview?of=" + encodeURIComponent(i.dataset.of); } else i.remove(); }, true);
  const trk = box.querySelector(".ttrk"), tin = box.querySelector(".tin"), now = box.querySelector(".tnow"), head = box.querySelector(".thd b"), tiles = [...box.querySelectorAll(".tvs")]; trk.style.height = 82 + rows.length * ROW + "px";
  const most = all.at(-1).x; let at = most, on = null, d = null, v = 0;
  const near = () => all.reduce((a, b) => (Math.abs(b.x - at) < Math.abs(a.x - at) ? b : a));
  function draw() {
    at = Math.min(most, Math.max(0, at)); tin.style.transform = `translateX(${trk.clientWidth / 2 - at - TILE / 2}px)`; const n = near(); if (n === on) return; on = n;
    tiles.forEach((e, i) => e.classList.toggle("on", all[i] === n)); head.textContent = `${day(n.at)}, ${hour(n.at)}`; trk.setAttribute("aria-valuetext", n.t);
    const k = n.sit.l.length; now.innerHTML = `<button class="tbig" data-open aria-label="Open ${esc(n.t)}">${esth(n)}</button><div class="tsay"><small>${esc(spaces.find((s) => s.id === n.s)?.name || "")}, ${day(n.at)} at ${hour(n.at)}</small><h4>${esc(n.t)}</h4><small>${esc(host(n.u))}</small><div><button class="tgo" data-open>Open</button>${k > 1 ? `<button class="tgo two" data-again>Open all ${Math.min(12, new Set(n.sit.l.map((q) => q.u)).size)} from this sitting</button>` : ""}</div></div>`;
  }
  const to = (x1) => { const a = at, t0 = performance.now(); x1 = Math.min(most, Math.max(0, x1)); if (RM) { at = x1; draw(); return; } const f = (t) => { if (!box.isConnected || d) return; const k = Math.min(1, (t - t0) / 380); at = a + (x1 - a) * (1 - (1 - k) ** 3); draw(); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  trk.addEventListener("pointerdown", (e) => { if (e.button) return; d = { x: e.clientX, at, e: e.target.closest(".tvs"), far: 0 }; v = 0; trk.setPointerCapture(e.pointerId); });
  trk.addEventListener("pointermove", (e) => { if (!d) return; const o = at; d.far = Math.max(d.far, Math.abs(e.clientX - d.x)); if (d.far < 4) return; at = d.at - (e.clientX - d.x); v = at - o; draw(); });
  trk.addEventListener("pointerup", () => { const q = d; d = null; if (!q) return; if (q.far < 4) { if (q.e) { const n = all[q.e.dataset.n]; n === on && Math.abs(at - n.x) < 2 ? open(n) : to(n.x); } return; } const f = () => { if (d || Math.abs(v) < 0.4 || !box.isConnected || RM) return; at += v; v *= 0.93; draw(); requestAnimationFrame(f); }; f(); });
  trk.addEventListener("pointercancel", () => { d = null; });
  trk.addEventListener("wheel", (e) => { e.preventDefault(); at += e.deltaX || e.deltaY; draw(); }, { passive: false });
  trk.addEventListener("keydown", (e) => { const i = all.indexOf(on), n = { ArrowLeft: all[i - 1], ArrowRight: all[i + 1], Home: all[0], End: all.at(-1) }[e.key]; if (n) { e.preventDefault(); e.stopPropagation(); to(n.x); } else if (e.key === "Enter") { e.stopPropagation(); open(on); } });
  now.addEventListener("click", (e) => { if (e.target.closest("[data-again]")) again([...new Map(on.sit.l.map((q) => [q.u, q])).values()].slice(-12), on); else if (e.target.closest("[data-open]")) open(on); });
  new ResizeObserver(() => { if (box.isConnected) draw(); }).observe(trk); draw();
  return { search: (q) => { q = q.trim().toLowerCase(); let hit = null; all.forEach((n, i) => { const ok = !q || (n.t + " " + n.u).toLowerCase().includes(q); tiles[i].classList.toggle("no", !ok); if (ok && q) hit = n; }); if (hit) to(hit.x); } };
};
