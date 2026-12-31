//! Pictures of pages no tab shows: what search shows beside its results. A
//! page is seen while it still loads: first as it was sent, with its style,
//! then with what its scripts and pictures add.

use crate::tabs::Tab;
use prism_net::{Fetcher, Url};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// How many pages are kept, and how long: going back to a search shows its
/// pictures at once.
const MOST: usize = 12;
const GOOD_FOR: Duration = Duration::from_secs(120);

/// The pages looked at lately, the newest at the end.
#[derive(Clone, Default)]
pub struct Peeks {
    all: Arc<Mutex<Vec<Arc<Peek>>>>,
    turn: Arc<Turn>,
}

/// How long a page that was seen once lets the others go first.
const YIELD: Duration = Duration::from_millis(700);

/// Pages opened together share this computer's cores. How many of them were
/// not seen yet: the slow part of a page, its scripts, waits for those, so
/// that every page is seen early and not the first one twice.
#[derive(Default)]
struct Turn {
    unseen: Mutex<usize>,
    news: Condvar,
}

/// One page on its way to its first look.
struct First(Option<Arc<Turn>>);

impl First {
    fn new(turn: &Arc<Turn>) -> First {
        *lock(&turn.unseen) += 1;
        First(Some(turn.clone()))
    }

    /// The page was seen. The first time, the others get their turn.
    fn seen(&mut self) {
        let Some(turn) = self.leave() else { return };
        let unseen = lock(&turn.unseen);
        let _ = turn.news.wait_timeout_while(unseen, YIELD, |n| *n > 0);
    }

    fn leave(&mut self) -> Option<Arc<Turn>> {
        let turn = self.0.take()?;
        *lock(&turn.unseen) -= 1;
        turn.news.notify_all();
        Some(turn)
    }
}

/// A page that never came keeps nobody waiting.
impl Drop for First {
    fn drop(&mut self) {
        self.leave();
    }
}

struct Peek {
    url: Url,
    size: [f32; 2],
    id: u32,
    born: Instant,
    state: Mutex<State>,
    news: Condvar,
}

#[derive(Default)]
struct State {
    /// How many times the page was seen, and how it looked last.
    seen: u32,
    page: Option<Tab>,
    done: Option<Result<(), String>>,
}

impl State {
    fn see(&mut self, page: Tab) {
        self.seen += 1;
        self.page = Some(page);
    }
}

/// One look at a page.
pub struct Look {
    /// For [`crate::draw::Artist`]: no tab has it.
    pub id: u32,
    pub page: Tab,
    /// Which look at the page this is, from 1 on.
    pub seen: u32,
    /// Whether it is the last.
    pub done: bool,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

impl Peeks {
    /// Looks at the page at `url`, waiting for a look after number `had`.
    /// Without `had` it waits for the last one. There is none if the page
    /// did not change after `had`.
    pub fn look(
        &self,
        net: &Fetcher,
        url: Url,
        size: [f32; 2],
        had: Option<u32>,
    ) -> Result<Option<Look>, String> {
        let peek = self.find(net, url, size);
        let mut state = lock(&peek.state);
        while state.done.is_none() && had.is_none_or(|had| state.seen <= had) {
            state = peek.news.wait(state).unwrap_or_else(|e| e.into_inner());
        }
        if let Some(Err(e)) = &state.done {
            return Err(e.clone());
        }
        let new = had.is_none_or(|had| state.seen > had);
        Ok(state.page.clone().filter(|_| new).map(|page| Look {
            id: peek.id,
            page,
            seen: state.seen,
            done: state.done.is_some(),
        }))
    }

    /// Opens the page at `url`, to look at it soon.
    pub fn begin(&self, net: &Fetcher, url: Url, size: [f32; 2]) {
        self.find(net, url, size);
    }

    /// Lets go of all of them.
    pub fn clear(&self) {
        lock(&self.all).clear();
    }

    /// The page, opened now or a moment ago.
    fn find(&self, net: &Fetcher, url: Url, size: [f32; 2]) -> Arc<Peek> {
        // Never a number a tab has: those count up from 1.
        static NEXT: AtomicU32 = AtomicU32::new(1 << 31);
        let mut all = lock(&self.all);
        all.retain(|p| {
            let failed = matches!(lock(&p.state).done, Some(Err(_)));
            p.born.elapsed() < GOOD_FOR && !failed
        });
        if let Some(peek) = all.iter().find(|p| p.url == url && p.size == size) {
            return peek.clone();
        }
        let peek = Arc::new(Peek {
            url,
            size,
            id: NEXT.fetch_add(1, Ordering::Relaxed),
            born: Instant::now(),
            state: Mutex::default(),
            news: Condvar::new(),
        });
        all.push(peek.clone());
        if all.len() > MOST {
            all.remove(0);
        }
        drop(all);
        // Each on a thread of its own, as pages need a deep stack and may
        // crash.
        let (net, work) = (net.clone(), peek.clone());
        let mut first = First::new(&self.turn);
        let thread = std::thread::Builder::new().stack_size(16 << 20);
        let started = thread.spawn(move || {
            let _crash = Crash(&work);
            let r = crate::tabs::peek(&net, &work.url, work.size, |page| {
                work.see(page);
                first.seen();
            });
            work.end(r);
        });
        if let Err(e) = started {
            peek.end(Err(e.to_string()));
        }
        peek
    }
}

impl Peek {
    fn see(&self, page: Tab) {
        lock(&self.state).see(page);
        self.news.notify_all();
    }

    /// The last look, or why there is none.
    fn end(&self, last: Result<Tab, String>) {
        let mut state = lock(&self.state);
        if state.done.is_none() {
            state.done = Some(last.map(|page| state.see(page)));
        }
        drop(state);
        self.news.notify_all();
    }
}

/// Whoever waits hears of it when a page's thread ends by a crash.
struct Crash<'a>(&'a Peek);

impl Drop for Crash<'_> {
    fn drop(&mut self) {
        if std::thread::panicking() {
            self.0.end(Err("PRISM crashed on this page".into()));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_seen_page_waits_for_the_others_first_look() {
        let turn = Arc::new(Turn::default());
        let (mut one, other) = (First::new(&turn), First::new(&turn));
        let began = Instant::now();
        let late = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(80));
            drop(other);
        });
        one.seen();
        let waited = began.elapsed();
        assert!(
            waited >= Duration::from_millis(75) && waited < YIELD,
            "{waited:?}"
        );
        late.join().unwrap();
        // Its later looks wait for nobody.
        let _third = First::new(&turn);
        let began = Instant::now();
        one.seen();
        assert!(began.elapsed() < Duration::from_millis(40));
    }
}
