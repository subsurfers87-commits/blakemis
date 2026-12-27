import { expect, test } from "bun:test";

import { isoDate, longDate, MARK_CODES, markTone, OTHER_MARKS, toLoginEmail } from "./school";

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
