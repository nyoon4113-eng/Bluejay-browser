//! The private network: Tor, built in. Websites see the address of the last
//! of three strangers' computers and not this one, and the internet provider
//! sees only that Tor is used. Requests reach it through a proxy that
//! listens on this computer alone.
//!
//! It is closed or open, never in between: from the moment it is wanted
//! until it works, and whenever it fails, nothing is fetched at all.

use arti_client::{TorClient, config::TorClientConfigBuilder};
use prism_net::Route;
use serde_json::{Value, json};
use std::future::Future;
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tor_rtcompat::PreferredRuntime;

type Failure = Box<dyn std::error::Error + Send + Sync>;

/// How long a connection through Tor may take to open.
const PATIENCE: Duration = Duration::from_secs(45);

#[derive(Clone, Default)]
pub enum State {
    #[default]
    Off,
    /// This much of it is done, 0 to 100.
    Starting(u8),
    On(String),
    Failed(String),
}

impl State {
    pub fn json(&self) -> Value {
        match self {
            State::Off => json!({"is": "off"}),
            State::Starting(done) => json!({"is": "starting", "more": done}),
            State::On(at) => json!({"is": "on", "more": at}),
            State::Failed(why) => json!({"is": "failed", "more": why}),
        }
    }
}

/// Takes over how far it is, in the program that runs pages: the network
/// itself is kept by the window's, where its files are.
pub fn told(v: &Value) {
    let more = &v["more"];
    *state() = match v["is"].as_str() {
        Some("starting") => State::Starting(more.as_u64().unwrap_or(0) as u8),
        Some("on") => State::On(more.as_str().unwrap_or("").to_owned()),
        Some("failed") => State::Failed(more.as_str().unwrap_or("").to_owned()),
        _ => State::Off,
    };
}

static STATE: Mutex<State> = Mutex::new(State::Off);

fn state() -> MutexGuard<'static, State> {
    STATE.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn now() -> State {
    state().clone()
}

/// The way requests go while the private network is wanted.
pub fn route() -> Route {
    match now() {
        State::On(at) => Route::Through(at),
        State::Failed(why) => Route::Closed(format!("The private network is not working: {why}")),
        _ => {
            Route::Closed("The private network is still connecting. Try again in a moment.".into())
        }
    }
}

/// Connects to Tor, unless it is on the way or there. `changed` hears of
/// every step. Once connected it stays so until Blue Jay closes; whether it
/// is used is for the fetcher's rules to say.
pub fn start(changed: impl Fn() + Clone + Send + Sync + 'static) {
    {
        let mut s = state();
        if matches!(*s, State::Starting(_) | State::On(_)) {
            return;
        }
        *s = State::Starting(0);
    }
    let thread = std::thread::Builder::new().name("private network".into());
    let _ = thread.spawn(move || {
        let run = || -> Result<(), Failure> {
            let threads = tokio::runtime::Builder::new_multi_thread()
                .worker_threads(2)
                .enable_all()
                .build()?;
            threads.block_on(serve(changed.clone()))
        };
        if let Err(e) = run() {
            *state() = State::Failed(e.to_string());
            changed();
        }
    });
}

async fn serve(changed: impl Fn() + Clone + Send + Sync + 'static) -> Result<(), Failure> {
    let dir = crate::api::folder().join("private network");
    let config = TorClientConfigBuilder::from_directories(dir.join("state"), dir.join("cache"));
    let runtime = PreferredRuntime::current()?;
    let tor = TorClient::with_runtime(runtime)
        .config(config.build()?)
        .create_unbootstrapped_async()
        .await?;
    let step = tokio::spawn({
        let (tor, changed) = (tor.clone(), changed.clone());
        async move {
            loop {
                tokio::time::sleep(Duration::from_millis(400)).await;
                let done = (tor.bootstrap_status().as_frac() * 100.0) as u8;
                if let State::Starting(was) = &mut *state()
                    && *was != done
                {
                    *was = done;
                } else {
                    continue;
                }
                changed();
            }
        }
    });
    let up = tokio::time::timeout(Duration::from_secs(120), tor.bootstrap()).await;
    step.abort();
    up.map_err(|_| "Tor could not be reached. This network may block it.")??;
    let door = TcpListener::bind("127.0.0.1:0").await?;
    *state() = State::On(format!("http://{}", door.local_addr()?));
    changed();
    let open = move |host: String, port: u16| {
        let tor = tor.clone();
        async move { Ok(tor.connect((host.as_str(), port)).await?) }
    };
    loop {
        if let Ok((stream, _)) = door.accept().await {
            tokio::spawn(pass(stream, open.clone()));
        }
    }
}

