import { seededRandom, shuffled } from "../shuffle";
import type { Quiz } from "./format";

// The order a prompt quiz's items are laid out in, as item indices. Until
// the quiz is proficient this is the same on every attempt, as its `order:`
// header says; once proficient (and always for the calibration quiz and
// cumulative quizzes) it is a fresh shuffle. A series that is a sequence
// (`order: fixed`) keeps file order throughout.
export function promptOrder(quiz: Pick<Quiz, "id" | "kind" | "order" | "items">, proficient: boolean, random: () => number = Math.random): number[] {
  const inFile = quiz.items.map((_, i) => i);
  if (quiz.order === "fixed") return inFile;
  if (quiz.kind !== "normal" || proficient) return shuffled(inFile, random);
  switch (quiz.order) {
    case "file": return inFile;
    case "prompt": return inFile.sort((a, b) => byText(quiz.items[a].prompt?.text ?? "", quiz.items[b].prompt?.text ?? "") || a - b);
    case "scrambled": return shuffled(inFile, seededRandom(quiz.id));
  }
}

// A–Z, ignoring case and accents, with numbers by value ("2nd" before "10th").
export const byText = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base", numeric: true });

// Are the answers A–Z in file order? Then file order would give them away.
export function answersInOrder(quiz: Pick<Quiz, "items">): boolean {
  const xs = quiz.items.map((it) => it.canonical);
  return xs.length >= 3 && xs.every((x, i) => i === 0 || byText(xs[i - 1], x) <= 0);
}
