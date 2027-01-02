//! Jay: sends the talk so far to Groq and gives back what he says or wants
//! to do next (`ui/jay.js` does it). The
//! private build comes with its own keys (see `keys`); any other copy uses
//! the key a person gives Jay, kept in their settings on this computer.

use serde_json::{Value, json};
use std::sync::{LazyLock, Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// The one to ask, and the one with free messages of its own for when every
/// key has run out of the first.
const MODELS: [&str; 2] = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];

/// Where Groq is; the tests put a stand-in there.
fn address() -> String {
    let own = cfg!(feature = "serve").then(|| std::env::var("BLUE_JAY_AI").ok());
    let groq = || "https://api.groq.com/openai/v1/chat/completions".to_owned();
    own.flatten().unwrap_or_else(groq)
}

/// One way in for every question, so the connection stays open: making a new
/// one takes longer than some answers.
static GROQ: LazyLock<ureq::Agent> = LazyLock::new(|| {
    let tls = ureq::tls::TlsConfig::builder()
        .root_certs(ureq::tls::RootCerts::PlatformVerifier)
        .unversioned_rustls_crypto_provider(rustls::crypto::aws_lc_rs::default_provider().into())
        .build();
    ureq::Agent::config_builder()
        .tls_config(tls)
        .http_status_as_error(false)
        // The key goes to Groq and nowhere it might send us on to.
        .max_redirects(0)
        .max_idle_age(Duration::from_secs(120))
        .timeout_global(Some(Duration::from_secs(60)))
        .build()
        .into()
});

/// The keys and models that ran out of messages, and when to try them again.
static TIRED: Mutex<Vec<(String, Instant)>> = Mutex::new(Vec::new());

fn tired() -> MutexGuard<'static, Vec<(String, Instant)>> {
    let mut all = TIRED.lock().unwrap_or_else(|e| e.into_inner());
    all.retain(|(_, until)| *until > Instant::now());
    all
}

/// Opens the connection ahead, while a person is still typing.
pub fn warm() {
    if let Ok(mut r) = GROQ.head(address()).call() {
        // Read to its end, so the connection can be used again.
        let _ = r.body_mut().read_to_string();
    }
}

/// Asks Jay, with the person's `key` if they gave one and then the keys this
/// copy came with, until one answers. `tools` is what he can do.
pub fn ask(key: &str, messages: &Value, tools: &Value) -> Value {
    let error = |text: &str| json!({"error": text});
    let given = Some(key).filter(|k| !k.is_empty());
    let mut last = error(
        "I need a Groq key to think, sir. Make a free one at console.groq.com/keys and paste \
         it here. I only ask once.",
    );
    let keys: Vec<&str> = given
        .into_iter()
        .chain(crate::keys::own().iter().map(String::as_str))
        .collect();
    let mut ways: Vec<(&str, &str)> = (MODELS.iter())
        .flat_map(|m| keys.iter().map(move |k| (*m, *k)))
        .collect();
    let name = |(model, key): &(&str, &str)| format!("{model} {key}");
    {
        // Those that ran out a moment ago come last.
        let tired = tired();
        ways.sort_by_key(|w| tired.iter().any(|t| t.0 == name(w)));
    }
    let (mut next, mut again) = (0, false);
    while let Some(&(model, key)) = ways.get(next) {
        next += 1;
        let mut body = json!({
            "model": model, "messages": messages, "max_completion_tokens": 1500,
            "reasoning_effort": "low", "include_reasoning": false,
        });
        if tools.as_array().is_some_and(|t| !t.is_empty()) {
            body["tools"] = tools.clone();
            // Groq's own search answers only if it has to be used.
            if tools[0]["type"] == "browser_search" {
                body["tool_choice"] = "required".into();
                body["max_completion_tokens"] = 2000.into();
            }
        }
        let sent = GROQ
            .post(address())
            .header("authorization", format!("Bearer {key}"))
            .header("content-type", "application/json")
            .send(body.to_string());
        let Ok(mut answer) = sent else {
            return error("I could not reach Groq, sir. Is the internet working?");
        };
        last = match answer.status().as_u16() {
            200 => {
                let text = answer.body_mut().read_to_string().unwrap_or_default();
                let v: Value = serde_json::from_str(&text).unwrap_or_default();
                match &v["choices"][0]["message"] {
                    Value::Null => error("I came back with nothing, sir. Ask me again."),
                    m => return json!({"message": m}),
                }
            }
            401 | 403 => error("Groq did not take the key, sir. Paste a new one here."),
            // Too much at once counts as running out, too.
            413 | 429 => {
                let wait = answer.headers().get("retry-after");
                let wait = wait.and_then(|w| w.to_str().ok()?.parse::<f32>().ok());
                let wait = Duration::from_secs_f32(wait.unwrap_or(20.0).clamp(1.0, 3600.0));
                tired().push((name(&(model, key)), Instant::now() + wait));
                error("I am out of free messages for now, sir. Try again in a minute.")
            }
            // Now and then a model garbles its own answer: one more try.
            400 if !again => {
                again = true;
                ways.push((model, key));
                error("I lost my words there, sir. Ask me again.")
            }
            n => error(&format!(
                "Groq had a problem, sir (error {n}). Try again soon."
            )),
        };
    }
    last
}
