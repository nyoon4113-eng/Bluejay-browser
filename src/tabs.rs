//! The tabs: each page is a PRISM engine on its own thread, so a slow page
//! never holds up another one or the window.

use prism_engine::{Engine, Field, Parts};
use prism_net::{Fetcher, Url};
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

/// The scheme of Blue Jay's own pages, like `bluejay://search?q=birds`. The
/// window shows those itself; they are only kept here in the tab's history.
pub const OWN: &str = "bluejay";

/// What the window can ask of a page.
pub enum Job {
    Open(Url),
    Reload,
    Back,
    Forward,
    /// A click at this point of the page, scrolled down this far. With
    /// `true` a link opens in a new tab.
    Click([f32; 2], f32, bool),
    Hover([f32; 2], f32),
    Type(u32, String),
    /// Enter in a text box, holding this text.
    Send(u32, String),
    Resize([f32; 2]),
    /// Says what is on the page, for Jay.
    Look(Sender<Value>),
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
            json!({"node": f.node, "rect": f.rect, "pad": f.pad, "kind": f.kind, "value": f.value, "hint": f.hint})
        });
        json!({
            "id": id, "url": self.url, "title": self.title, "loading": self.loading,
            "error": self.error, "back": self.back, "forward": self.forward,
            "hover": self.hover, "fields": fields.collect::<Vec<_>>(),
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
}

/// Every open tab. Copies share the same tabs.
#[derive(Clone)]
pub struct Tabs {
    board: Arc<(Mutex<Board>, Condvar)>,
    size: Arc<Mutex<[f32; 2]>>,
    pub net: Fetcher,
}

impl Tabs {
    pub fn new() -> Tabs {
        Tabs {
            board: Arc::default(),
            size: Arc::new(Mutex::new([1100.0, 800.0])),
            net: Fetcher::new(),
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
        json!({"count": board.count, "tabs": tabs, "links": links})
    }
}

/// An engine for a page of this size.
fn engine(size: [f32; 2]) -> Engine {
    let parts = Parts {
        shaper: Arc::new(TextShaper::default()),
        beams: false,
        script: Some(prism_engine::glow()),
    };
    Engine::new(parts, size)
}

/// Opens a page that no tab shows, for a picture of it. What it fetches is
/// kept a while, so opening it for real is quick.
pub fn peek(net: &Fetcher, url: &Url, size: [f32; 2]) -> Result<Tab, String> {
    let mut engine = engine(size);
    engine.open(net, url)?;
    engine.load_pictures(net);
    Ok(Tab {
        list: Arc::new(engine.frame()),
        page: 1,
        ..Tab::default()
    })
}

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
    history: Vec<Url>,
    at: usize,
    opened: Instant,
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
    };
    loop {
        // Sleep until told something, or until a timer of the page is due.
        let first = match r.engine.next_tick() {
            Some(due) => {
                let wait = (due - r.clock()).clamp(4.0, 60_000.0) / 1000.0;
                rx.recv_timeout(Duration::from_secs_f64(wait))
            }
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
                for (i, job) in jobs.drain(..).enumerate() {
                    let stale = match job {
                        Job::Resize(_) => size != Some(i),
                        Job::Hover(..) => hover != Some(i),
                        Job::Open(_) => open != Some(i),
                        _ => false,
                    };
                    if !stale {
                        r.job(job);
                    }
                }
            }
            Err(RecvTimeoutError::Timeout) => {
                let now = r.clock();
                r.engine.tick(now);
            }
            Err(RecvTimeoutError::Disconnected) => return,
        }
        r.engine.take_console();
        if r.engine.is_open() && r.engine.changed() {
            r.show();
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
            Job::Open(url) => self.go(url),
            Job::Reload if !self.history.is_empty() => {
                self.tabs.net.forget(&self.history[self.at]);
                self.open();
            }
            Job::Back if self.at > 0 => {
                self.at -= 1;
                self.open();
            }
            Job::Forward if self.at + 1 < self.history.len() => {
                self.at += 1;
                self.open();
            }
            Job::Reload | Job::Back | Job::Forward => {}
            Job::Click([x, y], scroll, new) => {
                let link = self.engine.click(x, y, scroll);
                if let Some(url) = link.and_then(|l| self.engine.resolve(&l)) {
                    self.follow(url, new);
                }
            }
            Job::Hover([x, y], scroll) => {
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
                    self.tell(|t| t.jump = (t.jump.0 + 1, y));
                }
                return;
            }
        }
        self.go(url);
    }

    /// Opens a page after this one.
    fn go(&mut self, url: Url) {
        self.history.truncate(self.at + 1);
        self.history.push(url);
        self.at = self.history.len() - 1;
        self.open();
    }

    /// Opens the page the history is at.
    fn open(&mut self) {
        let url = self.history[self.at].clone();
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
        let opened = self.engine.open(&net, &url);
        self.opened = Instant::now();
        if let Err(e) = opened {
            self.engine.load("");
            self.tell(|t| {
                t.loading = false;
                t.title = url.host_str().unwrap_or("").to_owned();
                t.error = e;
            });
            return;
        }
        // Where it ended up, if it was sent on.
        let url = self.engine.url().unwrap_or(url);
        let title = self.engine.title().unwrap_or_else(|| url.to_string());
        let part = url.fragment().and_then(|p| self.engine.part_at(p));
        self.history[self.at] = url.clone();
        self.tell(|t| {
            t.url = url.into();
            t.title = title;
            t.hover.clear();
            t.page += 1;
            t.jump = (t.jump.0 + 1, part.unwrap_or(0.0));
        });
        self.show();
        if self.engine.load_pictures(&net) {
            self.show();
        }
        self.tell(|t| t.loading = false);
    }

    /// Hands the window what the page looks like now.
    fn show(&mut self) {
        let list = Arc::new(self.engine.frame());
        let fields = self.engine.fields();
        self.tell(|t| {
            t.list = list;
            t.fields = fields;
            t.change += 1;
        });
    }
}
