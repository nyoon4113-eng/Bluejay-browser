/* Blue Jay window (bj.js). The approved design (index.html + bj.css), driven by the engine through window.cipher
   (engine-bridge.js). It boots once the engine has sent its first settings and tab state. */
const HOST = window.cipher;           // the engine (engine-bridge.js); H is the card height below
const CX0 = 254, CY0 = 30, CR0 = 12, CB0 = 30;            // the page box: left, top, right, bottom margins
const geoW = () => Math.max(420, innerWidth - CX0 - CR0), geoH = () => Math.max(300, innerHeight - CY0 - CB0);
const GONE = (() => { const m = {}; return (id) => m[id] || (m[id] = document.createElement("div")); })(); // parts the window layer draws now
const SOON = "Coming in the next engine update";
let QUIET = false;                                          // true while the UI follows the engine (no echo back)
function hostOf(u) { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return ""; } }
const INK = ["#4a7cf0", "#d2582a", "#2fbf7a", "#d9468f", "#7b61ff", "#f2a33a", "#14bf96", "#e8453c"];
function inkOf(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return INK[Math.abs(h) % INK.length]; }
function spacesOf(set) {
  const sp = set && Array.isArray(set.spaces) && set.spaces.length ? set.spaces : [{ id: "personal", name: "Home", color: "#2F6BFF" }];
  return sp.map((s) => ({ id: s.id, name: String(s.name || "Space"), c: /^#[0-9a-f]{3,8}$/i.test(s.color || "") ? s.color : "#2f6bff" }));
}
const BOOT = { set: null, st: null, done: false };
function bootTry() {
  if (BOOT.done || !BOOT.set || !BOOT.st || !(BOOT.st.tabs || []).length) return;
  BOOT.done = true; bjBoot(BOOT.set, BOOT.st);
}
HOST.onSettings((s) => { if (!BOOT.done) { BOOT.set = s; bootTry(); } else if (window.__bjSettings) window.__bjSettings(s); });
HOST.onState((s) => { if (!BOOT.done) { BOOT.st = s; bootTry(); } else if (window.__bjState) window.__bjState(s); });
HOST.getSettings().then((s) => { if (!BOOT.set && s) { BOOT.set = s; bootTry(); } });

function bjBoot(SET0,ST0){
{
const $=id=>document.getElementById(id)||GONE(id);
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BIRDP='M116 46 C108 45 101 44 96 42 C92 30 82 17 60 5 C67 17 69 28 64 37 C52 45 42 57 36 72 C30 86 20 99 4 106 C15 107 23 105 30 101 C30 108 28 114 23 120 C34 114 41 106 45 97 C64 99 84 91 94 74 C99 66 101 59 101 54 C106 51 111 48 116 46 Z';
const WINGP='M90 62 C76 58 58 64 46 76 C42 82 39 88 37 95 C52 92 76 82 90 62 Z';
const BIRD=`<svg viewBox="0 0 124 128"><path d="${BIRDP}" fill="#f2f6ff"/><path d="${WINGP}" fill="#7ea0ff"/><circle cx="85" cy="43" r="4" fill="#0a1338"/></svg>`;
$('logo').innerHTML=`<svg viewBox="0 0 124 128"><path d="${BIRDP}" fill="#2457e6"/><path d="${WINGP}" fill="#8fb0ff"/><circle cx="85" cy="43" r="4" fill="#fff"/></svg>`;
$('borb').innerHTML=BIRD;
const PLAY='<svg width="9" viewBox="0 0 10 12"><path d="M1 1l8 5-8 5z" fill="#0b1230"/></svg>',PAUSE='<svg width="9" viewBox="0 0 10 12"><path d="M1.5 1h2.5v10H1.5zM6 1h2.5v10H6z" fill="#0b1230"/></svg>';
const PLUS='<svg width="10" viewBox="0 0 12 12"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const XS='<svg width="8" viewBox="0 0 10 10"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
$('play').innerHTML=PLAY;
const now=new Date(),DAY=now.toLocaleDateString('en-US',{weekday:'long'}),DATE=now.toLocaleDateString('en-US',{month:'long',day:'numeric'});
const T=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});

/* Spaces come from settings.spaces, tabs from the engine's state (load, further down) */
const S=spacesOf(SET0);let st=null,flight=null;

/* layout of the world */
let W=geoW(),H=geoH();const G=130,RG=300;
/* Every Space has a canvas of its own, without an end. On it are its pages and the things put there (desk.js). What was
   placed by hand stays where it is (at: in window sizes from the middle of the canvas); other pages take the free places. */
const THINGS=[],BAR=64,DOCK=50;                            // the bars lie over the top and the foot of the canvas, a view is between them
const NEED=S.map(()=>({x:0,y:0,w:1,h:1})),CAMS=[];          // what is on each canvas, and where each was looked at last
const colsOf=n=>{let best=2,top=0;for(let c=2;c<=6;c++){const q=Math.min(W/(c*(W+G)),(H-BAR-DOCK)/(Math.ceil(n/c)*(H+RG)));if(q>top*1.02){top=q;best=c}}return best};   // as many as make the pages biggest
function tidy(still){const on=!still&&document.documentElement.classList.contains('cv'),spots=new Map();
 S.forEach((_,si)=>{const own=tabs.filter(t=>t.s===si),hard=THINGS.filter(t=>t.s===si).map(t=>({x:t.at[0]*W,y:t.at[1]*H,w:t.w*W,h:t.w*W*t.r})),free=own.filter(t=>!t.at),cols=colsOf(Math.max(1,own.length));
  for(const t of own)if(t.at){const q={x:t.at[0]*W,y:t.at[1]*H,w:W,h:H};hard.push(q);spots.set(t,q)}
  let k=0;for(const t of free){let q;do{q={x:(k%cols)*(W+G),y:Math.floor(k/cols)*(H+RG),w:W,h:H};k++}while(k<400&&hard.some(o=>o.x<q.x+W+40&&o.x+o.w>q.x-40&&o.y<q.y+H+120&&o.y+o.h>q.y-40));spots.set(t,q)}
  const all=[...hard,...own.map(t=>spots.get(t))];if(!all.length)all.push({x:0,y:0,w:2*W+G,h:H});const x=Math.min(...all.map(q=>q.x)),y=Math.min(...all.map(q=>q.y));
  NEED[si]={x,y,w:Math.max(...all.map(q=>q.x+q.w))-x,h:Math.max(...all.map(q=>q.y+q.h))-y}});
 const move=(t,x,y)=>{const ox=t.x,oy=t.y;t.x=x;t.y=y;if(!t.el||ox===x&&oy===y)return;t.cap?place(t):t.place();
  if(on&&!RM&&isFinite(ox))for(const e of[t.el,t.cap])e&&e.animate([{translate:`${ox-x}px ${oy-y}px`},{translate:'0 0'}],{duration:420,easing:EASE})};
 for(const[t,q]of spots)move(t,q.x,q.y);for(const t of THINGS)move(t,t.at[0]*W,t.at[1]*H);
 if(st&&st.lv=='tab'&&!flight&&cur()){cam=backCam(st.sp);draw()}}
let tabs=[],closed=[[],[],[]];
const save=()=>posSave();
load();tidy();
const P={pc:'auto',sv:'photos',gl:'clear',tm:'list',ntv:'2',bg:'sky',tr:'zoom',ag:false,mode:'dark'};
prefsLoad(P);
const savePrefs=()=>prefsSave();
P.ag=!!SET0.agents;

/* pages */
const cnt=si=>tabs.filter(t=>t.s===si).length;
/* Blue Jay's own lists (filled from the engine) */
const APPS=[];                                 // filled from settings.pins or the top sites (appsData)
const ACAT=['All','Pinned'];
const mono=n=>n.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
const lt=(k,n,cls='')=>`<span class="lt ${cls}" style="--k:${k}">${esc(mono(n))}</span>`;
const BMF=[{n:'Bookmarks bar',ic:'★'},{n:'School',ic:'◆'},{n:'Projects',ic:'◆'},{n:'Recipes',ic:'◆'},{n:'Saved by star',ic:'☆'}];
let BMS=[];                                    // from the engine's bookmarks (libData)
const SVGS='<svg width="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
const EXI=[];                                  // installed extensions, from extList (libData)
const EXS=[];                                  // there is no extension store yet
const page=t=>realPage(t);
const fav=t=>t.fi?`<span class="fav fi"><img src="${esc(t.fi)}" alt=""></span>`:`<span class="fav" style="--fc:${t.f[0]}">${esc(t.f[1])}</span>`;

/* world */
const world=$('world'),view=$('view');
view.insertAdjacentHTML('beforeend','<div class="cvh"><b></b><span>Drop a picture, a PDF, a link or a file here, or double-click to write a note</span></div>');
function mount(t){const el=document.createElement('div');el.className='card';el.dataset.id=t.id;el.setAttribute('role','button');el.setAttribute('aria-label','Open '+t.t);
 const cap=document.createElement('div');cap.className='cap2';world.append(el,cap);t.el=el;t.cap=cap;paint(t);place(t)}
function paint(t){put(t.el,page(t));t.el.style.setProperty('--c',S[t.s].c);put(t.cap,fav(t)+`<span>${esc(t.t)}</span>`)}
function place(t){t.el.style.width=W+'px';t.el.style.height=H+'px';t.el.style.left=t.x+'px';t.el.style.top=t.y+'px';t.cap.style.left=t.x+4+'px';t.cap.style.top=t.y+H+'px';t.cap.style.setProperty('--w',W);window.bjWires&&bjWires()}
tabs.forEach(t=>mount(t));
const byId=id=>tabs.find(t=>t.id===id);
function labels(){const e=view.querySelector('.cvh'),si=st?st.sp:0;e.classList.toggle('on',!cnt(si)&&!THINGS.some(t=>t.s===si));e.firstChild.textContent=S[si].name}
labels();

/* camera */
/* The canvas lies behind the sidebar and the page at all times. An open page is its card, lifted off its place (upK: 1 is
   open, 0 is lying there): it comes off when it is opened and is put back when it is closed, while the canvas stays. */
view.insertAdjacentHTML('beforeend','<div id="veil"></div><div id="lift" class="card" aria-hidden="true"></div>');const lift=$('lift');let upK=1;
const RX=CX0,RY=CY0;let VW=W,VH=H;
const fit=(r,p)=>{const s=Math.min((VW-2*p)/r.w,(VH-2*p)/r.h);return{cx:r.x+r.w/2,cy:r.y+r.h/2,s}};
const under=(r,p)=>{const s=Math.min((VW-2*p)/r.w,(VH-BAR-DOCK-2*p)/r.h);return{cx:r.x+r.w/2,cy:r.y+r.h/2-(BAR-DOCK)/2/s,s}};
const spaceCam=si=>{const n=NEED[si],c=under({x:n.x,y:n.y,w:n.w,h:n.h+150},36);if(c.s>.5){c.cy+=(BAR-DOCK)/2*(1/c.s-1/.5);c.s=.5}return c};
/* How a canvas was left, as long as the page that lies there can be seen in it; else all of it. */
function restCam(si){const c=CAMS[si],t=st&&cur();if(!c||c.s>.6)return spaceCam(si);if(t&&t.s===si){const x=(t.x+W/2-c.cx)*c.s,y=(t.y+H/2-c.cy)*c.s;if(Math.abs(x)>VW/2||Math.abs(y)>VH/2)return spaceCam(si)}return{...c}}
/* Behind an open page it comes a little nearer, so what is on it looks out around the page. */
const backCam=si=>{const c=restCam(si);return{cx:c.cx,cy:c.cy+(BAR-DOCK)/2/c.s,s:c.s*1.2}};
const smin=()=>Math.min(.05,spaceCam(st.sp).s*.5);
const T0=tabs.find(t=>t.eid===ST0.activeId)||tabs[0];st={lv:'tab',sp:T0.s,id:T0.id};let cam={cx:0,cy:0,s:1},anim=0;
const lastOf=[];S.forEach((_,i)=>lastOf[i]=(tabs.find(t=>t.s===i)||{}).id);
const cur=()=>byId(st.id)||tabs[0];
cam=backCam(st.sp);
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
/* Moving the camera only moves layers: the sizes and colors that depend on it change in steps, so pages, labels and
   shadows are not painted again for every frame. */
const near=(k,v,by)=>{if(near[k]!==undefined&&Math.abs(near[k]-v)<by&&v!==0&&v!==1)return false;near[k]=v;return true};
const seat=c=>`translate(${RX+VW/2-c.cx*c.s}px,${RY+VH/2-c.cy*c.s}px) scale(${c.s})`;
const upSeat=(c,u)=>{const t=cur(),x=RX+VW/2+(t.x-c.cx)*c.s,y=RY+VH/2+(t.y-c.cy)*c.s;return`translate(${x+(RX-x)*u}px,${y+(RY-y)*u}px) scale(${c.s+(1-c.s)*u})`};
function liftDraw(){view.classList.toggle('up',upK>0||!!(flight&&flight.u0>0));if(upK<=0&&!flight)return;const t=cur();if(!t)return;lift.style.width=W+'px';lift.style.height=H+'px';put(lift,page(t));lift.style.transform=upSeat(cam,upK)}
function draw(){
 const tx=RX+VW/2-cam.cx*cam.s,ty=RY+VH/2-cam.cy*cam.s;world.style.transform=seat(cam);
 let a=90*cam.s;while(a<34)a*=2;const gr=$('grid');if(near('grid',a,.05))gr.style.backgroundSize=`${a}px ${a}px,${2*a}px ${2*a}px`;
 const g2=2*a;gr.style.transform=`translate(${((tx-a/2)%g2+g2)%g2-g2}px,${((ty-a/2)%g2+g2)%g2-g2}px)`;
 if(near('out',1,.04)){$('stage').style.setProperty('--out',1);view.style.setProperty('--out',1)}
 if(near('s',cam.s,cam.s*.03))view.style.setProperty('--s',cam.s);
 if(near('cap',sm(.07,.1,cam.s)*(1-sm(.85,.97,cam.s)),.05))view.style.setProperty('--cap',near.cap);
 liftDraw();}
/* A flight is worked out once and handed to the compositor, so it stays smooth whatever else is going on. */
/* Every move is a spring that comes to rest without swinging. Taking over while one is on its way keeps its speed. */
const spring=(w,v0,T)=>{const x=t=>1-(1+(w-v0)*t)*Math.exp(-w*t),end=x(T);return r=>x(r*T)/end};
const speed=()=>{if(!flight)return null;const f=flight,r=Math.min(1,(performance.now()-f.t0)/f.dur),d=.02,q=Math.max(0,r-d),a=f.at(q),b=f.at(q+d),t=d*f.dur/1000;
 return{cx:(b.cx-a.cx)/t,cy:(b.cy-a.cy)/t,l:Math.log(b.s/a.s)/t,s:b.s}};
function halt(){if(!flight)return;const f=flight;flight=null;anim=0;const q=Math.min(1,(performance.now()-f.t0)/f.dur);cam=f.at(q);upK=f.u(q);f.a.onfinish=null;f.a.cancel();f.b&&f.b.cancel();view.classList.remove('flying');draw()}
const lifting=()=>!!(flight&&flight.b);                     // a page is on its way; the canvas waits for it
function fly(to,done,dur0,upTo=upK){
 const v=speed();halt();const u0=upK;const a={...cam},la=Math.log(a.s),lb=Math.log(to.s);
 const u={x:Math.min(a.cx-VW/2/a.s,to.cx-VW/2/to.s),y:Math.min(a.cy-VH/2/a.s,to.cy-VH/2/to.s)};
 u.w=Math.max(a.cx+VW/2/a.s,to.cx+VW/2/to.s)-u.x;u.h=Math.max(a.cy+VH/2/a.s,to.cy+VH/2/to.s)-u.y;
 const lm=Math.log(fit(u,30).s),mid=(la+lb)/2,dip=dur0&&lm<Math.min(la,lb)-.05,p1=dip?2*lm-mid:mid;
 if(RM||u0===upTo&&Math.abs(la-lb)<1e-4&&Math.hypot(a.cx-to.cx,a.cy-to.cy)<.5){cam={...to};upK=upTo;draw();done&&Promise.resolve().then(done);return}
 // The point that stays still while zooming is found from both ends, so it goes there in a straight line.
 const w0=dur0?12.5:19,T=9/w0,dur=T*1000,k=to.s/a.s;let v0=0;
 if(v&&!dur0){const px=a.s/VW,D=[(to.cx-a.cx)*px,(to.cy-a.cy)*px,(lb-la)],V=[v.cx*px,v.cy*px,v.l],dd=D[0]*D[0]+D[1]*D[1]+D[2]*D[2];v0=Math.max(0,Math.min(w0,(D[0]*V[0]+D[1]*V[1]+D[2]*V[2])/dd))}
 const e0=spring(w0,v0,T),at=r=>{const e=e0(r),q=1-e,s=Math.exp(q*q*la+2*e*q*p1+e*e*lb);
  const w=dip||Math.abs(k-1)<.01?e:(1/s-1/a.s)/(1/to.s-1/a.s);return{cx:a.cx+(to.cx-a.cx)*w,cy:a.cy+(to.cy-a.cy)*w,s}};
 const N=40,frames=Array.from({length:N+1},(_,i)=>({transform:seat(i==N?to:at(i/N))}));
 const uAt=r=>u0+(upTo-u0)*e0(r),moves=u0!==upTo;
 cam={...to};upK=upTo;view.classList.add('flying');
 const f=flight={at,u:uAt,u0,dur,t0:performance.now()};draw();f.a=world.animate(frames,{duration:dur});
 if(moves)f.b=lift.animate(Array.from({length:N+1},(_,i)=>({transform:upSeat(i==N?to:at(i/N),i==N?upTo:uAt(i/N))})),{duration:dur});anim=1;
 f.a.onfinish=()=>{if(flight!==f)return;flight=null;anim=0;view.classList.remove('flying');liftDraw();done&&done()}}

/* states: tab (a page fills the window), space, all, free */
function mistTo(t){halt();view.querySelectorAll('.slideold,.mist').forEach(o=>o.remove());
 const old=document.createElement('div');old.className='slideold';old.innerHTML=cur().el.innerHTML;view.append(old);
 st={lv:'tab',sp:t.s,id:t.id};upK=1;cam=backCam(t.s);draw();

 old.animate([{opacity:1},{opacity:0}],{duration:RM?1:240,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}).onfinish=()=>{old.remove();ovSoon()};
 lift.animate([{opacity:0,scale:1.012},{opacity:1,scale:1}],{duration:RM?1:320,delay:0,easing:'cubic-bezier(.16,.84,.24,1)',fill:'backwards'}).onfinish=()=>ui()}
function sweep(){const s=$('stage');if(!s)return;s.classList.remove('sweep');void s.offsetWidth;s.classList.add('sweep');clearTimeout(sweep.t);sweep.t=setTimeout(()=>s.classList.remove('sweep'),900)}
/* Another Space: its canvas comes in where it was left. */
function canvasOf(si){halt();upK=0;CAMS[st.sp]={...cam};const way=si>st.sp?1:-1;st={lv:CAMS[si]?'free':'space',sp:si,id:st.id};cam=CAMS[si]?{...CAMS[si]}:spaceCam(si);draw();
 if(!RM)world.animate([{opacity:0,translate:`${way*70}px 0`},{opacity:1,translate:'0 0'}],{duration:360,easing:EASE})}
function go(lv,arg,quick){if(lv=='tab'&&!QUIET){const t0=typeof arg=='string'?byId(arg):arg;if(t0)hostGo(t0)}
 if(lv=='tab'){const t=typeof arg=='string'?byId(arg):arg;if(!t)return;const wasTab=st.lv=='tab',ps=st.sp;lastOf[t.s]=t.id;
  if(wasTab&&t.s!==ps)sweep();
  if(wasTab&&t.s!==ps){mistTo(t);ui(true);return}
  if(!wasTab){if(!flight)CAMS[ps]=st.lv=='free'?{...cam}:null;if(t.s!==ps){halt();upK=0;cam=CAMS[t.s]||spaceCam(t.s)}}
  st={lv:'tab',sp:t.s,id:t.id};
  if(wasTab){halt();upK=1;cam=backCam(t.s);draw();ui();return}                         // another tab: its page is ready, so it just comes to the front
  fly(backCam(t.s),()=>{cam=backCam(t.s);draw();ui()},0,1)}
 else{const si=lv=='space'?arg:st.sp;if(st.lv=='tab'&&st.sp===si){const c=restCam(si);st={lv:CAMS[si]&&c.s===CAMS[si].s?'free':'space',sp:si,id:st.id};fly(c,ui,0,0)}else if(st.sp===si){CAMS[si]=null;st={lv:'space',sp:si,id:st.id};fly(spaceCam(si),ui,0,0)}else canvasOf(si)}
 ui(true)}
function firstOf(si){return byId(lastOf[si])&&byId(lastOf[si]).s===si?byId(lastOf[si]):tabs.find(t=>t.s===si)}
function goSpace(si){if(st.lv=='tab'){const t=firstOf(si);t?go('tab',t):newTab(si)}else go('space',si)}
function ui(early){Promise.resolve().then(ovSync);
 const tab=st.lv=='tab',t=cur(),s=S[st.sp];
 tabs.forEach(c=>{c.el.classList.toggle('on',c===t&&!tab);c.el.classList.toggle('cur',c===t)});
 view.classList.toggle('free',!tab);for(const c of[...tabs,...THINGS]){const o=c.s!==st.sp;c.el.classList.toggle('off',o);c.cap&&c.cap.classList.toggle('off',o)}labels();window.bjWires&&bjWires();$('zbtn').classList.toggle('hide',!tab);$('crumbs').classList.toggle('hide',tab);
 $('oval').classList.toggle('hide',!(tab&&early!==true&&t.u));$('ourl').textContent=t.u;starDraw();if(!tab){$('si2').classList.add('hide');if(!$('find').classList.contains('hide'))closeFind()}if(!tab)$('menu').classList.add('hide');
 put($('crumbs'),`<button class="z" data-z="out" aria-label="Zoom out">−</button><span class="sep"></span>${S.map((x,i)=>`<button data-goto="${i}" aria-current="${i===st.sp}"><img src="${esc(picSrc(i))}" alt="">${esc(x.name)}</button>`).join('')}<span class="sep"></span><button class="z" data-z="in" aria-label="Zoom in">+</button><button data-go="fit">Overview</button>`);
 side()}

/* sidebar */
const tile=(x,j,more)=>`<div class="tp${more?' more':''}" role="button" tabindex="0" data-more="+${more}" data-tab="${x.id}" aria-label="${esc(x.t)}"><span class="pic"><div>${page(x)}</div></span>${x.fi?`<span class="fav chip fi"><img src="${esc(x.fi)}" alt=""></span>`:`<span class="fav chip" style="--fc:${x.f[0]}">${esc(x.f[1])}</span>`}<em>${esc(x.t)}</em><span class="x" role="button" aria-label="Close ${esc(x.t)}" data-close="${x.id}">${XS}</span></div>`;
/* A tab as a row: its picture, its name and its site. */
const siteOf=t=>{const u=t.url||'';return/^https?:/.test(u)?new URL(u).hostname.replace(/^www\./,''):/^bluejay:\/\/search/.test(u)?'Search':'Blue Jay'};
const line=x=>`<div class="tl" role="button" tabindex="0" data-tab="${x.id}" aria-label="${esc(x.t)}"><span class="pic"><div>${page(x)}</div></span><span class="tn"><b>${esc(x.t)}</b><small>${esc(siteOf(x))}</small></span><span class="x" role="button" aria-label="Close ${esc(x.t)}" data-close="${x.id}">${XS}</span></div>`;
/* Writes a part of the window only when it is different, so pictures are not loaded and laid out again. */
function put(e,h){if(e._h===h)return false;e._h=h;e.innerHTML=h;return true}
/* Where the tabs of a Space are, and how they get from there to where they belong now: the one that was picked grows into
   the big place, the one that was there shrinks into the row, and the rest close up. */
let seated=-1;
const seatEls=()=>[$('prev'),...$('tabs').querySelectorAll('[data-tab]')].filter(e=>e.dataset.tab&&e.offsetWidth);
function seats(si){const same=seated===si;seated=si;if(!same||RM||document.hidden)return null;const m=new Map();prevWas&&m.set(prevWas.id,prevWas.r);
 for(const e of seatEls())if(e!==$('prev'))m.set(e.dataset.tab,e.getBoundingClientRect());return m}
let prevWas=null;
const EASE=CSS.supports('transition-timing-function','linear(0,1)')?'linear('+Array.from({length:25},(_,i)=>+(1-(1+9*i/24)*Math.exp(-9*i/24)).toFixed(4)).join()+',1)':'cubic-bezier(.2,.9,.25,1)';
function glideTabs(was){const box=$('tabs');if(box.scrollHeight<=box.clientHeight+1){box.classList.add('glide');clearTimeout(glideTabs.t);glideTabs.t=setTimeout(()=>box.classList.remove('glide'),430)}
 for(const e of seatEls()){const o=was.get(e.dataset.tab);for(const a of e.getAnimations())if(a.id=='seat')a.cancel();const r=e.getBoundingClientRect();let from;
  if(!o)from=e===$('prev')?null:{transform:'scale(.9)',opacity:0};
  else{const x=o.left-r.left,y=o.top-r.top,k=o.width/r.width;if(Math.abs(x)+Math.abs(y)<1&&Math.abs(k-1)<.01)continue;from={transform:`translate(${x}px,${y}px) scale(${k})`,transformOrigin:'0 0',zIndex:e===$('prev')?2:1}}
  if(!from)continue;const a=e.animate([from,{transform:'none',transformOrigin:from.transformOrigin||'50% 50%',opacity:1,zIndex:from.zIndex||0}],{duration:420,easing:EASE});a.id='seat'}}
let jLast=-1,sideOf=-1;
function side(){prevWas=$('prev').dataset.tab&&$('prev').offsetWidth?{id:$('prev').dataset.tab,r:$('prev').getBoundingClientRect()}:null;
 const si=st.sp,s=S[si],t=cur().s===si?cur():firstOf(si);
 $('stage').style.setProperty('--sp',s.c);
 if(jLast!==si){const ps=jLast;jLast=si;if(ps>=0&&!AG.on&&si!==2&&!jSeen.has(si)){if(jt.classList.contains('open'))jClose();jT(()=>jayText(si),1300)}}
 if(st.lv=='tab'&&cur().pg=='servo'&&!jSeen.has(2)){const id=st.id;setTimeout(()=>{if(st.id===id&&st.lv=='tab'&&!AG.on)jayText(2)},2600)}
 carSync();
 put($('stitle'),`<span><b>${esc(s.name)}</b><small><u>&nbsp;· </u>${cnt(si)} ${cnt(si)==1?'tab':'tabs'}</small></span><button class="ntb nt-title" aria-label="New tab">${PLUS}New</button>`);
 const tm=P.tm=='title',ln=P.tm=='list';
 if(t){$('prev').style.display='';put($('ppic'),`<div>${page(t)}</div>`);$('prev').dataset.tab=t.id;$('prev').setAttribute('aria-label',t.t);
  ['pfav','pfav2'].forEach(k=>{const e=$(k);if(!e)return;e.style.setProperty('--fc',t.f[0]);e.classList.toggle('fi',!!t.fi);put(e,t.fi?`<img src="${esc(t.fi)}" alt="">`:esc(t.f[1]))});$('ptitle').textContent=t.t;const x=$('pclose');x.dataset.close=t.id;x.setAttribute('aria-label','Close '+t.t)}
 else $('prev').style.display='none';
 const oth=tabs.filter(x=>x.s===si&&x!==t),more=Math.max(0,oth.length-4);
 {const l=$('tabs').classList;l.toggle('tabs',!!tm);l.toggle('tgrid',!tm&&!ln);l.toggle('tlist',ln)}
 const html=(tm?oth.map(x=>`<button class="trow" data-tab="${x.id}">${fav(x)}${esc(x.t)}<span class="x" role="button" aria-label="Close ${esc(x.t)}" data-close="${x.id}">${XS}</span></button>`).join('')
  :oth.map((x,j)=>ln?line(x):tile(x,j,0)).join(''))
  +(ln?`<button class="ntb nt-ghost tl"><span class="pl">${PLUS}</span>New tab</button>`:tm?`<button class="ntb nt-ghost trow"><span class="pl">${PLUS}</span>New tab</button>`:`<button class="ntb nt-ghost tp"><span class="pl">${PLUS}</span><i>New tab</i></button>`);
 const was=$('tabs')._h!==html&&seats(si);if(put($('tabs'),html)&&was)glideTabs(was);
 const cl=closed[si]||[];
 $('closed').innerHTML=cl.length?`<div class="clh">Recently closed</div>`+cl.slice(0,3).map((c,i)=>`<button class="trow gone" data-restore="${i}">${fav(c)}${esc(c.t)}</button>`).join(''):'';
 if(sideOf!==si){tone();const first=sideOf<0;sideOf=si;if(!first&&!RM)[$('prev'),$('tabs')].forEach((e,i)=>e.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:340,delay:i*50,easing:EASE,fill:'backwards'}))}
 requestAnimationFrame(sideFit)}
function sideFit(){const sd=$('side'),cl=$('closed'),me=sd.querySelector('.me'),over=()=>{const r=sd.getBoundingClientRect(),k=r.height/sd.offsetHeight;return me.getBoundingClientRect().bottom>r.bottom-12*k};
 let rows=[...cl.querySelectorAll('.trow')];while(over()&&rows.length){rows.pop().remove();if(!cl.querySelector('.trow'))cl.innerHTML=''}
}

/* tabs: new, close, restore, live page */
/* Library panel: Apps and Bookmarks, never a page of their own */
const L={v:'apps',cat:'All',fold:0,ang:0,hov:-1,newU:''};
const ao=(k,n,cls='')=>`<span class="orb ao ${cls}" style="--c:${k}"><b>${esc(mono(n))}</b></span>`;
/* An app's own mark, or a site's own icon with its letter behind it */
const APM={docs:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',slides:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M12 17v3M8 21h8"/>',cloud:'<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',notes:'<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M8 9h8M8 12h5"/>',calendar:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',study:'<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>',watch:'<rect x="3" y="6" width="18" height="12" rx="3.5"/><path d="M10.5 9.5l4 2.5-4 2.5z"/>',forms:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M8.5 10l1.5 1.5 3-3M8.5 16l1.5 1.5 3-3"/>'};
const appIcon=a=>{const m=APM[(/^bluejay:\/\/(\w+)/.exec(a.d)||[])[1]];return m?`<span class="api" style="--k:${a.k}"><svg viewBox="0 0 24 24">${m}</svg></span>`:`<span class="api site">${esc(mono(a.n))}<img src="/api/icon?of=${encodeURIComponent(a.d)}" alt="" onerror="this.remove()"></span>`};
const BMK=['#8fb0ff','#d9468f','#2fbf7a','#d2582a','#ffcf4a'];
function libDraw(){const lib=$('lib'),v=L.v;
 const head=`<div class="lh"><div class="seg s4" data-lib>${[['apps','Apps'],['bm','Bookmarks'],['hist','History']].map(x=>`<button data-lv="${x[0]}" aria-pressed="${v==x[0]}">${x[1]}</button>`).join('')}</div><button class="lx" data-lx aria-label="Close">${XS}</button></div>`;
 if(v=='apps'){const show=a=>L.cat=='All'?!a.pin:a.c==L.cat;
  lib.innerHTML=head+`<h3>Apps</h3><div class="sub">${APPS.length} apps · each opens as a tab in this Space</div><label class="fld">${SVGS}<input data-lq placeholder="Find an app" aria-label="Find an app" autocomplete="off"></label>
  <div class="body">${["Jay's apps","Sites"].map(c=>`<div class="lbl2">${c=='Sites'?'YOUR SITES':'JAY’S APPS'}</div><div class="ags">${APPS.filter(x=>x.c==c).map(a=>`<button data-app="${esc(a.n)}" data-s="${esc((a.n+' '+a.d).toLowerCase())}" title="${esc(a.d.replace(/^bluejay:.*/,'Made by Blue Jay'))}">${appIcon(a)}<span class="n">${esc(a.n)}</span></button>`).join('')}</div>`).join('')}
  </div>`}
 else if(v=='hist'){lib.innerHTML=head+histHTML();TL=null;const b=lib.querySelector('#tline'),H=window.bjHost;if(b)TL=bjTime(b,{visits:H.visits(),spaces:S.map(x=>({id:x.id,name:x.name,color:x.c})),pic:H.shotOf,open:v=>{closeLib();openSite(v.u,v.t)},again:(l,on)=>{closeLib();H.reopen(l.map(x=>x.u),on.u,on.s);toast(l.length+' pages are open again')}})}
 else if(v=='dl')lib.innerHTML=head+dlHTML();
 else if(v=='ext')lib.innerHTML=head+`<h3>Extensions</h3><div class="sub">Extensions installed in Blue Jay</div><label class="fld">${SVGS}<input data-lq placeholder="Find an extension" aria-label="Find an extension" autocomplete="off"></label><div class="body">
  <div class="lbl2">INSTALLED</div>${EXI.length?'':'<div class="none">No extensions installed.</div>'}${EXI.map((x,i)=>`<div class="exi" data-s="${esc((x.n+' '+x.d).toLowerCase())}">${lt(x.k,x.n)}<div><b>${esc(x.n)}${x.b?'<em>Built in</em>':''}</b><span>${esc(x.d)}</span></div><button class="sw" role="switch" data-exs="${i}" aria-checked="${!!x.on}" aria-label="${esc(x.n)}"></button></div>`).join('')}
  ${EXS.length?'<div class="lbl2">FROM THE STORE</div>':''}<div class="exs">${EXS.map((x,i)=>`<div class="exc" data-s="${esc((x.n+' '+x.d).toLowerCase())}"><div class="t">${lt(x.k,x.n)}<b>${esc(x.n)}</b></div><p>${esc(x.d)}</p><div class="f"><span>${esc(x.u)} users · ✓ Shield checked</span><button data-exa="${i}" class="${x.added?'on':''}">${x.added?'Added':'Add'}</button></div></div>`).join('')}</div></div>`;
 else{const items=BMS.filter(b=>b.f===L.fold),n=items.length,R0=150,rec=BMS.slice(-3).reverse();
  const hv=items[L.hov];
  if(!BMS.length){lib.innerHTML=head+`<h3>Bookmarks</h3><div class="sub">0 saved</div><div class="body"><div class="none">No bookmarks yet. Press the star beside the address, or Ctrl D, to save a page.</div></div>`;L.newU='';return}
  lib.innerHTML=head+`<h3>Bookmarks</h3><div class="sub">${BMS.length} saved · drag the ring to browse, click a site to open it</div>
  <div class="fch">${BMF.map((f,i)=>`<button data-fold="${i}" class="${i==L.fold?'on':''}" style="--k:${BMK[i]}"><i></i>${f.n}</button>`).join('')}</div>
  <div class="body"><div class="dwrap" id="dwrap" style="--fc:${BMK[L.fold]}"><div class="dk2"></div>
  <div class="ring" id="ring" style="transform:rotate(${L.ang}deg)">${items.map((b,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(n,1);return`<button class="bo${b.u===L.newU?' new':''}" data-bk="${esc(b.u)}" data-i="${i}" aria-label="${esc(b.t)}" style="--c:${b.k};--cr:${-L.ang}deg;left:${190+R0*Math.cos(a)}px;top:${190+R0*Math.sin(a)}px">${ao(b.k,b.t)}</button>`}).join('')}</div>
  <div class="hub" id="hub">${hv?`<b>${esc(hv.t)}</b><span>${esc(hv.u)}</span>`:`<b>${esc(BMF[L.fold].n)}</b><span>${n} site${n==1?'':'s'}</span>`}</div></div>
  ${n?'':''}
  <div class="lbl2">RECENTLY SAVED</div><div class="rs">${rec.map(b=>`<button data-bk="${esc(b.u)}">${ao(b.k,b.t)}${esc(b.t)}<span class="u">${esc(BMF[b.f].n)}</span></button>`).join('')}</div></div>`;L.newU=''}}
/* History (sample) */
const HX=[],JRN=[];                            // recent and top pages, from barData (libData)
const DAYS=['Recent'];
let histCleared=false,clrAsk=false;
let TL=null;                                   // the timeline (time.js)
function histHTML(){const n=histCleared?0:window.bjHost.visits().length;
 return`<div class="thh"><h3>History</h3>${n?`<label class="fld">${SVGS}<input data-hq placeholder="Find a page" aria-label="Search history" autocomplete="off"></label>`:''}</div>
 <div class="body${n?' tbody':''}">${n?'<div id="tline"></div>':'<div class="none">No pages yet. Pages you visit show up here as pictures, on a line of time.</div>'}
 <div class="clr"><span>${clrAsk?'Clear every page and its picture? This cannot be undone.':'Kept on this computer only. Mask, in Settings, keeps new pages out of it.'}</span><button data-hclr class="${clrAsk?'ok':''}">${clrAsk?'Yes, clear it':'Clear history'}</button></div>
 </div>`}
/* Downloads: files websites gave, newest first. They are in the Downloads folder. */
const big=n=>n<1024?n+' bytes':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
let DLS=[];
function dlHTML(){const l=DLS;return`<h3>Downloads</h3><div class="sub">${l.length?'Saved to your Downloads folder':'Files you download show up here.'}</div><div class="body">${l.map(d=>`<div class="dlrow" title="${esc(d.path)}"><b>${esc(d.name)}</b><span>${big(d.size)} · ${esc(d.host)}</span></div>`).join('')}</div>`}
function openLib(v){libData();if(v)L.v=v;L.hov=-1;libDraw();$('lib').classList.remove('hide');$('hbApps').setAttribute('aria-expanded',L.v=='apps');$('hbBm').setAttribute('aria-expanded',L.v=='bm');$('menu').classList.add('hide')}
function closeLib(){$('lib').classList.add('hide');$('hbApps').setAttribute('aria-expanded',false);$('hbBm').setAttribute('aria-expanded',false)}
const libOpen=()=>!$('lib').classList.contains('hide');
const openInt=v=>libOpen()&&L.v==v?closeLib():openLib(v);
$('hbApps').onclick=e=>{e.stopPropagation();openInt('apps')};$('hbBm').onclick=e=>{e.stopPropagation();openInt('bm')};
$('lib').addEventListener('click',e=>{const g=e.target;
 if(g.closest('[data-lx]'))return closeLib();
 const lv=g.closest('[data-lv]');if(lv){L.v=lv.dataset.lv;openLib();return}
 const c=g.closest('[data-cat]');if(c){L.cat=c.dataset.cat;libDraw();return}
 const f=g.closest('[data-fold]');if(f){L.fold=+f.dataset.fold;L.ang=0;L.hov=-1;libDraw();return}
 if(g.closest('[data-addapp]')){toast(SOON);return}
 const xs=g.closest('[data-exs]');if(xs){const x=EXI[+xs.dataset.exs];x.on=!x.on;xs.setAttribute('aria-checked',!!x.on);return}
 const xa=g.closest('[data-exa]');if(xa){const x=EXS[+xa.dataset.exa];if(!x.added){x.added=1;EXI.push({n:x.n,d:x.d,k:x.k,on:1})}libDraw();return}
 const hi=g.closest('[data-hi],[data-hj]');if(hi){return}
 if(g.closest('[data-hclr]')){if(clrAsk){clrAsk=false;HX.splice(0);HOST.clearHistory().then(libDraw)}else{clrAsk=true;libDraw()}return}
 const a=g.closest('[data-app]');if(a){const ap=APPS.find(x=>x.n===a.dataset.app);closeLib();openSite(ap.d,ap.n,ap.k);return}
 const b=g.closest('[data-bk]');if(b&&!L.spun){const x=BMS.find(y=>y.u===b.dataset.bk);closeLib();if(x)openSite(x.u,x.t,x.k)}});
$('lib').addEventListener('input',e=>{if(!e.target.hasAttribute('data-lq')&&!e.target.hasAttribute('data-hq'))return;const q=e.target.value.trim().toLowerCase();if(TL&&e.target.hasAttribute('data-hq'))return TL.search(q);$('lib').querySelectorAll('[data-s]').forEach(b=>{b.hidden=q&&!b.dataset.s.includes(q);b.style.display=b.hidden?'none':''})});
$('lib').addEventListener('pointerover',e=>{const b=e.target.closest('.bo');if(!b||L.v!='bm')return;const x=BMS.filter(y=>y.f===L.fold)[+b.dataset.i];$('hub').innerHTML=`<b>${esc(x.t)}</b><span>${esc(x.u)}</span>`});
$('lib').addEventListener('pointerout',e=>{const b=e.target.closest('.bo');if(!b||b.contains(e.relatedTarget))return;const n=BMS.filter(y=>y.f===L.fold).length;$('hub').innerHTML=`<b>${esc(BMF[L.fold].n)}</b><span>${n} site${n==1?'':'s'}</span>`});
/* spin the disk with a drag or the wheel */
let dsp=null;
const setAng=a=>{L.ang=a;const r=$('ring');if(!r)return;r.style.transform=`rotate(${a}deg)`;r.querySelectorAll('.bo').forEach(o=>o.style.setProperty('--cr',-a+'deg'))};
const angOf=(e,w)=>{const r=w.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI};
$('lib').addEventListener('pointerdown',e=>{const w=e.target.closest('#dwrap');if(!w)return;dsp={a0:angOf(e,w),g0:L.ang,w,m:0};L.spun=false});
addEventListener('pointermove',e=>{if(!dsp)return;let d=angOf(e,dsp.w)-dsp.a0;d=((d+540)%360)-180;dsp.m=Math.max(dsp.m,Math.abs(d));if(dsp.m>4){L.spun=true;dsp.w.classList.add('spin');setAng(dsp.g0+d)}});
addEventListener('pointerup',()=>{if(!dsp)return;dsp.w.classList.remove('spin');dsp=null;setTimeout(()=>L.spun=false,0)});
$('lib').addEventListener('wheel',e=>{if(!e.target.closest('#dwrap'))return;e.preventDefault();setAng(L.ang+e.deltaY*.25)},{passive:false});
document.addEventListener('pointerdown',e=>{if(libOpen()&&!e.target.closest('#lib,#hbApps,#hbBm,#mbtn,#menu,#star,#sr,.search,#jt'))closeLib()});
/* Settings: a glass sheet over the page */
const SP={into:'sharp',tour:true,pwsave:true,pwauto:false,layout:'1',pics:true,device:'auto',voice:'casual',talk:false,track:true,ads:true,disguise:false,dlshield:true,vpn:false,https:true,startup:'nt',restore:true,sleep:'30',lang:'en',hw:true,bg:true,jaynote:true,scam:true};

const saveSP=()=>spSave();
const SC=[{id:'look',n:'Appearance',k:'#8fb0ff'},{id:'jay',n:'Jay',k:'#2f6bff'},{id:'pw',n:'Passwords',k:'#ffd56a'},{id:'search',n:'Search and AI',k:'#14bf96'},{id:'spaces',n:'Spaces and tabs',k:'#d9468f'},{id:'shield',n:'Privacy and Shield',k:'#2fbf7a'},
 {id:'dl',n:'Downloads',k:'#f2a33a'},{id:'start',n:'On startup',k:'#7b61ff'},{id:'sys',n:'System',k:'#57606a'},{id:'about',n:'About Blue Jay',k:'#e9edff'}].filter(c=>!['pw','dl','start','sys'].includes(c.id));
let setCat='look',setQ='';
/* settings the engine has no switch for yet: shown off and disabled, with a Coming soon tag (row() adds it) */
const SOONK=new Set(['pwsave','pwauto','scam','restore','startup','lang','hw','voice','talk','jaynote','dlshield']);
const sw=(k,o=SP)=>SOONK.has(k)?`<button class="sw" role="switch" aria-checked="false" aria-label="${k}" disabled></button>`:`<button class="sw" role="switch" data-sw="${k}" aria-checked="${!!o[k]}" aria-label="${k}"></button>`;
const sg=(k,opts,o=SP)=>`<div class="seg" ${SOONK.has(k)?'':`data-sk="${k}" `}style="--n:${opts.length}">${opts.map(x=>SOONK.has(k)?`<button aria-pressed="false" disabled>${x[1]}</button>`:`<button data-sv="${x[0]}" aria-pressed="${o[k]==x[0]}">${x[1]}</button>`).join('')}</div>`;
const row=(b,sub,ctl)=>{const soon=/\bdisabled\b/.test(ctl);return`<div class="sr2${soon?' soon':''}" data-s="${esc((b+' '+sub).toLowerCase())}"><div class="tx"><b>${b}${soon?'<em class="stag">Coming soon</em>':''}</b><span>${sub}</span></div>${ctl}</div>`};
const grp=(h,rows)=>`<div class="sg"><h4>${h}</h4>${rows.join('')}</div>`;
const CLD=[];                                  // AI searches left today, from the engine's plan (planData)
function pbar(v,cap,word){const pc=Math.round(v/cap*100);return`<div class="pb${pc<25?' low':''}"><div class="tp2"><b>${pc}%</b><span>${v} of ${cap} ${word}</span></div><div class="bar2"><i style="width:${pc}%"></i></div></div>`}
const PWS=[];let VS=null,VHL=null;             // vault items, status and health, from the engine (vaultData)
let genPw='';const mkPw=()=>{const c='abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!#$%';let r='';const a=new Uint32Array(18);crypto.getRandomValues(a);a.forEach((n,i)=>r+=c[n%c.length]+(i%6==5&&i<17?'-':''));return r};
function setBody(c){
 if(c=='pw'){const un=VS&&VS.unlocked,nb=(v,t)=>`<div class="${v?'w':'g'}"><b>${+v||0}</b><span>${t}</span></div>`;
  return[`<div class="sg"><h4>YOUR VAULT</h4>${un?`<div class="vault"><div><b>${+VS.count||0}</b><span>Saved passwords</span></div>${VHL?nb(VHL.reused,'Used on more than one site')+nb(VHL.weak,'Weak'):''}</div>`:row(VS&&VS.exists?'Your vault is locked':'No vault yet',VS&&VS.exists?'Unlock it to see your saved passwords':'Saved passwords show up here once you make a vault','')}</div>`,
  un?`<div class="sg"><h4>SAVED</h4>${PWS.length?PWS.map((p,i)=>`<div class="pw" data-s="${esc((p.s+' '+p.u).toLowerCase())}"><span class="orb ao" style="--c:${p.k}"><b>${esc(mono(p.s))}</b></span><span>${esc(p.s)}</span><span class="u">${esc(p.u)}</span><span style="display:flex;align-items:center;gap:10px"><code>${p.pw!=null?esc(p.pw):'••••••••••'}</code><span class="acts"><button data-pws="${i}" aria-label="${p.pw!=null?'Hide':'Show'} password"><svg width="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button><button data-pwc="${i}" aria-label="Copy password"><svg width="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/></svg></button></span></span></div>`).join(''):'<div class="none">No saved passwords yet.</div>'}</div>`:'',
  `<div class="sg"><h4>MAKE A STRONG PASSWORD</h4><div class="gen"><code>${genPw||'Tap Make one'}</code><button class="pill2" data-pwg>Make one</button><button class="pill2" data-pwcp>Copy</button></div></div>`,
  grp('OPTIONS',[row('Offer to save passwords','Blue Jay asks after you sign in',sw('pwsave')),row('Sign in by itself','Fill and sign in on sites you saved',sw('pwauto'))])]}
 if(c=='look')return[grp('LOOK',[row('Mode','Auto follows your Windows setting',sg('mode',[['dark','Dark'],['light','Light'],['system','Auto']],P)),row('Sidebar tabs','How the open pages are listed',sg('tm',[['list','Pictures and names'],['grid','Tiles'],['title','Names']],P)),
   row('New tab button','Where the + New button sits',sg('ntv',[['2','Space'],['1','Search'],['3','Top'],['5','Tiles'],['4','Profile']],P))]),
  grp('MOTION',[row('Switching Spaces','How the screen moves when you change Space',sg('tr',[['zoom','Zoom out'],['mist','Fade']],P))])];
 if(c=='jay')return[grp('TEXTS',[row('Jay texts you','Small notes in the sidebar, like a reminder before a lab',sw('jaynote')),
   row('Voice','How Jay sounds when he talks back',sg('voice',[['casual','Casual'],['calm','Calm'],['fast','Fast']])),
   row('Talking mode','Talk to Jay out loud. Hold Ctrl + Space',sw('talk'))]),
  grp('AGENTS',[row('Jay agents','Jay works on pages for you. Beta',`<button class="sw" role="switch" data-sw="ag" aria-checked="${!!P.ag}"></button>`)]),
  CLD.length?grp('CLOUD',[row('AI searches left today','From your Blue Jay plan',pbar(CLD[0].left,CLD[0].cap,'left'))]):''];
 if(c=='search'){const d=devScan();return[grp('SEARCH PAGE',[row('Layout','How answers and sites are laid out',sg('layout',[['1','Answer first'],['4','Big preview'],['2','Cards'],['3','Top three']])),
   row('How previews come in','The picture of a site as it loads',sg('into',[['fade','Fade'],['sharp','Sharpen'],['rise','Rise'],['wipe','Wipe']])),
   row('Live preview rolls by itself','The site you point at slowly rolls down and back up',sw('tour')),
   row('Page pictures','Show a live picture of the top sites',sw('pics'))]),
  grp('THIS COMPUTER',[row('Optimize for this device',DEV?`Found ${esc(d.mem)} memory and ${esc(d.cores)} cores: ${d.tierN}`:'Blue Jay picks a setting for this computer',sg('device',[['auto','Auto'],['light','Light'],['balanced','Balanced'],['full','Full']]))]),
  grp('SAFETY',[row('Scam checker','Jay warns you on pages that look like scams',sw('scam'))])]}
 if(c=='spaces')return[grp('PICTURES',[row('Show Spaces as','At the top of the sidebar',sg('sv',[['photos','Pictures'],['marbles','Marbles']],P)),row('Sidebar','See-through takes its color from the picture',sg('gl',[['clear','See-through'],['solid','Solid']],P)),row('Main page color','The color of this Space\u2019s picture, or one you pick',`<div class="tns" data-sk="pc"><button class="auto" data-sv="auto" aria-pressed="${P.pc=='auto'}">From picture</button>${Object.entries(TONES).map(([k,[n,a,c]])=>`<button data-sv="${k}" style="--th:${a};--tc:${c}" aria-label="${n}" title="${n}" aria-pressed="${P.pc==k}"></button>`).join('')}</div>`),...S.map(picRow)]),grp('SPACES',[row('Spaces',esc(S.map(x=>x.name).join(', ')),`<button class="pill2" data-snew>New Space</button>`),
   row('Sleep tabs you are not using','Saves memory. They wake up when you open them',sg('sleep',[['10','10 min'],['30','30 min'],['60','1 hour'],['0','Never']]))]),
  grp('CANVAS',[row('Page positions','Pages stay where you drag them on the canvas',`<button class="pill2" data-sreset>Reset layout</button>`)])];
 if(c=='shield')return[grp('SHIELD',[row('Block trackers','Stops sites following you around the web',sw('track')),row('Block ads','Blocks almost every ad, including in videos',sw('ads')),
   row('Mask','Hides your browser\'s name, takes tracking labels off links, and writes no history or memory while it is on',sw('disguise')),row('Always use secure connections','Upgrades sites to HTTPS',sw('https'))]),
  grp('PRIVATE NETWORK',[row('Hide where I am','Sends every website through the free Tor network, like a VPN. Pages are slower, and some sites turn Tor away. Jay\'s own answers and the radio still go direct',sw('vpn')),row('<span data-vpnsay>Private network</span>','While it connects, or if it fails, no page is opened the open way','')]),
  grp('DATA',[row('Clear browsing data','The pages you visited, what Jay remembers of them, and your sign-ins',`<button class="pill2" data-sopen="hist">Open History</button>`)])];
 if(c=='dl')return[grp('DOWNLOADS',[row('Save files to','Your Downloads folder',`<button class="pill2" disabled>Change</button>`),
   row('Check files with Shield','Stops files that look unsafe before they save',sw('dlshield'))])];
 if(c=='start')return[grp('WHEN BLUE JAY OPENS',[row('Open','What you see first',sg('startup',[['nt','New tab'],['last','Where I left off'],['canvas','Canvas']])),
   row('Restore Spaces and tabs','Bring back every Space after a restart',sw('restore'))])];
 if(c=='sys')return[grp('SYSTEM',[row('Use graphics acceleration','Smoother zoom and glass',sw('hw')),row('Language','Blue Jay\'s menus',sg('lang',[['en','English'],['es','Español'],['ko','한국어']]))])];
 return[`<div class="sg"><div class="about"><span class="logo">${$('logo').innerHTML}</span><div><b>Blue Jay</b><span>Powered by Cypher Engine</span></div></div></div>`,
  grp('HELP',[row('Send feedback','Tell us what to fix before launch',`<button class="pill2" disabled>Send</button>`),row('What is new','The latest changes to Blue Jay',`<button class="pill2" disabled>Read</button>`)])]}
function setDraw(){const q=setQ.trim().toLowerCase(),cats=q?SC:[SC.find(c=>c.id==setCat)];
 $('set').innerHTML=`<nav class="snav"><h2>Settings</h2><label class="fld">${SVGS}<input data-sq placeholder="Search settings" aria-label="Search settings" value="${esc(setQ)}" autocomplete="off"></label>${SC.map(c=>`<button data-sc="${c.id}" class="${!q&&c.id==setCat?'on':''}" style="--k:${c.k}"><i></i>${c.n}</button>`).join('')}</nav>
 <div class="smain"><button class="sx" data-sx aria-label="Close settings">${XS}</button>${cats.map(c=>`<section data-cat="${c.id}"><h3>${c.n}</h3>${q?'':`<div class="sub">${{look:'How Blue Jay looks',jay:'Jay works in the browser for you',search:'Answers, sites and pictures',spaces:'Spaces, tabs and the canvas',shield:'Trackers, ads and safety',dl:'Where files go',start:'What opens first',sys:'Language and speed',about:'Blue Jay on this computer',pw:'Saved sign-ins, locked to this computer'}[c.id]}</div>`}${setBody(c.id).join('')}</section>`).join('')}</div>`;
 if(q){$('set').querySelectorAll('.sr2').forEach(r=>r.hidden=!r.dataset.s.includes(q));$('set').querySelectorAll('.sg').forEach(g=>{if(g.querySelector('.sr2'))g.hidden=![...g.querySelectorAll('.sr2')].some(r=>!r.hidden)});$('set').querySelectorAll('section').forEach(sc=>sc.hidden=![...sc.querySelectorAll('.sr2')].some(r=>!r.hidden));const i=$('set').querySelector('[data-sq]');i.focus();i.setSelectionRange(i.value.length,i.value.length)}}
function openSet(c){if(c)setCat=c;if(setCat=='pw')vaultData();setQ='';setDraw();$('set').classList.remove('hide');closeLib();$('cz').classList.add('hide');$('menu').classList.add('hide')}
const closeSet=()=>{$('set').classList.add('hide');PWS.forEach(x=>x.pw=null)},setOpen=()=>!$('set').classList.contains('hide');
$('set').addEventListener('click',e=>{const g=e.target;
 if(g.closest('[data-sx]'))return closeSet();
 const c=g.closest('[data-sc]');if(c){setCat=c.dataset.sc;setQ='';setDraw();return}
 const w=g.closest('[data-sw]');if(w){const k=w.dataset.sw;if(k=='ag'){P.ag=!P.ag;apply();P.ag?agStart():agStop()}else{SP[k]=!SP[k];saveSP();if(k=='bg')document.documentElement.classList.toggle('noglass',!SP.bg)}w.setAttribute('aria-checked',k=='ag'?P.ag:SP[k]);return}
 const v=g.closest('[data-sv]');if(v){const k=v.closest('[data-sk]').dataset.sk;if(k in P){P[k]=v.dataset.sv;savePrefs();apply()}else{SP[k]=v.dataset.sv;saveSP();if(k=='layout')try{localStorage.setItem('bj2-lay',SP.layout)}catch(x){}}v.parentNode.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===v));return}
 const pws=g.closest('[data-pws]');if(pws){const x=PWS[+pws.dataset.pws];if(!x)return;if(x.pw!=null){x.pw=null;setDraw();return}
  HOST.vault.reveal(x.id).then(r=>{if(!r||r.error||typeof r.password!='string'){toast((r&&r.error)||'Could not show that password');return}x.pw=r.password;if(setOpen()&&setCat=='pw')setDraw()});return}
 const pwc=g.closest('[data-pwc]');if(pwc){const x=PWS[+pwc.dataset.pwc];if(!x)return;HOST.vault.copy(x.id,'password').then(r=>toast(!r||r.error?(r&&r.error)||'Could not copy that password':'Password copied. Blue Jay clears it in 30 seconds.'));return}
 if(g.closest('[data-pwg]')){genPw=mkPw();setDraw();return}
 if(g.closest('[data-pwcp]')){if(genPw)try{navigator.clipboard.writeText(genPw)}catch(x){}return}
 if(g.closest('[data-sopen]')){closeSet();openLib('hist');return}
 if(g.closest('[data-sreset]')){try{localStorage.removeItem('bj2-state')}catch(x){}jReply('Reset the canvas layout','Done. Pages go back to their spots next time Blue Jay opens.',1);return}
 if(g.closest('[data-snew]')){jReply('New Space','In the real Blue Jay you pick a name and color here. Spaces are fixed in this mockup.',1)}});
