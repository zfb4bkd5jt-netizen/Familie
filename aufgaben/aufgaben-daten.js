/*
 * Datenmodell und Wiederholungslogik der Aufgaben- und Routinenliste.
 * Klassisches Script, braucht gemeinsam/familie.js, stellt global `Aufgaben` bereit.
 * Ohne Oberfläche nutzbar, z. B. vom Kalender-Modul über Aufgaben.termineZwischen().
 *
 * Aufgabe:
 * {
 *   id, titel, kategorie,            // kategorie: siehe KATEGORIEN
 *   personId,                        // zuständig (null = alle/offen)
 *   start: "2026-12-01",             // erstes Fälligkeitsdatum
 *   wiederholung: { art, intervall },// art: keine|taeglich|woechentlich|monatlich|jaehrlich
 *   erinnerungTage: 1,               // so viele Tage vorher erscheint sie unter "Bald fällig"
 *   faellig: "2026-12-01",           // nächstes offenes Fälligkeitsdatum (null = abgeschlossen)
 *   notiz,
 *   verlauf: [{ datum, erledigtAm, personId, spalte }],
 *   // Board (Kanban), nur für einmalige Aufgaben ("Tickets"):
 *   spalte: null | "offen" | "woche" | "laeuft",  // null = automatisch nach Datum
 *   wichtig: false,
 *   schritte: [{ id, text, erledigt, einkauf }],   // einkauf: Liste, auf die der Schritt gesetzt wurde
 *   notizen: [{ id, von, text, zeit }],
 *   angelegtVon, angelegtAm
 * }
 * Tickets dürfen ohne Datum sein (start = faellig = null, spalte gesetzt). Erledigt heißt
 * weiterhin: faellig == null und keine spalte.
 */
