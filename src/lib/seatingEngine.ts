/** Pure seating-plan logic: room templates, rule checks and the auto-arrange solver. */

export type CellKind = "desk" | "teacher" | "board" | "door";
export type Cell = { x: number; y: number; kind: CellKind };
export type Seats = Record<string, string>; // "x,y" -> student id

export type LocationRuleType = "front" | "teacher" | "door" | "avoid_front" | "avoid_back";
export type SeatingRule =
  | { id: string; type: "apart" | "together"; students: string[] }
  | { id: string; type: LocationRuleType; students: [string] };

export type ArrangeMode = "az" | "za" | "boygirl" | "mixed" | "smart";
export type ArrangePupil = { id: string; first_name: string; last_name: string; gender?: string | null; score?: number };

export const key = (x: number, y: number) => `${x},${y}`;
export const parseKey = (k: string) => {
  const [x, y] = k.split(",").map(Number);
  return { x: x ?? 0, y: y ?? 0 };
};

export const RULE_LABELS: Record<SeatingRule["type"], string> = {
  apart: "Keep apart",
  together: "Sit together",
  front: "Front row / near board",
  teacher: "Near teacher desk",
  door: "Near exit / door",
  avoid_front: "Avoid front",
  avoid_back: "Avoid back",
};

export type TemplateName = "rows" | "horseshoe" | "groups" | "exam";
export const TEMPLATES: { id: TemplateName; label: string }[] = [
  { id: "rows", label: "Rows & pairs" },
  { id: "horseshoe", label: "Horseshoe / U-shape" },
  { id: "groups", label: "Grouped tables" },
  { id: "exam", label: "Exam rows (spaced)" },
];

/** Builds a room for the given grid. Row 0 is the front (whiteboard). */
export function buildTemplate(t: TemplateName, cols: number, rows: number): Cell[] {
  const cells: Cell[] = [];
  const mid = Math.floor(cols / 2);
  cells.push({ x: Math.max(0, mid - 1), y: 0, kind: "board" }, { x: mid, y: 0, kind: "board" });
  cells.push({ x: cols - 1, y: 0, kind: "teacher" });
  cells.push({ x: 0, y: rows - 1, kind: "door" });
  const desk = (x: number, y: number) => {
    if (x < 0 || y < 1 || x >= cols || y >= rows) return;
    if (cells.some((c) => c.x === x && c.y === y)) return;
    cells.push({ x, y, kind: "desk" });
  };
  for (let y = 2; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (t === "rows" && x % 3 !== 2) desk(x, y);
      if (t === "exam" && x % 2 === 0 && y % 2 === 0) desk(x, y);
      if (t === "groups" && x % 3 !== 2 && (y - 2) % 3 !== 2) desk(x, y);
      if (t === "horseshoe" && (x === 1 || x === cols - 2 || y === rows - 1) && x > 0 && x < cols - 1) desk(x, y);
    }
  }
  return cells;
}

export const adjacent = (a: string, b: string) => {
  const p = parseKey(a);
  const q = parseKey(b);
  return a !== b && Math.abs(p.x - q.x) <= 1 && Math.abs(p.y - q.y) <= 1;
};

/** 0 = front row. */
export function frontDistance(k: string, cells: Cell[]) {
  const ys = cells.filter((c) => c.kind === "desk").map((c) => c.y);
  return parseKey(k).y - Math.min(...ys);
}

function nearest(k: string, cells: Cell[], kind: CellKind) {
  const p = parseKey(k);
  const targets = cells.filter((c) => c.kind === kind);
  if (!targets.length) return Infinity;
  return Math.min(...targets.map((c) => Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y))));
}

/** Returns the label of every rule that the given seating breaks. */
export function unmetRules(seats: Seats, rules: SeatingRule[], cells: Cell[], name: (id: string) => string): string[] {
  const where: Record<string, string> = {};
  for (const [k, id] of Object.entries(seats)) where[id] = k;
  const deskKeys = cells.filter((c) => c.kind === "desk").map((c) => key(c.x, c.y));
  const maxFront = Math.max(0, ...deskKeys.map((k) => frontDistance(k, cells)));
  const out: string[] = [];
  for (const r of rules) {
    const seated = r.students.filter((s) => where[s]);
    if (r.type === "apart") {
      for (let i = 0; i < seated.length; i++)
        for (let j = i + 1; j < seated.length; j++)
          if (adjacent(where[seated[i]!]!, where[seated[j]!]!))
            out.push(`Keep apart: ${name(seated[i]!)} and ${name(seated[j]!)} are next to each other`);
      continue;
    }
    if (r.type === "together") {
      const [a, ...rest] = seated;
      if (a && rest.some((b) => !adjacent(where[a]!, where[b]!)))
        out.push(`Sit together: ${r.students.map(name).join(" & ")} are not next to each other`);
      continue;
    }
    const s = r.students[0];
    const k = where[s];
    if (!k) continue;
    const ok =
      r.type === "front" ? frontDistance(k, cells) === 0
      : r.type === "avoid_front" ? frontDistance(k, cells) > 0
      : r.type === "avoid_back" ? frontDistance(k, cells) < maxFront || maxFront === 0
      : r.type === "teacher" ? nearest(k, cells, "teacher") <= 2
      : nearest(k, cells, "door") <= 2;
    if (!ok) out.push(`${RULE_LABELS[r.type]}: ${name(s)}`);
  }
  return out;
}

