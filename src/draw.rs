//! Draws pages with PRISM's renderer, off the screen, and hands the window
//! the pixels.

use crate::tabs::Tab;
use prism_gpu::{Gpu, Renderer, read_pixels, wgpu};
use prism_paint::DisplayList;
use prism_text::FontDb;
use std::collections::HashMap;
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender, channel};
use std::time::Instant;

/// The widest and tallest picture, in pixels.
const LARGEST: u32 = 8192;

/// What of a page to draw.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Part {
    /// All of it, as it shows. For the small pictures of the tabs.
    All,
    /// What scrolls. The window keeps strips of it and moves them itself, so
    /// scrolling needs no new pictures.
    Page,
    /// What stays put or moves by itself (fixed and animated boxes), on
    /// nothing, for over the strips.
    Over,
}

struct Ask {
    id: u32,
    tab: Tab,
    part: Part,
    size: [u32; 2],
    scale: f32,
    scroll: f32,
    back: Sender<Result<Frame, String>>,
}

pub struct Frame {
    /// Where the picture goes, in pixels from the top left of what was asked
    /// for. Only [`Part::Over`] is ever cut down to less than all of it.
    pub at: [u32; 2],
    pub size: [u32; 2],
    /// RGBA, rows from the top.
    pub pixels: Vec<u8>,
    /// How far down the page it was really drawn: never past its end.
    pub scroll: f32,
    /// The color under the page.
    pub background: [u8; 3],
    /// The page has animations running, so the next frame will differ.
    pub moving: bool,
}

/// The thread that draws. There is one graphics card, so one is enough.
#[derive(Clone)]
pub struct Artist(Sender<Ask>);

impl Artist {
    pub fn start() -> Artist {
        let (tx, rx) = channel();
        let thread = std::thread::Builder::new().name("artist".into());
        let _ = thread.spawn(move || run(&rx));
        Artist(tx)
    }

    /// Draws a part of tab `id` as it is in `tab`, scrolled down by `scroll`
    /// CSS pixels, on `size` pixels with `scale` of them to a CSS pixel.
    pub fn draw(
        &self,
        id: u32,
        tab: Tab,
        part: Part,
        size: [u32; 2],
        scale: f32,
        scroll: f32,
    ) -> Result<Frame, String> {
        let (back, answer) = channel();
        let gone = |_| "the drawing thread stopped".to_owned();
        self.0
            .send(Ask {
                id,
                tab,
                part,
                size: size.map(|n| n.clamp(1, LARGEST)),
                scale: scale.clamp(0.1, 8.0),
                scroll,
                back,
            })
            .map_err(|_| gone(()))?;
        answer.recv().map_err(|_| gone(()))?
    }
}

/// What a desk last drew: the tab, its page and change, and whether the
/// page's animations were running.
type Showing = (u32, u64, u64, bool);

/// A renderer and what it is set up for. There is one for each [`Part`], so
/// each keeps the pieces it has drawn.
struct Desk {
    renderer: Renderer,
    target: wgpu::Texture,
    size: [u32; 2],
    scale: f32,
    showing: Option<Showing>,
}

fn target(gpu: &Gpu, [width, height]: [u32; 2]) -> wgpu::Texture {
    gpu.device.create_texture(&wgpu::TextureDescriptor {
        label: Some("page"),
        size: wgpu::Extent3d {
            width,
            height,
            depth_or_array_layers: 1,
        },
        mip_level_count: 1,
        sample_count: 1,
        dimension: wgpu::TextureDimension::D2,
        format: wgpu::TextureFormat::Rgba8Unorm,
        usage: wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::COPY_SRC,
        view_formats: &[],
    })
}

/// The part of a page a desk draws. `time` is how long its animations ran.
fn part_of(list: &Arc<DisplayList>, part: Part, running: bool, time: f32) -> Arc<DisplayList> {
    // Animations that are over leave the page as it stays.
    let over = !running && list.groups.iter().any(|g| g.motion.is_some());
    let list = match over {
        true => Arc::new(list.settled(time)),
        false => list.clone(),
    };
    match part {
        Part::All => return list,
        Part::Page if list.lifted.is_empty() => return list,
        _ => {}
    }
    let mut list = DisplayList::clone(&list);
    let mut lifted = vec![false; list.items.len()];
    for &i in &list.lifted {
        lifted[i as usize] = true;
    }
    for (item, lifted) in list.items.iter_mut().zip(lifted) {
        if lifted == (part == Part::Page) {
            // An empty rectangle: nothing of it is drawn.
            item.rect = [0.0; 4];
        }
    }
    match part {
        Part::Page => list.lifted.clear(),
        _ => list.background = [0; 4],
    }
    Arc::new(list)
}

