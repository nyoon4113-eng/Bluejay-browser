//! Jay's keys. They are never in this repository or its releases: the
//! private build adds them to the end of its own copy of the program (see
//! `tools/add-keys.py`), and this reads them from there.

use serde_json::Value;
use std::io::{Read, Seek, SeekFrom};
use std::sync::OnceLock;

/// The program's last bytes: a list of keys as JSON, its length in eight
/// bytes (small end first), then this mark.
const MARK: &[u8; 8] = b"BJKEYS01";

fn read(program: &mut (impl Read + Seek)) -> Option<Vec<String>> {
    let size = program.seek(SeekFrom::End(0)).ok()?;
    let mut end = [0; 16];
    program.seek(SeekFrom::Start(size.checked_sub(16)?)).ok()?;
    program.read_exact(&mut end).ok()?;
    let (length, mark) = end.split_at(8);
    let length = u64::from_le_bytes(length.try_into().ok()?);
    if mark != MARK || length > 65_536 {
        return None;
    }
    program
        .seek(SeekFrom::Start(size.checked_sub(16 + length)?))
        .ok()?;
    let mut list = vec![0; length as usize];
    program.read_exact(&mut list).ok()?;
    let list: Value = serde_json::from_slice(&list).ok()?;
    let keys = list.as_array()?.iter().filter_map(Value::as_str);
    Some(keys.map(str::to_owned).collect())
}

/// The keys this copy came with, if any.
pub fn own() -> &'static [String] {
    static KEYS: OnceLock<Vec<String>> = OnceLock::new();
    KEYS.get_or_init(|| {
        let program = std::env::current_exe().and_then(std::fs::File::open);
        program
            .ok()
            .and_then(|mut p| read(&mut p))
            .unwrap_or_default()
    })
}

#[cfg(test)]
mod tests {
    use super::read;
    use std::io::Cursor;

    #[test]
    fn keys_are_read_from_the_end() {
        let list = br#"["one","two"]"#;
        let mut program = b"MZ the program".to_vec();
        assert_eq!(read(&mut Cursor::new(&program)), None);
        program.extend_from_slice(list);
        program.extend_from_slice(&(list.len() as u64).to_le_bytes());
        program.extend_from_slice(b"BJKEYS01");
        let keys = read(&mut Cursor::new(&program)).expect("keys");
        assert_eq!(keys, ["one", "two"]);
        // A length that reaches past the start is no list.
        let at = program.len() - 16;
        program[at..at + 8].copy_from_slice(&60_000u64.to_le_bytes());
        assert_eq!(read(&mut Cursor::new(&program)), None);
        assert_eq!(read(&mut Cursor::new(b"short")), None);
    }
}
