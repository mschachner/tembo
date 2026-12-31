import { describe, expect, it } from "vitest";
import { addDays, daysBetween, everProficient, isDue, multiplier, NEW_STATE, planDays, replay, step, withPlan, type QuizState } from "./schedule";
import type { AttemptV1 } from "./log";

function attempt(endedAt: string, cleared: boolean): AttemptV1 {
  return {
    version: 1, quiz: "q", title: "q", mode: "list", startedAt: endedAt, endedAt,
    durationSeconds: 60, timeLimitSeconds: 0, total: 10, score: cleared ? 10 : 7, cleared, found: [], missed: [],
  };
}

describe("multiplier", () => {
  it("runs from 1 to 3", () => {
    expect(multiplier(0)).toBe(1);
    expect(multiplier(0.5)).toBe(2);
    expect(multiplier(1)).toBe(3);
    expect(multiplier(7)).toBe(3);
  });
});

describe("dates", () => {
  it("adds days across month ends and measures gaps", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(daysBetween("2026-01-31", "2026-02-03")).toBe(3);
  });
});

describe("step / replay", () => {
  it("first clear is due tomorrow; later clears multiply; failure resets", () => {
    const s1 = step(NEW_STATE, attempt("2026-10-07T20:00:00", true), 1);
    expect(s1.intervalDays).toBe(1);
    expect(s1.dueDate).toBe("2026-10-08");
    expect(s1.status).toBe("learning");

    const s2 = step(s1, attempt("2026-10-08T20:00:00", true), 1);
    expect(s2.intervalDays).toBe(3);
    expect(s2.dueDate).toBe("2026-10-11");

    const s3 = step(s2, attempt("2026-10-11T20:00:00", true), 0.5);
    expect(s3.intervalDays).toBe(6);

    const s4 = step(s3, attempt("2026-10-17T20:00:00", false), 0);
    expect(s4.intervalDays).toBe(1);
    expect(s4.dueDate).toBe("2026-10-18");
    expect(s4.attempts).toBe(4);
  });

  it("remembers having been proficient after a later failure", () => {
    const clears = ["01-01", "01-02", "01-05", "01-14", "02-10"].map((d) => attempt(`2026-${d}T20:00:00`, true));
    const failed = [...clears, attempt("2026-05-01T20:00:00", false)];
    expect(everProficient(clears.slice(0, 4), () => 1)).toBe(false);
    expect(everProficient(clears, () => 1)).toBe(true);
    expect(replay(failed, () => 1).status).toBe("learning");
    expect(everProficient(failed, () => 1)).toBe(true);
    expect(everProficient([], () => 1)).toBe(false);
  });

  it("overdue clears advance from the attempt date, not the due date", () => {
    const s1 = step(NEW_STATE, attempt("2026-10-07T20:00:00", true), 1);
    const s2 = step(s1, attempt("2026-10-20T20:00:00", true), 1);
    expect(s2.dueDate).toBe("2026-10-23");
  });

  it("reaches proficient and caps at maintenance", () => {
    let s = NEW_STATE;
    for (let i = 0; i < 10; i++) s = step(s, attempt(`2026-10-${String(10 + i).padStart(2, "0")}T20:00:00`, true), 1);
    expect(s.status).toBe("proficient");
    expect(s.intervalDays).toBe(90);
  });

  it("replay equals iterated step and new quizzes are due", () => {
    const as = [attempt("2026-10-07T20:00:00", true), attempt("2026-10-08T20:00:00", true)];
    expect(replay(as, () => 1)).toEqual(step(step(NEW_STATE, as[0], 1), as[1], 1));
    expect(isDue(NEW_STATE, "2026-10-07")).toBe(true);
    expect(isDue(replay(as, () => 1), "2026-10-10")).toBe(false);
    expect(isDue(replay(as, () => 1), "2026-10-11")).toBe(true);
  });
});

describe("daily limit", () => {
  const today = "2026-10-10";
  const due = (dueDate: string, intervalDays = 1): QuizState => ({ ...NEW_STATE, status: "learning", dueDate, intervalDays });
  const items = (...states: QuizState[]) => states.map((state, i) => ({ id: `q${i}`, state }));

  it("fills each day up to the limit and moves the rest later", () => {
    const plan = planDays(items(due(today), due(today), due(today), due("2026-10-11"), due("2026-10-20")), today, 2);
    expect([...plan].sort()).toEqual([["q0", today], ["q1", today], ["q2", "2026-10-11"], ["q3", "2026-10-11"], ["q4", "2026-10-20"]]);
  });

  it("counts what was already reviewed today", () => {
    const plan = planDays(items(due(today), due(today)), today, 2, 1);
    expect([...plan.values()]).toEqual([today, "2026-10-11"]);
    expect([...planDays(items(due(today)), today, 2, 5).values()]).toEqual(["2026-10-11"]);
  });

  it("puts a short interval ahead of a long one, unless the long one has waited", () => {
    expect(planDays(items(due(today, 60), due(today, 1)), today, 1).get("q1")).toBe(today);
    expect(planDays(items(due("2026-10-01", 60), due(today, 1)), today, 1).get("q0")).toBe(today);
  });

  it("has no limit at 0, and leaves new quizzes out", () => {
    const plan = planDays(items(due("2026-10-01"), due(today), NEW_STATE), today, 0);
    expect([...plan]).toEqual([["q0", today], ["q1", today]]);
  });

  it("moves a due date later only, keeping the interval", () => {
    const s = due("2026-10-08", 6);
    expect(withPlan(s, today, today)).toBe(s);
    expect(withPlan(s, undefined, today)).toBe(s);
    expect(withPlan(s, "2026-10-12", today)).toEqual({ ...s, dueDate: "2026-10-12", held: true });
  });

  // Far more work than the limit allows: quizzes that always fail come due
  // again every day. The ones on long intervals must still get their turn.
  it("never leaves a due quiz waiting for good", () => {
    const states = new Map<string, QuizState>();
    for (let i = 0; i < 12; i++) states.set(`fails${i}`, due(today, 1));
    states.set("long", due(today, 90));
    let day = today, longPlayed = "";
    const last = new Map<string, string>();
    for (let n = 0; n < 60; n++, day = addDays(day, 1)) {
      const plan = planDays([...states].map(([id, state]) => ({ id, state })), day, 2);
      const now = [...plan].filter(([, d]) => d === day).map(([id]) => id);
      expect(now.length).toBeLessThanOrEqual(2);
      for (const id of now) {
        if (id === "long") { longPlayed ||= day; states.set(id, due(addDays(day, 90), 90)); continue; }
        expect(daysBetween(last.get(id) ?? today, day)).toBeLessThanOrEqual(8);
        last.set(id, day);
        states.set(id, due(addDays(day, 1), 1));
      }
    }
    expect(last.size).toBe(12);
    expect(longPlayed).not.toBe("");
    expect(daysBetween(today, longPlayed)).toBeLessThanOrEqual(14);
  });
});