$('set').addEventListener('input',e=>{if(!e.target.hasAttribute('data-sq'))return;setQ=e.target.value;setDraw()});
$('czall').onclick=()=>openSet('look');
function flyStar(){const stg=$('stage'),k=stg.getBoundingClientRect().width/(innerWidth||1366),a=$('star').getBoundingClientRect(),b=$('hbBm').getBoundingClientRect(),o=stg.getBoundingClientRect();
 const d=document.createElement('div');d.className='fly';stg.append(d);const p=(r)=>[(r.left+r.width/2-o.left)/k-9,(r.top+r.height/2-o.top)/k-9],[x0,y0]=p(a),[x1,y1]=p(b);
 d.animate([{transform:`translate(${x0}px,${y0}px) scale(1)`},{transform:`translate(${(x0+x1)/2}px,${Math.max(Math.min(y0,y1)-40,16)}px) scale(1.3)`,offset:.45},{transform:`translate(${x1}px,${y1}px) scale(.4)`,opacity:.9}],{duration:RM?1:850,easing:'cubic-bezier(.45,0,.2,1)'}).onfinish=()=>{d.remove();const h=$('hbBm');h.classList.remove('pulse');void h.offsetWidth;h.classList.add('pulse')}}
/* the Blue Jay menu */
const MTI={print:['Print','<path d="M4 6V2h8v4M4 12H2.5V6.5h11V12H12"/><rect x="4" y="9.5" width="8" height="4.5"/>'],tr:['Translate','<path d="M1.5 3.5h7M5 2v1.5M3 3.5c.5 2.5 2.5 4.5 5 5.5M7 3.5c-.5 2.5-2.5 4.5-5 5.5"/><path d="M8.5 14l3-7 3 7M9.6 11.5h3.8"/>'],read:['Reading mode','<path d="M8 4c-1.5-1.2-3.5-1.6-6-1.5v9.5c2.5-.1 4.5.3 6 1.5 1.5-1.2 3.5-1.6 6-1.5V2.5c-2.5-.1-4.5.3-6 1.5zM8 4v9.5"/>'],pip:['Picture-in-picture','<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><rect x="8" y="8" width="5" height="4" rx=".8" fill="currentColor"/>'],share:['Share','<path d="M8 10V2M5 4.5 8 1.5l3 3M3.5 7.5v6h9v-6"/>'],shot:['Screenshot','<path d="M2 5V2.5h2.5M11.5 2.5H14V5M14 11v2.5h-2.5M4.5 13.5H2V11"/><circle cx="8" cy="8" r="2.2"/>']};
const MTOOLS0=`<div class="mz"><span>Zoom</span><button data-zm="-10" aria-label="Zoom out">−</button><b id="mzv">100%</b><button data-zm="10" aria-label="Zoom in">+</button><button data-zm="0" class="rs">Reset</button></div><div class="mt">${Object.entries(MTI).map(([k,v])=>`<button data-int="${k}" title="${v[0]}" aria-label="${v[0]}"><svg width="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${v[1]}</svg><span>${v[0].split(' ')[0].replace('Picture-in-picture','PiP')}</span></button>`).join('')}</div>`;
const MI=[['Apps','apps','<svg width="14" viewBox="0 0 16 16" fill="currentColor"><rect x="1.5" y="1.5" width="5" height="5" rx="1.5"/><rect x="9.5" y="1.5" width="5" height="5" rx="1.5"/><rect x="1.5" y="9.5" width="5" height="5" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.5"/></svg>','Ctrl Shift A'],
 ['Bookmarks','bm','<svg width="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>','Ctrl Shift O'],
 ['History','hist','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.5 1.5"/></svg>','Ctrl H'],
 ['Downloads','dl','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13.5h11"/></svg>','Ctrl J'],['Extensions','ext','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 2.5h3v2a1.5 1.5 0 003 0v-2h1.5v4h-2a1.5 1.5 0 000 3h2v4H9.5v-2a1.5 1.5 0 00-3 0v2h-4v-11z"/></svg>',''],
 ['Passwords','pw','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="5.5" cy="10.5" r="3"/><path d="M7.7 8.3 14 2M11.5 4.5l1.5 1.5"/></svg>',''],
 ['Find on page','find','<svg width="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>','Ctrl F'],
 ['New private window','priv','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 6.5c2-2 10-2 12 0M3.5 6.5l1-3.5h7l1 3.5"/><circle cx="5" cy="10.5" r="2"/><circle cx="11" cy="10.5" r="2"/><path d="M7 10.5h2"/></svg>','Ctrl Shift N'],
 ['First-time setup','ob','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13 13 3M9 3h4v4"/></svg>',''],['Preview error pages','err','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2 1.5 13.5h13z"/><path d="M8 6.5v3M8 11.5v.1"/></svg>',''],
 ['Preview site popups','pops','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="2.5" width="13" height="9" rx="2"/><path d="M5 14h6"/></svg>',''],
 ['Run setup again','ob','<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13 13 3M9 3h4v4"/></svg>',''],
 ['Settings','set','<svg width="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>','Ctrl ,']];
