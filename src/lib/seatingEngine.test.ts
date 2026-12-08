import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { adjacent, autoArrange, frontDistance, quickFill, reconcileSeats, seatPupil, type Cell } from "./seatingEngine";

const row = (y: number, n: number): Cell[] => Array.from({ length: n }, (_, x) => ({ x, y, kind: "desk" as const }));
const pupil = (id: string, last: string) => ({ id, first_name: id, last_name: last });

describe("seating plan rules", () => {
  test("dropping on an occupied desk swaps, on an empty desk moves", () => {
    assert.deepEqual(seatPupil({ "0,0": "a", "1,0": "b" }, "1,0", "a"), { "0,0": "b", "1,0": "a" });
    assert.deepEqual(seatPupil({ "0,0": "a" }, "2,0", "a"), { "2,0": "a" });
  });
  test("adjacency includes diagonals", () => {
    assert.equal(adjacent("0,0", "1,1"), true);
    assert.equal(adjacent("0,0", "2,0"), false);
  });
  test("alphabetical fills front to back A-Z", () => {
    const { seats } = autoArrange([pupil("c", "Cole"), pupil("a", "Adams"), pupil("b", "Brown")], row(1, 3), [], "az");
    assert.deepEqual(seats, { "0,1": "a", "1,1": "b", "2,1": "c" });
  });
  test("keep apart is honoured when the room allows it", () => {
    const cells = row(1, 5);
    const ps = [pupil("a", "A"), pupil("b", "B"), pupil("c", "C")];
    const { seats, unmet } = autoArrange(ps, cells, [{ id: "r", type: "apart", students: ["a", "b"] }], "az");
    const where = Object.fromEntries(Object.entries(seats).map(([k, v]) => [v, k]));
    assert.equal(adjacent(where["a"]!, where["b"]!), false);
    assert.deepEqual(unmet, []);
  });
  test("front-row rule puts the pupil in the front row", () => {
    const cells = [...row(1, 2), ...row(2, 2)];
    const ps = [pupil("a", "A"), pupil("b", "B"), pupil("c", "C"), pupil("z", "Z")];
    const { seats } = autoArrange(ps, cells, [{ id: "r", type: "front", students: ["z"] }], "az");
    const k = Object.keys(seats).find((x) => seats[x] === "z")!;
    assert.equal(frontDistance(k, cells), 0);
  });
  test("impossible rules still give a plan and list what could not be met", () => {
    const { seats, unmet } = autoArrange([pupil("a", "A"), pupil("b", "B")], row(1, 2), [{ id: "r", type: "apart", students: ["a", "b"] }], "smart");
    assert.equal(Object.keys(seats).length, 2);
    assert.equal(unmet.length, 1);
  });
  test("quick fill uses only empty desks; removed pupils lose their seat", () => {
    assert.deepEqual(quickFill({ "0,1": "a" }, row(1, 3), ["b"]), { "0,1": "a", "1,1": "b" });
    assert.deepEqual(reconcileSeats({ "0,1": "a", "1,1": "gone" }, row(1, 3), ["a"]), { "0,1": "a" });
  });
});
