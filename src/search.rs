//! Finds pages for Blue Jay's own search page: asks a search engine for its
//! plain page of results and picks the results out of it.

use prism_net::{Fetcher, Url};
use serde_json::{Value, json};
use std::sync::mpsc::channel;
use std::sync::{Arc, Mutex, MutexGuard, OnceLock};
use std::time::{Duration, Instant};

/// How many results to show.
const MOST: usize = 10;

/// Results that [`fit`] at least this well are worth showing.
const GOOD: f32 = 0.5;
/// How much of it each result must be about when the whole was not good.
const CLOSE: f32 = 0.6;

struct Found {
    url: String,
    title: String,
    snippet: String,
}

/// A search engine: where to ask, and how to read its answer.
type Finder = (&'static str, fn(&str) -> Vec<Found>);

const FINDERS: [Finder; 2] = [
    ("https://www.bing.com/search", bing),
    ("https://html.duckduckgo.com/html/", duck),
];

/// Small words that say little about what is looked for.
const SMALL: &str = " a an and are as at be but by can do does for from how i in is it me my of on or \
    should that the their there these they this to was what whats when where which who whose why \
    will with would you your ";

/// The words that matter, without their plural `s`.
fn words_of(text: &str) -> Vec<String> {
    let all = text.to_lowercase();
    let words = all.split(|c: char| !c.is_alphanumeric());
    words
        .filter(|w| !w.is_empty() && !SMALL.contains(&format!(" {w} ")))
        .map(one_of)
        .map(str::to_owned)
        .collect()
}

/// A word without its plural: volcanoes, jays.
fn one_of(word: &str) -> &str {
    let oes = word.strip_suffix("es").filter(|w| w.ends_with('o'));
    let one = oes.or_else(|| word.strip_suffix('s'));
    one.filter(|w| w.len() > 2).unwrap_or(word)
}

/// How much of what was looked for one result is about, 0 to 1.
fn about(f: &Found, wanted: &[String]) -> f32 {
    if wanted.is_empty() {
        return 1.0;
    }
    let text = format!("{} {} {}", f.title, f.snippet, f.url).to_lowercase();
    let has = wanted.iter().filter(|w| text.contains(w.as_str())).count();
    has as f32 / wanted.len() as f32
}

/// How much of what was looked for the first results are about, 0 to 1. A
/// search engine may answer a browser it does not know with only one of the
/// words in mind, and such results are worse than none.
fn fit(found: &[Found], wanted: &[String]) -> f32 {
    let first = &found[..found.len().min(5)];
    if first.is_empty() {
        return 0.0;
    }
    first.iter().map(|f| about(f, wanted)).sum::<f32>() / first.len() as f32
}

/// Searches of the last minutes, so that one made while somebody types is
/// there when Enter is pressed. Asking twice for the same words at once
/// makes one search.
#[derive(Clone, Default)]
pub struct Searches(Arc<Mutex<Vec<Asked>>>);

/// The words, when they were asked for, and the answer once it is there.
type Asked = (String, Instant, Arc<OnceLock<Value>>);

/// How many searches are kept, and how long.
const KEPT: usize = 24;
const GOOD_FOR: Duration = Duration::from_secs(180);

impl Searches {
    fn all(&self) -> MutexGuard<'_, Vec<Asked>> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// The best pages for these words. `good` says whether they are about
    /// them.
    pub fn find(&self, net: &Fetcher, words: &str) -> Value {
        let words = words.trim();
        let answer = {
            let mut all = self.all();
            all.retain(|a| a.1.elapsed() < GOOD_FOR);
            let known = all.iter().find(|a| a.0 == words).map(|a| a.2.clone());
            known.unwrap_or_else(|| {
                let answer = Arc::new(OnceLock::new());
                all.push((words.to_owned(), Instant::now(), answer.clone()));
                if all.len() > KEPT {
                    all.remove(0);
                }
                answer
            })
        };
        let found = answer.get_or_init(|| web(net, words)).clone();
        if !found["error"].is_null() {
            self.all().retain(|a| !Arc::ptr_eq(&a.2, &answer));
        }
        found
    }

    pub fn clear(&self) {
        self.all().clear();
    }
}

/// Asks the search engines, all at once. The first whose results are about
/// the words is taken; the others are only waited for if there is none.
fn web(net: &Fetcher, words: &str) -> Value {
    if words.is_empty() {
        return json!({"results": []});
    }
    let wanted = words_of(words);
    let (tx, answers) = channel();
    for (at, read) in FINDERS {
        let Ok(url) = Url::parse_with_params(at, [("q", words)]) else {
            continue;
        };
        let (net, tx) = (net.clone(), tx.clone());
        std::thread::spawn(move || {
            if let Some(page) = net.get(&url).ok().filter(|p| p.ok()) {
                let _ = tx.send(read(&String::from_utf8_lossy(&page.bytes)));
            }
        });
    }
    drop(tx);
    let (mut best, mut score) = (Vec::new(), 0.0);
    for mut found in answers {
        found.truncate(MOST);
        let fits = fit(&found, &wanted);
        if best.is_empty() || fits > score {
            (best, score) = (found, fits);
        }
        if score >= GOOD {
            break;
        }
    }
    // A search engine may answer with pages about one small word of a
    // question. Those go, and Wikipedia is asked as well.
    if score < GOOD {
        best.retain(|f| about(f, &wanted) >= CLOSE);
        let more = encyclopedia(net, words);
        let known: Vec<String> = best.iter().map(|f| f.url.clone()).collect();
        let more = more.into_iter().filter(|f| !known.contains(&f.url));
        best.extend(more.filter(|f| about(f, &wanted) >= CLOSE));
        best.truncate(MOST);
        score = fit(&best, &wanted);
    }
    if best.is_empty() {
        return json!({"results": [], "error": "The search did not come back. Check your connection and try again."});
    }
    let each = best.iter().map(|f| {
        let host = Url::parse(&f.url).ok();
        let host = host.as_ref().and_then(Url::host_str).unwrap_or("");
        json!({"url": f.url, "title": f.title, "snippet": f.snippet,
            "host": host.trim_start_matches("www.")})
    });
    json!({"results": each.collect::<Vec<_>>(), "good": score >= GOOD})
}

/// What Wikipedia has about the words.
fn encyclopedia(net: &Fetcher, words: &str) -> Vec<Found> {
    let ask = [
        ("action", "query"),
        ("list", "search"),
        ("format", "json"),
        ("srlimit", "8"),
        ("srsearch", words),
    ];
    let Ok(url) = Url::parse_with_params("https://en.wikipedia.org/w/api.php", ask) else {
        return Vec::new();
    };
    let page = net.get(&url).ok().filter(|p| p.ok());
    page.map_or_else(Vec::new, |p| articles(&String::from_utf8_lossy(&p.bytes)))
}

fn articles(answer: &str) -> Vec<Found> {
    let answer: Value = serde_json::from_str(answer).unwrap_or_default();
    let each = answer["query"]["search"].as_array().into_iter().flatten();
    each.filter_map(|a| {
        let title = a["title"].as_str()?;
        let mut url = Url::parse("https://en.wikipedia.org/wiki/").ok()?;
        url.path_segments_mut()
            .ok()?
            .pop()
            .push(&title.replace(' ', "_"));
        Some(Found {
            url: url.into(),
            title: format!("{title} - Wikipedia"),
            snippet: plain(a["snippet"].as_str().unwrap_or("")),
        })
    })
    .collect()
}

fn bing(page: &str) -> Vec<Found> {
    let each = page.split("<li class=\"b_algo\"").skip(1);
    each.filter_map(|part| {
        let head = after(part, "<h2")?;
        let link = after(head, "href=\"")?.split('"').next()?;
        let url = bing_link(&plain(link))?;
        let title = plain(until(after(head, "href=\"")?.split_once('>')?.1, "</a>"));
        // The words under it come in a paragraph.
        let snippet = after(part, "<p").and_then(|p| p.split_once('>'));
        let snippet = snippet.map_or(String::new(), |(_, p)| plain(until(p, "</p>")));
        (!title.is_empty()).then_some(Found {
            url,
            title,
            snippet,
        })
    })
    .collect()
}

/// Bing sends links through itself; the page is in `u`, after two letters.
fn bing_link(link: &str) -> Option<String> {
    let url = Url::parse(link).ok()?;
    if !url.path().starts_with("/ck/") {
        return web_only(link);
    }
    let to = url.query_pairs().find(|(k, _)| k == "u")?.1.into_owned();
    web_only(&base64(to.get(2..)?)?)
}

fn duck(page: &str) -> Vec<Found> {
    let each = page.split("class=\"result__a\"").skip(1);
    each.filter_map(|part| {
        let link = plain(after(part, "href=\"")?.split('"').next()?);
        let base = Url::parse("https://duckduckgo.com/").ok()?;
        let link = base.join(&link).ok()?;
        // Advertisements go through another address.
        if link.path() == "/y.js" {
            return None;
        }
        let to = link.query_pairs().find(|(k, _)| k == "uddg");
        let url = web_only(&to.map_or(link.to_string(), |(_, v)| v.into_owned()))?;
        let title = plain(until(part.split_once('>')?.1, "</a>"));
        let snippet = after(part, "class=\"result__snippet\"").and_then(|p| p.split_once('>'));
        let snippet = snippet.map_or(String::new(), |(_, p)| plain(until(p, "</a>")));
        (!title.is_empty()).then_some(Found {
            url,
            title,
            snippet,
        })
    })
    .collect()
}

fn after<'a>(text: &'a str, mark: &str) -> Option<&'a str> {
    text.split_once(mark).map(|(_, rest)| rest)
}

