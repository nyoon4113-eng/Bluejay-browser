#!/usr/bin/env python3
"""What makes it a full browser: files are saved, words are found on a page, sign-ins can be cleared, and a page that
takes its whole program down leaves the window standing. Run: python3 tests/full.py [blue-jay built with `serve`]"""
import http.server, json, os, pathlib, signal, subprocess, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXE = sys.argv[1] if len(sys.argv) > 1 else str(max(ROOT.glob("target/*/blue-jay"), key=lambda p: p.stat().st_mtime))
SHOTS = pathlib.Path(os.environ.get("SHOTS", tempfile.mkdtemp())); SHOTS.mkdir(parents=True, exist_ok=True)
WORDS = "<title>Birds</title><body style='font:16px sans-serif'><h1>Jays</h1><p>A blue jay is a bird. The Blue Jay eats nuts.</p><a href=/report style='display:block;height:40px'>report</a><div style='height:2000px'></div><p>One more blue jay down here.</p>"
PARTS = """<title>…</title><body style='margin:0'><canvas id=c width=900 height=500></canvas><script>(async () => {
  const code = `onmessage = async ({ data: { canvas, add } }) => {
    const x = (await WebAssembly.instantiate(new Uint8Array(add))).instance.exports, g = canvas.getContext('2d');
    g.fillStyle = 'rgb(0, 200, 80)'; g.fillRect(0, 0, 900, 500); postMessage(x.add(40, 2)); };`;
  const w = new Worker(URL.createObjectURL(new Blob([code]))), canvas = c.transferControlToOffscreen();
  const add = [0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,106,11];
  w.postMessage({ canvas, add }, [canvas]); const sum = await new Promise((r) => { w.onmessage = (e) => r(e.data); });
  const open = indexedDB.open('visits', 1); open.onupgradeneeded = () => open.result.createObjectStore('v', { autoIncrement: true });
  await new Promise((r) => { open.onsuccess = r; }); const s = open.result.transaction('v', 'readwrite').objectStore('v'); s.add(1);
  s.count().onsuccess = (e) => { document.title = `sum ${sum}, visit ${e.target.result}`; };
})()</script>"""
# A sheet to draw on with the mouse, a WebGL picture beside it that the wheel makes red, and a box to write in.
DRAW = """<title>draw</title><body style='margin:0'><canvas id=a width=500 height=400 style='position:absolute;left:0;top:0'></canvas>
<div style='position:absolute;inset:0;pointer-events:none;z-index:5'></div><canvas id=g width=200 height=200 style='position:absolute;left:0;top:0;transform:translate(550px,50px)'></canvas>
<textarea id=t style='position:absolute;left:550px;top:300px;width:200px;height:60px'></textarea><script>
const c = a.getContext('2d'); c.lineWidth = 30; c.strokeStyle = 'rgb(200,0,120)'; let moves = 0, on = false;
a.onpointerdown = (e) => { on = true; a.setPointerCapture(e.pointerId); c.beginPath(); c.moveTo(e.offsetX, e.offsetY); };
a.onpointermove = (e) => { if (on && e.buttons === 1) { moves++; c.lineTo(e.offsetX, e.offsetY); c.stroke(); } };
a.onpointerup = () => { on = false; document.title = moves > 3 ? 'drew' : 'few ' + moves; };
</script><script>const gl = g.getContext('webgl'); const paint = (r) => { gl.clearColor(r, .4, .8, 1); gl.clear(gl.COLOR_BUFFER_BIT); }; if (gl) paint(0);
g.addEventListener('wheel', (e) => { e.preventDefault(); if (gl) paint(1); document.title = moves > 3 ? 'turned' : 'no'; });
t.oninput = () => { document.title = 'wrote ' + t.value; };</script>"""
# A menu that opens under the mouse, a font the page brings (its `a` is a block three times as wide as it is high) and an icon.
MENU = """<title>menu</title><style>@font-face{font-family:B;src:url(data:font/woff2;base64,%s)} body{margin:0} b{font:20px B;position:absolute;left:300px;top:20px;color:#c00}
nav{width:100px;height:40px;background:#ddd} .sub{display:none;position:absolute;top:40px;width:200px;height:100px;background:#0a0} nav:hover .sub{display:block}</style>
<nav>Menu<div class=sub></div></nav><b>a</b><svg style="position:absolute;left:500px;top:300px" width=40 height=40><symbol id=i><path d="M0 0h40v40H0z"/></symbol><use href="#i" fill="#00c"/></svg>
<script>document.querySelector('nav').onmouseover = () => { document.body.offsetWidth; }; document.fonts.ready.then(() => { document.title = 'menu ' + Math.round(document.querySelector('b').offsetWidth); });</script>""" % "d09GMgABAAAAAAEsAAoAAAAAApwAAADlAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAABmAANApITgE2AiQDDAsIAAQgBVoHKBvpARCeBe6+vhVcGAE6lq9VD/HQN9b+7MwJau1KIomGTvTSyEUjKfm+jusO6T6jq6/jK6YnokQJCAnbAP+gA212nGVB8wADoICytoAC0RPNMMEng3cbE4+eoBfSfs0uynqODBRbgPYhLsQ6lKBMfqYhsSoFVpUJSglcFi6qCwAJhkjMYglQIISoqhjMVYxuhjGaGXr8fKQ/0OnXHQgEP096fLaw8zVedvg43Vo5c7vh1ECQHUEfQGd8Zv0HpxKg0YQu23kXBgjQjAykqClh2uyYZt76vRdvqRdg7cEykE5xg5BTnRAA"
FILE = bytes(range(256)) * 400
failed, cookies = [], []


