//! Puts Blue Jay's icon and name on the .exe.

fn main() {
    println!("cargo:rerun-if-changed=assets/blue-jay.ico");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/blue-jay.ico")
            .set("ProductName", "Blue Jay")
            .set("FileDescription", "Blue Jay");
        res.compile().expect("the icon goes into the .exe");
    }
}
