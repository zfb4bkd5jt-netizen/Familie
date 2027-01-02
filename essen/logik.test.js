// Tests: node --test essen/
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./logik.js');

test('Zutaten lesen', () => {
  assert.deepEqual(L.zutatLesen('500 g Nudeln'), { menge: 500, einheit: 'g', name: 'Nudeln', kategorie: 'Vorrat' });
  assert.deepEqual(L.zutatLesen('2 Zwiebeln'), { menge: 2, einheit: '', name: 'Zwiebeln', kategorie: 'Obst & Gemüse' });
  assert.equal(L.zutatLesen('1,5 l Milch').menge, 1.5);
  assert.equal(L.zutatLesen('½ Bund Petersilie').menge, 0.5);
  assert.equal(L.zutatLesen('Salz').menge, null);
  assert.equal(L.zutatLesen('   '), null);
  assert.equal(L.zutatLesen('1 Dose passierte Tomaten').einheit, 'Dose');
});

test('Kategorien raten', () => {
  const f = L.kategorieRaten;
  assert.equal(f('TK-Erbsen'), 'Tiefkühl');
  assert.equal(f('passierte Tomaten'), 'Vorrat');
  assert.equal(f('Tomaten'), 'Obst & Gemüse');
  assert.equal(f('Eier'), 'Kühlregal');
  assert.equal(f('Eisbergsalat'), 'Obst & Gemüse');
  assert.equal(f('Gemüsebrühe'), 'Vorrat');
  assert.equal(f('Hackfleisch'), 'Fleisch & Fisch');
  assert.equal(f('Olivenöl'), 'Vorrat');
  assert.equal(f('Klopapier'), 'Sonstiges');
});

test('Woche und ISO-Datum', () => {
  const s = L.wochenStart(new Date(2026, 10, 27)); // Fr 27.11.2026
  assert.equal(L.isoDatum(s), '2026-11-23');
  assert.equal(L.isoWoche(s), '2026-W48');
  assert.equal(L.isoWoche(new Date(2027, 0, 1)), '2026-W53');
  assert.equal(L.wochenTage(s).length, 7);
});

test('Einkaufsliste fasst gleiche Zutaten zusammen', () => {
  const g = [
    { id: 'a', name: 'A', zutaten: ['500 g Nudeln', '1 Zwiebel', 'Salz'].map(L.zutatLesen) },
    { id: 'b', name: 'B', zutaten: ['250 g nudeln', '2 Zwiebeln', '1 kg Kartoffeln'].map(L.zutatLesen) }
  ];
  const liste = L.einkaufslisteBilden(['a', 'b', 'a', 'x'], g);
  const nudeln = liste.find(p => p.name.toLowerCase() === 'nudeln');
  assert.equal(nudeln.menge, 1.25);
  assert.equal(nudeln.einheit, 'kg');
  assert.equal(liste.find(p => p.name === 'Kartoffeln').einheit, 'kg');
  assert.deepEqual(nudeln.gerichte, ['A', 'B']);
  assert.equal(liste.find(p => p.name === 'Zwiebeln').menge, 4);
  assert.equal(liste[0].kategorie, 'Obst & Gemüse'); // Supermarkt-Reihenfolge
  assert.match(L.listeAlsText('T', liste), /- 1,25 kg Nudeln/);
});

test('g und kg werden zusammengezählt', () => {
  const g = [{ id: 'a', name: 'A', zutaten: ['500 g Kartoffeln', '1 kg Kartoffeln', '500 ml Brühe', '1 l Brühe', '200 g Reis'].map(L.zutatLesen) }];
  const liste = L.einkaufslisteBilden(['a'], g);
  assert.equal(L.zutatSchreiben(liste.find(p => p.name === 'Kartoffeln')), '1,5 kg Kartoffeln');
  assert.equal(L.zutatSchreiben(liste.find(p => p.name === 'Brühe')), '1,5 l Brühe');
  assert.equal(L.zutatSchreiben(liste.find(p => p.name === 'Reis')), '200 g Reis');
});

test('Vorschläge vermeiden Wiederholungen', () => {
  const g = ['a', 'b', 'c'].map(id => ({ id }));
  const v = L.vorschlagen(['p1', 'p2'], ['a'], g, () => 0);
  assert.deepEqual(Object.values(v).sort(), ['b', 'c']);
  assert.equal(Object.keys(L.vorschlagen(['p1', 'p2', 'p3', 'p4'], [], g, () => 0)).length, 4);
});

test('Grundvorrat kommt nicht auf die Einkaufsliste', () => {
  const g = [{ id: 'a', name: 'A', zutaten: ['1 TL Salz', 'Pfeffer', '250 ml Wasser', '1 EL Fett', '200 g Reis'].map(L.zutatLesen) }];
  assert.deepEqual(L.einkaufslisteBilden(['a'], g).map(p => p.name), ['Reis']);
});

test('Zusammengesetzte Wörter landen in der richtigen Abteilung', () => {
  const f = L.kategorieRaten;
  assert.equal(f('Frühstücksfleisch'), 'Vorrat');
  assert.equal(f('Kidneybohnen'), 'Vorrat');
  assert.equal(f('Bandnudeln'), 'Vorrat');
  assert.equal(f('Frühlingszwiebeln'), 'Obst & Gemüse');
  assert.equal(f('Schlagsahne'), 'Kühlregal');
  assert.equal(f('TK-Rahmspinat'), 'Tiefkühl');
  assert.equal(f('Kichererbsen'), 'Vorrat');
  assert.equal(f('Thymian (getrocknet)'), 'Vorrat');
});

test('Alle Familienrezepte sind lesbar und haben eindeutige ids', () => {
  global.window = {};
  require('./rezepte.js');
  const rezepte = global.window.FAMILIEN_REZEPTE;
  assert.ok(rezepte.length > 0);
  assert.equal(new Set(rezepte.map(r => r.id)).size, rezepte.length);
  for (const r of rezepte) {
    assert.ok(r.name && r.zubereitung, r.id);
    for (const z of r.zutaten) assert.ok(L.zutatLesen(z).name, `${r.id}: ${z}`);
  }
});

