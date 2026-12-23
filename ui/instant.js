/* Copyright (c) 2026 Nathan Yoon. All rights reserved.
 * Part of Cypher. Not licensed for copying, modification or redistribution. */
// Cypher instant answers: math, unit conversions and time zones, worked out on this computer. No AI, no network.
// Two identical copies: ai/ui/instant.js (search page) and shell/core/content/ui/instant.js (the window).
// A test checks they match, so change both.
(function (root) {
  "use strict";
  const fmt = (n) => {
    if (!isFinite(n)) return null;
    const a = Math.abs(n);
    if (a !== 0 && (a >= 1e15 || a < 1e-6)) return n.toExponential(6).replace(/\.?0+e/, "e");
    return Number(n.toPrecision(12)).toLocaleString("en-US", { maximumFractionDigits: 10 });
  };

  // ---------- math: a small parser (never eval) ----------
  function calc(src) {
    let s = String(src).toLowerCase().trim().replace(/^(what is|what's|calculate|calc|compute|solve)\s+/, "").replace(/[?=]+\s*$/, "");
    s = s.replace(/(\d+(?:\.\d+)?)\s*%\s*of\s*/g, "($1/100)*") // 15% of 80
      .replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\b(times|multiplied by)\b/g, "*").replace(/\bdivided by\b/g, "/")
      .replace(/\bover\b/g, "/").replace(/\bsquared\b/g, "^2").replace(/\bcubed\b/g, "^3").replace(/\bto the power of\b/g, "^")
      .replace(/\bsquare root of\b/g, "sqrt").replace(/[×x](?=\s*[\d(.])/g, "*").replace(/÷/g, "/").replace(/,(?=\d{3}\b)/g, "");
    if (!/^[\d\s+\-*/^%().a-z]+$/.test(s)) return null;
    const words = s.match(/[a-z]+/g) || [];
    if (words.some((w) => !["sqrt", "pi", "e", "sin", "cos", "tan", "log", "ln", "abs", "round"].includes(w))) return null;
    if (!/\d/.test(s) && !/\bpi\b/.test(s)) return null;
    // needs an operator or a function: a bare number or a year isn't math
    if (!/[+\-*/^%]|\b(sqrt|sin|cos|tan|log|ln|abs|round)\b/.test(s.replace(/^\s*-/, ""))) return null;
    if (/^\d{4}-\d{1,2}(-\d{1,2})?$/.test(s.trim())) return null; // a date, not a subtraction
    const t = s.match(/\d*\.?\d+|[a-z]+|[+\-*/^%()]/g) || [];
    let i = 0;
    const peek = () => t[i], take = () => t[i++];
    const F = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, abs: Math.abs, round: Math.round };
    function prim() {
      const k = take();
      if (k === undefined) throw 0;
      if (k === "(") { const v = expr(); if (take() !== ")") throw 0; return v; }
      if (k === "-") return -factor();
      if (k === "+") return factor();
      if (k === "pi") return Math.PI;
      if (k === "e") return Math.E;
      if (F[k]) { const v = peek() === "(" ? prim() : factor(); return F[k](v); }
      if (/^\d*\.?\d+$/.test(k)) return parseFloat(k);
      throw 0;
    }
    function factor() { let v = prim(); if (peek() === "%") { take(); v /= 100; } if (peek() === "^") { take(); v = Math.pow(v, factor()); } return v; }
    function term() { let v = factor(); while (["*", "/"].includes(peek()) || peek() === "(") { const o = peek() === "(" ? "*" : take(); const r = factor(); v = o === "*" ? v * r : v / r; } return v; }
    function expr() { let v = term(); while (peek() === "+" || peek() === "-") { const o = take(); const r = term(); v = o === "+" ? v + r : v - r; } return v; }
    try { const v = expr(); if (i !== t.length) return null; const out = fmt(v); return out == null ? null : { kind: "math", value: out, title: src.trim().replace(/^(what is|what's|calculate|calc|compute|solve)\s+/i, "").replace(/[?=]+\s*$/, "") + " =", sub: "Worked out on your computer · no AI", copy: String(Number(v.toPrecision(12))) }; }
    catch { return null; }
  }

  // ---------- units ----------
  const U = {
    length: { m: 1, meter: 1, metre: 1, km: 1000, kilometer: 1000, cm: 0.01, centimeter: 0.01, mm: 0.001, millimeter: 0.001, mi: 1609.344, mile: 1609.344, yd: 0.9144, yard: 0.9144, ft: 0.3048, foot: 0.3048, feet: 0.3048, in: 0.0254, inch: 0.0254, inches: 0.0254, nmi: 1852 },
    mass: { kg: 1, kilogram: 1, g: 0.001, gram: 0.001, mg: 1e-6, lb: 0.45359237, lbs: 0.45359237, pound: 0.45359237, oz: 0.028349523125, ounce: 0.028349523125, ton: 907.18474, tonne: 1000, st: 6.35029318, stone: 6.35029318 },
    volume: { l: 1, liter: 1, litre: 1, ml: 0.001, milliliter: 0.001, gal: 3.785411784, gallon: 3.785411784, qt: 0.946352946, quart: 0.946352946, pt: 0.473176473, pint: 0.473176473, cup: 0.2365882365, floz: 0.0295735295625, tbsp: 0.01478676478125, tablespoon: 0.01478676478125, tsp: 0.00492892159375, teaspoon: 0.00492892159375 },
    speed: { "m/s": 1, mps: 1, "km/h": 1 / 3.6, kph: 1 / 3.6, kmh: 1 / 3.6, mph: 0.44704, knot: 0.514444, knots: 0.514444 },
    data: { b: 1, byte: 1, kb: 1e3, kilobyte: 1e3, mb: 1e6, megabyte: 1e6, gb: 1e9, gigabyte: 1e9, tb: 1e12, terabyte: 1e12, kib: 1024, mib: 1048576, gib: 1073741824 },
    time: { s: 1, sec: 1, second: 1, min: 60, minute: 60, h: 3600, hr: 3600, hour: 3600, day: 86400, week: 604800, year: 31557600 },
    area: { m2: 1, "sq m": 1, km2: 1e6, "sq km": 1e6, acre: 4046.8564224, hectare: 1e4, ha: 1e4, ft2: 0.09290304, "sq ft": 0.09290304, mi2: 2589988.110336, "sq mi": 2589988.110336 },
  };
  const NAMES = { m: "meters", km: "kilometers", cm: "centimeters", mm: "millimeters", mi: "miles", yd: "yards", ft: "feet", in: "inches", kg: "kilograms", g: "grams", mg: "milligrams", lb: "pounds", lbs: "pounds", oz: "ounces", l: "liters", ml: "milliliters", gal: "gallons", qt: "quarts", pt: "pints", "km/h": "km/h", kph: "km/h", mph: "mph", "m/s": "m/s", b: "bytes", kb: "KB", mb: "MB", gb: "GB", tb: "TB", s: "seconds", min: "minutes", h: "hours", hr: "hours", m2: "m²", "sq m": "m²", km2: "km²", "sq km": "km²", ft2: "sq ft", "sq ft": "sq ft", mi2: "sq mi", "sq mi": "sq mi", ha: "hectares", feet: "feet", foot: "feet", inch: "inches", inches: "inches", knot: "knots", knots: "knots", st: "stone", stone: "stone", floz: "fl oz" };
  const unitKey = (w) => {
    w = w.toLowerCase().replace(/\.$/, "").replace(/^fl\s?oz$/, "floz").replace(/^square /, "sq ").replace(/²/g, "2");
    for (const [dim, tab] of Object.entries(U)) { if (w in tab) return [dim, w]; const sing = w.replace(/(es|s)$/, ""); if (sing in tab) return [dim, sing]; if (w.replace(/s$/, "") in tab) return [dim, w.replace(/s$/, "")]; }
    return null;
  };
  const TEMP = { c: "c", celsius: "c", "°c": "c", f: "f", fahrenheit: "f", "°f": "f", k: "k", kelvin: "k" };
  function convert(src) {
    const S = String(src).trim(), UN = "[a-z°²][a-z0-9/°² ]*?";
    let n, from, to, m;
    if ((m = new RegExp(`^how many\\s+(${UN})\\s+(?:are\\s+)?in\\s+(?:a|an|one|1)\\s+(${UN})\\s*\\??$`, "i").exec(S))) { n = 1; to = m[1]; from = m[2]; }
    else if ((m = new RegExp(`^(?:convert\\s+)?(-?[\\d,]*\\.?\\d+)\\s*(${UN})\\s+(?:to|in|into|as|=)\\s+(${UN})\\s*\\??$`, "i").exec(S))) { n = parseFloat(m[1].replace(/,/g, "")); from = m[2]; to = m[3]; }
    else return null;
    if (!isFinite(n)) return null;
    const tf = TEMP[from.toLowerCase().replace(/^degrees? /, "")], tt = TEMP[to.toLowerCase().replace(/^degrees? /, "")];
    if (tf && tt) {
      const c = tf === "c" ? n : tf === "f" ? (n - 32) * 5 / 9 : n - 273.15;
      const v = tt === "c" ? c : tt === "f" ? c * 9 / 5 + 32 : c + 273.15, L = { c: "°C", f: "°F", k: "K" };
      return { kind: "unit", value: `${fmt(Math.round(v * 100) / 100)} ${L[tt]}`, title: `${fmt(n)} ${L[tf]} =`, sub: "Converted on your computer · no AI", copy: String(Number(v.toPrecision(10))) };
    }
    const a = unitKey(from.trim()), b = unitKey(to.trim());
    if (!a || !b || a[0] !== b[0]) return null;
    const v = (n * U[a[0]][a[1]]) / U[b[0]][b[1]];
    const nm = (k, x) => NAMES[k] || (x === 1 || /[\d /]/.test(k) ? k : k.endsWith("s") || k.endsWith("h") ? k : k + "s");
    const vr = Number(v.toPrecision(6));
    return { kind: "unit", value: `${fmt(vr)} ${nm(b[1], vr)}`, title: `${fmt(n)} ${nm(a[1], n)} =`, sub: "Converted on your computer · no AI", copy: String(Number(v.toPrecision(10))) };
  }

  // ---------- time zones ----------
  const CITY = { "new york": "America/New_York", nyc: "America/New_York", "los angeles": "America/Los_Angeles", la: "America/Los_Angeles", "san francisco": "America/Los_Angeles", seattle: "America/Los_Angeles", chicago: "America/Chicago", dallas: "America/Chicago", houston: "America/Chicago", "san antonio": "America/Chicago", austin: "America/Chicago", denver: "America/Denver", phoenix: "America/Phoenix", miami: "America/New_York", boston: "America/New_York", toronto: "America/Toronto", vancouver: "America/Vancouver", "mexico city": "America/Mexico_City", "sao paulo": "America/Sao_Paulo", london: "Europe/London", paris: "Europe/Paris", berlin: "Europe/Berlin", madrid: "Europe/Madrid", rome: "Europe/Rome", amsterdam: "Europe/Amsterdam", moscow: "Europe/Moscow", istanbul: "Europe/Istanbul", dubai: "Asia/Dubai", cairo: "Africa/Cairo", lagos: "Africa/Lagos", nairobi: "Africa/Nairobi", mumbai: "Asia/Kolkata", delhi: "Asia/Kolkata", "new delhi": "Asia/Kolkata", india: "Asia/Kolkata", beijing: "Asia/Shanghai", shanghai: "Asia/Shanghai", china: "Asia/Shanghai", "hong kong": "Asia/Hong_Kong", singapore: "Asia/Singapore", tokyo: "Asia/Tokyo", japan: "Asia/Tokyo", seoul: "Asia/Seoul", korea: "Asia/Seoul", "south korea": "Asia/Seoul", manila: "Asia/Manila", jakarta: "Asia/Jakarta", bangkok: "Asia/Bangkok", hanoi: "Asia/Ho_Chi_Minh", sydney: "Australia/Sydney", melbourne: "Australia/Melbourne", auckland: "Pacific/Auckland", honolulu: "Pacific/Honolulu", hawaii: "Pacific/Honolulu", anchorage: "America/Anchorage", alaska: "America/Anchorage", utc: "UTC", gmt: "UTC" };
  function clock(src) {
    const m = /^\s*(?:what(?:'s| is)?\s+)?(?:the\s+)?(?:current\s+)?time\s+(?:is it\s+)?(?:now\s+)?in\s+([a-z .']+?)\s*(?:right now|now)?\s*\??$/i.exec(String(src).trim());
    if (!m) return null;
    const place = m[1].trim().toLowerCase().replace(/\.$/, ""), tz = CITY[place];
    if (!tz) return null;
    const d = new Date(), time = d.toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });
    const day = d.toLocaleDateString("en-US", { timeZone: tz, weekday: "long", month: "short", day: "numeric" });
    const name = place.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/^(Nyc|La|Utc|Gmt)$/, (x) => x.toUpperCase());
    return { kind: "time", value: time, title: `Time in ${name}`, sub: `${day} · from your computer's clock · no AI`, copy: time };
  }

  function instant(q) {
    q = String(q || "").trim();
    if (!q || q.length > 120) return null;
    return clock(q) || convert(q) || calc(q);
  }
  root.cypherInstant = instant;
})(typeof window !== "undefined" ? window : globalThis);
