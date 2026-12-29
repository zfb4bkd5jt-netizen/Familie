/*
 * Heute-Ansicht: reine Logik ohne DOM, damit sie auch in Node getestet werden kann.
 * Klassisches Script, stellt global `HeuteLogik` bereit.
 */
(function (global) {
  "use strict";

  /* Schulfreie Tage NRW (inklusive): Ferien laut Ferienordnung des Schulministeriums NRW
     und gesetzliche Feiertage an Schultagen. An diesen Tagen keine Schul-Hinweise und kein Bus.
     Bewegliche Ferientage laut Elternbrief der Grundschule auf dem Hubenfeld vom 02.10.2026.
     Nächstes Schuljahr (ab 01.09.2027) rechtzeitig nachtragen. */
  var FERIEN = [
    ["2026-12-23", "2027-01-06"],  // Weihnachtsferien
    ["2027-02-08", "2027-02-08"],  // Rosenmontag (beweglicher Ferientag)
    ["2027-03-22", "2027-04-03"],  // Osterferien (inkl. Karfreitag, Ostermontag)
    ["2027-05-06", "2027-05-07"],  // Christi Himmelfahrt + Freitag danach
    ["2027-05-17", "2027-05-18"],  // Pfingstmontag + Pfingstferien
    ["2027-05-27", "2027-05-28"],  // Fronleichnam + Freitag danach (beweglicher Ferientag)
    ["2027-07-19", "2027-08-31"]   // Sommerferien
  ];

  /* Bis zu diesem Tag sind schulfreie Tage oben eingetragen (für einen Hinweis in den Einstellungen). */
  var FERIEN_BEKANNT_BIS = "2027-08-31";

  /* Wiederkehrende Hinweise für die Familie.
     wochentage: 0 = So, 1 = Mo … 6 = Sa. bis: Stundenplan gilt bis dahin.
     Sport Mo + Do laut Stundenplan 1. Halbjahr; fürs 2. Halbjahr (ab 08.02.2027) bis Schuljahresende
     angenommen. Ändert sich der Stundenplan, hier wochentage anpassen.
     googleTitel: steht so ein Termin schon im Google Kalender, wird der Hinweis nicht doppelt gezeigt. */
  var HINWEISE = [
    {
      id: "benno-sport",
      symbol: "🎽",
      text: "Benno hat Sport: Sportzeug mitgeben",
      wochentage: [1, 4],
      bis: "2027-07-16",
      schule: true,
      googleTitel: /sportzeug/i
    },
    {
      /* Erinnert montags daran, Ferien und Stundenplan fürs neue Schuljahr eintragen zu lassen. */
      id: "ferien-nachtragen",
      symbol: "🗓️",
      text: "Ferien und Stundenplan fürs neue Schuljahr in der App nachtragen lassen",
      wochentage: [1],
      ab: "2027-07-01"
    }
  ];

  /* Termine der ganzen Familie (Einladungen, Nachbarschaft, ...), gleiches Format wie SCHULTERMINE.
     Erscheinen in der Heute-Karte und in der Push, aber nicht in der Schul-Übersicht und auch in den Ferien.
     id ist Pflicht (Hinweis-id "familie-<datum>-<id>"). */
  var FAMILIENTERMINE = [
    { datum: "2026-12-18", id: "strassenfeier", symbol: "🎄", text: "Ab 17:00 Uhr Straßen-Weihnachtsfeier am Rothenberg, am Ende der Straße (Bushaltestelle Rothenberg Ende). Waffeln, Würstchen, Glühwein und Punsch. Würstchen und Becher für Glühwein/Punsch mitnehmen!",
      vorher: "Morgen ab 17 Uhr Straßen-Weihnachtsfeier am Rothenberg: Würstchen stehen auf der LIDL-Liste für den Wocheneinkauf, Becher für Glühwein/Punsch bereitstellen" },
    { datum: "2026-12-22", id: "friseur", symbol: "✂️", text: "13:45 Uhr Friseur für Benno und Matthias bei Haarstudio Verlockend in Eiserfeld. Benno heute früher abholen (vor 13:45 Uhr, nicht wie sonst 14–15 Uhr aus der OGS)!",
      vorher: "Morgen 13:45 Uhr Friseur für Benno und Matthias (Haarstudio Verlockend, Eiserfeld): Benno früher aus der OGS abholen" },
    { datum: "2027-05-01", id: "lena-zusage", symbol: "💌", text: "Heute letzter Tag: Lena Bescheid geben, ob ihr am Sa 22.05. zur Geburtstagsparty kommt. Bei Bedarf gleich nach einer Übernachtungsmöglichkeit fragen",
      vorher: "Lena bis morgen (01.05.) Bescheid geben, ob ihr am Sa 22.05. zur Geburtstagsparty kommt. Bei Bedarf gleich nach einer Übernachtungsmöglichkeit fragen" },
    { datum: "2027-05-22", id: "lena-geburtstag", symbol: "🎉", text: "Ab 19:30 Uhr Lenas Geburtstagsparty (37.) bei ihr zu Hause. Partner*innen sind willkommen, ein Geschenk wünscht sie sich nicht",
      vorher: "Morgen ab 19:30 Uhr Lenas Geburtstagsparty (37.) bei ihr zu Hause. Ein Geschenk wünscht sie sich nicht" }
  ];

  /* Kita-Termine von Tilda (AWO FaZ Dreisbach, Nachrichten aus Kindy), gleiches Format wie FAMILIENTERMINE.
     Erscheinen in der Heute-Karte und in der Push (Hinweis-id "kita-<datum>-<id>") und in der Übersicht bei Tilda. */
  var KITATERMINE = [
    { datum: "2026-12-18", id: "teamsitzung", symbol: "🧸", text: "Tilda: Teamsitzung in der Kita, Tilda bis 14:00 Uhr abholen (Betreuung danach nur, wenn vorher beim Personal angemeldet)",
      vorher: "Morgen Teamsitzung in der Kita: Tilda bis 14 Uhr abholen. Falls Betreuung ab 14 Uhr nötig ist, rechtzeitig dem Personal Bescheid geben" },
    { datum: "2026-12-22", id: "weihnachtsfeier", symbol: "🎄", text: "Tilda: Weihnachtsfeier in der Kita (gruppenintern)" }
  ];

  /* Einzelne Schultermine von Benno (Klasse 1b, Standort Hubenfeld) aus dem Elternbrief vom 02.10.2026.
     Erscheinen am Tag selbst in der Heute-Karte und in der Morgen-Push, am Vorabend in der Abend-Push.
     vorher: zusätzlicher Hinweis am Tag davor (für Dinge, die man vorbereiten muss).
     Nur Termine für Klasse 1 am Standort Hubenfeld; Klasse 2–4 und Gosenbach sind weggelassen. */
  var SCHULTERMINE = [
    { datum: "2026-12-09", symbol: "🚦", text: "Benno: Verkehrstheater in der Schule" },
    { datum: "2026-12-14", symbol: "🎁", text: "Freiwillig: kleines Geschenk für die Kinderklinik Siegen für Benno bis Mi 16.12. mitgeben (Zettel mit Inhalt dran)" },
    { datum: "2026-12-14", id: "adventsstuendchen", symbol: "🕯️", text: "Benno: Adventsstündchen der OGS 14:30–15:30 Uhr (die AGs stellen sich vor). Benno erst ab 15:30 Uhr abholen!",
      vorher: "Morgen Adventsstündchen in der OGS: Benno erst ab 15:30 Uhr abholen, nicht wie sonst um 14–15 Uhr" },
    { datum: "2026-12-16", symbol: "⛪", text: "Benno: Weihnachtsgottesdienst um 9:00 (Eltern dürfen mitkommen), warm anziehen, die Klasse läuft zur Kirche",
      vorher: "Morgen Weihnachtsgottesdienst: wetterfeste Kleidung und ggf. Geschenk für die Kinderklinik bereitlegen" },
    { datum: "2026-12-17", symbol: "🧇", text: "Benno: Kuchen-Waffel-Tag, Kleingeld für die Spende mitgeben",
      vorher: "Morgen Kuchen-Waffel-Tag: Kleingeld für Benno bereitlegen" },
    { datum: "2026-12-17", id: "bedarfsabfrage", symbol: "📝", text: "Benno hat die Bedarfsabfrage für Di 09.02. mitgebracht (Ganztagskonferenz, kein Unterricht): unteren Abschnitt ausfüllen (Betreuungsplatz ja/nein) und bis Di 22.12. über die Klassenlehrerin abgeben. Noch keine Anmeldung" },
    { datum: "2026-12-18", symbol: "🧤", text: "Fundsachen liegen im Eingang der Schule aus (bis 22.12.): beim Abholen nach Bennos Sachen schauen" },
    { datum: "2026-12-18", id: "fruehstueck", symbol: "🛒", text: "Wocheneinkauf: an Bennos Mitbringsel fürs Weihnachtsfrühstück (Mo 21.12.) denken, z. B. Aufstrich, Käse, Rohkost, Obst oder Plätzchen. Ohne Hasel- und Walnuss!" },
    { datum: "2026-12-21", symbol: "🥐", text: "Benno: Weihnachtsfrühstück der Klasse 1b (Brötchen gibt es von Frau Schumacher). Tüte und geschnittenes Mitbringsel mitgeben, Ranzen und Turnbeutel trotzdem mit",
      vorher: "Morgen Weihnachtsfrühstück: Tüte für Benno packen (Brettchen/Tellerchen, Schmiermesser, Getränk, Serviette) und Mitbringsel schon geschnitten in eine Dose, die wieder mit nach Hause kann. Keine Hasel- oder Walnüsse (Nussallergie in der Klasse)! Ranzen und Turnbeutel trotzdem mitnehmen" },
    { datum: "2026-12-22", symbol: "🎄", text: "Benno: letzter Schultag vor den Ferien, Unterricht ganz normal nach Stundenplan. Fundsachen heute zum letzten Mal abholen",
      vorher: "Morgen letzter Schultag: übrig gebliebene Fundsachen werden danach gespendet" },
    { datum: "2026-12-22", id: "bedarfsabfrage", symbol: "📝", text: "Heute letzter Tag: Bedarfsabfrage für den 09.02. (Betreuungsplatz ja/nein) bei der Klassenlehrerin abgeben",
      vorher: "Morgen Bedarfsabfrage für den 09.02. abgeben: ausfüllen und in Bennos Ranzen legen" },
    { datum: "2027-01-07", symbol: "🎒", text: "Benno: erster Schultag nach den Weihnachtsferien, Unterricht nach Stundenplan",
      vorher: "Morgen wieder Schule: Ranzen und Turnbeutel für Benno packen" },
    { datum: "2027-01-07", id: "anmeldung-0902", symbol: "📝", text: "Anfang Januar kommen die Unterlagen zur verbindlichen Anmeldung für die OGS am Di 09.02. (Ganztagskonferenz): ausfüllen, wenn Benno vormittags betreut werden soll" },
    { datum: "2027-01-14", id: "klassenfest", symbol: "🧇", text: "Benno: Neujahrs-Klassenfest der 1b ab 15:30 Uhr auf dem Schulhof, mit Eltern. Es gibt Waffeln, Kaffee und Punsch. Warm anziehen",
      vorher: "Morgen ab 15:30 Uhr Neujahrs-Klassenfest auf dem Schulhof: warme Sachen bereitlegen und in der WhatsApp-Gruppe nachsehen, was wir übernehmen oder mitbringen" },
    { datum: "2027-02-01", id: "schulfrei-0809", symbol: "🧒", text: "Nächste Woche zwei Tage ohne Unterricht: Mo 08.02. Rosenmontag (frei) und Di 09.02. Ganztagskonferenz. Betreuung für Benno klären" },
    { datum: "2027-02-04", symbol: "🎭", text: "Benno: Karneval in der Schule",
      vorher: "Morgen Karneval in der Schule: Kostüm für Benno bereitlegen" },
    { datum: "2027-02-09", symbol: "🏫", text: "Benno: Ganztagskonferenz, kein Unterricht. Häuslichen Arbeitsplan zu Hause bearbeiten. Die OGS betreut schon ab vormittags, wenn Benno angemeldet ist",
      vorher: "Morgen kein Unterricht (Ganztagskonferenz): Bennos Arbeitsplan bereitlegen, OGS nur, wenn er angemeldet ist" },
    { datum: "2027-03-03", symbol: "🎧", text: "Benno: Ohrenkino in der Schule" },
    { datum: "2027-03-18", symbol: "🧇", text: "Benno: Kuchen-Waffel-Tag, Kleingeld für die Spende mitgeben",
      vorher: "Morgen Kuchen-Waffel-Tag: Kleingeld für Benno bereitlegen" },
    { datum: "2027-05-11", symbol: "🏃", text: "Benno: Sponsorenlauf, Sportzeug mitgeben" },
    { datum: "2027-06-15", symbol: "🏅", text: "Benno: Sportfest, Sportzeug mitgeben" },
    { datum: "2027-06-23", symbol: "🏅", text: "Benno: Ausweichtermin Sportfest (falls es am 15.06. ausgefallen ist)" },
    { datum: "2027-07-06", symbol: "🧇", text: "Benno: Kuchen-Waffel-Tag, Kleingeld für die Spende mitgeben",
      vorher: "Morgen Kuchen-Waffel-Tag: Kleingeld für Benno bereitlegen" },
    /* OGS-Ferienbetreuung gibt es nur in diesen Wochen (Vorgabe des Schulträgers); rechtzeitig vorher erinnern. */
    { datum: "2026-12-07", symbol: "🧒", text: "Weihnachtsferien 23.12.–06.01.: keine OGS-Ferienbetreuung, Betreuung für Benno planen" },
    { datum: "2027-02-22", symbol: "🧒", text: "Osterferien: OGS-Betreuung nur 22.–25.03., für die 2. Woche (30.03.–02.04.) Betreuung für Benno planen" },
    { datum: "2027-06-07", symbol: "🧒", text: "Sommerferien 19.07.–31.08.: OGS-Betreuung nur 16.–27.08., Rest für Benno planen" },
    { datum: "2027-09-20", symbol: "🧒", text: "Herbstferien 2027: OGS-Betreuung nur 02.–05.11. (2. Woche), 1. Woche für Benno planen" }
  ];

  /* Ferienbetreuung der OGS (für die Übersicht im Modul Schule & Kita). */
  var OGS_FERIEN = [
    ["2027-03-22", "2027-03-25", "Osterferien, 1. Woche"],
    ["2027-08-16", "2027-08-27", "Sommerferien, 5. und 6. Woche"],
    ["2027-11-02", "2027-11-05", "Herbstferien 2027, 2. Woche"]
  ];

  function plusTag(iso, n) {
    var t = iso.split("-").map(Number);
    var d = new Date(t[0], t[1] - 1, t[2] + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  /* Schultermine als Hinweise für einen Tag: der Termin selbst und Vorbereitungen für morgen. */
  function schultermine(iso, liste) {
    var aus = [];
    (liste || SCHULTERMINE).forEach(function (t) {
      if (t.datum === iso) aus.push({ id: "schule-" + t.datum + (t.id ? "-" + t.id : ""), symbol: t.symbol, text: t.text, datum: t.datum });
      if (t.vorher && plusTag(t.datum, -1) === iso) aus.push({ id: "schule-vorher-" + t.datum + (t.id ? "-" + t.id : ""), symbol: t.symbol, text: t.vorher, datum: t.datum });
    });
    return aus;
  }

  /* Familientermine als Hinweise für einen Tag (wie Schultermine). */
  function familientermine(iso, liste) {
    var aus = [];
    (liste || FAMILIENTERMINE).forEach(function (t) {
      if (t.datum === iso) aus.push({ id: "familie-" + t.datum + "-" + t.id, symbol: t.symbol, text: t.text, datum: t.datum });
      if (t.vorher && plusTag(t.datum, -1) === iso) aus.push({ id: "familie-vorher-" + t.datum + "-" + t.id, symbol: t.symbol, text: t.vorher, datum: t.datum });
    });
    return aus;
  }

  /* Kita-Termine als Hinweise für einen Tag (wie Schultermine). */
  function kitatermine(iso, liste) {
    var aus = [];
    (liste || KITATERMINE).forEach(function (t) {
      if (t.datum === iso) aus.push({ id: "kita-" + t.datum + "-" + t.id, symbol: t.symbol, text: t.text, datum: t.datum });
      if (t.vorher && plusTag(t.datum, -1) === iso) aus.push({ id: "kita-vorher-" + t.datum + "-" + t.id, symbol: t.symbol, text: t.vorher, datum: t.datum });
    });
    return aus;
  }

  /* Kommende Kita-Termine ab einem Tag, sortiert (für die Übersicht bei Tilda). */
  function kommendeKitatermine(ab, liste) {
    return kommendeSchultermine(ab, liste || KITATERMINE);
  }

  /* Kommende Schultermine ab einem Tag, sortiert (für die Übersicht). */
  function kommendeSchultermine(ab, liste) {
    return (liste || SCHULTERMINE).filter(function (t) { return t.datum >= ab; })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
  }

  function wochentag(iso) {
    var t = iso.split("-").map(Number);
    return new Date(t[0], t[1] - 1, t[2]).getDay();
  }

  function inFerien(iso) {
    return FERIEN.some(function (f) { return iso >= f[0] && iso <= f[1]; });
  }

  /* Hinweise, die am Tag gelten. */
  function hinweise(iso, googleTermine, liste) {
    var g = googleTermine || [];
    var feste = (liste || HINWEISE).filter(function (h) {
      if (h.wochentage.indexOf(wochentag(iso)) < 0) return false;
      if (h.bis && iso > h.bis) return false;
      if (h.ab && iso < h.ab) return false;
      if (h.schule && inFerien(iso)) return false;
      if (h.googleTitel && g.some(function (t) { return h.googleTitel.test(t.titel); })) return false;
      return true;
    });
    return liste ? feste : feste.concat(schultermine(iso), kitatermine(iso), familientermine(iso));
  }

  /* Essen des Tages aus dem Essensplan ({gerichte, plan}). */
  function essen(daten, iso) {
    if (!daten || !daten.plan || !daten.plan[iso]) return [];
    var gerichte = daten.gerichte || [];
    var e = daten.plan[iso];
    // Nachmittag nur, wenn er im Essensplan eingeschaltet ist.
    var plaetze = daten.nachmittag ? [["mittag", "Mittag"], ["nachmittag", "Nachmittag"], ["abend", "Abend"]] : [["mittag", "Mittag"], ["abend", "Abend"]];
    return plaetze.map(function (m) {
      var wert = e[m[0]];
      // Freitext wie "Essen bei Oma" steht als "text:…" im Plan.
      if (typeof wert === "string" && wert.indexOf("text:") === 0) return { mahlzeit: m[1], name: wert.slice(5), schnell: false, freitext: true };
      var g = wert && gerichte.find(function (x) { return x.id === wert; });
      return g ? { mahlzeit: m[1], name: g.name, schnell: !!g.schnell } : null;
    }).filter(Boolean);
  }

  /* Ferien- oder Urlaubszeitraum („Ferien“, „Osterferien Benno“, „Urlaub an der Nordsee“)? Die stehen tagelang
     im Kalender und sind nichts, was heute ansteht. Eintägiges nur, wenn höchstens Namen dabeistehen,
     damit „Urlaub einreichen“ oder „Anmeldung Osterferien“ sichtbar bleibt. */
  function istFreizeitraum(t) {
    var worte = String(t.titel || "").toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean);
    var frei = /(ferien|urlaub)$/;
    if (!worte.some(function (w) { return frei.test(w); })) return false;
    if (t.mehrtaegig) return true;
    return !t.uhrzeit && worte.every(function (w) {
      return frei.test(w) || /^(matthias|maike|benno|tilda|eddy|opa|familie|schule|kita|nrw|und)$/.test(w);
    });
  }

  /* Termine des Tages: ganztägige zuerst, dann nach Uhrzeit. Doppelte (gleicher Termin in zwei Kalendern) nur einmal,
     Ferien und Urlaub gar nicht (die Seite „Woche“ zeigt sie weiterhin). */
  function termine(liste, iso) {
    var gesehen = {};
    return (liste || []).filter(function (t) {
      if (t.datum !== iso || istFreizeitraum(t)) return false;
      var k = t.titel + "|" + (t.uhrzeit || "");
      if (gesehen[k]) return false;
      gesehen[k] = true;
      return true;
    }).sort(function (a, b) {
      var x = a.uhrzeit || "", y = b.uhrzeit || "";
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }

  global.HeuteLogik = { KITATERMINE: KITATERMINE, kitatermine: kitatermine, kommendeKitatermine: kommendeKitatermine, FAMILIENTERMINE: FAMILIENTERMINE, familientermine: familientermine, SCHULTERMINE: SCHULTERMINE, OGS_FERIEN: OGS_FERIEN, schultermine: schultermine, kommendeSchultermine: kommendeSchultermine, FERIEN: FERIEN, FERIEN_BEKANNT_BIS: FERIEN_BEKANNT_BIS, HINWEISE: HINWEISE, hinweise: hinweise, inFerien: inFerien, essen: essen, termine: termine, wochentag: wochentag };
})(typeof window !== "undefined" ? window : globalThis);