test('Woche beginnt am Freitag', () => {
  const s = L.wochenStart(new Date(2026, 11, 3), 5); // Do 3.12.
  assert.equal(L.isoDatum(s), '2026-11-27');
  assert.equal(L.isoDatum(L.wochenStart(new Date(2026, 10, 27), 5)), '2026-11-27');
  assert.equal(L.isoDatum(L.wochenStart(new Date(2026, 10, 26), 5)), '2026-11-20');
});

test('Offene Artikel wandern in die nächste Woche', () => {
  const eigene = { a: [{ schluessel: 'milch|l' }, { schluessel: 'brot|' }], b: [{ schluessel: 'milch|l' }], c: [] };
  const hak = { a: { 'brot|': true }, b: { 'milch|l': true }, c: {} };
  const b = L.einkaufMitUebertrag(['a', 'b'], k => eigene[k], k => hak[k]);
  assert.deepEqual(b.map(p => p.pid), ['a>milch|l', 'milch|l']);
  // In c ist nur noch die Milch aus a offen, die aus b wurde abgehakt.
  const c = L.einkaufMitUebertrag(['a', 'b', 'c'], k => eigene[k], k => hak[k]);
  assert.deepEqual(c.map(p => [p.pid, p.herkunft]), [['a>milch|l', 'a']]);
  // Abgehakt in b: dann ist sie in c weg.
  hak.b['a>milch|l'] = true;
  assert.equal(L.einkaufMitUebertrag(['a', 'b', 'c'], k => eigene[k], k => hak[k]).length, 0);
});

test('Siri-Text zerlegen', () => {
  const ids = ['lidl', 'dm'];
  const a = L.eingangLesen('Milch und Butter', ids);
  assert.equal(a.liste, null);
  assert.deepEqual(a.posten.map(z => z.name), ['Milch', 'Butter']);
  const b = L.eingangLesen('dm: zahnpasta, Duschgel.', ids);
  assert.equal(b.liste, 'dm');
  assert.deepEqual(b.posten.map(z => z.name), ['Zahnpasta', 'Duschgel']);
  const c = L.eingangLesen('zwei Liter Milch und 6 Eier', ids);
  assert.deepEqual(c.posten.map(z => [z.menge, z.einheit, z.name]), [[2, 'l', 'Milch'], [6, '', 'Eier']]);
  assert.deepEqual(L.eingangLesen('  ', ids).posten, []);
  assert.equal(L.eingangLesen('Notiz: Brot', ids).posten[0].name, 'Notiz: Brot');
});

test('textAufListe: Schnell-Plus und Siri setzen Posten auf die laufende Woche', () => {
  const d = { einkauf: {}, zuordnung: { zahnpasta: 'dm' } };
  const o = { idBasis: 'plus-1', jetzt: new Date(2026, 10, 29), wochenbeginn: 5, listenIds: ['lidl', 'dm', 'ikea'], standard: 'lidl' };
  assert.deepStrictEqual(L.textAufListe(d, 'Milch und zwei Zahnpasta', o), ['Milch', 'Zahnpasta']);
  const w = d.einkauf['2026-11-27'];                         // Freitag der Woche
  assert.deepStrictEqual(w.extra.map(x => x.liste), ['lidl', 'dm']);
  assert.strictEqual(w.extra[1].menge, 2);
  assert.deepStrictEqual(L.textAufListe(d, 'Milch und zwei Zahnpasta', o), []);   // gleiche ids: nicht doppelt
  L.textAufListe(d, 'Regal', { ...o, idBasis: 'plus-2', liste: 'ikea' });
  assert.strictEqual(w.extra[2].liste, 'ikea');
});

test('Freitext im Plan erzeugt keine Einkaufsartikel', () => {
  const g = [{ id: 'a', name: 'A', zutaten: ['500 g Nudeln'].map(L.zutatLesen) }];
  const wert = L.alsFreitext('  Essen bei Oma ');
  assert.equal(wert, 'text:Essen bei Oma');
  assert.equal(L.freitext(wert), 'Essen bei Oma');
  assert.equal(L.freitext('a'), null);
  assert.equal(L.freitext(undefined), null);
  const liste = L.einkaufslisteBilden(['a', wert], g);
  assert.equal(liste.length, 1);
  assert.equal(liste[0].name, 'Nudeln');
  // Vorschlag füllt nur leere Plätze; Freitext zählt als belegt und wird nicht als Gericht gewählt.
  const v = L.vorschlagen(['x'], [wert], g, () => 0);
  assert.equal(v.x, 'a');
});

test('LIDL-Gänge: Artikel landen im passenden Gang', () => {
  const g = n => L.gangRaten(n, L.kategorieRaten(n));
  assert.equal(g('Bananen'), 'obst');
  assert.equal(g('Brötchen'), 'brot');
  assert.equal(g('Milch'), 'molkerei');
  assert.equal(g('Gouda (gerieben)'), 'molkerei');
  assert.equal(g('Salami'), 'fleisch');
  assert.equal(g('gekochter Schinken'), 'fleisch');
  assert.equal(g('Hackfleisch'), 'fleisch');
  assert.equal(g('Kaffee'), 'fruehstueck');
  assert.equal(g('Haferflocken'), 'fruehstueck');
  assert.equal(g('Spaghetti'), 'trocken');
  assert.equal(g('passierte Tomaten'), 'trocken');
  assert.equal(g('Gewürzgurken'), 'trocken');
  assert.equal(g('Frühstücksfleisch'), 'trocken');
  assert.equal(g('Mehl'), 'backen');
  assert.equal(g('Olivenöl'), 'backen');
  assert.equal(g('Paprikapulver'), 'backen');
  assert.equal(g('Tortillachips'), 'suess');
  assert.equal(g('Mineralwasser'), 'getraenke');
  assert.equal(g('Zahnpasta'), 'drogerie');
  assert.equal(g('Spülmaschinentabs'), 'drogerie');
  assert.equal(g('TK-Erbsen'), 'tiefkuehl');
  assert.equal(g('Paprika'), 'obst');
  assert.equal(g('Irgendwas'), 'sonstiges');
});

