//! What the window's page asks for: its own files, and `/api/...` for the
//! tabs. Websites never get here. They are only ever pictures in the
//! window, drawn by PRISM, so none of their code runs in it.

use crate::draw::Artist;
use crate::tabs::{Job, Tabs};
use include_dir::{Dir, include_dir};
use prism_net::Url;
use serde_json::{Value, json};
use std::borrow::Cow;
use std::collections::HashMap;
use std::path::PathBuf;

static UI: Dir = include_dir!("$CARGO_MANIFEST_DIR/ui");

/// What the window's page may load: its own files, and the focus radio.
const RULES: &str = "default-src 'self'; script-src 'self' 'unsafe-inline'; \
    style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; \
    media-src https://ice1.somafm.com; object-src 'none'; base-uri 'none'; form-action 'none'";

pub struct Reply {
    pub status: u16,
    pub kind: &'static str,
    pub more: Vec<(&'static str, String)>,
    pub body: Cow<'static, [u8]>,
}

impl Reply {
    fn new(kind: &'static str, body: impl Into<Cow<'static, [u8]>>) -> Reply {
        Reply {
            status: 200,
            kind,
            more: Vec::new(),
            body: body.into(),
        }
    }

    fn json(v: &Value) -> Reply {
        Reply::new("application/json", v.to_string().into_bytes())
    }

    fn fail(status: u16, why: &str) -> Reply {
        let mut r = Reply::new("text/plain", why.as_bytes().to_vec());
        r.status = status;
        r
    }
}

#[derive(Clone)]
pub struct Api {
    tabs: Tabs,
    artist: Artist,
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
        let artist = Artist::start();
        // Get the graphics and the fonts ready while the opening plays. If
        // it does not work out, the first page finds out and says so.
        let warm = artist.clone();
        std::thread::spawn(move || {
            let _ = warm.draw(0, crate::tabs::first_page(), [1100, 800], 1.0, 0.0);
        });
        Api {
            tabs: Tabs::new(),
            artist,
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
        let number = |k: &str| query.get(k).and_then(|v| v.parse::<f32>().ok());
        match call {
            "news" => {
                let count = query.get("count").and_then(|c| c.parse().ok());
                Reply::json(&self.tabs.news(count.unwrap_or(0)))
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
                let size = [w as u32, h as u32];
                match self.artist.draw(id as u32, tab, size, scale, scroll) {
                    Ok(f) => {
                        let mut r = Reply::new("application/octet-stream", f.pixels);
                        let about = format!("{},{},{}", f.size[0], f.size[1], u8::from(f.moving));
                        r.more.push(("x-frame", about));
                        r
                    }
                    Err(e) => Reply::fail(500, &e),
                }
            }
            "icon" => self.icon(query.get("of").map_or("", String::as_str)),
            "preview" => self.preview(query.get("of").map_or("", String::as_str)),
            "store" if body.is_empty() => {
                let text = std::fs::read(folder().join("blue-jay.json"));
                Reply::new("application/json", text.unwrap_or_else(|_| b"{}".to_vec()))
            }
            "store" => match save(body) {
                Ok(()) => Reply::json(&Value::Null),
                Err(e) => Reply::fail(500, &e.to_string()),
            },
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
        let job = match call {
            "open" => match prism_net::typed(&text("url")) {
                Some(url) => Job::Open(url),
                None => return Reply::json(&json!({"error": "That is not an address."})),
            },
            "reload" => Job::Reload,
            "back" => Job::Back,
            "forward" => Job::Forward,
            "click" => {
                let new = v["new"].as_bool().unwrap_or(false);
                Job::Click([n("x"), n("y")], n("scroll"), new)
            }
            "hover" => Job::Hover([n("x"), n("y")], n("scroll")),
            "type" => Job::Type(node, text("text")),
            "send" => Job::Send(node, text("text")),
            "look" => return Reply::json(&self.tabs.look(id).unwrap_or(Value::Null)),
            "jay" => {
                let (messages, tools) = (&v["messages"], &v["tools"]);
                return Reply::json(&crate::jay::ask(&text("key"), messages, tools));
            }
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
            r.more.push(("content-security-policy", RULES.into()));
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
