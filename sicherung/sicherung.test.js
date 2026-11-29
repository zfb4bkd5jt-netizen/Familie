// Tests für die Sicherung: node --test sicherung/sicherung.test.js
"use strict";
const test = require("node:test");
const assert = require("assert");
const S = require("./sichern.js");
require("../gemeinsam/sicherung.js");
const App = globalThis.FamilieSicherung;

const CODE = "0123456789abcdef0123456789abcdef";
const exportObj = { format: "familie-export", version: 1, erstellt: "2026-11-29T03:00:00.000Z",
  daten: { "familie.aufgaben.v1": [{ id: "a", titel: "Müll rausstellen" }], "familie.personen": [{ id: "m", name: "Matthias" }] } };

test("nur App-Daten werden gesichert", () => {
  const d = S.auswahl({ "familie.essen.v1": {}, "familie.eingang.x-1": "lidl: Milch", "push.status": {}, "familie.push.v1": [] });
  assert.deepStrictEqual(Object.keys(d), ["familie.essen.v1", "familie.push.v1"]);
});

test("verschlüsselt, ohne Klartext in der Datei", () => {
  const datei = S.verschluesseln(exportObj, CODE);
  const text = JSON.stringify(datei);
  assert.ok(!/Müll|Matthias|aufgaben/.test(text));
  assert.deepStrictEqual(S.entschluesseln(datei, CODE), exportObj);
});

test("die App entschlüsselt, was GitHub Actions gesichert hat", async () => {
  const datei = S.verschluesseln(exportObj, CODE);
  assert.deepStrictEqual(await App.entschluesseln(datei, CODE), exportObj);
});

test("falscher Familien-Code wird erkannt", async () => {
  const datei = S.verschluesseln(exportObj, CODE);
  await assert.rejects(App.entschluesseln(datei, "f".repeat(32)), /passt nicht/);
});
