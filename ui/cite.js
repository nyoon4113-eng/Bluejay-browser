// Cypher citations: APA 7 and MLA 9 for web pages. Shared by the search page and the Ask panel.
(() => {
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function siteName(host) { const parts = host.replace(/^(www|m|en)\./, "").split("."), two = parts.length > 2 && /^(co|com|net|org|gov|ac|edu)$/.test(parts[parts.length - 2]) && parts[parts.length - 1].length === 2; const base = parts[parts.length - (two ? 3 : 2)] || host; /* bbc.co.uk -> BBC */ const tld = parts[parts.length - 1]; return base.length <= 3 || (base.length <= 5 && /^(edu|gov|org|mil|int)$/.test(two ? parts[parts.length - 2] : tld)) ? base.toUpperCase() : base.charAt(0).toUpperCase() + base.slice(1); } // loc -> LOC, bbc -> BBC
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MLA_MON = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
const end = (t) => (/[.?!]$/.test(t) ? t : t + "."); // no "purr?." double punctuation
function citeParts(s) {
  const host = s.host || (() => { try { return new URL(s.url).hostname; } catch { return ""; } })();
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(s.date || ""); // read "2019-11-18" as that day here, not the day before
  const d = ymd ? new Date(+ymd[1], +ymd[2] - 1, +ymd[3]) : s.date && !isNaN(new Date(s.date)) ? new Date(s.date) : null;
  let title = String(s.title || "").trim(), site = siteName(host.replace(/^www\./, ""));
  const m = /^(.{2,})\s+[|\-–—·]\s+([^|–—·]{2,45})$/.exec(title); // "Why do cats purr? | Library of Congress": the site's real name
  if (m && !/\d{4}/.test(m[2])) { title = m[1].trim(); site = m[2].trim(); }
  if (!title || /^(www\.)?[\w-]+(\.[\w-]+)+$/.test(title)) { // no real title: make one from the address ("the-secret-feline-language" -> "The secret feline language")
    try { const seg = decodeURIComponent(new URL(s.url).pathname.split("/").filter(Boolean).pop() || "").replace(/\.[a-z]{2,5}$/i, "").replace(/[-_]+/g, " ").trim(); if (seg && /[a-z]/i.test(seg)) title = seg.charAt(0).toUpperCase() + seg.slice(1); } catch {}
  }
  return { site, d, title: title || site, url: s.url };
}
function apa(s) { // APA 7, web page with no named author: Site. (Year, Month Day). Title. URL
  const { site, d, title, url } = citeParts(s);
  const when = d ? `${d.getFullYear()}, ${MONTHS[d.getMonth()]} ${d.getDate()}` : "n.d.";
  return { text: `${end(site)} (${when}). ${end(title)} ${url}`, html: `${esc(end(site))} (${when}). <i>${esc(title)}</i>${/[.?!]$/.test(title) ? "" : "."} ${esc(url)}` };
}
function mla(s) { // MLA 9: "Title." Site, Day Mon. Year, url. Accessed Day Mon. Year.
  const { site, d, title, url } = citeParts(s), now = new Date();
  const day = (x) => `${x.getDate()} ${MLA_MON[x.getMonth()]} ${x.getFullYear()}`, bare = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const q1 = /[.?!]$/.test(title) ? `"${title}"` : `"${title}."`;
  return { text: `${q1} ${site}, ${d ? day(d) + ", " : ""}${bare}. Accessed ${day(now)}.`, html: `${esc(q1)} <i>${esc(site)}</i>, ${d ? day(d) + ", " : ""}${esc(bare)}. Accessed ${day(now)}.` };
}
async function copyCite(c, btn) {
  let ok = false;
  try { await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([c.text], { type: "text/plain" }), "text/html": new Blob([c.html], { type: "text/html" }) })]); ok = true; } catch {} // italics paste into Docs and Word
  if (!ok && window.cipher && window.cipher.copyRich) try { await window.cipher.copyRich(c.text, c.html); ok = true; } catch {} // through the app: works even when the window isn't focused
  if (!ok) try { await navigator.clipboard.writeText(c.text); ok = true; } catch {}
  if (!ok && btn) { btn.textContent = "Couldn't copy"; setTimeout(() => (btn.textContent = btn.dataset.cite ? btn.dataset.cite.toUpperCase() : "Copy"), 1600); return; }
  if (btn) { const was = btn.textContent; btn.textContent = "Copied"; btn.classList.add("ok"); setTimeout(() => { btn.textContent = was; btn.classList.remove("ok"); }, 1400); }
}
const all = (list, style) => { const f = style === "mla" ? mla : apa, c = list.map(f); if (style !== "mla") c.sort((x, y) => x.text.localeCompare(y.text)); return { text: c.map((x) => x.text).join("\n"), html: c.map((x) => `<p>${x.html}</p>`).join("") }; };
window.CypherCite = { apa, mla, all, copy: copyCite, siteName };
})();
