//! The tabs: each page is a PRISM engine on its own thread, so a slow page
//! never holds up another one or the window.

use prism_engine::{Coming, Engine, Field, Held, Parts, Want};
use prism_net::{Fetcher, Resource, Route, Rules, Url, Visit};
use prism_paint::DisplayList;
use prism_text::TextShaper;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::mpsc::{Receiver, RecvTimeoutError, Sender, channel};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// How much of a page Jay sees: bytes of its words, and links and buttons.
const WORDS: usize = 6_000;
const PRESSES: usize = 70;

/// How many places find-in-page shows.
const FOUND: usize = 1_000;

/// A page may only send itself elsewhere again after this long.
const LOOP: Duration = Duration::from_secs(2);

/// The scheme of Blue Jay's own pages, like `bluejay://search?q=birds`. The
/// window shows those itself; they are only kept here in the tab's history.
pub const OWN: &str = "bluejay";

/// The page a website is shown on by Blue Jay itself. PRISM runs YouTube but
/// does not play video, so its videos play in YouTube's own player for other
/// sites, on `bluejay://watch`.
fn own_page(url: &Url) -> Option<Url> {
    let host = url.host_str()?;
    let host = host.trim_start_matches("www.").trim_start_matches("m.");
    let mut path = url.path_segments()?;
    let (first, second) = (path.next().unwrap_or(""), path.next().unwrap_or(""));
    let asked = |name: &str| url.query_pairs().find(|(k, _)| k == name).map(|q| q.1);
    let video = match (host, first) {
        ("youtu.be", id) => id.to_owned(),
        ("youtube.com", "watch") => asked("v")?.into_owned(),
        ("youtube.com", "shorts" | "embed" | "live") => second.to_owned(),
        _ => return None,
    };
    let plain = |c: char| c.is_ascii_alphanumeric() || c == '-' || c == '_';
    if video.len() != 11 || !video.chars().all(plain) {
        return None;
    }
    let mut to = Url::parse_with_params("bluejay://watch", [("v", video)]).ok()?;
    let start = asked("t").or_else(|| asked("start"));
    let start = start.and_then(|t| t.trim_end_matches('s').parse::<u32>().ok());
    if let Some(start) = start {
        to.query_pairs_mut().append_pair("t", &start.to_string());
    }
    Some(to)
}

/// What the window can ask of a page.
pub enum Job {
    /// Something came for the page's scripts.
    Wake,
    Open(Url),
    Reload,
    Back,
    Forward,
    /// A click at this point of the page, scrolled down this far. With
    /// `true` a link opens in a new tab.
    Click([f32; 2], f32, bool),
    Hover([f32; 2], f32),
    /// The mouse's main button went down there, moved while it was down, and
    /// went up again (which may click, as above).
    Press([f32; 2], f32, Held),
    Drag([f32; 2], f32),
    Release([f32; 2], f32, bool, Held),
    /// The wheel turned by this much over that point, where the page has no
    /// more to scroll.
    Wheel([f32; 2], f32, [f32; 2], Held),
    /// The page is shown from this far down, at so many pixels to one.
    Scroll(f32, f32),
    /// A key went down (or up) in the page, or in a box on it.
    Key {
        down: bool,
        node: Option<u32>,
        key: String,
        code: String,
        held: Held,
    },
    /// An option of a `<select>`, by its number.
    Choose(u32, usize),
    Type(u32, String),
    /// Enter in a text box, holding this text.
    Send(u32, String),
    Resize([f32; 2]),
    /// Says what is on the page, for Jay.
    Look(Sender<Value>),
    /// Says where these words are on the page.
    Find(String, Sender<Vec<Vec<[f32; 4]>>>),
}

/// What the window knows of a tab.
#[derive(Default, Clone)]
pub struct Tab {
    pub url: String,
    pub title: String,
    pub loading: bool,
    /// Why the page could not be opened.
    pub error: String,
    back: bool,
    forward: bool,
    /// The link under the mouse.
    hover: String,
    fields: Vec<Field>,
    /// Where the page asks to be scrolled to, counted so the window can
    /// tell a new wish from an old one.
    jump: (u64, f32),
    /// What the page says to the person, and the box it wants keys to go
    /// to, counted the same way.
    says: (u64, String),
    copies: (u64, String),
    focus: (u64, Option<u32>),
    /// Counts the pages opened, and the changes to what they show.
    pub page: u64,
    pub change: u64,
    pub list: Arc<DisplayList>,
}

