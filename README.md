# Blue Jay

**The premium AI browser.** The window is Blue Jay's own design; every website in it is opened and drawn by [PRISM](https://github.com/nyoon4113-eng/PRISM-Browser-Engine), our own engine.

![Blue Jay with a search open](design/pictures/Dark/01%20Browser%20with%20a%20search%20open.png)

## Get it

Download **Blue-Jay.exe** from the [download branch](https://github.com/nyoon4113-eng/Bluejay-browser/tree/download) and double-click it. Windows 10 or 11.

## What works

- Websites, drawn by PRISM: links, pictures, search forms, scrolling, back and forward, zoom
- Spaces with pictures: ours or your own (any picture is shaded so the words on it can be read), a see-through sidebar, and four search pages to pick from in Settings
- A canvas without an end for every Space: drop or paste pictures, PDFs, links, text and files next to the open pages, write notes, and put it all where you like. It is kept on your computer
- The pages, the sidebar and the canvas take their color from the Space's picture, or one you pick
- Tabs in three Spaces, live previews, bookmarks, history, dark and light, the opening animation
- **Jay's apps:** Docs, Slides, Drive, Notes, Calendar, Study and Forms, all kept on your computer
- **YouTube**, in YouTube's own player for other sites
- **Private network:** one switch sends every website through Tor. While it connects, or if it fails, no page opens the open way. Jay's answers, the radio and videos do not go through it
- **Mask:** no browser name, no tracking labels on links, no history. Trackers and ads are blocked in any case
- **Search:** Blue Jay's own page, with Jay's answer, its sources, and a picture of each site before you open it. It asks Bing and DuckDuckGo at once, already while you type, and when you pause it opens the first three results to have their pictures ready. Not in Mask mode or on the private network: there nothing is asked before you press Enter
- **Jay:** he sees the page you are on and works in the browser for you: opens sites, searches, presses, types, moves tabs and Spaces around, takes notes as he researches, and remembers what you read (on your computer only). He asks before he sends a form and never sees a password box. Anything he reads goes to Groq to be answered.

- **Apps made of scripts:** YouTube's home and search, react.dev, BBC, CNN, ESPN and others run in PRISM's own JavaScript engine
- **What bigger web apps are built from:** canvas drawing, web workers, WebSocket, databases (IndexedDB) and WebAssembly
- **Signing in** with cookies, and sites' saved data and databases, until Blue Jay closes. *Clear browsing data* ends both
- **Downloads** into your Downloads folder (Ctrl+J lists them), and **find on page** (Ctrl+F)
- **Pages run apart:** websites run in a program of their own. On Windows it can write to no file of yours, start no other program and read no clipboard, and when a page crashes it the window stays
- **3D drawing (WebGL 1 and 2)** and a mouse that draws, drags and turns the wheel on pages: Excalidraw, tldraw, MapLibre maps and three.js scenes work, and Google Maps opens
- **Sites in their own fonts and icons**, and menus and buttons that answer the mouse
- **Quick to come back to:** pictures, styles and scripts that a site says may be kept are kept on your computer for the next visit, up to 256 MB, also after Blue Jay was closed. Pages that know you by a cookie are not, Mask mode and the private network keep nothing, and *Clear browsing data* deletes them
- **A head start**: the page of a link your mouse rests on is fetched before you click, so it opens 30 to 55% sooner. Only for sites that do not know you, and never in Mask mode

## What does not work yet

- Service workers and server-sent events. Video plays only for YouTube
- Scripts run several times slower than in Chrome, so heavy sites take longer to settle
- Passwords, extensions, translate and print
- The pages' program can still read files a program of yours could, and all tabs share it. Blue Jay is young and nobody outside has checked its safety, so keep banking and the like in your usual browser

## How it is made

| | |
|---|---|
| `ui/` | The window. `index.html`, `bj.css` and `bj.js` are the design; `host.js` runs the tabs behind it; `jay.js` is Jay |
| `src/tabs.rs` | Each tab is a PRISM engine on its own thread |
| `src/sandbox.rs` | The program pages run in, what it may do, and how the window talks to it |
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
