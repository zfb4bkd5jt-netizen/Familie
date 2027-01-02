// node --test taschengeld/logik.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert");
require("./logik.js");
const T = globalThis.TaschengeldLogik;

test("Start ist ein Sonntag, vorher ist nichts offen", () => {
  assert.equal(new Date(2027, 0, 3).getDay(), 0);
  assert.deepEqual(T.offeneSonntage(T.daten(null), "2027-01-02"), []);
  assert.deepEqual(T.offeneSonntage(T.daten(null), "2027-01-03"), ["2027-01-03"]);
});

test("Vergessene Sonntage bleiben offen, auch über die Zeitumstellung", () => {
  const d = T.daten(null);
  T.taschengeldZahlen(d, "2027-03-21", "2027-03-21T09:00:00.000Z", "Maike");
  assert.deepEqual(T.offeneSonntage(d, "2027-04-05"), ["2027-03-28", "2027-04-04"]);
});

test("Taschengeld und Fluchgeld werden getrennt gezahlt, beides landet in der Spardose", () => {
  const d = T.daten(null);
  T.fluchEintragen(d, "Matthias", "2027-01-01T10:00:00.000Z", "a");
  T.fluchEintragen(d, "Günter", "2027-01-02T10:00:00.000Z", "b");
  T.taschengeldZahlen(d, "2027-01-03", "2027-01-03T09:00:00.000Z", "Maike");
  assert.equal(T.spardose(d), 50);
  assert.deepEqual(T.offeneFluche(d).map(f => f.wer), ["Günter", "Matthias"]);
  T.fluchgeldZahlen(d, "2027-01-03T09:01:00.000Z", "Matthias");
  assert.equal(T.spardose(d), 100);
  assert.equal(T.offeneFluche(d).length, 0);
  assert.deepEqual(T.zahlungen(d).map(z => [z.art, z.betrag, z.von]), [["fluchgeld", 50, "Matthias"], ["taschengeld", 50, "Maike"]]);
});

test("Zahlung zurücknehmen macht nur diese wieder offen", () => {
  const d = T.daten(null);
  T.fluchEintragen(d, "Maike", "2027-01-01T10:00:00.000Z", "a");
  T.fluchgeldZahlen(d, "2027-01-03T09:00:00.000Z", "Maike");
  T.taschengeldZahlen(d, "2027-01-03", "2027-01-03T09:00:00.000Z", "Maike");
  T.zahlungZuruecknehmen(d, T.zahlungen(d).find(z => z.art === "fluchgeld"));
  assert.equal(T.offeneFluche(d).length, 1);
  assert.equal(T.spardose(d), 50);
});

test("Zwei Handys gleichzeitig: Flüche bleiben erhalten, der Sonntag zählt einmal", () => {
  globalThis.window = globalThis;
  require("../gemeinsam/sync.js");
  const a = T.daten(null), b = T.daten(null);
  T.fluchEintragen(a, "Maike", "2027-01-02T10:00:00.000Z", "a");
  T.fluchEintragen(b, "Matthias", "2027-01-02T11:00:00.000Z", "b");
  T.taschengeldZahlen(a, "2027-01-03", "2027-01-03T09:00:00.000Z", "Maike");
  T.taschengeldZahlen(b, "2027-01-03", "2027-01-03T09:00:05.000Z", "Matthias");
  const m = globalThis.FamilieSync.merge(undefined, a, b);
  assert.equal(m.fluche.length, 2);
  assert.equal(T.spardose(m), 50);
});

test("Euro-Beträge", () => {
  assert.equal(T.euro(75), "0,75\u00a0€");
  assert.equal(T.euro(1205), "12,05\u00a0€");
});

test("Nachtrag: eigener offener Posten, einzeln gezahlt und zurücknehmbar", () => {
  const d = T.daten(null);
  assert.equal(T.summe(T.offeneNachtraege(d)), 500);
  T.taschengeldZahlen(d, "2027-01-03", "2027-01-03T09:00:00.000Z", "Maike");
  assert.equal(T.offeneNachtraege(d).length, 1);
  T.nachtragZahlen(d, "2027-01-04T09:00:00.000Z", "Matthias");
  assert.equal(T.offeneNachtraege(d).length, 0);
  assert.equal(T.spardose(d), 550);
  assert.deepEqual(T.offeneSonntage(d, "2027-01-03"), []);
  T.zahlungZuruecknehmen(d, T.zahlungen(d).find(z => z.art === "nachtrag"));
  assert.equal(T.offeneNachtraege(d).length, 1);
  assert.equal(T.spardose(d), 50);
});

test("Münzen: jede Person hat eine eigene Farbe, unbekannte Namen die neutrale", () => {
  assert.equal(new Set(T.FLUCHER.map(T.farbe)).size, T.FLUCHER.length);
  assert.equal(T.farbe("Oma"), T.farbe("Jemand anders"));
});

test("Münzen: für jeden Fluch ein eigener Platz im Glas, ohne Überlappung", () => {
  assert.equal(T.muenzPlaetze(0).plaetze.length, 0);
  for (const n of [1, 14, 15, 40, 100]) {
    const { r, plaetze } = T.muenzPlaetze(n);
    assert.equal(plaetze.length, n);
    plaetze.forEach(([x, y], i) => {
      assert.ok(x - r >= 23 && x + r <= 167 && y + r <= 193 && y - r >= 60);
      for (const [a, b] of plaetze.slice(0, i)) assert.ok(Math.hypot(x - a, y - b) >= 2 * r - 0.5, `n=${n}`);
    });
  }
});