test('Gängiges Obst und Gemüse landet bei Obst & Gemüse', () => {
  const g = n => L.gangRaten(n, L.kategorieRaten(n));
  for (const n of ['Trauben (grün)', 'Weintrauben', 'Birnen', 'Kiwi', 'Mango', 'Ananas', 'Wassermelone', 'Honigmelone', 'Orange', 'Orangen', 'Mandarinen',
    'Clementinen', 'Limetten', 'Pfirsiche', 'Nektarinen', 'Aprikosen', 'Pflaumen', 'Kirschen', 'Erdbeeren', 'Heidelbeeren', 'Granatapfel', 'Zitronen', 'Äpfel',
    'Blumenkohl', 'Rosenkohl', 'Rotkohl', 'Kohlrabi', 'Radieschen', 'Rucola', 'Fenchel', 'Rote Bete', 'Pak Choi', 'Schalotten', 'Zuckerschoten',
    'Butternut-Kürbis', 'Butternutkürbis', 'Fleischtomaten', 'Karotten', 'Feldsalat', 'Minze', 'Mini-Gurken']) assert.equal(g(n), 'obst', n);
});

test('Obstsorten im Namen machen andere Artikel nicht zu Obst', () => {
  const g = n => L.gangRaten(n, L.kategorieRaten(n));
  const soll = { 'Traubensaft': 'getraenke', 'Traubenzucker': 'backen', 'Orangensaft': 'getraenke', 'Joghurt Kirsche': 'molkerei', 'Marmelade Kirsche': 'fruehstueck',
    'Duschgel Mango': 'drogerie', 'TK-Mango': 'tiefkuehl', 'Glühbirne': 'sonstiges', 'Meerrettich': 'sonstiges', 'Grillkohle': 'sonstiges', 'Fencheltee': 'sonstiges',
    'Tonpapier orange': 'sonstiges', 'passierte Tomaten': 'trocken', 'Cr2032': 'drogerie' };
  for (const [n, gang] of Object.entries(soll)) assert.equal(g(n), gang, n);
});

test('Früher nicht erkannte Einträge werden neu eingeordnet, Gelerntes bleibt', () => {
  assert.equal(L.gangRaten('Trauben (grün)', 'Sonstiges'), 'obst');
  assert.equal(L.gangRaten('Trauben', 'Sonstiges', { [L.namensSchluessel('Trauben')]: 'suess' }), 'suess');
});

test('LIDL-Gänge: Gelerntes geht vor, Reihenfolge anpassbar', () => {
  assert.equal(L.gangRaten('Hefe', 'Vorrat', { [L.namensSchluessel('Hefe')]: 'molkerei' }), 'molkerei');
  assert.equal(L.gangRaten('Hefe', 'Vorrat', { hefe: 'quatsch' }), 'backen');
  const standard = L.gangReihenfolge();
  assert.equal(standard[0], 'obst');
  assert.equal(standard.length, L.GAENGE.length);
  // Eigene Reihenfolge, unbekannte/doppelte ids fliegen raus, fehlende kommen an ihre Stelle.
  const eigene = L.gangReihenfolge(['obst', 'tiefkuehl', 'obst', 'gibtsnicht', 'brot']);
  assert.equal(eigene.length, L.GAENGE.length);
  assert.deepEqual(eigene.slice(0, 2), ['obst', 'tiefkuehl']);
  assert.ok(eigene.indexOf('brot') > 1);
  assert.ok(eigene.indexOf('molkerei') > eigene.indexOf('brot'));
  const posten = [{ name: 'Milch', gang: 'molkerei' }, { name: 'Erbsen', gang: 'tiefkuehl' }, { name: 'Apfel', gang: 'obst' }];
  assert.deepEqual(L.nachGaengen(posten).map(p => p.name), ['Apfel', 'Milch', 'Erbsen']);
  assert.deepEqual(L.nachGaengen(posten, ['tiefkuehl', 'obst', 'molkerei']).map(p => p.name), ['Erbsen', 'Apfel', 'Milch']);
  assert.match(L.listeAlsText('T', L.nachGaengen(posten)), /Milch, Käse & Eier:\n- Milch/);
});

test('Gänge: Creme zum Essen ins Kühlregal, Hautcreme in die Drogerie', () => {
  const g = n => L.gangRaten(n, L.kategorieRaten(n));
  for (const n of ['Bärlauchcreme', 'Frischkäsecreme', 'Creme fraiche', 'Crème fraîche', 'Creme légère']) assert.equal(g(n), 'molkerei', n);
  for (const n of ['Creme', 'Nivea Creme', 'Sonnencreme', 'Handcreme', 'Zahncreme']) assert.equal(g(n), 'drogerie', n);
  assert.equal(g('Nussnougatcreme'), 'fruehstueck');
  // Eintrag, der schon mit Abteilung auf der Liste steht
  assert.equal(L.gangRaten('Bärlauchcreme', 'Kühlregal', {}), 'molkerei');
});

test('Gänge: Bagel, Knopfzelle und TK in Klammern', () => {
  const g = n => L.gangRaten(n, 'Sonstiges', {});
  for (const n of ['Bagel', 'Croissants', 'Laugenbagels']) assert.equal(g(n), 'brot', n);
  for (const n of ['Cr2032', 'CR2032 Batterie', 'Knopfzellen', 'LR44']) assert.equal(g(n), 'drogerie', n);
  for (const n of ['Croissants (TK)', 'TK-Beeren', 'Beeren, TK']) assert.equal(g(n), 'tiefkuehl', n);
});

