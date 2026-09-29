import { PERIODS } from "@/lib/mis";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export type TimetableSlot = {
  id: string;
  class_id: string;
  day_of_week: number;
  period_num: number;
  week_type: string;
  room: string | null;
};

export type PlannedSlot = {
  class_id: string;
  day_of_week: number;
  period_num: number;
  room: string | null;
};

export type BuildClass = { id: string; class_code: string; room: string | null };

export type BuildInput = {
  classes: BuildClass[];
  lessonsPerClass: Record<string, number>;
  periods: number[];
  existing: PlannedSlot[];
  shuffle?: boolean;
};

export type Unplaced = { classId: string; classCode: string; count: number; reason: string };

export const roomKey = (day: number, period: number, room: string) =>
  `${day}|${period}|${room.trim().toLowerCase()}`;
const slotKey = (day: number, period: number) => `${day}|${period}`;

/** Teaching periods: everything that is not a registration period. */
export const TEACHING_PERIODS = PERIODS.filter((p) => !/reg/i.test(p.label)).map((p) => p.num);

export function parseDay(raw: string): number | null {
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  const n = Number(v);
  if (Number.isInteger(n) && n >= 1 && n <= 5) return n;
  const i = DAYS.findIndex((d) => d.toLowerCase() === v || d.slice(0, 3).toLowerCase() === v);
  return i >= 0 ? i + 1 : null;
}

export function parsePeriod(raw: string): number | null {
  const v = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!v) return null;
  const exact = PERIODS.find((p) => p.label.toLowerCase() === v);
  if (exact) return exact.num;
  const compact = v.replace(/[^a-z0-9]/g, "");
  const byLabel = PERIODS.find((p) => p.label.toLowerCase().replace(/[^a-z0-9]/g, "") === compact);
  if (byLabel) return byLabel.num;
  const n = Number(compact);
  if (Number.isInteger(n) && PERIODS.some((p) => p.num === n)) return n;
  const m = /^p(\d+)$/.exec(compact);
  if (m) {
    const label = `P${m[1]}`;
    const byP = PERIODS.find((p) => p.label.toLowerCase() === label.toLowerCase());
    if (byP) return byP.num;
  }
  return null;
}

/**
 * Greedy placement: spreads a class's lessons across different days and never
 * puts two classes in the same room in the same period.
 */
export function buildTimetable(input: BuildInput): { placed: PlannedSlot[]; unplaced: Unplaced[] } {
  const rooms = new Set<string>();
  const classSlots = new Map<string, Set<string>>();
  const dayLoad = new Map<string, number>();
  const periodLoad = new Map<number, number>();

  for (const s of input.existing) {
    if (s.room) rooms.add(roomKey(s.day_of_week, s.period_num, s.room));
    const set = classSlots.get(s.class_id) ?? new Set<string>();
    set.add(slotKey(s.day_of_week, s.period_num));
    classSlots.set(s.class_id, set);
    const dk = `${s.class_id}|${s.day_of_week}`;
    dayLoad.set(dk, (dayLoad.get(dk) ?? 0) + 1);
    periodLoad.set(s.period_num, (periodLoad.get(s.period_num) ?? 0) + 1);
  }

  const periods = input.periods.length ? input.periods : TEACHING_PERIODS;
  const placed: PlannedSlot[] = [];
  const unplaced: Unplaced[] = [];

  const queue = input.classes
    .map((c) => ({ c, want: Math.max(0, Math.floor(input.lessonsPerClass[c.id] ?? 0)) }))
    .filter((x) => x.want > 0)
    .sort((a, b) => b.want - a.want || a.c.class_code.localeCompare(b.c.class_code));

  for (const { c, want } of queue) {
    let missed = 0;
    for (let n = 0; n < want; n++) {
      let best: { day: number; period: number; score: number } | null = null;
      for (let day = 1; day <= DAYS.length; day++) {
        for (const period of periods) {
          if (classSlots.get(c.id)?.has(slotKey(day, period))) continue;
          if (c.room && rooms.has(roomKey(day, period, c.room))) continue;
          const onDay = dayLoad.get(`${c.id}|${day}`) ?? 0;
          const busy = periodLoad.get(period) ?? 0;
          const jitter = input.shuffle ? Math.random() : 0;
          const score = onDay * 100 + busy + jitter;
          if (!best || score < best.score) best = { day, period, score };
        }
      }
      if (!best) {
        missed++;
        continue;
      }
      const slot: PlannedSlot = {
        class_id: c.id,
        day_of_week: best.day,
        period_num: best.period,
        room: c.room,
      };
      placed.push(slot);
      if (c.room) rooms.add(roomKey(best.day, best.period, c.room));
      const set = classSlots.get(c.id) ?? new Set<string>();
      set.add(slotKey(best.day, best.period));
      classSlots.set(c.id, set);
      dayLoad.set(`${c.id}|${best.day}`, (dayLoad.get(`${c.id}|${best.day}`) ?? 0) + 1);
      periodLoad.set(best.period, (periodLoad.get(best.period) ?? 0) + 1);
    }
    if (missed)
      unplaced.push({
        classId: c.id,
        classCode: c.class_code,
        count: missed,
        reason: c.room
          ? `no free slot left in room ${c.room}`
          : "no free slot left in the chosen periods",
      });
  }

  return { placed, unplaced };
}

/** Rooms double-booked in the same day + period. */
export function roomConflicts(slots: TimetableSlot[]): Set<string> {
  const seen = new Map<string, string[]>();
  for (const s of slots) {
    if (!s.room) continue;
    const k = roomKey(s.day_of_week, s.period_num, s.room);
    seen.set(k, [...(seen.get(k) ?? []), s.id]);
  }
  const bad = new Set<string>();
  for (const ids of seen.values()) if (ids.length > 1) ids.forEach((id) => bad.add(id));
  return bad;
}
