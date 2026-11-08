import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { DETENTION_TYPES, detentionStatusFromKey } from "./detentionRules";

describe("after-school detention rules", () => {
  test("only offers After School, never Break or Headteacher", () => {
    assert.deepEqual(DETENTION_TYPES, ["After School"]);
  });
  test("accepts attendance keyboard codes", () => {
    assert.equal(detentionStatusFromKey("/"), "Attended");
    assert.equal(detentionStatusFromKey("l"), "Late");
    assert.equal(detentionStatusFromKey("N"), "Failed to Attend");
    assert.equal(detentionStatusFromKey("Delete"), "Pending");
    assert.equal(detentionStatusFromKey("q"), undefined);
  });
});