test('Verlauf: Einträge mit wer, Text und Tagesgruppen', () => {
  const d = { einkauf: {} };
  L.verlaufEintragen(d, '2026-11-27', { art: 'dazu', artikel: 'Milch', liste: 'lidl', wer: 'Maike' }, new Date('2026-11-27T08:00:00'));
  L.verlaufEintragen(d, '2026-11-27', { art: 'abgehakt', artikel: 'Milch', liste: 'lidl', wer: 'Matthias' }, new Date('2026-11-28T10:00:00'));
  const v = d.einkauf['2026-11-27'].verlauf;
  assert.equal(v.length, 2);
  assert.ok(v[0].id && v[0].id !== v[1].id);
  const name = id => ({ lidl: 'LIDL', dm: 'DM' })[id];
  assert.equal(L.verlaufText(v[0], name), 'Maike hat „Milch“ auf LIDL gesetzt');
  assert.equal(L.verlaufText(v[1], name), 'Matthias hat „Milch“ abgehakt');
  assert.equal(L.verlaufText({ art: 'entfernt', artikel: 'Zahnpasta', liste: 'dm', wer: 'Maike' }, name), 'Maike hat „Zahnpasta“ von DM genommen');
  assert.match(L.verlaufText({ art: 'geplant', artikel: 'Chili', tag: 'Fr 4.12.', wer: 'Matthias' }), /Chili“ für Fr 4.12. geplant/);
  const tage = L.verlaufNachTagen(v);
  assert.deepEqual(tage.map(([t]) => t), ['2026-11-28', '2026-11-27']); // neueste zuerst
});

test('Verlauf: höchstens 300 Einträge pro Woche', () => {
  const d = {};
  for (let i = 0; i < 305; i++) L.verlaufEintragen(d, 'k', { art: 'dazu', artikel: 'A' + i, wer: 'X' });
  assert.equal(d.einkauf.k.verlauf.length, 300);
  assert.equal(d.einkauf.k.verlauf[0].artikel, 'A5');
});

test('Verlauf: Schnell-Plus/Siri merkt, wer etwas auf die Liste setzt', () => {
  const d = { einkauf: {}, zuordnung: {} };
  const jetzt = new Date('2026-12-02T07:00:00');
  L.textAufListe(d, 'Milch und Butter', { idBasis: 'plus-1', jetzt, wochenbeginn: 5, standard: 'lidl', listenIds: ['lidl', 'dm'], wer: 'Maike' });
  const v = d.einkauf['2026-11-27'].verlauf;
  assert.deepEqual(v.map(x => [x.wer, x.art, x.artikel, x.liste]), [['Maike', 'dazu', 'Milch', 'lidl'], ['Maike', 'dazu', 'Butter', 'lidl']]);
});

test('Zutaten, die schon im Haus sind, nicht einkaufen', () => {
  const g = [{ id: 'a', name: 'Pasta', zutaten: [{ id: 'z0', menge: 500, einheit: 'g', name: 'Nudeln', kategorie: 'Vorrat' }, { id: 'z1', menge: 1, einheit: '', name: 'Zwiebel', kategorie: 'Obst & Gemüse' }] }];
  const plaetze = [{ platz: '2026-12-05|abend', id: 'a' }, { platz: '2026-12-06|abend', id: 'a' }];
  const alles = L.planMitAuswahl(plaetze, g, {});
  assert.deepEqual(L.einkaufslisteBilden(alles.ids, alles.gerichte).map(L.zutatSchreiben), ['2 Zwiebel', '1 kg Nudeln']);
  const teil = L.planMitAuswahl(plaetze, g, { '2026-12-05|abend': ['z0'], '2026-12-06|abend': ['z0', 'z1'] });
  assert.deepEqual(L.einkaufslisteBilden(teil.ids, teil.gerichte).map(L.zutatSchreiben), ['1 Zwiebel']);
});

test('Edeka ist eine eigene Einkaufsliste, auch per „edeka:“', () => {
  assert.ok(L.EINKAUFSLISTEN.some(([id, name]) => id === 'edeka' && name === 'Edeka'));
  const { liste, posten } = L.eingangLesen('Edeka: Milch', L.EINKAUFSLISTEN.map(([id]) => id));
  assert.equal(liste, 'edeka');
  assert.equal(posten[0].name, 'Milch');
});

test('Änderungen an Rezept-Artikeln: ändern, streichen, veraltet', () => {
  const posten = [
    { schluessel: 'hackfleisch|g', name: 'Hackfleisch', menge: 500, einheit: 'g', gerichte: ['Chili'] },
    { schluessel: 'zwiebel|', name: 'Zwiebeln', menge: 2, einheit: '', gerichte: ['Chili'] },
    { schluessel: 'paprika|', name: 'Paprika', menge: 1, einheit: '', gerichte: ['Chili'] }
  ];
  const geaendert = {
    'hackfleisch|g': { aus: '500 g Hackfleisch', menge: 1, einheit: 'kg', name: 'Rinderhack' },
    'zwiebel|': { aus: '2 Zwiebeln', weg: true },
    'paprika|': { aus: '3 Paprika', weg: true }   // Plan hat sich geändert: gilt nicht mehr
  };
  const r = L.aenderungenAnwenden(posten, geaendert);
  assert.deepEqual(r.map(L.zutatSchreiben), ['1 kg Rinderhack', '1 Paprika']);
  assert.equal(r[0].schluessel, 'hackfleisch|g');   // Haken bleiben erhalten
  assert.equal(r[0].kategorie, 'Fleisch & Fisch');
  assert.equal(L.aenderungenAnwenden(posten, undefined), posten);
});

