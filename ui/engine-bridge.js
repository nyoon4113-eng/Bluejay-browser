/* Blue Jay Core bridge (interface side). Blue Jay's interface (the same index.html / app.js as Electron Blue Jay)
   runs as a normal, unprivileged page. It talks to the privileged shell host (shell-host.js) in the browser
   window only through messages, so it never gets full browser powers itself. */
(() => {
  // Messages go to this page's own window marked "up"; the privileged host listens there and answers "down".
  const listeners = {};
  const replies = new Map();
  let nextId = 1;
  const post = (msg) => window.postMessage({ cy: true, dir: "up", ...msg }, "*");
  const call = (method, args) => new Promise((resolve) => { const id = nextId++; replies.set(id, resolve); post({ type: "call", id, method, args }); });
  const send = (method, args) => post({ type: "call", id: 0, method, args });
  // onFocusAddress(fn) listens for the host's "focusAddress" event, onState(fn) for "state", and so on.
  const on = (name) => (fn) => { const first = !listeners[name]; (listeners[name] = listeners[name] || []).push(fn); if (first) post({ type: "sub", name }); };

  addEventListener("message", (e) => {
    const m = e.data;
    if (!m || !m.cy || m.dir !== "down") return;
    if (m.type === "reply") { const r = replies.get(m.id); if (r) { replies.delete(m.id); r(m.value); } }
    else if (m.type === "event") (listeners[m.name] || []).forEach((fn) => { try { fn(m.data); } catch (err) { console.error(err); } });
  });

  // Commands the engine handles now.
  const SEND = ["navigate", "newTab", "openHere", "closeTab", "activate", "back", "forward", "reload", "switchSpace", "moveTab",
    "splashDone", "topButtons", "focusPage", "bmOpen", "sleepTab", "tidyApply", "tidyUngroup", "focus"];
  const CALL = ["find", "findShow", "canFind", "downloads", "getSettings", "saveSettings", "deviceInfo", "setDeviceMode", "memoryUse", "currentTabs", "barData", "pageSnapshot", "tabPics", "mediaNow", "mediaCmd", "beatsRadio", "snipShot", "snipAsk", "bmList", "bmHas", "extList", "extRemove", "bmAdd", "bmRemove", "clearHistory", "aiChat", "decode", "tidyPlan", "clip", "blockLog", "blockLogClear", "reader", "gaming", "tabsShare", "tabsOpenPack", "classroomImport", "focusSites", "noteContext", "noteAdd", "studySave", "agentRun", "agentStop", "agentOk", "layerRestyle", "layerSimplify", "layerFactCheck", "layerUndo", "rewards", "rewardsReset", "showRewards", "planInfo", "planRedeem", "planDowngrade", "planRelock", "welcomeCloud", "welcomeCloudStatus", "welcomeShow", "searchWarm", "siteWarm", "searchPreconnect"];
  const api = {};
  for (const m of SEND) api[m] = (...a) => send(m, a);
  for (const m of CALL) api[m] = (...a) => call(m, a);
  api.space = api.switchSpace;
  // Blue Jay Identity (the vault). Its own group so H.vault.list() etc. read naturally.
  api.onAgent = on("agent");
  api.vault = {};
  for (const m of ["status", "create", "unlock", "lock", "reset", "list", "reveal", "add", "update", "remove", "copy", "generate", "codes", "health", "leaks", "change", "importCsv", "deleteFile", "savePending", "settings", "setSettings", "here", "fill", "alias", "quickFill"]) api.vault[m] = (...a) => call("vault." + m, a);
  api.vault.onOpen = on("vaultOpen"); api.vault.onLocked = on("vaultLocked"); api.vault.onSavePrompt = on("vaultSavePrompt"); // Electron's name for it

  // While a sheet or menu is open the real page is hidden (it's drawn above the interface), so a blurred picture
  // of it sits in its place, the same way the Blue Jay Bar already does it. Nothing changes if a picture is already there.
  let ours = false, openNow = false;
  api.overlay = (open) => {
    openNow = !!open; send("overlay", [open]);
    const c = document.getElementById("content");
    if (!c) return;
    if (open && !c.classList.contains("snap")) {
      call("pageSnapshot", []).then((shot) => {
        if (!shot || !openNow || c.classList.contains("snap")) return;
        c.style.backgroundImage = `url(${shot})`; c.classList.add("snap"); ours = true;
      });
    } else if (!open && ours) { c.classList.remove("snap"); c.style.backgroundImage = ""; ours = false; }
  };

  // Window dragging: Electron drags the window by the ".drag" areas. Here the host lays thin drag strips over
  // the empty parts of those areas (never over buttons or inputs), so it needs their positions after each layout.
  const NO_DRAG = "button, input, form, select, textarea, a, .no-drag, browser-action-list";
  const dragRects = () => {
    const out = [];
    document.querySelectorAll(".drag").forEach((el) => {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      let free = [[r.left, r.right]]; // the free horizontal spans of this strip
      el.querySelectorAll(NO_DRAG).forEach((c) => {
        const b = c.getBoundingClientRect(); if (!b.width || b.bottom <= r.top || b.top >= r.bottom) return;
        free = free.flatMap(([a, z]) => (b.right <= a || b.left >= z ? [[a, z]] : [[a, b.left], [b.right, z]].filter(([p, q]) => q - p >= 6)));
      });
      for (const [a, z] of free) out.push({ x: Math.round(a), y: Math.round(r.top), width: Math.round(z - a), height: Math.round(r.height) });
    });
    return out;
  };
  let dragT = 0;
  const sendDrag = () => { clearTimeout(dragT); dragT = setTimeout(() => send("dragRects", [dragRects()]), 120); };
  api.layout = (r) => { send("layout", [r]); sendDrag(); };
  addEventListener("resize", sendDrag);

  // Parts that haven't moved into the engine yet answer with empty data in the shape the interface expects,
  // so every panel still opens cleanly instead of breaking.
  const SOON = "That part of Blue Jay is still moving into the new engine.";
  const EMPTY = {
    blockLog: { total: 0, top: [], sites: [], threats: [] }, blockLogClear: {},
    planInfo: { plan: "basic", left: { search: 10, translate: 10 }, limits: { search: 10, translate: 10 } },
    aiStatus: [], aiUsage: { today: { calls: 0, cost: 0 }, month: 0 }, aiLog: [], aiLogClear: {},
    foldersList: { items: [], suggestions: [] }, autopilotList: { items: [], suggestions: [] },
    recall: { empty: true, results: [] }, suggest: null, importProfiles: [], translateLangs: [],
    defaultBrowser: { is: false }, clearData: {},
  };
  const answer = (name) => (name in EMPTY ? JSON.parse(JSON.stringify(EMPTY[name])) : /list$/i.test(name) ? [] : { error: SOON });
  // Works for grouped commands too (H.vault.onOpen, H.vault.list()...).
  const stub = (name) => new Proxy(function () {}, {
    apply: () => Promise.resolve(answer(name)),
    get: (_t, prop) => (typeof prop !== "string" || prop === "then" ? undefined : /^on[A-Z]/.test(prop) ? () => {} : stub(prop)),
  });
  window.cipher = new Proxy(api, {
    get(target, name) {
      if (name in target) return target[name];
      if (typeof name !== "string" || name === "then") return undefined;
      if (/^on[A-Z]/.test(name)) return (target[name] = on(name[2].toLowerCase() + name.slice(3)));
      return stub(name);
    },
  });
})();
