#!/usr/bin/env python3
"""Opens Blue Jay's window page in Chrome and browses a small website on this computer with it.

Every page in the box is drawn by PRISM. Run: python3 tests/browse.py [target/debug/blue-jay]
(built with `cargo build --features serve`). Pictures go to $SHOTS, or a temporary folder.
"""
import http.server, json, os, pathlib, subprocess, sys, tempfile, threading, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
EXE = sys.argv[1] if len(sys.argv) > 1 else str(max((p for p in ROOT.glob("target/*/blue-jay")), key=lambda p: p.stat().st_mtime))  # the newest build
TMP = pathlib.Path(tempfile.mkdtemp())
SHOTS = pathlib.Path(os.environ.get("SHOTS", TMP)); SHOTS.mkdir(parents=True, exist_ok=True)
STYLE = "<style>body{margin:0;font:16px sans-serif}a,input{display:block;width:300px;height:40px}</style>"
PAGES = {
    "/": f"<title>Red</title>{STYLE}<body style='background:#ff0000'><a href=/tall style='background:#00f'>tall</a>"
         "<form action=/find><input name=q placeholder='Type here'></form>",
    "/slow": f"<title>Slow</title><meta property='og:image' content='/pic.svg'>{STYLE}<link rel=stylesheet href=/late.css><body style='background:#00ff00'>text",
    "/join": f"<title>Join</title>{STYLE}<body style='background:#00ffff'><form action=/find><input name=who placeholder='Full name'><input name=pass type=password placeholder=Secret><button>Register</button></form>",
    "/tall": f"<title>Tall</title>{STYLE}<body style='background:#00ff00'><p>Tall words</p><div style='height:3000px'></div><div style='height:900px;background:#ff00ff'></div>",
}

ASKED, SCRIPT = [], []


