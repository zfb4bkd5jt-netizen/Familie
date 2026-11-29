// node --test kinder/stundenplan.test.js
"use strict";
const test = require("node:test");
const assert = require("assert");
require("./stundenplan.js");
const S = globalThis.Stundenplan;

test("jede Stunde hat fünf Tage", () => {
  S.PLAN.stunden.filter(s => s.tage).forEach(s => assert.strictEqual(s.tage.length, 5, "Stunde " + s.nr));
  assert.strictEqual(S.PLAN.schluss.length, 5);
});

test("Sport Mo + Do wie in heute-logik", () => {
  assert.deepStrictEqual(S.tag("2026-11-30"), { stunden: 4, schluss: "11:20", sport: true });  // Mo
  assert.strictEqual(S.tag("2026-12-01").sport, false);                                     // Di
  assert.deepStrictEqual(S.tag("2026-12-03"), { stunden: 5, schluss: "12:20", sport: true }); // Do
  assert.strictEqual(S.tag("2026-12-02").schluss, "12:20");                                  // Mi Jekisschor
});

test("Wochenende ohne Plan, nächster Schultag ist Montag", () => {
  assert.strictEqual(S.tag("2026-11-29"), null);
  assert.strictEqual(S.naechsterSchultag("2026-11-29"), "2026-11-30");
  assert.strictEqual(S.naechsterSchultag("2026-12-23", iso => iso >= "2026-12-23" && iso <= "2027-01-06"), "2027-01-07");
});

test("Kürzel haben Namen", () => {
  S.PLAN.stunden.filter(s => s.tage).forEach(s => s.tage.forEach(z => { if (z && z.bei) assert.ok(S.lehrerin(z.bei), z.bei); }));
});
