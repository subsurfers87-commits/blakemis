import type { SaveRegisterInput } from "./api.gen";

export type MarkCode = SaveRegisterInput["marks"][number]["mark"];

/** The school day, in register order. Numbers match the website's periods. */
export const PERIODS = [
  { num: 1, label: "AM Reg" },
  { num: 2, label: "P1" },
  { num: 3, label: "P2" },
  { num: 4, label: "P3" },
  { num: 5, label: "PM Reg" },
  { num: 6, label: "P4" },
  { num: 7, label: "P5" },
] as const;

export function periodLabel(period: number): string {
  return PERIODS.find((p) => p.num === period)?.label ?? `P${period}`;
}

/** Every register mark, in the order and words the website uses. */
export const MARK_CODES: { code: MarkCode; label: string }[] = [
  { code: "/", label: "Present (AM)" },
  { code: "\\", label: "Present (PM)" },
  { code: "L", label: "Late" },
  { code: "N", label: "Absent - no reason yet" },
  { code: "I", label: "Illness" },
  { code: "M", label: "Medical appointment" },
  { code: "C", label: "Authorised other" },
  { code: "E", label: "Excluded" },
];

export const OTHER_MARKS = MARK_CODES.filter((m) => !["/", "\\", "L"].includes(m.code));

export type MarkTone = "present" | "late" | "absent" | "authorised" | "none";

export function markTone(mark: string | null): MarkTone {
  if (mark === "/" || mark === "\\") return "present";
  if (mark === "L") return "late";
  if (mark === "N" || mark === "E") return "absent";
  if (mark === "I" || mark === "M" || mark === "C") return "authorised";
  return "none";
}

/** Pupils sign in with a username; the school's accounts store it as an internal address. */
export function toLoginEmail(login: string): string {
  const value = login.trim();
  return value.includes("@") ? value : `${value.toLowerCase()}@pupil.blakemis.local`;
}

export function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();
}

const pad = (n: number) => String(n).padStart(2, "0");

export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Monday 4 January" from a yyyy-mm-dd date. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** The year group a class belongs to, read from its year group or the number its code starts with, as the website does. */
export function yearOf(group: { yearGroup: string | null; code: string }): string {
  const n = (group.yearGroup ?? "").match(/\d+/)?.[0] ?? group.code.match(/^\D*(\d{1,2})/)?.[1];
  return n ? `Year ${Number(n)}` : "Other";
}

/** The year groups that have classes, youngest first, with "Other" last. */
export function yearsOf(groups: { yearGroup: string | null; code: string }[]): string[] {
  const rank = (year: string) => (year === "Other" ? Number.MAX_SAFE_INTEGER : Number(year.slice(5)));
  return [...new Set(groups.map(yearOf))].sort((a, b) => rank(a) - rank(b));
}
