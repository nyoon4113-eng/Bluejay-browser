//! What the window's page asks for: its own files, and `/api/...` for the
//! tabs. Websites never get here. They are only ever pictures in the
//! window, drawn by PRISM, so none of their code runs in it.

use crate::draw::{Artist, Frame, Part};
use crate::peeks::Peeks;
use crate::sandbox::Pages;
use crate::search::Searches;
use crate::tabs::{Job, OWN, Tabs};
use include_dir::{Dir, include_dir};
use prism_engine::Held;
use prism_net::Url;
use serde_json::{Value, json};
use std::borrow::Cow;
use std::collections::HashMap;
use std::path::PathBuf;

static UI: Dir = include_dir!("$CARGO_MANIFEST_DIR/ui");

/// What the window's page may load: its own files, and the focus radio.
const RULES: &str = "default-src 'self'; script-src 'self' 'unsafe-inline'; \
    style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; \
    media-src 'self' blob: data: https://ice1.somafm.com; object-src 'none'; base-uri 'none'; form-action 'none'";

/// How far down a page search may look.
const DEEPEST: f32 = 2600.0;

/// The size search shows pages in (see `ui/search-bridge.js`).
const SHOWN: [f32; 2] = [1280.0, 860.0];

pub struct Reply {
    pub status: u16,
    pub kind: &'static str,
    pub more: Vec<(&'static str, String)>,
    pub body: Cow<'static, [u8]>,
}

impl Reply {
    pub fn new(kind: &'static str, body: impl Into<Cow<'static, [u8]>>) -> Reply {
        Reply {
            status: 200,
            kind,
            more: Vec::new(),
            body: body.into(),
        }
    }

    pub fn json(v: &Value) -> Reply {
        Reply::new("application/json", v.to_string().into_bytes())
    }

    pub fn fail(status: u16, why: &str) -> Reply {
        let mut r = Reply::new("text/plain", why.as_bytes().to_vec());
        r.status = status;
        r
    }
}

/// The window's side: its files, Jay and the private network. Everything
/// about websites is asked of the program that runs pages.
#[derive(Clone)]
pub struct Api(Side);

#[derive(Clone)]
enum Side {
    Window(Pages),
    Pages(Web),
}

/// The pages' side.
#[derive(Clone)]
struct Web {
    tabs: Tabs,
    artist: Artist,
    peeks: Peeks,
    searches: Searches,
    /// Which program this is, counted by the window's side.
    born: u32,
}

/// Where Blue Jay keeps its settings, bookmarks and history.
pub fn folder() -> PathBuf {
    let set = |name| std::env::var_os(name).filter(|v| !v.is_empty());
    if let Some(own) = set("BLUE_JAY_DATA") {
        return own.into();
    }
    let base = set("LOCALAPPDATA").or_else(|| set("XDG_DATA_HOME"));
    let base = base.map(PathBuf::from);
    let home = || set("HOME").map(|h| PathBuf::from(h).join(".local/share"));
    let base = base.or_else(home).unwrap_or_else(std::env::temp_dir);
    base.join("Blue Jay")
}

/// A file of Jay's apps: gives it, writes it, or with `gone` deletes it.
fn stored(query: &HashMap<String, String>, body: &[u8]) -> Reply {
    let id = query.get("id").map_or("", String::as_str);
    let plain = |c: char| c.is_ascii_alphanumeric() || c == '-';
    if id.is_empty() || id.len() > 80 || !id.chars().all(plain) {
        return Reply::fail(400, "not the name of a file");
    }
    let dir = folder().join("apps");
    let path = dir.join(id);
    let done = |r: std::io::Result<()>| match r {
        Ok(()) => Reply::json(&Value::Null),
        Err(e) => Reply::fail(500, &format!("The file could not be saved: {e}")),
    };
    if query.contains_key("gone") {
        let _ = std::fs::remove_file(path);
        return Reply::json(&Value::Null);
    }
    if !body.is_empty() {
        let new = dir.join(format!("{id}.new"));
        return done(
            std::fs::create_dir_all(&dir)
                .and_then(|()| std::fs::write(&new, body))
                .and_then(|()| std::fs::rename(&new, &path)),
        );
    }
    match std::fs::read(path) {
        Ok(bytes) => Reply::new("application/octet-stream", bytes),
        Err(_) => Reply::fail(404, "no such file"),
    }
}

/// Saves something a person asked for to their Downloads folder, under a
/// name nothing there has yet.
fn keep(name: &str, body: &[u8]) -> std::io::Result<PathBuf> {
    let home = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"));
    let own = std::env::var_os("BLUE_JAY_DATA").map(PathBuf::from);
    let dir = own.or_else(|| home.map(|h| PathBuf::from(h).join("Downloads")));
    let dir = dir.unwrap_or_else(folder);
    std::fs::create_dir_all(&dir)?;
    let name: String = (name.chars())
        .map(|c| {
            if c.is_control() || r#"\/:*?"<>|"#.contains(c) {
                '_'
            } else {
                c
            }
        })
        .collect();
    let name = name.trim().trim_matches('.');
    let name = if name.is_empty() {
        "Blue Jay file"
    } else {
        name
    };
    let (stem, end) = match name.rsplit_once('.') {
        Some((s, e)) if !s.is_empty() => (s, format!(".{e}")),
        _ => (name, String::new()),
    };
    let mut path = dir.join(name);
    for n in 2..1000 {
        if !path.exists() {
            break;
        }
        path = dir.join(format!("{stem} ({n}){end}"));
    }
    std::fs::write(&path, body)?;
    Ok(path)
}

