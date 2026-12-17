// Essensplan: Oberfläche. Logik steckt in logik.js, Speichern über Familie (gemeinsam/familie.js).
(function () {
  'use strict';
  const L = window.EssenLogik;
  const SPEICHER = 'familie.essen.v1';
  // Unter der Woche essen die Kinder mittags in Schule/Kita, gemeinsam gekocht wird abends.
  // Mittag gibt es deshalb nur am Wochenende.
  // Nachmittag (Snack, Kuchen, Obst) ist zuschaltbar und standardmäßig aus (daten.nachmittag, gilt für die ganze Familie).
  const MAHLZEITEN = [['mittag', 'Mittag'], ['nachmittag', 'Nachmittag'], ['abend', 'Abend']];
  const mahlzeitenAm = d => MAHLZEITEN.filter(([k]) =>
    k === 'abend' || (k === 'mittag' && (d.getDay() === 0 || d.getDay() === 6 || mittagGeplant(d))) || (k === 'nachmittag' && !!daten.nachmittag));
  // Unter der Woche erscheint Mittag nur, wenn dort etwas geplant ist (z. B. in den Ferien hierher verschoben).
  const mittagGeplant = d => ((daten.plan || {})[L.isoDatum(d)] || {}).mittag != null;
  // Ziele beim Verschieben: Mittag an jedem Tag, Nachmittag wenn eingeschaltet, Abend.
  const zielMahlzeitenAm = () => MAHLZEITEN.filter(([k]) => k !== 'nachmittag' || !!daten.nachmittag);
  const TAGNAMEN = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  // Wocheneinkauf ist freitags (Maike, vormittags). Eine Woche läuft deshalb Fr bis Do.
  const WOCHENBEGINN = 5;
  const LISTEN = L.EINKAUFSLISTEN;
  const STANDARDLISTE = 'lidl';

  const $ = sel => document.querySelector(sel);
  const el = (tag, attrs = {}, ...kinder) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    kinder.flat().forEach(c => c != null && e.append(c));
    return e;
  };
  const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- Daten ----------
  // Jeder Listeneintrag bekommt eine id, damit der Abgleich zwischen Geräten Einträge zusammenführen kann.
  function mitIds(zutaten) { return zutaten.filter(Boolean).map((z, i) => ({ id: 'z' + i, ...z })); }

  let daten = Familie.laden(SPEICHER, null);
  if (!daten || !Array.isArray(daten.gerichte)) {
    daten = { version: 1, gerichte: [], plan: {}, einkauf: {} };
    speichern();
  }
  function speichern() { Familie.speichern(SPEICHER, daten); }

  function gerichtEntfernen(id) {
    daten.gerichte = daten.gerichte.filter(g => g.id !== id);
    for (const [iso, e] of Object.entries(daten.plan)) {
      for (const k of Object.keys(e)) if (e[k] === id) delete e[k];
      if (!Object.keys(e).length) delete daten.plan[iso];
    }
  }

  // Früher gab es zehn erfundene Beispielgerichte (ids "start-…"). Die gehören nicht
  // zur Familiensammlung und werden entfernt, auch aus dem Plan.
  function beispieleEntfernen() {
    const alt = daten.gerichte.filter(g => String(g.id).startsWith('start-'));
    alt.forEach(g => gerichtEntfernen(g.id));
    if (alt.length) speichern();
  }
  beispieleEntfernen();

  // Familienrezepte aus rezepte.js einmalig übernehmen. Was ihr danach bearbeitet oder
  // löscht, bleibt so: jedes Rezept wird pro Familie nur ein Mal hinzugefügt.
  function rezepteUebernehmen() {
    const sammlung = window.FAMILIEN_REZEPTE || [];
    daten.importiert = daten.importiert || [];
    let neu = 0;
    for (const r of sammlung) {
      if (daten.importiert.includes(r.id)) continue;
      daten.importiert.push(r.id);
      if (daten.gerichte.some(g => g.id === r.id)) continue;
      daten.gerichte.push({ ...r, zutaten: mitIds(r.zutaten.map(L.zutatLesen)) });
      neu++;
    }
    if (neu || sammlung.length) speichern();
  }
  rezepteUebernehmen();

  // Neue Daten von einem anderen Gerät: übernehmen und neu zeichnen.
  window.addEventListener('familie:aktualisiert', e => {
    if (e.detail && String(e.detail.key).startsWith(EINGANG)) {
      if (eingangAbholen()) { if (!$('#gericht-dialog').open && !$('#rezept-dialog').open) zeigeAktuell(); hinweis('Neu von Siri auf der Liste'); }
      return;
    }
    if (e.detail && e.detail.key !== SPEICHER) return;
    const neu = Familie.laden(SPEICHER, null);
    if (!neu || !Array.isArray(neu.gerichte)) return;
    daten = neu;
    const tippt = document.activeElement && document.activeElement.classList.contains('freitext-eingabe');
    if (!$('#gericht-dialog').open && !$('#rezept-dialog').open && !tippt) zeigeAktuell();
  });

  // ---------- Zustand ----------
  const wocheVon = d => L.wochenStart(d, WOCHENBEGINN);
  let start = wocheVon(new Date());
  // Am letzten Tag der Woche (Do) wird meist schon die nächste geplant.
  if (new Date().getDay() === (WOCHENBEGINN + 6) % 7) start.setDate(start.getDate() + 7);
  let erledigteAusblenden = false;
  let aktuelleListe = STANDARDLISTE;

  const woche = () => L.isoDatum(start);
  const tage = () => L.wochenTage(start);
  const fmt = d => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
  const fmtTag = d => TAGNAMEN[d.getDay()] + ' ' + fmt(d);
  const wochenTitel = () => { const t = tage(); return `${fmtTag(t[0])} – ${fmtTag(t[6])}`; };
  const gericht = id => daten.gerichte.find(g => g.id === id);

  // Einkaufslisten aus der Zeit vor den Fr-Do-Wochen ("2026-W48") auf den Freitag ihrer Woche legen.
  function einkaufUmstellen() {
    let geaendert = false;
    daten.zuordnung = daten.zuordnung || {};
    // Gänge im Laden: gelernte Zuordnung pro Artikel und eigene Reihenfolge (leer = LIDL-Standard).
    if (!daten.gaenge) { daten.gaenge = { zuordnung: {}, reihenfolge: [] }; geaendert = true; }
    daten.gaenge.zuordnung = daten.gaenge.zuordnung || {};
    for (const [k, alt] of Object.entries(daten.einkauf || {})) {
      const m = /^(\d{4})-W(\d\d)$/.exec(k);
      if (!m) continue;
      const montag = L.wochenStart(new Date(+m[1], 0, 4));
      montag.setDate(montag.getDate() + (m[2] - 1) * 7 + 4);
      const neu = L.isoDatum(montag);
      const ziel = daten.einkauf[neu] || (daten.einkauf[neu] = { abgehakt: {}, extra: [] });
      Object.assign(ziel.abgehakt, alt.abgehakt || {});
      ziel.extra = (ziel.extra || []).concat(alt.extra || []);
      delete daten.einkauf[k];
      geaendert = true;
    }
    // Übertrag offener Artikel erst ab der Woche, in der es ihn gibt, damit nicht alte,
    // nie abgehakte Wochen auf einmal auftauchen.
    if (!daten.uebertragAb) { daten.uebertragAb = L.isoDatum(wocheVon(new Date())); geaendert = true; }
    if (geaendert) speichern();
  }
  einkaufUmstellen();
  // Zu Terminen vorgemerkte Artikel (z. B. Würstchen für die Straßenfeier) auf die Liste ihrer Woche setzen.
  if (L.vorgemerktEintragen(daten, { wochenbeginn: WOCHENBEGINN }).length) speichern();

  // Eingangskorb: Der Siri-Kurzbefehl legt beim Abgleich-Dienst Einträge "familie.eingang.<id>"
  // mit dem gesprochenen Text an. Hier werden sie auf die Liste der laufenden Woche gesetzt
  // und danach gelöscht. Feste ids verhindern doppelte Einträge, wenn zwei Handys gleichzeitig abholen.
  const EINGANG = 'familie.eingang.';
  // Text wie „Milch und Butter“ oder „dm: Zahnpasta“ auf die Liste der laufenden Woche setzen.
  function textEintragen(text, idBasis) {
    // Über den Abgleich-Eingang (Kurzbefehl/Uhr) weiß man nicht, wer gesprochen hat; per Link ist es dieses Handy.
    const von = idBasis.startsWith('link-') ? wer() + ' (Siri)' : 'Siri';
    return L.textAufListe(daten, text, { idBasis: 'siri-' + idBasis, wer: von, wochenbeginn: WOCHENBEGINN,
      listenIds: LISTEN.map(([id]) => id), standard: STANDARDLISTE });
  }

  function eingangAbholen() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(EINGANG)) keys.push(k);
    }
    if (!keys.length) return 0;
    let neu = 0;
    for (const key of keys.sort()) {
      const wert = Familie.laden(key, '');
      const text = typeof wert === 'string' ? wert : (wert && wert.text) || '';
      neu += textEintragen(text, key.slice(EINGANG.length)).length;
      localStorage.removeItem(key);
      if (window.FamilieSync && FamilieSync.aktiv) FamilieSync.aktiv.geaendert(key);
    }
    speichern();
    return neu;
  }
  eingangAbholen();

  // ---------- Woche ----------
  function zeigeWoche() {
    $('#woche-titel').textContent = wochenTitel();
    $('#nachmittag-schalter').checked = !!daten.nachmittag;
    const heuteIso = L.isoDatum(new Date());
    const sortiert = daten.gerichte.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
    $('#tage').replaceChildren(...tage().map((d, i) => {
      const iso = L.isoDatum(d);
      const eintrag = daten.plan[iso] || {};
      return el('div', { class: 'karte tag' + (iso === heuteIso ? ' heute' : '') },
        el('div', { class: 'tagname' }, el('strong', { text: TAGNAMEN[d.getDay()] }), el('span', { class: 'leise', text: fmt(d) })),
        el('div', { class: 'mahlzeiten' + (daten.nachmittag ? ' mit-nachmittag' : '') }, mahlzeitenAm(d).map(([key, label]) =>
          platzZeile(el('label', { class: 'mahlzeit' }, el('span', { class: 'leise', text: key === 'nachmittag' ? 'Nachm.' : label, title: label }),
            platzFeld(iso, eintrag[key], `${TAGNAMEN[d.getDay()]} ${label}`, key, sortiert)), iso, key)))
      );
    }));
  }

  // Ein Platz im Plan: Auswahl aus den Rezepten oder freier Text ("Essen bei Oma").
  // Freitext erzeugt keine Einkaufsartikel.
  const FREI = '__freitext';
  function platzFeld(iso, wert, name, key, sortiert) {
    const text = L.freitext(wert);
    if (text != null) return freitextFeld(iso, key, name, text);
    const auswahl = el('select', {
      'aria-label': name,
      onchange: e => {
        if (e.target.value !== FREI) {
          setzePlan(iso, key, e.target.value);
          if (e.target.value) { zeigeWoche(); einkaufFragen(iso, key); }
          return;
        }
        const feld = freitextFeld(iso, key, name, '');
        auswahl.replaceWith(feld);
        feld.querySelector('input').focus();
      }
    },
      el('option', { value: '', text: '–' }),
      el('option', { value: FREI, text: '✏️ Eigener Text …' }),
      sortiert.map(g => el('option', { value: g.id, selected: wert === g.id, text: g.name + (g.schnell ? ' ⚡' : '') })));
    const g = wert && gericht(wert);
    if (!g) return auswahl;
    if (!kaufbar(g).length) return el('span', { class: 'platz-mit-korb' }, auswahl, mehrKnopf(iso, key, name));
    const alle = kaufbar(g).length, weg = ((daten.ohne || {})[iso + '|' + key] || []).length;
    const knopf = el('button', {
      type: 'button', class: 'korb' + (weg ? (weg >= alle ? ' nichts' : ' teil') : ''),
      title: 'Was muss eingekauft werden?', 'aria-label': `${name}: Zutaten für die Einkaufsliste wählen`,
      onclick: e => { e.preventDefault(); einkaufFragen(iso, key); }
    }, '🛒', weg ? el('small', { text: weg >= alle ? '0' : `${alle - weg}/${alle}` }) : null);
    return el('span', { class: 'platz-mit-korb' }, auswahl, knopf, mehrKnopf(iso, key, name));
  }

  function freitextFeld(iso, key, name, text) {
    const zurueck = () => { setzePlan(iso, key, ''); zeigeWoche(); };
    const eingabe = el('input', {
      type: 'text', class: 'freitext-eingabe', value: text, maxlength: '60', enterkeyhint: 'done',
      placeholder: 'z. B. Essen bei Oma', 'aria-label': name + ' (eigener Text)',
      onkeydown: e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { e.target.value = text; e.target.blur(); } },
      onblur: e => {
        const neu = e.target.value.trim();
        if (!neu) { zurueck(); return; }
        if (neu !== text) { setzePlan(iso, key, L.alsFreitext(neu)); text = neu; }
      }
    });
    return el('span', { class: 'freitext' }, el('span', { class: 'freitext-stift', 'aria-hidden': 'true', text: '✏️' }), eingabe,
      el('button', { type: 'button', class: 'freitext-weg', title: 'Wieder Rezept wählen', 'aria-label': 'Eigenen Text entfernen', onmousedown: e => e.preventDefault(), onclick: e => { e.preventDefault(); zurueck(); } }, '×'),
      text ? mehrKnopf(iso, key, name) : null);
  }

  // ---------- Geplantes Essen verschieben oder löschen ----------
  // „⋯“ neben dem Gericht oder lange auf die Zeile drücken (wie auf der Einkaufsliste) öffnet das Menü.
  // Die Einkaufsliste rechnet sich aus dem Plan: Verschieben nimmt die Zutaten mit, Löschen nimmt sie weg.
  const mahlzeitName = key => (MAHLZEITEN.find(([k]) => k === key) || [, key])[1];
  const anzeigeName = wert => { const t = L.freitext(wert); if (t != null) return t; const g = gericht(wert); return g ? g.name : ''; };
  function mehrKnopf(iso, key, name) {
    return el('button', { type: 'button', class: 'mehr', title: 'Verschieben oder löschen', 'aria-label': `${name}: verschieben oder löschen`,
      onmousedown: e => e.preventDefault(), onclick: e => { e.preventDefault(); platzMenue(iso, key); } }, '⋯');
  }
  function platzZeile(zeile, iso, key) {
    if ((daten.plan[iso] || {})[key] == null) return zeile;
    zeile.classList.add('belegt');
    return langDruecken(zeile, () => platzMenue(iso, key), 'select, input, button');
  }

  let imPlatz = null, zielStart = null;
  function platzMenue(iso, key) {
    const wert = (daten.plan[iso] || {})[key];
    if (wert == null || $('#platz-dialog').open) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    imPlatz = { iso, key, wert };
    const g = gericht(wert);
    $('#platz-titel').textContent = anzeigeName(wert);
    $('#platz-tag').textContent = tagText(iso) + ', ' + mahlzeitName(key);
    $('#platz-einkauf').hidden = !(g && kaufbar(g).length);
    $('#platz-wahl').hidden = false;
    $('#platz-ziel').hidden = true;
    $('#platz-loeschen-frage').hidden = true;
    $('#platz-dialog').returnValue = '';
    $('#platz-dialog').showModal();
  }

  $('#platz-verschieben').addEventListener('click', () => {
    zielStart = wocheVon(new Date(imPlatz.iso + 'T00:00'));
    $('#platz-wahl').hidden = true;
    $('#platz-ziel').hidden = false;
    zeigeZiele();
  });
  $('#ziel-zurueck').addEventListener('click', () => { zielStart.setDate(zielStart.getDate() - 7); zeigeZiele(); });
  $('#ziel-vor').addEventListener('click', () => { zielStart.setDate(zielStart.getDate() + 7); zeigeZiele(); });

  // Alle Plätze einer Woche zur Auswahl. Belegte zeigen, was dort steht: Antippen tauscht die beiden.
  function zeigeZiele() {
    const t = L.wochenTage(zielStart), heuteIso = L.isoDatum(new Date());
    $('#ziel-titel').textContent = `${fmtTag(t[0])} – ${fmtTag(t[6])}`;
    $('#ziel-tage').replaceChildren(...t.map(d => {
      const iso = L.isoDatum(d);
      return el('div', { class: 'ziel-tag' + (iso === heuteIso ? ' heute' : '') },
        el('div', { class: 'ziel-tagname' }, el('strong', { text: TAGNAMEN[d.getDay()] }), el('span', { class: 'leise', text: fmt(d) })),
        el('div', { class: 'ziel-plaetze' }, zielMahlzeitenAm(d).map(([key, label]) => {
          const hier = iso === imPlatz.iso && key === imPlatz.key;
          const dort = (daten.plan[iso] || {})[key];
          return el('button', { type: 'button', class: 'ziel' + (hier ? ' hier' : dort != null ? ' belegt' : ''), disabled: hier,
            'aria-label': `${TAGNAMEN[d.getDay()]} ${fmt(d)} ${label}` + (hier ? ' (hier steht es jetzt)' : dort != null ? `, tauschen mit ${anzeigeName(dort)}` : ', frei'),
            onclick: () => verschieben(iso, key) },
          el('small', { text: label }),
          el('span', { text: hier ? 'hier' : dort != null ? '⇄ ' + anzeigeName(dort) : 'frei' }));
        })));
    }));
  }

  function verschieben(iso, key) {
    const von = imPlatz;
    const r = L.platzVerschieben(daten, { iso: von.iso, key: von.key }, { iso, key }, { wochenbeginn: WOCHENBEGINN });
    $('#platz-dialog').close();
    if (!r) return;
    const name = anzeigeName(r.verschoben);
    const kVon = L.isoDatum(wocheVon(new Date(von.iso + 'T00:00'))), kNach = L.isoDatum(wocheVon(new Date(iso + 'T00:00')));
    const nach = tagText(iso) + (key === 'abend' ? '' : ' ' + mahlzeitName(key));
    merken(kVon, { art: 'umgeplant', artikel: name, tag: tagText(von.iso), nach });
    if (kNach !== kVon) merken(kNach, { art: 'umgeplant', artikel: name, tag: tagText(von.iso), nach });
    if (r.getauscht != null && kNach !== kVon) {
      const anderes = anzeigeName(r.getauscht);
      merken(kNach, { art: 'umgeplant', artikel: anderes, tag: tagText(iso), nach: tagText(von.iso) });
      merken(kVon, { art: 'umgeplant', artikel: anderes, tag: tagText(iso), nach: tagText(von.iso) });
    }
    speichern(); zeigeWoche();
    let text = `${name} steht jetzt am ${nach}` + (r.getauscht != null ? `, ${anzeigeName(r.getauscht)} am ${tagText(von.iso)}` : '');
    if (kNach !== kVon && gericht(r.verschoben)) text += r.schonImHaus.length
      ? ` · schon gekauft: ${r.schonImHaus.join(', ')}` : ' · Zutaten sind mit in die andere Einkaufswoche gewandert';
    hinweis(text);
  }

  $('#platz-einkauf').addEventListener('click', () => {
    const { iso, key } = imPlatz;
    $('#platz-dialog').close();
    einkaufFragen(iso, key);
  });

  $('#platz-loeschen').addEventListener('click', () => {
    const { iso, key, wert } = imPlatz, g = gericht(wert);
    const weg = new Set((daten.ohne || {})[iso + '|' + key] || []);
    const n = g ? kaufbar(g).filter(z => !weg.has(z.id)).length : 0;
    $('#platz-loeschen-text').textContent = n
      ? `Für ${anzeigeName(wert)} ${n === 1 ? 'steht 1 Zutat' : `stehen ${n} Zutaten`} auf der Einkaufsliste. Was soll damit passieren? Was ihr selbst eingetragen habt, bleibt in jedem Fall.`
      : 'Auf der Einkaufsliste ändert sich nichts.';
    $('#platz-loeschen-ja').textContent = n ? 'Löschen und Zutaten von der Liste nehmen' : 'Ja, löschen';
    $('#platz-loeschen-behalten').hidden = !n;
    $('#platz-wahl').hidden = true;
    $('#platz-loeschen-frage').hidden = false;
  });
  $('#platz-loeschen-ja').addEventListener('click', () => {
    const { iso, key, wert } = imPlatz;
    $('#platz-dialog').close();
    setzePlan(iso, key, '');
    zeigeWoche();
    hinweis(`${anzeigeName(wert)} gelöscht` + (gericht(wert) ? ', Zutaten sind von der Liste' : ''));
  });
  // Löschen, Einkaufsliste bleibt: offene Zutaten werden zu eigenen Artikeln („für Partysuppe“).
  $('#platz-loeschen-behalten').addEventListener('click', () => {
    const { iso, key, wert } = imPlatz;
    $('#platz-dialog').close();
    L.zutatenBehalten(daten, iso, key, { wochenbeginn: WOCHENBEGINN, standard: STANDARDLISTE, idBasis: neueId() });
    setzePlan(iso, key, '', true);
    zeigeWoche();
    hinweis(`${anzeigeName(wert)} gelöscht, die Einkaufsliste bleibt so`);
  });
  $('#platz-dialog').addEventListener('close', () => { imPlatz = null; });

  // Verlauf der Einkaufswoche, zu der ein Datum gehört (Fr–Do)
  const wer = () => Familie.ich();
  const merken = (k, eintrag) => L.verlaufEintragen(daten, k, { wer: wer(), ...eintrag });
  const tagText = iso => { const d = new Date(iso + 'T00:00'); return TAGNAMEN[d.getDay()] + ' ' + fmt(d); };

  function setzePlan(iso, key, id, behalten) {
    // Nur Rezepte bringen Zutaten auf die Liste; Freitext ("Essen bei Oma") nicht.
    const vorher = (daten.plan[iso] || {})[key];
    const alt = vorher && gericht(vorher), neu = id && gericht(id);
    const k = L.isoDatum(wocheVon(new Date(iso + 'T00:00')));
    if (alt && alt !== neu) merken(k, { art: 'ungeplant', artikel: alt.name, tag: tagText(iso), ...(behalten ? { behalten: true } : {}) });
    if (neu && alt !== neu) merken(k, { art: 'geplant', artikel: neu.name, tag: tagText(iso) });
    // Alter Eintrag raus: Auswahl „nicht kaufen“ weg, Haken für nicht mehr gebrauchte Zutaten weg.
    if (vorher != null && vorher !== id) L.platzLoeschen(daten, iso, key, { wochenbeginn: WOCHENBEGINN });
    if (id) { const e = daten.plan[iso] || (daten.plan[iso] = {}); e[key] = id; }
    speichern();
  }

  // Nachfrage beim Planen: Welche Zutaten müssen gekauft werden? Was schon im Haus ist, abwählen.
  // Gespeichert pro Platz in daten.ohne {"YYYY-MM-DD|abend": [zutatIds]}, gilt für alle Handys.
  const kaufbar = g => (g.zutaten || []).filter(z => !L.istGrundvorrat(z.name));
  let imEinkaufDialog = null;
  function einkaufFragen(iso, key) {
    const g = gericht((daten.plan[iso] || {})[key]);
    if (!g || !kaufbar(g).length) return;
    const platz = iso + '|' + key;
    const weg = new Set((daten.ohne || {})[platz] || []);
    imEinkaufDialog = { platz, g };
    $('#einkauf-dialog-titel').textContent = g.name;
    $('#einkauf-dialog-tag').textContent = tagText(iso) + ', ' + (MAHLZEITEN.find(([k]) => k === key) || [, key])[1];
    $('#einkauf-zutaten').replaceChildren(...kaufbar(g).map(z => el('label', { class: 'zutat-wahl' },
      el('input', { type: 'checkbox', value: z.id, checked: !weg.has(z.id) }),
      el('span', { text: L.zutatSchreiben(z) }))));
    $('#einkauf-dialog').returnValue = '';
    $('#einkauf-dialog').showModal();
    $('#einkauf-dialog').scrollTop = 0;
  }
  $('#einkauf-alle').addEventListener('click', () => $('#einkauf-zutaten').querySelectorAll('input').forEach(i => { i.checked = true; }));
  $('#einkauf-keine').addEventListener('click', () => $('#einkauf-zutaten').querySelectorAll('input').forEach(i => { i.checked = false; }));
  $('#einkauf-dialog').addEventListener('close', () => {
    const d = imEinkaufDialog; imEinkaufDialog = null;
    if (!d || $('#einkauf-dialog').returnValue !== 'ok') return;   // Schließen ohne Bestätigen: nichts ändern
    const weg = [...$('#einkauf-zutaten').querySelectorAll('input')].filter(i => !i.checked).map(i => i.value);
    daten.ohne = daten.ohne || {};
    if (weg.length) daten.ohne[d.platz] = weg; else delete daten.ohne[d.platz];
    speichern(); zeigeAktuell();
    const n = kaufbar(d.g).length - weg.length;
    hinweis(n ? `${n} von ${kaufbar(d.g).length} Zutaten auf der Einkaufsliste` : 'Nichts auf die Einkaufsliste');
  });

  function plaetzeDerWoche() {
    return tage().flatMap(d => mahlzeitenAm(d).map(([key]) => [L.isoDatum(d), key]));
  }

  $('#vorschlag').addEventListener('click', () => {
    const alle = plaetzeDerWoche();
    // Vorschläge nur fürs Abendessen; Mittag am Wochenende wählt ihr selbst.
    const leer = alle.filter(([iso, key]) => key === 'abend' && !(daten.plan[iso] || {})[key]);
    const belegt = alle.map(([iso, key]) => (daten.plan[iso] || {})[key]);
    const vorschlag = L.vorschlagen(leer.map(p => p.join('|')), belegt, daten.gerichte);
    for (const [platz, id] of Object.entries(vorschlag)) { const [iso, key] = platz.split('|'); setzePlan(iso, key, id); }
    zeigeWoche();
  });

  // Schalter "Nachmittag planen": an/aus für alle Handys. Ausgeschaltet bleiben geplante Snacks gespeichert,
  // werden aber nicht angezeigt und kommen nicht auf die Einkaufsliste.
  $('#nachmittag-schalter').addEventListener('change', e => {
    if (e.target.checked) daten.nachmittag = true; else delete daten.nachmittag;
    speichern(); zeigeAktuell();
  });

  $('#woche-leeren').addEventListener('click', () => {
    if (!confirm('Alle Gerichte dieser Woche entfernen?')) return;
    tage().forEach(d => delete daten.plan[L.isoDatum(d)]);
    merken(woche(), { art: 'geleert', artikel: '' });
    speichern(); zeigeWoche();
  });

  $('#woche-zurueck').addEventListener('click', () => { start.setDate(start.getDate() - 7); zeigeAktuell(); });
  $('#woche-vor').addEventListener('click', () => { start.setDate(start.getDate() + 7); zeigeAktuell(); });

  // ---------- Einkauf ----------
  function einkaufWoche(k = woche()) {
    const e = daten.einkauf[k] || (daten.einkauf[k] = { abgehakt: {}, extra: [] });
    e.abgehakt = e.abgehakt || {}; e.extra = e.extra || [];
    return e;
  }

  // Alles, was in Woche k neu dazukommt: Zutaten aus dem Plan und selbst eingetragene Artikel.
  function eigenePosten(k) {
    const s0 = new Date(k + 'T00:00');
    const plaetze = L.wochenTage(s0).flatMap(d => mahlzeitenAm(d).map(([key]) =>
      ({ platz: L.isoDatum(d) + '|' + key, id: (daten.plan[L.isoDatum(d)] || {})[key] }))).filter(p => p.id);
    const auswahl = L.planMitAuswahl(plaetze, daten.gerichte, daten.ohne || {});
    const extra = ((daten.einkauf[k] || {}).extra || []).map(x => ({ ...x, gerichte: x.fuer ? [x.fuer] : [], extra: true }));
    return [...L.aenderungenAnwenden(L.einkaufslisteBilden(auswahl.ids, auswahl.gerichte), (daten.einkauf[k] || {}).geaendert), ...extra];
  }

  function wochenBis(k) {
    const ab = daten.uebertragAb;
    if (!ab || k <= ab) return [k];
    const d = new Date(ab + 'T00:00'), liste = [];
    while (L.isoDatum(d) < k) { liste.push(L.isoDatum(d)); d.setDate(d.getDate() + 7); }
    return [...liste, k];
  }

  const listeVon = p => L.listeBestimmen(p, (daten.einkauf[p.herkunft] || {}).listen, daten.zuordnung, STANDARDLISTE);

  function postenDerWoche() {
    return L.einkaufMitUebertrag(wochenBis(woche()), eigenePosten, k => (daten.einkauf[k] || {}).abgehakt)
      .map(p => ({ ...p, liste: listeVon(p), gang: L.gangRaten(p.name, p.kategorie, daten.gaenge.zuordnung) }));
  }

  // Sortiert nach Gang im Laden (Weg vom Eingang zur Kasse), im Gang nach Name.
  const sortieren = liste => L.nachGaengen(liste, daten.gaenge.reihenfolge);

  // Verlauf dieser Einkaufswoche: wer hat was dazu getan, abgehakt oder runtergenommen
  function zeigeVerlauf() {
    const tage = L.verlaufNachTagen((daten.einkauf[woche()] || {}).verlauf);
    const box = $('#verlauf');
    const offen = box.open;
    box.replaceChildren(
      el('summary', {}, 'Verlauf dieser Woche', el('span', { class: 'leise', text: tage.length ? ` · ${tage.reduce((n, [, l]) => n + l.length, 0)}` : '' })),
      ...(tage.length ? tage.map(([iso, liste]) => el('div', { class: 'verlauf-tag' },
        el('h4', { text: iso === L.isoDatum(new Date()) ? 'Heute' : tagText(iso) }),
        el('ul', {}, liste.map(v => el('li', { class: 'verlauf-' + v.art },
          el('time', { text: new Date(v.zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) }),
          el('span', { text: L.verlaufText(v, listenName) })))))) :
        [el('p', { class: 'leise', text: 'Noch nichts passiert. Ab jetzt steht hier, wer etwas auf die Liste setzt, abhakt oder runternimmt.' })])
    );
    box.open = offen;
  }

  function zeigeEinkauf() {
    zeigeVerlauf();
    const t = tage();
    $('#einkauf-titel').replaceChildren(el('div', { text: 'Einkauf ' + fmtTag(t[0]) }),
      el('small', { class: 'leise', text: `für ${fmtTag(t[0])} – ${fmtTag(t[6])}` }));
    const ew = einkaufWoche();
    const alle = postenDerWoche();
    const offenIn = id => alle.filter(p => p.liste === id && !ew.abgehakt[p.pid]).length;
    $('#listen').replaceChildren(...LISTEN.map(([id, name]) => {
      const n = offenIn(id);
      return el('button', { class: 'liste-chip', 'aria-pressed': String(id === aktuelleListe), onclick: () => { aktuelleListe = id; zeigeEinkauf(); } },
        name, n ? el('span', { class: 'anzahl', text: String(n) }) : null);
    }));
    $('#extra-eingabe').placeholder = aktuelleListe === STANDARDLISTE ? 'Noch etwas, z. B. 1 Pck Kaffee' : `Auf ${listenName(aktuelleListe)}, z. B. Zahnpasta`;
    const posten = sortieren(alle.filter(p => p.liste === aktuelleListe));
    if (!posten.length) {
      $('#einkaufsliste').replaceChildren(el('p', { class: 'karte leise', text: aktuelleListe === STANDARDLISTE
        ? 'Noch nichts geplant. Wähle im Reiter „Woche“ Gerichte aus, dann erscheint hier automatisch die Einkaufsliste.'
        : `Auf ${listenName(aktuelleListe)} steht nichts. Trag oben etwas ein oder drück auf einer anderen Liste lange auf einen Artikel, um ihn hierher zu verschieben.` }));
      return;
    }
    const gruppen = new Map();
    for (const p of posten) {
      if (erledigteAusblenden && ew.abgehakt[p.pid]) continue;
      if (!gruppen.has(p.gang)) gruppen.set(p.gang, []);
      gruppen.get(p.gang).push(p);
    }
    const offen = posten.filter(p => !ew.abgehakt[p.pid]).length;
    $('#einkaufsliste').replaceChildren(
      el('p', { class: 'leise zaehler', text: `${offen} von ${posten.length} offen · lange drücken zum Ändern` }),
      ...[...gruppen].map(([gang, liste]) => el('div', { class: 'karte gruppe' },
        el('h3', { text: L.gangName(gang) }),
        liste.map(p => {
          const herkunft = p.herkunft !== woche() ? 'noch offen vom Einkauf ' + fmtTag(new Date(p.herkunft + 'T00:00')) : '';
          // Übernommene Artikel bekommen nur ein kleines ↻ hinter dem Namen statt eines Satzes.
          const info = p.gerichte.join(', ');
          return langDruecken(el('label', { class: 'posten' + (ew.abgehakt[p.pid] ? ' erledigt' : '') + (herkunft ? ' uebertrag' : '') },
            el('input', { type: 'checkbox', checked: !!ew.abgehakt[p.pid], onchange: e => {
              if (e.target.checked) ew.abgehakt[p.pid] = true; else delete ew.abgehakt[p.pid];
              merken(woche(), { art: e.target.checked ? 'abgehakt' : 'offen', artikel: L.zutatSchreiben(p), liste: p.liste });
              speichern(); zeigeEinkauf();
            } }),
            el('span', { class: 'postentext' },
              el('span', {}, L.zutatSchreiben(p),
                herkunft ? el('span', { class: 'uebertrag-zeichen', title: herkunft, 'aria-label': herkunft, text: '↻' }) : null),
              info ? el('small', { class: 'leise', text: info }) : null),
            el('button', { class: 'verschieben', 'aria-label': 'Andere Liste oder anderer Gang', text: '⇄', onclick: e => { e.preventDefault(); verschiebenFragen(p); } }),
            p.extra && !herkunft ? el('button', { class: 'entfernen', 'aria-label': 'Entfernen', text: '×', onclick: e => {
              e.preventDefault();
              ew.extra = ew.extra.filter(x => x.schluessel !== p.schluessel);
              merken(woche(), { art: 'entfernt', artikel: L.zutatSchreiben(p), liste: p.liste });
              delete ew.abgehakt[p.pid]; speichern(); zeigeEinkauf();
            } }) : null
          ), () => aendernFragen(p));
        })
      ))
    );
  }

  const listenName = id => (LISTEN.find(([i]) => i === id) || [, id])[1];

  // Verschieben merkt sich die Liste pro Zutat: beim nächsten Mal landet sie gleich dort.
  let zuVerschieben = null;
  function verschiebenFragen(p) {
    zuVerschieben = p;
    $('#liste-dialog-titel').textContent = `„${p.name}“`;
    $('#liste-auswahl').replaceChildren(...LISTEN.map(([id, name]) => el('button', {
      class: 'knopf' + (id === p.liste ? '' : ' zweit'), value: 'liste:' + id, text: name
    })));
    $('#liste-immer').checked = !!daten.zuordnung[L.namensSchluessel(p.name)];
    $('#gang-auswahl').replaceChildren(...L.gangReihenfolge(daten.gaenge.reihenfolge).map(id => el('button', {
      class: 'knopf' + (id === p.gang ? '' : ' zweit'), value: 'gang:' + id, text: L.gangName(id)
    })));
    $('#liste-dialog').returnValue = '';
    $('#liste-dialog').showModal();
  }
  $('#liste-dialog').addEventListener('close', () => {
    const wahl = $('#liste-dialog').returnValue, p = zuVerschieben;
    zuVerschieben = null;
    if (p && wahl.startsWith('gang:')) {
      const gang = wahl.slice(5), k = L.namensSchluessel(p.name);
      if (gang === p.gang) return;
      // Nur merken, was vom Vorschlag abweicht; zurück auf den Vorschlag = Zuordnung löschen.
      delete daten.gaenge.zuordnung[k];
      if (L.gangRaten(p.name, p.kategorie, {}) !== gang) daten.gaenge.zuordnung[k] = gang;
      speichern(); zeigeEinkauf();
      hinweis(`Steht jetzt bei ${L.gangName(gang)}`);
      return;
    }
    if (p && wahl.startsWith('liste:')) aufListeVerschieben(p, wahl.slice(6), $('#liste-immer').checked);
  });

  // Eintrag auf eine andere Liste legen (z. B. LIDL → Edeka). Standard: nur diese Woche.
  // "immer" merkt sich die Liste für den Artikel, dann landet er auch künftig gleich dort.
  function aufListeVerschieben(p, ziel, immer) {
    if (!p || !LISTEN.some(([id]) => id === ziel)) return;
    const k = L.namensSchluessel(p.name), ew = einkaufWoche(p.herkunft);
    const warGemerkt = !!daten.zuordnung[k];
    if (ziel === p.liste && immer === warGemerkt) return;
    if (immer) {
      if (ziel === STANDARDLISTE) delete daten.zuordnung[k]; else daten.zuordnung[k] = ziel;
    } else if (warGemerkt && daten.zuordnung[k] === p.liste) {
      // Häkchen weg genommen: Artikel soll künftig wieder auf die Standardliste.
      delete daten.zuordnung[k];
    }
    if (p.extra) {
      const x = ew.extra.find(x => x.id === p.id);
      if (x) x.liste = ziel;
    } else {
      ew.listen = ew.listen || {};
      delete ew.listen[p.schluessel];
      if ((daten.zuordnung[k] || STANDARDLISTE) !== ziel) ew.listen[p.schluessel] = ziel;
      if (!Object.keys(ew.listen).length) delete ew.listen;
    }
    if (ziel !== p.liste) merken(woche(), { art: 'verschoben', artikel: L.zutatSchreiben(p), von: p.liste, liste: ziel, ...(immer ? {} : { nurWoche: true }) });
    speichern(); zeigeEinkauf();
    hinweis(ziel === p.liste ? (immer ? `Kommt künftig immer auf ${listenName(ziel)}` : 'Gemerkte Liste entfernt')
      : `Auf ${listenName(ziel)} verschoben` + (immer ? ' (merkt sich die App)' : ''));
  }

  function extraEintragen(text) {
    const z = L.zutatLesen(text);
    if (!z) return;
    const id = neueId();
    einkaufWoche().extra.push({ id, ...z, schluessel: 'extra|' + id, liste: aktuelleListe });
    merken(woche(), { art: 'dazu', artikel: L.zutatSchreiben(z), liste: aktuelleListe });
    $('#extra-eingabe').value = '';
    zeigeVorschlaege($('#extra-eingabe'), $('#vorschlaege'));
    speichern(); zeigeEinkauf();
  }
  $('#extra-form').addEventListener('submit', e => { e.preventDefault(); extraEintragen($('#extra-eingabe').value); });

  // ---------- Vorschläge beim Tippen ----------
  // Aus allem, was schon mal auf einer Liste stand, aus Rezepten und Vorrat. Ein Tipp übernimmt den Namen,
  // damit Artikel immer gleich heißen. Die Tastatur bleibt dabei offen (pointerdown ohne Fokuswechsel).
  let quellen = null;
  const vorschlagsQuellen = () => quellen || (quellen = L.vorschlagsQuellen(daten, Familie.laden('familie.vorrat.v1', null)));
  function zeigeVorschlaege(eingabe, box, beiWahl) {
    const liste = eingabe.value.trim() ? L.vorschlaegeFinden(eingabe.value, vorschlagsQuellen(), 8) : [];
    box.hidden = !liste.length;
    box.replaceChildren(...liste.map(v => el('button', {
      type: 'button', class: 'vorschlag-chip', text: v.name, 'aria-label': 'Vorschlag ' + v.text,
      onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(),
      onclick: () => {
        if (beiWahl) beiWahl(v.text);
        else { eingabe.value = v.text; zeigeVorschlaege(eingabe, box, beiWahl); }
        eingabe.focus();
      }
    })));
  }
  $('#extra-eingabe').addEventListener('input', e => zeigeVorschlaege(e.target, $('#vorschlaege'), extraEintragen));
  $('#extra-eingabe').addEventListener('focus', () => { quellen = null; });
  $('#extra-eingabe').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; zeigeVorschlaege(e.target, $('#vorschlaege')); } });
  $('#aendern-eingabe').addEventListener('input', e => zeigeVorschlaege(e.target, $('#aendern-vorschlaege')));

  // ---------- Eintrag ändern (lange drücken) ----------
  // Lange drücken (ca. ½ s) auf eine Zeile öffnet "Eintrag ändern". iPhone: kein Text-Markieren/Menü
  // (CSS), Android/Samsung: contextmenu wird abgefangen. Der Klick nach dem Loslassen wird geschluckt,
  // damit kein Haken gesetzt wird und im Dialog nichts aus Versehen angetippt wird.
  let klickSchluckenBis = 0;
  document.addEventListener('click', e => {
    if (Date.now() < klickSchluckenBis) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  function langDruecken(zeile, fn, ausser) {
    let timer = null, scharf = false, x = 0, y = 0;
    const ab = () => { clearTimeout(timer); timer = null; scharf = false; zeile.classList.remove('gedrueckt'); };
    const ausloesen = () => {
      ab();
      klickSchluckenBis = Date.now() + 600;
      fn();
    };
    zeile.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      if (ausser && e.target.closest(ausser)) { ab(); return; }
      ab(); x = e.clientX; y = e.clientY;
      timer = setTimeout(() => {
        timer = null; scharf = true; zeile.classList.add('gedrueckt');
        if (navigator.vibrate) navigator.vibrate(12);
      }, 450);
    });
    zeile.addEventListener('pointermove', e => {
      if (timer && Math.hypot(e.clientX - x, e.clientY - y) > 10) ab();
    });
    // Geöffnet wird beim Loslassen: dann darf das iPhone die Tastatur fürs Textfeld zeigen.
    zeile.addEventListener('pointerup', () => { if (scharf) ausloesen(); else ab(); });
    zeile.addEventListener('pointercancel', () => { if (scharf) ausloesen(); else ab(); });
    zeile.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (ausser && e.target.closest(ausser)) return;
      if (!$('#aendern-dialog').open && !$('#platz-dialog').open) { if (scharf || !timer) ausloesen(); }
    });
    return zeile;
  }

  let zuAendern = null, aendernZiel = null;
  function aendernFragen(p) {
    if ($('#aendern-dialog').open) return;
    zuAendern = p;
    const text = L.zutatSchreiben(p);
    const info = [p.extra ? '' : 'aus dem Wochenplan (' + p.gerichte.join(', ') + ')',
      p.herkunft !== woche() ? 'noch offen vom Einkauf ' + fmtTag(new Date(p.herkunft + 'T00:00')) : ''].filter(Boolean).join(' · ');
    $('#aendern-info').textContent = ('Steht auf ' + listenName(p.liste) + (info ? ', ' + info : '') + '.').replace(/\.\.$/, '.');
    $('#aendern-weg').textContent = p.extra ? 'Löschen' : 'Diese Woche nicht kaufen';
    $('#aendern-listen').replaceChildren(...LISTEN.map(([id, name]) => el('button', {
      type: 'button', class: 'liste-chip', 'aria-pressed': String(id === p.liste), text: name,
      onclick: e => { aendernZiel = id; $('#aendern-listen').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); }
    })));
    aendernZiel = p.liste;
    $('#aendern-immer').checked = !!daten.zuordnung[L.namensSchluessel(p.name)];
    const eingabe = $('#aendern-eingabe');
    eingabe.value = text;
    zeigeVorschlaege(eingabe, $('#aendern-vorschlaege'));
    $('#aendern-vorschlaege').hidden = true;
    $('#aendern-dialog').returnValue = '';
    quellen = null;
    $('#aendern-dialog').showModal();
    eingabe.focus();
  }
  $('#aendern-eingabe').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('#aendern-dialog').close('ok'); }
  });
  $('#aendern-dialog').addEventListener('close', () => {
    const p = zuAendern, wahl = $('#aendern-dialog').returnValue;
    zuAendern = null;
    if (!p || (wahl !== 'ok' && wahl !== 'weg')) return;
    const ew = einkaufWoche(p.herkunft), alt = L.zutatSchreiben(p);
    const z = wahl === 'ok' ? L.zutatLesen($('#aendern-eingabe').value) : null;
    // Liste gewechselt (oder "immer" umgestellt)? Das geht unabhängig vom Text.
    if (wahl === 'ok') aufListeVerschieben(p, aendernZiel, $('#aendern-immer').checked);
    if (wahl === 'ok' && (!z || L.zutatSchreiben(z) === alt)) return;
    if (p.extra) {
      if (wahl === 'weg') ew.extra = ew.extra.filter(x => x.id !== p.id);
      else Object.assign(ew.extra.find(x => x.id === p.id) || {}, { menge: z.menge, einheit: z.einheit, name: z.name, kategorie: z.kategorie });
    } else {
      // "aus" = Text vom Rezept ohne Änderung, damit eine spätere Planänderung wieder gilt.
      const vorher = (ew.geaendert || {})[p.schluessel];
      const aus = p.geaendert && vorher ? vorher.aus : alt;
      ew.geaendert = ew.geaendert || {};
      ew.geaendert[p.schluessel] = wahl === 'weg' ? { aus, weg: true }
        : { aus, menge: z.menge, einheit: z.einheit, name: z.name, kategorie: z.kategorie };
    }
    if (wahl === 'weg') {
      delete einkaufWoche().abgehakt[p.pid];
      merken(woche(), { art: 'entfernt', artikel: alt, liste: p.liste });
      hinweis(p.extra ? `„${alt}“ gelöscht` : `„${alt}“ diese Woche nicht kaufen`);
    } else {
      merken(woche(), { art: 'geaendert', artikel: L.zutatSchreiben(z), vorher: alt, liste: p.liste });
      hinweis('Geändert');
    }
    speichern(); zeigeEinkauf();
  });

  // Reihenfolge der Gänge an die eigene Filiale anpassen
  function zeigeGaenge() {
    const r = L.gangReihenfolge(daten.gaenge.reihenfolge);
    const tauschen = (i, j) => {
      [r[i], r[j]] = [r[j], r[i]];
      daten.gaenge.reihenfolge = r.slice();
      speichern(); zeigeGaenge(); zeigeEinkauf();
    };
    $('#gaenge-liste').replaceChildren(...r.map((id, i) => el('li', { class: 'gang-zeile' },
      el('span', { class: 'gang-nr', text: String(i + 1) }),
      el('span', { class: 'gang-name', text: L.gangName(id) }),
      el('button', { type: 'button', class: 'gang-pfeil', 'aria-label': L.gangName(id) + ' nach oben', disabled: i === 0, text: '↑', onclick: () => tauschen(i, i - 1) }),
      el('button', { type: 'button', class: 'gang-pfeil', 'aria-label': L.gangName(id) + ' nach unten', disabled: i === r.length - 1, text: '↓', onclick: () => tauschen(i, i + 1) })
    )));
  }
  $('#gaenge-sortieren').addEventListener('click', () => { zeigeGaenge(); $('#gaenge-dialog').showModal(); });
  $('#gaenge-standard').addEventListener('click', () => {
    daten.gaenge.reihenfolge = [];
    speichern(); zeigeGaenge(); zeigeEinkauf();
  });

  $('#erledigte-ausblenden').addEventListener('click', e => {
    erledigteAusblenden = !erledigteAusblenden;
    e.target.textContent = erledigteAusblenden ? 'Erledigte zeigen' : 'Erledigte ausblenden';
    zeigeEinkauf();
  });

  $('#einkauf-zurueck').addEventListener('click', () => { start.setDate(start.getDate() - 7); zeigeAktuell(); });
  $('#einkauf-vor').addEventListener('click', () => { start.setDate(start.getDate() + 7); zeigeAktuell(); });

  $('#teilen').addEventListener('click', async () => {
    const ew = einkaufWoche();
    const offen = sortieren(postenDerWoche().filter(p => p.liste === aktuelleListe && !ew.abgehakt[p.pid]));
    const text = L.listeAlsText(`${listenName(aktuelleListe)} · Einkauf ${fmtTag(tage()[0])}`, offen);
    try {
      if (navigator.share) await navigator.share({ title: 'Einkaufsliste ' + listenName(aktuelleListe), text });
      else { await navigator.clipboard.writeText(text); hinweis('Liste kopiert'); }
    } catch (err) { if (err.name !== 'AbortError') hinweis('Teilen hat nicht geklappt'); }
  });

  // ---------- Statistik ----------
  // Gekauft = abgehakt. Pro Einkaufswoche (Fr–Do) mit Übertrag, so wie die Liste damals aussah.
  const ZEITRAEUME = [[4, '4 Wochen'], [13, '3 Monate'], [52, '1 Jahr'], [0, 'Alles']];
  let zeitraum = 13;

  function gekauftIn(k) {
    const hak = (daten.einkauf[k] || {}).abgehakt || {};
    return L.einkaufMitUebertrag(wochenBis(k), eigenePosten, w => (daten.einkauf[w] || {}).abgehakt)
      .filter(p => hak[p.pid]).map(p => ({ ...p, liste: listeVon(p) }));
  }

  function statistikWochen() {
    const bis = L.isoDatum(wocheVon(new Date()));
    const keys = Object.keys(daten.einkauf || {}).filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && k <= bis).sort();
    if (!keys.length) return [];
    const d = new Date(keys[0] + 'T00:00'), liste = [];
    while (L.isoDatum(d) <= bis) { liste.push(L.isoDatum(d)); d.setDate(d.getDate() + 7); }
    return zeitraum ? liste.slice(-zeitraum) : liste;
  }

  // Waagerechte Balken: Name links, Balken, Zahl rechts. Eine Farbe, die Länge trägt die Aussage.
  function balkenListe(eintraege, text = x => x.name, wert = x => String(x.anzahl)) {
    const max = Math.max(1, ...eintraege.map(x => x.anzahl));
    return el('ul', { class: 'balken-liste' }, eintraege.map(x => el('li', {},
      el('span', { class: 'balken-name', text: text(x) }),
      el('span', { class: 'balken-spur' }, el('span', { class: 'balken', style: `width:${Math.max(2, x.anzahl / max * 100)}%` })),
      el('span', { class: 'balken-wert', text: wert(x) }))));
  }

  // Senkrechte Säulen (pro Woche, pro Wochentag), Zahl über der Säule, Beschriftung darunter.
  function saeulen(eintraege, beschriftung, titel) {
    const max = Math.max(1, ...eintraege.map(x => x.anzahl));
    return el('div', { class: 'saeulen', role: 'list' }, eintraege.map(x => el('div', { class: 'saeule', role: 'listitem', title: titel(x), 'aria-label': titel(x) },
      el('span', { class: 'saeule-wert', text: x.anzahl ? String(x.anzahl) : '' }),
      el('span', { class: 'saeule-spur' }, el('span', { class: 'balken', style: `height:${x.anzahl ? Math.max(3, x.anzahl / max * 100) : 0}%` })),
      el('span', { class: 'saeule-name', text: beschriftung(x) }))));
  }

  const kachel = (zahl, text) => el('div', { class: 'kennzahl' }, el('strong', { text: String(zahl) }), el('span', { class: 'leise', text }));
  const block = (titel, info, ...inhalt) => el('div', { class: 'karte statistik-block' },
    el('h3', { text: titel }), info ? el('p', { class: 'leise klein', text: info }) : null, ...inhalt);

  function zeigeStatistik() {
    $('#statistik-wahl').replaceChildren(...ZEITRAEUME.map(([n, name]) => el('button', {
      class: 'liste-chip', 'aria-pressed': String(n === zeitraum), onclick: () => { zeitraum = n; zeigeStatistik(); }
    }, name)));
    const wochen = statistikWochen();
    const s = L.einkaufsStatistik(wochen.map(k => ({ woche: k, gekauft: gekauftIn(k), verlauf: (daten.einkauf[k] || {}).verlauf })));
    const datum = k => new Date(k + 'T00:00');
    $('#statistik-zeitraum').textContent = wochen.length
      ? `${wochen.length} ${wochen.length === 1 ? 'Einkaufswoche' : 'Einkaufswochen'} · seit ${fmtTag(datum(wochen[0]))}` : '';
    if (!s.summe) {
      $('#statistik').replaceChildren(el('p', { class: 'karte leise', text: 'Noch nichts eingekauft. Sobald ihr auf der Einkaufsliste etwas abhakt, erscheint es hier.' }));
      return;
    }
    const nWochen = s.wochen.length;
    $('#statistik').replaceChildren(
      el('div', { class: 'kennzahlen' },
        kachel(s.summe, 'Artikel gekauft'),
        kachel(s.schnitt, 'pro Einkaufswoche'),
        kachel(s.selbst, 'selbst eingetragen')),
      block('Artikel pro Woche', `Woche ab Freitag · ${s.ausRezepten} aus Rezepten, ${s.selbst} selbst eingetragen`,
        el('div', { class: 'saeulen-rahmen' }, saeulen(s.wochen, w => fmt(datum(w.woche)),
          w => `Einkauf ${fmtTag(datum(w.woche))}: ${w.anzahl} Artikel`))),
      block('Nach Geschäft', null, balkenListe(s.listen, x => listenName(x.liste))),
      block('Am häufigsten gekauft', `In wie vielen der ${nWochen} Wochen der Artikel dabei war`,
        balkenListe(s.artikel, x => x.name + (x.liste && x.liste !== STANDARDLISTE ? ' · ' + listenName(x.liste) : ''), x => `${x.anzahl}×`)),
      s.gerichte.length ? block('Dafür eingekauft', 'Gerichte, deren Zutaten gekauft wurden (Wochen)',
        balkenListe(s.gerichte, x => x.name, x => `${x.anzahl}×`)) : null,
      (s.eintragen.length || s.abhaken.length) ? block('Wer macht was?', s.verlaufSeit ? `Aus dem Verlauf, aufgezeichnet seit ${fmtTag(datum(s.verlaufSeit))}` : null,
        s.eintragen.length ? el('h4', { text: 'Auf die Liste gesetzt' }) : null,
        s.eintragen.length ? balkenListe(s.eintragen) : null,
        s.abhaken.length ? el('h4', { text: 'Abgehakt (eingekauft)' }) : null,
        s.abhaken.length ? balkenListe(s.abhaken) : null) : null,
      s.abhaken.length ? block('Wann wird eingekauft?', 'Abgehakte Artikel nach Wochentag',
        saeulen(s.wochentage, t => t.name, t => `${t.name}: ${t.anzahl} abgehakt`)) : null
    );
    // Neueste Woche sichtbar: bei vielen Wochen nach rechts gescrollt
    const rahmen = $('#statistik .saeulen-rahmen');
    if (rahmen) rahmen.scrollLeft = rahmen.scrollWidth;
  }

  function statistikZeigen(an) {
    ansicht = an ? 'statistik' : 'einkauf';
    document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== 'ansicht-' + ansicht; });
    window.scrollTo(0, 0);
    zeigeAktuell();
  }
  $('#statistik-oeffnen').addEventListener('click', () => statistikZeigen(true));
  $('#statistik-zurueck').addEventListener('click', () => statistikZeigen(false));

  // ---------- Gerichte ----------
  function zeigeGerichte() {
    const sortiert = daten.gerichte.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
    $('#gerichtliste').replaceChildren(...sortiert.map(g => el('button', { class: 'karte gericht', onclick: () => zeigeRezept(g) },
      el('strong', { text: g.name + (g.schnell ? ' ⚡' : '') + (g.zubereitung ? ' 📖' : '') }),
      el('small', { class: 'leise', text: g.zutaten.map(z => z.name).join(', ') || 'Keine Zutaten' }))));
  }

  // Rezept zum Lesen beim Kochen
  let imRezept = null;
  function zeigeRezept(g) {
    imRezept = g;
    const absaetze = (g.zubereitung || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
    $('#rezept-inhalt').replaceChildren(
      el('h2', { text: g.name }),
      el('p', { class: 'leise', text: [g.portionen ? g.portionen + ' Portionen' : '', g.quelle ? 'von ' + g.quelle : ''].filter(Boolean).join(' · ') || null }),
      el('h3', { text: 'Zutaten' }),
      el('ul', { class: 'zutatenliste' }, g.zutaten.map(z => el('li', { text: L.zutatSchreiben(z) }))),
      absaetze.length ? el('h3', { text: 'Zubereitung' }) : null,
      absaetze.length ? el('ol', { class: 'schritte' }, absaetze.map(t => el('li', { text: t.replace(/^\d+[.)]\s*/, '') }))) : null
    );
    const dlg = $('#rezept-dialog');
    dlg.showModal();
    dlg.scrollTop = 0; // showModal fokussiert den Knopf unten und scrollt sonst ans Ende
  }
  $('#rezept-bearbeiten').addEventListener('click', () => { $('#rezept-dialog').close(); bearbeiten(imRezept); });
  $('#rezept-schliessen').addEventListener('click', () => $('#rezept-dialog').close());

  let inBearbeitung = null;
  function bearbeiten(g) {
    inBearbeitung = g || null;
    const f = $('#gericht-form');
    $('#dialog-titel').textContent = g ? 'Gericht bearbeiten' : 'Neues Gericht';
    f.name.value = g ? g.name : '';
    f.zutaten.value = g ? g.zutaten.map(L.zutatSchreiben).join('\n') : '';
    f.schnell.checked = !!(g && g.schnell);
    f.portionen.value = g && g.portionen ? g.portionen : '';
    f.quelle.value = g && g.quelle ? g.quelle : '';
    f.zubereitung.value = g && g.zubereitung ? g.zubereitung : '';
    $('#gericht-loeschen').hidden = !g;
    $('#gericht-dialog').showModal();
  }

  $('#neues-gericht').addEventListener('click', () => bearbeiten(null));

  $('#gericht-dialog').addEventListener('close', () => {
    const wert = $('#gericht-dialog').returnValue;
    const f = $('#gericht-form');
    if (wert === 'speichern' && f.name.value.trim()) {
      const neu = {
        id: inBearbeitung ? inBearbeitung.id : neueId(),
        name: f.name.value.trim(),
        schnell: f.schnell.checked,
        zutaten: mitIds(f.zutaten.value.split('\n').map(L.zutatLesen)),
        portionen: Number(f.portionen.value) || null,
        quelle: f.quelle.value.trim(),
        zubereitung: f.zubereitung.value.trim()
      };
      daten.gerichte = daten.gerichte.filter(g => g.id !== neu.id).concat(neu);
    } else if (wert === 'loeschen' && inBearbeitung) {
      if (!confirm(`„${inBearbeitung.name}“ löschen? Es verschwindet auch aus dem Plan.`)) return;
      gerichtEntfernen(inBearbeitung.id);
    } else return;
    speichern(); zeigeGerichte();
  });

  // ---------- Export / Import ----------
  $('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `essensplan-${L.isoDatum(new Date())}.json` });
    document.body.append(a); a.click(); a.remove();
  });

  $('#import').addEventListener('change', async e => {
    const datei = e.target.files[0];
    if (!datei) return;
    try {
      const neu = JSON.parse(await datei.text());
      if (!Array.isArray(neu.gerichte) || typeof neu.plan !== 'object') throw new Error('Format');
      if (!confirm('Import ersetzt Gerichte, Plan und Einkaufslisten auf diesem Gerät. Weiter?')) return;
      daten = { version: 1, einkauf: {}, ...neu };
      beispieleEntfernen(); einkaufUmstellen(); speichern(); zeigeAktuell(); hinweis('Import fertig');
    } catch { hinweis('Die Datei ist kein gültiger Essensplan-Export'); }
    e.target.value = '';
  });

  // ---------- Navigation ----------
  let ansicht = 'woche';
  function zeigeAktuell() {
    ({ woche: zeigeWoche, einkauf: zeigeEinkauf, statistik: zeigeStatistik, gerichte: zeigeGerichte })[ansicht]();
  }
  document.querySelectorAll('.reiter button').forEach(b => b.addEventListener('click', () => {
    ansicht = b.dataset.ansicht;
    document.querySelectorAll('.reiter button').forEach(x => x.setAttribute('aria-selected', x === b));
    document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== 'ansicht-' + ansicht; });
    zeigeAktuell();
  }));

  function hinweis(text) {
    const h = el('div', { class: 'hinweis', role: 'status', text });
    document.body.append(h);
    setTimeout(() => h.remove(), 2500);
  }

  // Einfacher Kurzbefehl: öffnet essen/index.html#siri=<Text>. Eintragen, Adresse aufräumen, Liste zeigen.
  function siriAusAdresse() {
    const m = /^#siri=(.*)$/.exec(location.hash);
    if (!m) return false;
    let text = m[1];
    try { text = decodeURIComponent(text.replace(/\+/g, ' ')); } catch { /* Text so nehmen */ }
    if (/codierte url|gefragte eingabe/i.test(text)) {
      history.replaceState(null, '', location.pathname + location.search);
      hinweis('Der Kurzbefehl schickt den Platzhalter statt deiner Worte. Bitte Schritt 3 der Siri-Anleitung prüfen.');
      zeigeAktuell();
      return true;
    }
    const namen = textEintragen(text, 'link-' + Date.now().toString(36));
    speichern();
    history.replaceState(null, '', location.pathname + location.search);
    document.querySelector('.reiter button[data-ansicht="einkauf"]').click();
    hinweis(namen.length ? 'Auf der Liste: ' + namen.join(', ') : 'Nichts erkannt');
    return true;
  }
  window.addEventListener('hashchange', siriAusAdresse);
  // Direktlink von der Startseite: essen/#einkauf (optional #einkauf=dm) öffnet gleich die Einkaufsliste.
  function reiterAusAdresse() {
    const m = /^#einkauf(?:=(\w+))?$/.exec(location.hash);
    if (!m) return false;
    if (m[1] && LISTEN.some(([id]) => id === m[1])) aktuelleListe = m[1];
    document.querySelector('.reiter button[data-ansicht="einkauf"]').click();
    return true;
  }
  if (!siriAusAdresse() && !reiterAusAdresse()) zeigeAktuell();
})();
