//! Websites run in a program of their own, apart from the window: a second
//! Blue Jay without one, that opens, runs and draws every page. It holds no
//! keys, files or settings. The window's side asks it for pictures and news
//! over a pair of pipes, and believes nothing it says beyond that.
//!
//! On Windows that program first gives up what it can: it may write to no
//! file or setting of the person's, start no other program, and read
//! nothing from the clipboard or other windows. If that cannot be done, it
//! opens no page. It can still read files any program here could; taking
//! that away too is for later, as is locking it down on other systems.

use crate::api::{Api, Reply};
use serde_json::Value;
use std::collections::HashMap;
use std::io::{BufReader, Error, Read, Result, Write};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{Sender, channel};
use std::sync::{Arc, Mutex, MutexGuard};

/// The kinds of thing pages' side may hand over. Nothing among them can run
/// in the window, whose page has rights no website may get.
const KINDS: [&str; 7] = [
    "application/json",
    "application/octet-stream",
    "image/png",
    "image/svg+xml",
    "image/x-icon",
    "text/plain",
    "text/plain; charset=utf-8",
];

/// No answer is longer than this.
const LONGEST: u32 = 512 << 20;

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

fn number(from: &mut impl Read) -> Result<u32> {
    let mut four = [0; 4];
    from.read_exact(&mut four)?;
    Ok(u32::from_le_bytes(four))
}

fn bytes(from: &mut impl Read) -> Result<Vec<u8>> {
    let length = number(from)?;
    if length > LONGEST {
        return Err(Error::other("too long"));
    }
    let mut out = Vec::new();
    from.take(length.into()).read_to_end(&mut out)?;
    match out.len() == length as usize {
        true => Ok(out),
        false => Err(Error::other("cut off")),
    }
}

/// Writes a number and then each part with its length before it.
fn write(to: &mut impl Write, id: u32, parts: &[&[u8]]) -> Result<()> {
    to.write_all(&id.to_le_bytes())?;
    for part in parts {
        let length = u32::try_from(part.len()).map_err(Error::other)?;
        to.write_all(&length.to_le_bytes())?;
        to.write_all(part)?;
    }
    to.flush()
}

fn answer_of(from: &mut impl Read) -> Result<(u32, Reply)> {
    let id = number(from)?;
    let status = number(from)?;
    let (kind, about, body) = (bytes(from)?, bytes(from)?, bytes(from)?);
    let mut reply = match KINDS.iter().find(|k| k.as_bytes() == kind) {
        Some(kind) => Reply::new(kind, body),
        None => Reply::fail(502, "not a kind of thing a page gives"),
    };
    if status != 200 {
        reply.status = if (400..600).contains(&status) {
            status as u16
        } else {
            502
        };
    }
    // It goes into a header, so it may hold nothing that ends one.
    let about = String::from_utf8(about).unwrap_or_default();
    if !about.is_empty() && !about.contains(|c: char| c.is_control()) {
        reply.more.push(("x-frame", about));
    }
    Ok((id, reply))
}

/// The pages' program, while it runs.
struct Running {
    child: Child,
    to: Arc<Mutex<ChildStdin>>,
    waiting: Arc<Mutex<Waiting>>,
    #[cfg(windows)]
    _job: windows::Job,
}

#[derive(Default)]
struct Waiting {
    over: bool,
    next: u32,
    asks: HashMap<u32, Sender<Reply>>,
}