impl Tab {
    /// What lies over the page's strips: nothing, only boxes that stay put,
    /// only ones that scroll with the page, or both.
    fn over(&self) -> &'static str {
        let list = &self.list;
        let fixed = |&i: &u32| list.groups[list.items[i as usize].group as usize].fixed;
        let puts = list.lifted.iter().filter(|i| fixed(i)).count();
        match list.lifted.len() {
            0 => "",
            n if n == puts => "fixed",
            _ if puts == 0 => "scrolls",
            _ => "both",
        }
    }

    fn json(&self, id: u32) -> Value {
        let fields = self.fields.iter().map(|f| {
            json!({"node": f.node, "rect": f.rect, "pad": f.pad, "kind": f.kind, "value": f.value, "hint": f.hint, "options": f.options, "chosen": f.chosen})
        });
        json!({
            "id": id, "url": self.url, "title": self.title, "loading": self.loading,
            "error": self.error, "back": self.back, "forward": self.forward,
            "hover": self.hover, "fields": fields.collect::<Vec<_>>(),
            "says": self.says, "copies": self.copies, "focus": self.focus,
            "jumps": self.jump.0, "jump": self.jump.1, "page": self.page,
            "change": self.change, "height": self.list.size[1], "over": self.over(),
        })
    }
}

#[derive(Default)]
struct Board {
    /// Goes up with every change, so the window can wait for the next.
    count: u64,
    tabs: BTreeMap<u32, (Tab, Sender<Job>)>,
    /// Links to open in new tabs.
    links: Vec<String>,
    /// Files that came where a page was asked for, until they are saved.
    files: Vec<(u32, String, Resource)>,
    filed: u32,
}

/// Every open tab. Copies share the same tabs.
#[derive(Clone)]
pub struct Tabs {
    board: Arc<(Mutex<Board>, Condvar)>,
    size: Arc<Mutex<[f32; 2]>>,
    pub net: Fetcher,
    /// Whether the private network is wanted, and the rest of the rules.
    rules: Arc<Mutex<(bool, Rules)>>,
}

impl Tabs {
    /// Fetches the way the person's settings say from now on.
    pub fn follow(&self, settings: &Value) {
        let on = |v: &Value, or: bool| v.as_bool().unwrap_or(or);
        let more = &settings["bjSet"];
        let private = on(&settings["vpn"], false);
        let rules = Rules {
            route: Route::Direct,
            masked: on(&settings["disguise"], false),
            no_trackers: on(&more["track"], true),
            no_ads: on(&settings["blocker"], true),
            secure_first: on(&more["https"], true),
        };
        *self.rules.lock().unwrap_or_else(|e| e.into_inner()) = (private, rules);
        self.route();
    }

    /// Whether the person wants to leave no trace: the mask, or the private
    /// network.
    pub fn hides(&self) -> bool {
        let rules = self.rules.lock().unwrap_or_else(|e| e.into_inner());
        rules.0 || rules.1.masked
    }

    /// Sets the fetcher to the rules, by the way that is open now.
    pub fn route(&self) {
        let (private, mut rules) = (self.rules.lock().unwrap_or_else(|e| e.into_inner())).clone();
        if private {
            rules.route = crate::private::route();
        }
        if let Err(e) = self.net.follow(rules.clone()) {
            // Nothing may slip out another way.
            rules.route = Route::Closed(e);
            let _ = self.net.follow(rules);
        }
        // The window hears of it.
        self.change(|_| {});
    }

    /// How the private network is doing, and what was kept out of pages.
    fn shield(&self) -> Value {
        use crate::private::State;
        let wanted = self.rules.lock().unwrap_or_else(|e| e.into_inner()).0;
        let (state, more) = match crate::private::now() {
            _ if !wanted => ("off", Value::Null),
            State::Off => ("starting", json!(0)),
            State::Starting(done) => ("starting", json!(done)),
            State::On(_) => ("on", Value::Null),
            State::Failed(why) => ("failed", json!(why)),
        };
        json!({"private": state, "more": more, "barred": self.net.barred()})
    }

    pub fn new() -> Tabs {
        Tabs {
            board: Arc::default(),
            size: Arc::new(Mutex::new([1100.0, 800.0])),
            net: Fetcher::new(),
            rules: Arc::default(),
        }
    }