fn until<'a>(text: &'a str, mark: &str) -> &'a str {
    text.split(mark).next().unwrap_or("")
}

/// The address, if it is a website's.
fn web_only(link: &str) -> Option<String> {
    let url = Url::parse(link).ok()?;
    matches!(url.scheme(), "http" | "https").then(|| url.into())
}

/// The words of a piece of HTML.
fn plain(html: &str) -> String {
    let mut text = String::new();
    let mut inside = false;
    for c in html.chars() {
        match c {
            '<' => inside = true,
            '>' if inside => inside = false,
            _ if !inside => text.push(c),
            _ => {}
        }
    }
    let mut out = String::new();
    let mut rest = text.as_str();
    while let Some((before, from)) = rest.split_once('&') {
        out.push_str(before);
        let known = (from.split_once(';'))
            .filter(|(name, _)| name.len() < 9)
            .and_then(|(name, rest)| Some((sign(name)?, rest)));
        match known {
            Some((c, after)) => {
                out.push(c);
                rest = after;
            }
            None => {
                out.push('&');
                rest = from;
            }
        }
    }
    out.push_str(rest);
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The character an HTML name like `amp` or `#39` stands for.
fn sign(name: &str) -> Option<char> {
    if let Some(n) = name.strip_prefix('#') {
        let hex = n.strip_prefix(['x', 'X']);
        let n = hex.map_or_else(|| n.parse().ok(), |h| u32::from_str_radix(h, 16).ok());
        return n.and_then(char::from_u32);
    }
    Some(match name {
        "amp" => '&',
        "lt" => '<',
        "gt" => '>',
        "quot" => '"',
        "apos" => '\'',
        "nbsp" | "ensp" | "emsp" => ' ',
        "middot" => '·',
        "ndash" => '–',
        "mdash" => '—',
        "hellip" => '…',
        "lsquo" => '‘',
        "rsquo" => '’',
        "ldquo" => '“',
        "rdquo" => '”',
        _ => return None,
    })
}

/// Reads base64 in the alphabet for addresses, with or without its padding.
fn base64(text: &str) -> Option<String> {
    let (mut bits, mut have, mut out) = (0_u32, 0, Vec::new());
    for c in text.trim_end_matches('=').bytes() {
        let n = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'-' | b'+' => 62,
            b'_' | b'/' => 63,
            _ => return None,
        };
        bits = bits << 6 | u32::from(n);
        have += 6;
        if have >= 8 {
            have -= 8;
            out.push((bits >> have) as u8);
        }
    }
    String::from_utf8(out).ok()
}