(function () {
  "use strict";

  var KEY = "familie.aufgaben.v1";

  var KATEGORIEN = {
    haushalt: { name: "Haushalt", symbol: "🏠" },
    muell: { name: "Müll", symbol: "🗑️" },
    arzt: { name: "Arzt", symbol: "🩺" },
    geburtstag: { name: "Geburtstag", symbol: "🎂" },
    schule: { name: "Schule & Kita", symbol: "🎒" },
    sonstiges: { name: "Sonstiges", symbol: "📌" }
  };

  var WIEDERHOLUNG = {
    keine: "einmalig",
    taeglich: "Tag",
    woechentlich: "Woche",
    monatlich: "Monat",
    jaehrlich: "Jahr"
  };

  var VORLAGEN = [
    { titel: "Restmüll rausstellen", kategorie: "muell", wiederholung: { art: "woechentlich", intervall: 2 }, erinnerungTage: 1 },
    { titel: "Gelbe Tonne rausstellen", kategorie: "muell", wiederholung: { art: "woechentlich", intervall: 2 }, erinnerungTage: 1 },
    { titel: "Zahnarzt-Kontrolle", kategorie: "arzt", wiederholung: { art: "monatlich", intervall: 6 }, erinnerungTage: 14 },
    { titel: "Kinderarzt / U-Untersuchung", kategorie: "arzt", wiederholung: { art: "keine", intervall: 1 }, erinnerungTage: 14 },
    { titel: "Geburtstag: ", kategorie: "geburtstag", wiederholung: { art: "jaehrlich", intervall: 1 }, erinnerungTage: 7 },
    { titel: "Elternabend", kategorie: "schule", wiederholung: { art: "keine", intervall: 1 }, erinnerungTage: 2 },
    { titel: "Bettwäsche wechseln", kategorie: "haushalt", wiederholung: { art: "woechentlich", intervall: 2 }, erinnerungTage: 0 },
    { titel: "Pflanzen gießen", kategorie: "haushalt", wiederholung: { art: "woechentlich", intervall: 1 }, erinnerungTage: 0 }
  ];

  /* Spalten des Boards. "erledigt" ist keine gespeicherte Spalte, sondern faellig == null. */
  var SPALTEN = [
    { id: "offen", name: "Offen", kurz: "Offen", farbe: "#8a9097" },
    { id: "woche", name: "Diese Woche", kurz: "Woche", farbe: "#d9822b" },
    { id: "laeuft", name: "Läuft", kurz: "Läuft", farbe: "#5563c4" },
    { id: "erledigt", name: "Erledigt", kurz: "Erledigt", farbe: "#1f9a6a" }
  ];
  var ERLEDIGT_TAGE = 14;   // so lange bleiben erledigte Tickets in der Spalte "Erledigt"

  /* ---------- Datumsrechnung ---------- */

  function tageImMonat(jahr, monat) {
    return new Date(jahr, monat + 1, 0).getDate();
  }

  /* k-tes Vorkommen ab Start. Monate/Jahre werden am Monatsende gekappt
     (31.01. -> 28./29.02. -> 31.03.), ohne dass sich der Tag verschiebt. */
  function vorkommen(startIso, wdh, k) {
    var s = Familie.ausIso(startIso);
    var n = k * Math.max(1, wdh.intervall || 1);
    switch (wdh.art) {
      case "taeglich":
        return new Date(s.getFullYear(), s.getMonth(), s.getDate() + n);
      case "woechentlich":
        return new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7 * n);
      case "monatlich":
      case "jaehrlich": {
        var monate = wdh.art === "monatlich" ? n : 12 * n;
        var gesamt = s.getMonth() + monate;
        var jahr = s.getFullYear() + Math.floor(gesamt / 12);
        var monat = ((gesamt % 12) + 12) % 12;
        return new Date(jahr, monat, Math.min(s.getDate(), tageImMonat(jahr, monat)));
      }
      default:
        return k === 0 ? s : null;
    }
  }

  /* Erstes Vorkommen, das strikt nach (oder mit inklusiv=true: am/nach) dem Datum liegt. */
  function vorkommenAb(a, abIso, inklusiv) {
    if (a.wiederholung.art === "keine") {
      var ok = inklusiv ? a.start >= abIso : a.start > abIso;
      return ok ? a.start : null;
    }
    // grob überspringen, dann schrittweise
    var k = 0;
    var abstandTage = (Familie.ausIso(abIso) - Familie.ausIso(a.start)) / 86400000;
    if (abstandTage > 0) {
      var schritt = { taeglich: 1, woechentlich: 7, monatlich: 28, jaehrlich: 365 }[a.wiederholung.art];
      k = Math.max(0, Math.floor(abstandTage / (schritt * Math.max(1, a.wiederholung.intervall))) - 1);
    }
    for (var i = 0; i < 1000; i++, k++) {
      var d = Familie.isoDatum(vorkommen(a.start, a.wiederholung, k));
      if (inklusiv ? d >= abIso : d > abIso) return d;
    }
    return null;
  }

  function tageBis(iso) {
    return Math.round((Familie.ausIso(iso) - Familie.ausIso(Familie.heute())) / 86400000);
  }

  /* ---------- Speicher ---------- */

  /* Ältere Aufgaben (vor dem Board) und solche aus anderen Modulen haben nicht alle Felder:
     fehlende Listen ergänzen, damit Board und Ticket nicht abbrechen. */
  function ergaenzen(a) {
    if (!a || typeof a !== "object") return a;
    if (!a.wiederholung) a.wiederholung = { art: "keine", intervall: 1 };
    if (!Array.isArray(a.verlauf)) a.verlauf = [];
    if (!Array.isArray(a.schritte)) a.schritte = [];
    if (!Array.isArray(a.notizen)) a.notizen = [];
    if (a.spalte === undefined) a.spalte = null;
    if (a.wichtig === undefined) a.wichtig = false;
    if (a.faellig === undefined) a.faellig = null;
    if (!a.titel) a.titel = "Ohne Titel";
    if (!KATEGORIEN[a.kategorie]) a.kategorie = "sonstiges";
    return a;
  }

  function alle() {
    var liste = Familie.laden(KEY, []);
    return Array.isArray(liste) ? liste.filter(Boolean).map(ergaenzen) : [];
  }

  function alleSpeichern(liste) {
    Familie.speichern(KEY, liste);
  }

  function holen(id) {
    return alle().find(function (a) { return a.id === id; }) || null;
  }

  function normalisieren(a) {
    var art = WIEDERHOLUNG[a.wiederholung && a.wiederholung.art] ? a.wiederholung.art : "keine";
    // Ohne Datum nur bei einmaligen Aufgaben, die ausdrücklich keins haben (null oder "")
    var start = a.start || null;
    if (!start && !(art === "keine" && a.start !== undefined)) start = Familie.heute();
    var spalte = ["offen", "woche", "laeuft"].indexOf(a.spalte) >= 0 && art === "keine" ? a.spalte : null;
    return {
      id: a.id || Familie.id(),
      titel: String(a.titel || "").trim() || "Ohne Titel",
      kategorie: KATEGORIEN[a.kategorie] ? a.kategorie : "sonstiges",
      personId: a.personId || null,
      start: start,
      wiederholung: {
        art: art,
        intervall: Math.max(1, parseInt(a.wiederholung && a.wiederholung.intervall, 10) || 1)
      },
      erinnerungTage: Math.max(0, parseInt(a.erinnerungTage, 10) || 0),
      faellig: a.faellig === undefined ? start : a.faellig || null,
      notiz: a.notiz || "",
      verlauf: a.verlauf || [],
      spalte: spalte,
      wichtig: !!a.wichtig,
      schritte: Array.isArray(a.schritte) ? a.schritte : [],
      notizen: Array.isArray(a.notizen) ? a.notizen : [],
      angelegtVon: a.angelegtVon || null,
      angelegtAm: a.angelegtAm || null
    };
  }

  /* Neu anlegen oder aktualisieren. Bei geändertem Start/Rhythmus wird
     das nächste Fälligkeitsdatum ab heute neu berechnet. */
  function speichern(eingabe) {
    var liste = alle();
    var alt = eingabe.id ? liste.find(function (x) { return x.id === eingabe.id; }) : null;
    var a = normalisieren(Object.assign({}, alt || {}, eingabe));
    // Einmalige Aufgabe ohne Datum bleibt offen, sie braucht dafür eine Spalte auf dem Board
    if (a.wiederholung.art === "keine" && !a.start && !a.faellig && !a.spalte && (!alt || alt.faellig || alt.spalte)) a.spalte = "offen";
    if (!alt) {
      a.angelegtVon = a.angelegtVon || (Familie.ich ? Familie.ich() : null);
      a.angelegtAm = a.angelegtAm || Familie.heute();
    }
    if (!alt || alt.start !== a.start || alt.wiederholung.art !== a.wiederholung.art ||
        alt.wiederholung.intervall !== a.wiederholung.intervall) {
      // Wiederkehrend: nächster Termin ab heute. Einmalig: das gewählte Datum, auch in der Vergangenheit.
      a.faellig = a.wiederholung.art === "keine" ? a.start : vorkommenAb(a, Familie.heute(), true);
    }
    if (alt) {
      liste[liste.indexOf(alt)] = a;
    } else {
      liste.push(a);
    }
    alleSpeichern(liste);
    return a;
  }

  function loeschen(id) {
    alleSpeichern(alle().filter(function (a) { return a.id !== id; }));
  }

  /* Abhaken: Verlauf ergänzen, bei Routinen auf den nächsten Termin springen. */
  function erledigen(id, personId) {
    var liste = alle();
    var a = liste.find(function (x) { return x.id === id; });
    if (!a || (!a.faellig && !a.spalte)) return null;
    a.verlauf.push({ datum: a.faellig || null, erledigtAm: Familie.heute(), personId: personId || a.personId || null, spalte: a.spalte || null });
    a.spalte = null;
    if (a.verlauf.length > 50) a.verlauf = a.verlauf.slice(-50);
    a.faellig = a.wiederholung.art === "keine" ? null : vorkommenAb(a, a.faellig, false);
    alleSpeichern(liste);
    return a;
  }

  /* Letztes Abhaken rückgängig machen. */
  function rueckgaengig(id) {
    var liste = alle();
    var a = liste.find(function (x) { return x.id === id; });
    if (!a || !a.verlauf.length) return null;
    var letzter = a.verlauf.pop();
    a.faellig = letzter.datum || null;
    a.spalte = letzter.spalte || null;
    alleSpeichern(liste);
    return a;
  }

  /* Status einer offenen Aufgabe relativ zu heute. */
  function status(a) {
    if (!a.faellig) return a.spalte ? "ohne" : "erledigt";
    var t = tageBis(a.faellig);
    if (t < 0) return "ueberfaellig";
    if (t === 0) return "heute";
    if (t <= a.erinnerungTage) return "bald";
    return "spaeter";
  }

  /* ---------- Board (Kanban) ---------- */

  /* Sonntag der laufenden Woche (Mo–So). */
  function wochenEnde(heuteIso) {
    var d = Familie.ausIso(heuteIso || Familie.heute());
    return Familie.isoDatum(new Date(d.getFullYear(), d.getMonth(), d.getDate() + (7 - d.getDay()) % 7));
  }

  function zuletztErledigt(a) {
    return a.verlauf.length ? a.verlauf[a.verlauf.length - 1].erledigtAm : null;
  }

  /* In welcher Spalte steht die Aufgabe? null = nicht auf dem Board (Routine, die erst später dran ist,
     oder vor längerer Zeit erledigt). Routinen erscheinen von selbst in "Diese Woche", wenn sie fällig werden.
     Einmalige: gewählte Spalte, sonst nach Datum. Was heute fällig oder überfällig ist, rutscht aus "Offen"
     immer nach "Diese Woche", damit nichts untergeht. */
  function spalteVon(a, heuteIso) {
    var heute = heuteIso || Familie.heute();
    var ende = wochenEnde(heute);
    if (!a.faellig && !a.spalte) {
      var am = zuletztErledigt(a);
      if (a.wiederholung.art !== "keine" || !am) return null;
      return (Familie.ausIso(heute) - Familie.ausIso(am)) / 86400000 <= ERLEDIGT_TAGE ? "erledigt" : null;
    }
    if (a.wiederholung.art !== "keine") return a.faellig <= ende ? "woche" : null;
    if (a.spalte === "laeuft" || a.spalte === "woche") return a.spalte;
    if (a.spalte === "offen") return a.faellig && a.faellig <= heute ? "woche" : "offen";
    return a.faellig && a.faellig <= ende ? "woche" : "offen";
  }

  /* Aufgaben einer Liste nach Spalten sortiert: wichtig zuerst, dann nach Datum (ohne Datum zuletzt). */
  function board(liste, heuteIso) {
    var b = { offen: [], woche: [], laeuft: [], erledigt: [] };
    liste.forEach(function (a) { var s = spalteVon(a, heuteIso); if (s) b[s].push(a); });
    ["offen", "woche", "laeuft"].forEach(function (k) {
      b[k].sort(function (x, y) {
        if (x.wichtig !== y.wichtig) return x.wichtig ? -1 : 1;
        var dx = x.faellig || "9999", dy = y.faellig || "9999";
        return dx < dy ? -1 : dx > dy ? 1 : x.titel.localeCompare(y.titel);
      });
    });
    b.erledigt.sort(function (x, y) { return zuletztErledigt(x) < zuletztErledigt(y) ? 1 : -1; });
    return b;
  }

  /* Karte in eine Spalte ziehen. Liefert { ok, aufgabe } oder { ok: false, grund }. */
  function verschieben(id, ziel) {
    var a = holen(id);
    if (!a) return { ok: false, grund: "weg" };
    var von = spalteVon(a);
    if (von === ziel) return { ok: true, aufgabe: a };
    if (a.wiederholung.art !== "keine") {
      if (ziel === "erledigt") return { ok: true, aufgabe: erledigen(id) };
      if (von === "erledigt") return { ok: true, aufgabe: rueckgaengig(id) };
      return { ok: false, grund: "routine" };
    }
    if (ziel === "erledigt") return { ok: true, aufgabe: erledigen(id) };
    if (ziel === "offen" && a.faellig && a.faellig <= Familie.heute()) return { ok: false, grund: "faellig" };
    if (von === "erledigt") rueckgaengig(id);
    return { ok: true, aufgabe: speichern({ id: id, spalte: ziel }) };
  }

  function schritteAendern(id, fn) {
    var a = holen(id);
    if (!a) return null;
    var schritte = a.schritte.map(function (s) { return Object.assign({}, s); });
    fn(schritte);
    return speichern({ id: id, schritte: schritte });
  }

  function schrittHinzufuegen(id, text) {
    text = String(text || "").trim();
    if (!text) return holen(id);
    return schritteAendern(id, function (l) { l.push({ id: Familie.id(), text: text, erledigt: false }); });
  }

  function schrittAendern(id, sid, aenderung) {
    return schritteAendern(id, function (l) {
      var s = l.find(function (x) { return x.id === sid; });
      if (s) Object.assign(s, aenderung);
    });
  }

  function schrittLoeschen(id, sid) {
    return schritteAendern(id, function (l) {
      var i = l.findIndex(function (x) { return x.id === sid; });
      if (i >= 0) l.splice(i, 1);
    });
  }

  function notizHinzufuegen(id, text, von) {
    var a = holen(id);
    text = String(text || "").trim();
    if (!a || !text) return a;
    return speichern({ id: id, notizen: a.notizen.concat([{ id: Familie.id(), von: von || null, text: text, zeit: new Date().toISOString() }]) });
  }

  function notizLoeschen(id, nid) {
    var a = holen(id);
    if (!a) return null;
    return speichern({ id: id, notizen: a.notizen.filter(function (n) { return n.id !== nid; }) });
  }

  /* Für Kalender & Co.: alle offenen Termine im Zeitraum (inklusive),
     wiederkehrende Aufgaben einzeln aufgefächert. */
  function termineZwischen(vonIso, bisIso) {
    var ergebnis = [];
    alle().forEach(function (a) {
      if (!a.faellig) return;
      var d = a.faellig >= vonIso ? a.faellig : vorkommenAb(a, vonIso, true);
      var n = 0;
      while (d && d <= bisIso && n < 400) {
        ergebnis.push({ titel: a.titel, datum: d, personId: a.personId, kategorie: a.kategorie, aufgabeId: a.id, modul: "aufgaben" });
        d = a.wiederholung.art === "keine" ? null : vorkommenAb(a, d, false);
        n++;
      }
    });
    return ergebnis.sort(function (x, y) { return x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : 0; });
  }

  /* ---------- Kalenderdatei (.ics) für echte Handy-Erinnerungen ---------- */

  function icsText(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  }

  function icsDatum(iso) {
    return iso.replace(/-/g, "");
  }

  function ics(liste) {
    var stempel = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var zeilen = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Familie//Aufgaben//DE", "CALSCALE:GREGORIAN"];
    liste.forEach(function (a) {
      if (!a.faellig) return;
      var p = a.personId ? Familie.person(a.personId) : null;
      var ende = Familie.isoDatum(new Date(Familie.ausIso(a.faellig).getTime() + 36 * 3600000));
      zeilen.push("BEGIN:VEVENT",
        "UID:" + a.id + "@familie",
        "DTSTAMP:" + stempel,
        "DTSTART;VALUE=DATE:" + icsDatum(a.faellig),
        "DTEND;VALUE=DATE:" + icsDatum(ende),
        "SUMMARY:" + icsText(a.titel + (p ? " (" + p.name + ")" : "")));
      if (a.notiz) zeilen.push("DESCRIPTION:" + icsText(a.notiz));
      var freq = { taeglich: "DAILY", woechentlich: "WEEKLY", monatlich: "MONTHLY", jaehrlich: "YEARLY" }[a.wiederholung.art];
      if (freq) zeilen.push("RRULE:FREQ=" + freq + ";INTERVAL=" + a.wiederholung.intervall);
      // Erinnerung: X Tage vorher um 18 Uhr (bzw. am Tag selbst um 8 Uhr)
      var trigger = a.erinnerungTage > 0 ? "-P" + (a.erinnerungTage - 1) + "DT6H" : "PT8H";
      zeilen.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsText(a.titel), "TRIGGER:" + trigger, "END:VALARM", "END:VEVENT");
    });
    zeilen.push("END:VCALENDAR");
    return zeilen.join("\r\n") + "\r\n";
  }

  window.Aufgaben = {
    KATEGORIEN: KATEGORIEN,
    WIEDERHOLUNG: WIEDERHOLUNG,
    VORLAGEN: VORLAGEN,
    alle: alle,
    holen: holen,
    speichern: speichern,
    loeschen: loeschen,
    erledigen: erledigen,
    rueckgaengig: rueckgaengig,
    status: status,
    tageBis: tageBis,
    vorkommenAb: vorkommenAb,
    termineZwischen: termineZwischen,
    ics: ics,
    SPALTEN: SPALTEN,
    wochenEnde: wochenEnde,
    spalteVon: spalteVon,
    board: board,
    verschieben: verschieben,
    schrittHinzufuegen: schrittHinzufuegen,
    schrittAendern: schrittAendern,
    schrittLoeschen: schrittLoeschen,
    notizHinzufuegen: notizHinzufuegen,
    notizLoeschen: notizLoeschen
  };
})();
