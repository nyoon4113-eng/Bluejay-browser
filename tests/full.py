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
FILE = bytes(range(256)) * 400
failed, cookies = [], []


class Site(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/": cookies.append(self.headers["cookie"] or "")
        if self.path == "/report":
            self.send_response(200); self.send_header("content-type", "application/zip"); self.send_header("content-disposition", 'attachment; filename="../jay report.zip"')
            self.send_header("content-length", str(len(FILE))); self.end_headers(); self.wfile.write(FILE); return
        self.send_response(200); self.send_header("content-type", "text/html"); self.send_header("set-cookie", "in=yes"); self.end_headers(); self.wfile.write((PARTS if self.path == "/parts" else WORDS).encode())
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
            pg.wait_for_timeout(700); shot = SHOTS / "parts.png"; box = pg.evaluate("(() => { const r = document.querySelector('#bj-page .sheet.on').getBoundingClientRect(); return [r.x + 300, r.y + 250]; })()"); pg.screenshot(path=shot)
            from PIL import Image
            seen = Image.open(shot).convert("RGB").getpixel(tuple(map(int, box))); check("and what the worker drew shows", seen == (0, 200, 80), seen)
            pg.evaluate("u => bjHost.go(u)", home); until("bjHost.tab().title === 'Birds' && !bjHost.tab().loading")
            was = pages(); os.kill(was[0], signal.SIGKILL)
            check("a page that stops says so", until("bjHost.tab().error.startsWith('This page stopped')"), pg.evaluate("bjHost.tab().error"))
            pg.evaluate("bjHost.load(bjHost.tab(), bjHost.tab().url)")
            check("and opens again", until("bjHost.tab().title === 'Birds' && !bjHost.tab().loading && !bjHost.tab().error && bjHost.tab().page > 0") and pages() and pages() != was, pages())
            check("no errors in the window", not errors, errors)
            left = pages()
    finally:
        app.kill(); app.wait()
    time.sleep(1); check("nothing is left behind", not any(alive(p) for p in left), left)
    raise SystemExit(f"{len(failed)} failed: {failed}" if failed else 0)


main()
