// Reine Logik ohne DOM: Zutaten lesen, Woche berechnen, Einkaufsliste bilden.
// Läuft im Browser (window.EssenLogik) und in Node (für Tests).
(function (global) {
  'use strict';

  const EINHEITEN = {
    g: 'g', gramm: 'g', kg: 'kg', ml: 'ml', l: 'l', liter: 'l',
    el: 'EL', tl: 'TL', stk: 'Stk', stück: 'Stk', stueck: 'Stk',
    pck: 'Pck', pkt: 'Pck', packung: 'Pck', pkg: 'Pck', dose: 'Dose', dosen: 'Dose',
    becher: 'Becher', bund: 'Bund', glas: 'Glas', prise: 'Prise', zehe: 'Zehe', zehen: 'Zehe',
    scheibe: 'Scheibe', scheiben: 'Scheibe', kopf: 'Kopf', netz: 'Netz', kugel: 'Kugel', kugeln: 'Kugel',
    flasche: 'Flasche', flaschen: 'Flasche', tüte: 'Tüte', tüten: 'Tüte', stange: 'Stange', stangen: 'Stange'
  };

  // Reihenfolge = Weg durch den Supermarkt
  const KATEGORIEN = ['Obst & Gemüse', 'Brot & Backwaren', 'Kühlregal', 'Fleisch & Fisch', 'Vorrat', 'Tiefkühl', 'Getränke', 'Sonstiges'];

  // Stichworte passen als ganzes Wort, als Wortanfang oder als Wortende
  // (deutsche Zusammensetzungen: "Frühstücksfleisch" endet auf "fleisch").
  const STICHWORTE = {
    'Obst & Gemüse': ['süßkartoffel', 'süßkartoffeln', 'chili', 'chilis', 'koriander', 'porree', 'apfel', 'äpfel', 'banane', 'bananen', 'zitrone', 'tomate', 'tomaten', 'gurke', 'gurken', 'paprika', 'paprikaschote', 'zwiebel', 'zwiebeln', 'knoblauch', 'knoblauchzehe', 'kartoffel', 'kartoffeln', 'möhre', 'möhren', 'karotte', 'salat', 'zucchini', 'brokkoli', 'spinat', 'lauch', 'porree', 'pilz', 'pilze', 'champignon', 'champignons', 'kräuter', 'petersilie', 'schnittlauch', 'basilikum', 'aubergine', 'kürbis', 'avocado', 'ingwer', 'sellerie', 'beeren', 'obst', 'gemüse', 'spargel', 'chilischote', 'suppengrün'],
    'Brot & Backwaren': ['brot', 'brötchen', 'toast', 'wrap', 'wraps', 'tortilla', 'baguette', 'bagel', 'bagels', 'croissant', 'croissants'],
    'Kühlregal': ['salami', 'sour', 'bacon', 'baconwürfel', 'schmand', 'katenschinken', 'milch', 'butter', 'margarine', 'sahne', 'joghurt', 'quark', 'käse', 'parmesan', 'mozzarella', 'burrata', 'feta', 'gouda', 'schmand', 'crème', 'creme', 'ei', 'eier', 'frischkäse', 'tofu', 'schinken', 'speck', 'aufschnitt', 'blätterteig', 'tortellini', 'tortelloni', 'fleischwurst'],
    'Fleisch & Fisch': ['hack', 'hackfleisch', 'hähnchen', 'hähnchenbrust', 'huhn', 'pute', 'rind', 'schwein', 'wurst', 'würstchen', 'fisch', 'lachs', 'garnelen', 'fleisch', 'schnitzel'],
    'Vorrat': ['knoblauchpulver', 'kurkuma', 'kreuzkümmel', 'kümmel', 'zimt', 'nelkenpulver', 'gemahlener', 'sauerkraut', 'geschälte', 'remoulade', 'hollandaise', 'sesamöl', 'mirin', 'würzmischung', 'currysauce', 'vollkornmehl', 'nudel', 'nudeln', 'spaghetti', 'penne', 'fussili', 'fusilli', 'farfalle', 'pasta', 'reis', 'mehl', 'zucker', 'salz', 'pfeffer', 'öl', 'olivenöl', 'rapsöl', 'sonnenblumenöl', 'essig', 'brühe', 'linsen', 'bohnen', 'kichererbsen', 'passierte', 'gehackte', 'tomatenmark', 'gewürz', 'paprikapulver', 'curry', 'currypaste', 'kokosmilch', 'sojasauce', 'senf', 'ketchup', 'honig', 'apfelmus', 'haferflocken', 'lasagneplatten', 'couscous', 'backpulver', 'hefe', 'mais', 'maiskörner', 'salsasauce', 'salsa', 'frühstücksfleisch', 'thunfisch', 'gewürzgurken', 'thymian', 'majoran', 'oregano', 'muskat', 'cayennepfeffer', 'chilipulver', 'chiliflocken', 'linguine', 'tagliatelle', 'rigatoni', 'makkaroni', 'pinienkerne', 'sonnenblumenkerne', 'speisestärke', 'zitronensaft', 'instantbrühe', 'schmelzkäse', 'sahneschmelzkäse', 'tortillachips', 'chips', 'mayonnaise', 'miracel', 'miracle', 'italienische', 'zwiebelpulver'],
    'Tiefkühl': ['fischletti', 'tiefkühl', 'erbsen', 'fischstäbchen', 'pommes', 'pizza', 'rahmspinat'],
    'Getränke': ['sake', 'sherry', 'grüntee', 'hojicha', 'mineralwasser', 'saft', 'wasser', 'sprudel', 'bier', 'wein', 'rotwein', 'weißwein', 'kaffee', 'tee']
  };

  // Frisches Obst und Gemüse, das nur als ganzes Wort oder als Wortende zählt ("Weintrauben", aber nicht "Traubenzucker").
  // Solche Wörter sind für die anderen Abteilungen tabu, sonst landet "Wassermelone" wegen "Wasser" bei den Getränken.
  const FRISCH = ['traube', 'trauben', 'birne', 'birnen', 'kiwi', 'kiwis', 'mango', 'mangos', 'ananas', 'melone', 'melonen', 'orangen', 'apfelsine', 'apfelsinen',
    'mandarine', 'mandarinen', 'clementine', 'clementinen', 'satsuma', 'satsumas', 'grapefruit', 'grapefruits', 'pomelo', 'limette', 'limetten',
    'pfirsich', 'pfirsiche', 'nektarine', 'nektarinen', 'aprikose', 'aprikosen', 'pflaume', 'pflaumen', 'zwetschge', 'zwetschgen', 'kirsche', 'kirschen', 'beere',
    'feige', 'feigen', 'dattel', 'datteln', 'granatapfel', 'papaya', 'maracuja', 'maracujas', 'passionsfrucht', 'physalis', 'litschi', 'litschis', 'kaki', 'kakis', 'quitte', 'quitten', 'rhabarber', 'kokosnuss',
    'kohl', 'kohlrabi', 'wirsing', 'radieschen', 'rettich', 'rucola', 'fenchel', 'mangold', 'chicorée', 'chicoree', 'radicchio', 'endivie', 'choi',
    'bete', 'beete', 'rübe', 'rüben', 'pastinake', 'pastinaken', 'schwarzwurzel', 'schwarzwurzeln', 'topinambur', 'schalotte', 'schalotten', 'artischocke', 'artischocken', 'okra',
    'kürbis', 'kürbisse', 'butternut', 'hokkaido', 'zuckerschote', 'zuckerschoten', 'maiskolben', 'fleischtomate', 'fleischtomaten', 'honigtomate', 'honigtomaten', 'pfifferling', 'pfifferlinge', 'sprossen',
    'dill', 'minze', 'kresse', 'rosmarin', 'salbei'];
  const NICHT_FRISCH = ['glühbirne', 'glühbirnen', 'meerrettich'];
  const istFrisch = wort => !NICHT_FRISCH.includes(wort) && FRISCH.some(w => wort.endsWith(w));

  // Hat jede Küche da: kommt nicht auf die Einkaufsliste, steht aber im Rezept.
  const GRUNDVORRAT = ['salz', 'meersalz', 'pfeffer', 'salz und pfeffer', 'salz, pfeffer', 'wasser', 'öl', 'fett'];
  function istGrundvorrat(name) { return GRUNDVORRAT.includes(normalisiere(name)); }

  function normalisiere(text) {
    return String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  // "TK" zählt auch in Klammern: "Croissants (TK)".
  const istTiefkuehl = name => /(^|[\s,(\-+/])tk($|[\s,)\-+/])/.test(normalisiere(name));

  function kategorieRaten(name) {
    const n = normalisiere(name).replace(/\(.*?\)/g, ' ');
    const teile = n.split(/[\s,\-+/]+/).filter(Boolean);
    if (istTiefkuehl(name)) return 'Tiefkühl';
    const andere = teile.filter(t => !istFrisch(t));
    const passt = w => andere.some(t => t === w || (w.length > 3 && (t.startsWith(w) || t.endsWith(w))));
    // Bei mehreren Treffern gewinnt das letzte Wort (der Kern: "passierte Tomaten" → "passierte" zählt vor "Tomaten").
    const reihenfolge = ['Vorrat', 'Kühlregal', 'Fleisch & Fisch', 'Tiefkühl', 'Brot & Backwaren', 'Getränke', 'Obst & Gemüse'];
    for (const kat of reihenfolge) if (STICHWORTE[kat].some(passt)) return kat;
    // "Orange" allein ist die Frucht, sonst meist die Farbe ("Tonpapier orange").
    if (andere.length < teile.length || n.trim() === 'orange') return 'Obst & Gemüse';
    return 'Sonstiges';
  }

  // Gänge im Laden (LIDL-Filiale): Reihenfolge = typischer Weg vom Eingang zur Kasse.
  // Die Familie kann die Reihenfolge in der App ändern (daten.gaenge.reihenfolge).
  const GAENGE = [
    ['obst', 'Obst & Gemüse'],
    ['brot', 'Brot & Backwaren'],
    ['molkerei', 'Milch, Käse & Eier'],
    ['fleisch', 'Fleisch, Wurst & Fisch'],
    ['fruehstueck', 'Frühstück, Kaffee & Tee'],
    ['trocken', 'Nudeln, Reis & Konserven'],
    ['backen', 'Backen, Öl & Gewürze'],
    ['suess', 'Süßes & Knabbern'],
    ['getraenke', 'Getränke'],
    ['drogerie', 'Drogerie & Haushalt'],
    ['tiefkuehl', 'Tiefkühl'],
    ['sonstiges', 'Sonstiges']
  ];
  const GANG_IDS = GAENGE.map(([id]) => id);
  // Stichworte für die feinere Einteilung. Was hier nicht passt, folgt der Abteilung (KATEGORIEN).
  const GANG_STICHWORTE = {
    trocken: ['gewürzgurken', 'sauerkraut', 'currysauce', 'hollandaise', 'salsasauce', 'frühstücksfleisch'],
    fleisch: ['salami', 'bacon', 'baconwürfel', 'schinken', 'katenschinken', 'speck', 'aufschnitt', 'fleischwurst', 'leberwurst', 'mortadella', 'wiener', 'bratwurst', 'frikadellen'],
    fruehstueck: ['kaffee', 'kaffeebohnen', 'espresso', 'tee', 'grüntee', 'hojicha', 'kakao', 'müsli', 'cornflakes', 'haferflocken', 'honig', 'marmelade', 'konfitüre', 'nutella', 'nussnougatcreme', 'erdnussbutter'],
    backen: ['mehl', 'vollkornmehl', 'zucker', 'rohrzucker', 'puderzucker', 'vanillezucker', 'backpulver', 'hefe', 'speisestärke', 'öl', 'olivenöl', 'rapsöl', 'sonnenblumenöl', 'sesamöl', 'essig', 'balsamico', 'salz', 'meersalz', 'pfeffer', 'cayennepfeffer', 'gewürz', 'pizzagewürz', 'würzmischung', 'paprikapulver', 'chilipulver', 'chiliflocken', 'knoblauchpulver', 'zwiebelpulver', 'nelkenpulver', 'kurkuma', 'kreuzkümmel', 'kümmel', 'zimt', 'muskat', 'majoran', 'oregano', 'thymian', 'curry', 'gemahlener', 'italienische', 'brühe', 'gemüsebrühe', 'instantbrühe', 'senf', 'ketchup', 'tomatenketchup', 'mayonnaise', 'miracle', 'miracel', 'remoulade', 'sojasauce', 'mirin'],
    suess: ['chips', 'tortillachips', 'schokolade', 'kekse', 'gummibärchen', 'süßigkeiten', 'salzstangen', 'popcorn', 'nüsse', 'erdnüsse'],
    drogerie: ['zahnpasta', 'zahnbürste', 'duschgel', 'shampoo', 'spülung', 'deo', 'seife', 'feuchttücher', 'wattepads', 'taschentücher', 'toilettenpapier', 'klopapier', 'küchenrolle', 'spülmittel', 'spülmaschinentabs', 'waschmittel', 'weichspüler', 'müllbeutel', 'frischhaltefolie', 'alufolie', 'backpapier', 'schwämme', 'schwamm', 'windeln', 'batterie', 'batterien', 'knopfzelle', 'knopfzellen', 'pflaster', 'sonnencreme', 'handcreme', 'fußcreme', 'gesichtscreme', 'tagescreme', 'nachtcreme', 'augencreme', 'hautcreme', 'körpercreme', 'bodycreme', 'babycreme', 'pflegecreme', 'feuchtigkeitscreme', 'wundcreme', 'wundschutzcreme', 'zahncreme', 'rasiercreme', 'cremeseife', 'cremedusche', 'putzmittel', 'reiniger']
  };
  // "Creme" als eigenes Wort ist Hautcreme ("Nivea Creme"), außer bei "Creme fraîche" & Co.
  // Zusammensetzungen wie "Bärlauchcreme" sind Essen und bleiben in ihrer Abteilung (Kühlregal).
  const CREME_ESSEN = ['fraiche', 'fraîche', 'legere', 'légère', 'double'];
  const istHautcreme = teile => teile.includes('creme') && !teile.some(t => CREME_ESSEN.includes(t));
  // Knopfzellen stehen oft nur mit ihrer Nummer auf der Liste: "CR2032", "LR44".
  const istKnopfzelle = teile => teile.some(t => /^(cr|lr)\d{2,4}$/.test(t));
  // Ohne Stichwort: Abteilung → Gang
  const GANG_AUS_KATEGORIE = {
    'Obst & Gemüse': 'obst', 'Brot & Backwaren': 'brot', 'Kühlregal': 'molkerei', 'Fleisch & Fisch': 'fleisch',
    'Vorrat': 'trocken', 'Tiefkühl': 'tiefkuehl', 'Getränke': 'getraenke', 'Sonstiges': 'sonstiges'
  };

  // Gang für einen Artikel. Gelernte Zuordnung (gelernt[namensSchluessel]) geht vor.
  function gangRaten(name, kategorie, gelernt) {
    const fest = gelernt && gelernt[namensSchluessel(name)];
    if (fest && GANG_IDS.includes(fest)) return fest;
    // "Sonstiges" heißt nur "damals nicht erkannt": neu raten, damit neue Stichworte auch für Einträge gelten, die schon auf der Liste stehen.
    const kat = kategorie && kategorie !== 'Sonstiges' ? kategorie : kategorieRaten(name);
    const teile = normalisiere(name).replace(/\(.*?\)/g, ' ').split(/[\s,\-+/]+/).filter(Boolean);
    if (kat === 'Tiefkühl' || istTiefkuehl(name)) return 'tiefkuehl';
    const frisch = kat === 'Obst & Gemüse';
    const andere = frisch ? teile.filter(t => !istFrisch(t)) : teile;
    const passt = w => andere.some(t => t === w || (w.length > 3 && (t.startsWith(w) || t.endsWith(w))));
    // Fleisch/Wurst nur aus dem Kühlregal holen, sonst wird "Frühstücksfleisch" (Dose) zur Wursttheke.
    for (const gang of ['trocken', 'drogerie', 'suess', 'fruehstueck', 'backen', 'fleisch']) {
      // Bei Obst nur nachsehen, ob es bloß die Sorte ist ("Duschgel Mango", "Marmelade Kirsche").
      if (frisch && !['drogerie', 'suess', 'fruehstueck'].includes(gang)) continue;
      if (gang === 'fleisch' && kat !== 'Kühlregal') continue;
      if ((gang === 'backen' || gang === 'suess') && (kat === 'Kühlregal' || kat === 'Getränke')) continue;
      if (GANG_STICHWORTE[gang].some(passt) || (gang === 'drogerie' && (istHautcreme(teile) || istKnopfzelle(teile)))) return gang;
    }
    return GANG_AUS_KATEGORIE[kat] || 'sonstiges';
  }

  // Eigene Reihenfolge der Familie; fehlende (neue) Gänge kommen an ihre Standardstelle.
  function gangReihenfolge(eigene) {
    const liste = (Array.isArray(eigene) ? eigene : []).filter((id, i, a) => GANG_IDS.includes(id) && a.indexOf(id) === i);
    GANG_IDS.forEach((id, i) => {
      if (liste.includes(id)) return;
      const vorher = GANG_IDS.slice(0, i).reverse().find(v => liste.includes(v));
      liste.splice(vorher ? liste.indexOf(vorher) + 1 : 0, 0, id);
    });
    return liste;
  }
  const gangName = id => (GAENGE.find(([i]) => i === id) || [, id])[1];

  // Posten (mit .gang) nach Gang-Reihenfolge, dann Name sortieren.
  function nachGaengen(posten, reihenfolge) {
    const r = gangReihenfolge(reihenfolge);
    return posten.slice().sort((a, b) => r.indexOf(a.gang) - r.indexOf(b.gang) || a.name.localeCompare(b.name, 'de'));
  }

  // "500 g Nudeln" → {menge: 500, einheit: 'g', name: 'Nudeln'}
  // "2 Zwiebeln" → {menge: 2, einheit: '', name: 'Zwiebeln'}; "Salz" → {menge: null, ...}
  function zutatLesen(zeile) {
    const text = String(zeile || '').trim();
    if (!text) return null;
    const m = text.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+|½|¼|¾)\s*([A-Za-zÄÖÜäöüß]+\.?)?\s+(.+)$/) ||
              text.match(/^(\d+(?:[.,]\d+)?)([A-Za-zÄÖÜäöüß]+)$/);
    if (!m) return { menge: null, einheit: '', name: text, kategorie: kategorieRaten(text) };
    let menge = m[1];
    if (menge === '½') menge = 0.5; else if (menge === '¼') menge = 0.25; else if (menge === '¾') menge = 0.75;
    else if (menge.includes('/')) { const [a, b] = menge.split('/').map(Number); menge = a / b; }
    else menge = Number(menge.replace(',', '.'));
    let einheit = '';
    let name = m[3] || '';
    const kandidat = (m[2] || '').replace('.', '').toLowerCase();
    if (kandidat && EINHEITEN[kandidat]) einheit = EINHEITEN[kandidat];
    else if (kandidat) name = (m[2] + ' ' + name).trim();
    return { menge, einheit, name: name.trim(), kategorie: kategorieRaten(name) };
  }

  function zutatSchreiben(z) {
    if (z.menge == null) return z.name;
    const menge = Number.isInteger(z.menge) ? z.menge : String(Math.round(z.menge * 100) / 100).replace('.', ',');
    return [menge, z.einheit, z.name].filter(Boolean).join(' ');
  }

  // --- Datum und Woche (Montag ist der erste Tag) ---
  function isoDatum(d) {
    const z = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }

  // beginn: Wochentag, an dem die Woche anfängt (0 = So, 1 = Mo, 5 = Fr).
  function wochenStart(datum, beginn = 1) {
    const d = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate());
    d.setDate(d.getDate() - ((d.getDay() - beginn + 7) % 7));
    return d;
  }

  function wochenTage(start) {
    return Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }

  // ISO-Kalenderwoche, z. B. "2026-W48"
  function isoWoche(datum) {
    const d = new Date(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()));
    const tag = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - tag);
    const jahrStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const nr = Math.ceil(((d - jahrStart) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(nr).padStart(2, '0')}`;
  }

  // --- Einkaufsliste ---
  // "Möhre" und "Möhren" sollen zusammengezählt werden: ein End-n wird für den Vergleich ignoriert.
  function namensSchluessel(name) {
    const n = normalisiere(name);
    return n.length > 4 && n.endsWith('n') ? n.slice(0, -1) : n;
  }
  function schluessel(z) { return namensSchluessel(z.name) + '|' + (z.einheit || ''); }

  // Einkauf über mehrere Wochen: Was in einer Woche nicht abgehakt wurde, wandert in die nächste.
  // wochen: Wochen-Schlüssel in Reihenfolge, die letzte ist die angezeigte.
  // eigene(k): Posten der Woche k (mit schluessel), abgehakt(k): {pid: true}.
  // Jeder Posten bekommt herkunft (Woche, aus der er stammt) und pid (Schlüssel fürs Abhaken):
  // in der eigenen Woche der schluessel, übertragen "herkunft>schluessel".
  // Auf welcher Liste steht ein Posten? Selbst eingetragene haben ihre eigene Liste; Rezept-Zutaten
  // können für eine Woche umgelegt sein (wocheListen = einkauf[herkunft].listen {schluessel: liste}),
  // sonst gilt die gemerkte Liste pro Artikel (zuordnung), sonst die Standardliste.
  function listeBestimmen(p, wocheListen, zuordnung, standard) {
    if (p.extra && p.liste) return p.liste;
    return (wocheListen || {})[p.schluessel] || (zuordnung || {})[namensSchluessel(p.name)] || standard;
  }

  function einkaufMitUebertrag(wochen, eigene, abgehakt) {
    let mitgenommen = [];
    let alle = [];
    wochen.forEach((k, i) => {
      alle = [...mitgenommen, ...eigene(k).map(p => ({ ...p, herkunft: k, pid: p.schluessel }))];
      if (i === wochen.length - 1) return;
      const hak = abgehakt(k) || {};
      mitgenommen = alle.filter(p => !hak[p.pid])
        .map(p => ({ ...p, pid: p.herkunft === k ? k + '>' + p.schluessel : p.pid }));
    });
    return alle;
  }

  // kg/l werden zum Zusammenzählen in g/ml umgerechnet und danach wieder lesbar gemacht.
  function basisEinheit(z) {
    if (z.menge == null) return z;
    if (z.einheit === 'kg') return { ...z, menge: z.menge * 1000, einheit: 'g' };
    if (z.einheit === 'l') return { ...z, menge: z.menge * 1000, einheit: 'ml' };
    return z;
  }
  function schoeneEinheit(p) {
    if (p.menge != null && p.menge >= 1000 && (p.einheit === 'g' || p.einheit === 'ml')) {
      return { ...p, menge: p.menge / 1000, einheit: p.einheit === 'g' ? 'kg' : 'l' };
    }
    return p;
  }

  // Gleiche Zutat mit gleicher Einheit wird zusammengezählt.
  // Ergebnis: [{schluessel, name, einheit, menge, kategorie, gerichte:[namen]}], sortiert nach Kategorie, dann Name.
  function einkaufslisteBilden(gerichtIds, gerichte) {
    const nachId = new Map(gerichte.map(g => [g.id, g]));
    const posten = new Map();
    for (const id of gerichtIds) {
      const g = nachId.get(id);
      if (!g) continue;
      for (const roh of g.zutaten || []) {
        if (istGrundvorrat(roh.name)) continue;
        const z = basisEinheit(roh);
        const k = schluessel(z);
        const vorhanden = posten.get(k);
        if (vorhanden) {
          if (vorhanden.menge != null && z.menge != null) vorhanden.menge += z.menge;
          else if (z.menge != null) vorhanden.menge = z.menge;
          if (z.name.length > vorhanden.name.length) vorhanden.name = z.name; // Mehrzahl anzeigen
          if (!vorhanden.gerichte.includes(g.name)) vorhanden.gerichte.push(g.name);
        } else {
          posten.set(k, { schluessel: k, name: z.name, einheit: z.einheit || '', menge: z.menge, kategorie: z.kategorie || kategorieRaten(z.name), gerichte: [g.name] });
        }
      }
    }
    return [...posten.values()].map(schoeneEinheit).sort((a, b) =>
      KATEGORIEN.indexOf(a.kategorie) - KATEGORIEN.indexOf(b.kategorie) || a.name.localeCompare(b.name, 'de'));
  }

  function listeAlsText(titel, posten) {
    const zeilen = [titel];
    let kat = null;
    for (const p of posten) {
      const gruppe = p.gang ? gangName(p.gang) : p.kategorie;
      if (gruppe !== kat) { kat = gruppe; zeilen.push('', kat + ':'); }
      zeilen.push('- ' + zutatSchreiben(p));
    }
    return zeilen.join('\n');
  }

  // Füllt leere Plätze mit Gerichten, die in dieser Woche noch nicht vorkommen.
  // zufall() ist austauschbar, damit Tests stabil bleiben.
  function vorschlagen(plaetze, belegt, gerichte, zufall = Math.random) {
    const genutzt = new Set(belegt.filter(Boolean));
    let pool = gerichte.filter(g => !genutzt.has(g.id));
    const ergebnis = {};
    for (const platz of plaetze) {
      if (!pool.length) pool = gerichte.slice();
      if (!pool.length) break;
      const i = Math.floor(zufall() * pool.length);
      ergebnis[platz] = pool[i].id;
      pool.splice(i, 1);
    }
    return ergebnis;
  }

  // Freitext im Plan ("Essen bei Oma"): steht statt einer Rezept-id als "text:…" im Plan.
  // Er passt zu keinem Gericht und erzeugt deshalb keine Einkaufsartikel.
  const FREITEXT = 'text:';
  const freitext = wert => typeof wert === 'string' && wert.startsWith(FREITEXT) ? wert.slice(FREITEXT.length) : null;
  const alsFreitext = text => FREITEXT + String(text).trim();

  // Text von Siri ("Milch und Butter", "dm: Zahnpasta, Duschgel") in einzelne Artikel zerlegen.
  // Ein Präfix "<liste>:" legt die Liste fest. Zahlwörter am Anfang werden zu Ziffern.
  const ZAHLWOERTER = { ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12 };
  function eingangLesen(text, listenIds = []) {
    let rest = String(text == null ? '' : text).trim();
    let liste = null;
    const m = /^([a-zäöü]+)\s*:\s*/i.exec(rest);
    if (m && listenIds.includes(m[1].toLowerCase())) { liste = m[1].toLowerCase(); rest = rest.slice(m[0].length); }
    const posten = rest.split(/\s*(?:,|;|\n|\bund\b|\bsowie\b|\+)\s*/i)
      .map(t => t.trim().replace(/[.!?]+$/, ''))
      .filter(Boolean)
      .map(t => {
        const w = /^(\S+)\s+(.+)$/.exec(t);
        if (w && ZAHLWOERTER[w[1].toLowerCase()]) t = ZAHLWOERTER[w[1].toLowerCase()] + ' ' + w[2];
        const z = zutatLesen(t);
        if (z && z.name) z.name = z.name.charAt(0).toUpperCase() + z.name.slice(1);
        return z;
      })
      .filter(z => z && z.name);
    return { liste, posten };
  }

  // Text wie „Milch und Butter“ oder „dm: Zahnpasta“ auf die Einkaufsliste der laufenden Woche setzen
  // (für Siri und das Schnell-Plus der Startseite). Ändert daten, gibt die Namen der neuen Posten zurück.
  // o: { idBasis, jetzt, wochenbeginn, listenIds, standard, liste } – liste legt die Liste fest (sonst Präfix,
  // gelernte Zuordnung oder standard). Feste ids (idBasis) verhindern doppelte Einträge.
  function textAufListe(daten, text, o) {
    const k0 = isoDatum(wochenStart(o.jetzt || new Date(), o.wochenbeginn));
    daten.einkauf = daten.einkauf || {};
    daten.zuordnung = daten.zuordnung || {};
    const e = daten.einkauf[k0] || (daten.einkauf[k0] = { abgehakt: {}, extra: [] });
    e.extra = e.extra || []; e.abgehakt = e.abgehakt || {};
    const { liste, posten } = eingangLesen(text, o.listenIds || []);
    const namen = [];
    posten.forEach((z, i) => {
      const id = o.idBasis + '-' + i;
      if (e.extra.some(x => x.id === id)) return;
      // Der Standard (LIDL) gilt nur, wenn nichts anderes bekannt ist: gelernte Zuordnungen (Zahnpasta → DM) gehen vor.
      const fest = o.liste || liste;
      const ziel = (fest && fest !== o.standard ? fest : null) || daten.zuordnung[namensSchluessel(z.name)] || o.standard;
      e.extra.push({ id, ...z, schluessel: 'extra|' + id, liste: ziel });
      verlaufEintragen(daten, k0, { art: 'dazu', artikel: z.name, liste: ziel, wer: o.wer || 'Unbekannt' }, o.jetzt || new Date());
      namen.push(z.name);
    });
    return namen;
  }

  // ---------- Vorgemerkt: Artikel, die zu einem Termin auf die Liste einer bestimmten Woche gehören ----------
  // woche = Wochenbeginn (Freitag) im Format YYYY-MM-DD. Jeder Eintrag wird nur einmal gesetzt
  // (daten.vorgemerkt[id] = true), damit er nach dem Löschen nicht wiederkommt. Vergangene Wochen bleiben unberührt.
  const VORGEMERKT = [
    { id: 'strassenfeier-2026', woche: '2026-12-18', liste: 'lidl', text: 'Würstchen (Straßenfeier)' }
  ];
  function vorgemerktEintragen(daten, o = {}) {
    const jetzt = o.jetzt || new Date();
    const aktuell = isoDatum(wochenStart(jetzt, o.wochenbeginn));
    daten.vorgemerkt = daten.vorgemerkt || {};
    daten.einkauf = daten.einkauf || {};
    const neu = [];
    for (const v of (o.eintraege || VORGEMERKT)) {
      if (daten.vorgemerkt[v.id] || v.woche < aktuell) continue;
      const e = daten.einkauf[v.woche] || (daten.einkauf[v.woche] = { abgehakt: {}, extra: [] });
      e.extra = e.extra || []; e.abgehakt = e.abgehakt || {};
      const id = 'vorgemerkt-' + v.id;
      const z = zutatLesen(v.text);
      if (!e.extra.some(x => x.id === id)) {
        e.extra.push({ id, ...z, schluessel: 'extra|' + id, liste: v.liste });
        verlaufEintragen(daten, v.woche, { art: 'dazu', artikel: z.name, liste: v.liste, wer: 'Familien-App' }, jetzt);
        neu.push(z.name);
      }
      daten.vorgemerkt[v.id] = true;
    }
    return neu;
  }

  // ---------- Verlauf: wer hat was auf die Liste gesetzt oder runtergenommen ----------
  // Pro Einkaufswoche: daten.einkauf[k].verlauf = [{id, zeit, art, artikel, liste?, tag?, wer}].
  // Einträge haben ids, damit der Abgleich Einträge von zwei Handys zusammenführt.
  const VERLAUF_MAX = 300;
  function verlaufEintragen(daten, k, eintrag, jetzt = new Date()) {
    daten.einkauf = daten.einkauf || {};
    const e = daten.einkauf[k] || (daten.einkauf[k] = { abgehakt: {}, extra: [] });
    e.verlauf = Array.isArray(e.verlauf) ? e.verlauf : [];
    const v = { id: 'v' + jetzt.getTime().toString(36) + Math.random().toString(36).slice(2, 6), zeit: jetzt.toISOString(), wer: 'Unbekannt', ...eintrag };
    e.verlauf.push(v);
    if (e.verlauf.length > VERLAUF_MAX) e.verlauf.splice(0, e.verlauf.length - VERLAUF_MAX);
    return v;
  }

  // Satz für die Anzeige. listenName(id) → "LIDL"
  function verlaufText(v, listenName = id => id) {
    const a = '„' + v.artikel + '“', l = v.liste ? listenName(v.liste) : '';
    switch (v.art) {
      case 'dazu': return `${v.wer} hat ${a} auf ${l || 'die Liste'} gesetzt`;
      case 'abgehakt': return `${v.wer} hat ${a} abgehakt`;
      case 'offen': return `${v.wer} hat ${a} wieder offen gesetzt`;
      case 'entfernt': return `${v.wer} hat ${a} von ${l || 'der Liste'} genommen`;
      case 'geaendert': return `${v.wer} hat ${v.vorher ? '„' + v.vorher + '“' : 'einen Eintrag'} in ${a} geändert`;
      case 'verschoben': return `${v.wer} hat ${a} ${v.von ? 'von ' + listenName(v.von) + ' ' : ''}nach ${l} verschoben${v.nurWoche ? ' (nur dieses Mal)' : ''}`;
      case 'geplant': return `${v.wer} hat ${a} für ${v.tag} geplant (Zutaten auf die Liste)`;
      case 'ungeplant': if (v.behalten) return `${v.wer} hat ${a} am ${v.tag} aus dem Plan genommen (Einkaufsliste bleibt)`;
        return `${v.wer} hat ${a} am ${v.tag} aus dem Plan genommen (Zutaten von der Liste)`;
      case 'umgeplant': return `${v.wer} hat ${a} von ${v.tag} auf ${v.nach} verschoben`;
      case 'geleert': return `${v.wer} hat den Wochenplan geleert (Zutaten von der Liste)`;
      default: return `${v.wer}: ${a}`;
    }
  }

  // Neueste zuerst, gruppiert nach Tag: [[ "2026-12-02", [v, …] ], …]
  function verlaufNachTagen(verlauf) {
    const tage = new Map();
    for (const v of (verlauf || []).slice().sort((a, b) => b.zeit.localeCompare(a.zeit))) {
      const t = isoDatum(new Date(v.zeit));
      if (!tage.has(t)) tage.set(t, []);
      tage.get(t).push(v);
    }
    return [...tage];
  }

  // ---------- Einträge ändern ----------
  // Artikel aus Rezepten lassen sich pro Einkaufswoche ändern oder streichen:
  // daten.einkauf[k].geaendert = { schluessel: {aus, menge, einheit, name, kategorie} | {aus, weg: true} }.
  // "aus" ist der Text, den die App vorher gezeigt hat. Ändert sich der Plan (anderes Gericht, mehr Menge),
  // passt "aus" nicht mehr und die neue Menge gilt wieder.
  function aenderungenAnwenden(posten, geaendert) {
    if (!geaendert) return posten;
    const ergebnis = [];
    for (const p of posten) {
      const a = geaendert[p.schluessel];
      if (!a || p.extra || a.aus !== zutatSchreiben(p)) { ergebnis.push(p); continue; }
      if (a.weg) continue;
      ergebnis.push({ ...p, menge: a.menge == null ? null : a.menge, einheit: a.einheit || '', name: a.name, kategorie: a.kategorie || kategorieRaten(a.name), geaendert: true });
    }
    return ergebnis;
  }

  // ---------- Vorschläge beim Tippen ----------
  // Sammelt Artikelnamen aus allem, was die Familie schon eingetragen hat (zählt am meisten),
  // aus den Rezepten und dem Vorrat. Ergebnis: [{name, n}], pro Artikel die häufigste Schreibweise.
  function vorschlagsQuellen(daten, vorrat) {
    const nachSchluessel = new Map();
    const zaehle = (name, gewicht) => {
      name = String(name || '').trim().replace(/\s+/g, ' ');
      if (!name || name.length > 40 || istGrundvorrat(name)) return;
      const k = namensSchluessel(name);
      let e = nachSchluessel.get(k);
      if (!e) nachSchluessel.set(k, e = { n: 0, schreibweisen: new Map() });
      e.n += gewicht;
      e.schreibweisen.set(name, (e.schreibweisen.get(name) || 0) + gewicht);
    };
    for (const w of Object.values((daten && daten.einkauf) || {})) {
      for (const x of (w && w.extra) || []) zaehle(x.name, 3);
      for (const a of Object.values((w && w.geaendert) || {})) if (a && !a.weg) zaehle(a.name, 3);
    }
    for (const g of (daten && daten.gerichte) || []) for (const z of g.zutaten || []) zaehle(z.name, 1);
    for (const a of (vorrat && vorrat.artikel) || []) zaehle(a.name, 1);
    return [...nachSchluessel.values()].map(e => ({
      name: [...e.schreibweisen].sort((a, b) => b[1] - a[1])[0][0], n: e.n
    }));
  }

  // Passende Vorschläge zur Eingabe. Eine Menge vorne ("2 Pck Kaf") bleibt erhalten:
  // [{name: 'Kaffee', text: '2 Pck Kaffee'}]. Wortanfang vor Wortteil, dann häufig vor selten.
  function vorschlaegeFinden(eingabe, quellen, max = 6) {
    const roh = String(eingabe || '').replace(/^\s+/, '');
    const z = zutatLesen(roh);
    if (!z || !z.name) return [];
    const q = normalisiere(z.name);
    if (!q) return [];
    const vorne = roh.trim().slice(0, roh.trim().length - z.name.length);
    const treffer = [];
    for (const v of quellen || []) {
      const n = normalisiere(v.name);
      let rang = -1;
      if (n.startsWith(q)) rang = 0;
      else if (n.split(/[\s\-/(]+/).some(w => w.startsWith(q))) rang = 1;
      else if (q.length >= 3 && n.includes(q)) rang = 2;
      if (rang < 0) continue;
      if (n === q && v.name === z.name.trim()) continue;   // steht genau so schon da
      treffer.push({ rang, v });
    }
    treffer.sort((a, b) => a.rang - b.rang || b.v.n - a.v.n || a.v.name.length - b.v.name.length || a.v.name.localeCompare(b.v.name, 'de'));
    return treffer.slice(0, max).map(({ v }) => ({ name: v.name, text: vorne + v.name }));
  }

  const EINKAUFSLISTEN = [['lidl', 'LIDL'], ['edeka', 'Edeka'], ['dm', 'DM'], ['heimweg', 'Heimweg'], ['ikea', 'IKEA'], ['baumarkt', 'Baumarkt'], ['apotheke', 'Apotheke']];
  // Pro Platz im Plan lässt sich festlegen, welche Zutaten nicht gekauft werden müssen (schon im Haus).
  // plaetze: [{platz: "YYYY-MM-DD|abend", id}], ohne: {platz: [zutatIds]}.
  // Liefert Gerichte (gefilterte Kopien) und ids für einkaufslisteBilden.
  function planMitAuswahl(plaetze, gerichte, ohne = {}) {
    const nachId = new Map(gerichte.map(g => [g.id, g]));
    const kopien = [], ids = [];
    for (const { platz, id } of plaetze) {
      const g = nachId.get(id);
      if (!g) continue;
      const weg = new Set(ohne[platz] || []);
      if (!weg.size) { if (!kopien.includes(g)) kopien.push(g); ids.push(g.id); continue; }
      const kid = g.id + '@' + platz;
      kopien.push({ ...g, id: kid, zutaten: (g.zutaten || []).filter(z => !weg.has(z.id)) });
      ids.push(kid);
    }
    return { ids, gerichte: kopien };
  }

  // ---------- Geplantes Essen verschieben oder löschen ----------
  // Die Einkaufsliste wird aus dem Plan berechnet: Was im Plan wandert, wandert auf der Liste mit.
  // Hier geht es um das, was daneben gespeichert ist:
  // - daten.ohne (Zutaten, die für diesen Platz nicht gekauft werden) zieht mit um.
  // - Wechselt das Essen in eine andere Einkaufswoche (Fr–Do), gelten Zutaten, die schon
  //   gekauft (abgehakt) oder für diese Woche gestrichen waren, als „schon im Haus“ (daten.ohne).
  //   So stehen sie nicht noch mal auf der Liste.
  // - Haken und Änderungen für Artikel, die danach in der alten Woche kein Gericht mehr braucht,
  //   werden gelöscht. Sonst wäre derselbe Artikel später schon abgehakt, wenn ihn ein anderes Gericht braucht.
  // Selbst eingetragene Artikel (extra) bleiben immer unberührt.
  // o: { wochenbeginn }
  const platzSchluessel = (iso, key) => iso + '|' + key;
  const wocheZu = (iso, o) => isoDatum(wochenStart(new Date(iso + 'T00:00'), o && o.wochenbeginn != null ? o.wochenbeginn : 1));
  const zutatSchluessel = z => schluessel(basisEinheit(z));
  const gerichtVon = (daten, id) => (daten.gerichte || []).find(g => g.id === id);

  // Hat die Familie diesen Artikel aus Woche k schon erledigt? Abgehakt in k selbst, als Übertrag
  // in einer späteren Woche ("k>schluessel"), oder in k als „diese Woche nicht kaufen“ gestrichen.
  function schonErledigt(daten, k, s) {
    const einkauf = daten.einkauf || {};
    const e = einkauf[k] || {};
    if ((e.abgehakt || {})[s]) return true;
    if (((e.geaendert || {})[s] || {}).weg) return true;
    return Object.keys(einkauf).some(w => w > k && ((einkauf[w] || {}).abgehakt || {})[k + '>' + s]);
  }

  // Zutaten-Schlüssel, die die Rezepte im Plan der Woche k (7 Tage ab k) noch brauchen.
  function schluesselDerWoche(daten, k) {
    const s0 = new Date(k + 'T00:00'), ergebnis = new Set();
    for (const d of wochenTage(s0)) {
      for (const id of Object.values((daten.plan || {})[isoDatum(d)] || {})) {
        const g = gerichtVon(daten, id);
        for (const z of (g && g.zutaten) || []) ergebnis.add(zutatSchluessel(z));
      }
    }
    return ergebnis;
  }

  // Haken/Änderungen zu Zutaten des Gerichts g löschen, die Woche k nicht mehr braucht.
  function nachEntfernenAufraeumen(daten, k, g) {
    if (!g) return;
    const brauchtNoch = schluesselDerWoche(daten, k);
    const einkauf = daten.einkauf || {};
    for (const z of g.zutaten || []) {
      const s = zutatSchluessel(z);
      if (brauchtNoch.has(s)) continue;
      const e = einkauf[k];
      if (e && e.abgehakt) delete e.abgehakt[s];
      if (e && e.geaendert) delete e.geaendert[s];
      for (const w of Object.keys(einkauf)) if (w > k && einkauf[w] && einkauf[w].abgehakt) delete einkauf[w].abgehakt[k + '>' + s];
    }
  }

  // Ein Platz wird frei (Löschen oder Auswahl „–“). Gibt den alten Wert zurück.
  function platzLoeschen(daten, iso, key, o = {}) {
    const e = (daten.plan || {})[iso] || {};
    const alt = e[key];
    if (alt == null) return null;
    delete e[key];
    if (!Object.keys(e).length) delete daten.plan[iso];
    if (daten.ohne) delete daten.ohne[platzSchluessel(iso, key)];
    nachEntfernenAufraeumen(daten, wocheZu(iso, o), gerichtVon(daten, alt));
    return alt;
  }

  // Verschiebt den Plan-Eintrag von {iso,key} nach {iso,key}. Ist das Ziel belegt, tauschen beide.
  // Ergebnis: { verschoben: wert, getauscht: wert|null, schonImHaus: [Zutatnamen] } oder null.
  function platzVerschieben(daten, von, nach, o = {}) {
    daten.plan = daten.plan || {};
    const a = (daten.plan[von.iso] || {})[von.key];
    if (a == null || (von.iso === nach.iso && von.key === nach.key)) return null;
    const b = (daten.plan[nach.iso] || {})[nach.key];
    const kVon = wocheZu(von.iso, o), kNach = wocheZu(nach.iso, o);
    const ohne = daten.ohne || {};
    const pVon = platzSchluessel(von.iso, von.key), pNach = platzSchluessel(nach.iso, nach.key);
    const schonImHaus = [];

    // Auswahl „nicht kaufen“ für den neuen Platz: alte Auswahl, bei Wochenwechsel plus Erledigtes.
    const neueAuswahl = (wert, kAlt, kNeu, pAlt) => {
      const weg = new Set(ohne[pAlt] || []);
      const g = gerichtVon(daten, wert);
      if (g && kAlt !== kNeu) {
        for (const z of g.zutaten || []) {
          if (weg.has(z.id) || istGrundvorrat(z.name)) continue;
          if (schonErledigt(daten, kAlt, zutatSchluessel(z))) { weg.add(z.id); schonImHaus.push(z.name); }
        }
      }
      return [...weg];
    };
    const ohneA = neueAuswahl(a, kVon, kNach, pVon);
    const ohneB = b != null ? neueAuswahl(b, kNach, kVon, pNach) : [];

    const setze = (iso, key, wert) => {
      const e = daten.plan[iso] || {};
      if (wert == null) delete e[key]; else e[key] = wert;
      if (Object.keys(e).length) daten.plan[iso] = e; else delete daten.plan[iso];
    };
    setze(von.iso, von.key, b);
    setze(nach.iso, nach.key, a);

    daten.ohne = ohne;
    delete ohne[pVon]; delete ohne[pNach];
    if (ohneA.length) ohne[pNach] = ohneA;
    if (ohneB.length) ohne[pVon] = ohneB;
    if (!Object.keys(ohne).length) delete daten.ohne;

    if (kVon !== kNach) {
      nachEntfernenAufraeumen(daten, kVon, gerichtVon(daten, a));
      if (b != null) nachEntfernenAufraeumen(daten, kNach, gerichtVon(daten, b));
    }
    return { verschoben: a, getauscht: b == null ? null : b, schonImHaus };
  }

  // ---------- Statistik: was wurde in den vergangenen Wochen eingekauft? ----------
  // wochen: [{woche: "YYYY-MM-DD", gekauft: [{name, liste, extra?, gerichte?}], verlauf: [...]}]
  // "Gekauft" heißt abgehakt. Artikel werden über namensSchluessel zusammengefasst (Möhre = Möhren).
  const WOCHENTAGE_MO = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  function einkaufsStatistik(wochen, o = {}) {
    const top = o.top || 10;
    const absteigend = (a, b) => b.anzahl - a.anzahl || String(a.name).localeCompare(String(b.name), 'de');
    const zaehlen = () => new Map();
    const plus = (m, k, extra = {}) => { const x = m.get(k) || { name: k, anzahl: 0, ...extra }; x.anzahl++; m.set(k, x); return x; };
    const artikel = zaehlen(), listen = zaehlen(), gerichte = zaehlen(), eintragen = zaehlen(), abhaken = zaehlen();
    const tage = WOCHENTAGE_MO.map(name => ({ name, anzahl: 0 }));
    let summe = 0, selbst = 0, mitEinkauf = 0, verlaufSeit = null;
    const proWoche = wochen.map(w => {
      const gekauft = w.gekauft || [];
      summe += gekauft.length;
      if (gekauft.length) mitEinkauf++;
      const inWoche = new Set(), gerichteWoche = new Set();
      for (const p of gekauft) {
        if (p.extra) selbst++;
        plus(listen, p.liste || 'lidl');
        const k = namensSchluessel(p.name);
        if (!inWoche.has(k)) {
          inWoche.add(k);
          const a = plus(artikel, k, { liste: p.liste });
          if (p.name.length >= (a.anzeige || '').length) a.anzeige = p.name; // Mehrzahl anzeigen
        }
        for (const g of p.gerichte || []) gerichteWoche.add(g);
      }
      gerichteWoche.forEach(g => plus(gerichte, g));
      for (const v of w.verlauf || []) {
        if (!verlaufSeit || v.zeit < verlaufSeit) verlaufSeit = v.zeit;
        if (v.art === 'dazu') plus(eintragen, v.wer || 'Unbekannt');
        if (v.art === 'abgehakt') {
          plus(abhaken, v.wer || 'Unbekannt');
          tage[(new Date(v.zeit).getDay() + 6) % 7].anzahl++;
        }
      }
      return { woche: w.woche, anzahl: gekauft.length };
    });
    return {
      wochen: proWoche,
      summe, selbst, ausRezepten: summe - selbst, mitEinkauf,
      schnitt: mitEinkauf ? Math.round(summe / mitEinkauf) : 0,
      listen: [...listen.values()].map(x => ({ liste: x.name, anzahl: x.anzahl })).sort((a, b) => b.anzahl - a.anzahl),
      artikel: [...artikel.values()].map(x => ({ name: x.anzeige, anzahl: x.anzahl, liste: x.liste })).sort(absteigend).slice(0, top),
      gerichte: [...gerichte.values()].sort(absteigend).slice(0, top),
      eintragen: [...eintragen.values()].sort(absteigend),
      abhaken: [...abhaken.values()].sort(absteigend),
      wochentage: tage,
      verlaufSeit: verlaufSeit ? isoDatum(new Date(verlaufSeit)) : null
    };
  }

  // Löschen, aber die Einkaufsliste so lassen: Die Zutaten des Platzes, die noch gekauft werden müssen,
  // werden vorher als eigene Artikel (extra, mit fuer: Gerichtname) in seine Einkaufswoche übernommen.
  // Nicht übernommen: abgewählte (daten.ohne), schon abgehakte oder für die Woche gestrichene Zutaten.
  // Die Liste (LIDL, Edeka …) bleibt, auf der die Zutat stand. o: { wochenbeginn, standard, idBasis }.
  // Gibt die übernommenen Namen zurück.
  function zutatenBehalten(daten, iso, key, o = {}) {
    const g = gerichtVon(daten, ((daten.plan || {})[iso] || {})[key]);
    if (!g) return [];
    const k = wocheZu(iso, o);
    const weg = new Set((daten.ohne || {})[platzSchluessel(iso, key)] || []);
    daten.einkauf = daten.einkauf || {};
    const e = daten.einkauf[k] || (daten.einkauf[k] = { abgehakt: {}, extra: [] });
    e.extra = e.extra || [];
    const namen = [];
    (g.zutaten || []).forEach((z, i) => {
      const s = zutatSchluessel(z);
      if (weg.has(z.id) || istGrundvorrat(z.name) || schonErledigt(daten, k, s)) return;
      const id = (o.idBasis || 'b' + Date.now().toString(36)) + '-' + i;
      e.extra.push({ id, menge: z.menge == null ? null : z.menge, einheit: z.einheit || '', name: z.name,
        kategorie: z.kategorie || kategorieRaten(z.name), schluessel: 'extra|' + id,
        liste: listeBestimmen({ schluessel: s, name: z.name }, e.listen, daten.zuordnung, o.standard || 'lidl'), fuer: g.name });
      namen.push(z.name);
    });
    return namen;
  }

  // ---------- Eine durchgehende Einkaufsliste (seit 18.12.2026) ----------
  // Gespeichert wird weiter in Wochen-Töpfen daten.einkauf[k] (k = Wochenbeginn, Freitag), damit Abgleich,
  // Vorrat, Siri und Statistik so bleiben. Angezeigt wird alles zusammen: jede Zutat aus dem Plan und jeder
  // eingetragene Artikel, bis er abgehakt oder gestrichen ist. Der Haken liegt in der Woche, aus der der
  // Artikel stammt: abgehakt[schluessel] = Zeitpunkt (ISO). Ältere Haken (true, Übertrag "k>schluessel") gelten weiter.
  const TAGE_KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const istWoche = k => /^\d{4}-\d\d-\d\d$/.test(k);

  // Welche Mahlzeiten zählen an Tag d? Mittag und Abend an jedem Tag,
  // Nachmittag nur, wenn er eingeschaltet ist (wie im Reiter „Woche“).
  function mahlzeitenAmTag(daten, d) {
    return ['mittag', 'nachmittag', 'abend'].filter(m => m !== 'nachmittag' || !!daten.nachmittag);
  }

  // Alles, was Woche k auf die Liste bringt: Zutaten aus dem Plan (mit Änderungen) und eingetragene Artikel.
  function eigenePosten(daten, k) {
    const plan = daten.plan || {}, e = (daten.einkauf || {})[k] || {};
    const plaetze = wochenTage(new Date(k + 'T00:00')).flatMap(d => mahlzeitenAmTag(daten, d).map(m =>
      ({ platz: isoDatum(d) + '|' + m, id: (plan[isoDatum(d)] || {})[m] }))).filter(p => p.id);
    const auswahl = planMitAuswahl(plaetze, daten.gerichte || [], daten.ohne || {});
    const extra = (e.extra || []).map(x => ({ ...x, gerichte: x.fuer ? [x.fuer] : [], extra: true }));
    return [...aenderungenAnwenden(einkaufslisteBilden(auswahl.ids, auswahl.gerichte), e.geaendert), ...extra];
  }

  // Wann wurde Posten s aus Woche k abgehakt? ISO-Zeit, true (früher ohne Zeit) oder null.
  function abgehaktAm(daten, k, s) {
    const einkauf = daten.einkauf || {};
    const eigen = ((einkauf[k] || {}).abgehakt || {})[s];
    if (eigen) return eigen;
    for (const w of Object.keys(einkauf)) {
      if (w <= k) continue;
      const v = ((einkauf[w] || {}).abgehakt || {})[k + '>' + s];
      if (v) return v;
    }
    return null;
  }

  // Wochen, aus denen die Liste besteht: ab daten.uebertragAb (Beginn der App-Liste) bis zur letzten Woche
  // mit geplantem Essen oder eingetragenen Artikeln, mindestens bis zur laufenden Woche.
  function listenWochen(daten, heute, beginn = 5) {
    const aktuell = isoDatum(wochenStart(heute, beginn));
    const ab = daten.uebertragAb && daten.uebertragAb < aktuell ? isoDatum(wochenStart(new Date(daten.uebertragAb + 'T00:00'), beginn)) : aktuell;
    let bis = aktuell;
    for (const iso of Object.keys(daten.plan || {})) {
      if (!istWoche(iso) || !Object.keys(daten.plan[iso] || {}).length) continue;
      const w = isoDatum(wochenStart(new Date(iso + 'T00:00'), beginn));
      if (w > bis) bis = w;
    }
    for (const [w, e] of Object.entries(daten.einkauf || {})) if (istWoche(w) && w > bis && ((e || {}).extra || []).length) bis = w;
    const wochen = [], d = new Date(ab + 'T00:00');
    while (isoDatum(d) <= bis) { wochen.push(isoDatum(d)); d.setDate(d.getDate() + 7); }
    return wochen;
  }

  // Gericht → erster Tag in Woche k, an dem es geplant ist ("Mo").
  // mitDatum: für Wochen außer der laufenden mit Datum ("Sa 26.12."), damit klar ist, welcher Samstag.
  function gerichtTage(daten, k, mitDatum) {
    const tage = new Map(), plan = daten.plan || {};
    for (const d of wochenTage(new Date(k + 'T00:00'))) {
      for (const m of mahlzeitenAmTag(daten, d)) {
        const g = gerichtVon(daten, (plan[isoDatum(d)] || {})[m]);
        if (g && !tage.has(g.name)) tage.set(g.name, TAGE_KURZ[d.getDay()] + (mitDatum ? ` ${d.getDate()}.${d.getMonth() + 1}.` : ''));
      }
    }
    return tage;
  }

  // Die ganze Liste. heute: Date. o: { wochenbeginn (5), standard ('lidl'), jetzt }.
  // Ergebnis: { offen: [posten], erledigt: [posten] } – erledigt = heute abgehakt, alles früher Abgehakte fällt weg.
  // Gleiche Zutat aus mehreren Wochen wird zu einer Zeile zusammengezählt; posten.teile sagt, woher sie stammt
  // ([{herkunft, schluessel}]), posten.info nennt die Gerichte mit Tag („Mo Nasi Goreng“, andere Wochen „Mo 28.12. Suppe“).
  // Vorgemerkte Artikel (Termine) erscheinen erst ab ihrer Woche.
  function gesamtListe(daten, heute, o = {}) {
    const beginn = o.wochenbeginn == null ? 5 : o.wochenbeginn, standard = o.standard || 'lidl';
    const heuteIso = isoDatum(heute), aktuell = isoDatum(wochenStart(heute, beginn));
    const einkauf = daten.einkauf || {};
    const offen = new Map(), erledigt = new Map();
    for (const w of listenWochen(daten, heute, beginn)) {
      const e = einkauf[w] || {}, tage = gerichtTage(daten, w, w !== aktuell);
      for (const p of eigenePosten(daten, w)) {
        if (p.extra && String(p.id).startsWith('vorgemerkt-') && w > aktuell) continue;
        const am = abgehaktAm(daten, w, p.schluessel);
        const heuteAbgehakt = typeof am === 'string' && isoDatum(new Date(am)) === heuteIso;
        if (am && !heuteAbgehakt) continue;
        const liste = listeBestimmen(p, e.listen, daten.zuordnung, standard);
        const ziel = am ? erledigt : offen;
        const key = (p.extra ? w + '#' : '') + p.schluessel + '@' + liste;
        const info = p.gerichte.map(g => (tage.has(g) && !p.extra ? tage.get(g) + ' ' : '') + g);
        const teil = { herkunft: w, schluessel: p.schluessel };
        const da = ziel.get(key);
        if (!da) {
          ziel.set(key, { ...p, liste, herkunft: w, pid: key, teile: [teil], info, abgehaktAm: am || null });
          continue;
        }
        const a = basisEinheit(da), b = basisEinheit(p);
        const menge = a.menge != null && b.menge != null ? a.menge + b.menge : (a.menge != null ? a.menge : b.menge);
        Object.assign(da, schoeneEinheit({ ...da, menge, einheit: a.einheit }));
        if (p.name.length > da.name.length) da.name = p.name;
        da.gerichte = [...new Set([...da.gerichte, ...p.gerichte])];
        da.info = [...new Set([...da.info, ...info])];
        da.teile.push(teil);
        if (am && (!da.abgehaktAm || am > da.abgehaktAm)) da.abgehaktAm = am;
      }
    }
    return { offen: [...offen.values()], erledigt: [...erledigt.values()] };
  }

  // Haken setzen (an = true) oder wegnehmen für alle Teile einer Zeile.
  function postenAbhaken(daten, teile, an, jetzt = new Date()) {
    daten.einkauf = daten.einkauf || {};
    for (const t of teile) {
      const e = daten.einkauf[t.herkunft] || (daten.einkauf[t.herkunft] = { abgehakt: {}, extra: [] });
      e.abgehakt = e.abgehakt || {};
      if (an) { e.abgehakt[t.schluessel] = jetzt.toISOString(); continue; }
      delete e.abgehakt[t.schluessel];
      for (const w of Object.keys(daten.einkauf)) {
        const h = (daten.einkauf[w] || {}).abgehakt;
        if (h) delete h[t.herkunft + '>' + t.schluessel];
      }
    }
  }

  // Verlauf aller Wochen zusammen, nur die letzten `tage` Tage.
  function verlaufGesamt(daten, jetzt = new Date(), tage = 14) {
    const grenze = new Date(jetzt.getTime() - tage * 86400000).toISOString();
    return Object.values(daten.einkauf || {}).flatMap(e => (e && Array.isArray(e.verlauf) ? e.verlauf : []))
      .filter(v => v && v.zeit >= grenze);
  }

  // Für die Statistik: Was wurde in welcher Woche gekauft (abgehakt)? Gezählt wird die Woche, in der der
  // Haken gesetzt wurde; ältere Haken ohne Zeit zählen in der Woche, in der sie stehen.
  // Ergebnis: { "YYYY-MM-DD": [posten mit liste] }.
  function gekauftNachWochen(daten, o = {}) {
    const beginn = o.wochenbeginn == null ? 5 : o.wochenbeginn, standard = o.standard || 'lidl';
    const einkauf = daten.einkauf || {}, cache = new Map(), ergebnis = {};
    const postenVon = h => {
      if (!cache.has(h)) cache.set(h, new Map(eigenePosten(daten, h).map(p => [p.schluessel, p])));
      return cache.get(h);
    };
    for (const k of Object.keys(einkauf).filter(istWoche).sort()) {
      for (const [key, wert] of Object.entries((einkauf[k] || {}).abgehakt || {})) {
        if (!wert) continue;
        const m = /^(\d{4}-\d\d-\d\d)>(.*)$/.exec(key);
        const h = m ? m[1] : k, s = m ? m[2] : key;
        const woche = !m && typeof wert === 'string' ? isoDatum(wochenStart(new Date(wert), beginn)) : k;
        const p = postenVon(h).get(s);
        if (!p) continue;
        (ergebnis[woche] = ergebnis[woche] || []).push({ ...p, herkunft: h, liste: listeBestimmen(p, (einkauf[h] || {}).listen, daten.zuordnung, standard) });
      }
    }
    return ergebnis;
  }

  // Für die Startseite: wie viele Artikel stehen auf jeder Einkaufsliste noch offen?
  // heute: Date. o: { wochenbeginn (5 = Fr), standard ('lidl') }. Liefert { lidl: 7, dm: 2, … } (nur > 0).
  function offeneProListe(daten, heute, o = {}) {
    if (!daten || !daten.plan) return {};
    const zahl = {};
    for (const p of gesamtListe(daten, heute, o).offen) zahl[p.liste] = (zahl[p.liste] || 0) + 1;
    return zahl;
  }

  const api = { gesamtListe, postenAbhaken, verlaufGesamt, gekauftNachWochen, eigenePosten, mahlzeitenAmTag, abgehaktAm, listenWochen, offeneProListe, zutatenBehalten, VORGEMERKT, vorgemerktEintragen, einkaufsStatistik, platzLoeschen, platzVerschieben, schonErledigt, aenderungenAnwenden, vorschlagsQuellen, vorschlaegeFinden, planMitAuswahl, verlaufEintragen, verlaufText, verlaufNachTagen, GAENGE, gangRaten, gangReihenfolge, gangName, nachGaengen, FREITEXT, freitext, alsFreitext, textAufListe, EINKAUFSLISTEN, KATEGORIEN, istGrundvorrat, kategorieRaten, zutatLesen, zutatSchreiben, isoDatum, wochenStart, wochenTage, isoWoche, einkaufslisteBilden, einkaufMitUebertrag, listeBestimmen, namensSchluessel, eingangLesen, listeAlsText, vorschlagen, normalisiere };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.EssenLogik = api;
})(typeof window !== 'undefined' ? window : globalThis);