#[cfg(test)]
mod tests {
    use super::{CLOSE, Found, GOOD, about, articles, bing, duck, fit, one_of, plain, words_of};

    #[test]
    fn results_are_read_from_bing() {
        let page = r#"<ol><li class="b_algo" data-id><h2 class=""><a target="_blank"
            href="https://www.bing.com/ck/a?!&amp;&amp;p=1&amp;u=a1aHR0cHM6Ly9hLm9yZy9ibHVlP3g9MSZ5PTI&amp;ntb=1" h="x">Blue <strong>jay</strong> &#39;s</a></h2>
            <div class="b_caption"><p class="b_lineclamp2">A bird&nbsp;&#0183; of <strong>North America</strong>.</p></div></li>
            <li class="b_algo"><h2><a href="javascript:alert(1)">Bad</a></h2></li>
            <li class="b_algo"><h2><a href="https://b.org/">B</a></h2></li>"#;
        let found = bing(page);
        assert_eq!(found.len(), 2);
        assert_eq!(found[0].url, "https://a.org/blue?x=1&y=2");
        assert_eq!(found[0].title, "Blue jay 's");
        assert_eq!(found[0].snippet, "A bird · of North America.");
        assert_eq!(
            (found[1].url.as_str(), found[1].snippet.as_str()),
            ("https://b.org/", "")
        );
    }