/// Marks a file as one from the web, so Windows warns before it runs it.
fn came_from_the_web(path: &std::path::Path) {
    if cfg!(windows) {
        let mut mark = path.as_os_str().to_owned();
        mark.push(":Zone.Identifier");
        // Some disks cannot keep such a mark.
        let _ = std::fs::write(mark, "[ZoneTransfer]\r\nZoneId=3\r\n");
    }
}

fn save(text: &[u8]) -> std::io::Result<()> {
    let dir = folder();
    std::fs::create_dir_all(&dir)?;
    // Written beside the old one first, so a crash never leaves half a file.
    let new = dir.join("blue-jay.json.new");
    std::fs::write(&new, text)?;
    std::fs::rename(new, dir.join("blue-jay.json"))
}

fn kind(path: &str) -> &'static str {
    match path.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" => "image/jpeg",
        "woff2" => "font/woff2",
        _ => "application/octet-stream",
    }
}

impl Api {
    pub fn new() -> Api {
        let pages = Pages::default();
        // Before any page can be opened: whoever wants the private network
        // must not be seen without it, not even once.
        let kept = std::fs::read(folder().join("blue-jay.json")).unwrap_or_default();
        let kept: Value = serde_json::from_slice(&kept).unwrap_or_default();
        pages.keep("rules", &kept["settings"]);
        let api = Api(Side::Window(pages.clone()));
        // It starts while the opening plays.
        std::thread::spawn({
            let api = api.clone();
            move || api.rules(&pages, &kept["settings"])
        });
        api
    }

    /// For the program that runs pages.
    pub fn of_pages(born: u32, kept: Option<PathBuf>) -> Api {
        let artist = Artist::start();
        // Get the graphics and the fonts ready while the opening plays. If
        // it does not work out, the first page finds out and says so.
        let warm = artist.clone();
        std::thread::spawn(move || {
            let page = crate::tabs::first_page();
            for part in [Part::Page, Part::All, Part::Over] {
                let _ = warm.draw(0, page.clone(), part, [1100, 512], 1.0, 0.0);
            }
        });
        let tabs = Tabs::new();
        if let Some(folder) = kept {
            tabs.net.use_folder(folder);
        }
        let (peeks, searches) = (Peeks::default(), Searches::default());
        Api(Side::Pages(Web {
            tabs,
            artist,
            peeks,
            searches,
            born,
        }))
    }

    /// The person's settings, for how pages are fetched.
    fn rules(&self, pages: &Pages, settings: &Value) {
        pages.say("rules", settings);
        if settings["vpn"].as_bool().unwrap_or(false) {
            let pages = pages.clone();
            crate::private::start(move || pages.say("way", &crate::private::now().json()));
        }
    }