/// Cuts a picture down to what is drawn on it. Its colors come multiplied by
/// how solid they are, and a canvas wants them plain.
fn cut(pixels: &[u8], [w, h]: [u32; 2]) -> ([u32; 2], [u32; 2], Vec<u8>) {
    let (w, h) = (w as usize, h as usize);
    let (mut x0, mut x1, mut y0, mut y1) = (w, 0, h, 0);
    for (y, row) in pixels.chunks_exact(w * 4).enumerate() {
        let (row, _) = row.as_chunks::<4>();
        let drawn = |p: &[u8; 4]| p[3] != 0;
        if let Some(first) = row.iter().position(drawn) {
            let last = row.iter().rposition(drawn).unwrap_or(first);
            (x0, x1) = (x0.min(first), x1.max(last + 1));
            (y0, y1) = (y0.min(y), y + 1);
        }
    }
    if x0 >= x1 {
        return ([0; 2], [0; 2], Vec::new());
    }
    let mut out = Vec::with_capacity((x1 - x0) * (y1 - y0) * 4);
    for row in pixels.chunks_exact(w * 4).take(y1).skip(y0) {
        for p in &row.as_chunks::<4>().0[x0..x1] {
            let a = u32::from(p[3]);
            let plain = |c: u8| match a {
                0 => 0,
                255 => c,
                _ => ((u32::from(c) * 255 + a / 2) / a).min(255) as u8,
            };
            out.extend([plain(p[0]), plain(p[1]), plain(p[2]), p[3]]);
        }
    }
    let size = [(x1 - x0) as u32, (y1 - y0) as u32];
    ([x0 as u32, y0 as u32], size, out)
}

impl Desk {
    fn new(gpu: &Gpu, size: [u32; 2], scale: f32) -> Result<Desk, String> {
        let format = wgpu::TextureFormat::Rgba8Unorm;
        let renderer =
            Renderer::new(gpu, FontDb::shared(), format, size, scale).map_err(|e| e.to_string())?;
        Ok(Desk {
            target: target(gpu, size),
            renderer,
            size,
            scale,
            showing: None,
        })
    }

    fn draw(&mut self, gpu: &Gpu, a: &Ask, time: f32) -> Frame {
        if (self.size, self.scale) != (a.size, a.scale) {
            if self.size != a.size {
                self.target = target(gpu, a.size);
            }
            self.renderer.resize(gpu, a.size, a.scale);
            (self.size, self.scale) = (a.size, a.scale);
        }
        let running = a.tab.list.running(time);
        let now = (a.id, a.tab.page, a.tab.change, running);
        if self.showing != Some(now) {
            // Another page: nothing of the last one may stay.
            if self.showing.is_none_or(|s| (s.0, s.1) != (now.0, now.1)) {
                self.renderer.show(Arc::new(DisplayList::default()));
            }
            self.renderer
                .show(part_of(&a.tab.list, a.part, running, time));
            self.showing = Some(now);
        }
        let view = self.target.create_view(&Default::default());
        let scroll = a.scroll.clamp(0.0, self.renderer.bottom().max(0.0));
        self.renderer.draw_at(gpu, &view, scroll, time);
        let pixels = read_pixels(gpu, &self.target).into_flattened();
        let (at, size, pixels) = match a.part {
            Part::Over => cut(&pixels, a.size),
            _ => ([0; 2], a.size, pixels),
        };
        let [r, g, b, _] = a.tab.list.background;
        Frame {
            at,
            size,
            pixels,
            scroll,
            background: [r, g, b],
            moving: running,
        }
    }
}

/// The graphics card, the desks, and when each tab's page first showed, for
/// its animations.
struct Studio {
    gpu: Gpu,
    desks: [Option<Desk>; 3],
    since: HashMap<u32, (u64, Instant)>,
}

impl Studio {
    fn draw(&mut self, a: &Ask) -> Result<Frame, String> {
        let since = (self.since.entry(a.id)).or_insert_with(|| (a.tab.page, Instant::now()));
        if since.0 != a.tab.page {
            *since = (a.tab.page, Instant::now());
        }
        let time = since.1.elapsed().as_secs_f32();
        let desk = &mut self.desks[a.part as usize];
        if desk.is_none() {
            *desk = Some(Desk::new(&self.gpu, a.size, a.scale)?);
        }
        let desk = desk.as_mut().expect("made just now");
        Ok(desk.draw(&self.gpu, a, time))
    }
}

fn run(rx: &Receiver<Ask>) {
    let mut studio = None;
    for ask in rx {
        if studio.is_none() {
            studio = Gpu::new().ok().map(|gpu| Studio {
                gpu,
                desks: [None, None, None],
                since: HashMap::new(),
            });
        }
        let frame = match &mut studio {
            Some(s) => s.draw(&ask),
            None => Err("no graphics card or software one was found".into()),
        };
        // The window may have stopped waiting.
        let _ = ask.back.send(frame);
    }
}

#[cfg(test)]
mod tests {
    use super::cut;

    #[test]
    fn only_what_is_drawn_is_kept() {
        // 3x3, with one half-solid red pixel in the middle and a solid one
        // to its right.
        let mut p = [0; 36];
        p[16..24].copy_from_slice(&[64, 0, 0, 128, 9, 8, 7, 255]);
        let (at, size, out) = cut(&p, [3, 3]);
        assert_eq!((at, size), ([1, 1], [2, 1]));
        assert_eq!(out, [128, 0, 0, 128, 9, 8, 7, 255]);
        assert_eq!(cut(&[0; 36], [3, 3]).1, [0, 0]);
    }
}
