import { describe, expect, it } from "vitest";
import { assembleSeries, cumulativeQuiz, parseQuiz, parseSeries } from "./format";
import { answersInOrder, promptOrder } from "./order";

const quiz = (order: string, body: string) =>
  parseQuiz(`mode: prompt\nid: q\n${order ? `order: ${order}\n` : ""}---\n${body}`);
const capitals = "Lima :: Peru\nBogotá :: Colombia\nQuito :: Ecuador\nAsunción :: Paraguay\n";
const flags = "![Argentina](a.svg) :: Argentina\n![Bolivia](b.svg) :: Bolivia\n![Chile](c.svg) :: Chile\n![Peru](p.svg) :: Peru\n![Uruguay](u.svg) :: Uruguay\n";

describe("promptOrder", () => {
  it("keeps file order by default", () => {
    expect(promptOrder(quiz("", capitals), false)).toEqual([0, 1, 2, 3]);
  });
  it("sorts by prompt, ignoring accents", () => {
    expect(promptOrder(quiz("prompt", capitals), false)).toEqual([3, 1, 0, 2]);
  });
  it("scrambles the same way every time, and differently per quiz", () => {
    const q = quiz("scrambled", flags);
    const once = promptOrder(q, false);
    expect(promptOrder(q, false)).toEqual(once);
    expect(once.slice().sort()).toEqual([0, 1, 2, 3, 4]);
    const others = ["r", "s", "t", "u", "v"].map((id) => promptOrder({ ...q, id }, false).join());
    expect(new Set([once.join(), ...others]).size).toBeGreaterThan(1);
  });
  it("shuffles afresh once proficient", () => {
    const q = quiz("prompt", capitals);
    let n = 0;
    const random = () => [0.1, 0.9, 0.5][n++ % 3];
    expect(promptOrder(q, true, random)).not.toEqual(promptOrder(q, false));
  });
  it("refuses to sort image prompts by their text", () => {
    expect(() => quiz("prompt", flags)).toThrow(/order: scrambled/);
  });
});

describe("order: fixed", () => {
  const series = (header: string) => {
    const meta = parseSeries(`title: Presidents\nlevels: standard, flipped\n${header}`, "/h/p/series.txt", "/h/p");
    const cell = (chunk: string, body: string, extra = "") =>
      parseQuiz(`chunk: ${chunk}\nmode: prompt\n${extra}---\n${body}`, `/h/p/${chunk}/quiz.txt`, `/h/p/${chunk}`, meta);
    return assembleSeries(meta, [
      cell("4–6", "4th :: Madison\n5th :: Monroe\n6th :: Quincy Adams\n"),
      cell("1–3", "1st :: Washington\n2nd :: Adams\n3rd :: Jefferson\n"),
      cell("4–6", "Madison :: 4th\nAdams :: 2nd\nJackson :: 7th\n", "level: flipped\norder: prompt\n"),
    ]);
  };
  const random = () => 0;   // moves every item
  const played = (s: ReturnType<typeof series>) => {
    const q = cumulativeQuiz(s, s.quizzes.slice(0, 2));
    return promptOrder(q, false, random).map((i) => q.items[i].prompt!.text);
  };

  it("never shuffles the series' quizzes, proficient or cumulative", () => {
    const s = series("order: fixed\nchunks: 4–6, 1–3\n");
    expect(promptOrder(s.quizzes[0], true, random)).toEqual([0, 1, 2]);
    expect(played(s)).toEqual(["4th", "5th", "6th", "1st", "2nd", "3rd"]);
  });
  it("puts the chunks of a cumulative quiz in `sequence:` order", () => {
    const s = series("order: fixed\nchunks: 4–6, 1–3\nsequence: 1–3, 4–6\n");
    expect(s.chunks).toEqual(["4–6", "1–3"]);
    expect(played(s)).toEqual(["1st", "2nd", "3rd", "4th", "5th", "6th"]);
  });
  it("still shuffles other series, and a quiz with an order of its own", () => {
    const open = series("chunks: 4–6, 1–3\n");
    expect(promptOrder(open.quizzes[0], true, random)).not.toEqual([0, 1, 2]);
    expect(played(open)).not.toEqual(["4th", "5th", "6th", "1st", "2nd", "3rd"]);
    const flipped = series("order: fixed\n").quizzes[2];
    expect(promptOrder(flipped, false)).toEqual([1, 2, 0]);
    expect(promptOrder(flipped, true, () => 0.999)).toEqual([0, 1, 2]);
  });
  it("refuses headers that make no sense", () => {
    expect(() => series("order: scrambled\n")).toThrow(/unknown order/);
    expect(() => series("sequence: 1–3, 4–6\n")).toThrow(/needs `order: fixed`/);
    expect(() => series("order: fixed\nsequence: 1–3\n")).toThrow(/each of the series' chunks/);
    expect(() => quiz("fixed", capitals)).toThrow(/series.txt/);
  });
});

describe("answersInOrder", () => {
  it("spots answers listed A–Z, numbers by value", () => {
    expect(answersInOrder(quiz("", flags))).toBe(true);
    expect(answersInOrder(quiz("", capitals))).toBe(false);
    expect(answersInOrder(quiz("", "Paper :: 1st\nCotton :: 2nd\nLeather :: 3rd\nTin :: 10th\n"))).toBe(true);
  });
});
