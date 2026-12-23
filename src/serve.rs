//! `blue-jay --serve 8123`: the window's page over HTTP on this computer
//! only, so the tests can open it in a browser they can drive.

use crate::api::Api;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};

pub fn serve(api: &Api, port: u16) -> std::io::Result<()> {
    let server = TcpListener::bind(("127.0.0.1", port))?;
    println!("Blue Jay is at http://127.0.0.1:{port}/");
    for stream in server.incoming().flatten() {
        let api = api.clone();
        std::thread::spawn(move || answer(&api, stream));
    }
    Ok(())
}

fn answer(api: &Api, mut stream: TcpStream) -> std::io::Result<()> {
    let mut read = BufReader::new(stream.try_clone()?);
    let mut first = String::new();
    read.read_line(&mut first)?;
    let mut length = 0;
    let mut line = String::new();
    while read.read_line(&mut line)? > 2 {
        if let Some((name, value)) = line.split_once(':')
            && name.eq_ignore_ascii_case("content-length")
        {
            length = value.trim().parse().unwrap_or(0);
        }
        line.clear();
    }
    let mut body = vec![0; length];
    read.read_exact(&mut body)?;
    let r = api.answer(first.split(' ').nth(1).unwrap_or("/"), &body);
    let more: String = (r.more.iter())
        .map(|(k, v)| format!("{k}: {v}\r\n"))
        .collect();
    write!(
        stream,
        "HTTP/1.1 {} OK\r\ncontent-type: {}\r\ncontent-length: {}\r\n{more}connection: close\r\n\r\n",
        r.status,
        r.kind,
        r.body.len()
    )?;
    stream.write_all(&r.body)
}