function orderPupils(list: ArrangePupil[], mode: ArrangeMode, rand: () => number): ArrangePupil[] {
  const byName = [...list].sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name));
  if (mode === "az") return byName;
  if (mode === "za") return byName.reverse();
  if (mode === "boygirl") {
    const boys = byName.filter((s) => (s.gender ?? "").toLowerCase().startsWith("m"));
    const rest = byName.filter((s) => !(s.gender ?? "").toLowerCase().startsWith("m"));
    const out: ArrangePupil[] = [];
    for (let i = 0; i < Math.max(boys.length, rest.length); i++) {
      if (boys[i]) out.push(boys[i]!);
      if (rest[i]) out.push(rest[i]!);
    }
    return out;
  }
  if (mode === "mixed") {
    // Alternate high and low scorers so each table mixes ability.
    const sorted = [...list].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    const out: ArrangePupil[] = [];
    while (sorted.length) {
      out.push(sorted.shift()!);
      if (sorted.length) out.push(sorted.pop()!);
    }
    return out;
  }
  return [...list].map((s) => [rand(), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
}

function seedRandom(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/**
 * Places pupils on desks. Location rules are placed first, then keep-apart and
 * sit-together are honoured where possible. Always returns a full best-fit plan.
 */
export function autoArrange(
  pupils: ArrangePupil[],
  cells: Cell[],
  rules: SeatingRule[],
  mode: ArrangeMode,
  seed = Date.now(),
): { seats: Seats; unmet: string[] } {
  const desks = cells
    .filter((c) => c.kind === "desk")
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((c) => key(c.x, c.y));
  const name = (id: string) => {
    const p = pupils.find((s) => s.id === id);
    return p ? `${p.first_name} ${p.last_name}` : "Unknown";
  };
  const ids = new Set(pupils.map((p) => p.id));
  const live = rules.filter((r) => r.students.every((s) => ids.has(s)));
  const attempts = mode === "smart" ? 40 : rules.length ? 8 : 1;
  const rand = seedRandom(seed);
  let best: { seats: Seats; unmet: string[] } | null = null;

  for (let a = 0; a < attempts; a++) {
    const order = orderPupils(pupils, a === 0 ? mode : mode === "smart" ? "smart" : mode, rand);
    const seats: Seats = {};
    const free = new Set(desks);
    const where: Record<string, string> = {};
    const place = (sid: string, k: string) => {
      seats[k] = sid;
      where[sid] = k;
      free.delete(k);
    };
    const conflicts = (sid: string, k: string) =>
      live.filter((r) => r.type === "apart" && r.students.includes(sid))
        .some((r) => r.students.some((o) => o !== sid && where[o] && adjacent(where[o]!, k)));

    const scoreFor = (sid: string, k: string) => {
      let score = 0;
      for (const r of live) {
        if (!r.students.includes(sid)) continue;
        const d = frontDistance(k, cells);
        if (r.type === "front") score += d * 10;
        if (r.type === "avoid_front" && d === 0) score += 50;
        if (r.type === "avoid_back") score -= d;
        if (r.type === "teacher") score += nearest(k, cells, "teacher") * 10;
        if (r.type === "door") score += nearest(k, cells, "door") * 10;
        if (r.type === "together") for (const o of r.students) if (o !== sid && where[o] && !adjacent(where[o]!, k)) score += 20;
      }
      if (conflicts(sid, k)) score += 1000;
      return score;
    };

    // Pupils with location rules first, then everyone else in the chosen order.
    const located = new Set(live.filter((r) => r.type !== "apart" && r.type !== "together").map((r) => r.students[0]));
    const queue = [...order.filter((p) => located.has(p.id)), ...order.filter((p) => !located.has(p.id))];
    for (const p of queue) {
      if (!free.size) break;
      const constrained = live.some((r) => r.students.includes(p.id));
      const options = [...free];
      const k = constrained
        ? options.reduce((b, o) => (scoreFor(p.id, o) < scoreFor(p.id, b) ? o : b))
        : (options.find((o) => !conflicts(p.id, o)) ?? options[0]!);
      place(p.id, k);
    }
    const unmet = unmetRules(seats, live, cells, name);
    if (!best || unmet.length < best.unmet.length) best = { seats, unmet };
    if (!unmet.length) break;
  }
  const seatedCount = Object.keys(best!.seats).length;
  if (seatedCount < pupils.length) best!.unmet.push(`${pupils.length - seatedCount} pupil(s) have no desk — add more desks`);
  return best!;
}

/** Fills free desks front-to-back with the given pupils (already ordered). */
export function quickFill(seats: Seats, cells: Cell[], pupilIds: string[]): Seats {
  const next = { ...seats };
  const free = cells.filter((c) => c.kind === "desk" && !next[key(c.x, c.y)]).sort((a, b) => a.y - b.y || a.x - b.x);
  pupilIds.forEach((id, i) => {
    const d = free[i];
    if (d) next[key(d.x, d.y)] = id;
  });
  return next;
}

/** Moves a pupil to a desk: empty desk = move, occupied desk = swap. */
export function seatPupil(seats: Seats, deskKey: string, studentId: string): Seats {
  const next = { ...seats };
  const from = Object.keys(next).find((k) => next[k] === studentId);
  const occupant = next[deskKey];
  if (from) delete next[from];
  next[deskKey] = studentId;
  if (from && occupant && occupant !== studentId) next[from] = occupant;
  return next;
}

/** Drops seats for pupils no longer enrolled or desks that no longer exist. */
export function reconcileSeats(seats: Seats, cells: Cell[], rosterIds: string[]): Seats {
  const roster = new Set(rosterIds);
  const desks = new Set(cells.filter((c) => c.kind === "desk").map((c) => key(c.x, c.y)));
  return Object.fromEntries(Object.entries(seats).filter(([k, id]) => roster.has(id) && desks.has(k)));
}
