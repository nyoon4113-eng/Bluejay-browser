//! Draws pages with PRISM's renderer, off the screen, and hands the window
//! the pixels.

use crate::tabs::Tab;
use prism_gpu::{Gpu, Renderer, read_pixels, wgpu};
use prism_paint::DisplayList;
use prism_text::FontDb;
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender, channel};
use std::time::Instant;

/// The widest and tallest picture, in pixels.
const LARGEST: u32 = 8192;

struct Ask {
    id: u32,
    tab: Tab,
    size: [u32; 2],
    scale: f32,
    scroll: f32,
    back: Sender<Result<Frame, String>>,
}

pub struct Frame {
    pub size: [u32; 2],
    /// RGBA, rows from the top.
    pub pixels: Vec<u8>,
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

    /// Draws tab `id` as it is in `tab`, scrolled down by `scroll` CSS
    /// pixels, on `size` pixels with `scale` of them to a CSS pixel.
    pub fn draw(
        &self,
        id: u32,
        tab: Tab,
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
                size: size.map(|n| n.clamp(1, LARGEST)),
                scale: scale.clamp(0.25, 8.0),
                scroll,
                back,
            })
            .map_err(|_| gone(()))?;
        answer.recv().map_err(|_| gone(()))?
    }
}

/// The renderer and what it is set up for.
struct Desk {
    gpu: Gpu,
    renderer: Renderer,
    target: wgpu::Texture,
    size: [u32; 2],
    scale: f32,
    /// The tab, page and change that show, and when the page first did.
    showing: Option<(u32, u64, u64)>,
    since: Instant,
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

impl Desk {
    fn new(size: [u32; 2], scale: f32) -> Result<Desk, String> {
        let gpu = Gpu::new().map_err(|e| e.to_string())?;
        let format = wgpu::TextureFormat::Rgba8Unorm;
        let renderer = Renderer::new(&gpu, FontDb::shared(), format, size, scale)
            .map_err(|e| e.to_string())?;
        Ok(Desk {
            target: target(&gpu, size),
            gpu,
            renderer,
            size,
            scale,
            showing: None,
            since: Instant::now(),
        })
    }

    fn draw(&mut self, a: &Ask) -> Frame {
        if (self.size, self.scale) != (a.size, a.scale) {
            if self.size != a.size {
                self.target = target(&self.gpu, a.size);
            }
            self.renderer.resize(&self.gpu, a.size, a.scale);
            (self.size, self.scale) = (a.size, a.scale);
        }
        let now = (a.id, a.tab.page, a.tab.change);
        if self.showing != Some(now) {
            // Another page: nothing of the last one may stay, and its
            // animations start over.
            if self.showing.is_none_or(|s| (s.0, s.1) != (now.0, now.1)) {
                self.renderer.show(Arc::new(DisplayList::default()));
                self.since = Instant::now();
            }
            self.renderer.show(a.tab.list.clone());
            self.showing = Some(now);
        }
        let view = self.target.create_view(&Default::default());
        let scroll = a.scroll.clamp(0.0, self.renderer.bottom().max(0.0));
        let time = self.since.elapsed().as_secs_f32();
        let drawn = self.renderer.draw_at(&self.gpu, &view, scroll, time);
        Frame {
            size: a.size,
            pixels: read_pixels(&self.gpu, &self.target).into_flattened(),
            moving: drawn.moving,
        }
    }
}

fn run(rx: &Receiver<Ask>) {
    let mut desk = None;
    for ask in rx {
        let frame = match &mut desk {
            Some(d) => Ok(Desk::draw(d, &ask)),
            None => Desk::new(ask.size, ask.scale).map(|d| desk.insert(d).draw(&ask)),
        };
        // The window may have stopped waiting.
        let _ = ask.back.send(frame);
    }
}
