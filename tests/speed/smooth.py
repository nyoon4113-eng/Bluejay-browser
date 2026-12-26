"""How smooth the window is: frames, work per frame and time to settle, for the things people do most.
Run: python3 tests/speed/smooth.py [blue-jay built with `serve`]"""
import http.server,os,statistics as S,subprocess,sys,tempfile,threading,time,json
from playwright.sync_api import sync_playwright
EXE=sys.argv[1] if len(sys.argv)>1 else 'target/release/blue-jay'
class Site(http.server.BaseHTTPRequestHandler):
    def do_GET(s):
        s.send_response(200);s.send_header('content-type','text/html');s.end_headers();c=['#fde','#dfe','#def','#fed','#eef'][len(s.path)%5]
        s.wfile.write((f"<title>Page {s.path}</title><body style='background:{c};font:16px sans-serif'>"+''.join(f"<h2>Part {i}</h2><p>{'Some words to read here. '*40}" for i in range(60))).encode())
    def log_message(*a):pass
site=http.server.ThreadingHTTPServer(('127.0.0.1',0),Site);threading.Thread(target=site.serve_forever,daemon=True).start();home=f'http://127.0.0.1:{site.server_port}/'
app=subprocess.Popen([EXE,'--serve','8452'],env={**os.environ,'BLUE_JAY_DATA':tempfile.mkdtemp()},stdout=subprocess.DEVNULL);time.sleep(1.5)
REC="""ms=>new Promise(d=>{const f=[];let p=performance.now(),e=p+ms;const s=n=>{f.push(n-p);p=n;n<e?requestAnimationFrame(s):d(f)};requestAnimationFrame(s)})"""
try:
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1400,'height':900});pg.goto(f'http://127.0.0.1:8452/')
        while not pg.evaluate("!!(window.__bj&&window.bjHost&&bjHost.tab())"):pg.wait_for_timeout(50)
        for i in range(8):
            pg.evaluate("([u,i])=>i?bjHost.newTab(u):bjHost.load(bjHost.tab(),u)",[home+'x'*i,i]);pg.wait_for_timeout(900)
        pg.wait_for_timeout(2500);c=pg.context.new_cdp_session(pg);c.send('Performance.enable')
        M=lambda:{m['name']:m['value'] for m in c.send('Performance.getMetrics')['metrics']}
        def run(name,do,ms):
            a=M();do();f=pg.evaluate(REC,ms);z=M();w=lambda k:(z[k]-a[k])*1000
            print(f"{name:22}{1000*len(f)/sum(f):5.0f} fps  worst frame {max(f):4.0f} ms  late frames {100*sum(x>25 for x in f)/len(f):3.0f}%  script {w('ScriptDuration'):4.0f}  style {w('RecalcStyleDuration'):4.0f}  layout {w('LayoutDuration'):4.0f} ms",flush=True);pg.wait_for_timeout(2500)
        run('nothing',lambda:None,1500)
        run('switch tab',lambda:pg.evaluate("bjHost.pick?bjHost.pick(0):__bj.go('tab',__bj.tabs()[0])"),1600)
        run('switch tab back',lambda:pg.evaluate("__bj.go('tab',__bj.tabs()[5])"),1600)
        run('zoom out',lambda:pg.click('#bj-tools .c'),1600)
        run('zoom in',lambda:pg.evaluate("__bj.go('tab',__bj.tabs()[2])"),1600)
        pg.mouse.move(800,500)
        def wheel():
            pg.evaluate("()=>{const c=document.querySelector('#bj-page');let n=0;const t=setInterval(()=>{c.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:90,bubbles:true,cancelable:true}));if(++n>24)clearInterval(t)},50)}")
        run('scroll a page',wheel,1500)
        t=pg.evaluate("""()=>new Promise(d=>{const t0=performance.now(),g=CanvasRenderingContext2D.prototype,o=g.putImageData;__bj.go('tab',__bj.tabs()[6]);const s=()=>{const v=getComputedStyle(document.querySelector('#bj-page')).visibility=='visible'&&!document.documentElement.classList.contains('cv')&&bjHost.tab().title.endsWith('xxxxxx');v?d(performance.now()-t0):requestAnimationFrame(s)};setTimeout(s,30)})""");print(f'the other page is on screen after {t:.0f} ms')
        b.close()
finally:app.terminate()