test('Vorschläge beim Tippen: eigene Einträge zuerst, Menge bleibt', () => {
  const daten = {
    einkauf: {
      '2026-11-27': { extra: [{ name: 'Milch' }, { name: 'Kaffee' }] },
      '2026-12-04': { extra: [{ name: 'Milch' }, { name: 'milch' }], geaendert: { x: { name: 'Mandelmilch' } } }
    },
    gerichte: [{ zutaten: [{ name: 'Milch' }, { name: 'Mehl' }, { name: 'Salz' }, { name: 'Kokosmilch' }] }]
  };
  const vorrat = { artikel: [{ name: 'Kaffeebohnen' }, { name: 'Zahnpasta' }] };
  const q = L.vorschlagsQuellen(daten, vorrat);
  assert.equal(q.filter(v => L.namensSchluessel(v.name) === 'milch').length, 1);
  assert.equal(q.find(v => L.namensSchluessel(v.name) === 'milch').name, 'Milch');
  assert.ok(!q.some(v => v.name === 'Salz'));   // Grundvorrat nicht
  assert.deepEqual(L.vorschlaegeFinden('m', q).map(v => v.name), ['Milch', 'Mandelmilch', 'Mehl']);
  assert.deepEqual(L.vorschlaegeFinden('milch', q).map(v => v.name), ['Milch', 'Mandelmilch', 'Kokosmilch']);
  assert.deepEqual(L.vorschlaegeFinden('2 Pck kaf', q), [{ name: 'Kaffee', text: '2 Pck Kaffee' }, { name: 'Kaffeebohnen', text: '2 Pck Kaffeebohnen' }]);
  assert.deepEqual(L.vorschlaegeFinden('Zahnpasta', q), []);
  assert.deepEqual(L.vorschlaegeFinden('  ', q), []);
});

test('Verlauf: Änderung als Satz', () => {
  assert.equal(L.verlaufText({ art: 'geaendert', artikel: '1 kg Rinderhack', vorher: '500 g Hackfleisch', wer: 'Maike' }),
    'Maike hat „500 g Hackfleisch“ in „1 kg Rinderhack“ geändert');
});

// ---------- Geplantes Essen verschieben und löschen ----------
function planDaten() {
  return {
    gerichte: [
      { id: 'chili', name: 'Chili', zutaten: [{ id: 'z0', menge: 500, einheit: 'g', name: 'Hackfleisch' }, { id: 'z1', menge: 2, einheit: '', name: 'Zwiebeln' }, { id: 'z2', menge: null, einheit: '', name: 'Salz' }] },
      { id: 'suppe', name: 'Suppe', zutaten: [{ id: 'z0', menge: 1, einheit: '', name: 'Zwiebel' }, { id: 'z1', menge: 1, einheit: 'kg', name: 'Kartoffeln' }] }
    ],
    plan: { '2026-12-14': { abend: 'chili' }, '2026-12-15': { abend: 'suppe' } },   // Mo, Di (Woche ab Fr 11.12.)
    einkauf: { '2026-12-11': { abgehakt: {}, extra: [{ id: 'x', name: 'Milch', schluessel: 'extra|x' }] } }
  };
}
const FR = { wochenbeginn: 5 };
const listeDerWoche = (d, k) => {
  const plaetze = L.wochenTage(new Date(k + 'T00:00')).flatMap(t => Object.entries(d.plan[L.isoDatum(t)] || {})
    .map(([key, id]) => ({ platz: L.isoDatum(t) + '|' + key, id })));
  const a = L.planMitAuswahl(plaetze, d.gerichte, d.ohne || {});
  return L.einkaufslisteBilden(a.ids, a.gerichte).map(L.zutatSchreiben);
};

test('Verschieben in derselben Woche: Liste bleibt gleich, Auswahl zieht mit', () => {
  const d = planDaten();
  d.ohne = { '2026-12-14|abend': ['z1'] };
  d.einkauf['2026-12-11'].abgehakt['hackfleisch|g'] = true;
  const vorher = listeDerWoche(d, '2026-12-11');
  const r = L.platzVerschieben(d, { iso: '2026-12-14', key: 'abend' }, { iso: '2026-12-16', key: 'abend' }, FR);
  assert.equal(r.verschoben, 'chili');
  assert.equal(d.plan['2026-12-14'], undefined);
  assert.equal(d.plan['2026-12-16'].abend, 'chili');
  assert.deepEqual(d.ohne, { '2026-12-16|abend': ['z1'] });
  assert.deepEqual(listeDerWoche(d, '2026-12-11'), vorher);
  assert.ok(d.einkauf['2026-12-11'].abgehakt['hackfleisch|g']);   // Haken bleibt
});

test('Verschieben in die nächste Woche: Artikel wandern mit, Gekauftes nicht doppelt', () => {
  const d = planDaten();
  d.einkauf['2026-12-11'].abgehakt['hackfleisch|g'] = true;    // schon gekauft
  const r = L.platzVerschieben(d, { iso: '2026-12-14', key: 'abend' }, { iso: '2026-12-19', key: 'abend' }, FR);  // Sa der Folgewoche
  assert.deepEqual(r.schonImHaus, ['Hackfleisch']);
  assert.deepEqual(d.ohne, { '2026-12-19|abend': ['z0'] });
  assert.deepEqual(listeDerWoche(d, '2026-12-18'), ['2 Zwiebeln']);        // Hack ist schon da
  assert.deepEqual(listeDerWoche(d, '2026-12-11'), ['1 kg Kartoffeln', '1 Zwiebel']);
  assert.equal(d.einkauf['2026-12-11'].abgehakt['hackfleisch|g'], undefined);   // alter Haken weg
  assert.equal(d.einkauf['2026-12-11'].extra.length, 1);                     // Milch bleibt
});

test('Verschieben: gemeinsamer Artikel bleibt abgehakt, Übertrag zählt als gekauft', () => {
  const d = planDaten();
  d.einkauf['2026-12-11'].abgehakt['zwiebel|'] = true;   // Zwiebeln für Chili und Suppe gekauft
  d.einkauf['2026-12-18'] = { abgehakt: { '2026-12-11>kartoffel|g': true }, extra: [] };   // Kartoffeln erst in der Folgewoche gekauft
  const r = L.platzVerschieben(d, { iso: '2026-12-15', key: 'abend' }, { iso: '2026-12-21', key: 'abend' }, FR);
  assert.deepEqual(r.schonImHaus.sort(), ['Kartoffeln', 'Zwiebel']);
  assert.ok(d.einkauf['2026-12-11'].abgehakt['zwiebel|']);              // Chili braucht noch Zwiebeln
  assert.equal(d.einkauf['2026-12-18'].abgehakt['2026-12-11>kartoffel|g'], undefined);
  assert.deepEqual(listeDerWoche(d, '2026-12-18'), []);
});

