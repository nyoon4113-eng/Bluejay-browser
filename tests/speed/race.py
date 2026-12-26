"""Blue Jay (PRISM) against Chrome on the same sites and computer. Each load is cold: a new program or a new profile."""
import json,os,statistics as S,subprocess,sys,tempfile,time
from playwright.sync_api import sync_playwright
EXE='target/release/blue-jay'
SITES="https://en.wikipedia.org/wiki/Blue_jay https://news.ycombinator.com https://lobste.rs https://www.python.org https://blog.rust-lang.org https://www.nps.gov https://www.nasa.gov https://developer.mozilla.org/en-US/ https://www.bbc.com/news https://www.npr.org https://www.gutenberg.org https://www.w3.org".split()
N=5
HOOK="""(()=>{const o=CanvasRenderingContext2D.prototype.putImageData;window.R={};CanvasRenderingContext2D.prototype.putImageData=function(...a){o.apply(this,a);const t=window.bjHost&&bjHost.tab();if(R.t0&&!R.first&&t&&t.page>=1)R.first=performance.now()-R.t0}})()"""
def jay(p,u):
    app=subprocess.Popen([EXE,'--serve','8450'],env={**os.environ,'BLUE_JAY_DATA':tempfile.mkdtemp()},stdout=subprocess.DEVNULL)
    try:
        time.sleep(.6);b=p.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1400,'height':900});pg.add_init_script(HOOK);pg.goto('http://127.0.0.1:8450/')
        while not pg.evaluate("!!(window.__bj&&window.bjHost&&bjHost.tab())"):pg.wait_for_timeout(50)
        pg.wait_for_timeout(900)
        r=pg.evaluate("""u=>new Promise(d=>{R.t0=performance.now();bjHost.load(bjHost.tab(),u);const e=()=>{const t=bjHost.tab(),n=performance.now()-R.t0;if((R.first&&!t.loading)||t.error||n>30000)d({first:R.first,done:n,err:t.error});else setTimeout(e,4)};setTimeout(e,20)})""",u);
        pg.wait_for_timeout(600);r2=pg.evaluate("""u=>new Promise(d=>{bjHost.newTab();setTimeout(()=>{R.first=0;R.t0=performance.now();bjHost.load(bjHost.tab(),u);const e=()=>{const t=bjHost.tab(),n=performance.now()-R.t0;if((R.first&&!t.loading)||t.error||n>30000)d({first:R.first,done:n});else setTimeout(e,4)};setTimeout(e,20)},500)})""",u);r['again']=r2;b.close();return r
    finally: app.terminate();app.wait()
def chrome(p,u,js):
    b=p.chromium.launch(channel='chrome');c=b.new_context(viewport={'width':1134,'height':840},java_script_enabled=js);pg=c.new_page()
    try:
        pg.goto(u,wait_until='load',timeout=30000);pg.wait_for_timeout(300)
        r=pg.evaluate("()=>({first:(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime,done:performance.getEntriesByType('navigation')[0].loadEventEnd})")
        q=c.new_page();q.goto(u,wait_until='load',timeout=30000);q.wait_for_timeout(300)
        r['again']=q.evaluate("()=>({first:(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime,done:performance.getEntriesByType('navigation')[0].loadEventEnd})");return r
    except Exception as e:return {'err':str(e)[:80]}
    finally:b.close()
out={}
with sync_playwright() as p:
    for i in range(N):
        for u in SITES:
            for k,f in (('jay',lambda:jay(p,u)),('chrome',lambda:chrome(p,u,True))):
                out.setdefault(u,{}).setdefault(k,[]).append(f())
        json.dump(out,open('race.json','w'));print('round',i+1,flush=True)
