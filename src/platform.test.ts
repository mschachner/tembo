import { describe, expect, it } from "vitest";
import { pathParts } from "./platform";
import { parseQuiz, parseSeries } from "./quiz/format";

describe("paths", () => {
  it("splits Mac and Windows paths", () => {
    expect(pathParts("/Users/x/watering-hole/muses/")).toEqual(["Users", "x", "watering-hole", "muses"]);
    expect(pathParts("C:\\Users\\x\\watering-hole\\muses")).toEqual(["C:", "Users", "x", "watering-hole", "muses"]);
  });

  it("gives series and quizzes the same ids on Windows as on a Mac", () => {
    const ids = (["/Users/x/watering-hole/muses/standard", "C:\\Users\\x\\watering-hole\\muses\\standard"]).map((dir) => {
      const sep = dir.includes("\\") ? "\\" : "/";
      const series = dir.slice(0, dir.lastIndexOf(sep));
      const meta = parseSeries("title: Muses\nlevels: standard\n", `${series}${sep}series.txt`, series);
      const quiz = parseQuiz("level: standard\nmode: list\n---\nClio\n", `${dir}${sep}quiz.txt`, dir, meta);
      return [meta.id, quiz.id];
    });
    expect(ids).toEqual([["muses", "muses/standard"], ["muses", "muses/standard"]]);
  });
});