class Site(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/late.css": time.sleep(8)
        if self.path == "/pic.svg":
            self.send_response(200); self.send_header("content-type", "image/svg+xml"); self.end_headers()
            self.wfile.write(b'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#ff8800"/></svg>'); return
        page = PAGES.get(self.path) or (f"<title>Found {self.path}</title><body style='background:#ffff00'>" if self.path.startswith("/find") else None)
        self.send_response(200 if page else 404); self.send_header("content-type", "text/html"); self.end_headers()
        self.wfile.write((page or "").encode())

    def do_POST(self):  # a stand-in for Groq: says the next line of SCRIPT
        ASKED.append((self.headers["authorization"], json.loads(self.rfile.read(int(self.headers["content-length"])))))
        name, args = SCRIPT.pop(0) if SCRIPT else ("", "Nothing left to say.")
        m = {"content": args} if not name else {"content": "", "tool_calls": [{"id": f"c{len(ASKED)}", "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}]}
        out = json.dumps({"choices": [{"message": {"role": "assistant", **m}}]}).encode()
        self.send_response(200); self.send_header("content-length", str(len(out))); self.end_headers(); self.wfile.write(out)

    def log_message(self, *_):
        pass


def start(port, site):
    app = subprocess.Popen([EXE, "--serve", str(port)], env={**os.environ, "BLUE_JAY_DATA": str(TMP / "data"), "BLUE_JAY_AI": f"http://127.0.0.1:{site.server_port}/ai"})
    for _ in range(100):
        try: urllib.request.urlopen(f"http://127.0.0.1:{port}/"); return app
        except OSError: time.sleep(0.1)
    raise SystemExit("Blue Jay did not start")


def main():
    site = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site); threading.Thread(target=site.serve_forever, daemon=True).start()
    home = f"http://127.0.0.1:{site.server_port}/"; port = 8431; app = start(port, site); failed = []

    def check(name, ok, more=""):
        print(("ok    " if ok else "FAIL  ") + name, "" if ok else more); failed.extend([] if ok else [name])

    try:
        with sync_playwright() as p:
            b = p.chromium.launch(channel="chrome"); pg = b.new_page(viewport={"width": 1400, "height": 900}); errors = []
            pg.on("pageerror", lambda e: errors.append(str(e))); pg.goto(f"http://127.0.0.1:{port}/")
            pixel = lambda x, y: pg.evaluate("""([x, y]) => { const t = document.querySelector('.sheet.on').getBoundingClientRect(), c = [...document.querySelectorAll('.sheet.on .strip')].find(c => { const r = c.getBoundingClientRect(); return y + t.top >= r.top && y + t.top < r.bottom; });
                return c ? [...c.getContext('2d').getImageData(x, y + t.top - c.getBoundingClientRect().top, 1, 1).data].slice(0, 3) : null; }""", [x, y])

            def until(f, secs=15):
                end = time.time() + secs
                while time.time() < end:
                    try:
                        if f(): return True
                    except Exception: pass
                    pg.wait_for_timeout(50)
                return False

            check("the window starts on a new tab", until(lambda: pg.frame_locator("#bj-page iframe").locator("#day").inner_text() != ""))
            pg.wait_for_timeout(700); pg.screenshot(path=str(SHOTS / "newtab.png"))
            new = pg.frame_locator("#bj-page iframe").locator("#q"); new.fill(home); new.press("Enter")
            check("PRISM draws the page", until(lambda: pixel(700, 400) == [255, 0, 0]), str(pixel(700, 400)))
            check("the address shows", until(lambda: "127.0.0.1" in pg.inner_text("#bj-url")))
            check("the sidebar names it", until(lambda: "Red" in (pg.text_content("#ptitle") or "")))
            box = pg.locator("#bj-page .boxes input"); check("its text box is there", until(lambda: box.count() == 1))
            check("the hint shows", box.get_attribute("placeholder") == "Type here")
            box.fill("jay & co"); box.press("Enter")
            check("Enter sends the form", until(lambda: pixel(700, 400) == [255, 255, 0]))
            check("with what was typed", until(lambda: "/find?q=jay+%26+co" in pg.inner_text("#bj-url")), pg.inner_text("#bj-url"))
            pg.keyboard.press("Alt+ArrowLeft"); check("back", until(lambda: pixel(700, 400) == [255, 0, 0]))
            r = pg.locator("#bj-page").bounding_box(); pg.mouse.move(r["x"] + 100, r["y"] + 20)
            check("a hand over links", until(lambda: pg.evaluate("document.querySelector('.sheet.on').style.cursor") == "pointer"))
            # The parts of the page below come late, and scrolling meanwhile counts.
            pg.evaluate("""() => { const f = window.fetch; window.fetch = async (u, ...r) => { if (/scroll=[1-9]/.test(u)) await new Promise((d) => setTimeout(d, 700)); return f(u, ...r); }; window.fetchNow = f; }""")
            pg.mouse.click(r["x"] + 100, r["y"] + 20); check("a click follows a link", until(lambda: pixel(700, 400) == [0, 255, 0]))
            pg.mouse.wheel(0, 9000); check("the page scrolls", until(lambda: pixel(700, 800) == [255, 0, 255])); pg.wait_for_timeout(900)
            check("and stays there", pixel(700, 800) == [255, 0, 255], pixel(700, 800)); pg.evaluate("() => { window.fetch = window.fetchNow; }")
            pg.keyboard.press("Control+d"); check("a bookmark is kept", until(lambda: "/tall" in (TMP / "data/blue-jay.json").read_text().split('"bookmarks"')[1][:200]))
            check("the music card stays away", not pg.locator("#beats").is_visible())
            key = "gsk_" + "x" * 40; bubble = pg.locator("#jt .jin input"); pg.keyboard.press("Control+Shift+a")

            def tell(words, answer):
                bubble.fill(words); bubble.press("Enter"); return until(lambda: answer in pg.inner_text("#jt"))
            check("Jay asks for a key first", tell("hello", "Groq key"), pg.inner_text("#jt"))
            check("and keeps it", tell(key, "saved on this computer"))
            SCRIPT[:] = [("look", {}), ("", "It is a tall page.")]
            check("Jay answers", tell("what is this page?", "It is a tall page"), pg.inner_text("#jt"))
            who, said = ASKED[-1]; said = json.dumps(said)
            check("he saw the page, and the key only as a key", who == "Bearer " + key and "Tall words" in said and key not in said, said[-600:])
            SCRIPT[:] = [("open", {"where": home}), ("press", {"number": 2}), ("save", {"fact": "The tall page is green."}), ("open", {"where": home}), ("fill", {"number": 1, "text": "servo"}), ("send", {"number": 1}), ("", "Found it.")]
            check("Jay opens, presses, types and searches", tell("search for servo", "Found it") and "/find?q=servo" in pg.evaluate("bjHost.tab().url"), pg.inner_text("#jt"))
            check("and collects as he goes", "The tall page is green." in pg.evaluate("bjHost.store().notes.map(n => n.fact + n.url).join()") and "/tall" in pg.evaluate("bjHost.store().notes[0].url"))
            SCRIPT[:] = [("open", {"where": home + "join"}), ("fill", {"number": 1, "text": "Alex"}), ("press", {"number": 2}), ("", "All done.")]
            check("he asks before he sends a form", tell("sign me up", "Ready to press") and pg.evaluate("bjHost.tab().title") == "Join", pg.inner_text("#jt"))
            check("and never sees a password box", "Secret" not in json.dumps(ASKED[-1][1]) and "Full name" in json.dumps(ASKED[-1][1]))
            pg.screenshot(path=str(SHOTS / "jay.png")); pg.click("#jt [data-agok='1']")
            check("a yes sends it", until(lambda: "/find?who=Alex" in pg.evaluate("bjHost.tab().url")), pg.evaluate("bjHost.tab().url")); until(lambda: "All done" in pg.inner_text("#jt"))
            SCRIPT[:] = [("open", {"where": home + "join"}), ("press", {"number": 2}), ("", "Left it alone.")]
            tell("again", "Ready to press"); pg.click("#jt [data-agok='0']"); check("a no does not", until(lambda: "/join" in pg.evaluate("bjHost.tab().url") and not SCRIPT))
            SCRIPT[:] = [("recall", {"about": "tall words"}), ("", "You read the tall page.")]
            check("he remembers what was read", tell("what did I read?", "You read the tall page") and "Tall words" in json.dumps(ASKED[-1][1]["messages"][-1]), str(ASKED[-1][1]["messages"][-1]))
            SCRIPT[:] = [("scroll", {"to": "top"}), ("scroll", {"to": "top"}), ("", ""), ("", "At the top now.")]
            check("he does not repeat himself or go quiet", tell("go up", "At the top now") and "You just did exactly this" in json.dumps(ASKED[-1][1]) and "You said nothing" in json.dumps(ASKED[-1][1]), pg.inner_text("#jt"))
            check("but not pages with a password box", not any("/join" in u for u in pg.evaluate("bjHost.store().memory.map(m => m.url)")))
            pg.evaluate("u => bjHost.load(bjHost.tab(), u)", home + "tall"); until(lambda: pixel(700, 400) == [0, 255, 0]); pg.mouse.move(700, 500); pg.mouse.wheel(0, 9000); until(lambda: pixel(700, 800) == [255, 0, 255])
            pg.keyboard.press("Control+Shift+a")
            pg.keyboard.press("Control+t"); check("a new tab opens", until(lambda: pg.evaluate("bjHost.tabs().length") == 2))
            pg.keyboard.press("Control+1"); check("and the first is still there", until(lambda: pg.evaluate("bjHost.tab().title") == "Tall" and pixel(700, 800) == [255, 0, 255]))
            before = pg.evaluate("bjHost.tab().url"); SCRIPT[:] = [("", "They bury acorns.")]; held = []; b.contexts[0].route("**/api/search?*", lambda r: held.append(r)); pg.evaluate("bjHost.load(bjHost.tab(), 'how do blue jays store food')")
            found = pg.frame_locator("#bj-page iframe.on")
            check("words open Blue Jay's own search, with Jay's answer", until(lambda: "They bury acorns." in found.locator("#main").inner_text(), 20), str([f.url for f in pg.frames]) + pg.evaluate("JSON.stringify([bjHost.tab().url, bjHost.tab().error, document.querySelector('#bj-page').className])"))
            check("though the list of sites is still on its way", bool(held)); [r.continue_() for r in held]; b.contexts[0].unroute("**/api/search?*")
            pg.evaluate("bjHost.load(bjHost.tab(), 'https://x.invalid/')"); until(lambda: pg.evaluate("bjHost.tab().error")); pg.evaluate("fetch('/api/back',{method:'POST',body:JSON.stringify({tab:bjHost.tab().id})})")
            check("Back returns to the search", until(lambda: pg.evaluate("bjHost.tab().url").startswith("bluejay://search?")))
            pg.evaluate("fetch('/api/back',{method:'POST',body:JSON.stringify({tab:bjHost.tab().id})})"); check("and to the page before it", until(lambda: pg.evaluate("bjHost.tab().url") == before and pg.evaluate("!!document.querySelector('.sheet.on .strip')")))
            pg.wait_for_timeout(600); pg.click("#bj-tools .c"); pg.wait_for_timeout(2600); pg.screenshot(path=str(SHOTS / "canvas.png"))
            check("the page does not cover the canvas", pg.evaluate("[...document.querySelectorAll('#bj-page *')].every(e=>getComputedStyle(e).visibility=='hidden')"))
            check("the canvas shows the page's picture", pg.locator("#world .card img[src^='blob:']").count() >= 1)
            pg.evaluate("__bj.go('tab', __bj.tabs()[0])"); pg.wait_for_timeout(1800)
            pg.click("#bj-tools .m"); pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "menu.png"))
            check("the menu opens over the page", pg.locator("#menu").is_visible()); pg.keyboard.press("Escape")
            pg.wait_for_timeout(3200); pg.evaluate("u => bjHost.newTab(u)", home + "slow")
            check("the preview is the site's own picture at once", until(lambda: pg.locator("#ppic img").count() == 1 and pg.evaluate("bjHost.tab().site") == pg.locator("#ppic img").get_attribute("src"), 6) and pg.evaluate("bjHost.tab().loading"))
            check("and then the page itself", until(lambda: pg.evaluate("!!bjHost.tab().pic") and pg.locator("#ppic img").get_attribute("src") == pg.evaluate("bjHost.tab().pic")))
            pg.keyboard.press("Control+t"); pg.wait_for_timeout(300); pg.evaluate("bjHost.load(bjHost.tab(), 'http://127.0.0.1:9/')")
            check("a page that cannot open says so", until(lambda: any("error.html" in f.url for f in pg.frames)))
            pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "error.png"))
            check("nothing went wrong in the window", not errors, str(errors[:3]))
            pg.wait_for_timeout(700); app.terminate(); app.wait(); app = start(port, site); pg.goto(f"http://127.0.0.1:{port}/")
            check("the tabs are back after a restart", until(lambda: pg.evaluate("bjHost.tabs().length") == 4))
            b.close()
    finally:
        app.terminate()
    sys.exit(f"{len(failed)} failed" if failed else 0)


main()
