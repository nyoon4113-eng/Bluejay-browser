"""What a person does in a day: every button that is there does what it says.
Run: python3 tests/everyday.py [blue-jay built with `serve`]"""
import http.server, json, os, pathlib, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXE = sys.argv[1] if len(sys.argv) > 1 else str(max(ROOT.glob("target/*/blue-jay"), key=lambda p: p.stat().st_mtime))
failed, ASKED, SHEET = [], [], []


class Site(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        ASKED.append((self.path, self.headers.get("user-agent"), self.headers.get("sec-gpc"))); name = self.path.split("?")[0].strip("/") or "home"
        if name == "look.css":  # kept, but looked after before each use
            same = self.headers.get("if-none-match") == '"v1"'; body = b"" if same else b"h1 { color: red }"; SHEET.append(304 if same else 200)
            self.send_response(SHEET[-1]); self.send_header("content-type", "text/css"); self.send_header("etag", '"v1"'); self.send_header("cache-control", "no-cache"); self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        if name == "late.png": time.sleep(1.5); self.send_response(404); self.send_header("content-length", "0"); self.end_headers(); return
        body = f"<title>Page {name}</title><link rel=stylesheet href=/look.css><style>.bar{{position:fixed;top:0;height:40px;width:100%;background:#0000ff}}</style><body style='background:#ffff00;margin:0'><div class=bar></div>{'<img src=/late.png>' if name == 'slow' else ''}<h1 style='margin-top:60px'>{name}</h1><div style='height:4000px'></div><div style='height:900px;background:#ff00ff'></div>".encode()
        self.send_response(200); self.send_header("content-type", "text/html"); self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass


def check(name, ok, more=""):
    print(("ok    " if ok else "FAIL  ") + name, "" if ok else more, flush=True); failed.extend([] if ok else [name])


def main():
    site = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site); threading.Thread(target=site.serve_forever, daemon=True).start(); home = f"http://127.0.0.1:{site.server_port}/"
    data = tempfile.mkdtemp(); app = subprocess.Popen([EXE, "--serve", "8442"], env={**os.environ, "BLUE_JAY_DATA": data}); time.sleep(1.5); shelf = pathlib.Path(data, "cache"); files = lambda: [f for f in shelf.glob("*") if f.is_file()]
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(channel="chrome"); pg = b.new_page(viewport={"width": 1440, "height": 900}); errors = []; pg.on("pageerror", lambda e: errors.append(str(e))); pg.goto("http://127.0.0.1:8442/")
            def until(f, secs=8):
                end = time.time() + secs
                while time.time() < end:
                    try:
                        if f(): return True
                    except Exception: pass
                    pg.wait_for_timeout(50)
                return False
            js = pg.evaluate; url = lambda: js("bjHost.tab().url"); showing = lambda t: until(lambda: js("bjHost.tab().title") == t and js("!!document.querySelector('.sheet.on .strip')"))
            until(lambda: js("!!(window.__bj && window.bjHost && bjHost.tab())")); pg.wait_for_timeout(3000)
            pg.click("#hbApps"); check("the apps open", until(lambda: pg.locator("#lib .api").count() >= 12)); pg.keyboard.press("Escape"); check("Escape closes them", until(lambda: "hide" in pg.get_attribute("#lib", "class")))
            look = lambda seen: json.loads(urllib.request.urlopen("http://127.0.0.1:8442/api/peek?" + urllib.parse.urlencode({"of": home + "slow", "w": 1280, "h": 860, "scale": 0.7, "seen": seen})).headers["x-frame"])
            t0 = time.time(); one = look(0); soon = time.time() - t0; last = one
            while not last["done"]: last = look(last["seen"])
            check("search shows a page before its slow pictures are there", not one["done"] and soon < 1.2 and time.time() - t0 > 1.4, f"{soon} {one}"); t0 = time.time(); check("and has it at once the next time", look(0)["done"] and time.time() - t0 < 0.5)
            js("u => bjHost.load(bjHost.tab(), u)", home + "one"); check("a page opens", showing("Page one"))
            pg.mouse.move(800, 500); pg.mouse.wheel(0, 1500); pg.wait_for_timeout(700)
            over = js("(() => { const c = document.querySelector('.sheet.on .pin canvas'); return [c.getBoundingClientRect().top, [...c.getContext('2d').getImageData(5, 5, 1, 1).data]]; })()")
            check("a bar that stays put stays put", abs(over[0] - 30) < 3 and over[1] == [0, 0, 255, 255], str(over))
            pg.click("#bj-url .keep"); check("the star keeps it", until(lambda: js("bjHost.store().bookmarks[0].title") == "Page one"))
            js("u => bjHost.newTab(u)", home + "two"); check("another tab", showing("Page two"))
            r = pg.locator("#tabs [data-tab]").first.bounding_box(); pg.mouse.move(r["x"] + 30, r["y"] + 30); pg.mouse.down(); check("a tab opens as it is pressed", until(lambda: js("bjHost.tab().title") == "Page one", 2)); pg.mouse.up(); pg.wait_for_timeout(500); check("and stays", js("bjHost.tab().title") == "Page one"); js("__bj.go('tab', __bj.tabs()[1])"); showing("Page two")
            pg.click("#hbBm"); check("bookmarks list it", until(lambda: "Page one" in pg.inner_text("#lib"))); pg.click("#lib .rs [data-bk]"); check("a bookmark opens", until(lambda: url() == home + "one"))
            pg.click("#bj-tools .m"); menu = pg.locator("#menu button:visible"); names = [t.split("\n")[0] for t in menu.all_inner_texts()]; check("the menu", {"Apps", "Bookmarks", "History", "Private network", "Mask", "Share", "Screenshot", "Settings"} <= set(names), str(names))
            pg.click("#menu [data-int=hist]"); check("history lists both", until(lambda: "Page one" in pg.inner_text("#lib") and "Page two" in pg.inner_text("#lib")), pg.inner_text("#lib")[:200])
            pg.locator("#lib .hrow", has_text="Page two").click(); check("a page in it opens", until(lambda: url() == home + "two"))
            pg.click("#bj-tools .m"); pg.click("#menu [data-zm='10']"); check("bigger words", until(lambda: js("bjHost.store().settings.pageZoom") > 1), str(js("bjHost.store().settings.pageZoom"))); pg.click("#menu [data-zm='0']"); check("and back", until(lambda: js("bjHost.store().settings.pageZoom") == 1))
            if "hide" in pg.get_attribute("#menu", "class"): pg.click("#bj-tools .m")
            pg.click("#menu [data-int=share]"); check("sharing shows the address", until(lambda: home + "two" in pg.inner_text("#shr") or "127.0.0.1" in pg.inner_text("#shr")), pg.inner_text("#shr")[:200]); pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
            pg.click("#bj-tools .m"); pg.click("#menu [data-int=shot]"); check("a screenshot is taken", until(lambda: pg.locator("#ssc img").count() > 0)); pg.click("#ssc [data-sc=save]"); check("and saved", until(lambda: any(pathlib.Path(data).glob("*screenshot.png")))); pg.wait_for_timeout(400)
            js("__bj.go('tab', __bj.tabs().find(t => t.eid === bjHost.tab().id))"); pg.wait_for_timeout(700)
            check("files of websites are kept", until(lambda: any(b"color: red" in f.read_bytes() for f in files())), str(files()))
            app.terminate(); app.wait(); time.sleep(11); SHEET.clear(); app = subprocess.Popen([EXE, "--serve", "8442"], env={**os.environ, "BLUE_JAY_DATA": data}); time.sleep(1.5); pg.goto("http://127.0.0.1:8442/"); until(lambda: js("!!(window.__bj && window.bjHost && bjHost.tab())")); pg.wait_for_timeout(3000)
            js("u => bjHost.newTab(u)", home + "one"); js("u => bjHost.newTab(u)", home + "two"); check("after a new start a file that did not change is not sent again", showing("Page two") and SHEET and set(SHEET) == {304}, str(SHEET)); pg.wait_for_timeout(700)
            pg.click("#bj-tools .m"); pg.click("#menu [data-way=disguise]"); check("the mask goes on", until(lambda: js("bjHost.store().settings.disguise") is True)); pg.wait_for_timeout(500); kept = js("bjHost.store().history.length"); ASKED.clear()
            js("u => bjHost.newTab(u)", home + "masked?utm_source=x&a=1"); check("a page opens masked", showing("Page masked"))
            asked = [a for a in ASKED if a[0].startswith("/masked")]; check("it says nothing about the browser or where the link was", bool(asked) and asked[0][0] == "/masked?a=1" and "PRISM" not in asked[0][1] and asked[0][2] == "1", str(asked)); check("and is not written down", js("bjHost.store().history.length") == kept); check("nor kept as a file", not any(b"Page masked" in f.read_bytes() for f in files()))
            js("__bj.openSet('shield')"); pg.click("#set [data-sw=disguise]"); check("off again in Settings", until(lambda: js("bjHost.store().settings.disguise") is False)); check("no setting is only for show", pg.locator("#set button:disabled:visible").count() == 0)
            pg.click("#set [data-sopen=hist]"); pg.click("#lib [data-hclr]"); pg.click("#lib [data-hclr]"); check("history is cleared", until(lambda: js("bjHost.store().history.length") == 0 and "No pages yet" in pg.inner_text("#lib"))); check("and the kept files with it", until(lambda: not files()), str(files())); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
            count = js("bjHost.tabs().length"); pg.keyboard.press("Control+w"); check("a tab closes", until(lambda: js("bjHost.tabs().length") == count - 1))
            pg.wait_for_timeout(500); gone = pg.locator("#closed .gone"); check("and can be brought back", gone.count() == 0 or (gone.first.click() or until(lambda: js("bjHost.tabs().length") == count)))
            here = lambda: pg.inner_text("#car .ci.on b"); r = pg.locator("#car").bounding_box(); pg.mouse.click(r["x"] + r["width"] - 12, r["y"] + 100); check("a Space opens", until(lambda: here() == "School"), here()); pg.wait_for_timeout(900)
            pg.locator("#car").click(); check("a Space's name opens its menu", pg.locator("#spm").is_visible()); pg.click("#spm [data-change]"); pg.click("#spm [data-pic=aurora]"); check("its picture changes", until(lambda: "aurora" in js("document.querySelector('#car .on img').src") and js("bjHost.store().settings.spacePics.school") == "aurora"))
            with pg.expect_file_chooser() as own: pg.click("#spm [data-own]")
            own.value.set_files(str(pathlib.Path(__file__).parent.parent / "ui/spaces/pier.jpg")); check("to one's own too", until(lambda: js("document.querySelector('#car .on img').src").startswith("data:image/jpeg"))); check("and it is shaded for the words on it", until(lambda: 0.1 < float(js("document.querySelector('#car .on').style.getPropertyValue('--low') || 0")) < 0.8)); pg.keyboard.press("Escape"); check("the menu closes", not pg.locator("#spm").is_visible())
            js("__bj.openSet('search')"); pg.click("#set [data-sk=layout] [data-sv='4']"); pg.click("#set [data-sk=into] [data-sv=rise]"); check("the search page is picked in Settings", until(lambda: js("bjHost.store().settings.searchLayout") in (4, "4") and js("bjHost.store().settings.bjSet.into") == "rise")); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
            pg.keyboard.press("Control+t"); pg.wait_for_timeout(500); pg.keyboard.type(home + "typed"); pg.keyboard.press("Enter"); check("typing in a new tab goes there", showing("Page typed"), url())
            pg.click("#bj-tools .c"); pg.wait_for_timeout(900); check("the canvas is out", js("document.documentElement.classList.contains('cv')")); pg.locator("#world .card.cur").click(); check("a page on it opens", until(lambda: not js("document.documentElement.classList.contains('cv')")))
            js("bjHost.store().settings.vpn = true"); js("fetch('/api/rules', {method: 'POST', body: JSON.stringify(bjHost.store().settings)})"); pg.wait_for_timeout(300); ASKED.clear(); js("u => bjHost.newTab(u)", home + "leak"); pg.wait_for_timeout(1500)
            check("while the private network connects, nothing goes out", not ASKED and "error.html" in js("bjHost.tab().frame.src"), str(ASKED)); check("nothing went wrong in the window", not errors, str(errors[:4])); b.close()
    finally: app.terminate()
    print(f"{len(failed)} failed" if failed else "all passed"); sys.exit(bool(failed))


main()
