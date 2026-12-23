//! Keeping the Watering Hole current.
//!
//! The quizzes are in the Tembo repository on GitHub, in `watering-hole/`.
//! `refresh` asks GitHub which commit the branch is at; when that is not the
//! commit already downloaded, it fetches that commit's archive, unpacks its
//! `watering-hole/` beside the current one and swaps the two. A download that
//! fails or holds no series leaves the current one as it is.
//!
//! It runs the system's curl and tar, which every Mac has, and Windows since
//! 2018. (git is not used
//! here: on a Mac without the developer tools, running it asks to install
//! them.) It runs on a background thread, one refresh at a time; failures are
//! recorded for the settings page and never interrupt play.

use crate::paths::dirs;
use crate::platform::{command, rename_dir};
use crate::sync::{now, Status};
use std::fs;
use std::path::Path;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter};

const REPO: &str = "mschachner/tembo";
const BRANCH: &str = "main";

static BUSY: Mutex<()> = Mutex::new(());
static STATUS: Mutex<Status> = Mutex::new(Status { source: None, last_ok: None, error: None });

fn run(program: &str, args: &[&str]) -> Result<Vec<u8>, String> {
    let out = command(program).args(args).output().map_err(|e| format!("{program}: {e}"))?;
    if out.status.success() {
        Ok(out.stdout)
    } else {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        Err(err.lines().last().map(str::to_owned).unwrap_or_else(|| format!("{program} failed")))
    }
}

/// The commit `branch` is at, from a repository's ref advertisement
/// (`<repo>.git/info/refs?service=git-upload-pack`): one line per ref, four
/// length digits, the 40-digit commit, a space and the ref's name.
fn head_of(advertisement: &str, branch: &str) -> Option<String> {
    let name = format!(" refs/heads/{branch}");
    advertisement.lines().find_map(|line| {
        let rest = line.strip_suffix(&name)?;
        let sha = rest.get(rest.len().checked_sub(40)?..)?;
        sha.chars().all(|c| c.is_ascii_hexdigit()).then(|| sha.to_string())
    })
}

fn remote_head() -> Result<String, String> {
    let url = format!("https://github.com/{REPO}.git/info/refs?service=git-upload-pack");
    let out = run("curl", &["-fsSL", "--max-time", "20", &url])?;
    head_of(&String::from_utf8_lossy(&out), BRANCH)
        .ok_or_else(|| format!("{REPO}: no branch {BRANCH}"))
}

/// The commit the downloaded Watering Hole came from, if there is one.
fn downloaded_commit(cache: &Path) -> Option<String> {
    let text = fs::read_to_string(cache.join("watering-hole").join(".commit")).ok()?;
    Some(text.trim().to_string()).filter(|s| !s.is_empty())
}

fn has_series(hole: &Path) -> bool {
    fs::read_dir(hole)
        .map(|entries| entries.flatten().any(|e| e.path().join("series.txt").is_file()))
        .unwrap_or(false)
}

/// Unpack a repository archive (one top-level folder holding the
/// repository's files) and put its `watering-hole/` in place of the one in
/// `cache`, marked with `commit`. `work` is a scratch folder inside `cache`.
fn install(archive: &Path, commit: &str, cache: &Path, work: &Path) -> Result<(), String> {
    let unpacked = work.join("repo");
    fs::create_dir_all(&unpacked).map_err(|e| e.to_string())?;
    run("tar", &[
        "-xzf", &archive.to_string_lossy(),
        "-C", &unpacked.to_string_lossy(),
        "--strip-components", "1",
    ])?;
    let new = unpacked.join("watering-hole");
    if !has_series(&new) {
        return Err("the download holds no quiz series".into());
    }
    fs::write(new.join(".commit"), format!("{commit}\n")).map_err(|e| e.to_string())?;
    let current = cache.join("watering-hole");
    let old = work.join("old");
    let had = current.exists();
    if had {
        rename_dir(&current, &old).map_err(|e| format!("{}: {e}", current.display()))?;
    }
    if let Err(e) = rename_dir(&new, &current) {
        if had {
            let _ = rename_dir(&old, &current);
        }
        return Err(format!("{}: {e}", current.display()));
    }
    Ok(())
}

/// Returns whether a newer Watering Hole was put in place.
fn refresh_locked(cache: &Path) -> Result<bool, String> {
    let commit = remote_head()?;
    if downloaded_commit(cache).as_deref() == Some(commit.as_str()) {
        return Ok(false);
    }
    let work = cache.join("watering-hole.tmp");
    let _ = fs::remove_dir_all(&work);
    fs::create_dir_all(&work).map_err(|e| format!("{}: {e}", work.display()))?;
    let archive = work.join("archive.tar.gz");
    let url = format!("https://codeload.github.com/{REPO}/tar.gz/{commit}");
    let result = run("curl", &["-fsSL", "--max-time", "120", "-o", &archive.to_string_lossy(), &url])
        .and_then(|_| install(&archive, &commit, cache, &work));
    let _ = fs::remove_dir_all(&work);
    result.map(|()| true)
}