impl Drop for Running {
    fn drop(&mut self) {
        // It may be gone already.
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

/// The window's side: asks the pages' program, and starts it anew when it
/// ended.
#[derive(Clone, Default)]
pub struct Pages(Arc<Mutex<Kept>>);

#[derive(Default)]
struct Kept {
    running: Option<Running>,
    /// How often it was started. The window sees by this that its pages are
    /// gone.
    born: u32,
    /// The last of each thing a new one must know before it opens a page.
    told: HashMap<&'static str, Vec<u8>>,
}

/// What a new program is told first, in this order.
const FIRST: [&str; 3] = ["way", "rules", "size"];

impl Pages {
    /// Sets one of the things in [`FIRST`], now and for later.
    pub fn say(&self, what: &'static str, value: &Value) {
        self.keep(what, value);
        self.ask(&format!("/api/{what}"), value.to_string().as_bytes());
    }

    /// Has it said to a program that starts from now on.
    pub fn keep(&self, what: &'static str, value: &Value) {
        lock(&self.0)
            .told
            .insert(what, value.to_string().into_bytes());
    }

    pub fn ask(&self, target: &str, body: &[u8]) -> Reply {
        let (to, waiting) = {
            let mut kept = lock(&self.0);
            let gone = kept.running.as_ref().is_none_or(|r| lock(&r.waiting).over);
            if gone {
                kept.running = None;
                kept.born += 1;
                match Running::start(kept.born, &kept.told) {
                    Ok(r) => kept.running = Some(r),
                    Err(e) => return Reply::fail(503, &format!("Pages could not be started: {e}")),
                }
            }
            let r = kept.running.as_ref().expect("just started");
            (r.to.clone(), r.waiting.clone())
        };
        ask(&to, &waiting, target, body)
    }
}

fn ask(to: &Mutex<ChildStdin>, waiting: &Mutex<Waiting>, target: &str, body: &[u8]) -> Reply {
    let gone = || Reply::fail(503, "The page stopped.");
    let (tx, rx) = channel();
    let id = {
        let mut w = lock(waiting);
        if w.over {
            return gone();
        }
        w.next = w.next.wrapping_add(1);
        let id = w.next;
        w.asks.insert(id, tx);
        id
    };
    if write(&mut *lock(to), id, &[target.as_bytes(), body]).is_err() {
        return gone();
    }
    rx.recv().unwrap_or_else(|_| gone())
}

/// The folder for files of websites that need not be sent again. It is the
/// only one that the program with the pages may write to.
fn shelf() -> Option<PathBuf> {
    let folder = crate::api::folder().join("cache");
    if !folder.is_dir() {
        std::fs::create_dir_all(&folder).ok()?;
        #[cfg(windows)]
        windows::let_pages_write(&folder)?;
    }
    Some(folder)
}

impl Running {
    fn start(born: u32, told: &HashMap<&'static str, Vec<u8>>) -> Result<Running> {
        let mut command = Command::new(std::env::current_exe()?);
        command.args(["--pages", &born.to_string()]);
        // Without the folder pages open as well, but not as soon.
        command.args(shelf());
        command.stdin(Stdio::piped()).stdout(Stdio::piped());
        // What Jay's keys and Blue Jay's folder are called is not its business.
        for (name, _) in std::env::vars_os() {
            if name.to_string_lossy().starts_with("BLUE_JAY") {
                command.env_remove(name);
            }
        }
        let mut child = command.spawn()?;
        #[cfg(windows)]
        let job = windows::Job::new(&child).inspect_err(|_| {
            let _ = child.kill();
        })?;
        let to = Arc::new(Mutex::new(child.stdin.take().expect("piped")));
        let from = child.stdout.take().expect("piped");
        let waiting = Arc::new(Mutex::new(Waiting::default()));
        let here = waiting.clone();
        std::thread::spawn(move || {
            let mut from = BufReader::with_capacity(1 << 16, from);
            while let Ok((id, reply)) = answer_of(&mut from) {
                if let Some(tx) = lock(&here).asks.remove(&id) {
                    // Whoever asked may be gone.
                    let _ = tx.send(reply);
                }
            }
            let mut w = lock(&here);
            w.over = true;
            // Those still waiting hear that nothing will come.
            w.asks.clear();
        });
        let running = Running {
            child,
            to,
            waiting,
            #[cfg(windows)]
            _job: job,
        };
        for what in FIRST {
            if let Some(body) = told.get(what) {
                ask(&running.to, &running.waiting, &format!("/api/{what}"), body);
            }
        }
        Ok(running)
    }
}

/// The pages' program: answers what the window's side asks, until that is
/// gone.
pub fn pages(born: u32, kept: Option<PathBuf>) -> Result<()> {
    // Nothing of a website was read yet.
    #[cfg(windows)]
    windows::give_up_rights()?;
    let api = Api::of_pages(born, kept);
    let mut from = BufReader::new(std::io::stdin());
    let to = Arc::new(Mutex::new(std::io::stdout()));
    // The window may close in the middle of an ask.
    let mut next = || {
        Some((
            number(&mut from).ok()?,
            bytes(&mut from).ok()?,
            bytes(&mut from).ok()?,
        ))
    };
    while let Some((id, target, body)) = next() {
        let target = String::from_utf8(target).map_err(Error::other)?;
        let (api, to) = (api.clone(), to.clone());
        let work = move || {
            let r = api.answer(&target, &body);
            let about = r.more.iter().find(|m| m.0 == "x-frame");
            let about = about.map_or("", |m| m.1.as_str());
            let mut to = lock(&to);
            let _ = to.write_all(&id.to_le_bytes());
            let parts = [r.kind.as_bytes(), about.as_bytes(), &r.body];
            let _ = write(&mut *to, r.status.into(), &parts);
        };
        std::thread::Builder::new().spawn(work)?;
    }
    gone()
}

/// Ends this process at once. Its threads may still draw, and an orderly end
/// would take the graphics driver away under them.
#[cfg(unix)]
#[allow(unsafe_code)]
fn gone() -> ! {
    // SAFETY: it only ends the process.
    unsafe { libc::_exit(0) }
}

/// Its job ends this process with the window.
#[cfg(not(unix))]
fn gone() -> Result<()> {
    Ok(())
}

#[cfg(windows)]
#[allow(unsafe_code)]
mod windows {
    use std::io::{Error, Result};
    use std::mem::size_of;
    use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
    use std::process::Child;
    use std::ptr::{null, null_mut};
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::Security::{
        AdjustTokenPrivileges, GetTokenInformation, LUID_AND_ATTRIBUTES, SE_PRIVILEGE_REMOVED, SID,
        SID_AND_ATTRIBUTES, SID_IDENTIFIER_AUTHORITY, SetTokenInformation, TOKEN_ADJUST_DEFAULT,
        TOKEN_ADJUST_PRIVILEGES, TOKEN_MANDATORY_LABEL, TOKEN_PRIVILEGES, TOKEN_QUERY,
        TokenIntegrityLevel, TokenPrivileges,
    };
    use windows_sys::Win32::System::JobObjects::*;
    use windows_sys::Win32::System::SystemServices::*;
    use windows_sys::Win32::System::Threading::*;

    fn done(ok: i32) -> Result<()> {
        if ok == 0 {
            Err(Error::last_os_error())
        } else {
            Ok(())
        }
    }

    /// What holds the pages' program: it ends with the window, and can start
    /// no other program.
    pub struct Job(#[expect(dead_code, reason = "it closes when dropped")] OwnedHandle);

    impl Job {
        pub fn new(child: &Child) -> Result<Job> {
            // SAFETY: the structures are of the sizes given, and the handles
            // are open.
            unsafe {
                let job = CreateJobObjectW(null(), null());
                if job.is_null() {
                    return Err(Error::last_os_error());
                }
                let owned = Job(OwnedHandle::from_raw_handle(job));
                let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
                limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
                    | JOB_OBJECT_LIMIT_ACTIVE_PROCESS
                    | JOB_OBJECT_LIMIT_DIE_ON_UNHANDLED_EXCEPTION;
                limits.BasicLimitInformation.ActiveProcessLimit = 1;
                done(SetInformationJobObject(
                    job,
                    JobObjectExtendedLimitInformation,
                    (&raw const limits).cast(),
                    size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
                ))?;
                let screen = JOBOBJECT_BASIC_UI_RESTRICTIONS {
                    UIRestrictionsClass: JOB_OBJECT_UILIMIT_DESKTOP
                        | JOB_OBJECT_UILIMIT_DISPLAYSETTINGS
                        | JOB_OBJECT_UILIMIT_EXITWINDOWS
                        | JOB_OBJECT_UILIMIT_READCLIPBOARD
                        | JOB_OBJECT_UILIMIT_SYSTEMPARAMETERS
                        | JOB_OBJECT_UILIMIT_WRITECLIPBOARD,
                };
                done(SetInformationJobObject(
                    job,
                    JobObjectBasicUIRestrictions,
                    (&raw const screen).cast(),
                    size_of::<JOBOBJECT_BASIC_UI_RESTRICTIONS>() as u32,
                ))?;
                done(AssignProcessToJobObject(job, child.as_raw_handle()))?;
                Ok(owned)
            }
        }
    }

    /// Takes from this program, for good, every right a page has no use for.
    /// Lets programs without rights write to a folder of ours.
    pub fn let_pages_write(folder: &std::path::Path) -> Option<()> {
        use std::os::windows::process::CommandExt;
        const NO_WINDOW: u32 = 0x0800_0000;
        let system = std::path::PathBuf::from(std::env::var_os("SystemRoot")?);
        let mut command = std::process::Command::new(system.join("System32\\icacls.exe"));
        command
            .arg(folder)
            .args(["/setintegritylevel", "(OI)(CI)L"]);
        let done = command.creation_flags(NO_WINDOW).output().ok()?;
        done.status.success().then_some(())
    }

    pub fn give_up_rights() -> Result<()> {
        // SAFETY: as above; the token is closed once, at the end.
        unsafe {
            let mut token: HANDLE = null_mut();
            let access = TOKEN_ADJUST_DEFAULT | TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY;
            done(OpenProcessToken(GetCurrentProcess(), access, &mut token))?;
            let r = no_privileges(token).and_then(|()| low(token));
            CloseHandle(token);
            r?;
            policy(ProcessExtensionPointDisablePolicy, 1)?;
            // No library from another computer, or one a page could have put
            // on this one.
            policy(ProcessImageLoadPolicy, 0b11)?;
            policy(ProcessChildProcessPolicy, 1)
        }
    }

    unsafe fn policy(which: PROCESS_MITIGATION_POLICY, flags: u32) -> Result<()> {
        // SAFETY: each of these policies is one number of flags.
        done(unsafe { SetProcessMitigationPolicy(which, (&raw const flags).cast(), 4) })
    }

    unsafe fn no_privileges(token: HANDLE) -> Result<()> {
        // SAFETY: the buffer is as long as Windows said, and aligned.
        unsafe {
            let mut size = 0;
            GetTokenInformation(token, TokenPrivileges, null_mut(), 0, &mut size);
            let mut room = vec![0_u64; size as usize / 8 + 1];
            let all = room.as_mut_ptr().cast::<TOKEN_PRIVILEGES>();
            done(GetTokenInformation(
                token,
                TokenPrivileges,
                all.cast(),
                size,
                &mut size,
            ))?;
            let count = (*all).PrivilegeCount as usize;
            let first = (&raw mut (*all).Privileges).cast::<LUID_AND_ATTRIBUTES>();
            for i in 0..count {
                (*first.add(i)).Attributes = SE_PRIVILEGE_REMOVED;
            }
            done(AdjustTokenPrivileges(
                token,
                0,
                all,
                0,
                null_mut(),
                null_mut(),
            ))
        }
    }

    /// Low integrity: Windows lets it write to almost nothing.
    unsafe fn low(token: HANDLE) -> Result<()> {
        let mut sid = SID {
            Revision: 1,
            SubAuthorityCount: 1,
            IdentifierAuthority: SID_IDENTIFIER_AUTHORITY {
                Value: [0, 0, 0, 0, 0, 16],
            },
            SubAuthority: [SECURITY_MANDATORY_LOW_RID as u32],
        };
        let label = TOKEN_MANDATORY_LABEL {
            Label: SID_AND_ATTRIBUTES {
                Sid: (&raw mut sid).cast(),
                Attributes: SE_GROUP_INTEGRITY as u32,
            },
        };
        let size = (size_of::<TOKEN_MANDATORY_LABEL>() + size_of::<SID>()) as u32;
        // SAFETY: the label and the name in it live until the call is over.
        done(unsafe {
            SetTokenInformation(token, TokenIntegrityLevel, (&raw const label).cast(), size)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn answers_come_back_whole_and_wrong_ones_do_not() {
        let send = |status: u32, parts: &[&[u8]]| {
            let mut out = 7_u32.to_le_bytes().to_vec();
            write(&mut out, status, parts).unwrap();
            out
        };
        let read = |all: &[u8]| answer_of(&mut &all[..]);
        let good = send(200, &[b"application/json", b"{}", b"[1]"]);
        let (id, r) = read(&good).unwrap();
        assert_eq!(
            (id, r.status, r.kind, &*r.body),
            (7, 200, "application/json", &b"[1]"[..])
        );
        assert_eq!(r.more, [("x-frame", "{}".to_owned())]);
        // A page of its own for the window to run is not let through.
        let r = read(&send(200, &[b"text/html", b"", b"<script>"]))
            .unwrap()
            .1;
        assert_eq!(r.status, 502);
        assert!(!r.body.starts_with(b"<"));
        // Nor a header of its own.
        let r = read(&send(200, &[b"text/plain", b"a\r\nb: c", b""]))
            .unwrap()
            .1;
        assert!(r.more.is_empty());
        assert!(read(&good[..good.len() - 1]).is_err());
        assert!(read(&send(200, &[b"text/plain"])).is_err());
    }

    /// Run by the test below in a program of its own, as there is no way
    /// back from it.
    #[cfg(windows)]
    #[test]
    #[ignore = "gives up this program's rights"]
    fn without_rights() {
        let place = std::env::temp_dir().join("blue-jay-sandbox-test");
        std::fs::write(&place, "before").unwrap();
        let shelf = std::env::temp_dir().join("blue-jay-shelf-test");
        std::fs::create_dir_all(&shelf).unwrap();
        windows::let_pages_write(&shelf).unwrap();
        windows::give_up_rights().unwrap();
        // Files of websites are kept in this one folder.
        std::fs::write(shelf.join("half"), "a").unwrap();
        std::fs::rename(shelf.join("half"), shelf.join("whole")).unwrap();
        assert_eq!(std::fs::read(shelf.join("whole")).unwrap(), b"a");
        std::fs::remove_file(shelf.join("whole")).unwrap();
        assert!(
            std::fs::write(&place, "after").is_err(),
            "it could write a file"
        );
        assert!(
            std::fs::remove_file(&place).is_err(),
            "it could delete a file"
        );
        assert!(
            Command::new("cmd").arg("/c").spawn().is_err(),
            "it could start a program"
        );
        // Pages still run, with code that is made as they go.
        let mut page = prism_engine::Engine::new(
            prism_engine::Parts {
                shaper: std::sync::Arc::new(prism_text::TextShaper::default()),
                beams: true,
                script: Some(prism_engine::glow()),
            },
            [400.0, 300.0],
        );
        page.load(
            "<p>x<canvas id=c></canvas><canvas id=d></canvas><script>
            const add = [0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,
                10,9,1,7,0,32,0,32,1,106,11];
            const m = new WebAssembly.Module(new Uint8Array(add));
            c.getContext('2d').fillRect(0, 0, 9, 9);
            let s = 0; for (let i = 0; i < 1e5; i++) s = (s ^ i) | 0;
            console.log(new WebAssembly.Instance(m).exports.add(40, 2), s);
            const gl = d.getContext('webgl'), dot = new Uint8Array(4);
            gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
            console.log(dot.join())</script>",
        );
        assert_eq!(page.take_console(), ["42 0", "255,0,0,255"]);
        println!("rights are gone");
    }

    #[cfg(windows)]
    #[test]
    fn pages_can_write_nothing_and_start_nothing() {
        let out = Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "sandbox::tests::without_rights",
                "--ignored",
                "--nocapture",
            ])
            .output()
            .unwrap();
        let said = String::from_utf8_lossy(&out.stdout).into_owned();
        assert!(
            out.status.success() && said.contains("rights are gone"),
            "{said}{out:?}"
        );
    }
}
