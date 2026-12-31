import type { AnyAttempt } from "./log";

// Quiz-level spaced repetition. The interval starts at one day on the
// first clear and is multiplied by m(grade) on each later clear; a failed
// attempt resets it to one day. Due dates are whole local days.

export const PROFICIENT_DAYS = 60;
export const MAINTENANCE_DAYS = 90;

export type Status = "new" | "learning" | "proficient";

export interface QuizState {
  status: Status;
  intervalDays: number;      // 0 for new
  dueDate: string | null;    // YYYY-MM-DD local; null for new
  lastAttemptAt: string | null;
  attempts: number;
  lastGrade: number | null;
  held?: boolean;            // dueDate was moved later by the daily limit
}

export const NEW_STATE: QuizState = {
  status: "new",
  intervalDays: 0,
  dueDate: null,
  lastAttemptAt: null,
  attempts: 0,
  lastGrade: null,
};

// 1 (labored clear) to 3 (fully fluent).
export function multiplier(grade: number): number {
  return 1 + 2 * Math.min(1, Math.max(0, grade));
}

export function localDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return localDate(new Date(y, m - 1, d + n));
}

export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000);
}

export function step(state: QuizState, attempt: AnyAttempt, grade: number): QuizState {
  let interval: number;
  if (attempt.cleared) {
    interval = state.intervalDays === 0 ? 1 : state.intervalDays * multiplier(grade);
    interval = Math.min(interval, MAINTENANCE_DAYS);
  } else {
    interval = 1;
  }
  const ended = new Date(attempt.endedAt);
  return {
    status: interval >= PROFICIENT_DAYS ? "proficient" : "learning",
    intervalDays: interval,
    dueDate: addDays(localDate(ended), Math.max(1, Math.round(interval))),
    lastAttemptAt: attempt.endedAt,
    attempts: state.attempts + 1,
    lastGrade: grade,
  };
}

// Attempts must be in chronological order.
export function replay(attempts: AnyAttempt[], gradeOf: (a: AnyAttempt) => number): QuizState {
  return attempts.reduce((s, a) => step(s, a, gradeOf(a)), NEW_STATE);
}

// Was the quiz proficient after any of its attempts, even if not now?
export function everProficient(attempts: AnyAttempt[], gradeOf: (a: AnyAttempt) => number): boolean {
  let state = NEW_STATE;
  return attempts.some((a) => (state = step(state, a, gradeOf(a))).status === "proficient");
}

export function isDue(state: QuizState, today: string): boolean {
  return state.dueDate === null || state.dueDate <= today;
}

// The daily limit. Each day takes at most `limit` of the quizzes that have
// come due, and the rest wait for a later day. The order is by deadline: the
// due date plus a little slack that grows with the interval (a tenth of it,
// a week at most), since a day's delay costs a quiz on a long interval less
// than one on a short interval. Every attempt sets a due date after the day
// it is made, so once a waiting quiz reaches its deadline no other quiz can
// newly get ahead of it: the ones already ahead run out and its turn comes.
const SLACK = 0.1;
const MAX_SLACK_DAYS = 7;

export function deadline(state: QuizState): string {
  return addDays(state.dueDate!, Math.min(MAX_SLACK_DAYS, Math.floor(state.intervalDays * SLACK)));
}

// The day each quiz gets, by id, looking ahead from today as though every
// day's quizzes are played. `usedToday` is how many of today's places have
// been taken already. New quizzes have no due date and are left out. A limit
// of 0 is no limit: every quiz keeps its due date (today, if overdue).
export function planDays(items: { id: string; state: QuizState }[], today: string, limit: number, usedToday = 0): Map<string, string> {
  const plan = new Map<string, string>();
  const waiting = items.filter((x) => x.state.dueDate !== null)
    .map((x) => ({ id: x.id, due: x.state.dueDate! < today ? today : x.state.dueDate!, deadline: deadline(x.state), interval: x.state.intervalDays }))
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || a.interval - b.interval || a.id.localeCompare(b.id));
  if (limit <= 0) return new Map(waiting.map((x) => [x.id, x.due]));
  let left = waiting;
  for (let day = today, room = Math.max(0, limit - usedToday); left.length; day = addDays(day, 1), room = limit) {
    const later: typeof left = [];
    for (const x of left) {
      if (room > 0 && x.due <= day) { plan.set(x.id, day); room--; } else later.push(x);
    }
    left = later;
  }
  return plan;
}

// The state with its due date moved to the planned day, if that is later.
export function withPlan(state: QuizState, planned: string | undefined, today: string): QuizState {
  if (!planned || state.dueDate === null || planned <= today || planned <= state.dueDate) return state;
  return { ...state, dueDate: planned, held: true };
}
