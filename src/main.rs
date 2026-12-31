//! Blue Jay: the browser's window and its tabs. Its look is the web page in
//! `ui/`, shown by the system's web view; every website in it is opened and
//! drawn by PRISM.

// Open as a window, with no console behind it.
#![cfg_attr(not(feature = "serve"), windows_subsystem = "windows")]

mod api;
mod draw;
mod jay;
mod keys;
mod peeks;
mod private;
mod sandbox;
mod search;
#[cfg(feature = "serve")]
mod serve;
mod tabs;
#[cfg(feature = "window")]
mod window;

#[global_allocator]
static MEMORY: mimalloc::MiMalloc = mimalloc::MiMalloc;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Tor asks for the one everything here uses. Set twice it would say so,
    // and it is set once.
    let _ = rustls::crypto::aws_lc_rs::default_provider().install_default();
    let args: Vec<String> = std::env::args().collect();
    if args.get(1).is_some_and(|a| a == "--pages") {
        let born = args.get(2).and_then(|n| n.parse().ok()).unwrap_or(1);
        return Ok(sandbox::pages(born, args.get(3).map(Into::into))?);
    }
    let api = api::Api::new();
    #[cfg(feature = "serve")]
    {
        if args.get(1).is_some_and(|a| a == "--serve") {
            let port = args.get(2).and_then(|p| p.parse().ok()).unwrap_or(8123);
            serve::serve(&api, port)?;
            return Ok(());
        }
    }
    #[cfg(feature = "window")]
    window::open(api)?;
    #[cfg(not(feature = "window"))]
    let _ = api;
    Ok(())
}