    /// Answers one request. `target` is its path and query.
    pub fn answer(&self, target: &str, body: &[u8]) -> Reply {
        let Ok(url) = Url::parse("http://blue.jay").and_then(|u| u.join(target)) else {
            return Reply::fail(400, "not an address");
        };
        let Some(call) = url.path().strip_prefix("/api/") else {
            return file(url.path());
        };
        let query: HashMap<String, String> = url.query_pairs().into_owned().collect();
        match &self.0 {
            Side::Window(pages) => self.window(pages, call, &query, target, body),
            Side::Pages(web) => web.answer(call, &query, body),
        }
    }

    fn window(
        &self,
        pages: &Pages,
        call: &str,
        query: &HashMap<String, String>,
        target: &str,
        body: &[u8],
    ) -> Reply {
        let value = || serde_json::from_slice::<Value>(body).unwrap_or_default();
        match call {
            "file" => stored(query, body),
            "save" => match keep(query.get("name").map_or("", String::as_str), body) {
                Ok(path) => Reply::new("text/plain", path.display().to_string().into_bytes()),
                Err(e) => Reply::fail(500, &format!("The file could not be saved: {e}")),
            },
            "warm" => {
                std::thread::spawn(crate::jay::warm);
                Reply::json(&Value::Null)
            }
            "store" if body.is_empty() => {
                let text = std::fs::read(folder().join("blue-jay.json"));
                Reply::new("application/json", text.unwrap_or_else(|_| b"{}".to_vec()))
            }
            "store" => match save(body) {
                Ok(()) => Reply::json(&Value::Null),
                Err(e) => Reply::fail(500, &e.to_string()),
            },
            "rules" => {
                self.rules(pages, &value());
                Reply::json(&Value::Null)
            }
            "size" => {
                pages.say("size", &value());
                Reply::json(&Value::Null)
            }
            // Only for the two programs to say to each other.
            "way" | "bytes" => Reply::fail(404, "no such call"),
            // A file a website gave, into the Downloads folder.
            "keep" => {
                let n = query.get("n").map_or("", String::as_str);
                let file = pages.ask(&format!("/api/bytes?n={}", n.parse().unwrap_or(0_u32)), b"");
                if file.status != 200 {
                    return file;
                }
                match keep(query.get("name").map_or("", String::as_str), &file.body) {
                    Ok(path) => {
                        came_from_the_web(&path);
                        Reply::new("text/plain", path.display().to_string().into_bytes())
                    }
                    Err(e) => Reply::fail(500, &format!("The file could not be saved: {e}")),
                }
            }
            "jay" => {
                let v = value();
                let key = v["key"].as_str().unwrap_or("");
                Reply::json(&crate::jay::ask(key, &v["messages"], &v["tools"]))
            }
            _ => pages.ask(target, body),
        }
    }
}

