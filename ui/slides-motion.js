/* Cypher Slides motion engine: entrance, emphasis, loop and exit animations, kinetic text,
   click-to-build steps, Morph between slides and animated backgrounds.
   Plain Web Animations: nothing is downloaded, nothing leaves the computer. */
(() => {
  const M = (window.SM = {});

  // ---------- choices shown in the inspector ----------
  M.ENTER = [["none", "None"], ["fade", "Fade"], ["rise", "Rise"], ["drop", "Drop"], ["slide", "Slide in"], ["zoom", "Zoom"], ["pop", "Pop"], ["blur", "Blur in"], ["spin", "Spin in"], ["flip", "Flip"], ["swing", "Swing"], ["unfold", "Unfold"], ["glitch", "Glitch"]];
  M.TEXT = [["none", "Whole box"], ["typewriter", "Typewriter"], ["words", "Word by word"], ["letters", "Letter wave"], ["lines", "Line by line"]];
  M.EMPH = [["none", "None"], ["pulse", "Pulse"], ["shake", "Shake"], ["glow", "Glow"], ["bounce", "Bounce"], ["wiggle", "Wiggle"], ["grow", "Grow"], ["flash", "Flash"]];
  M.LOOP = [["none", "None"], ["float", "Float"], ["breathe", "Breathe"], ["sway", "Sway"], ["spin", "Spin"], ["orbit", "Orbit"], ["shimmer", "Shimmer"]];
  M.EXIT = [["none", "None"], ["fade", "Fade out"], ["sink", "Sink"], ["rise", "Fly up"], ["zoom", "Zoom out"], ["slide", "Slide out"], ["blur", "Blur out"]];
  M.START = [["with", "With the slide"], ["after", "After the one before"], ["click", "On click"]];
  M.EASES = [["smooth", "Smooth"], ["bounce", "Bouncy"], ["spring", "Spring"], ["snappy", "Snappy"], ["linear", "Steady"]];
  M.EASE = {
    smooth: "cubic-bezier(.16,1,.3,1)", glide: "cubic-bezier(.65,0,.35,1)", bounce: "cubic-bezier(.34,1.56,.64,1)", snappy: "cubic-bezier(.7,0,.2,1)", linear: "linear",
    spring: "linear(0,.009,.035 2.1%,.141,.281 6.7%,.723 12.9%,.938 16.7%,1.017,1.077,1.121,1.149 24.3%,1.159,1.163,1.161,1.154 29.9%,1.129 32.8%,1.051 39.6%,1.017 43.1%,.991,.977 51%,.974 53.8%,.975 57.1%,.997 69.8%,1.003 76.9%,1)",
  };
  M.TRANSITIONS = [["none", "None"], ["fade", "Fade"], ["morph", "Morph (smart move)"], ["slide", "Slide"], ["push", "Push"], ["zoom", "Zoom"], ["flip", "Flip"], ["dissolve", "Dissolve"], ["wipe", "Wipe"], ["iris", "Iris"], ["cube", "Cube"]];
  M.BG = [["none", "Still"], ["flow", "Flowing gradient"], ["aurora", "Aurora"], ["particles", "Particles"], ["grid", "Moving grid"], ["waves", "Waves"], ["bokeh", "Bokeh lights"]];

  const ease = (k) => M.EASE[k] || M.EASE.smooth;
  const ENTER_F = {
    fade: [{ opacity: 0 }, { opacity: 1 }],
    rise: [{ opacity: 0, translate: "0 50px" }, { opacity: 1, translate: "0 0" }],
    drop: [{ opacity: 0, translate: "0 -60px" }, { opacity: 1, translate: "0 0" }],
    slide: [{ opacity: 0, translate: "-90px 0" }, { opacity: 1, translate: "0 0" }],
    zoom: [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }],
    pop: [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.08, offset: 0.7 }, { opacity: 1, scale: 1 }],
    blur: [{ opacity: 0, filter: "blur(18px)" }, { opacity: 1, filter: "blur(0)" }],
    spin: [{ opacity: 0, rotate: "-180deg", scale: 0.5 }, { opacity: 1, rotate: "0deg", scale: 1 }],
    flip: [{ opacity: 0, transform: "perspective(900px) rotateX(80deg)" }, { opacity: 1, transform: "perspective(900px) rotateX(0)" }],
    swing: [{ opacity: 0, rotate: "-14deg", translate: "0 -30px" }, { opacity: 1, rotate: "6deg", offset: 0.6 }, { opacity: 1, rotate: "0deg", translate: "0 0" }],
    unfold: [{ opacity: 0, clipPath: "inset(0 50% 0 50%)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }],
    glitch: [{ opacity: 0, translate: "-8px 0", filter: "hue-rotate(90deg)" }, { opacity: 1, translate: "6px 0", offset: 0.3 }, { translate: "-4px 0", offset: 0.55 }, { translate: "2px 0", filter: "hue-rotate(0)", offset: 0.8 }, { opacity: 1, translate: "0 0" }],
  };
  const EMPH_F = {
    pulse: [{ scale: 1 }, { scale: 1.1 }, { scale: 1 }],
    shake: [{ translate: "0 0" }, { translate: "-10px 0" }, { translate: "10px 0" }, { translate: "-6px 0" }, { translate: "6px 0" }, { translate: "0 0" }],
    glow: [{ filter: "drop-shadow(0 0 0 rgba(255,180,90,0))" }, { filter: "drop-shadow(0 0 22px rgba(255,180,90,.95))" }, { filter: "drop-shadow(0 0 0 rgba(255,180,90,0))" }],
    bounce: [{ translate: "0 0" }, { translate: "0 -26px" }, { translate: "0 0" }, { translate: "0 -10px" }, { translate: "0 0" }],
    wiggle: [{ rotate: "0deg" }, { rotate: "-7deg" }, { rotate: "7deg" }, { rotate: "-4deg" }, { rotate: "0deg" }],
    grow: [{ scale: 1 }, { scale: 1.18 }],
    flash: [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }],
  };
  const LOOP_F = {
    float: { f: [{ translate: "0 0" }, { translate: "0 -14px" }, { translate: "0 0" }], d: 3200 },
    breathe: { f: [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], d: 3600 },
    sway: { f: [{ rotate: "-3deg" }, { rotate: "3deg" }, { rotate: "-3deg" }], d: 4000 },
    spin: { f: [{ rotate: "0deg" }, { rotate: "360deg" }], d: 9000, linear: true },
    orbit: { f: [{ translate: "0 -12px" }, { translate: "12px 0" }, { translate: "0 12px" }, { translate: "-12px 0" }, { translate: "0 -12px" }], d: 5000, linear: true },
    shimmer: { f: [{ filter: "brightness(1)" }, { filter: "brightness(1.35)" }, { filter: "brightness(1)" }], d: 2600 },
  };
  const EXIT_F = {
    fade: [{ opacity: 1 }, { opacity: 0 }],
    sink: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 50px" }],
    rise: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }],
    zoom: [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.5 }],
    slide: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "90px 0" }],
    blur: [{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(16px)" }],
  };

  // ---------- keyframes the editor also needs (backgrounds, transitions) ----------
  const css = document.createElement("style");
  css.textContent = `
@keyframes sm-flow{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
@keyframes sm-blob{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(8%,-6%) scale(1.15)}66%{transform:translate(-6%,5%) scale(.9)}}
@keyframes sm-grid{from{background-position:0 0,0 0}to{background-position:64px 64px,64px 64px}}
@keyframes sm-rise{from{transform:translateY(0);opacity:0}10%{opacity:var(--o,.8)}90%{opacity:var(--o,.8)}to{transform:translateY(-760px);opacity:0}}
@keyframes sm-wave{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes sm-bokeh{0%,100%{transform:translate(0,0);opacity:.35}50%{transform:translate(30px,-20px);opacity:.7}}
@keyframes t-push{from{translate:100% 0}}@keyframes t-wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes t-iris{from{clip-path:circle(0% at 50% 50%)}to{clip-path:circle(75% at 50% 50%)}}
@keyframes t-cube{from{transform:perspective(1600px) rotateY(-75deg);transform-origin:left center;opacity:.4}}
.sm-bg{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none}
.thumbbox .sm-bg *,.thumbbox .sm-bg{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){.sm-bg *,.sm-bg{animation:none!important}}`;
  document.head.appendChild(css);

  // ---------- animated backgrounds ----------
  M.bgLayer = (kind, color = "#e08a3c") => {
    const L = document.createElement("div"); L.className = "sm-bg sm-" + kind;
    const c = color, rnd = mulberry(kind.length * 977);
    if (kind === "flow") {
      L.style.cssText += `background:linear-gradient(120deg,${c}cc,#00000000 35%,${c}55 60%,#0000 80%,${c}aa);background-size:300% 300%;animation:sm-flow 14s ease-in-out infinite;mix-blend-mode:screen;opacity:.75`;
    } else if (kind === "aurora") {
      for (let i = 0; i < 4; i++) {
        const b = document.createElement("i");
        const hue = i % 2 ? c : ["#4f86d9", "#9a8cf0", "#2fb3a8"][i % 3];
        b.style.cssText = `position:absolute;width:${55 + i * 8}%;height:${60 + i * 6}%;left:${[-10, 40, 10, 55][i]}%;top:${[-15, -10, 45, 40][i]}%;background:radial-gradient(closest-side,${hue}aa,transparent);filter:blur(60px);animation:sm-blob ${16 + i * 5}s ease-in-out ${-i * 3}s infinite;mix-blend-mode:screen`;
        L.appendChild(b);
      }
    } else if (kind === "particles") {
      for (let i = 0; i < 46; i++) {
        const p = document.createElement("i"), s = 2 + rnd() * 5;
        p.style.cssText = `position:absolute;left:${rnd() * 100}%;top:${100 + rnd() * 10}%;width:${s}px;height:${s}px;border-radius:50%;background:${c};--o:${0.3 + rnd() * 0.6};animation:sm-rise ${9 + rnd() * 12}s linear ${-rnd() * 20}s infinite;box-shadow:0 0 ${s * 3}px ${c}`;
        L.appendChild(p);
      }
    } else if (kind === "grid") {
      L.style.cssText += `background-image:linear-gradient(${c}33 1px,transparent 1px),linear-gradient(90deg,${c}33 1px,transparent 1px);background-size:64px 64px;animation:sm-grid 6s linear infinite;mask-image:radial-gradient(ellipse at 50% 60%,#000 30%,transparent 80%)`;
    } else if (kind === "waves") {
      for (let i = 0; i < 3; i++) {
        const w = document.createElement("i");
        w.style.cssText = `position:absolute;left:0;bottom:${-20 + i * 26}px;width:200%;height:220px;opacity:${0.18 + i * 0.1};animation:sm-wave ${18 - i * 4}s linear infinite;background:url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1280 220' preserveAspectRatio='none'><path d='M0 110 Q 160 ${40 + i * 20} 320 110 T 640 110 T 960 110 T 1280 110 V220 H0Z' fill='${c}'/></svg>`)}") repeat-x 0 0/50% 100%`;
        L.appendChild(w);
      }
    } else if (kind === "bokeh") {
      for (let i = 0; i < 14; i++) {
        const b = document.createElement("i"), s = 40 + rnd() * 140;
        b.style.cssText = `position:absolute;left:${rnd() * 100}%;top:${rnd() * 100}%;width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle,${c}88,transparent 70%);filter:blur(${4 + rnd() * 8}px);animation:sm-bokeh ${8 + rnd() * 10}s ease-in-out ${-rnd() * 10}s infinite`;
        L.appendChild(b);
      }
    }
    return L;
  };
  function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- kinetic text: split a text box into words or letters ----------
  function splitText(d, mode) {
    const parts = [];
    const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), nodes = [];
    for (let t; (t = w.nextNode());) if (t.data.trim()) nodes.push(t);
    for (const t of nodes) {
      const frag = document.createDocumentFragment();
      const bits = mode === "words" || mode === "lines" ? t.data.split(/(\s+)/) : [...t.data];
      for (const b of bits) {
        if (!b) continue;
        if (/^\s+$/.test(b)) { frag.appendChild(document.createTextNode(b)); continue; }
        const s = document.createElement("span"); s.textContent = b; s.style.display = "inline-block"; s.style.whiteSpace = "pre";
        frag.appendChild(s); parts.push(s);
      }
      t.replaceWith(frag);
    }
    if (mode === "lines") { // group words that sit on the same line
      const lines = []; let top = null;
      for (const s of parts) { const y = s.offsetTop; if (top === null || Math.abs(y - top) > 4) { lines.push([]); top = y; } lines[lines.length - 1].push(s); }
      return lines;
    }
    return parts.map((p) => [p]);
  }

  // ---------- charts: bars grow, lines draw, pie slices sweep in ----------
  M.CHART = [["grow", "Grow in"], ["none", "None"]];
  M.animChart = (d, delay = 0, dur = 900) => {
    const svg = d.querySelector("svg"); if (!svg) return [];
    const out = [], ez = M.EASE.smooth;
    svg.querySelectorAll("rect").forEach((r, i) => {
      if (+r.getAttribute("width") < 2 * (+r.getAttribute("height") || 0) || r.closest("g") === null) {
        r.style.transformBox = "fill-box"; r.style.transformOrigin = "50% 100%";
        out.push(r.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: dur, delay: delay + i * 90, easing: ez, fill: "backwards" }));
      }
    });
    svg.querySelectorAll("path").forEach((p, i) => {
      if (p.getAttribute("stroke") && p.getAttribute("fill") === "none" && p.getTotalLength) {
        const L = p.getTotalLength(); p.style.strokeDasharray = L;
        out.push(p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: dur * 1.4, delay, easing: "ease-in-out", fill: "backwards" }));
      } else {
        p.style.transformBox = "view-box"; p.style.transformOrigin = "center";
        out.push(p.animate([{ opacity: 0, transform: "scale(.6) rotate(-30deg)" }, { opacity: 1, transform: "scale(1) rotate(0)" }], { duration: dur, delay: delay + i * 110, easing: ez, fill: "backwards" }));
      }
    });
    svg.querySelectorAll("text").forEach((t, i) => out.push(t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: delay + dur * 0.6 + i * 40, fill: "backwards" })));
    return out;
  };

  // ---------- play one slide: returns a controller for click steps ----------
  // opts.reduce: no motion (accessibility)
  M.play = (node, slide, opts = {}) => {
    const els = [...(slide.els || [])].filter((e) => !e.hidden).sort((a, b) => (a.anim?.order ?? 1e3) - (b.anim?.order ?? 1e3) || (slide.els.indexOf(a) - slide.els.indexOf(b)));
    const domOf = (e) => node.querySelector(`.el[data-id="${CSS.escape(e.id)}"]`);
    const steps = [[]]; // step 0 plays at once, each click plays the next step
    const skip = opts.skip || new Set(); // things that just morphed in: no entrance again (loops still run)
    for (const e of els) {
      const a = skip.has(e.id) ? { loop: e.anim?.loop } : e.anim || {};
      const has = (a.type && a.type !== "none") || (a.text && a.text !== "none") || (a.emph && a.emph !== "none") || (a.loop && a.loop !== "none");
      if (!has) continue;
      if (a.start === "click" && steps[steps.length - 1].length) steps.push([]);
      else if (a.start === "click" && steps.length === 1 && !steps[0].length) steps.push([]);
      steps[steps.length - 1].push(e);
    }
    // anything that enters later starts hidden
    for (let i = 0; i < steps.length; i++) for (const e of steps[i]) { if (skip.has(e.id)) continue; const d = domOf(e); if (d && ((e.anim?.type && e.anim.type !== "none") || (e.anim?.text && e.anim.text !== "none"))) d.style.opacity = "0"; }
    const running = [];
    const runStep = (list) => {
      let t = 0, prevStart = 0, prevEnd = 0;
      for (const e of list) {
        const d = domOf(e); if (!d) continue;
        const a = skip.has(e.id) ? { loop: e.anim?.loop, start: "with" } : e.anim || {};
        const dur = Math.max(0.15, +a.dur || 0.7) * 1000, delay = (+a.delay || 0) * 1000, ez = ease(a.ease);
        const start = (a.start === "after" ? prevEnd : a.start === "with" || !a.start ? prevStart : t) + delay + (list === steps[0] && !prevEnd ? 250 : 0);
        let end = start;
        d.style.opacity = "";
        if (opts.reduce) { prevStart = start; prevEnd = start; continue; }
        if (a.text && a.text !== "none" && e.type === "text") {
          const groups = splitText(d.querySelector(".tx,[contenteditable]") || d, a.text);
          const each = a.text === "typewriter" ? 38 : a.text === "letters" ? 34 : a.text === "lines" ? 160 : 90;
          const frames = a.text === "typewriter" ? [{ opacity: 0 }, { opacity: 1 }] : a.text === "letters" ? [{ opacity: 0, translate: "0 0.6em", rotate: "8deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }] : [{ opacity: 0, translate: "0 0.5em", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0)" }];
          groups.forEach((g, i) => g.forEach((s) => running.push(s.animate(frames, { duration: a.text === "typewriter" ? 1 : Math.min(dur, 600), delay: start + i * each, easing: ez, fill: "both" }))));
          end = start + groups.length * each + (a.text === "typewriter" ? 0 : Math.min(dur, 600));
        } else if (a.type && a.type !== "none" && ENTER_F[a.type]) {
          running.push(d.animate(ENTER_F[a.type], { duration: dur, delay: start, easing: ez, fill: "both" }));
          end = start + dur;
        }
        if (e.type === "chart" && e.anim?.chart !== "none" && !skip.has(e.id)) { running.push(...M.animChart(d, start + 150)); end = Math.max(end, start + 1100); }
        if (a.emph && a.emph !== "none" && EMPH_F[a.emph]) {
          running.push(d.animate(EMPH_F[a.emph], { duration: 700, delay: end + 80, easing: "ease-in-out", fill: a.emph === "grow" ? "forwards" : "none", composite: "add" }));
          end += 780;
        }
        if (a.loop && a.loop !== "none" && LOOP_F[a.loop]) {
          const L = LOOP_F[a.loop];
          running.push(d.animate(L.f, { duration: L.d, delay: end, iterations: Infinity, easing: L.linear ? "linear" : "ease-in-out", composite: "add" }));
        }
        prevStart = start; prevEnd = end; t = end;
      }
    };
    // charts with no other animation still grow in when the slide appears
    if (!opts.reduce) for (const e of els) if (e.type === "chart" && e.anim?.chart !== "none" && !skip.has(e.id) && !steps.some((st) => st.includes(e))) { const d = domOf(e); if (d) running.push(...M.animChart(d, 350)); }
    runStep(steps[0]);
    let at = 0;
    return {
      steps: steps.length - 1,
      next() { if (at + 1 < steps.length) { at++; runStep(steps[at]); return true; } return false; },
      async exit() { // play exit animations, then resolve
        if (opts.reduce) return;
        const outs = els.filter((e) => e.anim?.exit && e.anim.exit !== "none" && EXIT_F[e.anim.exit]).map((e) => { const d = domOf(e); return d && d.animate(EXIT_F[e.anim.exit], { duration: 420, easing: "cubic-bezier(.7,0,.84,0)", fill: "forwards" }).finished; }).filter(Boolean);
        if (outs.length) await Promise.race([Promise.all(outs), new Promise((r) => setTimeout(r, 600))]);
      },
      stop() { running.forEach((r) => { try { r.cancel(); } catch {} }); },
    };
  };

  // ---------- Morph: matching things glide from the old slide to the new one ----------
  const keyOf = (e) => e.mk || e.id;
  const sameish = (a, b) => a.type === b.type && (a.type === "text" ? norm(a.html) === norm(b.html) : a.type === "shape" ? a.shape === b.shape : a.type === "image" ? a.src === b.src : false);
  const norm = (h) => String(h || "").replace(/<[^>]+>/g, "").trim().toLowerCase();
  M.pairs = (from, to) => {
    const out = new Map(), used = new Set();
    for (const b of to.els || []) {
      let a = (from.els || []).find((x) => !used.has(x.id) && keyOf(x) === keyOf(b));
      if (!a) a = (from.els || []).find((x) => !used.has(x.id) && sameish(x, b));
      if (a) { used.add(a.id); out.set(b.id, a); }
    }
    return out;
  };
  M.morph = (oldNode, from, newNode, to, { dur = 1000, ez = "glide" } = {}) => {
    const P = M.pairs(from, to), easing = ease(ez), anims = [];
    oldNode.style.position = "absolute"; oldNode.style.left = "0"; oldNode.style.top = "0"; oldNode.style.zIndex = "0";
    newNode.style.position = "relative"; newNode.style.zIndex = "1";
    // new background fades in over the old one
    anims.push(newNode.animate([{ background: getComputedStyle(oldNode).background, offset: 0 }, { offset: 1 }], { duration: dur, easing }));
    for (const b of to.els || []) {
      const d = newNode.querySelector(`.el[data-id="${CSS.escape(b.id)}"]`); if (!d) continue;
      const a = P.get(b.id);
      if (!a) { anims.push(d.animate([{ opacity: 0, scale: 0.92 }, { opacity: d.style.opacity || 1, scale: 1 }], { duration: dur * 0.6, delay: dur * 0.35, easing, fill: "backwards" })); continue; }
      const old = oldNode.querySelector(`.el[data-id="${CSS.escape(a.id)}"]`); if (old) old.style.visibility = "hidden";
      const fromF = { left: a.x + "px", top: a.y + "px", width: a.w + "px", height: a.h + "px", transform: `rotate(${a.rot || 0}deg)`, opacity: a.opacity ?? 1 };
      const toF = { left: b.x + "px", top: b.y + "px", width: b.w + "px", height: b.h + "px", transform: `rotate(${b.rot || 0}deg)`, opacity: b.opacity ?? 1 };
      if (a.type === "text" && b.type === "text") { fromF.fontSize = (a.size || 32) + "px"; toF.fontSize = (b.size || 32) + "px"; if (a.color && b.color) { fromF.color = a.color; toF.color = b.color; } }
      anims.push(d.animate([fromF, toF], { duration: dur, easing }));
      const fa = a.fill, fb = b.fill, inner = d.querySelector("svg *[fill]:not([fill=none])");
      if (inner && fa && fb && fa !== fb) anims.push(inner.animate([{ fill: fa }, { fill: fb }], { duration: dur, easing }));
    }
    // things that only exist on the old slide fade away
    anims.push(oldNode.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.7, easing, fill: "forwards" }));
    return Promise.race([Promise.all(anims.map((x) => x.finished.catch(() => {}))), new Promise((r) => setTimeout(r, dur + 200))]).then(() => oldNode.remove());
  };
})();