test('Verschieben auf belegten Platz tauscht, Freitext und Nachmittag gehen auch', () => {
  const d = planDaten();
  d.ohne = { '2026-12-15|abend': ['z1'] };
  d.plan['2026-12-15'].nachmittag = 'text:Kuchen bei Oma';
  const r = L.platzVerschieben(d, { iso: '2026-12-14', key: 'abend' }, { iso: '2026-12-15', key: 'abend' }, FR);
  assert.equal(r.getauscht, 'suppe');
  assert.equal(d.plan['2026-12-14'].abend, 'suppe');
  assert.equal(d.plan['2026-12-15'].abend, 'chili');
  assert.deepEqual(d.ohne, { '2026-12-14|abend': ['z1'] });
  L.platzVerschieben(d, { iso: '2026-12-15', key: 'nachmittag' }, { iso: '2026-12-13', key: 'mittag' }, FR);
  assert.equal(d.plan['2026-12-13'].mittag, 'text:Kuchen bei Oma');
  assert.equal(d.plan['2026-12-15'].nachmittag, undefined);
  assert.equal(L.platzVerschieben(d, { iso: '2026-12-01', key: 'abend' }, { iso: '2026-12-02', key: 'abend' }, FR), null);
});

test('Löschen: Zutaten weg von der Liste, eigene Artikel bleiben', () => {
  const d = planDaten();
  d.ohne = { '2026-12-14|abend': ['z1'] };
  d.einkauf['2026-12-11'].abgehakt = { 'hackfleisch|g': true, 'zwiebel|': true, 'extra|x': true };
  d.einkauf['2026-12-11'].geaendert = { 'hackfleisch|g': { aus: '500 g Hackfleisch', menge: 1, einheit: 'kg', name: 'Rinderhack' } };
  assert.equal(L.platzLoeschen(d, '2026-12-14', 'abend', FR), 'chili');
  assert.equal(d.plan['2026-12-14'], undefined);
  assert.equal(d.ohne['2026-12-14|abend'], undefined);
  assert.deepEqual(listeDerWoche(d, '2026-12-11'), ['1 kg Kartoffeln', '1 Zwiebel']);
  assert.deepEqual(d.einkauf['2026-12-11'].abgehakt, { 'zwiebel|': true, 'extra|x': true });   // Suppe braucht Zwiebel
  assert.deepEqual(d.einkauf['2026-12-11'].geaendert, {});
  assert.equal(d.einkauf['2026-12-11'].extra.length, 1);
  assert.equal(L.platzLoeschen(d, '2026-12-14', 'abend', FR), null);
});

test('Verlauf: verschoben als Satz', () => {
  assert.equal(L.verlaufText({ art: 'umgeplant', artikel: 'Chili', tag: 'Mo 14.12.', nach: 'Mi 16.12.', wer: 'Maike' }),
    'Maike hat „Chili“ von Mo 14.12. auf Mi 16.12. verschoben');
});

test('Einkaufsstatistik: Artikel, Listen, Gerichte, Personen, Wochentage', () => {
  const s = L.einkaufsStatistik([
    { woche: '2026-11-27', gekauft: [
      { name: 'Möhre', liste: 'lidl', gerichte: ['Suppe'] },
      { name: 'Möhren', liste: 'lidl', gerichte: ['Eintopf'] },
      { name: 'Zahnpasta', liste: 'dm', extra: true }
    ], verlauf: [
      { zeit: '2026-12-04T09:10:00', art: 'abgehakt', wer: 'Maike' },  // Fr
      { zeit: '2026-12-02T19:00:00', art: 'dazu', wer: 'Matthias' }
    ] },
    { woche: '2026-12-04', gekauft: [], verlauf: [] },
    { woche: '2026-12-11', gekauft: [{ name: 'Möhren', liste: 'lidl', gerichte: ['Suppe'] }], verlauf: [
      { zeit: '2026-12-11T10:00:00', art: 'abgehakt', wer: 'Maike' }
    ] }
  ]);
  assert.deepEqual(s.wochen.map(w => w.anzahl), [3, 0, 1]);
  assert.equal(s.summe, 4);
  assert.equal(s.selbst, 1);
  assert.equal(s.mitEinkauf, 2);
  assert.equal(s.schnitt, 2);
  assert.deepEqual(s.listen, [{ liste: 'lidl', anzahl: 3 }, { liste: 'dm', anzahl: 1 }]);
  // Möhre/Möhren zählen einmal pro Woche, angezeigt in der Mehrzahl
  assert.deepEqual(s.artikel[0], { name: 'Möhren', anzahl: 2, liste: 'lidl' });
  assert.deepEqual(s.gerichte.map(g => [g.name, g.anzahl]), [['Suppe', 2], ['Eintopf', 1]]);
  assert.deepEqual(s.abhaken, [{ name: 'Maike', anzahl: 2 }]);
  assert.deepEqual(s.eintragen, [{ name: 'Matthias', anzahl: 1 }]);
  assert.equal(s.wochentage.find(t => t.name === 'Fr').anzahl, 2);
  assert.equal(s.verlaufSeit, '2026-12-02');
});

test('Einkaufsstatistik ohne Daten', () => {
  const s = L.einkaufsStatistik([]);
  assert.equal(s.summe, 0);
  assert.equal(s.schnitt, 0);
  assert.equal(s.verlaufSeit, null);
});

test('Vorgemerkte Artikel landen einmal auf der Liste ihrer Woche', () => {
  const daten = { einkauf: {} };
  const o = { wochenbeginn: 5, jetzt: new Date(2026, 11, 12) };
  assert.deepEqual(L.vorgemerktEintragen(daten, o), ['Würstchen (Straßenfeier)']);
  const x = daten.einkauf['2026-12-18'].extra[0];
  assert.equal(x.liste, 'lidl');
  assert.equal(x.kategorie, 'Fleisch & Fisch');
  assert.equal(daten.einkauf['2026-12-18'].verlauf[0].wer, 'Familien-App');
  // Zweiter Aufruf und nach dem Löschen: kommt nicht wieder.
  assert.deepEqual(L.vorgemerktEintragen(daten, o), []);
  daten.einkauf['2026-12-18'].extra = [];
  assert.deepEqual(L.vorgemerktEintragen(daten, o), []);
  // Woche schon vorbei: nichts eintragen.
  assert.deepEqual(L.vorgemerktEintragen({}, { wochenbeginn: 5, jetzt: new Date(2026, 11, 25) }), []);
  // In der Woche selbst (Fr 18.12.) noch eintragen.
  assert.equal(L.vorgemerktEintragen({}, { wochenbeginn: 5, jetzt: new Date(2026, 11, 18) }).length, 1);
});

