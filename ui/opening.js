/* Plays the opening once, about five seconds. Any key or click skips it. */
(() => {
const f = document.getElementById("bj-open"); let gone = false;
const end = () => { if (gone) return; gone = true; f.style.opacity = 0; setTimeout(() => f.remove(), 650); removeEventListener("keydown", end, true); };
if (navigator.webdriver && !/[?&]opening/.test(location.search)) { gone = true; f.remove(); return; }
addEventListener("keydown", end, true);
f.addEventListener("load", () => { f.contentWindow.addEventListener("pointerdown", end); f.contentWindow.addEventListener("keydown", end); });
setTimeout(end, matchMedia("(prefers-reduced-motion: reduce)").matches ? 900 : 5000);
})();