    fn lock(&self) -> MutexGuard<'_, Board> {
        // A page that crashed must not take the others with it.
        self.board.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn change(&self, f: impl FnOnce(&mut Board)) {
        let mut board = self.lock();
        f(&mut board);
        board.count += 1;
        self.board.1.notify_all();
    }

    /// Asks something of a tab, starting it if it is new.
    pub fn send(&self, id: u32, job: Job) {
        let known = self.lock().tabs.get(&id).map(|t| t.1.clone());
        let tx = match (known, &job) {
            (Some(tx), _) => tx,
            (None, Job::Open(_)) => self.start(id),
            // It was closed.
            (None, _) => return,
        };
        if let Err(back) = tx.send(job) {
            // Its thread is gone: the page crashed PRISM. Opening an
            // address starts it afresh.
            if matches!(back.0, Job::Open(_)) {
                let _ = self.start(id).send(back.0);
            }
        }
    }

    fn start(&self, id: u32) -> Sender<Job> {
        let (tx, rx) = channel();
        self.change(|b| {
            let old = b.tabs.remove(&id).map_or(Tab::default(), |t| t.0);
            b.tabs.insert(id, (old, tx.clone()));
        });
        let tabs = self.clone();
        let thread = std::thread::Builder::new()
            .name(format!("tab {id}"))
            // Deep pages need room for recursive parsing and layout.
            .stack_size(16 << 20);
        let _ = thread.spawn(move || {
            let _crash = Crash(&tabs, id);
            run(&tabs, id, &rx);
        });
        tx
    }

    pub fn close(&self, id: u32) {
        self.change(|b| {
            b.tabs.remove(&id);
        });
    }

    /// The size of the page box, for every tab.
    pub fn resize(&self, size: [f32; 2]) {
        *self.size.lock().unwrap_or_else(|e| e.into_inner()) = size;
        for (_, tx) in self.lock().tabs.values() {
            let _ = tx.send(Job::Resize(size));
        }
    }

    pub fn get(&self, id: u32) -> Option<Tab> {
        self.lock().tabs.get(&id).map(|t| t.0.clone())
    }

    /// What is on a tab's page, if one is open.
    pub fn look(&self, id: u32) -> Option<Value> {
        self.get(id).filter(|t| t.page > 0 && t.error.is_empty())?;
        let (tx, rx) = channel();
        self.send(id, Job::Look(tx));
        rx.recv_timeout(Duration::from_secs(10)).ok()
    }

    /// Every tab, once something changed after `count`; or as they are,
    /// after a while without changes.
    pub fn news(&self, count: u64) -> Value {
        let board = self.lock();
        let wait = Duration::from_secs(20);
        let mut board = (self.board.1)
            .wait_timeout_while(board, wait, |b| b.count == count)
            .map_or_else(|e| e.into_inner().0, |w| w.0);
        let links = std::mem::take(&mut board.links);
        let tabs: Vec<Value> = board.tabs.iter().map(|(&id, t)| t.0.json(id)).collect();
        let files = board.files.iter().map(|(n, name, file)| {
            json!({"n": n, "name": name, "size": file.bytes.len(), "from": file.url.as_str()})
        });
        let files: Vec<Value> = files.collect();
        json!({"count": board.count, "tabs": tabs, "links": links, "files": files, "shield": self.shield()})
    }

    /// Hands over a file for saving, once.
    pub fn file(&self, n: u32) -> Option<Vec<u8>> {
        let mut board = self.lock();
        let at = board.files.iter().position(|f| f.0 == n)?;
        Some(board.files.remove(at).2.bytes)
    }

    /// Where words show on a tab's page: the boxes of each place.
    pub fn find(&self, id: u32, words: String) -> Value {
        let (tx, rx) = channel();
        self.send(id, Job::Find(words, tx));
        let found = rx.recv_timeout(Duration::from_secs(10));
        found.map_or(Value::Null, |f| json!(f))
    }
}

/// An engine for a page of this size.
fn engine(size: [f32; 2]) -> Engine {
    let parts = Parts {
        shaper: Arc::new(TextShaper::default()),
        // Pages are styled and laid out on several cores.
        beams: true,
        script: Some(prism_engine::glow()),
    };
    Engine::new(parts, size)
}

