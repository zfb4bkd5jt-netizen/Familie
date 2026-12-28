/*
 * Taschengeld & Fluchgeld für Benno: reine Logik ohne DOM.
 * Klassisches Script, stellt global `TaschengeldLogik` bereit. Key "familie.taschengeld.v1":
 *   { sonntage: [{ id: "2027-01-03", betrag, am, von }],          gezahltes Taschengeld, ein Eintrag je Sonntag oder Nachtrag
 *     fluche:   [{ id, wer, zeit, betrag, am, von }] }            am/von fehlen, solange nicht gezahlt
 * Beträge in Cent, Zeiten als ISO-Zeitpunkt. Die Sonntags-id verhindert, dass zwei Handys
 * denselben Sonntag doppelt zahlen. Offenes Taschengeld wird berechnet, nicht gespeichert.
 */
(function (global) {
  "use strict";

  var KEY = "familie.taschengeld.v1";
  var TASCHENGELD = 50;            // Cent pro Sonntag
  var FLUCHGELD = 25;              // Cent pro Fluch
  var START = "2027-01-03";        // erster Sonntag, der in der App zählt
  /* Einmalige offene Beträge von früher. Gezahlt stehen sie mit dieser id in "sonntage"; id nie ändern. */
  var NACHTRAEGE = [{ id: "nachtrag-2026-12-28", betrag: 500 }];
  var FLUCHER = ["Maike", "Matthias", "Günter", "Jemand anders"];

  function daten(d) {
    d = d && typeof d === "object" ? d : {};
    return { sonntage: Array.isArray(d.sonntage) ? d.sonntage : [], fluche: Array.isArray(d.fluche) ? d.fluche : [] };
  }

  function iso(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function summe(liste) { return liste.reduce(function (s, e) { return s + e.betrag; }, 0); }

  /* Fällige, noch nicht gezahlte Sonntage bis heute (ISO-Datum), älteste zuerst. */
  function offeneSonntage(d, heute) {
    var gezahlt = {}, aus = [], t = START.split("-").map(Number);
    d.sonntage.forEach(function (s) { gezahlt[s.id] = true; });
    for (var i = 0; ; i += 7) {
      var tag = iso(new Date(t[0], t[1] - 1, t[2] + i));
      if (tag > heute) return aus;
      if (!gezahlt[tag]) aus.push(tag);
    }
  }

  function offeneNachtraege(d) {
    return NACHTRAEGE.filter(function (n) { return !d.sonntage.some(function (s) { return s.id === n.id; }); });
  }

  function nachtragZahlen(d, am, von) {
    offeneNachtraege(d).forEach(function (n) { d.sonntage.push({ id: n.id, betrag: n.betrag, am: am, von: von }); });
  }

  /* Noch nicht gezahlte Flüche, neueste zuerst. */
  function offeneFluche(d) {
    return d.fluche.filter(function (f) { return !f.am; })
      .sort(function (a, b) { return a.zeit < b.zeit ? 1 : a.zeit > b.zeit ? -1 : 0; });
  }

  function taschengeldZahlen(d, heute, am, von) {
    offeneSonntage(d, heute).forEach(function (s) { d.sonntage.push({ id: s, betrag: TASCHENGELD, am: am, von: von }); });
  }

  function fluchgeldZahlen(d, am, von) {
    offeneFluche(d).forEach(function (f) { f.am = am; f.von = von; });
  }

  function fluchEintragen(d, wer, zeit, id) {
    var f = { id: id, wer: wer, zeit: zeit, betrag: FLUCHGELD };
    d.fluche.push(f);
    return f;
  }

  function fluchEntfernen(d, id) { d.fluche = d.fluche.filter(function (f) { return f.id !== id; }); }

  /* Alle Zahlungen, neueste zuerst: { art, am, von, betrag, eintraege }. Gemeinsam Gezahltes ist eine Zahlung. */
  function zahlungen(d) {
    var gruppen = {};
    function dazu(art, e) {
      var k = art + "|" + e.am + "|" + e.von;
      var g = gruppen[k] || (gruppen[k] = { art: art, am: e.am, von: e.von, betrag: 0, eintraege: [] });
      g.betrag += e.betrag;
      g.eintraege.push(e);
    }
    d.sonntage.forEach(function (s) { dazu(s.id.indexOf("nachtrag-") === 0 ? "nachtrag" : "taschengeld", s); });
    d.fluche.forEach(function (f) { if (f.am) dazu("fluchgeld", f); });
    return Object.keys(gruppen).map(function (k) { return gruppen[k]; })
      .sort(function (a, b) { return a.am < b.am ? 1 : a.am > b.am ? -1 : 0; });
  }

  /* Eine Zahlung zurücknehmen: Sonntag bzw. Flüche sind danach wieder offen. */
  function zahlungZuruecknehmen(d, z) {
    var ids = z.eintraege.map(function (e) { return e.id; });
    if (z.art !== "fluchgeld") d.sonntage = d.sonntage.filter(function (s) { return ids.indexOf(s.id) < 0; });
    else d.fluche.forEach(function (f) { if (ids.indexOf(f.id) >= 0) { delete f.am; delete f.von; } });
  }

  function spardose(d) { return summe(d.sonntage) + summe(d.fluche.filter(function (f) { return f.am; })); }

  function euro(cent) { return Math.floor(cent / 100) + "," + String(cent % 100).padStart(2, "0") + "\u00a0€"; }

  global.TaschengeldLogik = {
    KEY: KEY, TASCHENGELD: TASCHENGELD, FLUCHGELD: FLUCHGELD, START: START, FLUCHER: FLUCHER,
    daten: daten, summe: summe, offeneSonntage: offeneSonntage, offeneFluche: offeneFluche,
    offeneNachtraege: offeneNachtraege, nachtragZahlen: nachtragZahlen,
    taschengeldZahlen: taschengeldZahlen, fluchgeldZahlen: fluchgeldZahlen,
    fluchEintragen: fluchEintragen, fluchEntfernen: fluchEntfernen,
    zahlungen: zahlungen, zahlungZuruecknehmen: zahlungZuruecknehmen, spardose: spardose, euro: euro
  };
})(typeof window !== "undefined" ? window : globalThis);
