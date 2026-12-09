// node --test packlisten/logik.test.js
'use strict';
const test = require('node:test');
const assert = require('assert');
const P = require('./logik.js');

test('Startlisten haben eindeutige, feste ids', () => {
  const a = P.neu(), b = P.neu();
  assert.deepStrictEqual(a, b);
  const ids = a.listen.flatMap(l => [l.id, ...l.punkte.map(p => p.id)]);
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.ok(a.listen.find(l => l.id === 'p-kita-tilda').fuer === 'Tilda');
});

test('abhaken, Stand und zurücksetzen', () => {
  const l = P.neu().listen.find(x => x.id === 'p-sport-benno');
  assert.strictEqual(P.stand(l).gepackt, 0);
  assert.strictEqual(P.umschalten(l, l.punkte[0].id, 'Maike'), true);
  assert.strictEqual(l.gepackt[l.punkte[0].id].wer, 'Maike');
  assert.deepStrictEqual(P.stand(l), { gesamt: 6, gepackt: 1, offen: 5, fertig: false, angefangen: true });
  assert.strictEqual(P.umschalten(l, l.punkte[0].id), false);
  l.punkte.forEach(p => P.umschalten(l, p.id));
  assert.strictEqual(P.stand(l).fertig, true);
  const vorher = P.zuruecksetzen(l);
  assert.strictEqual(Object.keys(vorher).length, 6);
  assert.strictEqual(P.stand(l).gepackt, 0);
  assert.ok(l.zurueck);
});

test('gelöschte Punkte zählen nicht mehr als gepackt', () => {
  const l = P.neueListe('Test', '', null);
  const p = P.punktHinzufuegen(l, 'Brille');
  P.punktHinzufuegen(l, '  ');
  assert.strictEqual(l.punkte.length, 1);
  P.umschalten(l, p.id);
  P.punktEntfernen(l, p.id);
  assert.deepStrictEqual(l.gepackt, {});
  assert.strictEqual(P.stand(l).fertig, false);
});

test('Gruppen: erst für alle, dann Familie in Reihenfolge', () => {
  const l = P.neu().listen.find(x => x.id === 'p-urlaub');
  const g = P.gruppen(l, ['Matthias', 'Maike', 'Benno', 'Tilda']).map(x => x.wer);
  assert.deepStrictEqual(g, ['', 'Matthias', 'Maike', 'Benno', 'Tilda']);
});

test('Kopie übernimmt Punkte ohne Haken, mit neuen ids', () => {
  const v = P.neu().listen.find(x => x.id === 'p-ausflug');
  P.umschalten(v, v.punkte[0].id);
  let n = 0;
  const k = P.neueListe('Zoo', '', v, () => 'k' + (n++));
  assert.strictEqual(k.punkte.length, v.punkte.length);
  assert.deepStrictEqual(k.gepackt, {});
  assert.ok(k.punkte.every(p => !v.punkte.some(q => q.id === p.id)));
});

test('alsText zeigt nur Offenes, nach Person', () => {
  const l = P.neu().listen.find(x => x.id === 'p-opa');
  l.punkte.filter(p => p.wer === 'Benno').forEach(p => P.umschalten(l, p.id));
  const t = P.alsText(l, ['Benno', 'Tilda']);
  assert.ok(!t.includes('Benno:'));
  assert.ok(t.includes('Tilda:\n☐ Schlafanzug'));
});

test('Abgleich: Abhaken auf zwei Handys geht nicht verloren', () => {
  // gleiche Merge-Regeln wie gemeinsam/sync.js (feldweise Objekte)
  global.window = global;
  require('../gemeinsam/sync.js');
  const M = global.FamilieSync.merge;
  const basis = P.neu();
  const a = JSON.parse(JSON.stringify(basis)), b = JSON.parse(JSON.stringify(basis));
  P.umschalten(a.listen[0], a.listen[0].punkte[0].id, 'Maike');
  P.umschalten(b.listen[0], b.listen[0].punkte[1].id, 'Matthias');
  const m = M(basis, a, b);
  assert.strictEqual(P.stand(m.listen[0]).gepackt, 2);
  // Zurücksetzen auf einem Handy, während das andere nichts ändert: alles offen
  const r = JSON.parse(JSON.stringify(m));
  P.zuruecksetzen(r.listen[0]);
  assert.strictEqual(P.stand(M(m, r, m).listen[0]).gepackt, 0);
});