    #[test]
    fn results_are_read_from_duckduckgo() {
        let page = r#"<a rel="nofollow" class="result__a" href="//duckduckgo.com/y.js?ad=1">Ad</a>
            <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fa.org%2Fb&amp;rut=1">A &amp; B</a>
            <a class="result__snippet" href="x">Some <b>words</b></a>"#;
        let found = duck(page);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].url, "https://a.org/b");
        assert_eq!(
            (found[0].title.as_str(), found[0].snippet.as_str()),
            ("A & B", "Some words")
        );
    }

    #[test]
    fn results_about_one_of_the_words_do_not_fit() {
        let wanted = words_of("How do blue jays store food?");
        assert_eq!(wanted, ["blue", "jay", "store", "food"]);
        let page = |title: &str, snippet: &str| Found {
            url: "https://a.org/".into(),
            title: title.into(),
            snippet: snippet.into(),
        };
        let bad = [page("DO Definition & Meaning", ""), page("Blue", "A color")];
        assert!(fit(&bad, &wanted) < GOOD);
        let good = [page("Blue Jay life history", "They store food for winter")];
        assert!(fit(&good, &wanted) >= GOOD);
        assert_eq!(fit(&[], &wanted), 0.0);
    }

    #[test]
    fn a_result_about_one_small_word_is_not_about_the_question() {
        let wanted = words_of("how do blue jays store food");
        let of = |title: &str| Found {
            url: "https://example.com/".into(),
            title: title.into(),
            snippet: String::new(),
        };
        assert!(about(&of("DO Definition & Meaning"), &wanted) < CLOSE);
        assert!(about(&of("Where a blue jay keeps its food"), &wanted) >= CLOSE);
        assert_eq!(one_of("volcanoes"), "volcano");
        assert_eq!(one_of("jays"), "jay");
    }

    #[test]
    fn articles_are_read_from_an_encyclopedias_answer() {
        let all = articles(
            r#"{"query":{"search":[{"title":"Blue jay","snippet":"It <b>stores</b> food"}]}}"#,
        );
        assert_eq!(all[0].url, "https://en.wikipedia.org/wiki/Blue_jay");
        assert_eq!(all[0].snippet, "It stores food");
        assert!(articles("not json").is_empty());
    }

    #[test]
    fn html_becomes_words() {
        assert_eq!(plain("a &lt;b&gt; &nope; & <i>c</i>"), "a <b> &nope; & c");
    }
}
