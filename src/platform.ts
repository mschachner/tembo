// What differs between a Mac and Windows on the page's side.

// (No navigator: a script or test run by an older Node.)
export const isMac = /Mac/.test(globalThis.navigator?.userAgent ?? "");

// The shortcut key: ⌘ on a Mac, Ctrl elsewhere.
export function commandKey(e: KeyboardEvent): boolean {
  return (isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) && !e.altKey;
}

// How a shortcut is written: "⌘L" or "Ctrl+L".
export function shortcut(key: string): string {
  return isMac ? `⌘${key}` : `Ctrl+${key}`;
}

// style.css and the window's opening scroll position leave room for the
// traffic lights only on a Mac; elsewhere the title bar is outside the page.
export function markPlatform(): void {
  document.documentElement.dataset.os = isMac ? "mac" : "other";
  if (isMac) return;
  // On Windows the webview reloads the page on F5 and Ctrl+R, which would
  // throw away a quiz in progress. The Mac app has no such keys.
  window.addEventListener("keydown", (e) => {
    if (e.key === "F5" || (commandKey(e) && e.key.toLowerCase() === "r")) e.preventDefault();
  }, { capture: true });
}

// The parts of a path from Rust, which has backslashes on Windows.
export function pathParts(path: string): string[] {
  return path.split(/[\\/]/).filter(Boolean);
}