/// Check for a newer Watering Hole in the background; tells the windows to
/// reload if one arrived. Does nothing in a checkout.
pub fn refresh(app: AppHandle) {
    let Some(cache) = dirs().cache.clone() else { return };
    std::thread::spawn(move || {
        let _guard = BUSY.lock().unwrap();
        let result = refresh_locked(&cache);
        let mut s = STATUS.lock().unwrap();
        match result {
            Ok(changed) => {
                s.last_ok = Some(now());
                s.error = None;
                drop(s);
                if changed {
                    let _ = app.emit("tembo", serde_json::json!({ "kind": "synced" }));
                }
            }
            Err(e) => s.error = Some(e),
        }
    });
}

/// `source` is where the Watering Hole is downloaded from; None in a checkout.
pub fn status() -> Status {
    let mut s = STATUS.lock().unwrap().clone();
    s.source = dirs().cache.as_ref().map(|_| format!("github.com/{REPO}"));
    s
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("tembo-test-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn reads_the_branch_commit_from_an_advertisement() {
        let a = "7fd1a60b01f91b314f59955a4e4d4e80d8edf11d";
        let b = "b1b3f9723831141a31a1a7252a213e216ea76e56";
        let text = format!(
            "001e# service=git-upload-pack\n0000015b{a} HEAD\0multi_ack symref=HEAD:refs/heads/main\n\
             003d{b} refs/heads/main\n003f{a} refs/heads/mainline\n0000"
        );
        assert_eq!(head_of(&text, "main"), Some(b.to_string()));
        assert_eq!(head_of(&text, "mainline"), Some(a.to_string()));
        assert_eq!(head_of(&text, "other"), None);
        assert_eq!(head_of("003dnot-a-commit refs/heads/main\n", "main"), None);
    }

    /// An archive shaped like GitHub's: `<top>/watering-hole/...`.
    fn archive(dir: &Path, series: &[&str]) -> PathBuf {
        let top = dir.join("src").join("tembo-abc");
        fs::create_dir_all(top.join("watering-hole")).unwrap();
        fs::write(top.join("README.md"), "x").unwrap();
        fs::write(top.join("watering-hole").join("_backlog.md"), "x").unwrap();
        for s in series {
            let quiz = top.join("watering-hole").join(s).join("standard");
            fs::create_dir_all(&quiz).unwrap();
            fs::write(top.join("watering-hole").join(s).join("series.txt"), "title: t\n").unwrap();
            fs::write(quiz.join("quiz.txt"), "mode: list\n---\na\n").unwrap();
        }
        let out = dir.join("archive.tar.gz");
        run("tar", &["-czf", &out.to_string_lossy(), "-C", &dir.join("src").to_string_lossy(), "tembo-abc"]).unwrap();
        fs::remove_dir_all(dir.join("src")).unwrap();
        out
    }

    #[test]
    fn installs_and_replaces_the_watering_hole() {
        let dir = scratch("install");
        let cache = dir.join("cache");
        let work = cache.join("watering-hole.tmp");
        fs::create_dir_all(&work).unwrap();

        let first = archive(&dir, &["muses"]);
        install(&first, "c1", &cache, &work).unwrap();
        assert!(cache.join("watering-hole/muses/standard/quiz.txt").is_file());
        assert_eq!(downloaded_commit(&cache), Some("c1".into()));
        fs::remove_dir_all(&work).unwrap();

        // A later download replaces the folder whole: series gone from the
        // repository are gone here too.
        fs::create_dir_all(&work).unwrap();
        let second = archive(&dir, &["capitals", "flags"]);
        install(&second, "c2", &cache, &work).unwrap();
        assert!(!cache.join("watering-hole/muses").exists());
        assert!(cache.join("watering-hole/flags/series.txt").is_file());
        assert_eq!(downloaded_commit(&cache), Some("c2".into()));
        fs::remove_dir_all(&work).unwrap();

        // A download with no series changes nothing.
        fs::create_dir_all(&work).unwrap();
        let empty = archive(&dir, &[]);
        assert!(install(&empty, "c3", &cache, &work).is_err());
        assert_eq!(downloaded_commit(&cache), Some("c2".into()));
        assert!(cache.join("watering-hole/capitals/series.txt").is_file());

        fs::remove_dir_all(&dir).unwrap();
    }
}