for(const k of ['print','tr','read','pip'])delete MTI[k];
const MTOOLS=`<div class="mz"><span>Zoom</span><button data-zm="-10" aria-label="Zoom out">−</button><b id="mzv">100%</b><button data-zm="10" aria-label="Zoom in">+</button><button data-zm="0" class="rs">Reset</button></div>`+Object.entries(MTI).map(([k,v])=>`<button role="menuitem" data-int="${k}"><span class="ic"><svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${v[1]}</svg></span>${v[0]}<kbd>${{print:'Ctrl P',read:'Ctrl Alt R',share:'',shot:'Ctrl Shift S',tr:'',pip:''}[k]}</kbd></button>`).join('');
const DEVI=[];MI.splice(0,MI.length,...MI.filter(m=>!['ob','err','pops','ext','pw','priv'].includes(m[1])));
const WAYS=[['vpn','Private network','<path d="M8 1.8l5 2v3.7c0 3-2.1 5.6-5 6.5-2.9-.9-5-3.5-5-6.5V3.8z"/>'],['disguise','Mask','<path d="M2 6.5c2-2 10-2 12 0M3.5 6.5l1-3.5h7l1 3.5"/><circle cx="5" cy="10.5" r="2"/><circle cx="11" cy="10.5" r="2"/><path d="M7 10.5h2"/>']].map(([k,n,p])=>`<button data-way="${k}" role="menuitemcheckbox"><span class="ic"><svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">${p}</svg></span>${n}<i class="sw"></i></button>`).join('');
const waysDraw=()=>$('menu').querySelectorAll('[data-way]').forEach(b=>{const on=!!SP[b.dataset.way];b.setAttribute('aria-checked',on);b.querySelector('.sw').setAttribute('aria-checked',on)});
$('menu').addEventListener('click',e=>{const b=e.target.closest('[data-way]');if(!b)return;e.stopImmediatePropagation();SP[b.dataset.way]=!SP[b.dataset.way];saveSP();waysDraw()},true);
$('menu').innerHTML=MI.map((m,i)=>(i==MI.length-1?'<hr>'+WAYS+'<hr>'+MTOOLS+'<hr>':'')+(m[1]=='ob'?'<button class="devt" data-devt aria-expanded="false"><span class="ic">›</span>For testing<kbd></kbd></button>':'')+`<button role="menuitem" ${DEVI.includes(m[1])?'data-dev ':''}${m[1]?`data-int="${m[1]}"`:'class="soon" aria-disabled="true"'}><span class="ic">${m[2]||'·'}</span>${m[0]}<kbd>${m[3]}</kbd></button>`).join('');
$('mbtn').onclick=e=>{e.stopPropagation();const mz=document.getElementById('mzv');if(mz)mz.textContent=((st.lv=='tab'&&cur().zm)||100)+'%';waysDraw();const h=$('menu').classList.toggle('hide');$('mbtn').setAttribute('aria-expanded',!h)};
$('menu').onclick=e=>{const dv=e.target.closest('[data-devt]');if(dv){const o=$('menu').classList.toggle('devo');dv.setAttribute('aria-expanded',o);return}const z=e.target.closest('[data-zm]');if(z){zoomBy(+z.dataset.zm);return}const b=e.target.closest('[data-int]');if(!b)return;$('menu').classList.add('hide');if(b.dataset.int=='bmthis'){$('menu').classList.add('hide');$('star').click();return}const k=b.dataset.int;k=='set'?openSet():k=='pw'?openSet('pw'):k=='find'?openFind():k=='priv'?privOn():k=='ob'?obOpen():k=='print'?prOpen():k=='tr'?trOpen():k=='pip'?pipOpen(0):k=='read'?rdOpen():k=='share'?shOpen():k=='shot'?ssTake():openLib(k)};
/* first-time setup: welcome, look, Jay, this computer, getting ready, done */
const OB={i:0};
const OBG={sky:'radial-gradient(140% 85% at 50% 118%,#1a3fae 0,#0d1f62 30%,#081236 55%,#050916 82%)',obsidian:'radial-gradient(45% 40% at 92% 108%,rgba(40,85,230,.4),transparent 70%),#04050b',silk:'linear-gradient(125deg,#04060f,#0a1640 38%,#2a4fd6 55%,#0f1f5e 82%)',aurora:'radial-gradient(60% 50% at 40% 0%,rgba(70,210,235,.6),transparent),linear-gradient(#03050d,#0b1645)',dusk:'linear-gradient(180deg,#05060f,#1a1f5a 60%,#5b3a72)',ambient:'radial-gradient(60% 70% at 20% 20%,rgba(47,107,255,.7),transparent),radial-gradient(90% 70% at 70% 110%,#0f2366,#03050d)'};
/* what the engine found on this computer (deviceInfo) */
function devScan(){const nm={light:'Light',balanced:'Balanced',full:'Full'},d=DEV||{},t=nm[d.tier]?d.tier:'balanced';
 return{cores:d.cores?String(d.cores):'?',mem:d.memGB?d.memGB+' GB':'?',tier:t,tierN:nm[t],pickN:SP.device=='auto'?nm[t]+' (Auto)':nm[SP.device]||nm[t]}}
