// Tests: node --test aufgaben/board.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* Lädt familie.js und aufgaben-daten.js mit festem "heute" (Do, 17.12.2026). */
function umgebung(heuteIso = '2026-12-17') {
  const daten = {};
  const localStorage = {
    getItem: (k) => (k in daten ? daten[k] : null),
    setItem: (k, v) => { daten[k] = String(v); },
    removeItem: (k) => { delete daten[k]; },
    key: (i) => Object.keys(daten)[i],
    get length() { return Object.keys(daten).length; }
  };
  const [j, m, t] = heuteIso.split('-').map(Number);
  const EchtesDate = Date;
  class FestesDate extends EchtesDate {
    constructor(...a) { if (a.length) super(...a); else super(j, m - 1, t, 12); }
    static now() { return new EchtesDate(j, m - 1, t, 12).getTime(); }
  }
  const ctx = { localStorage, Date: FestesDate, Math, JSON, String, Number, Array, Object, parseInt, console };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['gemeinsam/familie.js', 'aufgaben/aufgaben-daten.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
  }
  ctx.Aufgaben.__ls = localStorage;
  return ctx.Aufgaben;
}

test('Wochenende ist der Sonntag der laufenden Woche', () => {
  const A = umgebung();
  assert.equal(A.wochenEnde('2026-12-17'), '2026-12-20');
  assert.equal(A.wochenEnde('2026-12-20'), '2026-12-20');
  assert.equal(A.wochenEnde('2026-12-21'), '2026-12-27');
});

test('Spalten automatisch nach Datum, Routinen nur wenn diese Woche dran', () => {
  const A = umgebung();
  const bald = A.speichern({ titel: 'Baum holen', start: '2026-12-19' });
  const spaeter = A.speichern({ titel: 'Silvester', start: '2026-12-30' });
  const ohne = A.speichern({ titel: 'Steuer', start: null, spalte: 'offen' });
  const muell = A.speichern({ titel: 'Müll', start: '2026-12-18', wiederholung: { art: 'woechentlich', intervall: 2 } });
  const zahnarzt = A.speichern({ titel: 'Zahnarzt', start: '2027-02-01', wiederholung: { art: 'monatlich', intervall: 6 } });
  assert.equal(A.spalteVon(bald), 'woche');
  assert.equal(A.spalteVon(spaeter), 'offen');
  assert.equal(A.spalteVon(ohne), 'offen');
  assert.equal(ohne.faellig, null);
  assert.equal(A.status(ohne), 'ohne');
  assert.equal(A.spalteVon(muell), 'woche');
  assert.equal(A.spalteVon(zahnarzt), null);
  const b = A.board(A.alle());
  assert.deepEqual([...b.woche.map(a => a.titel)], ['Müll', 'Baum holen']);
});

test('Ziehen: Läuft, Erledigt und zurück', () => {
  const A = umgebung();
  const t = A.speichern({ titel: 'Geschenke', start: null, spalte: 'offen' });
  assert.equal(A.verschieben(t.id, 'laeuft').ok, true);
  assert.equal(A.spalteVon(A.holen(t.id)), 'laeuft');
  A.verschieben(t.id, 'erledigt');
  let a = A.holen(t.id);
  assert.equal(A.spalteVon(a), 'erledigt');
  assert.equal(A.status(a), 'erledigt');
  A.verschieben(t.id, 'woche');
  a = A.holen(t.id);
  assert.equal(A.spalteVon(a), 'woche');
  assert.equal(a.verlauf.length, 0);
});

test('Rückgängig nach Erledigt stellt die alte Spalte wieder her', () => {
  const A = umgebung();
  const t = A.speichern({ titel: 'Fahrrad', start: null, spalte: 'laeuft' });
  A.erledigen(t.id);
  A.rueckgaengig(t.id);
  assert.equal(A.spalteVon(A.holen(t.id)), 'laeuft');
});

test('Routinen lassen sich nur abhaken, nicht in andere Spalten ziehen', () => {
  const A = umgebung();
  const r = A.speichern({ titel: 'Müll', start: '2026-12-18', wiederholung: { art: 'woechentlich', intervall: 2 } });
  assert.equal(A.verschieben(r.id, 'laeuft').grund, 'routine');
  A.verschieben(r.id, 'erledigt');
  assert.equal(A.holen(r.id).faellig, '2027-01-01');
  assert.equal(A.spalteVon(A.holen(r.id)), null, 'nächster Termin erst in zwei Wochen');
});

