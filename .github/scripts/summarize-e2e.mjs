// Summarizes Playwright's JSON report in the job log, step summary and PR comment.
// Without a usable report (the build or a web server failed first, or the run was
// cut off), summarizes the log like summarize-log.mjs.
//
//     node summarize-e2e.mjs success|failure e2e-results.json e2e.log [e2e-summary.md]
import { existsSync, readFileSync } from "node:fs";
import { toMarkdown as logMarkdown } from "./summarize-log.mjs";
import {
  cell,
  firstLine,
  readJson,
  stripColors,
  writeMarkdown,
} from "./summary-output.mjs";

const TITLE = "End-to-end tests";
const ICONS = { passed: "✅", failed: "❌", flaky: "⚠️", skipped: "⏭️" };
const STATUS = {
  expected: "passed",
  unexpected: "failed",
  flaky: "flaky",
  skipped: "skipped",
};

// value is set instead of message when a test throws something that isn't an Error.
export function errorLine(error) {
  const text = error?.message ?? error?.value ?? error?.stack;
  return firstLine(stripColors(text).trim());
}

// Null when the report is missing or was cut off mid-write.
export function readReport(path) {
  try {
    return readJson(path);
  } catch {
    return null;
  }
}

function* specs(suite, titles = []) {
  // The file's own suite has the file as its title; describe blocks add theirs.
  const path = suite.title === suite.file ? titles : [...titles, suite.title];
  for (const spec of suite.specs ?? []) yield [spec, [...path, spec.title]];
  for (const child of suite.suites ?? []) yield* specs(child, path);
}

export function readResults(report) {
  const projects = report.config.projects.map((project) => project.name);
  const tests = [];
  for (const suite of report.suites) {
    for (const [spec, titles] of specs(suite)) {
      const runs = {};
      const errors = {};
      for (const test of spec.tests) {
        const status = STATUS[test.status] ?? "failed";
        runs[test.projectName] = status;
        if (status === "failed") {
          const failed = test.results.flatMap((result) => result.errors ?? []);
          errors[test.projectName] = errorLine(failed.at(-1));
        }
      }
      tests.push({
        name: `${spec.file}:${spec.line} › ${titles.join(" › ")}`,
        runs,
        errors,
      });
    }
  }
  const counts = { passed: 0, failed: 0, flaky: 0, skipped: 0 };
  for (const test of tests) {
    for (const status of Object.values(test.runs)) counts[status] += 1;
  }
  const outside = (report.errors ?? []).map(errorLine);
  return { projects, tests, counts, outside };
}

export function toMarkdown(results) {
  const { projects, tests, counts, outside } = results;
  // Flaky runs passed on retry, so they count as passed too.
  const passed = counts.passed + counts.flaky;
  const total = passed + counts.failed + counts.skipped;
  const rate = total ? (passed / total) * 100 : 0;
  const failures = tests.flatMap((test) =>
    Object.entries(test.errors).map(([project, error]) => [
      test.name,
      project,
      error,
    ]),
  );
  const failed = failures.length + outside.length;
  const status = failed
    ? `❌ ${failed} end-to-end failure(s)`
    : "✅ All end-to-end tests passed";
  const lines = [
    `## ${status}`,
    "",
    "| Total | Passed | Failed | Flaky | Skipped | Pass rate |",
    "|---|---|---|---|---|---|",
    `| ${total} | ${passed} | ${counts.failed} | ${counts.flaky} | ${counts.skipped} | ${rate.toFixed(1)}% |`,
  ];
  if (failed) {
    lines.push(
      "",
      "### Failures",
      "",
      "| Test | Size | Error |",
      "|---|---|---|",
    );
    for (const [name, project, error] of failures) {
      lines.push(`| \`${cell(name)}\` | ${project} | ${cell(error)} |`);
    }
    for (const error of outside)
      lines.push(`| Outside any test | | ${cell(error)} |`);
  }
  const flaky = tests.filter((test) =>
    Object.values(test.runs).includes("flaky"),
  );
  if (flaky.length) {
    lines.push("", "### Passed on retry", "");
    for (const test of flaky) lines.push(`- \`${test.name}\``);
  }
  if (tests.length) {
    lines.push(
      "",
      `<details><summary>All ${tests.length} tests</summary>`,
      "",
      `| Test | ${projects.join(" | ")} |`,
      `|---|${projects.map(() => "---|").join("")}`,
    );
    for (const test of tests) {
      const icons = projects.map((project) => ICONS[test.runs[project]] ?? "–");
      lines.push(`| \`${cell(test.name)}\` | ${icons.join(" | ")} |`);
    }
    lines.push("", "</details>");
  }
  return lines.join("\n") + "\n";
}

function main() {
  const [outcome, reportPath, logPath, markdownPath] = process.argv.slice(2);
  const report = readReport(reportPath);
  if (report && report.suites.length) {
    const results = readResults(report);
    console.log(
      Object.entries(results.counts)
        .map(([status, count]) => `${count} ${status}`)
        .join(", "),
    );
    writeMarkdown(toMarkdown(results), markdownPath);
    return;
  }
  if (outcome !== "success" && !existsSync(logPath)) {
    writeMarkdown(`## ⚠️ ${TITLE} didn't run\n`, markdownPath);
    return;
  }
  const log = existsSync(logPath) ? readFileSync(logPath, "utf8") : "";
  writeMarkdown(logMarkdown(TITLE, outcome, log), markdownPath);
}

if (import.meta.main) main();
