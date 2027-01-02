// The prototype that reads a doctor's request must leave a field empty rather
// than suggest a blood type or number that the paper does not clearly show.
import test from "node:test";
import assert from "node:assert/strict";
import { bloodIn, unitsIn, combine } from "../prototypes/prescription/read.mjs";

const paper = (more = {}) => ({ isBloodRequest: true, product: "blood", productText: "PRBC", abo: "A", rh: "+", bloodText: "A +ve", units: 2, unitsText: "2 units", options: [], patient: "TEST", hospital: null, doctor: null, urgency: null, date: null, unclear: [], ...more });

test("blood types are recognised in Arabic and English", () => {
  for (const [text, abo, rh] of [["A +ve", "A", "+"], ["AB Negative", "AB", "-"], ["O سالب", "O", "-"], ["B موجب", "B", "+"], ["O−", "O", "-"], ["A", "A", null], ["A +ve B +ve", null, "+"], ["", null, null]])
    assert.deepEqual(bloodIn(text), { abo, rh }, text);
  assert.deepEqual(unitsIn("١٢ وحدة"), [12]);
  assert.deepEqual(unitsIn("three units"), [3]);
  assert.deepEqual(unitsIn("250 مل"), [250]);
});
test("two readings that agree are suggested", () => {
  const r = combine(paper(), paper());
  assert.deepEqual([r.product, r.abo, r.rh, r.units, r.check], ["blood", "A", "+", 2, []]);
});
test("a disagreement empties the field and asks for a check", () => {
  const r = combine(paper(), paper({ abo: "B", bloodText: "B +ve", units: 3, unitsText: "3 units" }));
  assert.deepEqual([r.abo, r.rh, r.units], [null, null, null]);
  assert.deepEqual([...r.check].sort(), ["abo", "rh", "units"]);
});
test("a value that its own quoted words do not support is not suggested", () => {
  const odd = paper({ abo: "O", bloodText: "A +ve", units: 5, unitsText: "2 units" });
  const r = combine(odd, odd);
  assert.deepEqual([r.abo, r.rh, r.units], [null, null, null]);
});
test("half a blood type is shown as missing, and another paper fills nothing", () => {
  const half = paper({ rh: null, bloodText: "A" });
  assert.equal(combine(half, half).abo, null);
  assert.deepEqual(combine(paper(), paper({ isBloodRequest: false })), { isBloodRequest: false, check: [] });
});