impl Web {
    fn answer(&self, call: &str, query: &HashMap<String, String>, body: &[u8]) -> Reply {
        let number = |k: &str| query.get(k).and_then(|v| v.parse::<f32>().ok());
        match call {
            "news" => {
                let count = query.get("count").and_then(|c| c.parse().ok());
                let mut news = self.tabs.news(count.unwrap_or(0));
                news["born"] = json!(self.born);
                Reply::json(&news)
            }
            "frame" => {
                let (Some(id), Some(w), Some(h)) = (number("tab"), number("w"), number("h")) else {
                    return Reply::fail(400, "a frame needs a tab and a size");
                };
                let Some(tab) = self.tabs.get(id as u32) else {
                    return Reply::fail(404, "no such tab");
                };
                let scale = number("scale").unwrap_or(1.0);
                let scroll = number("scroll").unwrap_or(0.0);
                let part = match query.get("part").map(String::as_str) {
                    Some("page") => Part::Page,
                    Some("over") => Part::Over,
                    _ => Part::All,
                };
                let size = [w as u32, h as u32];
                let had = query.get("had").map_or("", String::as_str);
                match self.artist.draw(id as u32, tab, part, size, scale, scroll) {
                    Ok(f) => picture(f, had),
                    Err(e) => Reply::fail(500, &e),
                }
            }
            "peek" => {
                let size = [number("w").unwrap_or(1100.0), number("h").unwrap_or(720.0)];
                let of = query.get("of").and_then(|u| Url::parse(u).ok());
                let web = of.filter(|u| matches!(u.scheme(), "http" | "https"));
                let Some(url) = web else {
                    return Reply::fail(400, "not a website");
                };
                let had = number("seen").map(|n| n as u32);
                let deep = number("deep").unwrap_or(0.0).min(DEEPEST);
                let scale = number("scale").unwrap_or(1.0);
                let picture = self.peek(url, size, deep, scale, had);
                picture.unwrap_or_else(|e| Reply::fail(502, &e))
            }
            "search" => {
                let q = query.get("q").map_or("", String::as_str);
                // Somebody types: what they look for is not known to anyone
                // before they ask, if they hide.
                let early = query.get("early").map(String::as_str);
                if early.is_some() && self.tabs.hides() {
                    return Reply::json(&Value::Null);
                }
                let found = self.searches.find(&self.tabs.net, q);
                // They paused: the pictures of the first results will be
                // wanted next.
                if early == Some("2") && found["good"] == true {
                    for one in found["results"].as_array().into_iter().flatten().take(3) {
                        if let Some(url) = one["url"].as_str().and_then(|u| Url::parse(u).ok()) {
                            self.peeks.begin(&self.tabs.net, url, SHOWN);
                        }
                    }
                }
                Reply::json(&found)
            }
            "icon" => self.icon(query.get("of").map_or("", String::as_str)),
            "preview" => self.preview(query.get("of").map_or("", String::as_str)),
            "bytes" => match self.tabs.file(number("n").unwrap_or(0.0) as u32) {
                Some(bytes) => Reply::new("application/octet-stream", bytes),
                None => Reply::fail(404, "no such file"),
            },
            // For Jay's apps: a picture or a calendar somebody gave the
            // address of, and free pictures to use.
            "picture" => self.outside(query, |r| r.mime.starts_with("image/")),
            "calendar" => self.outside(query, |r| {
                String::from_utf8_lossy(&r.bytes).contains("BEGIN:VCALENDAR")
            }),
            "video" => {
                let id = query.get("v").map_or("", String::as_str);
                let video = format!("https://www.youtube.com/watch?v={id}");
                let at = "https://www.youtube.com/oembed?format=json";
                let at = Url::parse_with_params(at, [("url", video)]).ok();
                match at
                    .and_then(|u| self.tabs.net.get(&u).ok())
                    .filter(|r| r.ok())
                {
                    Some(r) => Reply::new("application/json", r.bytes),
                    None => Reply::json(&json!({})),
                }
            }
            "pictures" => {
                let q = query.get("q").map_or("", String::as_str);
                let at = "https://api.openverse.org/v1/images/?page_size=20";
                let answer = Url::parse_with_params(at, [("q", q)]).ok();
                let answer = answer.and_then(|u| self.tabs.net.get(&u).ok());
                match answer.filter(|r| r.ok()) {
                    Some(r) => Reply::new("application/json", r.bytes),
                    None => Reply::json(&json!({"results": []})),
                }
            }
            _ => match serde_json::from_slice(body) {
                Ok(v) => self.tell(call, &v),
                Err(_) => Reply::fail(400, "not JSON"),
            },
        }
    }