test('Heute Fälliges bleibt in Diese Woche', () => {
  const A = umgebung();
  const t = A.speichern({ titel: 'Wichteln', start: '2026-12-17' });
  assert.equal(A.verschieben(t.id, 'offen').grund, 'faellig');
  const s = A.speichern({ titel: 'Später', start: '2026-12-19', spalte: 'offen' });
  assert.equal(A.spalteVon(s), 'offen', 'ausdrücklich nach Offen gelegt');
  assert.equal(A.spalteVon(s, '2026-12-19'), 'woche', 'am Tag selbst wieder in der Woche');
});

test('Erledigte bleiben 14 Tage in der Spalte', () => {
  const A = umgebung();
  const t = A.speichern({ titel: 'Reifen', start: '2026-12-01' });
  A.erledigen(t.id);
  const a = A.holen(t.id);
  assert.equal(A.spalteVon(a, '2026-12-31'), 'erledigt');
  assert.equal(A.spalteVon(a, '2027-01-01'), null);
});

test('Schritte und Notizen', () => {
  const A = umgebung();
  const t = A.speichern({ titel: 'Geschenke', start: null, spalte: 'laeuft' });
  A.schrittHinzufuegen(t.id, 'Lego');
  A.schrittHinzufuegen(t.id, '  ');
  let a = A.schrittHinzufuegen(t.id, 'Papier');
  assert.equal(a.schritte.length, 2);
  a = A.schrittAendern(t.id, a.schritte[0].id, { erledigt: true });
  assert.equal(a.schritte[0].erledigt, true);
  a = A.schrittLoeschen(t.id, a.schritte[1].id);
  assert.deepEqual([...a.schritte.map(s => s.text)], ['Lego']);
  a = A.notizHinzufuegen(t.id, 'Liegt im Keller', 'Matthias');
  assert.equal(a.notizen[0].von, 'Matthias');
  a = A.notizLoeschen(t.id, a.notizen[0].id);
  assert.equal(a.notizen.length, 0);
});

test('Bestehende Aufgaben bleiben unverändert nutzbar', () => {
  const A = umgebung();
  const alt = A.speichern({ titel: 'Elternabend', start: '2026-12-22' });
  assert.equal(alt.start, '2026-12-22');
  assert.equal(alt.spalte, null);
  const ohneStart = A.speichern({ titel: 'Schnell' });
  assert.equal(ohneStart.start, '2026-12-17', 'ohne Angabe weiter heute');
  A.erledigen(alt.id);
  assert.equal(A.status(A.holen(alt.id)), 'erledigt');
});

test('Ohne Datum gespeichert landet in Offen statt als erledigt', () => {
  const A = umgebung();
  const t = A.speichern({ titel: 'Irgendwann', start: '' });
  assert.equal(t.spalte, 'offen');
  assert.equal(A.status(t), 'ohne');
  const d = A.speichern({ titel: 'Datum weg', start: '2026-12-22', spalte: 'laeuft' });
  assert.equal(A.speichern({ id: d.id, start: '' }).spalte, 'laeuft');
});

test('Alte Aufgaben ohne neue Felder brechen das Board nicht', () => {
  const A = umgebung();
  const roh = [{ id: 'x', titel: 'Alt', kategorie: 'muell', start: '2026-12-18', wiederholung: { art: 'keine', intervall: 1 },
    erinnerungTage: 1, faellig: '2026-12-18', notiz: '', verlauf: [] },
    { id: 'y', titel: 'Opa', start: '2026-12-19', faellig: '2026-12-19', wiederholung: { art: 'jaehrlich', intervall: 1 } }];
  A.__ls.setItem('familie.aufgaben.v1', JSON.stringify(roh));
  const alle = A.alle();
  assert.equal(alle[0].schritte.length, 0);
  assert.equal(alle[1].notizen.length, 0);
  const b = A.board(alle);
  assert.equal(b.woche.length, 2);
});
