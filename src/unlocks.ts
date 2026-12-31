// Opening a series' chunks. The first chunk is open from the start. Once
// every open chunk has been proficient (at the first level), the Unlocks tab
// offers a cumulative quiz of all of them: one attempt a day, and getting
// every item right once opens the next chunk. Pure functions; app.ts feeds
// them the history and settings.
import type { Attempt } from "./attempt";
import type { AnyAttempt } from "./log";
import { cumulativeQuiz, firstLevel, gated, type Quiz, type Series } from "./quiz/format";
import { localDate } from "./schedule";

export interface UnlockHistory {
  attemptsOf: (q: Quiz) => AnyAttempt[];
  everProficient: (q: Quiz) => boolean;
  unlocks: Attempt[];      // attempts at cumulative quizzes, every series'
  since: string;           // chunks that had appeared before this time stay open
}

// Is a first-level quiz's chunk open? `prev` is the chunk before it.
export function chunkOpen(series: Series, quiz: Quiz, prev: Quiz | null, h: UnlockHistory): boolean {
  if (!prev || prev.retired || h.attemptsOf(quiz).length) return true;
  const clears = h.attemptsOf(prev).filter((a) => a.cleared);
  // Chunks that can't be put together open when the one before is cleared,
  // as every chunk did before there were cumulative quizzes.
  if (!gated(series)) return clears.length > 0;
  return clears.some((a) => a.endedAt < h.since) || h.unlocks.some((a) => a.cleared && a.covers?.includes(prev.id));
}

// ready     can be attempted now
// tomorrow  today's attempt has been used
// waiting   some open chunk has never been proficient
// cracked   passed, with no further chunk to open yet
export type UnlockStatus = "ready" | "tomorrow" | "waiting" | "cracked";

export interface Unlock {
  series: Series;
  quiz: Quiz;              // everything in the open chunks
  status: UnlockStatus;
  attempts: number;        // at this quiz, with these chunks
  waitingOn: Quiz[];       // open chunks that have never been proficient
  next: Quiz | null;       // the chunk it opens, if the series has one
}

// Where a series' cumulative quiz stands, or null when it has none.
export function unlockOf(series: Series, isOpen: (q: Quiz) => boolean, h: UnlockHistory, today: string): Unlock | null {
  if (series.retired || !gated(series)) return null;
  const chunks = firstLevel(series);
  const parts = chunks.filter(isOpen);
  const quiz = cumulativeQuiz(series, parts);
  const own = h.unlocks.filter((a) => a.quizId === quiz.id && parts.every((q) => a.covers?.includes(q.id)));
  const waitingOn = parts.filter((q) => !h.everProficient(q));
  const status = own.some((a) => a.cleared) ? "cracked"
    : waitingOn.length ? "waiting"
    : own.some((a) => localDate(new Date(a.startedAt)) === today) ? "tomorrow" : "ready";
  return { series, quiz, status, attempts: own.length, waitingOn, next: chunks.find((q) => !isOpen(q)) ?? null };
}
