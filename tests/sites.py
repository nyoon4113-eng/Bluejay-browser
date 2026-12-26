#!/usr/bin/env python3
"""Opens real websites in Blue Jay and reports the ones that crash, do not open, or come out blank.

Run: python3 tests/sites.py <blue-jay built with `serve`> <report.md> <folder for pictures>
"""
import os, pathlib, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright

SITES = """https://en.wikipedia.org/wiki/Blue_jay https://news.ycombinator.com https://lobste.rs https://www.python.org
https://blog.rust-lang.org https://github.com/nyoon4113-eng/PRISM-Browser-Engine https://www.nps.gov https://www.nasa.gov
https://developer.mozilla.org/en-US/ https://www.bbc.com/news https://www.npr.org https://text.npr.org https://apnews.com
https://www.gutenberg.org https://archive.org https://stackoverflow.com https://www.allrecipes.com https://www.weather.gov
https://books.toscrape.com https://www.w3.org https://www.britannica.com https://www.khanacademy.org
https://www.gutenberg.org""".split()
# One look at the picture: how much of it is not the most common color.
INK = """() => { const n = {}; let all = 0;
  for (const c of document.querySelectorAll('.sheet.on canvas')) { if (!c.width) continue; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4 * 37) if (d[i + 3]) { const k = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4); n[k] = (n[k] || 0) + 1; all++; } }
  return all ? 1 - Math.max(...Object.values(n)) / all : 0; }"""


def main():
    exe, report, shots = sys.argv[1], pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3]); shots.mkdir(parents=True, exist_ok=True)
    app = subprocess.Popen([exe, "--serve", "8432"], env={**os.environ, "BLUE_JAY_DATA": tempfile.mkdtemp()}); time.sleep(2); rows, bad = [], 0
    try:
        with sync_playwright() as p:
            pg = p.chromium.launch(channel="chrome").new_page(viewport={"width": 1400, "height": 900}); pg.goto("http://127.0.0.1:8432/")
            while not pg.evaluate("!!(window.__bj && window.bjHost && bjHost.tab())"): pg.wait_for_timeout(100)
            for i, url in enumerate(SITES):
                pg.evaluate("u => { const t = bjHost.tab(); if (t.url) bjHost.newTab(u); else bjHost.load(t, u); }", url); start = time.time()
                while time.time() - start < 45 and (pg.evaluate("bjHost.tab().loading") or pg.evaluate("bjHost.tab().page < 1 && !bjHost.tab().error")): pg.wait_for_timeout(200)
                took = time.time() - start; pg.wait_for_timeout(1200); error = pg.evaluate("bjHost.tab().error"); ink = 0 if error else pg.evaluate(INK)
                name = f"{i:02}-{url.split('/')[2]}.png"; pg.screenshot(path=str(shots / name))
                what = f"does not open: {error}" if error else "never finishes loading" if took >= 45 else "comes out blank" if ink < 0.004 else ""
                bad += bool(what); rows.append(f"| {url} | {'**' + what + '**' if what else 'opens'} | {took:.1f} s | {name} |"); print(rows[-1], flush=True)
                if app.poll() is not None: raise SystemExit(f"Blue Jay itself stopped on {url}")
    finally:
        app.terminate(); report.write_text(f"## Websites: {bad} of {len(SITES)} have a problem\n\n| Website | What happens | Time | Picture |\n|---|---|--:|---|\n" + "\n".join(rows) + "\n")
    sys.exit(1 if bad else 0)


main()
