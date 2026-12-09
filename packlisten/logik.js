// Packlisten: reine Logik ohne DOM. Key "familie.packlisten.v1".
// { version: 1, listen: [{ id, name, fuer, punkte: [{ id, text, wer }], gepackt: { punktId: { wer, am } }, zurueck }] }
// fuer: für wen die ganze Liste ist ("" = Familie). wer am Punkt: wessen Sache ("" = für alle).
// Gepackt ist ein Objekt statt Feld am Punkt: Abhaken und Zurücksetzen auf zwei Handys
// lassen sich so sauber zusammenführen (gemeinsam/sync.js, feldweise).
// Läuft im Browser (window.PackLogik) und in Node (Tests).
(function (global) {
  'use strict';

  const KEY = 'familie.packlisten.v1';

  // Vorlagen zum Start. Feste ids, damit zwei Handys dieselben Listen anlegen.
  const START = [
    ['sport-benno', 'Sporttasche', 'Benno', [
      'Sportshirt', 'Sporthose', 'Hallenschuhe', 'Socken', 'Trinkflasche', 'Haargummi oder Handtuch']],
    ['schwimmen', 'Schwimmbad', '', [
      ['Badehose', 'Benno'], ['Badeanzug', 'Tilda'], ['Schwimmflügel', 'Tilda'], 'Handtücher', 'Duschgel und Shampoo',
      'Badelatschen', 'Haarbürste', 'Schwimmbrille', 'Wechselunterwäsche', 'Snack und Trinken', 'Münze fürs Schließfach']],
    ['kita-tilda', 'Kita-Wechselsachen', 'Tilda', [
      'Unterhose (2×)', 'Socken', 'Hose oder Leggings', 'Shirt', 'Pulli', 'Matschhose', 'Gummistiefel', 'Hausschuhe', 'Mütze und Handschuhe']],
    ['ausflug', 'Ausflug', '', [
      'Trinkflaschen', 'Brote und Snacks', 'Taschentücher', 'Feuchttücher', 'Pflaster', 'Regenjacken', 'Wechselsachen Kinder',
      'Sonnencreme', 'Powerbank', 'Geld und Karte']],
    ['opa', 'Übernachten bei Opa Eddy', '', [
      ['Schlafanzug', 'Benno'], ['Kuscheltier', 'Benno'], ['Zahnbürste', 'Benno'], ['Wechselsachen', 'Benno'],
      ['Schlafanzug', 'Tilda'], ['Kuscheltier', 'Tilda'], ['Zahnbürste', 'Tilda'], ['Wechselsachen', 'Tilda']]],
    ['urlaub', 'Urlaub', '', [
      'Ausweise', 'Krankenkassenkarten', 'Reiseapotheke', 'Ladekabel', 'Snacks für die Fahrt', 'Buchung ausgedruckt',
      ['Kleidung', 'Matthias'], ['Kulturbeutel', 'Matthias'],
      ['Kleidung', 'Maike'], ['Kulturbeutel', 'Maike'],
      ['Kleidung', 'Benno'], ['Schlafanzug', 'Benno'], ['Zahnbürste', 'Benno'], ['Bücher und Spiele', 'Benno'],
      ['Kleidung', 'Tilda'], ['Schlafanzug', 'Tilda'], ['Zahnbürste', 'Tilda'], ['Kuscheltier', 'Tilda']]]
  ];

  const slug = text => String(text).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function startListen() {
    return START.map(([id, name, fuer, punkte]) => {
      const gesehen = {};
      return {
        id: 'p-' + id, name, fuer, gepackt: {},
        punkte: punkte.map(p => {
          const [text, wer] = Array.isArray(p) ? p : [p, ''];
          let pid = 'p-' + id + '-' + slug(text + (wer ? '-' + wer : ''));
          gesehen[pid] = (gesehen[pid] || 0) + 1;
          if (gesehen[pid] > 1) pid += '-' + gesehen[pid];
          return { id: pid, text, wer };
        })
      };
    });
  }

  function neu() { return { version: 1, listen: startListen() }; }

  function gueltig(daten) { return !!daten && Array.isArray(daten.listen); }

  function istGepackt(liste, punktId) { return !!(liste.gepackt && liste.gepackt[punktId]); }

  // Stand einer Liste: gepackt zählt nur Punkte, die es noch gibt.
  function stand(liste) {
    const gesamt = liste.punkte.length;
    const gepackt = liste.punkte.filter(p => istGepackt(liste, p.id)).length;
    return { gesamt, gepackt, offen: gesamt - gepackt, fertig: gesamt > 0 && gepackt === gesamt, angefangen: gepackt > 0 };
  }

  function umschalten(liste, punktId, wer, jetzt = new Date()) {
    liste.gepackt = liste.gepackt || {};
    if (liste.gepackt[punktId]) { delete liste.gepackt[punktId]; return false; }
    liste.gepackt[punktId] = { wer: wer || '', am: jetzt.toISOString() };
    return true;
  }

  // Alles wieder auf offen. Gibt den alten Stand zurück (für „Rückgängig“).
  function zuruecksetzen(liste, jetzt = new Date()) {
    const vorher = liste.gepackt || {};
    liste.gepackt = {};
    liste.zurueck = jetzt.toISOString();
    return vorher;
  }

  // Punkte nach Person gruppieren: erst "für alle", dann in der Reihenfolge der Familie, dann Rest.
  function gruppen(liste, reihenfolge = []) {
    const nachWer = new Map();
    for (const p of liste.punkte) {
      const w = p.wer || '';
      if (!nachWer.has(w)) nachWer.set(w, []);
      nachWer.get(w).push(p);
    }
    const rang = w => w === '' ? -1 : (reihenfolge.indexOf(w) >= 0 ? reihenfolge.indexOf(w) : 1000);
    return [...nachWer.entries()]
      .sort((a, b) => rang(a[0]) - rang(b[0]) || 0)
      .map(([wer, punkte]) => ({ wer, punkte }));
  }

  function punktHinzufuegen(liste, text, wer, id) {
    const t = String(text || '').trim();
    if (!t) return null;
    const p = { id: id || ('p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), text: t, wer: wer || '' };
    liste.punkte.push(p);
    return p;
  }

  function punktEntfernen(liste, punktId) {
    liste.punkte = liste.punkte.filter(p => p.id !== punktId);
    if (liste.gepackt) delete liste.gepackt[punktId];
  }

  // Neue Liste, leer oder als Kopie (ohne Haken) einer bestehenden.
  function neueListe(name, fuer, vorlage, neueId) {
    const mk = neueId || (() => 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    return {
      id: mk(), name: String(name || '').trim() || 'Neue Packliste', fuer: fuer || '', gepackt: {},
      punkte: vorlage ? vorlage.punkte.map(p => ({ id: mk(), text: p.text, wer: p.wer || '' })) : []
    };
  }

  // Offene Punkte als Text, z. B. zum Weiterschicken per WhatsApp.
  function alsText(liste, reihenfolge = []) {
    const zeilen = [liste.name + (liste.fuer ? ' (' + liste.fuer + ')' : '')];
    for (const g of gruppen(liste, reihenfolge)) {
      const offen = g.punkte.filter(p => !istGepackt(liste, p.id));
      if (!offen.length) continue;
      if (g.wer) zeilen.push('', g.wer + ':');
      offen.forEach(p => zeilen.push('☐ ' + p.text));
    }
    return zeilen.join('\n');
  }

  const api = { KEY, START, slug, startListen, neu, gueltig, istGepackt, stand, umschalten, zuruecksetzen, gruppen, punktHinzufuegen, punktEntfernen, neueListe, alsText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PackLogik = api;
})(typeof window !== 'undefined' ? window : globalThis);
