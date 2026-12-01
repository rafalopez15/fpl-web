import { describe, expect, it } from "vitest";
import { readResults, toMarkdown } from "./summarize-e2e.mjs";

const result = (status, message) => ({
  status,
  errors: message ? [{ message }] : [],
});
const test = (projectName, status, results = [result("passed")]) => ({
  projectName,
  status,
  results,
});
const spec = (title, line, tests) => ({
  title,
  file: "leagues.spec.ts",
  line,
  tests,
});
const report = (suites, errors = []) => ({
  config: { projects: [{ name: "phone" }, { name: "desktop" }] },
  suites,
  errors,
});
const file = (specs, suites = []) => ({
  title: "leagues.spec.ts",
  file: "leagues.spec.ts",
  specs,
  suites,
});

describe("readResults", () => {
  it("counts each project's run and names tests by file, line and title", () => {
    const results = readResults(
      report([
        file([
          spec("opens a league", 9, [
            test("phone", "expected"),
            test("desktop", "unexpected", [
              result("failed", "\x1b[31mError: not visible\x1b[39m\n  at x"),
            ]),
          ]),
          spec("shows standings", 29, [
            test("phone", "flaky", [
              result("failed", "Timed out"),
              result("passed"),
            ]),
            test("desktop", "skipped", [result("skipped")]),
          ]),
        ]),
      ]),
    );
    expect(results.counts).toEqual({
      passed: 1,
      failed: 1,
      flaky: 1,
      skipped: 1,
    });
    expect(results.tests[0]).toEqual({
      name: "leagues.spec.ts:9 › opens a league",
      runs: { phone: "passed", desktop: "failed" },
      errors: { desktop: "Error: not visible" },
    });
    // A flaky run's earlier error isn't a failure.
    expect(results.tests[1].errors).toEqual({});
  });

  it("adds describe blocks to the name", () => {
    const describeBlock = {
      title: "standings",
      file: "leagues.spec.ts",
      specs: [spec("tints your row", 40, [test("phone", "expected")])],
    };
    const results = readResults(report([file([], [describeBlock])]));
    expect(results.tests[0].name).toBe(
      "leagues.spec.ts:40 › standings › tints your row",
    );
  });

  it("keeps errors from outside any test", () => {
    const results = readResults(
      report([file([])], [{ message: "Error: globalSetup failed\nstack" }]),
    );
    expect(results.outside).toEqual(["Error: globalSetup failed"]);
  });
});

describe("toMarkdown", () => {
  const passing = {
    projects: ["phone", "desktop"],
    tests: [
      {
        name: "leagues.spec.ts:9 › opens a league",
        runs: { phone: "passed", desktop: "passed" },
        errors: {},
      },
    ],
    counts: { passed: 2, failed: 0, flaky: 0, skipped: 0 },
    outside: [],
  };

  it("shows the totals and every test, collapsed", () => {
    const markdown = toMarkdown(passing);
    expect(markdown).toContain("## ✅ All end-to-end tests passed");
    expect(markdown).toContain("| 2 | 2 | 0 | 0 | 0 | 100.0% |");
    expect(markdown).toContain("<details><summary>All 1 tests</summary>");
    expect(markdown).toContain("| Test | phone | desktop |");
    expect(markdown).toContain(
      "| `leagues.spec.ts:9 › opens a league` | ✅ | ✅ |",
    );
    expect(markdown).not.toContain("### Failures");
    expect(markdown).not.toContain("### Passed on retry");
  });

  it("lists failures with their size and error, and flaky tests", () => {
    const markdown = toMarkdown({
      projects: ["phone", "desktop"],
      tests: [
        {
          name: "a.spec.ts:1 › fails | on desktop",
          runs: { phone: "flaky", desktop: "failed" },
          errors: { desktop: "Error: not visible" },
        },
      ],
      counts: { passed: 0, failed: 1, flaky: 1, skipped: 0 },
      outside: ["Error: teardown"],
    });
    expect(markdown).toContain("## ❌ 2 end-to-end failure(s)");
    // The flaky run passed on retry, so it counts as passed.
    expect(markdown).toContain("| 2 | 1 | 1 | 1 | 0 | 50.0% |");
    expect(markdown).toContain(
      "| `a.spec.ts:1 › fails \\| on desktop` | desktop | Error: not visible |",
    );
    expect(markdown).toContain("| Outside any test | | Error: teardown |");
    expect(markdown).toContain("### Passed on retry");
    expect(markdown).toContain("| ⚠️ | ❌ |");
  });

  it("marks a project a test didn't run in", () => {
    const markdown = toMarkdown({
      ...passing,
      tests: [{ name: "a › b", runs: { phone: "skipped" }, errors: {} }],
      counts: { passed: 0, failed: 0, flaky: 0, skipped: 1 },
    });
    expect(markdown).toContain("| `a › b` | ⏭️ | – |");
    expect(markdown).toContain("| 1 | 0 | 0 | 0 | 1 | 0.0% |");
  });
});