/// One request to the proxy: `CONNECT name:443`, then whatever the two
/// sides say, unread.
async fn pass<S, F>(mut near: TcpStream, open: impl FnOnce(String, u16) -> F) -> Result<(), Failure>
where
    S: AsyncReadExt + AsyncWriteExt + Unpin,
    F: Future<Output = Result<S, Failure>>,
{
    let mut head = Vec::new();
    while !head.ends_with(b"\r\n\r\n") {
        if head.len() > 8192 {
            return Err("the request is too long".into());
        }
        head.push(near.read_u8().await?);
    }
    let head = String::from_utf8_lossy(&head);
    let to = head
        .strip_prefix("CONNECT ")
        .and_then(|h| h.split(' ').next());
    let to = to.and_then(|t| {
        let (host, port) = t.rsplit_once(':')?;
        Some((host.trim_matches(['[', ']']).to_owned(), port.parse().ok()?))
    });
    let Some((host, port)) = to else {
        near.write_all(b"HTTP/1.1 405 Not Allowed\r\n\r\n").await?;
        return Ok(());
    };
    match tokio::time::timeout(PATIENCE, open(host, port)).await {
        Ok(Ok(mut far)) => {
            near.write_all(b"HTTP/1.1 200 OK\r\n\r\n").await?;
            tokio::io::copy_bidirectional(&mut near, &mut far).await?;
        }
        _ => near.write_all(b"HTTP/1.1 502 Bad Gateway\r\n\r\n").await?,
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};

    #[test]
    fn the_proxy_passes_on_what_is_said() {
        let threads = tokio::runtime::Builder::new_multi_thread()
            .enable_all()
            .build()
            .unwrap();
        let far = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let far_at = far.local_addr().unwrap();
        std::thread::spawn(move || {
            let (mut s, _) = far.accept().unwrap();
            let mut said = [0; 5];
            s.read_exact(&mut said).unwrap();
            assert_eq!(&said, b"hello");
            s.write_all(b"goodbye").unwrap();
        });
        let door = threads.block_on(TcpListener::bind("127.0.0.1:0")).unwrap();
        let at = door.local_addr().unwrap();
        threads.spawn(async move {
            let (near, _) = door.accept().await.unwrap();
            pass(near, |host, port| async move {
                assert_eq!((host.as_str(), port), ("a.example", 443));
                Ok(TcpStream::connect(far_at).await?)
            })
            .await
        });
        let mut s = std::net::TcpStream::connect(at).unwrap();
        s.write_all(b"CONNECT a.example:443 HTTP/1.1\r\nhost: a.example\r\n\r\n")
            .unwrap();
        let mut ok = [0; 19];
        s.read_exact(&mut ok).unwrap();
        assert_eq!(&ok, b"HTTP/1.1 200 OK\r\n\r\n");
        s.write_all(b"hello").unwrap();
        let mut rest = String::new();
        s.read_to_string(&mut rest).unwrap();
        assert_eq!(rest, "goodbye");
    }

    #[test]
    fn nothing_goes_out_before_it_is_open() {
        assert!(matches!(route(), Route::Closed(_)));
    }

    /// Against the real network: `cargo test -- --ignored`.
    #[test]
    #[ignore = "needs the Tor network"]
    fn a_page_comes_through_tor() {
        let _ = rustls::crypto::aws_lc_rs::default_provider().install_default();
        start(|| {});
        let end = std::time::Instant::now() + Duration::from_secs(150);
        let at = loop {
            match now() {
                State::On(at) => break at,
                State::Failed(why) => panic!("{why}"),
                _ if std::time::Instant::now() > end => panic!("too slow"),
                _ => std::thread::sleep(Duration::from_millis(200)),
            }
        };
        let net = prism_net::Fetcher::new();
        let rules = prism_net::Rules {
            route: Route::Through(at),
            ..Default::default()
        };
        net.follow(rules).unwrap();
        let url = prism_net::Url::parse("https://check.torproject.org/api/ip").unwrap();
        let page = String::from_utf8(net.get(&url).unwrap().bytes).unwrap();
        assert!(page.contains("\"IsTor\":true"), "{page}");
    }
}