class Site(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/": cookies.append(self.headers["cookie"] or "")
        if self.path == "/report":
            self.send_response(200); self.send_header("content-type", "application/zip"); self.send_header("content-disposition", 'attachment; filename="../jay report.zip"')
            self.send_header("content-length", str(len(FILE))); self.end_headers(); self.wfile.write(FILE); return
        self.send_response(200); self.send_header("content-type", "text/html"); self.send_header("set-cookie", "in=yes"); self.end_headers(); self.wfile.write(({"/parts": PARTS, "/draw": DRAW, "/menu": MENU}.get(self.path, WORDS)).encode())
    def log_message(self, *a): pass


def check(name, ok, more=""):
    print(("ok    " if ok else "FAIL  ") + name, "" if ok else more, flush=True); failed.extend([] if ok else [name])


def alive(pid):  # one that ended may stay listed as a zombie
    try: return pathlib.Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[0] != "Z"
    except OSError: return False


def main():
    site = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site); threading.Thread(target=site.serve_forever, daemon=True).start()
    home = f"http://127.0.0.1:{site.server_port}/"; data = pathlib.Path(tempfile.mkdtemp())
    app = subprocess.Popen([EXE, "--serve", "8451"], env={**os.environ, "BLUE_JAY_DATA": str(data)}); time.sleep(1.5)
    pages = lambda: [int(p) for p in subprocess.run(["pgrep", "-P", str(app.pid)], capture_output=True, text=True).stdout.split()]
    try:
        with sync_playwright() as p:
            pg = p.chromium.launch(channel="chrome").new_page(viewport={"width": 1440, "height": 900}); errors = []; pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto("http://127.0.0.1:8451/")
            def until(f, secs=12):
                end = time.time() + secs
                while time.time() < end:
                    try:
                        if pg.evaluate(f): return True
                    except Exception: pass
                    pg.wait_for_timeout(60)
                return False
            until("!!(window.__bj && window.bjHost && bjHost.tab())"); pg.wait_for_timeout(2600)
            check("pages run in a program of their own", len(pages()) == 1, pages())
            pg.evaluate("u => bjHost.go(u)", home)
            check("a page opens", until("bjHost.tab().title === 'Birds' && !bjHost.tab().loading"))
            pg.wait_for_timeout(500)
            pg.keyboard.press("Control+f"); pg.keyboard.type("blue jay")
            check("words are found", until("document.getElementById('fn').textContent === '1 of 3'"), pg.evaluate("document.getElementById('fn').textContent"))
            until("!!document.querySelector('#bj-page .finds')")
            check("and marked", pg.locator("#bj-page .finds i").count() == 3 and pg.locator("#bj-page .finds i.at").count() == 1)
            pg.screenshot(path=SHOTS / "find.png")
            pg.keyboard.press("Shift+Enter")
            check("the last one is scrolled to", until("document.querySelector('#bj-page .sheet.on').scrollTop > 1000 && document.getElementById('fn').textContent === '3 of 3'"))
            pg.keyboard.press("Escape")
            check("closing takes the marks away", until("!document.querySelector('#bj-page .finds')"))
            pg.evaluate("u => bjHost.go(u)", home + "report")
            check("a file is saved", until("!!bjHost.store().downloads?.length"), pg.evaluate("bjHost.tab().error"))
            kept = pg.evaluate("bjHost.store().downloads[0]")
            check("whole, and inside the folder", pathlib.Path(kept["path"]).parent == data and pathlib.Path(kept["path"]).read_bytes() == FILE, kept)
            check("and the page before it stays", until("bjHost.tab().title === 'Birds' && !bjHost.tab().error && !bjHost.tab().loading"), pg.evaluate("[bjHost.tab().title, bjHost.tab().error, bjHost.tab().url]"))
            pg.evaluate("__bj.openLib('dl')"); pg.wait_for_timeout(500)
            check("downloads are listed", "jay report.zip" in pg.inner_text("#lib")); pg.screenshot(path=SHOTS / "downloads.png"); pg.evaluate("__bj.closeLib()")
            pg.evaluate("bjHost.load(bjHost.tab(), bjHost.tab().url)"); pg.wait_for_timeout(1500)
            check("sites remember the person", cookies[-1] == "in=yes", cookies)
            pg.evaluate("cipher.clearHistory()"); pg.wait_for_timeout(300); pg.evaluate("bjHost.load(bjHost.tab(), bjHost.tab().url)"); pg.wait_for_timeout(1500)
            check("until browsing data is cleared", cookies[-1] == "", cookies)
            for n in (1, 2):
                pg.evaluate("u => bjHost.go(u)", home + "parts")
                check(f"a worker, WebAssembly and a database, visit {n}", until(f"bjHost.tab().title === 'sum 42, visit {n}'"), pg.evaluate("bjHost.tab().title"))
            shot = SHOTS / "parts.png"; box = pg.evaluate("(() => { const r = document.querySelector('#bj-page .sheet.on').getBoundingClientRect(); return [r.x + 300, r.y + 250]; })()"); by = time.time() + 5; seen = None
            from PIL import Image
            while seen != (0, 200, 80) and time.time() < by:  # it comes when the computer has time for it
                pg.wait_for_timeout(100); pg.screenshot(path=shot); seen = Image.open(shot).convert("RGB").getpixel(tuple(map(int, box)))
            check("and what the worker drew shows", seen == (0, 200, 80), seen)
            pg.evaluate("u => bjHost.go(u)", home + "draw"); until("bjHost.tab().title === 'draw' && !bjHost.tab().loading"); pg.wait_for_timeout(500)
            left, top = pg.evaluate("(() => { const r = document.querySelector('#bj-page .sheet.on').getBoundingClientRect(); return [r.x, r.y]; })()")
            pg.mouse.move(left + 60, top + 200); pg.mouse.down()
            for x in range(60, 440, 20): pg.mouse.move(left + x, top + 200); pg.wait_for_timeout(16)
            pg.mouse.up(); check("one can draw on a page", until("bjHost.tab().title === 'drew'"), pg.evaluate("bjHost.tab().title"))
            seen_at = lambda x, y: (pg.wait_for_timeout(600), pg.screenshot(path=SHOTS / "draw.png"), Image.open(SHOTS / "draw.png").convert("RGB").getpixel((int(left + x), int(top + y))))[2]
            check("and sees it", seen_at(250, 200) == (200, 0, 120), seen_at(250, 200)); glass = seen_at(650, 150)
            check("WebGL shows", glass == (0, 102, 204), glass)
            pg.mouse.move(left + 650, top + 150); pg.mouse.wheel(0, 120); check("a page can use the wheel", until("bjHost.tab().title === 'turned'"), pg.evaluate("bjHost.tab().title"))
            pg.mouse.click(left + 600, top + 330); pg.keyboard.type("hello"); check("what is written in a large box reaches the page", until("bjHost.tab().title === 'wrote hello'"), pg.evaluate("bjHost.tab().title"))
            pg.evaluate("u => bjHost.go(u)", home + "menu"); check("a page has the font it brings", until("bjHost.tab().title === 'menu 60'"), pg.evaluate("bjHost.tab().title"))
            pg.mouse.move(left + 600, top + 450); pg.wait_for_timeout(500); check("and its icons", seen_at(520, 320) == (0, 0, 204), seen_at(520, 320))
            check("a menu is closed", seen_at(150, 100) == (255, 255, 255), seen_at(150, 100)); pg.mouse.move(left + 20, top + 20)
            check("it opens under the mouse", seen_at(150, 100) == (0, 170, 0), seen_at(150, 100)); pg.mouse.move(left - 30, top + 300)
            check("and closes when that leaves the page", seen_at(150, 100) == (255, 255, 255), seen_at(150, 100))
            pg.evaluate("u => bjHost.go(u)", home); until("bjHost.tab().title === 'Birds' && !bjHost.tab().loading")
            was = pages(); os.kill(was[0], signal.SIGKILL)
            check("a page that stops says so", until("bjHost.tab().error.startsWith('This page stopped')"), pg.evaluate("bjHost.tab().error"))
            pg.evaluate("bjHost.load(bjHost.tab(), bjHost.tab().url)")
            check("and opens again", until("bjHost.tab().title === 'Birds' && !bjHost.tab().loading && !bjHost.tab().error && bjHost.tab().page > 0") and pages() and pages() != was, pages())
            check("no errors in the window", not errors, errors)
            left = pages()
    finally:
        app.kill(); app.wait()
    by = time.time() + 5
    while any(alive(p) for p in left) and time.time() < by: time.sleep(0.1)
    print(f"      gone after {time.time() + 5 - by:.1f} s"); check("nothing is left behind", not any(alive(p) for p in left), left)
    raise SystemExit(f"{len(failed)} failed: {failed}" if failed else 0)


main()
