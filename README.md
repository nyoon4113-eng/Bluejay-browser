# Blue Jay

**The premium AI browser.** The window is Blue Jay's own design; every website in it is opened and drawn by [PRISM](https://github.com/nyoon4113-eng/PRISM-Browser-Engine), our own engine.

![Blue Jay with a search open](design/pictures/Dark/01%20Browser%20with%20a%20search%20open.png)

## Get it

Download **Blue-Jay.exe** from the [download branch](https://github.com/nyoon4113-eng/Bluejay-browser/tree/download) and double-click it. Windows 10 or 11.

## What works

- Websites, drawn by PRISM: links, pictures, search forms, scrolling, back and forward, zoom
- Tabs in three Spaces, the zoom-out canvas, live previews, bookmarks, history, dark and light, the opening animation
- **Jay's apps:** Docs, Slides, Drive, Notes, Calendar, Study and Forms, all kept on your computer
- **YouTube**, in YouTube's own player for other sites
- **Private network:** one switch sends every website through Tor. While it connects, or if it fails, no page opens the open way. Jay's answers, the radio and videos do not go through it
- **Mask:** no browser name, no tracking labels on links, no history. Trackers and ads are blocked in any case
- **Search:** Blue Jay's own page, with Jay's answer, its sources, and a picture of each site before you open it
- **Jay:** he sees the page you are on and works in the browser for you: opens sites, searches, presses, types, moves tabs and Spaces around, takes notes as he researches, and remembers what you read (on your computer only). He asks before he sends a form and never sees a password box. Anything he reads goes to Groq to be answered.

## What does not work yet

- Logging in to sites (PRISM has no cookies), downloads
- Sites made mostly of scripts, like Gmail and Google Docs: PRISM JS knows only part of JavaScript
- Passwords, extensions, find on page, translate and print
- PRISM has no sandbox yet, so do not use Blue Jay for anything private or important

## How it is made

| | |
|---|---|
| `ui/` | The window. `index.html`, `bj.css` and `bj.js` are the design; `host.js` runs the tabs behind it; `jay.js` is Jay |
| `src/tabs.rs` | Each tab is a PRISM engine on its own thread |
| `src/draw.rs` | PRISM's renderer, drawing to a picture for the window |
| `src/search.rs` | Finds results for the search page |
| `src/window.rs` | The desktop window. The design is shown by Windows' own web view (WebView2). Websites never run in it |
| `src/jay.rs` | Talks to Groq. No keys are kept in this repository |
| `design/` | The pictures, animations and video the look comes from |

```
cargo run                                        # the browser
cargo build --features serve && python3 tests/browse.py   # the tests
python3 tests/everyday.py                       # and what a person does in a day
python3 tests/speed/smooth.py                    # how smooth it is
```

A bug finder opens 23 real websites every night and keeps an issue with what broke.
