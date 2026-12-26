"""Jay's apps: each opens without errors, keeps what is written after a restart, and gets Jay's help.
Run: python3 tests/apps.py [blue-jay built with `serve`]"""
import http.server, json, os, pathlib, subprocess, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXE = sys.argv[1] if len(sys.argv) > 1 else str(max(ROOT.glob("target/*/blue-jay"), key=lambda p: p.stat().st_mtime))
SHOTS = pathlib.Path(os.environ.get("SHOTS", tempfile.mkdtemp())); SHOTS.mkdir(parents=True, exist_ok=True)
SAY, failed = ["ok"], []


class Groq(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def do_POST(self):
        self.rfile.read(int(self.headers["content-length"])); out = json.dumps({"choices": [{"message": {"content": SAY[0]}}]}).encode()
        self.send_response(200); self.send_header("content-length", str(len(out))); self.end_headers(); self.wfile.write(out)
    def log_message(self, *a): pass


def check(name, ok, more=""):
    print(("ok    " if ok else "FAIL  ") + name, "" if ok else more, flush=True); failed.extend([] if ok else [name])


def main():
    groq = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Groq); threading.Thread(target=groq.serve_forever, daemon=True).start()
    data = tempfile.mkdtemp(); env = {**os.environ, "BLUE_JAY_DATA": data, "BLUE_JAY_AI": f"http://127.0.0.1:{groq.server_port}/"}
    app = subprocess.Popen([EXE, "--serve", "8441"], env=env); time.sleep(1.5)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(channel="chrome")
            def window():
                pg = b.new_page(viewport={"width": 1440, "height": 900}); errors = []; pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("console", lambda m: errors.append(m.text) if m.type == "error" and "404" not in m.text else None)
                pg.goto("http://127.0.0.1:8441/"); pg.wait_for_function("window.__bj && window.bjHost && bjHost.tab()", polling=100) if False else None
                end = time.time() + 10
                while time.time() < end and not pg.evaluate("!!(window.__bj && window.bjHost && bjHost.tab())"): pg.wait_for_timeout(50)
                pg.wait_for_timeout(2600); return pg, errors, pg.frame_locator("#bj-page iframe.on")
            pg, errors, f = window(); pg.evaluate("bjHost.store().groqKey = 'gsk_testtesttesttesttesttest'")
            def until(g, secs=8):
                end = time.time() + secs
                while time.time() < end:
                    try:
                        if g(): return True
                    except Exception: pass
                    pg.wait_for_timeout(60)
                return False
            for n in ["cloud", "docs", "slides", "notes", "calendar", "study", "forms"]:
                errors.clear(); pg.evaluate("u => bjHost.openTab(u)", "bluejay://" + n); pg.wait_for_timeout(1300); pg.screenshot(path=str(SHOTS / f"app-{n}.png"))
                check(f"{n} opens", len(f.locator("body").inner_text()) > 20 and not errors, str(errors[:3]) + f.locator("body").inner_text()[:80])
            pg.evaluate("bjHost.openTab('bluejay://notes')"); f.locator("#nt").fill("Feed the birds"); f.locator("#add").click(); check("a note is kept", until(lambda: "Feed the birds" in f.locator("#grid").inner_text()))
            pg.wait_for_timeout(700); SAY[0] = "Birds are great."
            pg.evaluate("bjHost.openTab('bluejay://cloud')"); f.locator("[data-new=doc]").first.click()
            check("a new doc opens in its own tab", until(lambda: "bluejay://docs?id=" in pg.evaluate("bjHost.tab().url")), pg.evaluate("bjHost.tab().url")); pg.wait_for_timeout(1000)
            f.locator("#ed").click(); pg.keyboard.type("Blue jays hide acorns for winter."); doc = pg.evaluate("bjHost.tab().url")
            r = pg.evaluate("document.querySelector('#bj-page iframe.on').contentWindow.cipherPage.cloud.ai({kind:'improve',text:'birds good'})"); check("Jay helps with the words", r.get("text") == "Birds are great.", str(r))
            pg.evaluate("bjHost.openTab('bluejay://notes')"); pg.evaluate("u => bjHost.openTab(u)", doc); check("the doc is as it was after a look at another tab", until(lambda: "hide acorns" in f.locator("#ed").inner_text()))
            f.locator("#ed").click(); pg.keyboard.press("End"); pg.keyboard.type(" They find them again."); pg.keyboard.press("Control+w")      # closed at once
            check("closing its tab saves it first", until(lambda: "find them again" in "".join(x.read_text(errors="ignore") for x in pathlib.Path(data, "apps").glob("app-*"))))
            SAY[0] = '{"title":"Birds","cards":[{"front":"What do jays hide?","back":"Acorns"}]}'
            r = pg.evaluate("[...document.querySelectorAll('#bj-page iframe')].at(-1).contentWindow.parent && fetch('/api/file?id=apps-list').then(r=>r.json())"); check("the list knows them", {"doc", "notes"} <= {x["kind"] for x in r}, str(r))
            check("nothing went wrong", not errors, str(errors[:4])); pg.close(); app.terminate(); app.wait()
            app = subprocess.Popen([EXE, "--serve", "8441"], env=env); time.sleep(1.5); pg, errors, f = window()
            pg.evaluate("u => bjHost.openTab(u)", doc); check("after a restart the doc is there", until(lambda: "find them again" in f.locator("#ed").inner_text())); pg.screenshot(path=str(SHOTS / "app-doc.png"))
            pg.evaluate("bjHost.openTab('bluejay://notes')"); check("and the note", until(lambda: "Feed the birds" in f.locator("#grid").inner_text()))
            names = pg.evaluate("fetch('/api/file?id=..%2Fblue-jay').then(r=>r.status)"); check("only its own files can be asked for", names == 400, str(names)); b.close()
    finally: app.terminate()
    print(f"{len(failed)} failed" if failed else "all passed"); sys.exit(bool(failed))


main()
