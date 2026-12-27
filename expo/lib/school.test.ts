import { expect, test } from "bun:test";

import { isoDate, longDate, MARK_CODES, markTone, OTHER_MARKS, toLoginEmail, yearOf, yearsOf } from "./school";

test("a pupil username signs in as its internal school address", () => {
  expect(toLoginEmail(" ElijahD ")).toBe("elijahd@pupil.blakemis.local");
});

test("a staff email is used as typed", () => {
  expect(toLoginEmail("teacher@school.org")).toBe("teacher@school.org");
});

test("the register offers the website's eight marks, with present and late kept out of Other", () => {
  expect(MARK_CODES.map((m) => m.code)).toEqual(["/", "\\", "L", "N", "I", "M", "C", "E"]);
  expect(OTHER_MARKS.map((m) => m.code)).toEqual(["N", "I", "M", "C", "E"]);
});

test("marks keep their register meaning", () => {
  expect(markTone("/")).toBe("present");
  expect(markTone("L")).toBe("late");
  expect(markTone("N")).toBe("absent");
  expect(markTone("I")).toBe("authorised");
  expect(markTone(null)).toBe("none");
});

test("dates read as a day of the week", () => {
  expect(isoDate(new Date(2026, 11, 27))).toBe("2026-12-27");
  expect(longDate("2026-12-28")).toBe("Monday 28 December");
});

test("a class's year group comes from its year group, else from its code", () => {
  expect(yearOf({ yearGroup: "Year 8", code: "X1" })).toBe("Year 8");
  expect(yearOf({ yearGroup: null, code: "7E" })).toBe("Year 7");
  expect(yearOf({ yearGroup: null, code: "11A" })).toBe("Year 11");
  expect(yearOf({ yearGroup: null, code: "Choir" })).toBe("Other");
});

test("year groups are listed youngest first with Other last", () => {
  const groups = ["Choir", "11A", "7E", "10L", "7A"].map((code) => ({ yearGroup: null, code }));
  expect(yearsOf(groups)).toEqual(["Year 7", "Year 10", "Year 11", "Other"]);
});
