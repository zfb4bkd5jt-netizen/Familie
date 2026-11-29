/* Bennos Stundenplan (Klasse 1b, Schuljahr 2026/27, 1. Halbjahr), abgeschrieben vom Stundenplan-Foto.
   Ändert sich der Plan, hier STUNDEN und SCHLUSS anpassen. Die Sport-Erinnerung steht
   getrennt in heute/heute-logik.js (HINWEISE, id "benno-sport").

   Je Stunde: [Mo, Di, Mi, Do, Fr], jede Zelle { fach, bei } oder null (frei).
   bei = Kürzel der Lehrerin (ohne Angabe Klassenlehrerin X, "" = unbekannt). Global als window.Stundenplan (auch in Node nutzbar). */
(function (global) {
  "use strict";

  var LEHRERINNEN = { X: "Frau Schumacher", Am: "Frau Amiri", Wei: "Frau Weiser", Ku: "Frau Sylejmani-Tahiraj" };

  function z(fach, bei) { return { fach: fach, bei: bei === undefined ? "X" : bei }; }

  var PLAN = {
    kind: /benno/i,
    titel: "Klasse 1b · 1. Halbjahr 2026/27",
    stand: "Kann sich laut Schule noch ändern.",
    stunden: [
      { nr: 1, von: "7:50", tage: [z("Klasse"), z("Klasse"), z("Klasse"), z("Kunst", "Ku"), z("Deutsch", "Wei")] },
      { nr: 2, von: "8:35", tage: [z("Klasse"), z("Klasse"), z("Klasse"), z("Klasse"), z("Mathe", "Wei")] },
      { pause: "9:20 Frühstück · 9:30 Hofpause" },
      { nr: 3, von: "9:50", tage: [z("Sport"), z("Religion", ""), z("Klasse"), z("Klasse"), z("Musik", "Wei")] },
      { nr: 4, von: "10:35", tage: [z("Sport"), z("Religion", ""), z("Deutsch", "Am"), z("Klasse"), z("Musikschule", "")] },
      { pause: "11:20 Hofpause" },
      { nr: 5, von: "11:35", tage: [null, null, z("Jekisschor", ""), z("Sport"), null] }
    ],
    /* Schulschluss Mo–Fr; danach Offene Ganztagsschule. */
    schluss: ["11:20", "11:20", "12:20", "12:20", "11:20"],
    danach: "Danach Offene Ganztagsschule (Mittagessen, Hausaufgaben, Spielen). Maike holt meist zwischen 14 und 15 Uhr ab."
  };

  /* Spalte 0–4 für Mo–Fr zu einem ISO-Datum, am Wochenende -1. */
  function spalte(iso) {
    var t = new Date(iso + "T12:00:00").getDay();
    return t >= 1 && t <= 5 ? t - 1 : -1;
  }

  /* Kurzfassung eines Schultags: { stunden, schluss, sport } oder null am Wochenende. */
  function tag(iso) {
    var s = spalte(iso);
    if (s < 0) return null;
    var faecher = PLAN.stunden.filter(function (st) { return st.tage && st.tage[s]; }).map(function (st) { return st.tage[s].fach; });
    return { stunden: faecher.length, schluss: PLAN.schluss[s], sport: faecher.indexOf("Sport") >= 0 };
  }

  /* Nächster Schultag ab iso (am Wochenende der Montag), Ferien/Feiertage über istFrei(iso) überspringen. */
  function naechsterSchultag(iso, istFrei) {
    var d = new Date(iso + "T12:00:00");
    for (var i = 0; i < 30; i++) {
      var k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      if (spalte(k) >= 0 && !(istFrei && istFrei(k))) return k;
      d.setDate(d.getDate() + 1);
    }
    return null;
  }

  function lehrerin(kuerzel) { return LEHRERINNEN[kuerzel] || ""; }

  global.Stundenplan = { PLAN: PLAN, LEHRERINNEN: LEHRERINNEN, spalte: spalte, tag: tag, naechsterSchultag: naechsterSchultag, lehrerin: lehrerin };
})(typeof window !== "undefined" ? window : globalThis);
