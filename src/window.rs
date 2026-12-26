//! Blue Jay's window. It has no frame of its own: the page inside draws
//! the buttons, and says when the window is dragged or resized.

use crate::api::{Api, folder};
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::{ResizeDirection, Window, WindowBuilder};
use wry::http::{Request, Response};
use wry::{NewWindowResponse, WebContext, WebViewBuilder};

/// Where the window's page lives. WebView2 needs it spelled as a website.
const HOME: &str = if cfg!(windows) {
    "http://bluejay.localhost/"
} else {
    "bluejay://localhost/"
};

fn edge(name: &str) -> Option<ResizeDirection> {
    Some(match name {
        "n" => ResizeDirection::North,
        "s" => ResizeDirection::South,
        "e" => ResizeDirection::East,
        "w" => ResizeDirection::West,
        "ne" => ResizeDirection::NorthEast,
        "nw" => ResizeDirection::NorthWest,
        "se" => ResizeDirection::SouthEast,
        "sw" => ResizeDirection::SouthWest,
        _ => return None,
    })
}

/// Does what the page asked. Returns whether to close.
fn obey(window: &Window, what: &str) -> bool {
    match what {
        "close" => return true,
        "min" => window.set_minimized(true),
        "max" => window.set_maximized(!window.is_maximized()),
        "drag" => {
            let _ = window.drag_window();
        }
        _ => {
            if let Some(edge) = what.strip_prefix("edge-").and_then(edge) {
                let _ = window.drag_resize_window(edge);
            }
        }
    }
    false
}

pub fn open(api: Api) -> Result<(), Box<dyn std::error::Error>> {
    let events = EventLoopBuilder::<String>::with_user_event().build();
    // As large as the design, or as much of the screen as there is.
    let screen = events.primary_monitor();
    let screen = screen.map(|m| m.size().to_logical::<f64>(m.scale_factor()));
    let fits = |s: &LogicalSize<f64>| s.width >= 1440.0 && s.height >= 960.0;
    let make = WindowBuilder::new()
        .with_title("Blue Jay")
        .with_decorations(false)
        .with_maximized(screen.is_some_and(|s| !fits(&s)))
        .with_inner_size(match screen {
            Some(s) if !fits(&s) => LogicalSize::new(s.width * 0.9, s.height * 0.85),
            _ => LogicalSize::new(1400.0, 900.0),
        })
        .with_min_inner_size(LogicalSize::new(760.0, 520.0));
    #[cfg(windows)]
    let make = {
        use tao::platform::windows::WindowBuilderExtWindows;
        // 64 by 64 pixels, for the taskbar and the window list.
        let picture = include_bytes!("../assets/blue-jay-64.rgba").to_vec();
        let icon = tao::window::Icon::from_rgba(picture, 64, 64).ok();
        make.with_window_icon(icon.clone())
            .with_taskbar_icon(icon)
            .with_undecorated_shadow(true)
    };
    let window = make.build(&events)?;
    let proxy = events.create_proxy();
    // Kept with Blue Jay's own files, not beside the .exe.
    let mut context = WebContext::new(Some(folder().join("window")));
    let view = WebViewBuilder::new_with_web_context(&mut context)
        .with_background_color((4, 6, 12, 255))
        .with_asynchronous_custom_protocol(
            "bluejay".into(),
            move |_, ask: Request<Vec<u8>>, back| {
                let api = api.clone();
                std::thread::spawn(move || {
                    let target = ask.uri().path_and_query().map_or("/", |t| t.as_str());
                    let r = api.answer(target, ask.body());
                    let mut answer = Response::builder()
                        .status(r.status)
                        .header("content-type", r.kind);
                    for (name, value) in r.more {
                        answer = answer.header(name, value);
                    }
                    if let Ok(answer) = answer.body(r.body) {
                        back.respond(answer);
                    }
                });
            },
        )
        .with_ipc_handler(move |ask| {
            // It only fails once the window is closing.
            let _ = proxy.send_event(ask.into_body());
        })
        // This view is Blue Jay's own page and nothing else, ever.
        .with_navigation_handler(|to| to.starts_with(HOME) || to == "about:blank")
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_url(HOME);
    #[cfg(windows)]
    let view = {
        use wry::WebViewBuilderExtWindows;
        // Ctrl+T and the like are Blue Jay's.
        view.with_browser_accelerator_keys(false)
    };
    #[cfg(any(windows, target_os = "macos"))]
    let view = view.build(&window)?;
    #[cfg(not(any(windows, target_os = "macos")))]
    let view = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        view.build_gtk(window.default_vbox().ok_or("the window has no room")?)?
    };
    events.run(move |event, _, flow| {
        // The view lives as long as the window.
        let _ = &view;
        *flow = ControlFlow::Wait;
        let close = match event {
            Event::UserEvent(what) => obey(&window, &what),
            Event::WindowEvent { event, .. } => matches!(event, WindowEvent::CloseRequested),
            _ => false,
        };
        if close {
            *flow = ControlFlow::Exit;
        }
    })
}