const OBN=6,OBLD=4;                            // number of steps, and the "getting ready" step
const LDS=()=>['Tuning for this computer','Turning on Shield','Waking up Jay'];
let ldT=0;
function obLoad(){clearInterval(ldT);let p=0;const n=LDS().length,step=()=>{p=Math.min(100,p+(RM?100:2));const fg=$('lfg'),pc=$('lpc'),rows=[...$('lst').children];if(!fg){clearInterval(ldT);return}
 fg.style.strokeDashoffset=502-502*p/100;pc.textContent=p+'%';const k=Math.min(n,Math.floor(p/100*n));rows.forEach((r,j)=>{r.className=j<k?'ok':j==k?'run':'';r.querySelector('i').textContent=j<k?'✓':''});
 if(p>=100){clearInterval(ldT);setTimeout(()=>{if(OB.i==OBLD){OB.i=OBLD+1;obDraw()}},RM?50:700)}};ldT=setInterval(step,90);step()}
function obDraw(){const i=OB.i,ob=$('ob'),N=OBN;let h='',lead='',body='';
 if(i==0){body=`<div class="swoop"><span class="logo">${$('logo').innerHTML}</span></div><div class="obttl">Blue Jay</div><div class="lead" style="animation:rise .8s .5s both">A calm browser with Jay built in. Let’s set it up in under a minute.</div>`}
 else if(i==1){h='Pick your look';lead='This only changes what’s behind the sidebar and page. You can change it any time in Settings.';
  body=`<div class="bgs">${Object.keys(OBG).map(k=>`<button data-obg="${k}" aria-pressed="${P.bg==k}" style="background:${OBG[k]}"><span>${k[0].toUpperCase()+k.slice(1)}</span></button>`).join('')}</div>`}
 else if(i==2){h='Meet Jay';lead='';
  body=`<div class="mj"><div class="msg">${JO}<div class="bub">Hey sir, I’m Jay. I answer questions, fill out forms for you, and stop pages that look like scams.</div></div>
  <div class="r"><div>Jay agents<span>Jay works on pages for you. Beta, off for now</span></div><button class="sw" role="switch" data-obj="ag" aria-checked="${!!P.ag}"></button></div></div>`}
 else if(i==3){const d=devScan();h='Tune for this computer';lead=DEV?'Blue Jay checked what this computer can handle so pages stay fast. You can change it later in Settings.':'Pick how much Blue Jay should do on this computer. You can change it later in Settings.';
  body=`<div class="scan"><i></i><i></i><i></i><span class="orb" style="--c:#2f6bff">${BIRD}</span></div>
  ${DEV?`<div class="dvf"><div><b>${esc(d.mem)}</b><span>Memory</span></div><div><b>${esc(d.cores)}</b><span>Processor cores</span></div><div><b>${d.tierN}</b><span>Best setting</span></div></div>`:''}
  <div class="tiers">${[['auto','Auto','Picks for you','Recommended'],['light','Light','No pictures or blur, 2 page processes',''],['balanced','Balanced','Pictures and motion, 3 processes',''],['full','Full','Everything, liquid glass, 4 processes','']].map(x=>`<button data-obt="${x[0]}" aria-pressed="${SP.device==x[0]}"><b>${x[1]}</b><span>${x[2]}</span>${x[3]?`<em>${x[3]}</em>`:''}</button>`).join('')}</div>`}
 else if(i==OBLD){h='Getting Blue Jay ready';lead='';
  body=`<div class="ld"><div class="lring"><svg viewBox="0 0 170 170"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fb0ff"/><stop offset="1" stop-color="#2f6bff"/></linearGradient></defs><circle class="bk" cx="85" cy="85" r="80"/><circle class="fg" id="lfg" cx="85" cy="85" r="80"/></svg><span class="logo">${$('logo').innerHTML}</span></div><div class="lpc" id="lpc">0%</div>
  <div class="lst" id="lst">${LDS().map(x=>`<div><i></i>${x}</div>`).join('')}</div></div>`}
 else{const nm=String((SETS||SET0).name||'').trim();h='You’re all set'+(nm?', '+esc(nm):'');lead=`Tuned to ${devScan().pickN} for this computer. Press Ctrl K any time to search or ask Jay.`;
  body=`<div class="swoop" style="height:110px"><span class="logo" style="animation:none;width:80px;height:80px;border-radius:24px">${$('logo').innerHTML}</span></div>`}
 ob.innerHTML=`<div class="obc"><div class="obtop"><span>Step ${i+1} of ${N}</span>${i<N-1?'<button data-obk="skip">Skip setup</button>':''}</div>${h?`<h2>${h}</h2>`:''}${lead?`<div class="lead">${lead}</div>`:''}<div class="obb">${body}</div>
 <div class="obf" style="${i==OBLD?'visibility:hidden':''}"><div class="dots">${Array.from({length:N},(_,k)=>`<i class="${k==i?'on':''}"></i>`).join('')}</div><div class="bt">${i>0&&i<N-1?'<button data-obk="back">Back</button>':''}${i<N-1&&i>0?'<button data-obk="skip">Skip</button>':''}<button class="go" data-obk="next">${i==0?'Get started':i==N-1?'Start browsing':i==3?'Set it up':'Continue'}</button></div></div></div>`;
 if(i==OBLD)obLoad()}
function obOpen(){clearInterval(ldT);OB.i=0;obDraw();$('ob').classList.remove('hide')}
$('ob').addEventListener('click',e=>{const g=e.target,k=g.closest('[data-obk]');
 if(k){const v=k.dataset.obk;if(v=='skip'){$('ob').classList.add('hide');try{localStorage.setItem('bj2-setup','1')}catch(x){}return}if(v=='back')OB.i--;else if(OB.i==OBN-1){$('ob').classList.add('hide');try{localStorage.setItem('bj2-setup','1')}catch(x){}return}else OB.i++;obDraw();return}
 const tb=g.closest('[data-obt]');if(tb){SP.device=tb.dataset.obt;saveSP();g.closest('.tiers').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===tb));return}
 const b=g.closest('[data-obg]');if(b){P.bg=b.dataset.obg;savePrefs();apply();obDraw();return}
 const j=g.closest('[data-obj]');if(j){P.ag=!P.ag;apply();P.ag?agStart():agStop();j.setAttribute('aria-checked',P.ag);return}});
$('pvb').onclick=e=>{e.stopPropagation();document.documentElement.classList.remove('private');side()};
/* site info */
$('lk').onclick=e=>{e.stopPropagation();const t=cur(),si=$('si2');if(!si.classList.contains('hide')){si.classList.add('hide');return}
 const host=(t.u||'').split('/')[0]||'this page',int=t.u.startsWith('search.')||t.u.startsWith('jay.');
 si.innerHTML=`<div class="h">${lt(t.f[0],host)}<div><b>${esc(host)}</b><span>✓ Connection is secure</span></div></div><div class="st2"><div><b>${int?0:12}</b><span>Trackers blocked</span></div><div><b>${int?0:4}</b><span>Ads blocked</span></div><div><b>${int?0:2}</b><span>Cookies</span></div></div>
 ${[['Camera','block'],['Microphone','ask'],['Location','ask'],['Notifications','block']].map(([n,v])=>`<div class="pr2"><span>${n}</span><div class="seg">${[['allow','Allow'],['ask','Ask'],['block','Block']].map(o=>`<button data-perm aria-pressed="${o[0]==v}">${o[1]}</button>`).join('')}</div></div>`).join('')}
 <div class="ft"><button class="pill2" data-sset>Site settings</button><button class="pill2" data-sclr>Clear this site\u2019s data</button></div>`;si.classList.remove('hide')};
$('si2').addEventListener('click',e=>{const b=e.target.closest('[data-perm]');if(b){b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));return}
 if(e.target.closest('[data-sset]')){$('si2').classList.add('hide');openSet('shield')}if(e.target.closest('[data-sclr]')){e.target.closest('[data-sclr]').textContent='Cleared'}});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#si2,#lk'))$('si2').classList.add('hide')});
/* find in page */
let fN=0,fI=0,fT=0;
function fSay(){$('fn').textContent=!$('fq').value.trim()?'':fN?`${fI+1} of ${fN}`:'No matches'}
function fRun(){clearTimeout(fT);const q=$('fq').value.trim();fT=setTimeout(async()=>{const n=await HOST.find(q);if($('fq').value.trim()!==q)return;fN=n||0;fI=0;if(fN)HOST.findShow(0);fSay()},q?120:0)}
function fStep(by){if(!fN)return;fI=(fI+by+fN)%fN;HOST.findShow(fI);fSay()}
async function openFind(){if(!await HOST.canFind()){toast('Open a website first');return}$('find').classList.remove('hide');$('fq').focus();$('fq').select();fRun()}
function closeFind(){if($('find').classList.contains('hide'))return;$('find').classList.add('hide');clearTimeout(fT);fN=0;HOST.find('');$('fn').textContent=''}
$('fq').addEventListener('input',fRun);$('fq').addEventListener('keydown',e=>{if(e.key=='Enter'){e.preventDefault();fStep(e.shiftKey?-1:1)}if(e.key=='Escape')closeFind()});
$('fx2').onclick=()=>fStep(1);$('fp').onclick=()=>fStep(-1);$('fc').onclick=closeFind;
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu,#mbtn'))$('menu').classList.add('hide')});

/* Jay texts you */
const jt=$('jt'),jSeen=new Set();let jTm=[];
const jT=(f,ms)=>jTm.push(setTimeout(f,RM?Math.min(ms,50):ms)),jClr=()=>{jTm.forEach(clearTimeout);jTm=[]};
const JX=`<button class="jx" aria-label="Dismiss">${XS}</button>`;
const JO=`<span class="orb" style="--c:#2f6bff">${BIRD}</span>`,TYP=`<div class="msg typing">${JO}<div class="bub"><i></i><i></i><i></i></div></div>`;
function jPlace(){const sr=document.querySelector('.side .search');jt.style.setProperty('--jtTop',(sr.offsetTop+sr.offsetHeight+6)+'px')}
function jOpen(html){jt.innerHTML=JX+html;jPlace();jt.classList.add('open')}
function jClose(){jt.classList.remove('open');jT(()=>{if(!jt.classList.contains('open'))jt.innerHTML=''},900)}
const JIN=`<form class="jin"><input placeholder="Reply to Jay" aria-label="Reply to Jay" autocomplete="off"><button aria-label="Send"><svg width="10" viewBox="0 0 12 12"><path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg></button></form>`;
const mine=s=>`<div class="msg mine"><div class="bub">${esc(s)}</div></div>`,jay=s=>`<div class="msg">${JO}<div class="bub">${esc(s)}</div></div>`;
function jTrim(){const ms=[...jt.querySelectorAll('.msg')];ms.slice(0,Math.max(0,ms.length-3)).forEach(m=>m.remove())}
const jayLong=(s,q)=>s.length>120?`<div class="msg">${JO}<div class="bub long"><div class="tx">${esc(s)}</div></div></div><div class="mo" data-q="${esc(q||'')}"><button data-r="more">More</button></div>`:jay(s);
function jReply(text,answer,closeAfter,q){jClr();if(!jt.classList.contains('open'))jOpen('');
 jt.querySelectorAll('.chips,.jin,.msg.typing,.agl').forEach(x=>x.remove());jt.insertAdjacentHTML('beforeend',mine(text));jTrim();
 jT(()=>jt.insertAdjacentHTML('beforeend',TYP),600);
 jT(()=>{jt.querySelector('.msg.typing')?.remove();jt.querySelectorAll('.mo').forEach(x=>x.remove());jt.insertAdjacentHTML('beforeend',jayLong(answer,q));jTrim();if(!closeAfter)jt.insertAdjacentHTML('beforeend',JIN)},1900);
 jT(jClose,closeAfter?5600:12000)}
