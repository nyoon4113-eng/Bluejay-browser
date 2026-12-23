// Live page build: the site's own source is turned into a small page that assembles in front of you.
// Articles: words first. Shops: picture first, price glowing. Recipes: ingredients first.
(() => {
  const cache = new Map(), esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const abs = (u, base) => { try { const x = new URL(u, base); return x.protocol === "https:" ? x.href : ""; } catch { return ""; } };
  const txt = (n) => (n.textContent || "").replace(/\s+/g, " ").trim();
  function ld(doc) {
    const out = []; doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => { try { const j = JSON.parse(s.textContent); (function walk(x) { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { out.push(x); if (x["@graph"]) walk(x["@graph"]); } })(j); } catch {} });
    return out;
  }
  const has = (o, t) => [].concat(o["@type"] || []).some((x) => String(x).toLowerCase() === t);
  function parse(url, html, base, og) {
    const doc = new DOMParser().parseFromString(html || "", "text/html"), meta = (n) => (doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`) || {}).content || "";
    const j = ld(doc), recipe = j.find((o) => has(o, "recipe")), product = j.find((o) => has(o, "product"));
    const title = meta("og:title") || (doc.title || "").trim() || host(url), image = abs((recipe && [].concat(recipe.image || [])[0]) || meta("og:image") || og || "", base || url);
    const paras = [...doc.querySelectorAll("article p, main p, p")].map(txt).filter((t) => t.length > 70 && !/cookie|subscribe|©|sign up/i.test(t)).slice(0, 8);
    const heads = [...doc.querySelectorAll("h1,h2,h3")].map(txt).filter((t) => t.length > 3 && t.length < 120).slice(0, 6);
    let price = (product && product.offers && ([].concat(product.offers)[0] || {}).price) || meta("product:price:amount") || meta("og:price:amount") || "";
    if (price && /^\d/.test(String(price))) { const cur = meta("product:price:currency") || (product && product.offers && ([].concat(product.offers)[0] || {}).priceCurrency) || "USD"; price = (cur === "USD" ? "$" : cur + " ") + price; }
    if (!price) { const m = /[$€£]\s?\d[\d,]*(?:\.\d{2})?/.exec(doc.body ? doc.body.textContent.slice(0, 40000) : ""); if (m && /add to (cart|bag)|buy now|in stock/i.test(doc.body.textContent.slice(0, 60000))) price = m[0]; }
    let ingredients = recipe ? [].concat(recipe.recipeIngredient || []).slice(0, 10) : [], steps = recipe ? [].concat(recipe.recipeInstructions || []).map((s) => (typeof s === "string" ? s : s.text || (s.itemListElement && s.itemListElement.map((x) => x.text).join(" ")) || "")).filter(Boolean).slice(0, 4) : [];
    if (!recipe) { const h = [...doc.querySelectorAll("h2,h3,h4")].find((x) => /^ingredients/i.test(txt(x))); if (h) { const l = h.nextElementSibling && h.nextElementSibling.querySelectorAll ? [...h.nextElementSibling.querySelectorAll("li")].map(txt).filter(Boolean).slice(0, 10) : []; if (l.length > 2) ingredients = l; } }
    const kind = ingredients.length > 2 ? "recipe" : (product || meta("og:type") === "product" || price) ? "shop" : "article";
    return { url, title, image, paras, heads, price: price ? String(price) : "", ingredients, steps, kind, desc: meta("og:description") || meta("description") };
  }
  function blocks(d) {
    const img = d.image ? `<img class="lbimg" src="${esc(d.image)}" alt="" referrerpolicy="no-referrer" loading="eager" onerror="this.remove()">` : "";
    const h = `<h2 class="lbh">${esc(d.title)}</h2>`, desc = d.desc ? `<p class="lbp">${esc(d.desc)}</p>` : "";
    const ps = d.paras.map((p) => `<p class="lbp">${esc(p)}</p>`), subs = d.heads.slice(1, 4).map((s) => `<h3 class="lbs">${esc(s)}</h3>`);
    if (d.kind === "shop") return [img, `<div class="lbprice">${esc(d.price || "See the price")}</div>`, h, desc, ...ps.slice(0, 3)];
    if (d.kind === "recipe") return [h, `<h3 class="lbs">Ingredients</h3><ul class="lbul">${d.ingredients.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`, img, ...(d.steps.length ? [`<h3 class="lbs">Steps</h3><ol class="lbol">${d.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`] : ps.slice(0, 2))];
    const out = [h, desc]; ps.forEach((p, i) => { out.push(p); if (i === 1 && subs[0]) out.push(subs[0]); if (i === 2) out.push(img); }); if (!ps.length) out.push(img); return out;
  }
  function el(url, o = {}) {
    const d = cache.get(url); if (!d) return null;
    const w = document.createElement("div"); w.className = "lbpage lb-" + d.kind + (o.full ? " lbfull" : ""); w.dataset.url = url;
    w.innerHTML = `<div class="lbbar"><i></i><span>${esc(host(url))}</span><small>${d.kind === "shop" ? "Shop" : d.kind === "recipe" ? "Recipe" : "Article"} · building</small></div><div class="lbbody">${blocks(d).filter(Boolean).map((b, i) => `<div class="lbb" style="--d:${(0.08 + i * 0.16).toFixed(2)}s">${b}</div>`).join("")}</div>`;
    return w;
  }
  const gl = (w, sentence) => { // light the exact sentence that backs the answer
    if (!w || !sentence) return; const words = new Set(sentence.toLowerCase().match(/[a-z0-9]{4,}/g) || []); if (words.size < 2) return;
    let best = null, score = 0; w.querySelectorAll(".lbp,.lbul li,.lbol li").forEach((p) => { p.querySelectorAll("mark.lbglow").forEach((m) => m.replaceWith(m.textContent)); const sents = p.textContent.split(/(?<=[.!?])\s+/); sents.forEach((s) => { const sc = (s.toLowerCase().match(/[a-z0-9]{4,}/g) || []).filter((x) => words.has(x)).length; if (sc > score) { score = sc; best = { p, s }; } }); });
    if (best && score >= 2) { const i = best.p.textContent.indexOf(best.s); if (i >= 0) { const t = best.p.textContent; best.p.innerHTML = ""; best.p.append(t.slice(0, i)); const m = document.createElement("mark"); m.className = "lbglow"; m.textContent = best.s; best.p.append(m, t.slice(i + best.s.length)); m.scrollIntoView({ block: "center", behavior: "smooth" }); } }
  };
  const tour = (w) => { // the page scrolls itself slowly and stops the moment you touch it
    const b = w && w.querySelector(".lbbody"); if (!b) return () => {}; let on = true, raf = 0, last = 0;
    const stop = () => { on = false; cancelAnimationFrame(raf); }; ["wheel", "pointerdown", "touchstart", "keydown"].forEach((e) => b.addEventListener(e, stop, { once: true, passive: true }));
    const step = (t) => { if (!on) return; if (last) b.scrollTop += (t - last) * 0.018; last = t; if (b.scrollTop + b.clientHeight >= b.scrollHeight - 1) on = false; else raf = requestAnimationFrame(step); };
    setTimeout(() => { if (on) raf = requestAnimationFrame(step); }, 1800); return stop;
  };
  window.LB = { add: (url, s) => { try { cache.set(url, parse(url, s.html, s.base, s.og)); } catch {} return cache.get(url); }, has: (u) => cache.has(u), kind: (u) => (cache.get(u) || {}).kind, el, glow: gl, tour };
})();