/// Opens a page that no tab shows, for a picture of it, and calls `see` each
/// time there is more of it to look at before it is all there. What it fetches is kept a while, so
/// opening it for real is quick.
pub fn peek(
    net: &Fetcher,
    url: &Url,
    size: [f32; 2],
    mut see: impl FnMut(Tab),
) -> Result<Tab, String> {
    let mut page = net.get(url)?;
    if page.url.fragment().is_none() {
        page.url.set_fragment(url.fragment());
    }
    let mut engine = engine(size);
    let look = |engine: &mut Engine| Tab {
        list: Arc::new(engine.frame()),
        page: 1,
        ..Tab::default()
    };
    let mut coming = None;
    if engine.begin(net, &page) {
        see(look(&mut engine));
        coming = engine.fetch_pictures(net);
    }
    engine.finish();
    dress(&mut engine);
    // The pictures that come soon show together, and then the rest: a slow
    // one at the bottom does not hold up those at the top.
    let (began, mut shown) = (Instant::now(), false);
    loop {
        if coming.is_none() {
            coming = engine.fetch_pictures(net);
        }
        let Some(some) = &mut coming else { break };
        engine.take_pictures(some, SOON / 4);
        if some.done() {
            coming = None;
        } else if !shown && began.elapsed() > SOON {
            shown = true;
            see(look(&mut engine));
        }
        if began.elapsed() > PATIENCE {
            break;
        }
    }
    Ok(look(&mut engine))
}

/// Waits for style sheets that the scripts of a page asked for again, as when
/// they write its head anew: without them it is bare text.
fn dress(engine: &mut Engine) {
    let began = Instant::now();
    while began.elapsed() < DRESSED && engine.run_script(BARE).is_err() {
        let until = began.elapsed() + Duration::from_millis(30);
        while began.elapsed() < until {
            let now = began.elapsed().as_secs_f64() * 1000.0;
            if engine.next_tick().is_some_and(|due| due <= now) {
                engine.tick(now);
            }
            std::thread::sleep(Duration::from_millis(3));
        }
    }
}

/// Fails while the page has a style sheet with nothing in it.
const BARE: &str = "for (const l of document.querySelectorAll('link[rel=stylesheet i][href]')) {
    let n = 1;
    try { n = l.sheet ? l.sheet.cssRules.length : 0; } catch {}
    if (!n) throw 0;
}";
const DRESSED: Duration = Duration::from_secs(4);

/// How long pictures may take to be in the second look at a page, and how
/// long the last look waits for all of them.
const SOON: Duration = Duration::from_millis(160);
const PATIENCE: Duration = Duration::from_secs(4);

/// A page with every common style of text, laid out and ready to draw. Making
/// it loads the fonts, so the first real page does not wait for them.
pub fn first_page() -> Tab {
    let mut engine = engine([1100.0, 800.0]);
    engine.load(
        "<h1>Blue Jay</h1><p>The <b>premium</b> <i>AI</i> browser<p style='font-family: \
         sans-serif'>The <b>premium</b> browser <code>1</code><script>var a = 1</script>",
    );
    Tab {
        list: Arc::new(engine.frame()),
        ..Tab::default()
    }
}

/// Tells the window when a tab's thread ends by a crash.
struct Crash<'a>(&'a Tabs, u32);

impl Drop for Crash<'_> {
    fn drop(&mut self) {
        if std::thread::panicking() {
            self.0.change(|b| {
                if let Some((tab, _)) = b.tabs.get_mut(&self.1) {
                    tab.loading = false;
                    tab.error = "PRISM crashed on this page".into();
                }
            });
        }
    }
}

/// One tab's thread, until the tab is closed.
struct Runner<'a> {
    tabs: &'a Tabs,
    id: u32,
    engine: Engine,
    /// The pages before and after the open one.
    history: Vec<Visit>,
    at: usize,
    opened: Instant,
    /// Its pictures that are still on their way.
    coming: Option<Coming>,
    /// Some came that do not show yet.
    waiting: bool,
    /// When the page was last drawn anew, and how long that took.
    shown: (Instant, Duration),
    /// How often the page wrote itself another address since it opened.
    moves: usize,
    /// The next page takes the place of this one.
    replacing: bool,
}