jt.addEventListener('submit',e=>{e.preventDefault();const i=e.target.querySelector('input'),v=i.value.trim();if(v){i.value='';jAsk(v)}});
jt.addEventListener('click',e=>{
 if(e.target.closest('.jx')){jClr();jClose();return}
 const b=e.target.closest('button[data-r]');if(!b)return;const r=b.dataset.r;
 if(r=='more'){jClr();const mo=b.closest('.mo'),bub=mo.previousElementSibling.querySelector('.bub');bub.classList.remove('long');b.outerHTML='<button data-r="page">Open as a page</button>';return}
 if(r=='page'){const q=b.closest('.mo').dataset.q;jClr();jClose();livePage(q);return}
 if(r=='t'){jClr();b.closest('.chips').remove();jt.insertAdjacentHTML('beforeend',JIN);jt.querySelector('.jin input').focus();return}
});
document.addEventListener('pointerdown',e=>{if(jt.classList.contains('open')&&!e.target.closest('#jt,#gear,#cz')&&!jt.querySelector('.agl')){jClr();jClose()}},true);

/* Jay agents (beta, off by default) */
const AG={on:false,list:[]};                    // agents the engine is running (agentGo, onAgent)

/* Pictures for Spaces. They come with Blue Jay (ui/spaces), or are the person's own, kept small in the settings. */
const PHOTOS=[['mountains','Mountains'],['library','Library'],['workshop','Workshop'],['beach','Beach'],['pier','Pier at sunset'],['aurora','Aurora']];
const photo=n=>`spaces/${n}.jpg`,picName=i=>{const v=((SETS||SET0).spacePics||{})[S[i].id];return v&&(PHOTOS.some(p=>p[0]==v)||/^data:image\//.test(v))?v:PHOTOS[i%PHOTOS.length][0]};
const picSrc=i=>{const v=picName(i);return /^data:/.test(v)?v:photo(v)};
const picSet=(i,v)=>{HOST.saveSettings({spacePics:{...((SETS||SET0).spacePics||{}),[S[i].id]:v}})};
/* any picture, cut to shape and made small enough to keep */
async function picOwn(i,src){const im=new Image();im.src=src;try{await im.decode()}catch(e){toast('That picture did not open');return}
 const c=document.createElement('canvas'),w=c.width=680,h=c.height=440,k=Math.max(w/im.naturalWidth,h/im.naturalHeight);const x=c.getContext('2d');x.fillStyle='#232a38';x.fillRect(0,0,w,h);x.drawImage(im,(w-im.naturalWidth*k)/2,Math.min(0,(h-im.naturalHeight*k)*.3),im.naturalWidth*k,im.naturalHeight*k);
 picSet(i,c.toDataURL('image/jpeg',.84))}
function picFile(i){const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>{const x=f.files[0];if(!x)return;const u=URL.createObjectURL(x);picOwn(i,u).then(()=>URL.revokeObjectURL(u))};f.click()}
const picBtns=i=>PHOTOS.map(([v,n])=>`<button class="spt" data-pic="${v}" data-of="${i}" aria-label="${n}" title="${n}" aria-pressed="${picName(i)==v}"><img src="${photo(v)}" alt=""></button>`).join('')+(/^data:/.test(picName(i))?`<button class="spt" aria-label="Your picture" aria-pressed="true"><img src="${picName(i)}" alt=""></button>`:'');
function picRow(s,i){return`<div class="sr2 spr" data-s="${esc((s.name+' picture photo space').toLowerCase())}"><div class="tx"><b>${esc(s.name)}</b><span>Its picture</span></div><div class="spg">${picBtns(i)}<button class="pill2" data-own="${i}">My own</button></div></div>`}
/* The menu under a Space's name: go to another one, or change its picture. */
const spm=document.createElement('div');spm.className='spm hide';spm.id='spm';spm.setAttribute('role','dialog');spm.setAttribute('aria-label','Spaces');$('side').append(spm);
let spmPic=false;
const spmOpen=()=>!spm.classList.contains('hide'),spmShut=()=>spm.classList.add('hide');
const TICK='<svg width="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 7.5 3 3 6-7"/></svg>',CHEV=d=>`<svg width="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
function spmDraw(){const i=st.sp,held=spm.contains(document.activeElement);
 spm.innerHTML=spmPic?`<button class="spl" data-back>${CHEV('M7.5 2.5 4 6l3.5 3.5')}<b>Picture for ${esc(S[i].name)}</b></button><div class="spg">${picBtns(i)}</div><div class="sph" hidden>From your open pages</div><div class="spg" id="sppg"></div><button class="spo" data-own="${i}">Use my own picture</button>`
  :S.map((s,k)=>`<button class="spl" data-goto="${k}" aria-current="${k==i}"><img src="${picSrc(k)}" alt=""><span>${esc(s.name)}</span>${k==i?TICK:''}</button>`).join('')+`<i></i><button class="spl" data-change><span>Change the picture</span>${CHEV('M4.5 2.5 8 6l-3.5 3.5')}</button>`;
 if(spmPic){const ids=tabs.filter(t=>t.s===i&&/^https?:/.test(t.url||'')).slice(0,3).map(t=>t.eid);if(ids.length)Promise.resolve(HOST.tabPics(ids)).then(m=>{const g=$('sppg'),v=Object.values(m||{}).filter(x=>typeof x=='string');if(!v.length||!g.isConnected)return;g.previousElementSibling.hidden=false;g.innerHTML=v.map(x=>`<button class="spt" data-page="${esc(x)}" aria-label="A picture of an open page"><img src="${esc(x)}" alt=""></button>`).join('')})}
 if(held){const b=spm.querySelector('[aria-pressed=true],button');b&&b.focus({preventScroll:true})}}
function spmShow(){spmPic=false;spmDraw();spm.style.top=car.offsetTop+car.offsetHeight-6+'px';spm.classList.remove('hide');const b=spm.querySelector('button');b&&b.focus({preventScroll:true})}
spm.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.goto){spmShut();cGo(+d.goto)}else if('change' in d){spmPic=true;spmDraw()}else if('back' in d){spmPic=false;spmDraw()}else if(d.page)picOwn(st.sp,b.firstChild.src)});
document.addEventListener('click',e=>{const b=e.target.closest('#set [data-pic],#set [data-own],#spm [data-pic],#spm [data-own]');if(!b)return;b.dataset.pic?picSet(+b.dataset.of,b.dataset.pic):picFile(+b.dataset.own)});
document.addEventListener('pointerdown',e=>{if(spmOpen()&&!e.target.closest('#spm,#car'))spmShut()},true);
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&spmOpen()){e.stopPropagation();spmShut()}},true);

/* The Spaces, as pictures or as marbles: follows the finger, glides on a spring, loops */
const car=$('car'),CN=S.length;let CSP=80,pics=null,CI=[];
const SPGL={Home:'<path d="M3 8.5 10 3l7 5.5V17h-4.5v-4.5h-5V17H3z"/>',School:'<path d="M2 7l8-3.5L18 7l-8 3.5z"/><path d="M5 8.5V13c1.5 1.3 3.2 2 5 2s3.5-.7 5-2V8.5"/>',Projects:'<path d="M12.5 3.5a4 4 0 0 0-4.6 5.3l-5 5a1.5 1.5 0 0 0 2.1 2.1l5-5a4 4 0 0 0 5.3-4.6l-2.4 2.4-2-.5-.5-2z"/>'};const spg=n=>`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${SPGL[n]||SPGL.Home}</svg>`;
let cp=0,cv=0,ctg=0,craf=0,cdr=null,cUser=false,cLast=0,cWt=null;
/* Behind the whole window lies the Space's picture, blurred once and small. The sidebar and the page are the same glass on
   it, so they belong together; the pictures cross over with the swipe. */
const glass=document.createElement('div');glass.className='sgl';glass.setAttribute('aria-hidden','true');glass.innerHTML=S.map(()=>'<img alt="">').join('');$('stage').prepend(glass);const GL=[...glass.children];
/* Any picture works: how bright it is where words lie is measured, and it is shaded there just as much as they need. */
const FIT=.44,shadeOf=(d,w,y0,y1)=>{const v=[];for(let y=y0;y<y1;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4;v.push((.2126*d[k]+.7152*d[k+1]+.0722*d[k+2])/255)}v.sort((a,b)=>a-b);const top=v[Math.floor(v.length*.92)],busy=top-v[Math.floor(v.length*.2)];return Math.min(.78,Math.max(.16,1-FIT/Math.max(top,.01))+Math.max(0,busy-.3)*.45)};
/* The color of the main page: the one a picture has most of, or one picked in Settings. [name, hue, how strong] */
const TONES={blue:['Blue',262,.1],teal:['Teal',200,.075],green:['Green',155,.08],amber:['Amber',70,.075],rose:['Rose',12,.095],purple:['Purple',305,.1],gray:['Gray',265,.008]};
const toneOf=S.map(()=>null);let toneWas='';
function colorOf(d){const n=24,bin=Array.from({length:n},()=>[0,0,0]);let all=0;const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
 for(let k=0;k<d.length;k+=16){const r=lin(d[k]),g=lin(d[k+1]),b=lin(d[k+2]),l=Math.cbrt(.4122*r+.5363*g+.0515*b),m=Math.cbrt(.2119*r+.6807*g+.1074*b),s=Math.cbrt(.0883*r+.2817*g+.63*b),A=1.978*l-2.4286*m+.4506*s,B=.026*l+.7828*m-.8087*s,c=Math.hypot(A,B),w=c<.015?0:c,t=bin[Math.floor((Math.atan2(B,A)/Math.PI/2+1)%1*n)%n];t[0]+=w;t[1]+=A*w;t[2]+=B*w;all+=c}
 const near=i=>bin[i][0]+.6*(bin[(i+1)%n][0]+bin[(i+n-1)%n][0]);let top=0;for(let i=1;i<n;i++)if(near(i)>near(top))top=i;
 const q=[-1,0,1].map(o=>bin[(top+o+n)%n]),A=q[0][1]+q[1][1]+q[2][1],B=q[0][2]+q[1][2]+q[2][2],mean=all/(d.length/16);
 return mean<.008?[265,.008]:[(Math.atan2(B,A)*180/Math.PI+360)%360,Math.min(.1,Math.max(.035,mean*1.25))]}
function tone(){const h=document.documentElement,t=P.pc=='auto'||!TONES[P.pc]?toneOf[st.sp]:TONES[P.pc].slice(1);if(!t)return;let[a,c]=t;if(a>45&&a<115)c=Math.min(c,isLight()?.06:.042);   // a dark yellow turns to mud
 h.style.setProperty('--th',a.toFixed(0));h.style.setProperty('--tc',c.toFixed(3));const now=a.toFixed(0)+c.toFixed(3)+isLight();if(now!==toneWas){toneWas=now;picsSoon(60)}}
const meanOf=d=>{let t=1;for(let k=0;k<d.length;k+=4)t+=.2126*d[k]+.7152*d[k+1]+.0722*d[k+2];return t/(d.length/4)/255};
function glassOf(i,src){const g=GL[i];if(g.dataset.of===src)return;g.dataset.of=src;const im=new Image();im.src=src;im.decode().then(()=>{if(g.dataset.of!==src)return;
 const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),W=c.width=160,H=c.height=100;x.drawImage(im,0,0,W,H);const d=x.getImageData(0,0,W,H).data,e=CI[i].el.style;
 toneOf[i]=colorOf(d);tone();const up=shadeOf(d,W,8,26),low=shadeOf(d,W,54,76);e.setProperty('--top',up.toFixed(2));e.setProperty('--mid',(Math.min(up,low)*.6).toFixed(2));e.setProperty('--low',low.toFixed(2));
 x.filter='blur(16px) saturate(1.4)';x.drawImage(im,-32,-32,224,164);x.filter='none';x.fillStyle=`rgba(12,14,20,${Math.max(0,1-.7/meanOf(d)).toFixed(2)})`;x.fillRect(0,0,W,H);
 g.src=c.toDataURL('image/jpeg',.9)}).catch(()=>{})}
/* One small round picture for each Space: one click to go there. */
const dots=document.createElement('div');dots.className='sdt';dots.setAttribute('role','group');dots.setAttribute('aria-label','Go to a Space');dots.innerHTML=S.slice(0,5).map((s,i)=>`<button data-to="${i}" aria-label="${esc(s.name)}" title="${esc(s.name)}"><img alt=""></button>`).join('');$('side').append(dots);const DT=[...dots.children];
dots.addEventListener('click',e=>{const b=e.target.closest('button');if(b){spmShut();cGo(+b.dataset.to)}});
/* A picture dropped on a Space becomes its picture. */
$('side').addEventListener('dragover',e=>{if(pics&&e.target.closest('#car')&&[...e.dataTransfer.items].some(x=>x.type.startsWith('image/'))){e.preventDefault();car.classList.add('drop')}});
$('side').addEventListener('dragleave',e=>{if(!$('side').contains(e.relatedTarget))car.classList.remove('drop')});
$('side').addEventListener('drop',e=>{car.classList.remove('drop');const f=[...e.dataTransfer.files].find(x=>x.type.startsWith('image/'));if(!f||!pics||!e.target.closest('#car'))return;e.preventDefault();const u=URL.createObjectURL(f);picOwn(st.sp,u).then(()=>URL.revokeObjectURL(u))});
function carMake(){const want=P.sv!='marbles';document.documentElement.classList.toggle('bj-glass',P.gl!='solid');
 if(pics!==want){pics=want;spmShut();document.documentElement.classList.toggle('bj-pics',pics);
  car.innerHTML=S.map((x,i)=>pics?`<button class="ci ph" data-sp="${i}" aria-haspopup="dialog" tabindex="-1"><img alt="" draggable="false"><b>${esc(x.name)}${CHEV('M2.5 4.5 6 8l3.5-3.5')}</b></button>`:`<button class="ci" data-sp="${i}" style="--c:${x.c}" tabindex="-1"><span class="orb" style="--c:${x.c}">${BIRD}</span><b>${esc(x.name)}</b></button>`).join('');
  CI=[...car.querySelectorAll('.ci')].map(el=>({el,o:el.querySelector('.orb')||el.querySelector('img'),b:el.querySelector('b')}));CSP=pics?car.offsetWidth:80}
 S.forEach((s,i)=>{const v=picSrc(i);glassOf(i,v);for(const g of[pics&&CI[i].o,DT[i]&&DT[i].firstChild])if(g&&g.getAttribute('src')!==v)g.src=v});
 cRender();if(spmOpen())spmDraw()}
const cw=d=>((d%CN)+CN+CN/2)%CN-CN/2,cmod=v=>((Math.round(v)%CN)+CN)%CN;
function cRender(){CI.forEach((c,i)=>{const d=cw(i-cp),a=Math.abs(d),t=Math.min(1,a),e=1-t*t*(3-2*t);GL[i].style.opacity=(1-t).toFixed(3);if(DT[i])DT[i].setAttribute('aria-current',a<.5);
 if(pics){   // one picture melts into the next, drifting a little with the finger; the names pass each other
  c.el.style.opacity=e.toFixed(3);c.o.style.transform=`translate3d(${(d*34).toFixed(1)}px,0,0) scale(${(1+.05*t).toFixed(4)})`;c.b.style.transform=`translate3d(${(d*70).toFixed(1)}px,0,0)`;c.b.style.opacity=Math.max(0,1-t*1.7).toFixed(3);
  c.el.style.visibility=a<1?'visible':'hidden';c.el.tabIndex=a<.5?0:-1;c.el.classList.toggle('on',a<.5);return}
 c.el.style.transform=`translate3d(${(d*CSP*(1-.1*t)).toFixed(2)}px,0,0)`;c.o.style.transform=`scale(${(.36+.64*e).toFixed(4)})`;
 c.el.style.opacity=Math.max(0,1-Math.max(0,a-1)*3).toFixed(3);c.b.style.opacity=(.45+.55*e).toFixed(3);c.el.style.zIndex=String(100-Math.round(a*10));c.el.classList.toggle('on',a<.5)})}
function cStep(ts){const dt=cLast?Math.min(.25,(ts-cLast)/1000):.016;cLast=ts;
 if(!cdr){const K=190,C=2*Math.sqrt(K);let rem=dt;while(rem>0){const h=Math.min(rem,1/120);cv+=((ctg-cp)*K-cv*C)*h;cp+=cv*h;rem-=h}
  if(RM||(Math.abs(ctg-cp)<.0006&&Math.abs(cv)<.003)){cp=ctg;cv=0;cRender();craf=0;cLast=0;cSettle();return}}
 if(pics&&cUser&&!cdr&&Math.abs(ctg-cp)<.45&&cmod(ctg)!==st.sp)goSpace(cmod(ctg));   // its tabs come in with its picture
 cRender();craf=requestAnimationFrame(cStep)}
const cKick=()=>{if(!craf){cLast=0;craf=requestAnimationFrame(cStep)}};
function cSettle(){const i=cmod(cp);if(cUser&&i!==st.sp){cUser=false;goSpace(i)}else cUser=false}
function cGo(i){cUser=true;const r=Math.round(ctg);ctg=r+cw(i-r);cKick()}
function carSync(){if(cUser||cdr)return;const r=Math.round(ctg);if(cmod(r)!==st.sp){ctg=r+cw(st.sp-r);cKick()}}
car.addEventListener('pointerdown',e=>{cUser=true;cdr={x:e.clientX,p:cp,lx:e.clientX,lt:performance.now(),v:0,m:0,t:e.target};car.setPointerCapture(e.pointerId);cKick()});
car.addEventListener('pointermove',e=>{if(!cdr)return;const k=car.getBoundingClientRect().width/car.offsetWidth,dx=(e.clientX-cdr.x)/k;cdr.m=Math.max(cdr.m,Math.abs(dx));
 if(cdr.m>3)car.classList.add('drag');cp=cdr.p-dx/CSP;const n=performance.now(),dt=(n-cdr.lt)/1000;
 if(dt>0){const vi=-((e.clientX-cdr.lx)/k/CSP)/dt;cdr.v=cdr.v*.55+vi*.45}cdr.lx=e.clientX;cdr.lt=n});
const cUp=()=>{if(!cdr)return;const d=cdr;cdr=null;car.classList.remove('drag');
 if(d.m<=3&&pics){cUser=false;const r=car.getBoundingClientRect(),x=(d.x-r.left)/r.width;x<.15?cGo(cmod(ctg-1)):x>.85?cGo(cmod(ctg+1)):spmOpen()?spmShut():spmShow();return}
 if(d.m<=3){const b=d.t.closest&&d.t.closest('.ci');if(b){cGo(+b.dataset.sp);return}}
 const v=performance.now()-d.lt>90?0:d.v;cv=v;ctg=Math.round(cp+Math.max(-1.2,Math.min(1.2,v*.22)));cKick()};
car.addEventListener('pointerup',cUp);car.addEventListener('pointercancel',cUp);
car.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();cUser=true;const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
 if(Math.abs(d)>=50&&Number.isInteger(d)&&!e.deltaX){ctg=Math.round(ctg)+Math.sign(d);cKick();return}
 cp+=d/260;ctg=cp;cv=0;cKick();clearTimeout(cWt);cWt=setTimeout(()=>{ctg=Math.round(cp+Math.sign(d)*.25);cKick()},110)},{passive:false});
car.addEventListener('click',e=>{if(pics&&e.detail===0)spmOpen()?spmShut():spmShow()});   // from the keyboard
cp=ctg=st.sp;carMake();

/* search: tabs from every Space, Sites only, or ask Jay to build a page */
/* The web is searched while somebody types, so the results are there when they press Enter. */
const early=(()=>{let t=0;const at=(v,n)=>fetch('/api/search?early='+n+'&q='+encodeURIComponent(v)).catch(()=>{});return v=>{clearTimeout(t);v=v.trim();if(v.length<3||/^\S+[.:\/]\S*$/.test(v))return;t=setTimeout(()=>{at(v,1);t=setTimeout(()=>at(v,2),120)},140)}})();
const ask=$('ask'),sr=$('sr');let srSel=0,sitesOnly=false;try{sitesOnly=localStorage.getItem('bj2-so')=='1'}catch(e){}
function srItems(){const q=ask.value.trim().toLowerCase();let r=tabs.filter(t=>(!sitesOnly||t.u)&&(!q||(t.t+' '+t.u).toLowerCase().includes(q))).slice(0,6).map(t=>({k:'tab',t}));
 if(q){r.unshift({k:'web',q:ask.value.trim()});if(!sitesOnly)r.splice(1,0,{k:'jay',q:ask.value.trim()})}
 else r.unshift({k:'int',pg:'apps',t:'Apps'},{k:'int',pg:'bm',t:'Bookmarks'},{k:'int',pg:'hist',t:'History'});return r}
function srDraw(){const it=srItems();srSel=Math.min(srSel,Math.max(0,it.length-1));
 const ROW=(x,i)=>x.k=='web'?`<button class="it" data-i="${i}" role="option" aria-selected="${i==srSel}"><span class="fav" style="--fc:#8fb0ff">${SVGS.replace('width="14"','width="9"')}</span>Search the web for ${esc(x.q)}<span class="u">results page</span></button>`
  :x.k=='int'?`<button class="it" data-i="${i}" role="option" aria-selected="${i==srSel}"><span class="fav" style="--fc:#8fb0ff">${{apps:'▦',bm:'★',hist:'◷'}[x.pg]}</span>${x.t}<span class="u">opens beside the sidebar</span></button>`:null;
 sr.innerHTML=`<div class="top"><span>${ask.value.trim()?'Results':'Open pages'}</span><button class="so" id="so" aria-pressed="${sitesOnly}"><i></i>Sites only</button></div>`+(it.length?it.map((x,i)=>ROW(x,i)||(x.k=='jay'?`<button class="it" data-i="${i}" role="option" aria-selected="${i==srSel}"><span class="orb" style="--c:#2f6bff">${BIRD}</span>Ask Jay: ${esc(x.q)}<span class="u">Jay texts you back</span></button>`
  :`<button class="it" data-i="${i}" role="option" aria-selected="${i==srSel}">${fav(x.t)}${esc(x.t.t)}<span class="u">${esc(x.t.u||S[x.t.s].name)}</span></button>`)).join(''):`<div class="none">No sites match. Turn off Sites only to ask Jay.</div>`);sr._it=it}
function srPick(i){const x=(sr._it||[])[i];if(!x)return;srHide();ask.value='';ask.blur();x.k=='jay'?jAsk(x.q):x.k=='web'?searchWeb(x.q):x.k=='int'?openLib(x.pg):go('tab',x.t)}
const srShow=()=>{srDraw();sr.classList.remove('hide')},srHide=()=>sr.classList.add('hide');
ask.addEventListener('focus',()=>{srShow();fetch('/api/warm')});ask.addEventListener('input',()=>{srSel=0;srDraw();early(ask.value)});
ask.addEventListener('keydown',e=>{const n=(sr._it||[]).length;if(e.key=='ArrowDown'){e.preventDefault();srSel=(srSel+1)%Math.max(1,n);srDraw()}else if(e.key=='ArrowUp'){e.preventDefault();srSel=(srSel-1+n)%Math.max(1,n);srDraw()}
 else if(e.key=='Enter'){e.preventDefault();srPick(srSel)}else if(e.key=='Escape'){srHide();ask.blur()}});
sr.addEventListener('pointerdown',e=>e.preventDefault());
sr.addEventListener('click',e=>{if(e.target.closest('#so')){sitesOnly=!sitesOnly;try{localStorage.setItem('bj2-so',sitesOnly?'1':'0')}catch(x){}srDraw();return}const b=e.target.closest('.it');if(b)srPick(+b.dataset.i)});
ask.addEventListener('blur',()=>setTimeout(srHide,120));

/* Customize */
function isLight(){return P.mode=='light'||(P.mode=='system'&&matchMedia('(prefers-color-scheme: light)').matches)}
function apply(){const h=document.documentElement;h.classList.toggle('lm',isLight());h.dataset.ntv=P.ntv;h.dataset.bg=P.bg;h.dataset.tm=P.tm;
 document.querySelectorAll('#cz .seg').forEach(g=>g.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',P[g.dataset.k]===b.dataset.v)));
 $('agsw').setAttribute('aria-checked',P.ag);if(pics!==null)carMake();tone();side()}
$('cz').addEventListener('click',e=>{const b=e.target.closest('.seg button');if(b){P[b.closest('.seg').dataset.k]=b.dataset.v;savePrefs();apply();return}
 if(e.target.closest('#agsw')){P.ag=!P.ag;apply();P.ag?agStart():agStop()}});
$('gear').onclick=e=>{e.stopPropagation();const h=$('cz').classList.toggle('hide');$('gear').setAttribute('aria-expanded',!h)};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#cz,#gear')){$('cz').classList.add('hide');$('gear').setAttribute('aria-expanded','false')}});

/* music card */
let playing=false;$('play').onclick=()=>{playing=!playing;$('play').innerHTML=playing?PAUSE:PLAY;$('play').setAttribute('aria-label',playing?'Pause':'Play');document.documentElement.classList.toggle('playing',playing)};
setInterval(()=>{if(playing){const b=$('btr');b.style.width=(parseFloat(b.style.width||38)+.4)%100+'%'}},1000);

/* sidebar clicks */
$('side').addEventListener('click',e=>{
 const c=e.target.closest('[data-close]');if(c){e.stopPropagation();closeTab(c.dataset.close);return}
 const r=e.target.closest('[data-restore]');if(r){restore(st.sp,+r.dataset.restore);return}
 if(e.target.closest('.ntb')){newTab();return}
 const b=e.target.closest('[data-tab]');if(b&&!b.closest('#car')){go('tab',b.dataset.tab)}});
$('side').addEventListener('pointerdown',e=>{if(e.button||e.pointerType=='touch'||e.target.closest('[data-close],#car'))return;
 const b=e.target.closest('[data-tab]');if(b&&b.dataset.tab!==st.id)go('tab',b.dataset.tab)});
$('prev').addEventListener('keydown',e=>{if(e.key=='Enter')go('tab',$('prev').dataset.tab)});

/* crumbs and zoom */
const zoom=f=>{const s=Math.min(1,Math.max(smin(),cam.s*f));st.lv='free';fly({...cam,cy:cam.cy+(BAR-DOCK)/2*(1/cam.s-1/s),s},ui)};
const out=()=>st.lv=='tab'?go('space',st.sp):zoom(1/1.5),into=()=>zoom(1.5);
$('zbtn').onclick=out;
$('crumbs').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.z)return b.dataset.z=='out'?out():into();
 if(b.dataset.goto)return go('space',+b.dataset.goto);
 go('space',st.sp)};

/* canvas input: zoom, pan, drag a page, drop it on a Space */
let wt=0;
function zoomAt(f,mx,my){if(lifting())return;if(st.lv=='tab'){if(f<1)out();return}halt();
 const px=cam.cx+(mx-VW/2)/cam.s,py=cam.cy+(my-VH/2)/cam.s,s=Math.min(1,Math.max(smin(),cam.s*f));
 cam={cx:px-(mx-VW/2)/s,cy:py-(my-VH/2)/s,s};if(s<.995&&st.lv!='free'){st.lv='free';ui(true)}draw()}
/* Zoomed all the way into a page, it opens; anywhere else the canvas stays as it was left. */
function snap(){const b=cam.s>.88&&tabs.find(c=>c.s===st.sp&&cam.cx>c.x&&cam.cx<c.x+W&&cam.cy>c.y&&cam.cy<c.y+H);if(b)go('tab',b);else ui(true)}
const scaleK=()=>view.getBoundingClientRect().width/(innerWidth||1366);
const rel=e=>{const r=view.getBoundingClientRect(),k=r.width/(innerWidth||1366);return[(e.clientX-r.left)/k-RX,(e.clientY-r.top)/k-RY]};
let swAcc=0,swLock=0;
view.addEventListener('wheel',e=>{if(st.lv=='tab'&&!e.ctrlKey){
  if(Math.abs(e.deltaX)>Math.abs(e.deltaY)*1.2){e.preventDefault();swAcc+=e.deltaX;if(!swLock&&Math.abs(swAcc)>70){swLock=1;goSpace((st.sp+(swAcc>0?1:-1)+CN)%CN);swAcc=0;setTimeout(()=>{swLock=0;swAcc=0},900)}}return}
 e.preventDefault();if(!e.ctrlKey&&(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))){if(lifting())return;halt();st.lv='free';cam={...cam,cx:cam.cx+(e.deltaX||e.deltaY)/cam.s};draw();return}const [mx,my]=rel(e);zoomAt(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0025)),mx,my);clearTimeout(wt);wt=setTimeout(()=>st.lv!='tab'&&!lifting()&&snap(),280)},{passive:false});
let ZT=10;const PT=new Map();let downT=null,pan=null,dc=null,moved=0,pinch0=null;
/* A page or a thing let go over a Space's name or picture goes to that Space. */
function overSpace(e){const b=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest('#crumbs [data-goto],.sdt [data-to]')).find(Boolean),si=b?+(b.dataset.goto||b.dataset.to):-1;
 document.querySelectorAll('#crumbs [data-goto],.sdt [data-to]').forEach(x=>x.classList.toggle('tgt',x===b&&e.type=='pointermove'&&si!==st.sp));return si<0||si===st.sp?-1:si}
view.addEventListener('pointerdown',e=>{
 if(st.lv=='tab'&&e.target.closest('input,button,form,[data-act]'))return;
 if(st.lv!='tab')e.preventDefault();downT=e.target;PT.set(e.pointerId,rel(e));view.setPointerCapture(e.pointerId);moved=0;
 if(PT.size==2){const [a,b]=[...PT.values()];pinch0={d:Math.hypot(a[0]-b[0],a[1]-b[1]),s:cam.s};dc=null;pan=null;return}
 const c=st.lv!='tab'&&e.target.closest('.card');
 if(c){const t=byId(c.dataset.id);dc={t,x:e.clientX,y:e.clientY,ox:t.x,oy:t.y,s0:t.s};pan=null}else{dc=null;pan={x:e.clientX,y:e.clientY,cx:cam.cx,cy:cam.cy}}});
view.addEventListener('pointermove',e=>{if(!PT.has(e.pointerId))return;PT.set(e.pointerId,rel(e));
 if(PT.size==2&&pinch0){const [a,b]=[...PT.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);moved=9;zoomAt(pinch0.s*d/pinch0.d/cam.s,(a[0]+b[0])/2,(a[1]+b[1])/2);return}
 const k=scaleK();
 if(dc){const dx=(e.clientX-dc.x)/k,dy=(e.clientY-dc.y)/k;moved=Math.max(moved,Math.hypot(dx,dy));
  if(moved>4){halt();const t=dc.t;if(!t.el.classList.contains('lift')){t.el.classList.add('lift');t.el.style.zIndex=t.cap.style.zIndex=++ZT}
   t.x=dc.ox+dx/cam.s;t.y=dc.oy+dy/cam.s;place(t);overSpace(e)}return}
 if(!pan||st.lv=='tab'||lifting())return;const dx=(e.clientX-pan.x)/k,dy=(e.clientY-pan.y)/k;moved=Math.max(moved,Math.hypot(dx,dy));
 if(moved>4){st.lv='free';view.classList.add('drag');halt();cam={...cam,cx:pan.cx-dx/cam.s,cy:pan.cy-dy/cam.s};draw()}});
const up=e=>{if(!PT.has(e.pointerId))return;const was=PT.size;PT.delete(e.pointerId);view.classList.remove('drag');
 if(was==2){pinch0=null;pan=null;dc=null;snap();return}
 if(dc){const t=dc.t,s0=dc.s0;dc=null;t.el.classList.remove('lift');const to=overSpace(e);
  if(moved<=4){go('tab',t);return}
  window.__bjDesk.pin(s0);
  if(to>=0){t.at=null;t.s=to;HOST.moveTab(t.eid,S[to].id);lastOf[to]=t.id;if(lastOf[s0]===t.id)lastOf[s0]=(firstOf(s0)||{}).id;paint(t);toast(`Moved to ${S[to].name}`)}
  else t.at=[t.x/W,t.y/H];
  tidy();
  labels();save();ui();return}
 if(!pan)return;
 if(st.lv=='tab'){const k=scaleK(),dx=(e.clientX-pan.x)/k,dy=(e.clientY-pan.y)/k;pan=null;if(Math.abs(dx)>80&&Math.abs(dx)>Math.abs(dy)*1.5)goSpace((st.sp+(dx<0?1:-1)+CN)%CN);return}
 pan=null;
 if(moved<=4){const c=downT&&downT.closest('.card');if(c)go('tab',c.dataset.id)}
 else if(st.lv=='free')snap()};
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);

/* keys */
addEventListener('keydown',e=>{const k=e.key.toLowerCase();
 if((e.ctrlKey||e.metaKey)&&k=='k'){e.preventDefault();ask.focus();return}
 if((e.ctrlKey||e.metaKey)&&k=='t'){e.preventDefault();newTab();return}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&k=='a'){e.preventDefault();openLib('apps');return}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&k=='o'){e.preventDefault();openLib('bm');return}
 if((e.ctrlKey||e.metaKey)&&k=='h'){e.preventDefault();openLib('hist');return}
 if((e.ctrlKey||e.metaKey)&&k=='j'){e.preventDefault();openLib('dl');return}
 if((e.ctrlKey||e.metaKey)&&k==','){e.preventDefault();openSet();return}
 if((e.ctrlKey||e.metaKey)&&k=='f'){e.preventDefault();openFind();return}
 if((e.ctrlKey||e.metaKey)&&k=='p'){e.preventDefault();prOpen();return}
 if((e.ctrlKey||e.metaKey)&&(k=='='||k=='+')){e.preventDefault();zoomBy(10);return}
 if((e.ctrlKey||e.metaKey)&&k=='-'){e.preventDefault();zoomBy(-10);return}
 if((e.ctrlKey||e.metaKey)&&k=='0'){e.preventDefault();zoomBy(0);return}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&k=='s'){e.preventDefault();ssOpen();return}
 if((e.ctrlKey||e.metaKey)&&e.altKey&&k=='r'){e.preventDefault();rdOpen();return}
 if(e.key=='Escape'&&closeSmall())return;
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&k=='n'){e.preventDefault();privOn();return}
 if(e.key=='Escape'&&setOpen()){closeSet();return}
 if(e.key=='Escape'&&libOpen()){closeLib();return}
 if(e.target.closest&&e.target.closest('input,textarea'))return;
 if(e.key=='-'||e.key=='Escape')out();else if(e.key=='='||e.key=='+'||e.key=='Enter')into();
 else if(e.key=='ArrowRight'||e.key=='ArrowLeft'){cUser=true;ctg=Math.round(ctg)+(e.key=='ArrowRight'?1:-1);cKick()}});

/* fit the window to the screen */
const fitStage=()=>geoResize();
addEventListener('resize',fitStage);fitStage();
apply();draw();ui();

const h=$('hint');h.textContent='Press − or Canvas to put the page back on the canvas';setTimeout(()=>h.classList.remove('hide'),900);setTimeout(()=>h.classList.add('hide'),6500);

/* ===== print, profiles ===== */
const stXY=e=>{const o=$('stage').getBoundingClientRect(),k=o.width/(innerWidth||1366);return[(e.clientX-o.left)/k,(e.clientY-o.top)/k]};
const stRect=el=>{const o=$('stage').getBoundingClientRect(),k=o.width/(innerWidth||1366),r=el.getBoundingClientRect();return{x:(r.left-o.left)/k,y:(r.top-o.top)/k,w:r.width/k,h:r.height/k}};
function toast(m){const h=$('hint');h.textContent=m;h.classList.remove('hide');clearTimeout(toast.t);toast.t=setTimeout(()=>h.classList.add('hide'),2800)}
const RI={back:'<path d="M10 3 5 8l5 5"/>',fwd:'<path d="m6 3 5 5-5 5"/>',rel:'<path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3"/>',print:'<path d="M4 6V2h8v4M4 12H2.5V6.5h11V12H12"/><rect x="4" y="9.5" width="8" height="4.5"/>',tr:'<path d="M1.5 3.5h7M5 2v1.5M3 3.5c.5 2.5 2.5 4.5 5 5.5M7 3.5c-.5 2.5-2.5 4.5-5 5.5"/><path d="M8.5 14l3-7 3 7M9.6 11.5h3.8"/>',pip:'<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><rect x="8" y="8" width="5" height="4" rx=".8" fill="currentColor"/>',save:'<path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13.5h11"/>',jay:'<path d="M8 1.5l1.6 4.2 4.4.3-3.4 2.8 1.1 4.3L8 10.7 4.3 13.1l1.1-4.3L2 6l4.4-.3z"/>',src:'<path d="M5 4 1.5 8 5 12M11 4l3.5 4-3.5 4"/>',copy:'<rect x="5" y="5" width="9" height="9" rx="1.5"/><path d="M11 5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2"/>',srch:'<circle cx="7" cy="7" r="4.5"/><path d="m13.5 13.5-3.3-3.3"/>',open:'<path d="M9 2.5h4.5V7M13.5 2.5 7 9M12 10v3.5H2.5V4H6"/>',link:'<path d="M6.5 9.5l3-3M7 4.5l1.2-1.2a2.5 2.5 0 0 1 3.5 3.5L10.5 8M9 11.5l-1.2 1.2a2.5 2.5 0 0 1-3.5-3.5L5.5 8"/>',star:'<path d="M8 1.5l2 4.2 4.5.6-3.3 3.1.8 4.5L8 11.7l-4 2.2.8-4.5L1.5 6.3 6 5.7z"/>',hl:'<path d="M3 13h10M5 10l6-6 2 2-6 6H5z"/>'};
const ric=k=>`<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${RI[k]||''}</svg>`;
/* print: the engine has no printing yet */
function prOpen(){toast(SOON)}

/* profiles */
const PRF=[{id:'me',n:'You',s:'Personal',c:'#2f6bff',d:''},{id:'sch',n:'You',s:'School',c:'#d9468f',d:'School account · its own bookmarks and passwords',sp:1},{id:'gst',n:'Guest',s:'Nothing is saved',c:'#6b7398',d:'For a friend. History and sign-ins vanish when you close it'}];
let PRC='me';                                  // switching profiles is not in the engine yet
function prfApply(){const p=PRF.find(x=>x.id==PRC)||PRF[0],me=document.querySelector('.side .me');if(!me)return;me.querySelector('i').textContent=p.n[0];me.querySelector('i').style.background=p.c;me.querySelector('b').textContent=p.n;me.querySelector('div span').textContent=p.s;document.documentElement.classList.toggle('guest',p.id=='gst')}
function pfOpen(){const m=$('pfm'),me=document.querySelector('.side .me'),r=stRect(me);
 m.innerHTML=`<div class="rh">Who’s browsing?</div>`+PRF.map(p=>`<button data-pf="${p.id}" class="${p.id==PRC?'on':''}"><i style="--c:${p.c}">${p.id=='gst'?'<svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="5.5" r="2.8"/><path d="M2.5 14c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/></svg>':esc(p.n[0]||'')}</i><div><b>${esc(p.n)} · ${esc(p.s)}</b><span>${esc(p.d)}</span></div>${p.id==PRC?'<em>✓</em>':''}</button>`).join('')+`<hr><button data-pf="add"><i class="ad">+</i><div><b>Add a person</b><span>Their own Spaces, Jay and passwords</span></div></button><button data-pf="man"><i class="ad"><svg width="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg></i><div><b>Manage profiles</b></div></button>`;
 m.classList.remove('hide');m.style.left=r.x+'px';m.style.top=(r.y-m.offsetHeight-8)+'px'}
document.querySelector('.side .me').addEventListener('click',e=>{if(e.target.closest('button'))return;$('pfm').classList.contains('hide')?pfOpen():$('pfm').classList.add('hide')});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#pfm,.side .me'))$('pfm').classList.add('hide')});
$('pfm').onclick=e=>{const b=e.target.closest('[data-pf]');if(!b)return;const k=b.dataset.pf;$('pfm').classList.add('hide');
 if(k=='add'){toast('Adding people comes with the real build');return}if(k=='man'){openSet();return}if(k==PRC)return;
 const p=PRF.find(x=>x.id==k),fx=$('pfx');fx.style.setProperty('--c',p.c);fx.innerHTML=`<div><i>${p.id=='gst'?'G':p.n[0]}</i><b>${p.n} · ${p.s}</b><span>Switching…</span></div>`;fx.classList.remove('hide');
 setTimeout(()=>{PRC=k;try{localStorage.setItem('bj2-prof',k)}catch(x){}prfApply();if(p.sp!=null)goSpace(p.sp);else if(k=='me')goSpace(0)},RM?1:450);
 setTimeout(()=>{fx.classList.add('hide');jReply('Switched to '+p.s,k=='gst'?'You’re in Guest, sir. Nothing here gets saved, and your own passwords are locked away.':k=='sch'?'This is your School profile, sir. Its bookmarks, passwords and history are kept apart from Personal.':'Back to Personal, sir. Everything is where you left it.',1)},RM?1:1100)};
prfApply();

/* ===== zoom, share, screenshot, password prompt ===== */
function closeSmall(){let c=0;['pop2','shr','ssc'].forEach(i=>{const e=$(i);if(!e.classList.contains('hide')){e.classList.add('hide');c=1}});if(!$('sso').classList.contains('hide')){ssClose();c=1}return c}
$('zpl').onclick=e=>{const b=e.target.closest('[data-z]');if(b)zoomBy(+b.dataset.z)};
$('zpl').onpointerenter=()=>clearTimeout(zoomBy.t);$('zpl').onpointerleave=()=>{zoomBy.t=setTimeout(()=>$('zpl').classList.add('hide'),1200)};

/* share */
function qr(str,n=25){let h=2166136261;for(const c of str){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}const rnd=()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return(h>>>0)/4294967296};const f=(x,y)=>[[0,0],[n-7,0],[0,n-7]].some(([a,b])=>x>=a&&x<a+7&&y>=b&&y<b+7);
 const fin=(x,y,a,b)=>{const dx=x-a,dy=y-b;return dx==0||dx==6||dy==0||dy==6||(dx>=2&&dx<=4&&dy>=2&&dy<=4)};let r='';for(let y=0;y<n;y++)for(let x=0;x<n;x++){let on;if(f(x,y)){const [a,b]=[[0,0],[n-7,0],[0,n-7]].find(([a,b])=>x>=a&&x<a+7&&y>=b&&y<b+7);on=fin(x,y,a,b)}else on=rnd()>.52;if(on)r+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}return`<svg viewBox="-1 -1 ${n+2} ${n+2}" shape-rendering="crispEdges"><rect x="-1" y="-1" width="${n+2}" height="${n+2}" fill="#fff"/><g fill="#0a1030">${r}</g></svg>`}
