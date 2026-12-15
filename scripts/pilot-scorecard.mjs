// Aggregate counts only. No network calls, identifiers, event logs or automatic approvals.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function assess(c) {
  const groups = [
    ["studentTasks", "studentSuccess", 10, 0.8, "Simplify the route and repeat the two-minute task"],
    ["parentTasks", "parentSuccess", 20, 0.75, "Revise the brief and repeat the 90-second test"],
    ["principalMeetings", "letters", 20, 0.4, "Resolve objections and retest price"],
    ["invited", "completed", 1, 0.7, "Review where students stopped"],
    ["active", "briefs", 1, 0.5, "Check print access and family handoff"],
  ];
  const keys = new Set([
    ...groups.flatMap((g) => g.slice(0, 2)),
    "phoneSurvey",
    "noPhone",
    "criticalErrors",
    "budgetObjections",
    "rehearsals",
    "interviews",
  ]);
  if (!c || Object.keys(c).some((k) => !keys.has(k)))
    throw Error("Only anonymous scorecard counts are supported.");
  for (const k of keys)
    if (c[k] !== null && (!Number.isSafeInteger(c[k]) || c[k] < 0))
      throw Error("Missing or invalid count for " + k);
  function fraction(n, d) {
    if (c[n] === null || c[d] === null) return null;
    if (c[n] > c[d]) throw Error(n + " exceeds " + d);
    return c[d] ? c[n] / c[d] : null;
  }
  fraction("active", "invited");
  fraction("completed", "active");
  fraction("budgetObjections", "principalMeetings");
  if (
    c.letters !== null &&
    c.budgetObjections !== null &&
    c.principalMeetings !== null &&
    c.letters + c.budgetObjections > c.principalMeetings
  )
    throw Error("Separate commitments from price rejections.");
  const device = fraction("noPhone", "phoneSurvey");
  const report = {
    safety:
      c.criticalErrors === null
        ? "Untested"
        : c.criticalErrors
          ? "STOP and review every critical error"
          : "No critical errors reported",
    discovery: c.interviews === null ? "Pending" : c.interviews + " / 120 interviews",
    setup: c.rehearsals === null ? "Pending" : c.rehearsals + " / 3 school rehearsals",
    access:
      device === null
        ? "Pending"
        : device > 0.35
          ? "Test supervised lab access"
          : "Continue testing device access",
  };
  for (const [base, key, min, target, action] of groups) {
    const value = fraction(key, base);
    report[key] =
      value === null || c[base] < min ? "Insufficient evidence" : value >= target ? "Target reached" : action;
  }
  if (c.principalMeetings === 20 && c.letters !== null && c.letters < 4 && c.budgetObjections >= 10)
    report.letters = "Test a smaller offer";
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.table(
    assess(JSON.parse(readFileSync(process.argv[2] || "docs/pilot-counts.example.json", "utf8"))),
  );
  console.log("Decision support only. School and specialist review still required.");
}
