//! What differs between a Mac and Windows on this side of the app.

use std::ffi::OsStr;
use std::io;
use std::path::Path;
use std::process::Command;

/// A command-line program, to be run without a console window appearing:
/// Windows otherwise opens one for each program an app without a console runs.
pub fn command(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

/// Open a folder in Finder or File Explorer, or a web address in the default
/// browser.
pub fn open(target: &OsStr) -> Result<(), String> {
    #[cfg(windows)]
    return open::that_detached(target).map_err(|e| e.to_string());
    #[cfg(not(windows))]
    return Command::new("open").arg(target).spawn().map(|_| ()).map_err(|e| e.to_string());
}

/// Rename a folder. Windows refuses while any file in it is open, as files
/// just unpacked are for a moment while the virus scanner reads them, so
/// there it tries again for a few seconds.
pub fn rename_dir(from: &Path, to: &Path) -> io::Result<()> {
    let mut tries = if cfg!(windows) { 20 } else { 0 };
    loop {
        match std::fs::rename(from, to) {
            Err(e) if tries > 0 && e.kind() == io::ErrorKind::PermissionDenied => {
                tries -= 1;
                std::thread::sleep(std::time::Duration::from_millis(200));
            }
            result => return result,
        }
    }
}

/// A path as people write it: a canonical path on Windows starts with `\\?\`.
pub fn shown(path: &Path) -> String {
    let text = path.to_string_lossy();
    text.strip_prefix(r"\\?\").unwrap_or(&text).to_string()
}
