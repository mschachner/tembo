// Dev-only stand-in for the Rust commands, used when the page runs in a
// browser rather than in Tauri. Quizzes and themes come from the repo via
// Vite globs; the library, attempts and settings live in the browser's
// storage, starting empty.
const seriesSources = import.meta.glob(["../watering-hole/*/series.txt", "!../watering-hole/_*/**"], { query: "?raw", import: "default" });
const quizSources = import.meta.glob(["../watering-hole/*/*/quiz.txt", "!../watering-hole/_*/**"], { query: "?raw", import: "default" });
const quizImages = import.meta.glob("../watering-hole/*/*/**/*.{svg,png,jpg,jpeg,gif,webp}", { query: "?url", import: "default" });
const bannerImages = import.meta.glob("../banners/*.{jpg,jpeg,png,webp}", { query: "?url", import: "default" });
const themeSources = import.meta.glob("../themes/*.json", { query: "?raw", import: "default" });

let attempts = (import.meta.env.VITE_MOCK_ATTEMPTS as string | undefined) ?? "";
let settings = localStorage.getItem("mock-settings") ?? "";
const deletedThemes = new Set<string>();
// Shared between preview windows through localStorage, like files on disk.
const savedThemesNow = () => new Map<string, string>(JSON.parse(localStorage.getItem("mock-themes") ?? "[]"));

export async function mockInvoke<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  switch (cmd) {
    case "sync_now":
      return undefined as T;
    case "sync_status":
      return { data: { source: null, last_ok: null, error: null }, hole: { source: null, last_ok: null, error: null } } as T;
    case "folders":
      return { data: "/mock/data", hole: "/mock/watering-hole" } as T;
    case "list_series": {
      const byDir = new Map<string, { dir: string; path: string; source: string | null; quizzes: { dir: string; path: string; source: string }[] }>();
      const seriesOf = (dir: string) => {
        if (!byDir.has(dir)) byDir.set(dir, { dir, path: `${dir}/series.txt`, source: null, quizzes: [] });
        return byDir.get(dir)!;
      };
      for (const [file, load] of Object.entries(seriesSources)) {
        seriesOf(file.replace(/\/series\.txt$/, "").replace(/^\.\.\//, "/mock/")).source = (await load()) as string;
      }
      for (const [file, load] of Object.entries(quizSources)) {
        const dir = file.replace(/\/quiz\.txt$/, "").replace(/^\.\.\//, "/mock/");
        seriesOf(dir.replace(/\/[^/]+$/, "")).quizzes.push({ dir, path: `${dir}/quiz.txt`, source: (await load()) as string });
      }
      for (const s of byDir.values()) s.quizzes.sort((a, b) => a.path.localeCompare(b.path));
      return [...byDir.values()].sort((a, b) => a.dir.localeCompare(b.dir)) as T;
    }
    case "open_folder":
      return undefined as T;
    case "open_url":
      window.open(String(args.url), "_blank", "noopener");
      return undefined as T;
    case "read_library":
      return (localStorage.getItem("mock-library") ?? "") as T;
    case "write_library":
      localStorage.setItem("mock-library", (args.ids as string[]).map((id) => `${id}\n`).join(""));
      return undefined as T;
    case "read_asset": {
      const load = quizImages[`${String(args.dir).replace(/^\/mock\//, "../")}/${args.rel}`];
      if (!load) throw new Error(`${args.rel}: not found`);
      return (await load()) as T;
    }
    case "read_banner": {
      const load = bannerImages[`../${args.rel}`];
      if (!load) throw new Error(`${args.rel}: not found`);
      return (await load()) as T;
    }
    case "read_attempts":
      return (localStorage.getItem("mock-attempts") ?? attempts) as T;
    case "clear_attempts":
      attempts = "";
      localStorage.setItem("mock-attempts", "");
      return "/mock/data/attempts.backup.jsonl" as T; // nothing is written
    case "delete_attempt": {
      const same = (a: { quiz: string; startedAt: string; endedAt: string }) =>
        a.quiz === args.quiz && a.startedAt === args.startedAt && a.endedAt === args.endedAt;
      const lines = (localStorage.getItem("mock-attempts") ?? attempts).split("\n").filter((l) => l.trim() !== "");
      const kept = lines.filter((l) => { try { return !same(JSON.parse(l)); } catch { return true; } });
      if (kept.length !== lines.length - 1) throw new Error("that attempt is not in the log");
      attempts = kept.map((l) => `${l}\n`).join("");
      localStorage.setItem("mock-attempts", attempts);
      return undefined as T;
    }
    case "append_attempt":
      attempts = `${localStorage.getItem("mock-attempts") ?? attempts}${args.line}\n`;
      localStorage.setItem("mock-attempts", attempts);
      return undefined as T;
    case "list_themes": {
      const savedThemes = savedThemesNow();
      const out = [];
      for (const [file, load] of Object.entries(themeSources)) {
        const name = file.replace(/^.*\//, "").replace(/\.json$/, "");
        if (!deletedThemes.has(name)) out.push({ name, json: (await load()) as string, custom: false });
      }
      for (const [name, json] of savedThemes) if (!deletedThemes.has(name)) out.push({ name, json, custom: true });
      out.sort((a, b) => a.name.localeCompare(b.name));
      return out as T;
    }
    case "write_theme": {
      if (Object.keys(themeSources).some((f) => f.endsWith(`/${args.name}.json`))) {
        throw new Error(`${args.name} is a default preset; choose another name`);
      }
      const savedThemes = savedThemesNow();
      savedThemes.set(String(args.name), String(args.json));
      localStorage.setItem("mock-themes", JSON.stringify([...savedThemes]));
      return undefined as T;
    }
    case "delete_theme": {
      deletedThemes.add(String(args.name));
      const saved = savedThemesNow(); saved.delete(String(args.name));
      localStorage.setItem("mock-themes", JSON.stringify([...saved]));
      return undefined as T;
    }
    case "read_settings":
      return (localStorage.getItem("mock-settings") ?? settings) as T;
    case "write_settings":
      settings = String(args.json);
      localStorage.setItem("mock-settings", settings);
      return undefined as T;
    default:
      throw new Error(`mock: unknown command ${cmd}`);
  }
}