function qrReal(u){try{const q=qrcode(0,'M');q.addData(u);q.make();const n=q.getModuleCount();let r='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))r+=`M${x} ${y}h1v1h-1z`;return`<svg viewBox="-2 -2 ${n+4} ${n+4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n+4}" height="${n+4}" fill="#fff"/><path d="${r}" fill="#0a1030"/></svg>`}catch(e){return qr(u)}}
function shOpen(){const t=cur();if(st.lv!='tab'||!/^https?:\/\//i.test(t.url||'')){toast('Open a website first');return}const u=t.url,m=$('shr');
 m.innerHTML=`<div class="sh1"><div class="qr">${qrReal(u)}<span>Point your phone’s camera here</span></div><div><b>${esc(t.t)}</b><span class="su">${esc(u)}</span><div class="sbs">${[['mail','Email it','<rect x="1.5" y="3.5" width="13" height="9" rx="1.5"/><path d="m2 4 6 5 6-5"/>'],['copy','Copy link','<path d="M6.5 9.5l3-3M7 4.5l1.2-1.2a2.5 2.5 0 0 1 3.5 3.5L10.5 8M9 11.5l-1.2 1.2a2.5 2.5 0 0 1-3.5-3.5L5.5 8"/>'],['phone','Send to your phone','<rect x="4.5" y="1.5" width="7" height="13" rx="1.8"/><path d="M7 12.5h2"/>'],['pdf','Save as PDF','<path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13.5h11"/>']].map(x=>`<button data-sh="${x[0]}"><svg width="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${x[2]}</svg>${x[1]}</button>`).join('')}</div></div></div>`;m.classList.remove('hide')}
document.addEventListener('pointerdown',e=>{['shr','pop2','ssc'].forEach(i=>{if(!e.target.closest('#'+i+',#mbtn,#menu'))$(i).classList.add('hide')})});

/* screenshot */
let SS=null;
function ssOpen(){if(st.lv!='tab'){toast('Open a page first');return}$('menu').classList.add('hide');const r=stRect(lift),o=$('sso');SS={r};o.style.cssText=`left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
 o.innerHTML=`<div class="sbx" style="display:none"></div><div class="stb"><span>Drag to pick an area</span><button data-ss="vis">Visible part</button><button data-ss="full">Whole page</button><button data-ss="x" class="x" aria-label="Cancel">×</button></div>`;o.classList.remove('hide')}
function ssClose(){$('sso').classList.add('hide');SS=null}
$('sso').addEventListener('pointerdown',e=>{if(e.target.closest('.stb'))return;const [x,y]=stXY(e);SS.a=[x-SS.r.x,y-SS.r.y];SS.d=1;$('sso').setPointerCapture(e.pointerId)});
$('sso').addEventListener('pointermove',e=>{if(!SS||!SS.d)return;const [x,y]=stXY(e),b=[x-SS.r.x,y-SS.r.y],bx=$('sso').querySelector('.sbx');const l=Math.min(SS.a[0],b[0]),tp=Math.min(SS.a[1],b[1]),w=Math.abs(b[0]-SS.a[0]),h=Math.abs(b[1]-SS.a[1]);bx.style.cssText=`display:block;left:${l}px;top:${tp}px;width:${w}px;height:${h}px`;bx.dataset.sz=Math.round(w)+' × '+Math.round(h);SS.w=w;SS.h=h});
$('sso').addEventListener('pointerup',e=>{if(!SS||!SS.d)return;SS.d=0;if((SS.w||0)>12&&(SS.h||0)>12)ssTake('Area '+Math.round(SS.w)+' × '+Math.round(SS.h))});
$('sso').onclick=e=>{const b=e.target.closest('[data-ss]');if(!b)return;const k=b.dataset.ss;k=='x'?ssClose():ssTake(k=='full'?'Whole page':'Visible part')};
$('ssc').onclick=e=>{const b=e.target.closest('[data-sc]');if(!b)return;$('ssc').classList.add('hide');if(b.dataset.sc=='open')openLib('dl');if(b.dataset.sc=='jay')jReply('What’s in this screenshot?','It’s the '+cur().t+' page, sir. I can pull the text out or explain anything in it.',1)};

new MutationObserver(()=>{document.querySelectorAll('button[aria-label]:not([title])').forEach(b=>b.title=b.getAttribute('aria-label'))}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('scroll',e=>{const t=e.target;if(t===document||t===document.documentElement){if(scrollX||scrollY)scrollTo(0,0)}else if(t&&t.id==='stage'||t&&t.contains&&t.contains($('stage'))){t.scrollTop=0;t.scrollLeft=0}},true);
window.__bj={obOpen,openFind,privOn,openSet,openLib,closeLib,openInt,searchWeb,go,goSpace,out,into,agStart,agStop,get st(){return st},get cam(){return cam},tabs:()=>tabs,setCam:v=>{cam=v;draw()},noJay:()=>{[0,1,2].forEach(i=>jSeen.add(i));jClr();jt.classList.remove('open');jt.innerHTML=''},labels,P,apply};

/* ===== engine wiring ===== */
/* Everything below replaces the mockup's sample data and pretend actions with the engine (window.cipher = H).
   Function declarations here win over the mockup's own ones of the same name. */
var ENG = ST0, SETS = SET0, PICS = {}, picT = 0, ovOn = null, MED = null, NOTE = null, JH = [], DEV = null;
/* every engine reply can be {error} (or null); lists are only ever read through listOf */
function isErr(r) { return !r || typeof r !== "object" || !!r.error; }
function listOf(r, k) { return Array.isArray(r) ? r : r && k && Array.isArray(r[k]) ? r[k] : []; }
var SURF = ["menu", "lib", "set", "ob", "pfm", "si2", "find", "shr", "sso", "ssc", "pop2", "cz", "sr", "pfx"];
var RADIO = { url: "https://ice1.somafm.com/groovesalad-128-mp3", name: "Groove Salad" };
var JAY_SYS = "You are Jay, the assistant inside the Blue Jay browser. Address the user as \"sir\". Never call the user \"bro\". Keep replies short, like a text message.";

/* ---------- tabs and Spaces from the engine ---------- */
function spIdx(id) { const i = S.findIndex((s) => s.id === id); return i < 0 ? 0 : i; }
function dispUrl(url) { if (!url || /^(about|resource|chrome|cipher):/.test(url)) return ""; return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""); }
function tabOf(e, si, old) {
  const url = e.url || "", h = hostOf(url), t = old || { id: "e" + e.id, eid: e.id };
  t.s = si; t.url = url; t.u = dispUrl(url); t.t = e.title || (h || "New tab"); t.fi = e.favicon || (/^(about|resource|chrome|cipher):/.test(url) && url !== "about:blank" ? "icon.png" : "");
  t.f = [inkOf(h || t.t), (h || t.t || "N")[0].toUpperCase()]; t.pg = "real";
  t.loading = !!e.loading; t.asleep = !!e.asleep; t.canBack = !!e.canBack; t.canForward = !!e.canForward;
  return t;
}
/* canvas positions, keyed by Space and URL (tab ids start again every session) */
function posKey(t) { return /^https?:/.test(t.url || "") ? S[t.s].id + " " + t.url : ""; }
function posAll() { try { localStorage.removeItem("bj-pos2"); return JSON.parse(localStorage.getItem("bj-pos3")) || {}; } catch (e) { return {}; } }
function posSave() { try { const o = {}; tabs.forEach((t) => { const k = posKey(t); if (k && !o[k] && t.at) o[k] = t.at; }); localStorage.setItem("bj-pos3", JSON.stringify(o)); } catch (e) {} }
function load() {
  const P0 = posAll();
  tabs = ST0.tabs.map((e) => {
    const si = spIdx(e.space), t = tabOf(e, si), key = posKey(t), p = key && P0[key];
    if (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])) { delete P0[key]; t.at = p; }
    return t;
  });
  closed = S.map(() => []);
}
function realPage(t) {
  const pic = PICS && PICS[t.eid];
  if (pic) return `<div class="pg rpg"><img src="${esc(pic)}" alt="" decoding="async"></div>`;
  return `<div class="pg rpg"><div class="rp0">${fav(t)}<b>${esc(t.t)}</b><span>${esc(hostOf(t.url) || (t.loading ? "Loading…" : ""))}</span></div></div>`;
}
var GO_WANT = null, GO_UNTIL = 0;
function hostGo(t) {
  if (t.eid == null) return;
  GO_WANT = t.eid; GO_UNTIL = performance.now() + 900;
  const sid = S[t.s].id;
  if (ENG.activeSpace !== sid) HOST.switchSpace(sid);
  if (ENG.activeId !== t.eid) HOST.activate(t.eid);
  ENG = { ...ENG, activeSpace: sid, activeId: t.eid };
}
function newTab(si) { si = si == null ? st.sp : si; const sid = S[si].id; if (ENG.activeSpace !== sid) { HOST.switchSpace(sid); ENG = { ...ENG, activeSpace: sid }; } HOST.newTab(); }
function closeTab(id) {
  const t = byId(id); if (!t) return;
  closed[t.s].unshift({ t: t.t, u: t.u, url: t.url, f: t.f, fi: t.fi }); closed[t.s] = closed[t.s].slice(0, 8);
  HOST.closeTab(t.eid); side();
}
function restore(si, i) { const c = closed[si].splice(i, 1)[0]; if (!c) return; const sid = S[si].id; if (ENG.activeSpace !== sid) HOST.switchSpace(sid); HOST.newTab(c.url || undefined); side(); }
function fullUrl(u) { return /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : "https://" + u; }
function openSite(u) { const url = fullUrl(u), ex = tabs.find((t) => t.url === url && t.s === st.sp); if (ex) { go("tab", ex); return; } HOST.newTab(url); }
function searchWeb(q) {
  q = q.trim(); if (!q) return;
  if (!cur().url) { HOST.navigate(q); return; }                 // the new tab page: use it
  const urlish = /^[a-z][a-z0-9+.-]*:\/\//i.test(q) || /^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(q);
  HOST.newTab(urlish ? fullUrl(q) : "resource://cypherui/search.html?q=" + encodeURIComponent(q));
}
function livePage(q) { searchWeb(q); }
function jayText() {}                                          // the mockup's scripted texts are sample data

window.__bjState = (s2) => {
  ENG = s2; const seen = new Set(); let changed = false, born = null;
  for (const e of s2.tabs) {
    const si = spIdx(e.space); let t = tabs.find((x) => x.eid === e.id); seen.add(e.id);
    if (!t) { t = tabOf(e, si); Object.assign(t, { x: NaN, y: NaN }); tabs.push(t); tidy(); mount(t); changed = true; born = t; continue; }
    const key = (x) => JSON.stringify([x.s, x.t, x.u, x.fi, x.loading, x.asleep]), before = key(t), os = t.s;
    tabOf(e, si, t);
    if (os !== si) { t.at = null; tidy(); }
    if (key(t) !== before) { paint(t); changed = true; }
  }
  for (const t of tabs.slice()) if (!seen.has(t.eid)) { t.el.remove(); t.cap.remove(); tabs.splice(tabs.indexOf(t), 1); changed = true; }
  if (changed) { tidy(); labels(); posSave(); if (!flight && st.lv == "space") fly(spaceCam(st.sp)); }
  const a = tabs.find((x) => x.eid === s2.activeId);
  const flying = performance.now() < GO_UNTIL && GO_WANT != null;
  if (flying && s2.activeId === GO_WANT) GO_UNTIL = 0;
  if (a && !flying && (a.id !== st.id || a.s !== st.sp)) {
    lastOf[a.s] = a.id;
    if (st.lv == "tab" || st.lv == "free") { halt(); st = { lv: "tab", sp: a.s, id: a.id }; upK = 1; cam = backCam(a.s); draw(); }
    else if (a === born) { QUIET = true; try { go("tab", a); } finally { QUIET = false; } }   // opened from the canvas: go to it
    else { st.id = a.id; st.sp = a.s; }
  }
  tabs.forEach((t) => t.el.classList.toggle("asleep", !!t.asleep));
  QUIET = true; try { ui(); } finally { QUIET = false; }
  $("meBlk").textContent = (s2.totalBlocked || 0).toLocaleString();
  picsSoon(); planData();
};

/* ---------- tab pictures (sidebar tiles, canvas cards, the card under the page) ---------- */
function picsSoon(ms) { clearTimeout(picT); picT = setTimeout(picsGet, ms == null ? 200 : ms); }
HOST.onPics(() => picsSoon(0));                                 // a tab has a new picture
function picsGet() {
  const order = [...tabs.filter((t) => t.s === st.sp), ...tabs.filter((t) => t.s !== st.sp)].map((t) => t.eid).slice(0, 24);
  return HOST.tabPics(order).then((m) => {
    if (isErr(m)) return; let ch = 0;
    for (const t of tabs) { const v = m[t.eid] || m[String(t.eid)]; if (typeof v == "string" && /^(data:image\/|blob:|\/api\/picture\?)/.test(v) && v !== PICS[t.eid]) { PICS[t.eid] = v; paint(t); ch = 1; } }
    if (ch) side();
  });
}

/* ---------- the page box, overlay and drag strips ---------- */
function geoResize() {
  const w = geoW(), h = geoH(); if (w === W && h === H) return;
  W = w; H = h; VW = W; VH = H;
  tidy(); tabs.forEach((t) => place(t)); THINGS.forEach((t) => t.place()); labels();
  cam = st.lv == "tab" ? backCam(st.sp) : st.lv == "space" ? spaceCam(st.sp) : cam;
  draw();
}
function sendLayout() {
  const c = $("content"); let r = c.getBoundingClientRect();
  if (!r.width) r = { left: CX0, top: CY0, width: geoW(), height: geoH() };
  HOST.layout({ x: r.left + 1, y: r.top + 1, width: r.width - 2, height: r.height - 2 });
}
function surfOpen() {
  const R = { l: CX0, t: CY0, r: innerWidth - CR0, b: innerHeight - CB0 };
  return SURF.some((id) => {
    const e = document.getElementById(id); if (!e || e.classList.contains("hide")) return false;
    const cs = getComputedStyle(e); if (cs.display == "none" || cs.visibility == "hidden") return false;
    const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > R.l && r.left < R.r && r.bottom > R.t && r.top < R.b;
  });
}
function ovSync() {
  const cv = st.lv != "tab" || !!anim || !!view.querySelector(".slideold");
  const was = document.documentElement.classList.contains("cv");
  document.documentElement.classList.toggle("cv", cv);
  if (cv && !was) picsGet();
  const need = cv || surfOpen();
  if (need === ovOn) return;
  ovOn = need; HOST.overlay(need);
  ["drag1", "drag2"].forEach((i) => $(i).classList.toggle("drag", !need));
  sendLayout();                                                // resends the drag strips too
}
let ovQ = 0; const ovSoon = () => { if (!ovQ) ovQ = requestAnimationFrame(() => { ovQ = 0; ovSync(); }); };
const ovMO = new MutationObserver(ovSoon);
SURF.forEach((id) => { const e = document.getElementById(id); if (e) ovMO.observe(e, { attributes: true, attributeFilter: ["class", "style"] }); });
new ResizeObserver(sendLayout).observe($("content"));
addEventListener("resize", () => { geoResize(); sendLayout(); ovSoon(); });

/* ---------- looks and settings ---------- */
function prefsLoad(p) {
  const lk = (SETS || SET0).look || {};
  if (lk.spaces) p.sv = lk.spaces == "marbles" ? "marbles" : "photos";
  if (lk.page) p.pc = lk.page;
  if (lk.sidebar) p.gl = lk.sidebar == "solid" ? "solid" : "clear";
  if (lk.tabs) p.tm = ["title", "grid"].includes(lk.tabs) ? lk.tabs : "list";
  if (lk.change) p.tr = lk.change == "mist" ? "mist" : "zoom";
  if (lk.bg) p.bg = lk.bg; if (lk.ntv) p.ntv = String(lk.ntv);
  if (["dark", "light", "system"].includes(lk.mode)) p.mode = lk.mode;
}
function prefsSave() { const lk = { ...((SETS || SET0).look || {}), spaces: P.sv, page: P.pc, sidebar: P.gl, tabs: P.tm, change: P.tr, bg: P.bg, ntv: P.ntv, mode: P.mode }; HOST.saveSettings({ look: lk, theme: P.mode }); }
try { matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if (P.mode == "system") apply(); }); } catch (e) {}
function spSave() {
  const p = { bjSet: { ...SP }, searchLayout: +SP.layout || 1, searchPreviews: !!SP.pics, blocker: !!SP.ads, disguise: !!SP.disguise, vpn: !!SP.vpn, sleepAfter: Math.max(0, +SP.sleep || 0) };
  HOST.saveSettings(p);
  if (SP.device && SP.device !== spSave.dev) { spSave.dev = SP.device; HOST.setDeviceMode(SP.device); }
}
function spLoad() {
  const s = SETS || SET0; Object.assign(SP, s.bjSet || {});
  SP.layout = String(s.searchLayout || SP.layout); if ("searchPreviews" in s) SP.pics = !!s.searchPreviews;
  if ("blocker" in s) SP.ads = !!s.blocker; if ("disguise" in s) SP.disguise = !!s.disguise; if ("vpn" in s) SP.vpn = !!s.vpn;
  SP.sleep = String("sleepAfter" in s ? Math.max(0, +s.sleepAfter || 0) : 10);
  if (DEV && ["auto", "light", "balanced", "full"].includes(DEV.mode)) SP.device = DEV.mode;
  spSave.dev = SP.device;
}
window.__bjSettings = (s) => {
  const before = JSON.stringify(spacesOf(SETS)); SETS = s;
  if (JSON.stringify(spacesOf(s)) !== before) { location.reload(); return; }   // the carousel is built from the Space list
  prefsLoad(P); spLoad(); apply(); appsData(); sendLayout();
  if (setOpen() && setCat == "spaces" && !setQ) { const m = $("set").querySelector(".smain"), y = m.scrollTop; setDraw(); $("set").querySelector(".smain").scrollTop = y; }
};
function zoomBy(d) {
  const z0 = +((SETS || SET0).pageZoom || 1), v = d == 0 ? 1 : Math.round(Math.max(.5, Math.min(2, z0 + d / 100)) * 100) / 100;
  HOST.saveSettings({ uiScale: v, pageZoom: v });
  const z = $("zpl");
  z.innerHTML = `<button data-z="-10" aria-label="Zoom out">−</button><b>${Math.round(v * 100)}%</b><button data-z="10" aria-label="Zoom in">+</button><button data-z="0" class="rs">Reset</button>`;
  z.classList.remove("hide"); clearTimeout(zoomBy.t); zoomBy.t = setTimeout(() => z.classList.add("hide"), 2400);
  const mz = document.getElementById("mzv"); if (mz) mz.textContent = Math.round(v * 100) + "%";
}
{ const mb = $("mbtn").onclick; $("mbtn").onclick = (e) => { mb(e); const mz = document.getElementById("mzv"); if (mz) mz.textContent = Math.round(+((SETS || SET0).pageZoom || 1) * 100) + "%"; }; }

/* ---------- library: bookmarks, recent pages, downloads, extensions, apps ---------- */
function libData() {
  HOST.downloads().then((l) => { const was = DLS.length; DLS = Array.isArray(l) ? l : []; if (DLS.length !== was && libOpen() && L.v == "dl") libDraw(); });
  HOST.bmList().then((r) => {
    BMS = listOf(r, "items").filter((b) => b && typeof b.url == "string").map((b) => ({ f: 0, t: String(b.title || b.host || b.url), u: b.url, k: inkOf(b.host || b.url) }));
    if (libOpen() && L.v == "bm") libDraw(); starDraw();
  });
  HOST.barData().then((r) => {
    const seen = new Set(), list = [...listOf(r, "recent"), ...listOf(r, "top")].filter((x) => x && typeof x.url == "string" && !seen.has(x.url) && seen.add(x.url));
    HX.splice(0, HX.length, ...list.slice(0, 40).map((x) => ({ d: 0, h: "", t: String(x.title || x.host || x.url), u: x.url, k: inkOf(x.host || x.url), s: 0 })));
    JRN.splice(0, JRN.length); appsData(listOf(r, "top")); if (libOpen() && L.v == "hist" && !document.activeElement.closest("#lib")) libDraw();
  });
  HOST.extList().then((l) => {
    EXI.splice(0, EXI.length, ...listOf(l).filter((x) => x && x.name).map((x) => ({ n: String(x.name), d: x.version ? "Version " + x.version : "", k: inkOf(String(x.name)), on: 1, id: x.id })));
    if (libOpen() && L.v == "ext") libDraw();
  });
}
/* Jay's own apps, first in the list */
var JAPPS = [["Docs", "docs", "#0a84ff"], ["Slides", "slides", "#ff9f0a"], ["Drive", "cloud", "#30d158"], ["Notes", "notes", "#ffd60a"], ["Calendar", "calendar", "#ff453a"], ["Study", "study", "#bf5af2"], ["Forms", "forms", "#64d2ff"], ["YouTube", "watch", "#ff3b30"]].map(([n, u, k]) => ({ n, d: "bluejay://" + u, k, c: "Jay's apps" }));
function appsData(top) {
  const pins = listOf((SETS || SET0).pins).filter((p) => p && typeof p.url == "string");
  if (top) appsData.top = top.filter((x) => x && typeof x.url == "string");
  const src = pins.length ? pins.map((p) => ({ n: String(p.name || hostOf(p.url)), d: p.url, pin: 1 })) : (appsData.top || []).slice(0, 12).map((x) => ({ n: String(x.title || x.host || x.url), d: x.url }));
  APPS.splice(0, APPS.length, ...JAPPS, ...src.map((a) => ({ n: a.n, d: a.d, k: inkOf(a.n), c: "Sites", pin: a.pin })));
  ACAT.splice(0, ACAT.length, "All", "Jay's apps", "Sites");
}
BMF.splice(0, BMF.length, { n: "Bookmarks", ic: "★" });
function planData() {
  const p = ENG.plan || {}, left = (p.left || {}).search, cap = (p.limits || {}).search;
  if (isFinite(left) && isFinite(cap) && +cap > 0) CLD.splice(0, CLD.length, { n: "", left: +left, cap: +cap }); else CLD.splice(0, CLD.length);
}
function vaultData() {
  const redraw = () => { if (setOpen() && setCat == "pw") setDraw(); };
  HOST.vault.status().then((s) => {
    VS = isErr(s) ? null : s;
    if (!VS || !VS.unlocked) { VHL = null; PWS.splice(0, PWS.length); redraw(); return; }
    HOST.vault.health().then((h) => { VHL = isErr(h) ? null : h; redraw(); });
    HOST.vault.list().then((l) => {
      PWS.splice(0, PWS.length, ...listOf(l, "items").filter((x) => x && x.id != null).map((x) => ({ s: String(x.host || x.site || x.name || ""), u: String(x.username || x.user || ""), k: inkOf(String(x.host || x.name || "")), id: x.id })));
      redraw();
    });
  });
}
function devData() {
  HOST.deviceInfo().then((d) => {
    DEV = isErr(d) ? null : d; spLoad();
    if (setOpen() && setCat == "search") setDraw();
    if (!$("ob").classList.contains("hide") && OB.i == 3) obDraw();
  });
}
function starDraw() {
  const t = cur(), b = $("star");
  const show = !!t.u && st.lv == "tab"; b.style.display = show ? "" : "none";
  if (!show) return;
  const id = t.id;
  HOST.bmHas(t.url).then((r) => {
    if (cur().id !== id || st.lv != "tab") return;                // a late reply for a tab that is no longer shown
    const on = !isErr(r) && r.on === true; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.dataset.on = on ? "1" : "";
    b.innerHTML = `<svg width="13" viewBox="0 0 24 24" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>`;
  });
}
$("star").onclick = (e) => {
  e.stopPropagation(); const t = cur(); if (!t.url) return;
  (($("star").dataset.on ? HOST.bmRemove(t.url) : HOST.bmAdd())).then((r) => { if (r && r.error) toast(r.error); else if (!$("star").dataset.on) flyStar(); libData(); });
};
/* library actions without engine support */
$("lib").addEventListener("click", (e) => {
  const g = e.target;
  if (g.closest("[data-exs],[data-exa],[data-dl]")) { e.stopImmediatePropagation(); toast(SOON); }
}, true);

/* ---------- Jay ---------- */
function jSay(s, input) {
  if (!jt.classList.contains("open")) jOpen("");
  jt.querySelector(".msg.typing")?.remove(); jt.querySelectorAll(".mo,.jin").forEach((x) => x.remove());
  jt.insertAdjacentHTML("beforeend", jayLong(s, "")); jTrim();
  if (input !== false) jt.insertAdjacentHTML("beforeend", JIN);
}
const unBro = (s) => String(s).replace(/\bbro\b/gi, "sir");
function jAsk(q) {
  q = q.trim(); if (!q) return;
  jClr(); if (!jt.classList.contains("open")) jOpen("");
  jt.querySelectorAll(".chips,.jin,.msg.typing,.agl,.mo").forEach((x) => x.remove());
  jt.insertAdjacentHTML("beforeend", mine(q) + TYP); jTrim();
  if (NOTE) { const n = NOTE; NOTE = null; HOST.noteAdd({ text: q, url: n.url, title: n.title }).then((r) => jSay(r && r.error ? r.error : "Saved to your notes, sir.")); return; }
  if (AG.on && /^agent[:,]?\s+/i.test(q)) { agentGo(q.replace(/^agent[:,]?\s+/i, "")); return; }
  JH.push({ role: "user", content: q });
  HOST.aiChat({ messages: [{ role: "system", content: JAY_SYS }, ...JH.slice(-12)], withPage: true }).then((r) => {
    const a = r && r.answer ? unBro(r.answer) : (r && r.error) || "I could not reach Jay just now, sir.";
    if (r && r.answer) JH.push({ role: "assistant", content: a });
    jSay(a);
  });
}
function agStart() { AG.on = true; P.ag = true; HOST.saveSettings({ agents: true }); jSay("Agents are on, sir. Start a message with \"Agent:\" and I will do that job in its own tab."); }
function agStop() { AG.on = false; P.ag = false; HOST.saveSettings({ agents: false }); AG.list.forEach((a) => { if (!a.done) HOST.agentStop(a.id); }); AG.list = []; }
function agentGo(task) {
  HOST.agentRun([task]).then((r) => {
    if (r && r.ok) { (r.agents || []).forEach((a) => AG.list.push({ id: a.id, t: a.task })); jSay("On it, sir: " + task); }
    else jSay((r && r.error) || "The agent could not start, sir.");
  });
}
HOST.onAgent((m) => {
  if (!m) return; const a = AG.list.find((x) => x.id === m.id);
  if (/done|stopped|error/.test(m.kind) && a) a.done = 1;
  jSay(unBro(m.text || (a ? a.t + ": " + m.kind : m.kind)), m.kind != "ask");
  if (m.kind == "ask") jt.insertAdjacentHTML("beforeend", `<div class="chips"><button data-agok="1" data-id="${esc(m.id)}">Yes, go ahead</button><button data-agok="0" data-id="${esc(m.id)}">Stop</button></div>`);
});
jt.addEventListener("click", (e) => {
  const b = e.target.closest("[data-agok]"); if (!b) return; e.stopImmediatePropagation();
  const ok = b.dataset.agok == "1", id = b.dataset.id; HOST.agentOk(id, ok); if (!ok) HOST.agentStop(id);
  b.parentNode.remove(); jSay(ok ? "Going ahead, sir." : "Stopped, sir.");
}, true);

/* ---------- media card ---------- */
function setPlaying(on) { playing = on; $("play").innerHTML = on ? PAUSE : PLAY; $("play").setAttribute("aria-label", on ? "Pause" : "Play"); document.documentElement.classList.toggle("playing", on); }
function medPoll() {
  HOST.mediaNow().then((m) => {
    m = isErr(m) ? null : m; MED = m; const b = $("beats"), bb = b.querySelector("b"), sp = b.querySelector("div>span");
    if (m) { bb.textContent = m.title || "Playing"; sp.textContent = m.artist || hostOf(m.url || "") || ""; setPlaying(!!m.playing); }
    else { bb.textContent = RADIO.name; sp.textContent = "Beats · Chill focus radio"; setPlaying(false); }
    bb.title = bb.textContent; sp.title = sp.textContent;          // both lines end in … when they are long
  });
}
$("play").onclick = () => { if (MED) HOST.mediaCmd(MED.id, "toggle"); else HOST.beatsRadio(RADIO.url, RADIO.name); setTimeout(medPoll, 900); };
setInterval(medPoll, 2000);

/* ---------- page tools ---------- */
function rdOpen() { HOST.reader(); }
function trOpen() { toast(SOON); }
function pipOpen() { toast(SOON); }
function privOn() { toast(SOON); }
function ssTake() {
  ssClose();
  HOST.snipShot().then((r) => {
    if (!r || !r.data) { toast((r && r.error) || "Could not take the screenshot"); return; }
    const c = $("ssc"); ssTake.img = r.data;
    c.innerHTML = `<div class="sth"><img src="${esc(r.data)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></div><div><b>Screenshot taken</b><span>Visible part of the page</span></div><button data-sc="copy">Copy</button><button data-sc="save">Save</button><button data-sc="x" aria-label="Close">${XS}</button>`;
    c.classList.remove("hide"); clearTimeout(ssTake.t); ssTake.t = setTimeout(() => c.classList.add("hide"), 6000);
  });
}
$("ssc").onclick = (e) => {
  const b = e.target.closest("[data-sc]"); if (!b) return; $("ssc").classList.add("hide");
  if (b.dataset.sc == "x") return;
  Promise.resolve(new Blob([Uint8Array.from(atob(ssTake.img.split(",")[1]), (c) => c.charCodeAt(0))], { type: "image/png" })).then(async (p) => {
    if (b.dataset.sc == "copy") { await navigator.clipboard.write([new ClipboardItem({ "image/png": p })]); toast("Screenshot copied"); return; }
    const r = await fetch("/api/save?name=" + encodeURIComponent("Blue Jay screenshot.png"), { method: "POST", body: p }), t = await r.text(); toast(r.ok ? "Saved to " + t : t);
  }).catch(() => toast("That did not work"));
};
$("shr").onclick = (e) => {
  const b = e.target.closest("[data-sh]"); if (!b) return;
  $("shr").classList.add("hide");
  if (b.dataset.sh == "copy") { try { navigator.clipboard.writeText(cur().url); } catch (x) {} toast("Link copied"); } else toast(SOON);
};
{ const pf = $("pfm").onclick; $("pfm").onclick = (e) => {
  const b = e.target.closest("[data-pf]"); if (b && b.dataset.pf != "man" && b.dataset.pf != PRC) { $("pfm").classList.add("hide"); toast(SOON); return; } pf(e);
}; }
$("set").addEventListener("click", (e) => {
  if (e.target.closest("[data-snew]")) { e.stopImmediatePropagation(); toast("Adding a Space from here isn’t wired yet"); }
  else if (e.target.closest("[data-sreset]")) { e.stopImmediatePropagation(); tabs.forEach((t) => { t.at = null; }); tidy(); labels(); posSave(); toast("The canvas is tidy again"); }
}, true);
/* the password save prompt from the vault */
const pIc=p=>`<svg width="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
function pwOpen(d) {
  d = d || {}; const host = d.host || hostOf(cur().url), m = $("pop2"); m.className = "ui pop2";
  m.innerHTML = `<div class="ph"><span class="ky">${pIc('<circle cx="5.5" cy="10.5" r="3"/><path d="M7.7 8.3 14 2M11.5 4.5l1.5 1.5"/>')}</span><div><b>Save password for ${esc(host)}?</b><span>${d.username ? esc(d.username) : "Kept in your Blue Jay vault"}</span></div></div>
  <div class="pa"><button data-pwd="save" class="go">Save</button><button data-pwd="never" class="no">Never for this site</button></div>`;
}
$("pop2").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pwd]"); if (!b || b.dataset.pwd == "eye") return; e.stopImmediatePropagation();
  $("pop2").classList.add("hide");
  HOST.vault.savePending(b.dataset.pwd == "never").then((r) => toast(r && r.error ? r.error : b.dataset.pwd == "never" ? "Blue Jay won’t ask again for this site" : "Saved to your vault"));
}, true);
/* sidebar tiles: right-click puts a tab to sleep */
$("side").addEventListener("contextmenu", (e) => {
  const b = e.target.closest("[data-tab]"); if (!b || b.closest("#car")) return; const t = byId(b.dataset.tab); if (!t) return;
  e.preventDefault(); HOST.sleepTab(t.eid); toast("Asleep. It wakes up when you open it.");
});
$("side").addEventListener("auxclick", (e) => { const b = e.target.closest("[data-tab]"); if (e.button === 1 && b && !b.closest("#car")) { e.preventDefault(); closeTab(b.dataset.tab); } });

/* ---------- engine keys and events ---------- */
HOST.onFocusAddress(() => { ask.focus(); ask.value = cur().url || ""; ask.select(); srShow(); });
HOST.onOpenBar(() => { ask.focus(); ask.select(); });
HOST.onNewTab(() => newTab());
HOST.onCloseTab(() => closeTab(cur().id));
HOST.onOpenDisk(() => openInt("bm"));
HOST.onToggleAI(() => { if (jt.classList.contains("open")) jClose(); else { jSay("What do you need, sir?"); jt.querySelector(".jin input")?.focus(); } });
HOST.onSnip(() => ssOpen());
HOST.onReader(() => HOST.reader());
HOST.onBmChanged(() => libData());
HOST.onQuickNote(() => { HOST.noteContext().then((c) => { NOTE = c || {}; jSay("What should the note say, sir?"); jt.querySelector(".jin input")?.focus(); }); });
HOST.onToast((m) => toast(m));
HOST.onOpenCustomize(() => { $("cz").classList.remove("hide"); $("gear").setAttribute("aria-expanded", "true"); });
HOST.onWelcomeShow(() => obOpen());
HOST.onTabPack((p) => { if (p && p.link) { toast(`${(p.tabs || []).length} tabs shared to you`); } });
HOST.vault.onOpen(() => openSet("pw"));
HOST.vault.onLocked(() => vaultData());
HOST.vault.onSavePrompt((d) => { pwOpen(d); $("pop2").classList.remove("hide"); });

/* ---------- first run ---------- */
if (!SET0.welcomedBJ && !navigator.webdriver) obOpen();
new MutationObserver(() => { if ($("ob").classList.contains("hide") && !(SETS || SET0).welcomedBJ) { SETS = { ...(SETS || SET0), welcomed: true, welcomedBJ: true }; HOST.saveSettings({ welcomed: true, welcomedBJ: true }); } })
  .observe($("ob"), { attributes: true, attributeFilter: ["class"] });

/* ---------- start ---------- */
PRF.forEach((p) => { if (p.id !== "gst") p.n = String(SET0.name || "").trim() || "You"; if (p.id === "me") p.d = `${S.map((s) => s.name).join(", ")} · ${tabs.length} tabs`; });
prfApply(); spLoad(); $("meBlk").textContent = (ST0.totalBlocked || 0).toLocaleString(); libData(); vaultData(); devData(); planData(); medPoll(); starDraw();
sendLayout(); ovSync(); picsSoon(300);
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(() => HOST.splashDone())));

/* the engine draws ⋯, Canvas and the star over the page (the page covers anything drawn here) */
var TB_LAST = "";
function topBtns() { try { const sheet = ["lib", "set", "ob", "pfm", "sso", "ssc", "rdm", "prt"].some((i) => { const e = $(i); return e && !e.classList.contains("hide") && e.offsetParent !== null; }), t = st.lv == "tab" && !sheet, o = { tools: t, pill: t, star: !!($("star") && $("star").classList.contains("on")) }, k = JSON.stringify(o); if (k !== TB_LAST) { TB_LAST = k; HOST.topButtons(o); } } catch (e) {} }
setInterval(topBtns, 300);
try { HOST.onHostBtn((k) => { if (k == "menu") $("mbtn").click(); else if (k == "canvas") $("zbtn").click(); else if (k == "star") $("star").click(); }); } catch (e) {}
window.__bjDesk={show:t=>{const s=cam.s,w=t.w*W,h=w*t.r,x=(t.x+w/2-cam.cx)*s,y=(t.y+h/2-cam.cy)*s;   // moves over if it cannot be seen
  if(st.lv!='tab'&&(Math.abs(x)+w*s/2>VW/2-8||y-h*s/2<BAR-VH/2||y+h*s/2>VH/2-DOCK)){st.lv='free';fly({cx:t.x+w/2,cy:t.y+h/2-(BAR-DOCK)/2/s,s},ui)}},THINGS,S,world,view,tidy,labels,ui,draw,go,rel,scaleK,halt,overSpace,toast,esc,cam:()=>cam,st:()=>st,size:()=>[W,H],view0:()=>[VW,VH],open:u=>HOST.newTab(u),
 pin:si=>{tabs.forEach(t=>{if(t.s===si&&!t.at)t.at=[t.x/W,t.y/H]});save()},pages:si=>tabs.filter(t=>t.s===si).map(t=>[t.x/W,t.y/H,1,1]),tabs:()=>tabs,loose:()=>{tabs.forEach(t=>{if(t.s===st.sp)t.at=null});save()}};
{const d=document.createElement('script');d.src='desk.js';document.body.append(d)}

}

}
