import { describe, expect, it } from "vitest";
import { parseQuiz } from "./format";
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

describe("answersInOrder", () => {
  it("spots answers listed A–Z, numbers by value", () => {
    expect(answersInOrder(quiz("", flags))).toBe(true);
    expect(answersInOrder(quiz("", capitals))).toBe(false);
    expect(answersInOrder(quiz("", "Paper :: 1st\nCotton :: 2nd\nLeather :: 3rd\nTin :: 10th\n"))).toBe(true);
  });
});
