import { describe, expect, it } from "vitest";
import type { Attempt } from "./attempt";
import { assembleSeries, cumulativeQuiz, gated, parseQuiz, parseSeries, previousChunk, type Quiz, type Series } from "./quiz/format";
import { chunkOpen, unlockOf, type UnlockHistory } from "./unlocks";

const meta = parseSeries("title: Flags\nlevels: standard, list\nchunks: A, B, C\n", "/h/flags/series.txt", "/h/flags");
const cell = (folder: string, header: string, body: string): Quiz => parseQuiz(`${header}\n---\n${body}\n`, `/h/flags/${folder}/quiz.txt`, `/h/flags/${folder}`, meta);
const flags = (c: string, body: string, extra = "") => cell(c.toLowerCase(), `chunk: ${c}\nmode: prompt\n${extra}`, body);
const make = (extra = "") => assembleSeries(meta, [
  flags("A", "![France](fr.svg) :: France\n![Italy](img/it.svg){height=50} :: Italy | Italia"),
  flags("B", "![Peru](pe.svg) :: Peru", "image-height: 90"),
  flags("C", "![Chad](td.svg) :: Chad", extra),
  cell("a-list", "chunk: A\nlevel: list", "France"),
]);

describe("cumulativeQuiz", () => {
  it("puts the chunks together, finding their images from the series' folder", () => {
    const s = make();
    const q = cumulativeQuiz(s, s.quizzes.slice(0, 2));
    expect(q).toMatchObject({ id: "flags/_unlock", title: "Flags, cumulative", kind: "unlock", passPercent: 100, dir: "/h/flags", mode: "prompt" });
    expect(q.items.map((i) => [i.canonical, i.prompt?.image, i.prompt?.imageHeight])).toEqual([
      ["France", "a/fr.svg", 72], ["Italy", "a/img/it.svg", 50], ["Peru", "b/pe.svg", 90],
    ]);
    expect(s.quizzes[0].items[0].prompt?.image).toBe("fr.svg");
  });

  it("lines up data columns and asks a list answer in two chunks once", () => {
    const s = make();
    const q = cumulativeQuiz(s, [
      cell("a", "chunk: A\ncolumns: Year, Party", "Adams | John Adams ;; 1797 ;; F"),
      cell("b", "chunk: B\ncolumns: Party", "Adams | JQA ;; NR\nPolk ;; D"),
    ]);
    expect(q.columns).toEqual(["Year", "Party"]);
    expect(q.items.map((i) => [i.canonical, i.aliases, i.data])).toEqual([["Adams", ["John Adams", "JQA"], ["1797", "F"]], ["Polk", [], ["", "D"]]]);
  });
});

describe("unlocking chunks", () => {
  const today = "2027-02-10";
  // `played`: chunk quiz id → [cleared, when]; `proficient`: ids.
  function world(s: Series, o: { played?: Record<string, [boolean, string]>; proficient?: string[]; unlocks?: [string[], boolean, string][]; since?: string }) {
    const h: UnlockHistory = {
      attemptsOf: (q) => { const p = o.played?.[q.id]; return p ? [{ cleared: p[0], endedAt: p[1], startedAt: p[1] } as Attempt] : []; },
      everProficient: (q) => (o.proficient ?? []).includes(q.id),
      unlocks: (o.unlocks ?? []).map(([covers, cleared, at]) => ({ quizId: "flags/_unlock", covers, cleared, startedAt: at, endedAt: at }) as Attempt),
      since: o.since ?? "2027-01-01T00:00:00",
    };
    const isOpen = (q: Quiz) => chunkOpen(s, q, previousChunk(s, q), h);
    const u = unlockOf(s, isOpen, h, today);
    return { open: s.quizzes.slice(0, 3).filter(isOpen).map((q) => q.chunk).join(""), status: u?.status, next: u?.next?.chunk ?? null, attempts: u?.attempts, items: u?.quiz.items.length };
  }
  const [a, b, c] = ["flags/a", "flags/b", "flags/c"];
  const cleared: [boolean, string] = [true, "2027-01-20T12:00:00"];

  it("waits for the open chunks to be proficient; clearing them isn't enough", () => {
    expect(world(make(), {})).toEqual({ open: "A", status: "waiting", next: "B", attempts: 0, items: 2 });
    expect(world(make(), { played: { [a]: cleared } })).toMatchObject({ open: "A", status: "waiting" });
    expect(world(make(), { played: { [a]: cleared }, proficient: [a] })).toMatchObject({ open: "A", status: "ready", next: "B" });
  });

  it("gives one attempt a day until it is cracked, which opens one chunk", () => {
    const base = { played: { [a]: cleared }, proficient: [a] };
    expect(world(make(), { ...base, unlocks: [[[a], false, "2027-02-10T09:00:00"]] })).toMatchObject({ open: "A", status: "tomorrow", attempts: 1 });
    expect(world(make(), { ...base, unlocks: [[[a], false, "2027-02-09T09:00:00"]] })).toMatchObject({ open: "A", status: "ready", attempts: 1 });
    expect(world(make(), { ...base, unlocks: [[[a], true, "2027-02-10T09:00:00"]] })).toEqual({ open: "AB", status: "waiting", next: "C", attempts: 0, items: 3 });
  });

  it("stays cracked at the last chunk, and opens a chunk added later at once", () => {
    const s = make("retired: true");
    const done = { proficient: [a, b], unlocks: [[[a], true, "2027-01-20T09:00:00"], [[a, b], true, "2027-02-01T09:00:00"]] as [string[], boolean, string][] };
    expect(world(s, done)).toMatchObject({ open: "ABC", status: "cracked", next: null });
    expect(world(make(), done)).toMatchObject({ open: "ABC", status: "waiting", next: null, items: 4 });
  });

  it("keeps the chunks that had appeared or been played before", () => {
    const old: [boolean, string] = [true, "2026-12-20T12:00:00"];
    expect(world(make(), { played: { [a]: old } })).toMatchObject({ open: "AB", status: "waiting", next: "C" });
    expect(world(make(), { played: { [a]: old, [b]: [false, "2027-01-20T12:00:00"] }, proficient: [a, b] })).toMatchObject({ open: "AB", status: "ready", items: 3 });
    expect(world(make(), { played: { [c]: cleared } })).toMatchObject({ open: "AC", next: "B" });
  });

  it("falls back to clearing for chunks that don't go together", () => {
    const s = assembleSeries(meta, [flags("A", "x :: X"), flags("B", "y :: Y"), cell("c", "chunk: C\nmode: list", "Z")]);
    expect(gated(s)).toBe(false);
    expect(world(s, { played: { [a]: cleared } })).toMatchObject({ open: "AB", status: undefined });
  });
});
