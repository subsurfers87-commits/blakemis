import { expect, test } from "bun:test";

import { dueLabel } from "./homework";

test("homework past its due date is overdue", () => {
  expect(dueLabel("2026-12-20", "2026-12-27")).toEqual({ text: "Overdue", tone: "destructive" });
});
test("homework due on the day says due today", () => {
  expect(dueLabel("2026-12-27", "2026-12-27")).toEqual({ text: "Due today", tone: "default" });
});
test("later homework shows its date", () => {
  expect(dueLabel("2027-01-05", "2026-12-27")).toEqual({ text: "2027-01-05", tone: "secondary" });
});