fn run(tabs: &Tabs, id: u32, rx: &Receiver<Job>) {
    let size = *tabs.size.lock().unwrap_or_else(|e| e.into_inner());
    let mut r = Runner {
        tabs,
        id,
        engine: engine(size),
        history: Vec::new(),
        at: 0,
        opened: Instant::now(),
        coming: None,
        waiting: false,
        shown: (Instant::now(), Duration::ZERO),
        moves: 0,
        replacing: false,
    };
    let all = tabs.clone();
    r.engine
        .set_waker(Arc::new(move || all.send(id, Job::Wake)));
    loop {
        // Sleep until told something, until a timer of the page is due, or
        // for a moment while its pictures come.
        let due = r.engine.next_tick().map(|due| {
            let wait = (due - r.clock()).clamp(0.0, 60_000.0) / 1000.0;
            Duration::from_secs_f64(wait)
        });
        let moment = r.coming.is_some().then_some(Duration::from_millis(12));
        // A change that is held back a little (see `rest`) must still show.
        let held = r.engine.is_open() && r.engine.changed();
        let held = held.then(|| r.rest().max(Duration::from_millis(1)));
        let first = match due.into_iter().chain(moment).chain(held).min() {
            Some(wait) => rx.recv_timeout(wait),
            None => rx.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match first {
            Ok(job) => {
                // Of the sizes and mouse moves waiting, only the last counts.
                let mut jobs: Vec<Job> = std::iter::once(job).chain(rx.try_iter()).collect();
                let last = |f: fn(&Job) -> bool| jobs.iter().rposition(f);
                let size = last(|j| matches!(j, Job::Resize(_)));
                let hover = last(|j| matches!(j, Job::Hover(..)));
                let open = last(|j| matches!(j, Job::Open(_)));
                let scroll = last(|j| matches!(j, Job::Scroll(..)));
                for (i, job) in jobs.drain(..).enumerate() {
                    let stale = match job {
                        Job::Resize(_) => size != Some(i),
                        Job::Hover(..) => hover != Some(i),
                        Job::Open(_) => open != Some(i),
                        Job::Scroll(..) => scroll != Some(i),
                        _ => false,
                    };
                    if !stale {
                        r.job(job);
                    }
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        let now = r.clock();
        if r.engine.next_tick().is_some_and(|due| due <= now) {
            r.engine.tick(now);
        }
        r.wants();
        r.pictures();
        r.engine.take_console();
        if r.engine.is_open() && r.engine.changed() && r.rest().is_zero() {
            r.show();
            // It may show pictures it did not before.
            if r.coming.is_none() {
                r.coming = r.engine.fetch_pictures(&tabs.net);
            }
        }
    }
}

impl Runner<'_> {
    /// Milliseconds since the page opened.
    fn clock(&self) -> f64 {
        self.opened.elapsed().as_secs_f64() * 1000.0
    }

    fn tell(&self, f: impl FnOnce(&mut Tab)) {
        self.tabs.change(|b| {
            if let Some((tab, _)) = b.tabs.get_mut(&self.id) {
                f(tab);
            }
        });
    }

    fn job(&mut self, job: Job) {
        match job {
            Job::Wake => {}
            Job::Open(url) => self.go(url.into()),
            Job::Reload if !self.history.is_empty() => {
                self.tabs.net.forget(&self.history[self.at].url);
                self.open();
            }
            Job::Reload => {}
            Job::Back => self.step(-1),
            Job::Forward => self.step(1),
            Job::Click([x, y], scroll, new) => {
                let link = self.engine.click(x, y, scroll);
                if let Some(url) = link.and_then(|l| self.engine.resolve(&l)) {
                    self.follow(url, new);
                }
            }
            Job::Press([x, y], scroll, held) => {
                // Its button is on the way down: a link's page may come now.
                let link = self.engine.link_at(x, y, scroll);
                if let Some(url) = link.and_then(|l| self.engine.resolve(&l)) {
                    self.soon(&url);
                }
                self.engine.press(x, y, scroll, held);
            }
            Job::Drag([x, y], scroll) => self.engine.hover(x, y - scroll, scroll),
            Job::Release([x, y], scroll, new, held) => {
                let link = self.engine.release(x, y, scroll, held);
                if let Some(url) = link.and_then(|l| self.engine.resolve(&l)) {
                    self.follow(url, new);
                }
            }
            Job::Wheel([x, y], scroll, by, held) => {
                self.engine.wheel([x, y - scroll], scroll, by, held);
            }
            Job::Scroll(y, ratio) => self.engine.scrolled(y, ratio),
            Job::Key {
                down,
                node,
                key,
                code,
                held,
            } => {
                self.engine.key(down, node, &key, &code, held);
            }
            Job::Choose(node, option) => self.engine.choose(node, option),
            Job::Hover([x, y], scroll) => {
                self.engine.hover(x, y - scroll, scroll);
                let link = self.engine.link_at(x, y, scroll);
                let link = link.and_then(|l| self.engine.resolve(&l));
                let link = link.map_or(String::new(), String::from);
                let same = self.tabs.get(self.id).is_some_and(|t| t.hover == link);
                if !same {
                    self.tell(|t| t.hover = link);
                }
            }
            Job::Type(node, text) => self.engine.type_in(node, &text),
            Job::Send(node, text) => {
                self.engine.type_in(node, &text);
                if let Some(url) = self.engine.send_form(node) {
                    self.follow(url, false);
                }
            }
            Job::Resize(size) => self.engine.resize(size),
            Job::Find(words, to) => {
                let _ = to.send(self.engine.find(&words, FOUND));
            }
            Job::Look(to) => {
                let look = self.look();
                // Whoever asked may have stopped waiting.
                let _ = to.send(look);
            }
        }
    }

    /// What Jay sees of the page. Password boxes are left out: he never
    /// learns of them, so he cannot read or fill one.
    fn look(&mut self) -> Value {
        let fields = self.engine.fields().into_iter();
        let fields: Vec<Value> = fields
            .filter(|f| f.kind != "password")
            .map(|f| {
                json!({"node": f.node, "rect": f.rect, "type": f.kind, "value": f.value, "hint": f.hint})
            })
            .collect();
        let presses = self.engine.presses(PRESSES).into_iter();
        let presses: Vec<Value> = presses
            .map(|p| json!({"rect": p.rect, "text": p.text, "link": p.link, "sends": p.sends}))
            .collect();
        json!({"text": self.engine.text(WORDS), "fields": fields, "presses": presses})
    }

    /// Asks for a page somebody seems about to go to.
    fn soon(&self, url: &Url) {
        let part = |u: &Url| {
            let mut u = u.clone();
            u.set_fragment(None);
            u
        };
        if part(url) != part(&self.history[self.at].url) {
            self.tabs.net.prepare(url);
        }
    }

    /// Follows a link. One to a part of this page only scrolls to it.
    fn follow(&mut self, url: Url, new: bool) {
        // Blue Jay's own pages are not for websites to open.
        if url.scheme() == OWN {
            return;
        }
        if new {
            self.tabs.change(|b| b.links.push(url.into()));
            return;
        }
        if let (Some(mut here), Some(part)) = (self.engine.url(), url.fragment()) {
            here.set_fragment(Some(part));
            if here == url {
                if let Some(y) = self.engine.part_at(part) {
                    self.jump(y);
                }
                return;
            }
        }
        let from = self.engine.url();
        let form = self.engine.take_form();
        self.go(Visit { url, form, from });
    }

    fn jump(&mut self, y: f32) {
        self.engine.scrolled(y, 1.0);
        self.tell(|t| t.jump = (t.jump.0 + 1, y));
    }

    /// So many pages back, or on.
    fn step(&mut self, steps: isize) {
        // Pages made of scripts keep steps of their own.
        let within = match steps {
            -1 => self.moves > 0,
            _ => true,
        };
        if within && self.engine.step(steps as i32) {
            self.moves = self.moves.saturating_add_signed(steps);
            return;
        }
        let to = self.at.checked_add_signed(steps);
        if let Some(to) = to.filter(|&to| to < self.history.len()) {
            self.at = to;
            self.open();
        }
    }

    /// Does what the page's scripts asked for.
    fn wants(&mut self) {
        for want in self.engine.take_wants() {
            match want {
                Want::Go(ref to) | Want::Replace(ref to) => {
                    let again = self.engine.url().is_some_and(|u| u.as_str() == to);
                    if again && self.opened.elapsed() < LOOP {
                        continue;
                    }
                    if let Ok(url) = Url::parse(to) {
                        self.replacing = matches!(want, Want::Replace(_));
                        self.follow(url, false);
                        self.replacing = false;
                    }
                }
                Want::Open(to) => self.tabs.change(|b| b.links.push(to)),
                // One that reloads itself at once would never stop.
                Want::Reload if self.opened.elapsed() > LOOP => self.job(Job::Reload),
                Want::Reload => {}
                Want::Back(n) => self.step(n as isize),
                Want::Scroll(y) => self.tell(|t| t.jump = (t.jump.0 + 1, y)),
                Want::Say(text) => {
                    let text = text.chars().take(300).collect();
                    self.tell(|t| t.says = (t.says.0 + 1, text));
                }
                Want::Copy(text) => self.tell(|t| t.copies = (t.copies.0 + 1, text)),
                Want::Focus(node) => self.tell(|t| t.focus = (t.focus.0 + 1, node)),
                Want::Moved(pushed) => self.renamed(pushed),
            }
        }
    }

    /// The page has another address now, though it is the same page.
    fn renamed(&mut self, pushed: bool) {
        let Some(url) = self.engine.url() else { return };
        // A video pressed on YouTube: its player is a page of Blue Jay's.
        if own_page(&url).is_some() {
            return self.go(url.into());
        }
        self.moves += usize::from(pushed);
        self.history[self.at] = url.clone().into();
        let (title, back) = (self.engine.title(), self.at > 0 || self.moves > 0);
        self.tell(|t| {
            t.url = url.into();
            t.title = title.unwrap_or(std::mem::take(&mut t.title));
            t.back = back;
        });
    }

    /// How long to wait before the page is drawn anew: one that changes all
    /// the time should not keep the computer busy with nothing else.
    fn rest(&self) -> Duration {
        let rest = (self.shown.1 * 2).clamp(Duration::from_millis(14), Duration::from_millis(400));
        rest.saturating_sub(self.shown.0.elapsed())
    }

    /// Opens a page after this one.
    fn go(&mut self, mut visit: Visit) {
        if let Some(own) = own_page(&visit.url) {
            visit = own.into();
        }
        self.history
            .truncate(self.at + usize::from(!self.replacing));
        self.history.push(visit);
        self.at = self.history.len() - 1;
        self.open();
    }

    /// Opens the page the history is at.
    fn open(&mut self) {
        // Of the page before, nothing more is needed.
        self.coming = None;
        self.moves = 0;
        let visit = self.history[self.at].clone();
        let url = visit.url.clone();
        let (back, forward) = (self.at > 0, self.at + 1 < self.history.len());
        self.tell(|t| {
            t.url = url.to_string();
            t.loading = true;
            t.error.clear();
            (t.back, t.forward) = (back, forward);
        });
        if url.scheme() == OWN {
            self.engine.load("");
            let query = url.query_pairs().find(|(k, _)| k == "q");
            let title = query.map_or_else(
                || {
                    // `bluejay://docs` is Docs.
                    let mut name = url.host_str().unwrap_or("Blue Jay").to_owned();
                    name[..1].make_ascii_uppercase();
                    name
                },
                |(_, q)| q.into_owned(),
            );
            self.tell(|t| {
                t.title = title;
                t.loading = false;
                t.hover.clear();
                t.fields.clear();
                t.page += 1;
            });
            return;
        }
        let net = self.tabs.net.clone();
        let early = match net.visit(&visit) {
            Ok(file) if !Engine::can_show(&file) => return self.save(file),
            Ok(page) => {
                self.opened = Instant::now();
                // The page as it was sent is there to read while its
                // scripts come and run.
                let early = self.engine.begin(&net, &page);
                if early {
                    self.arrived(&url);
                    self.coming = self.engine.fetch_pictures(&net);
                }
                self.engine.finish();
                early
            }
            Err(e) => {
                self.engine.load("");
                self.tell(|t| {
                    t.loading = false;
                    t.title = url.host_str().unwrap_or("").to_owned();
                    t.error = e;
                });
                return;
            }
        };
        match early {
            true => self.show(),
            false => self.arrived(&url),
        }
        // Those that are on their way go on; the rest is asked for then.
        if self.coming.is_none() {
            self.coming = self.engine.fetch_pictures(&net);
        }
        if self.coming.is_none() {
            self.tell(|t| t.loading = false);
        }
    }

    /// Shows the page that opened, asked for at `url`. The window hears of
    /// it and of what it looks like at once, so it never has the size of one
    /// page and the picture of another.
    fn arrived(&mut self, url: &Url) {
        // Where it ended up, if it was sent on.
        let url = self.engine.url().unwrap_or_else(|| url.clone());
        let title = self.engine.title().unwrap_or_else(|| url.to_string());
        let part = url.fragment().and_then(|p| self.engine.part_at(p));
        self.engine.scrolled(part.unwrap_or(0.0), 1.0);
        // A form is not sent again by going back to where it led.
        self.history[self.at] = url.clone().into();
        self.show_with(|t| {
            t.url = url.into();
            t.title = title;
            t.hover.clear();
            t.page += 1;
            t.jump = (t.jump.0 + 1, part.unwrap_or(0.0));
        });
    }

    /// A file came, and not a page: it is for saving, and the page before it
    /// stays.
    fn save(&mut self, file: Resource) {
        let last = file.url.path_segments().and_then(|mut p| p.next_back());
        let name = file.save_as.clone().filter(|n| !n.is_empty());
        let name = name.unwrap_or_else(|| last.unwrap_or("").to_owned());
        self.tabs.change(|b| {
            b.filed += 1;
            b.files.push((b.filed, name, file));
        });
        if self.history.len() > 1 && self.engine.is_open() {
            self.history.remove(self.at);
            self.at = self.at.saturating_sub(1).min(self.history.len() - 1);
            let url = self.history[self.at].url.to_string();
            let (back, forward) = (self.at > 0, self.at + 1 < self.history.len());
            self.tell(|t| {
                t.url = url;
                t.loading = false;
                (t.back, t.forward) = (back, forward);
            });
            self.coming = self.engine.fetch_pictures(&self.tabs.net.clone());
            return;
        }
        self.engine.load("");
        self.tell(|t| {
            t.loading = false;
            t.title = "Download".into();
            t.error = "This was a file, so Blue Jay saved it to your Downloads folder.".into();
        });
    }

    /// Puts the pictures that came into the page. It is drawn anew when all
    /// are here, or some are and it was not a moment ago: a long page takes
    /// a while to lay out, and should not do little else.
    fn pictures(&mut self) {
        let Some(coming) = &mut self.coming else {
            return;
        };
        self.waiting |= self.engine.take_pictures(coming, Duration::ZERO);
        let done = coming.done();
        let rest = (self.shown.1 * 4).max(Duration::from_millis(90));
        if self.waiting && (done || self.shown.0.elapsed() > rest) {
            self.show();
        }
        if done {
            // With these in place it may turn out to need more.
            self.coming = self.engine.fetch_pictures(&self.tabs.net.clone());
            if self.coming.is_none() {
                self.tell(|t| t.loading = false);
            }
        }
    }

    /// Hands the window what the page looks like now.
    fn show(&mut self) {
        self.show_with(|_| {});
    }

    fn show_with(&mut self, more: impl FnOnce(&mut Tab)) {
        let start = Instant::now();
        self.waiting = false;
        let list = Arc::new(self.engine.frame());
        let fields = self.engine.fields();
        let title = self.engine.title();
        self.tell(|t| {
            t.list = list;
            t.title = title.unwrap_or(std::mem::take(&mut t.title));
            t.fields = fields;
            t.change += 1;
            more(t);
        });
        self.shown = (Instant::now(), start.elapsed());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn youtube_plays_on_a_page_of_blue_jays_own() {
        let at = |u: &str| own_page(&Url::parse(u).unwrap()).map(String::from);
        let one = Some("bluejay://watch?v=dQw4w9WgXcQ".to_owned());
        for same in [
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x",
            "https://youtu.be/dQw4w9WgXcQ?si=1",
            "https://m.youtube.com/shorts/dQw4w9WgXcQ",
        ] {
            assert_eq!(at(same), one, "{same}");
        }
        let later = at("https://youtu.be/dQw4w9WgXcQ?t=42s");
        assert_eq!(later.as_deref(), Some("bluejay://watch?v=dQw4w9WgXcQ&t=42"));
        for other in [
            "https://www.youtube.com/watch?v=<script>x",
            "https://www.youtube.com/about",
            "https://www.youtube.com/",
            "https://www.youtube.com/results?search_query=blue+jays",
            "https://a.org/watch?v=dQw4w9WgXcQ",
        ] {
            assert_eq!(at(other), None, "{other}");
        }
    }
}