    /// Asks something of a tab.
    fn tell(&self, call: &str, v: &Value) -> Reply {
        let n = |k: &str| v[k].as_f64().unwrap_or(0.0) as f32;
        let text = |k: &str| v[k].as_str().unwrap_or("").to_owned();
        let id = v["tab"].as_u64().unwrap_or(0) as u32;
        let node = v["node"].as_u64().unwrap_or(0) as u32;
        let on = |k: &str| v[k].as_bool().unwrap_or(false);
        let held = || Held {
            ctrl: on("ctrl"),
            shift: on("shift"),
            alt: on("alt"),
            meta: on("meta"),
        };
        let at = || [n("x"), n("y")];
        let job = match call {
            "open" if text("url").starts_with("bluejay://") => match Url::parse(&text("url")) {
                Ok(url) if url.scheme() == OWN => Job::Open(url),
                _ => return Reply::json(&json!({"error": "Blue Jay has no such page."})),
            },
            "open" => match prism_net::typed(&text("url")) {
                Some(url) => Job::Open(url),
                None => return Reply::json(&json!({"error": "That is not an address."})),
            },
            "reload" => Job::Reload,
            "rules" => {
                self.tabs.follow(v);
                return Reply::json(&Value::Null);
            }
            "way" => {
                crate::private::told(v);
                self.tabs.route();
                return Reply::json(&Value::Null);
            }
            "find" => return Reply::json(&self.tabs.find(id, text("words"))),
            // The mouse rests on a link.
            "soon" => {
                if let Some(url) = prism_net::typed(&text("url")) {
                    self.tabs.net.prepare(&url);
                }
                return Reply::json(&Value::Null);
            }
            // Out of every site, and what they kept here with it.
            "forget" => {
                self.tabs.net.sign_out();
                self.peeks.clear();
                self.searches.clear();
                return Reply::json(&Value::Null);
            }
            "back" => Job::Back,
            "forward" => Job::Forward,
            "click" => {
                let new = v["new"].as_bool().unwrap_or(false);
                Job::Click([n("x"), n("y")], n("scroll"), new)
            }
            "hover" => Job::Hover(at(), n("scroll")),
            "press" => Job::Press(at(), n("scroll"), held()),
            "drag" => Job::Drag(at(), n("scroll")),
            "release" => Job::Release(at(), n("scroll"), on("new"), held()),
            "wheel" => Job::Wheel(at(), n("scroll"), [n("dx"), n("dy")], held()),
            "scroll" => Job::Scroll(n("y"), n("ratio").max(1.0)),
            "key" => Job::Key {
                down: on("down"),
                node: v["node"].as_u64().map(|n| n as u32),
                key: text("key"),
                code: text("code"),
                held: held(),
            },
            "choose" => Job::Choose(node, n("option") as usize),
            "type" => Job::Type(node, text("text")),
            "send" => Job::Send(node, text("text")),
            "look" => return Reply::json(&self.tabs.look(id).unwrap_or(Value::Null)),
            "size" => {
                let size = [n("w"), n("h")].map(|n| n.clamp(1.0, 16_384.0));
                self.tabs.resize(size);
                return Reply::json(&Value::Null);
            }
            "close" => {
                self.tabs.close(id);
                return Reply::json(&Value::Null);
            }
            _ => return Reply::fail(404, "no such call"),
        };
        self.tabs.send(id, job);
        Reply::json(&Value::Null)
    }

    /// Something from the web for Jay's apps, if it is `right`.
    fn outside(
        &self,
        query: &HashMap<String, String>,
        right: fn(&prism_net::Resource) -> bool,
    ) -> Reply {
        let url = query.get("of").and_then(|u| Url::parse(u).ok());
        let url = url.filter(|u| u.scheme() == "https");
        let got = url.and_then(|u| self.tabs.net.get(&u).ok());
        match got.filter(|r| r.ok() && right(r)) {
            Some(r) if r.mime == "image/svg+xml" => Reply::new("image/svg+xml", r.bytes),
            Some(r) if r.mime.starts_with("image/") => Reply::new("image/png", r.bytes),
            Some(r) => Reply::new("text/plain; charset=utf-8", r.bytes),
            None => Reply::fail(404, "That address did not give the right kind of file."),
        }
    }