test('Liste bestimmen: nur diese Woche vor gemerkter Liste', () => {
  const p = { name: 'Sahne', schluessel: 'sahne|becher' };
  assert.equal(L.listeBestimmen(p, null, {}, 'lidl'), 'lidl');
  assert.equal(L.listeBestimmen(p, null, { sahne: 'edeka' }, 'lidl'), 'edeka');
  assert.equal(L.listeBestimmen(p, { 'sahne|becher': 'heimweg' }, { sahne: 'edeka' }, 'lidl'), 'heimweg');
  assert.equal(L.listeBestimmen({ ...p, extra: true, liste: 'dm' }, { 'sahne|becher': 'heimweg' }, {}, 'lidl'), 'dm');
});

test('Verlauf: verschoben mit Herkunft', () => {
  const name = id => ({ lidl: 'LIDL', edeka: 'Edeka' })[id] || id;
  assert.equal(L.verlaufText({ art: 'verschoben', artikel: 'Sahne', von: 'lidl', liste: 'edeka', nurWoche: true, wer: 'Maike' }, name),
    'Maike hat „Sahne“ von LIDL nach Edeka verschoben (nur dieses Mal)');
  assert.equal(L.verlaufText({ art: 'verschoben', artikel: 'Sahne', liste: 'edeka', wer: 'Maike' }, name), 'Maike hat „Sahne“ nach Edeka verschoben');
});

test('Löschen, Einkaufsliste bleibt: offene Zutaten werden eigene Artikel', () => {
  const d = planDaten();
  d.ohne = { '2026-12-14|abend': ['z1'] };                     // Zwiebeln abgewählt
  d.einkauf['2026-12-11'].listen = { 'hackfleisch|g': 'edeka' };  // Hack diese Woche bei Edeka
  const namen = L.zutatenBehalten(d, '2026-12-14', 'abend', { ...FR, standard: 'lidl', idBasis: 't' });
  assert.deepEqual(namen, ['Hackfleisch']);                     // Salz nie, Zwiebeln abgewählt
  L.platzLoeschen(d, '2026-12-14', 'abend', FR);
  const x = d.einkauf['2026-12-11'].extra.find(e => e.name === 'Hackfleisch');
  assert.deepEqual([x.menge, x.einheit, x.liste, x.fuer, x.schluessel], [500, 'g', 'edeka', 'Chili', 'extra|t-0']);
  // schon gekauft → nicht übernehmen
  const d2 = planDaten();
  d2.einkauf['2026-12-11'].abgehakt['hackfleisch|g'] = true;
  assert.deepEqual(L.zutatenBehalten(d2, '2026-12-14', 'abend', FR), ['Zwiebeln']);
  assert.deepEqual(L.zutatenBehalten(d2, '2026-12-01', 'abend', FR), []);
  assert.match(L.verlaufText({ art: 'ungeplant', behalten: true, artikel: 'Chili', tag: 'Mo 14.12.', wer: 'Maike' }), /Einkaufsliste bleibt/);
});

test('Verschieben am selben Tag: Nachmittag auf Mittag', () => {
  const d = planDaten();
  d.plan['2026-12-14'].nachmittag = 'suppe';
  d.ohne = { '2026-12-14|nachmittag': ['z1'] };
  L.platzVerschieben(d, { iso: '2026-12-14', key: 'nachmittag' }, { iso: '2026-12-14', key: 'mittag' }, FR);
  assert.deepEqual(d.plan['2026-12-14'], { abend: 'chili', mittag: 'suppe' });
  assert.deepEqual(d.ohne, { '2026-12-14|mittag': ['z1'] });
});

test('Offene Artikel pro Liste für die Startseite', () => {
  const daten = {
    gerichte: [{ id: 'g1', name: 'Nudeln mit Soße', zutaten: [{ id: 'z0', menge: 500, einheit: 'g', name: 'Nudeln', kategorie: 'Vorrat' }, { id: 'z1', menge: 2, einheit: '', name: 'Zwiebeln', kategorie: 'Obst & Gemüse' }] }],
    plan: { '2026-12-14': { abend: 'g1' } },
    einkauf: { '2026-12-11': { abgehakt: {}, extra: [
      { id: 'a', name: 'Zahnpasta', liste: 'dm', schluessel: 'extra|a' },
      { id: 'b', name: 'Kaffee', liste: 'lidl', schluessel: 'extra|b' }] } },
    zuordnung: {}
  };
  const sa = new Date(2026, 11, 12);
  assert.deepEqual(L.offeneProListe(daten, sa), { lidl: 3, dm: 1 });
  daten.einkauf['2026-12-11'].abgehakt['extra|b'] = true;
  assert.deepEqual(L.offeneProListe(daten, sa), { lidl: 2, dm: 1 });
  assert.deepEqual(L.offeneProListe(null, sa), {});
});

