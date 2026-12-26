// Blue Jay Cloud shared helpers: theme, toast, menus, modals, the lock screen, a safe-HTML cleaner and the slide renderer.
(() => {
  const K = (window.CK = {});
  const api = (window.cipherPage && window.cipherPage.cloud) || null;
  K.api = api;
  const $ = (s, r = document) => r.querySelector(s);
  K.$ = $; K.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  K.esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  K.icon = (d, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24">${d}</svg>`;
  K.I = {
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/>',
    shield: '<path d="M12 3l7.5 3v5.4c0 4.5-3.1 8.4-7.5 9.6-4.4-1.2-7.5-5.1-7.5-9.6V6z"/><path d="M8.8 12.2l2.2 2.2 4.4-4.6"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
    doc: '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    slides: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M12 16.5V20M8.5 20h7"/>',
    file: '<path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z"/><path d="M14 3v4h4"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-4.5-4.5L7 20"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    star: '<path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l2.8-2.8a4.5 4.5 0 0 0-6.4-6.4L11.5 6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-2.8 2.8a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    hourglass: '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 4.5 8 4.5 8 8.5s-8 4-8 8.5M16 3.5c0 4.5-8 4.5-8 8.5s8 4 8 8.5"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18.5z"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14.6-4M4 13a8 8 0 0 0 14.6 4"/><path d="M5.4 3v4h4M18.6 21v-4h-4"/>',
    dots: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4.5 15.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4.5 15.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
    sparkle: '<path d="M4 20l1.2-4.6L15.6 5a2.1 2.1 0 0 1 3 3L8.2 18.4z"/><path d="M13.5 7l3 3"/>',
    twinkle: '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    home: '<path d="M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.7-8.3.9 1.9 2.2 2.6 2.2 2.6s.2-3.1 2.5-5.6c.6 3.3 4.6 6 4.6 11.3 0 3.6-2.6 6.2-6.5 6.2z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M7 4.5v15l12.5-7.5z"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
    tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1 1 0 0 1 0 1.4l-7.3 7.3a1 1 0 0 1-1.4 0z"/><circle cx="8" cy="8" r="1.3"/>',
    book: '<path d="M4 19.5V5a1.5 1.5 0 0 1 1.5-1.5H20v14H5.5A1.5 1.5 0 0 0 4 19a1.5 1.5 0 0 0 1.5 1.5H20"/>',
    mask: '<path d="M3 8.5c3-2 15-2 18 0 0 6-3.5 9-6 9-1.6 0-2-2-3-2s-1.4 2-3 2c-2.5 0-6-3-6-9z"/><path d="M8 11h.01M16 11h.01"/>',
  };
  // theme from Blue Jay settings
  K.theme = (st) => {
    const dark = st.theme === "dark" || (st.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (st.look && st.look.accent) document.documentElement.style.setProperty("--c", st.look.accent);
  };
  let tt;
  K.toast = (msg, ms) => {
    let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.style.pointerEvents = ""; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), ms || Math.min(6000, 1800 + msg.length * 40));
  };
  // A toast with one button (for example "Undo"); stays a little longer.
  K.toastAction = (msg, label, fn, ms = 8000) => {
    K.toast(msg, ms);
    const t = $("#toast"), b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.style.cssText = "margin-left:12px;background:none;border:0;color:inherit;font-weight:700;text-decoration:underline;cursor:pointer;pointer-events:auto";
    b.onclick = () => { t.classList.remove("on"); fn(); };
    t.appendChild(b); t.style.pointerEvents = "auto";
    setTimeout(() => { if (b.isConnected) t.style.pointerEvents = ""; }, ms + 400); // a hidden toast never blocks clicks
  };
  K.ago = (t) => { const s = (Date.now() - t) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago"; if (s < 86400 * 7) return Math.floor(s / 86400) + " d ago"; return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
  K.size = (n) => (n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(1) + " MB");
  const waiting = new Map();
  K.debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); waiting.set(f, a); t = setTimeout(() => { waiting.delete(f); fn(...a); }, ms); }; f.flush = (...a) => { clearTimeout(t); waiting.delete(f); return fn(...a); }; return f; };
  K.flushAll = () => { for (const [f, a] of [...waiting]) f.flush(...a); };            // the tab is closing: save what waits

  // ---- menus ----
  let openMenu = null;
  K.closeMenu = () => { if (openMenu) { openMenu.remove(); openMenu = null; } };
  K.menu = (anchor, items, opts = {}) => {
    items = items.filter((x) => !x || !x.hide);
    K.closeMenu();
    const m = document.createElement("div"); m.className = "menu"; m.setAttribute("role", "menu");
    for (const it of items) {
      if (it === "-") { m.appendChild(document.createElement("hr")); continue; }
      if (it.label) { const l = document.createElement("div"); l.className = "lab"; l.textContent = it.label; m.appendChild(l); continue; }
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem");
      b.innerHTML = (it.icon ? K.icon(it.icon) : "") + `<span>${K.esc(it.t)}</span>` + (it.k ? `<small>${K.esc(it.k)}</small>` : "");
      if (it.danger) b.style.color = "var(--bad)";
      b.onclick = (e) => { e.stopPropagation(); K.closeMenu(); it.run && it.run(); };
      m.appendChild(b);
    }
    document.body.appendChild(m); openMenu = m;
    const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y };
    const mw = m.offsetWidth, mh = m.offsetHeight;
    let x = opts.right ? r.right - mw : r.left, y = r.bottom + 6;
    if (y + mh > innerHeight - 8) y = Math.max(8, r.top - mh - 6);
    m.style.left = Math.max(8, Math.min(x, innerWidth - mw - 8)) + "px"; m.style.top = y + "px";
    const first = m.querySelector("button"); first && first.focus({ preventScroll: true });
    m.addEventListener("keydown", (e) => {
      const bs = [...m.querySelectorAll("button")]; const i = bs.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
      if (e.key === "Escape") { K.closeMenu(); anchor.focus && anchor.focus(); }
    });
    return m;
  };
  addEventListener("mousedown", (e) => { if (openMenu && !openMenu.contains(e.target)) K.closeMenu(); });

  // ---- modal ----
  K.modal = (html, onMount) => {
    const s = document.createElement("div"); s.className = "scrim";
    s.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    const close = () => { s.remove(); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    s.addEventListener("mousedown", (e) => { if (e.target === s) close(); });
    document.addEventListener("keydown", esc);
    document.body.appendChild(s);
    onMount && onMount(s.querySelector(".modal"), close);
    const f = s.querySelector("input,textarea,button.pri"); f && setTimeout(() => f.focus(), 30);
    return close;
  };
  K.prompt = (title, value = "", { ok = "Save", label = "", type = "text", hint = "" } = {}) => new Promise((res) => {
    K.modal(`<h2>${K.esc(title)}</h2>${hint ? `<p>${K.esc(hint)}</p>` : ""}${label ? `<label>${K.esc(label)}</label>` : ""}<input class="field" type="${type}" value="${K.esc(value)}"><div class="row"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>${K.esc(ok)}</button></div>`, (m, close) => {
      const i = m.querySelector("input"); i.select && setTimeout(() => i.select(), 40);
      const done = (v) => { close(); res(v); };
      m.querySelector("[data-x]").onclick = () => done(null);
      m.querySelector("[data-ok]").onclick = () => done(i.value);
      i.onkeydown = (e) => { if (e.key === "Enter") done(i.value); };
    });
  });

  // ---- lock screen (setup / unlock / recover / sign in on a new computer) ----
  const strength = (p) => { let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++; if (p.length >= 16) s++; return Math.min(4, Math.floor(s * 4 / 6) + (p.length >= 8 ? 1 : 0)); };
  K.lockScreen = (st, onOpen) => {
    let el = $(".lock"); if (!el) { el = document.createElement("div"); el.className = "lock"; document.body.appendChild(el); }
    const seal = `<div class="seal">${K.icon(K.I.lock)}</div>`;
    const facts = `<div class="facts"><div>${K.icon(K.I.check)}Encrypted on this computer before it's saved or synced</div><div>${K.icon(K.I.check)}The server only ever sees scrambled data</div><div>${K.icon(K.I.check)}Nobody can read your files without this password, not even us</div></div>`;
    const show = (html, mount) => { el.innerHTML = `<div class="box">${html}</div>`; el.hidden = false; mount && mount(el.querySelector(".box")); const f = el.querySelector("input"); f && setTimeout(() => f.focus(), 50); };
    const done = () => { el.hidden = true; el.innerHTML = ""; onOpen(); };
    const fail = (box, msg) => { box.querySelector(".err").textContent = msg; box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake"); };
    const unlockView = () => show(`${seal}<h1>Blue Jay Cloud is locked</h1><p>Enter your Cloud password to open your Drive, Docs and Slides.</p>
      <form><input class="field" type="password" placeholder="Cloud password" autocomplete="current-password" aria-label="Cloud password"><div class="err" role="alert"></div><button class="btn pri" style="justify-content:center;height:42px">Unlock</button></form>
      <div class="links"><button type="button" data-rec>Forgot password? Use recovery code</button></div>`, (box) => {
      box.querySelector("form").onsubmit = async (e) => { e.preventDefault(); const b = box.querySelector("button.pri"); b.innerHTML = '<span class="spin"></span>'; const r = await api.unlock(box.querySelector("input").value); b.textContent = "Unlock"; if (r.ok) done(); else fail(box, r.error); };
      box.querySelector("[data-rec]").onclick = recoverView;
    });
    const recoverView = () => show(`${seal}<h1>Use your recovery code</h1><p>Type the code you saved when you set up Blue Jay Cloud, then pick a new password.</p>
      <form><input class="field" placeholder="XXXX-XXXX-XXXX-…" autocomplete="off" aria-label="Recovery code" style="font-family:var(--f-code)"><input class="field" type="password" placeholder="New password (8+ characters)" autocomplete="new-password" aria-label="New password"><div class="err" role="alert"></div><button class="btn pri" style="justify-content:center;height:42px">Unlock and save new password</button></form>
      <div class="links"><button type="button" data-back>Back</button></div>`, (box) => {
      box.querySelector("form").onsubmit = async (e) => { e.preventDefault(); const [c, p] = box.querySelectorAll("input"); const r = await api.recover(c.value, p.value); if (r.ok) { K.toast("New password saved."); done(); } else fail(box, r.error); };
      box.querySelector("[data-back]").onclick = unlockView;
    });
    const setupView = () => show(`${seal}<h1>Set up Blue Jay Cloud</h1><p>One password protects your Drive, Docs and Slides. Pick something long you'll remember.</p>${facts}
      <form><input class="field" type="password" placeholder="Cloud password (8+ characters)" autocomplete="new-password" aria-label="Cloud password"><div class="meter"><i></i></div><input class="field" type="password" placeholder="Type it again" autocomplete="new-password" aria-label="Type it again"><div class="err" role="alert"></div><button class="btn pri" style="justify-content:center;height:42px">Create my encrypted Cloud</button></form>
      ${st.account && st.account.connected ? '<div class="links"><button type="button" data-in>Already use Blue Jay Cloud on another computer? Sign in</button></div>' : ""}`, (box) => {
      const [a, b] = box.querySelectorAll("input"), bar = box.querySelector(".meter i");
      a.oninput = () => { const s = strength(a.value); bar.style.width = s * 25 + "%"; bar.style.background = ["var(--bad)", "var(--bad)", "#e0a33c", "#9cc14a", "var(--ok)"][s]; };
      box.querySelector("form").onsubmit = async (e) => {
        e.preventDefault();
        if (a.value.length < 8) return fail(box, "Use at least 8 characters.");
        if (a.value !== b.value) return fail(box, "The two passwords don't match.");
        const r = await api.setup(a.value); if (!r.ok) return fail(box, r.error);
        codeView(r.recovery);
      };
      const si = box.querySelector("[data-in]"); si && (si.onclick = () => signInView(true));
    });
    const codeView = (code) => show(`<div class="seal" style="background:var(--ok)">${K.icon(K.I.shield)}</div><h1>Save your recovery code</h1><p>If you ever forget your password, this code is the <b>only</b> way back in. Write it down or keep it somewhere safe. We can't show it again, and we can't reset it for you.</p>
      <div class="code">${K.esc(code)}</div>
      <div style="display:flex;gap:8px;margin:12px 0"><button class="btn sm" data-copy type="button">${K.icon(K.I.copy)}Copy</button></div>
      <label class="check"><input type="checkbox"> I saved my recovery code somewhere safe</label>
      <button class="btn pri" style="justify-content:center;height:42px;width:100%;margin-top:14px" disabled>Open Blue Jay Cloud</button>`, (box) => {
      const cb = box.querySelector("input"), go = box.querySelector(".btn.pri");
      cb.onchange = () => (go.disabled = !cb.checked);
      box.querySelector("[data-copy]").onclick = () => { api.copy(code); K.toast("Copied. Paste it somewhere safe, then clear your clipboard."); };
      go.onclick = done;
    });
    const signInView = (fromSetup) => show(`${seal}<h1>Sign in to Blue Jay Cloud</h1><p>Your files come down encrypted. You'll unlock them with your Cloud password next.</p>
      <form><input class="field" type="email" placeholder="Email" autocomplete="username" aria-label="Email"><input class="field" type="password" placeholder="Account password" autocomplete="current-password" aria-label="Account password"><div class="err" role="alert"></div><button class="btn pri" style="justify-content:center;height:42px">Sign in</button></form>
      <div class="links"><button type="button" data-back>Back</button></div>`, (box) => {
      box.querySelector("form").onsubmit = async (e) => { e.preventDefault(); const [m, p] = box.querySelectorAll("input"); const r = await api.signin(m.value, p.value); if (!r.ok) return fail(box, r.error); const s2 = await api.status(); s2.exists ? unlockView() : fail(box, "Signed in, but there's no Cloud on this account yet. Go back and set one up."); };
      box.querySelector("[data-back]").onclick = fromSetup ? setupView : unlockView;
    });
    if (st.unlocked) return done();
    st.exists ? unlockView() : setupView();
  };
  // ---------- app identity: color, mark, empty screens, confetti ----------
  const APP = (location.pathname.match(/\/(\w+)\.html$/) || [])[1] || "";
  const MARKS = {
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 9.2 4.4 4.4 0 0 0 7 18z"/>',
    docs: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    slides: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M12 17v3M8 21h8"/>',
    teams: '<circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.4"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 19a4 4 0 0 1 6.5-3"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    notes: '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M8 9h8M8 12h5"/>',
    study: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>',
    forms: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10l1.5 1.5 3-3M8.5 16l1.5 1.5 3-3"/>',
  };
  if (MARKS[APP]) { document.documentElement.dataset.app = APP; document.documentElement.classList.add("ck-boot"); }
  K.app = APP;
  K.mark = () => MARKS[APP] ? `<span class="appmark" aria-hidden="true"><svg viewBox="0 0 24 24">${MARKS[APP]}</svg></span>` : "";
  // drawings for empty screens, in the app's color
  const ART = {
    notes: `<rect class="float" style="--r:-8deg" x="22" y="34" width="76" height="76" rx="6" fill="color-mix(in srgb,var(--c) 55%,var(--card))" transform="rotate(-8 60 72)"/><rect class="float b" style="--r:6deg" x="70" y="22" width="80" height="80" rx="6" fill="var(--c)" transform="rotate(6 110 62)"/><g stroke="var(--c-ink)" stroke-width="4" stroke-linecap="round" opacity=".55" transform="rotate(6 110 62)"><path d="M86 48h46M86 62h46M86 76h28"/></g><circle cx="110" cy="28" r="6" fill="#ff6b4a" transform="rotate(6 110 62)"/>`,
    study: `<rect class="float" style="--r:-14deg" x="30" y="30" width="92" height="64" rx="10" fill="var(--card-2)" stroke="var(--line-2)" stroke-width="2" transform="rotate(-14 76 62)"/><rect class="float b" style="--r:-3deg" x="46" y="36" width="92" height="64" rx="10" fill="color-mix(in srgb,var(--c) 40%,var(--card))" transform="rotate(-3 92 68)"/><rect class="float c" style="--r:9deg" x="64" y="44" width="92" height="64" rx="10" fill="var(--c)" transform="rotate(9 110 76)"/><text x="110" y="88" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-size="34" fill="var(--c-ink)" transform="rotate(9 110 76)">?</text>`,
    teams: `<circle class="float" cx="62" cy="72" r="30" fill="color-mix(in srgb,var(--c) 45%,var(--card))"/><circle class="float b" cx="128" cy="72" r="30" fill="color-mix(in srgb,#3fcf86 60%,var(--card))"/><circle class="float c" cx="95" cy="58" r="34" fill="var(--c)"/><g fill="var(--c-ink)"><circle cx="85" cy="54" r="3.5"/><circle cx="105" cy="54" r="3.5"/></g><path d="M84 68q11 10 22 0" stroke="var(--c-ink)" stroke-width="3.5" fill="none" stroke-linecap="round"/><rect x="58" y="112" width="74" height="14" rx="7" fill="var(--card-2)"/><rect x="58" y="112" width="44" height="14" rx="7" fill="var(--c)"/>`,
    forms: `<rect class="float" x="48" y="18" width="96" height="122" rx="12" fill="var(--card-2)" stroke="var(--line-2)" stroke-width="2"/><rect x="74" y="10" width="44" height="18" rx="6" fill="var(--c)"/><g stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"><rect x="64" y="46" width="16" height="16" rx="4" stroke="var(--c)"/><path d="M67 54l4 4 7-8" stroke="var(--c)"/><path d="M90 54h38" stroke="var(--line-2)"/><rect x="64" y="76" width="16" height="16" rx="4" stroke="var(--c)"/><path d="M67 84l4 4 7-8" stroke="var(--c)"/><path d="M90 84h30" stroke="var(--line-2)"/><rect x="64" y="106" width="16" height="16" rx="4" stroke="var(--line-2)"/><path d="M90 114h34" stroke="var(--line-2)"/></g>`,
  };
  K.empty = ({ title, text = "", acts = "" }) => `<div class="emp">${ART[APP] ? `<svg class="art" viewBox="0 0 190 150" aria-hidden="true">${ART[APP]}</svg>` : ""}<h2>${title}</h2>${text ? `<p>${text}</p>` : ""}${acts ? `<div class="acts">${acts}</div>` : ""}</div>`;
  // a short burst of confetti for finishing something (skipped when motion is turned down)
  K.confetti = (from) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = document.createElement("canvas"); c.className = "ck-confetti"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext("2d"), main = getComputedStyle(document.documentElement).getPropertyValue("--c").trim() || "#e08a3c";
    const cols = [main, main, "#ffd166", "#4cc3ff", "#ff6f91", "#3fd6a4"], r = from?.getBoundingClientRect?.();
    const ox = r ? r.left + r.width / 2 : innerWidth / 2, oy = r ? r.top + r.height / 2 : innerHeight / 3;
    const P = Array.from({ length: 110 }, () => ({ x: ox, y: oy, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 12 - 3, w: Math.random() * 7 + 4, c: cols[(Math.random() * cols.length) | 0], a: Math.random() * 6, s: (Math.random() - 0.5) * 0.45 }));
    let f = 0; (function tick() { x.clearRect(0, 0, c.width, c.height); for (const p of P) { p.vy += 0.38; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.a += p.s; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.globalAlpha = Math.max(0, 1 - f / 100); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); x.restore(); } if (++f < 100) requestAnimationFrame(tick); else c.remove(); })();
  };
  // put the app's mark next to the first page title
  const placeMark = () => { if (!MARKS[APP] || document.querySelector(".appmark")) return; const h = document.querySelector("[data-brand]"); if (h) h.insertAdjacentHTML("afterbegin", K.mark()); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", placeMark); else setTimeout(placeMark, 0);
  K.boot = async (onOpen) => {
    if (!api) { document.body.innerHTML = '<p style="padding:40px">Open this page inside Blue Jay.</p>'; return; }
    const st = await api.status(); K.theme(st); K.state = st;
    api.onLocked(() => K.lockScreen({ ...K.state, unlocked: false, exists: true }, onOpen));
    document.documentElement.classList.remove("ck-boot");
    K.lockScreen(st, onOpen);
    return st;
  };

  // ---- safe HTML: shared docs come from other people, so only plain formatting survives ----
  const TAGS = new Set(["P", "H1", "H2", "H3", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "CODE", "B", "STRONG", "I", "EM", "U", "S", "MARK", "A", "BR", "HR", "DIV", "SPAN", "DETAILS", "SUMMARY", "TABLE", "THEAD", "TBODY", "TR", "TD", "TH", "IMG", "FIGURE", "FIGCAPTION", "SUP", "SUB", "FONT", "INS", "DEL"]);
  const CLASSES = /^(todo|done|callout|cb|ci|tx|toggle|cite|src|srcs|hl-[a-z]+|tc-[a-z]+|col|cols|ai-note|img|wide|empty|placeholder|bookmark|bm-t|bm-u|pagebreak|conf|cmt|sg|pg|toc|fn|fns)$/;
  K.clean = (html, { allowEditable = false } = {}) => {
    const doc = new DOMParser().parseFromString(`<body>${html || ""}</body>`, "text/html");
    const walk = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) continue;
        if (n.nodeType !== 1 || !TAGS.has(n.tagName)) { if (n.nodeType === 1 && !/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|SVG|MATH|LINK|META|TEMPLATE|NOSCRIPT|FORM|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(n.tagName)) { walk(n); n.replaceWith(...n.childNodes); } else n.remove(); continue; }
        for (const a of [...n.attributes]) {
          const k = a.name.toLowerCase(), v = a.value;
          if (k === "class") { const c = v.split(/\s+/).filter((x) => CLASSES.test(x)).join(" "); c ? n.setAttribute("class", c) : n.removeAttribute("class"); }
          else if (k === "href" && n.tagName === "A") { if (!/^https?:\/\//i.test(v) && !/^bluejay:\/\/docs\?id=[0-9a-f-]{36}$/i.test(v)) n.removeAttribute("href"); else { n.setAttribute("rel", "noopener noreferrer"); } }
          else if (k === "src" && n.tagName === "IMG") { if (!/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(v)) n.remove(); }
          else if (k === "open" && n.tagName === "DETAILS") {}
          else if (k === "data-done" || k === "data-emoji" || k === "data-w" || k === "data-b" || k === "colspan" || k === "rowspan") {}
          else if ((k === "data-c" || k === "data-s" || k === "data-at") && /^[\w:.-]{1,40}$/.test(v)) {}
          else if (k === "data-by" && /^[^<>"&]{1,60}$/.test(v)) {}
          else if (k === "contenteditable" && allowEditable && v === "false") {}
          else if (k === "style") { const ok = String(v).split(";").map((x) => x.trim()).filter((x) => /^(color|background-color|text-align|width|font-size|font-family|font-weight|font-style|text-decoration)\s*:\s*[#\w\s(),.%'"-]+$/i.test(x) && !/url|expression|var\(/i.test(x)).join(";"); ok ? n.setAttribute("style", ok) : n.removeAttribute("style"); }
          else n.removeAttribute(a.name);
        }
        walk(n);
      }
    };
    walk(doc.body);
    return doc.body.innerHTML;
  };

  // ---- slides: one renderer for the editor, thumbnails, Drive previews, shared links and Present mode ----
  K.W = 1280; K.H = 720;
  const SHAPES = {
    triangle: "M50 4 L96 94 L4 94 Z", diamond: "M50 2 L98 50 L50 98 L2 50 Z", hexagon: "M25 4 L75 4 L98 50 L75 96 L25 96 L2 50 Z",
    star: "M50 3 L62 36 L97 37 L69 58 L79 93 L50 72 L21 93 L31 58 L3 37 L38 36 Z", arrow: "M2 36 L62 36 L62 12 L98 50 L62 88 L62 64 L2 64 Z",
    heart: "M50 92 C20 70 2 52 2 30 C2 14 14 4 28 4 C38 4 46 10 50 18 C54 10 62 4 72 4 C86 4 98 14 98 30 C98 52 80 70 50 92 Z",
    blob: "M73 8 C90 16 99 36 95 56 C91 77 74 94 52 96 C30 98 9 86 4 64 C-1 43 9 20 28 10 C42 3 58 1 73 8 Z",
    blob2: "M60 4 C80 6 98 22 96 44 C94 62 84 70 86 84 C88 96 70 99 52 96 C32 93 10 88 5 68 C0 48 12 40 14 24 C16 8 40 2 60 4 Z",
    burst: "M50 0 L58 30 L85 15 L70 42 L100 50 L70 58 L85 85 L58 70 L50 100 L42 70 L15 85 L30 58 L0 50 L30 42 L15 15 L42 30 Z",
    arch: "M2 98 L2 50 C2 22 24 2 50 2 C76 2 98 22 98 50 L98 98 Z", wave: "M0 40 C20 20 30 20 50 40 C70 60 80 60 100 40 L100 100 L0 100 Z",
    ring: "M50 2 A48 48 0 1 0 50.01 2 Z M50 22 A28 28 0 1 1 49.99 22 Z", cross: "M35 2 H65 V35 H98 V65 H65 V98 H35 V65 H2 V35 H35 Z",
    bubble: "M8 8 H92 A6 6 0 0 1 98 14 V70 A6 6 0 0 1 92 76 H40 L20 96 L24 76 H8 A6 6 0 0 1 2 70 V14 A6 6 0 0 1 8 8 Z",
  };
  K.SHAPES = SHAPES;
  K.SVG_ICONS = {
    rocket: '<path d="M14.5 4.5c3-1 5-1 5-1s0 2-1 5l-6.5 6.5-4-4z"/><path d="M8 11l-3 1-2 3 4 .5M13 16l-1 3-3 2-.5-4"/><circle cx="15" cy="9" r="1.3"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>', star: K.I.star, check: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.3 3.8 5.3 3.8 8.5s-1.3 6.2-3.8 8.5c-2.5-2.3-3.8-5.3-3.8-8.5S9.5 5.8 12 3.5z"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14a6.5 6.5 0 0 1 3.5 6"/>', bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    shield: K.I.shield, lock: K.I.lock, clock: K.I.clock, money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l7-7"/>', book: K.I.book, mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>', code: '<path d="M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4M13.5 5l-3 14"/>',
    cloud: K.I.cloud, camera: '<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>', home: K.I.home,
    flag: '<path d="M5 21V4M5 4.5c4-2 7 2 14 0v9c-7 2-10-2-14 0"/>', trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5M12 8S10.5 3.5 8 4.5 9 8 12 8zM12 8s1.5-4.5 4-3.5S15 8 12 8z"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', fire: K.I.flame, sparkle: K.I.twinkle, search: K.I.search, gear: K.I.gear,
    brain: '<path d="M9.5 4A3 3 0 0 0 6.5 7 3 3 0 0 0 4 10a3 3 0 0 0 1 2.3A3.2 3.2 0 0 0 6.5 18a3 3 0 0 0 3 2.5V4zM14.5 4a3 3 0 0 1 3 3 3 3 0 0 1 2.5 3 3 3 0 0 1-1 2.3 3.2 3.2 0 0 1-1.5 5.7 3 3 0 0 1-3 2.5V4z"/>',
    plane: '<path d="M21 15.5l-8-4.5V5a1.5 1.5 0 0 0-3 0v6l-8 4.5V17l8-2.5V19l-2.5 1.5V22L11.5 21l4 1v-1.5L13 19v-4.5l8 2.5z"/>', cart: '<path d="M3 4h2.5l2.2 11h10.6L20.5 7H7"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    chat: '<path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4.5 3.5v-3.5h-1a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/>', idea: K.I.twinkle, eye: K.I.eye, link: K.I.link,
    arrowR: '<path d="M4 12h15M13 6l6 6-6 6"/>', arrowUp: '<path d="M12 20V5M6 11l6-6 6 6"/>', play: K.I.play, image: K.I.image, doc: K.I.doc, calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  };
  // parse "linear-gradient(135deg, #a 0%, #b 100%)" for SVG shapes
  function svgFill(fill, id) {
    const f = String(fill || "#888");
    if (!/gradient/.test(f)) return { attr: f, defs: "" };
    const cols = f.match(/#[0-9a-f]{3,8}|rgba?\([^)]+\)/gi) || ["#888", "#444"];
    const ang = +(f.match(/(-?\d+)deg/) || [0, 135])[1]; const rad = ((ang - 90) * Math.PI) / 180;
    const x = Math.cos(rad) * 50, y = Math.sin(rad) * 50;
    const radial = /radial/.test(f);
    const stops = cols.map((c, i) => `<stop offset="${(i / Math.max(1, cols.length - 1)) * 100}%" stop-color="${c}"/>`).join("");
    return { attr: `url(#${id})`, defs: radial ? `<radialGradient id="${id}">${stops}</radialGradient>` : `<linearGradient id="${id}" x1="${50 - x}%" y1="${50 - y}%" x2="${50 + x}%" y2="${50 + y}%">${stops}</linearGradient>` };
  }
  const FX = {
    none: () => "",
    shadow: (e) => `text-shadow:0 6px 24px rgba(0,0,0,.35);`,
    lift: () => `text-shadow:0 2px 0 rgba(0,0,0,.12),0 10px 30px rgba(0,0,0,.25);`,
    glow: (e) => `text-shadow:0 0 18px ${e.fxColor || e.color || "#fff"},0 0 42px ${e.fxColor || e.color || "#fff"};`,
    neon: (e) => `color:#fff;text-shadow:0 0 4px #fff,0 0 12px ${e.fxColor || "#ff3df2"},0 0 28px ${e.fxColor || "#ff3df2"},0 0 60px ${e.fxColor || "#ff3df2"};`,
    outline: (e) => `color:transparent;-webkit-text-stroke:${Math.max(1.5, (e.size || 40) / 28)}px ${e.color || "#fff"};`,
    echo: (e) => `text-shadow:6px 6px 0 ${e.fxColor || "rgba(0,0,0,.25)"},12px 12px 0 ${e.fxColor ? e.fxColor + "88" : "rgba(0,0,0,.12)"};`,
    gradient: (e) => `background:${e.grad || "linear-gradient(90deg,#ff7a59,#ff3d9a,#7a5cff)"};-webkit-background-clip:text;background-clip:text;color:transparent;`,
    highlight: (e) => ``,
  };
  K.FX = Object.keys(FX);
  K.FILTERS = { none: "", vivid: "saturate(1.45) contrast(1.08)", mono: "grayscale(1) contrast(1.1)", warm: "sepia(.35) saturate(1.3) hue-rotate(-8deg)", cool: "saturate(1.1) hue-rotate(12deg) brightness(1.03)", fade: "contrast(.85) brightness(1.1) saturate(.8)", noir: "grayscale(1) contrast(1.5) brightness(.9)", dream: "saturate(1.3) brightness(1.08) blur(.4px)" };
  K.MASKS = { none: "", circle: "circle(50% at 50% 50%)", blob: "path-blob", arch: "path-arch", rounded: "inset(0 round 28px)", hex: "polygon(25% 2%,75% 2%,98% 50%,75% 98%,25% 98%,2% 50%)", diamond: "polygon(50% 0,100% 50%,50% 100%,0 50%)" };
  K.bgCss = (bg) => {
    if (!bg) return "background:#fff;";
    if (bg.type === "image") return `background:${bg.tint ? `linear-gradient(${bg.tint},${bg.tint}),` : ""}url("${bg.value}") center/cover no-repeat;`;
    return `background:${bg.value};`;
  };
  K.renderEl = (e, uid = "") => {
    const d = document.createElement("div");
    d.className = "el el-" + e.type; d.dataset.id = e.id;
    const base = `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;transform:rotate(${e.rot || 0}deg);opacity:${e.opacity ?? 1};z-index:${e.z || 1};`;
    let css = base;
    if (e.type === "text") {
      css += `font-family:${e.font || "Geist"};font-size:${e.size || 32}px;font-weight:${e.weight || 400};color:${e.color || "#111"};text-align:${e.align || "left"};line-height:${e.lh || 1.2};letter-spacing:${e.ls || 0}em;font-style:${e.italic ? "italic" : "normal"};text-decoration:${e.underline ? "underline" : "none"};text-transform:${e.upper ? "uppercase" : "none"};display:flex;flex-direction:column;justify-content:${{ top: "flex-start", middle: "center", bottom: "flex-end" }[e.valign || "top"]};`;
      if (e.bg) css += `background:${e.bg};border-radius:${e.radius || 0}px;padding:${e.pad ?? 0}px;`;
      else if (e.pad) css += `padding:${e.pad}px;`;
      const fx = (FX[e.fx || "none"] || FX.none)(e);
      if (e.curve) { // curved text: plain words along an arc
        const txt = K.esc((new DOMParser().parseFromString(e.html || "", "text/html").body.textContent || "").replace(/\s+/g, " "));
        const k = Math.max(-100, Math.min(100, e.curve)) / 100, w = e.w, hh = e.h, sag = k * w * 0.45, mid = hh / 2 + (k > 0 ? -sag / 2 : -sag / 2);
        const pid = "c" + uid + e.id;
        d.innerHTML = `<svg viewBox="0 0 ${w} ${hh}" style="width:100%;height:100%;overflow:visible;display:block"><path id="${pid}" d="M 0 ${mid + sag / 2} Q ${w / 2} ${mid - sag / 2 * 1.9} ${w} ${mid + sag / 2}" fill="none"/><text style="${fx}" fill="${e.fx === "outline" ? "none" : e.color || "#111"}" ${e.fx === "outline" ? `stroke="${e.color || "#fff"}" stroke-width="1.5"` : ""} text-anchor="middle" font-family="${e.font || "Geist"}" font-size="${e.size || 32}" font-weight="${e.weight || 400}" letter-spacing="${(e.ls || 0) * (e.size || 32)}"><textPath href="#${pid}" startOffset="50%">${txt}</textPath></text></svg>`;
      } else
      d.innerHTML = `<div class="tx" style="${fx}">${K.clean(e.html || "")}</div>`;
      if (e.fx === "highlight") d.querySelector(".tx").innerHTML = `<span style="background:${e.fxColor || "#ffe14d"};box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:0 .18em;border-radius:.12em">${d.querySelector(".tx").innerHTML}</span>`;
    } else if (e.type === "shape") {
      const sh = e.shape || "rect";
      const shadow = e.shadow ? `filter:drop-shadow(0 14px 30px rgba(0,0,0,${e.shadow}));` : "";
      if (sh === "rect" || sh === "circle" || sh === "pill" || sh === "glass") {
        const r = sh === "circle" ? "50%" : sh === "pill" ? "999px" : (e.radius || 0) + "px";
        css += `background:${e.fill || "#ddd"};border-radius:${r};${e.stroke ? `border:${e.strokeW || 2}px ${e.dash ? "dashed" : "solid"} ${e.stroke};` : ""}${shadow}${e.blur ? `backdrop-filter:blur(${e.blur}px);-webkit-backdrop-filter:blur(${e.blur}px);` : ""}`;
      } else if (sh === "line") {
        css += `height:${Math.max(1, e.strokeW || 4)}px;background:${e.stroke || e.fill || "#111"};border-radius:9px;`;
      } else {
        const gid = "g" + uid + e.id; const f = svgFill(e.fill, gid);
        css += shadow;
        d.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:100%;overflow:visible;display:block"><defs>${f.defs}</defs><path d="${SHAPES[sh] || SHAPES.blob}" fill="${f.attr}" fill-rule="evenodd" ${e.stroke ? `stroke="${e.stroke}" stroke-width="${(e.strokeW || 2) / 3}" vector-effect="non-scaling-stroke"` : ""}/></svg>`;
      }
    } else if (e.type === "image") {
      const m = e.mask && e.mask !== "none" ? K.MASKS[e.mask] : "";
      const clip = m === "path-blob" ? `clip-path:path('${scalePath(SHAPES.blob, e.w, e.h)}');` : m === "path-arch" ? `clip-path:path('${scalePath(SHAPES.arch, e.w, e.h)}');` : m ? `clip-path:${m};` : "";
      css += `border-radius:${e.radius || 0}px;overflow:hidden;${clip}${e.shadow ? `box-shadow:0 18px 50px rgba(0,0,0,${e.shadow});` : ""}${e.stroke ? `border:${e.strokeW || 4}px solid ${e.stroke};` : ""}`;
      d.innerHTML = e.src ? `<img alt="" draggable="false" src="${/^data:image\//.test(e.src) ? e.src : ""}" style="width:100%;height:100%;object-fit:${e.fit || "cover"};object-position:${e.pos || "50% 50%"};filter:${K.imgFilter(e)};display:block;pointer-events:none;transform:scale(${e.zoom || 1});transform-origin:${e.pos || "50% 50%"}">` : `<div style="width:100%;height:100%;display:grid;place-items:center;background:rgba(128,128,128,.18);color:rgba(128,128,128,.9);font:500 14px Geist,sans-serif;border:2px dashed rgba(128,128,128,.4);border-radius:inherit">Drop a photo</div>`;
    } else if (e.type === "icon" && e.svg) { // bundled open-source icon packs (Tabler, Phosphor)
      const vb = e.vb || 24, stroke = e.mode === "stroke";
      d.innerHTML = `<svg viewBox="0 0 ${vb} ${vb}" style="width:100%;height:100%;display:block;color:${e.color || "#111"};fill:${stroke ? "none" : "currentColor"};stroke:${stroke ? "currentColor" : "none"};stroke-width:${stroke ? e.strokeW || 1.6 : 0};stroke-linecap:round;stroke-linejoin:round">${K.cleanSvg(e.svg)}</svg>`;
    } else if (e.type === "icon") {
      d.innerHTML = `<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;fill:${e.filled ? e.color || "#111" : "none"};stroke:${e.color || "#111"};stroke-width:${e.strokeW || 1.6};stroke-linecap:round;stroke-linejoin:round">${K.SVG_ICONS[e.name] || K.SVG_ICONS.star}</svg>`;
    } else if (e.type === "path") {
      d.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:100%;overflow:visible;display:block"><path d="${String(e.d || "").replace(/[^MLQCZzAHV0-9.,\s-]/g, "")}" fill="${e.fill || "none"}" stroke="${e.stroke || "#111"}" stroke-width="${e.strokeW || 4}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${e.arrow ? "" : ""}</svg>`;
    } else if (e.type === "video") {
      const m = K.media[e.media];
      css += `border-radius:${e.radius || 0}px;overflow:hidden;${e.stroke ? `border:${e.strokeW || 4}px solid ${e.stroke};` : ""}`;
      const msk = e.mask && e.mask !== "none" ? K.MASKS[e.mask] : ""; if (msk && !/^path/.test(msk)) css += `clip-path:${msk};`;
      d.innerHTML = m && !K.thumbMode ? `<video src="${m}" ${e.poster ? `poster="${e.poster}"` : ""} muted playsinline ${e.loop !== false ? "loop" : ""} ${K.playVideos || e.autoplay !== false ? "autoplay" : ""} style="width:100%;height:100%;object-fit:${e.fit || "cover"};display:block;pointer-events:none;filter:${K.imgFilter(e)}"></video>`
        : `<img alt="" src="${/^data:image\//.test(e.poster || "") ? e.poster : ""}" style="width:100%;height:100%;object-fit:${e.fit || "cover"};display:block;pointer-events:none;background:#111"><div style="position:absolute;left:10px;bottom:10px;width:34px;height:34px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center"><svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d="M8 5v14l11-7z"/></svg></div>`;
    } else if (e.type === "chart") {
      d.innerHTML = K.chartSvg(e);
    } else if (e.type === "emoji") {
      css += `font-size:${Math.min(e.w, e.h) * 0.86}px;line-height:1;display:grid;place-items:center;`;
      d.textContent = e.char || "✨";
    }
    d.style.cssText = css;
    if (e.sh && e.sh.on) { const c = K.rgba(e.sh.c || "#000000", e.sh.o ?? 0.35); if (e.type === "text") d.style.textShadow = `${e.sh.x || 0}px ${e.sh.y ?? 10}px ${e.sh.b ?? 24}px ${c}`; else d.style.filter = ((d.style.filter || "") + ` drop-shadow(${e.sh.x || 0}px ${e.sh.y ?? 10}px ${e.sh.b ?? 24}px ${c})`).trim(); }
    if (e.fblur) d.style.filter = ((d.style.filter || "") + ` blur(${e.fblur}px)`).trim();
    if (e.flipX) d.style.transform += " scaleX(-1)";
    if (e.flipY) d.style.transform += " scaleY(-1)";
    if (e.blend && e.blend !== "normal") d.style.mixBlendMode = e.blend;
    if (e.hidden) d.style.display = "none";
    return d;
  };
  // only plain drawing shapes survive (decks can come from other people through share links)
  K.cleanSvg = (svg) => { const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${svg || ""}</svg>`, "image/svg+xml"); const out = [];
    const ok = new Set(["path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "g"]), attrs = /^(d|cx|cy|r|rx|ry|x|y|x1|y1|x2|y2|width|height|points|opacity|fill-rule|clip-rule|transform)$/;
    const walk = (n) => { for (const c of [...n.children]) { if (!ok.has(c.tagName)) continue; const a = [...c.attributes].filter((x) => attrs.test(x.name) && !/[<>"]|url|javascript/i.test(x.value)).map((x) => `${x.name}="${x.value}"`).join(" "); const fillNone = c.getAttribute("fill") === "none" ? ' fill="none"' : ""; if (c.tagName === "g") { out.push(`<g ${a}>`); walk(c); out.push("</g>"); } else out.push(`<${c.tagName} ${a}${fillNone}/>`); } };
    walk(doc.documentElement); return out.join(""); };
  K.rgba = (hex, a) => { const h = String(hex).replace("#", ""); if (!/^[0-9a-f]{6}$/i.test(h)) return hex; return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };
  K.imgFilter = (e) => { const a = e.adj || {}; const f = [K.FILTERS[e.filter || "none"] || ""];
    if (a.br != null && a.br !== 100) f.push(`brightness(${a.br}%)`); if (a.ct != null && a.ct !== 100) f.push(`contrast(${a.ct}%)`); if (a.sat != null && a.sat !== 100) f.push(`saturate(${a.sat}%)`);
    if (a.hue) f.push(`hue-rotate(${a.hue}deg)`); if (a.warm) f.push(`sepia(${Math.max(0, a.warm)}%)`); if (a.gray) f.push(`grayscale(${a.gray}%)`); if (a.blur) f.push(`blur(${a.blur}px)`); return f.filter(Boolean).join(" "); };
  K.chartSvg = (e) => {
    const data = (e.data || []).filter((x) => x && isFinite(+x.v)).slice(0, 12); const W = e.w, H = e.h; const cols = e.colors && e.colors.length ? e.colors : ["#8f7bff", "#3fe0d0", "#ff8a3d", "#ff4f7b", "#ffd400", "#1fae74"];
    const ink = e.color || "#888", fs = e.size || 16, font = e.font || "Geist";
    if (!data.length) return "";
    const max = Math.max(...data.map((x) => +x.v), 0) || 1;
    if (e.kind === "donut" || e.kind === "pie") {
      const tot = data.reduce((a, x) => a + Math.max(0, +x.v), 0) || 1, R = Math.min(W * 0.62, H) / 2 - 4, cx = R + 4, cy = H / 2, r2 = e.kind === "donut" ? R * 0.58 : 0; let a0 = -Math.PI / 2, out = "";
      data.forEach((x, i) => { const a1 = a0 + (Math.max(0, +x.v) / tot) * Math.PI * 2; const L = a1 - a0 > Math.PI ? 1 : 0; const p = (r, a) => `${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}`;
        out += `<path d="M ${p(R, a0)} A ${R} ${R} 0 ${L} 1 ${p(R, a1 - 0.0001)} ${r2 ? `L ${p(r2, a1 - 0.0001)} A ${r2} ${r2} 0 ${L} 0 ${p(r2, a0)}` : `L ${cx} ${cy}`} Z" fill="${cols[i % cols.length]}"/>`; a0 = a1; });
      const lx = cx * 2 + 24; const leg = data.map((x, i) => `<rect x="${lx}" y="${cy - data.length * fs * 0.8 + i * fs * 1.6}" width="${fs * 0.8}" height="${fs * 0.8}" rx="3" fill="${cols[i % cols.length]}"/><text x="${lx + fs * 1.2}" y="${cy - data.length * fs * 0.8 + i * fs * 1.6 + fs * 0.75}" font-size="${fs}" font-family="${font}" fill="${ink}">${K.esc(x.l)} · ${K.esc(x.v)}</text>`).join("");
      return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:100%;overflow:visible;display:block">${out}${leg}</svg>`;
    }
    const pad = fs * 2.2, bw = (W - 10) / data.length, ch = H - pad;
    if (e.kind === "line") {
      const pts = data.map((x, i) => [5 + bw * i + bw / 2, ch - (+x.v / max) * (ch - fs)]);
      const dd = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
      return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:100%;overflow:visible;display:block"><path d="${dd} L ${pts[pts.length - 1][0]} ${ch} L ${pts[0][0]} ${ch} Z" fill="${cols[0]}" opacity=".18"/><path d="${dd}" fill="none" stroke="${cols[0]}" stroke-width="${Math.max(3, fs / 4)}" stroke-linecap="round" stroke-linejoin="round"/>${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="${fs / 3}" fill="${cols[0]}"/>`).join("")}${data.map((x, i) => `<text x="${pts[i][0]}" y="${H - fs * 0.4}" text-anchor="middle" font-size="${fs}" font-family="${font}" fill="${ink}">${K.esc(x.l)}</text>`).join("")}</svg>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:100%;overflow:visible;display:block">${data.map((x, i) => { const h = Math.max(2, (+x.v / max) * (ch - fs * 1.6)); const X = 5 + bw * i + bw * 0.16, BW = bw * 0.68; return `<rect x="${X}" y="${ch - h}" width="${BW}" height="${h}" rx="${Math.min(10, BW / 4)}" fill="${cols[i % cols.length]}"/><text x="${X + BW / 2}" y="${ch - h - fs * 0.4}" text-anchor="middle" font-size="${fs}" font-weight="600" font-family="${font}" fill="${ink}">${K.esc(x.v)}</text><text x="${X + BW / 2}" y="${H - fs * 0.4}" text-anchor="middle" font-size="${fs}" font-family="${font}" fill="${ink}">${K.esc(x.l)}</text>`; }).join("")}</svg>`;
  };
  function scalePath(p, w, h) { return p.replace(/(-?\d+(\.\d+)?)\s+(-?\d+(\.\d+)?)/g, (_m, a, _b, c) => `${(+a * w / 100).toFixed(1)} ${(+c * h / 100).toFixed(1)}`); }
  let uidN = 0;
  K.renderSlide = (slide, { scale = 1, uid } = {}) => {
    const u = uid ?? "s" + (uidN++);
    const s = document.createElement("div"); s.className = "slide";
    s.style.cssText = `position:relative;width:${K.W}px;height:${K.H}px;overflow:hidden;${K.bgCss(slide.bg)}transform:scale(${scale});transform-origin:0 0;`;
    if (slide.bg && slide.bg.overlay) { const o = document.createElement("div"); o.style.cssText = `position:absolute;inset:0;background:${slide.bg.overlay};z-index:0`; s.appendChild(o); }
    if (slide.bg && slide.bg.motion && slide.bg.motion !== "none" && window.SM) s.appendChild(window.SM.bgLayer(slide.bg.motion, slide.bg.mc));
    for (const e of [...(slide.els || [])].sort((a, b) => (a.z || 1) - (b.z || 1))) { const d = K.renderEl(e, u); d.style.position = "absolute"; s.appendChild(d); }
    return s;
  };
  K.media = {}; // media id -> blob URL (decrypted only in this window)
  K.thumb = (slide, width) => { const box = document.createElement("div"); box.className = "thumbbox"; box.style.cssText = `width:${width}px;height:${width * K.H / K.W}px;overflow:hidden;position:relative;`; K.thumbMode = true; box.appendChild(K.renderSlide(slide, { scale: width / K.W })); K.thumbMode = false; return box; };
})();