    /// A picture of a page no tab shows. With `had` it is the next one after
    /// that, while the page still loads, or word that there is none.
    /// A look at a page, as far down as `deep`.
    fn peek(
        &self,
        url: Url,
        size: [f32; 2],
        deep: f32,
        scale: f32,
        had: Option<u32>,
    ) -> Result<Reply, String> {
        let size = size.map(|n| n.clamp(100.0, 4000.0));
        let Some(look) = self.peeks.look(&self.tabs.net, url, size, had)? else {
            return Ok(Reply::fail(404, "no change"));
        };
        let pixels = [size[0], size[1].max(deep)].map(|n| (n * scale) as u32);
        let frame = (self.artist).draw(look.id, look.page, Part::All, pixels, scale, 0.0)?;
        let mut r = picture(frame, "");
        for (_, about) in &mut r.more {
            about.pop();
            about.push_str(&format!(r#","seen":{},"done":{}}}"#, look.seen, look.done));
        }
        Ok(r)
    }

    /// The picture a page gives for links to it.
    fn preview(&self, page: &str) -> Reply {
        let net = &self.tabs.net;
        let picture = Url::parse(page)
            .ok()
            .filter(|u| u.has_host())
            .and_then(|u| net.get(&u).ok())
            .filter(|r| r.ok())
            .and_then(|r| {
                // It is in the page's head, near the start.
                let start = &r.bytes[..r.bytes.len().min(400_000)];
                let link = preview_of(&String::from_utf8_lossy(start))?;
                prism_net::resolve(&r.url, &link)
            })
            .and_then(|u| net.get(&u).ok())
            .filter(|r| r.ok() && r.mime.starts_with("image/"));
        match picture {
            Some(r) if r.mime == "image/svg+xml" => Reply::new("image/svg+xml", r.bytes),
            // The view looks at the bytes for the other kinds.
            Some(r) => Reply::new("image/png", r.bytes),
            None => Reply::fail(404, "no picture"),
        }
    }

    /// The icon of the site a page is on.
    fn icon(&self, page: &str) -> Reply {
        let at = Url::parse(page).ok().filter(|u| u.has_host());
        let icon = at
            .and_then(|u| u.join("/favicon.ico").ok())
            .and_then(|u| self.tabs.net.get(&u).ok())
            .filter(|r| r.ok());
        match icon {
            Some(r) => Reply::new("image/x-icon", r.bytes),
            None => Reply::fail(404, "no icon"),
        }
    }
}

/// Hands over a drawn picture, or only word that it is the same as the one
/// the window `had`: most changes to a page touch a small part of it.
fn picture(f: Frame, had: &str) -> Reply {
    let mut print = 0xcbf2_9ce4_8422_2325_u64;
    for eight in f.pixels.chunks(8) {
        let mut n = [0; 8];
        n[..eight.len()].copy_from_slice(eight);
        print = (print ^ u64::from_le_bytes(n)).wrapping_mul(0x0100_0000_01b3);
        print ^= print >> 29;
    }
    let print = format!("{print:x}");
    let same = print == had;
    let about = json!({
        "size": f.size, "at": f.at, "scroll": f.scroll, "ground": f.background,
        "moving": f.moving, "print": print, "same": same,
    });
    let pixels = if same { Vec::new() } else { f.pixels };
    let mut r = Reply::new("application/octet-stream", pixels);
    r.more.push(("x-frame", about.to_string()));
    r
}

/// The address of the picture a page gives for links to it: the `content` of
/// its `og:image` or `twitter:image`.
fn preview_of(html: &str) -> Option<String> {
    let find = |name: &str| {
        html.match_indices("<meta").find_map(|(at, _)| {
            let tag = &html[at..];
            let tag = &tag[..tag.find('>')?];
            let named = ['"', '\'']
                .iter()
                .any(|q| tag.contains(&format!("{q}{name}{q}")));
            let value = tag.split_once("content=").filter(|_| named)?.1;
            let quote = value.chars().next().filter(|c| matches!(c, '"' | '\''))?;
            let value = value[1..].split(quote).next()?.trim();
            (!value.is_empty()).then(|| value.replace("&amp;", "&"))
        })
    };
    find("og:image").or_else(|| find("twitter:image"))
}

fn file(path: &str) -> Reply {
    let path = match path.trim_start_matches('/') {
        "" => "index.html",
        p => p,
    };
    match UI.get_file(path) {
        Some(f) => {
            let mut r = Reply::new(kind(path), f.contents());
            // YouTube's player may be on its own page, and nowhere else.
            let rules = match path {
                "watch.html" => format!("{RULES}; frame-src https://www.youtube-nocookie.com"),
                _ => RULES.into(),
            };
            r.more.push(("content-security-policy", rules));
            r
        }
        None => Reply::fail(404, "no such file"),
    }
}

#[cfg(test)]
mod tests {
    use super::preview_of;

    #[test]
    fn a_page_names_its_picture() {
        let page = r#"<meta charset=utf-8><meta content='/t.png' name='twitter:image'>
            <meta property="og:image" content="https://a.org/x.jpg?a=1&amp;b=2">"#;
        assert_eq!(
            preview_of(page).as_deref(),
            Some("https://a.org/x.jpg?a=1&b=2")
        );
        let other = "<meta content='/t.png' name='twitter:image'>";
        assert_eq!(preview_of(other).as_deref(), Some("/t.png"));
        for none in [
            "",
            "<meta",
            "<meta property=\"og:image\">",
            "<meta property='og:image' content=''>",
        ] {
            assert_eq!(preview_of(none), None);
        }
    }
}