test('Durchgehende Liste: alle Wochen zusammen, gleiche Zutat zusammengezählt', () => {
  const daten = {
    gerichte: [
      { id: 'g1', name: 'Nudeln', zutaten: [{ id: 'z0', menge: 500, einheit: 'g', name: 'Nudeln' }, { id: 'z1', menge: 2, einheit: '', name: 'Zwiebeln' }] },
      { id: 'g2', name: 'Suppe', zutaten: [{ id: 'z0', menge: 3, einheit: '', name: 'Zwiebeln' }, { id: 'z1', menge: 1, einheit: 'kg', name: 'Kartoffeln' }] }],
    plan: { '2026-12-19': { abend: 'g1' }, '2026-12-28': { abend: 'g2' } },   // Sa (Woche 18.12.), Mo (Woche 25.12.)
    einkauf: {
      '2026-12-11': { abgehakt: {}, extra: [{ id: 'a', name: 'Butter', liste: 'lidl', schluessel: 'extra|a' }] },
      '2026-12-18': { abgehakt: {}, extra: [{ id: 'b', name: 'Zahnpasta', liste: 'dm', schluessel: 'extra|b' },
        { id: 'vorgemerkt-x', name: 'Sekt', liste: 'lidl', schluessel: 'extra|vorgemerkt-x' }] },
      '2026-12-25': { abgehakt: {}, extra: [{ id: 'vorgemerkt-y', name: 'Wunderkerzen', liste: 'lidl', schluessel: 'extra|vorgemerkt-y' }] }
    },
    uebertragAb: '2026-12-11', zuordnung: {}
  };
  const fr = new Date(2026, 11, 18, 10);
  const g = L.gesamtListe(daten, fr);
  const namen = g.offen.map(p => L.zutatSchreiben(p)).sort();
  assert.deepEqual(namen, ['1 kg Kartoffeln', '5 Zwiebeln', '500 g Nudeln', 'Butter', 'Sekt', 'Zahnpasta']);
  const zw = g.offen.find(p => p.name === 'Zwiebeln');
  assert.deepEqual(zw.info, ['Sa Nudeln', 'Mo 28.12. Suppe']);
  assert.equal(zw.teile.length, 2);
  assert.deepEqual(g.erledigt, []);
  // Vorgemerktes aus einer späteren Woche erscheint erst ab dieser Woche
  assert.ok(L.gesamtListe(daten, new Date(2026, 11, 25, 9)).offen.some(p => p.name === 'Wunderkerzen'));

  // Abhaken: heute unten bei „erledigt“, am nächsten Tag weg
  L.postenAbhaken(daten, zw.teile, true, fr);
  assert.equal(daten.einkauf['2026-12-25'].abgehakt['zwiebel|'], fr.toISOString());
  const nachher = L.gesamtListe(daten, new Date(2026, 11, 18, 18));
  assert.ok(!nachher.offen.some(p => p.name === 'Zwiebeln'));
  assert.deepEqual(nachher.erledigt.map(p => p.name), ['Zwiebeln']);
  assert.deepEqual(L.gesamtListe(daten, new Date(2026, 11, 19, 8)).erledigt, []);
  // Wieder offen
  L.postenAbhaken(daten, zw.teile, false);
  assert.ok(L.gesamtListe(daten, fr).offen.some(p => p.name === 'Zwiebeln'));
  assert.deepEqual(L.offeneProListe(daten, fr), { lidl: 5, dm: 1 });
});

test('Durchgehende Liste: alte Haken (true, Übertrag) gelten weiter', () => {
  const daten = {
    gerichte: [], plan: {}, uebertragAb: '2026-12-04', zuordnung: {},
    einkauf: {
      '2026-12-04': { abgehakt: { 'extra|a': true }, extra: [{ id: 'a', name: 'Milch', schluessel: 'extra|a' }, { id: 'b', name: 'Brot', schluessel: 'extra|b' }] },
      '2026-12-11': { abgehakt: { '2026-12-04>extra|b': true }, extra: [{ id: 'c', name: 'Käse', schluessel: 'extra|c' }] }
    }
  };
  const g = L.gesamtListe(daten, new Date(2026, 11, 18, 10));
  assert.deepEqual(g.offen.map(p => p.name), ['Käse']);
  assert.deepEqual(g.erledigt, []);
});

test('Statistik zählt in der Woche, in der abgehakt wurde', () => {
  const daten = {
    gerichte: [], plan: {}, zuordnung: {},
    einkauf: {
      '2026-12-11': { abgehakt: { 'extra|a': true, 'extra|b': '2026-12-19T09:00:00.000Z' }, extra: [
        { id: 'a', name: 'Milch', liste: 'lidl', schluessel: 'extra|a' }, { id: 'b', name: 'Zahnpasta', liste: 'dm', schluessel: 'extra|b' }] },
      '2026-12-18': { abgehakt: { '2026-12-11>extra|c': true }, extra: [] }
    }
  };
  daten.einkauf['2026-12-11'].extra.push({ id: 'c', name: 'Brot', liste: 'lidl', schluessel: 'extra|c' });
  const g = L.gekauftNachWochen(daten);
  assert.deepEqual(g['2026-12-11'].map(p => p.name), ['Milch']);
  assert.deepEqual(g['2026-12-18'].map(p => p.name).sort(), ['Brot', 'Zahnpasta']);
  assert.equal(g['2026-12-18'].find(p => p.name === 'Zahnpasta').liste, 'dm');
});

test('Verlauf der letzten 14 Tage aus allen Wochen', () => {
  const daten = { einkauf: {
    '2026-11-27': { verlauf: [{ id: '1', zeit: '2026-11-28T10:00:00.000Z', art: 'dazu', artikel: 'Alt' }] },
    '2026-12-11': { verlauf: [{ id: '2', zeit: '2026-12-12T10:00:00.000Z', art: 'dazu', artikel: 'A' }] },
    '2026-12-18': { verlauf: [{ id: '3', zeit: '2026-12-18T10:00:00.000Z', art: 'dazu', artikel: 'B' }] } } };
  assert.deepEqual(L.verlaufGesamt(daten, new Date('2026-12-18T12:00:00Z')).map(v => v.artikel).sort(), ['A', 'B']);
});

test('Mittag zählt an jedem Tag, Nachmittag nur eingeschaltet', () => {
  const mo = new Date('2026-12-21T00:00');
  assert.deepEqual(L.mahlzeitenAmTag({ plan: {} }, mo), ['mittag', 'abend']);
  assert.deepEqual(L.mahlzeitenAmTag({ plan: {}, nachmittag: true }, mo), ['mittag', 'nachmittag', 'abend']);
});
