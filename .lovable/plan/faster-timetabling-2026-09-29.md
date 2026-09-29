# Faster timetabling

Two quick ways to fill the timetable, plus a simpler single-week view.

## 1. Single week only

The Week A / Week B switch goes away. Every lesson sits on one weekly grid, so there is nothing to duplicate. Existing lessons stay where they are.

## 2. Upload a timetable file

New **Import timetable** button on the Timetable page, working like the class import you already have.

- One row per lesson: class code, day, period, and room (room optional — the class's own room is used if blank).
- Day accepts `Monday`/`Mon`/`1`; period accepts `P1`, `AM Reg`, `PM Reg` or the period number.
- Preview before saving: how many lessons will be added, and a red list of problem rows with their row number for:
  - class code not found (with a hint to create the class or import classes first)
  - day or period not recognised
  - two classes put in the same room at the same time
  - the same lesson already on the timetable (skipped as a duplicate)
- Good rows save; problem rows are skipped.
- A **Download example file** link so the column headings are obvious.

## 3. Auto-build

New **Auto-build** panel on the Timetable page for when there is no file.

- Pick which classes to include (all by default) and how many lessons a week each one needs. Set one number for everything, or per class.
- Choose which periods can be used for teaching (registration periods excluded by default).
- Press **Build preview**: lessons are placed into free slots, spread across different days where possible, never putting two classes in the same room at the same period. Rooms come from each class's own room; classes with no room are placed freely.
- The preview shows the proposed grid and any lessons it could not place, with the reason (e.g. "no free slot in Room 12"). You can rebuild for a different arrangement or save.
- Saving adds to the existing timetable. A **Clear timetable** action is available for starting over.

## 4. Grid improvements

- Each lesson chip shows class code, subject and room.
- Room conflicts already on the grid are flagged in red so existing clashes are visible.

## Technical notes

- `timetable_slots.week_type` keeps its `'A'` default; all writes use `'A'` and reads no longer filter on it. No schema change needed.
- New `src/components/TimetableCsvImport.tsx` mirroring `ClassCsvImport.tsx`: hand-rolled CSV parsing, `norm()` matching, validation pass before insert, bulk insert, then invalidate `["timetable"]`.
- New `src/lib/timetableBuild.ts`: pure placement function (greedy, day-spread scoring, room-occupancy map keyed by `day|period|room`) returning `{ placed, unplaced }` so it is testable and the UI just renders the result.
- Timetable page gains the import dialog, an auto-build sheet/dialog, a clear-all action, and room-clash highlighting; A/B state removed.
