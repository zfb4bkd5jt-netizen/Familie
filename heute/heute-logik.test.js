// Tests für die Heute-Ansicht: node --test heute/heute-logik.test.js
"use strict";
const test = require("node:test");
const assert = require("assert");
require("./heute-logik.js");
const L = globalThis.HeuteLogik;

test("Sport-Hinweis nur Mo und Do", () => {
  assert.strictEqual(L.hinweise("2026-11-30").length, 1);   // Mo
  assert.strictEqual(L.hinweise("2026-12-03").length, 1);   // Do
  assert.strictEqual(L.hinweise("2026-12-01").length, 0);   // Di
  assert.strictEqual(L.hinweise("2026-11-27").length, 0);   // Fr
});
const sport = iso => L.hinweise(iso).filter(h => h.id === "benno-sport").length;
test("kein Sport in den Ferien und an Feiertagen, sonst bis Schuljahresende", () => {
  assert.strictEqual(sport("2026-12-28"), 0);   // Mo, Weihnachtsferien
  assert.strictEqual(sport("2027-01-04"), 0);   // Mo, Weihnachtsferien
  assert.strictEqual(sport("2027-01-07"), 1);   // Do, wieder Schule
  assert.strictEqual(sport("2027-02-11"), 1);   // Do, 2. Halbjahr (Mo 08.02. ist Rosenmontag, frei)
  assert.strictEqual(sport("2027-03-22"), 0);   // Mo, Osterferien
  assert.strictEqual(sport("2027-04-05"), 1);   // Mo nach Ostern
  assert.strictEqual(sport("2027-05-06"), 0);   // Do, Christi Himmelfahrt
  assert.strictEqual(sport("2027-05-17"), 0);   // Mo, Pfingstmontag
  assert.strictEqual(sport("2027-05-27"), 0);   // Do, Fronleichnam
  assert.strictEqual(sport("2027-07-15"), 1);   // Do, letzte Schulwoche
  assert.strictEqual(sport("2027-07-19"), 0);   // Mo, Sommerferien
  assert.strictEqual(sport("2027-09-02"), 0);   // neues Schuljahr: Stundenplan noch offen
});
test("Erinnerung, Ferien fürs neue Schuljahr nachzutragen", () => {
  assert.ok(!L.hinweise("2027-06-28").some(h => h.id === "ferien-nachtragen"));
  assert.ok(L.hinweise("2027-07-05").some(h => h.id === "ferien-nachtragen"));
});
test("Ferienzeiträume sind sortiert und gültig", () => {
  L.FERIEN.forEach((f, i) => {
    assert.ok(f[0] <= f[1], f.join(" bis "));
    if (i) assert.ok(L.FERIEN[i - 1][1] < f[0]);
  });
  assert.ok(L.FERIEN[L.FERIEN.length - 1][1] <= L.FERIEN_BEKANNT_BIS);
});
test("nicht doppelt, wenn der Google Kalender schon erinnert", () => {
  assert.strictEqual(L.hinweise("2026-11-30", [{ titel: "🎽 Sportzeug für Benno mitgeben" }]).length, 0);
});
test("Essen des Tages", () => {
  const d = { gerichte: [{ id: "a", name: "Lasagne" }, { id: "b", name: "Pfannkuchen" }],
    plan: { "2026-11-28": { mittag: "b", abend: "a" }, "2026-11-29": { abend: "weg" } } };
  assert.deepStrictEqual(L.essen(d, "2026-11-28").map(m => m.mahlzeit + ": " + m.name), ["Mittag: Pfannkuchen", "Abend: Lasagne"]);
  assert.deepStrictEqual(L.essen(d, "2026-11-29"), []);
  assert.deepStrictEqual(L.essen(null, "2026-11-29"), []);
});
test("Nachmittag nur, wenn eingeschaltet", () => {
  const d = { gerichte: [{ id: "a", name: "Lasagne" }], plan: { "2026-12-05": { nachmittag: "text:Obst", abend: "a" } } };
  assert.deepStrictEqual(L.essen(d, "2026-12-05").map(m => m.mahlzeit), ["Abend"]);
  d.nachmittag = true;
  assert.deepStrictEqual(L.essen(d, "2026-12-05").map(m => m.mahlzeit + ": " + m.name), ["Nachmittag: Obst", "Abend: Lasagne"]);
});
test("Termine sortiert, ganztags zuerst, doppelte raus", () => {
  const t = L.termine([
    { titel: "Zahnarzt", datum: "2026-11-30", uhrzeit: "15:00" },
    { titel: "Kita-Fest", datum: "2026-11-30", uhrzeit: "10:00" },
    { titel: "Kita-Fest", datum: "2026-11-30", uhrzeit: "10:00" },
    { titel: "Restmüll", datum: "2026-11-30", uhrzeit: null },
    { titel: "Morgen", datum: "2026-12-01", uhrzeit: "09:00" }
  ], "2026-11-30");
  assert.deepStrictEqual(t.map(x => x.titel), ["Restmüll", "Kita-Fest", "Zahnarzt"]);
});
test("Freitext aus dem Essensplan erscheint in Heute", () => {
  const daten = { gerichte: [{ id: "a", name: "Nudeln", schnell: true }], plan: { "2026-11-28": { mittag: "text:Wurst am W-Markt", abend: "a" } } };
  assert.deepStrictEqual(L.essen(daten, "2026-11-28"), [
    { mahlzeit: "Mittag", name: "Wurst am W-Markt", schnell: false, freitext: true },
    { mahlzeit: "Abend", name: "Nudeln", schnell: true }
  ]);
});
test("bewegliche Ferientage laut Elternbrief: kein Sport, kein Bus", () => {
  assert.ok(L.inFerien("2027-02-08"));   // Rosenmontag
  assert.ok(L.inFerien("2027-05-07"));   // Freitag nach Himmelfahrt
  assert.ok(L.inFerien("2027-05-28"));   // Freitag nach Fronleichnam
  assert.ok(!L.inFerien("2027-02-09"));
  assert.strictEqual(sport("2027-02-08"), 0);
});
test("Schultermine erscheinen am Tag, Vorbereitung am Vortag", () => {
  const ids = iso => L.hinweise(iso).map(h => h.id);
  assert.ok(ids("2026-12-09").includes("schule-2026-12-09"));          // Verkehrstheater Hubenfeld
  assert.ok(!ids("2026-12-08").includes("schule-2026-12-08"));         // Gosenbach nicht
  assert.ok(ids("2027-02-03").includes("schule-vorher-2027-02-04"));   // Kostüm bereitlegen
  assert.ok(ids("2027-02-04").includes("schule-2027-02-04"));
  assert.strictEqual(L.hinweise("2026-12-01").length, 0);              // Vorlesewettbewerb nur Klasse 2–4
  assert.ok(L.hinweise("2026-12-17").some(h => /Kuchen-Waffel/.test(h.text)));
  assert.ok(L.hinweise("2026-12-18").some(h => /Fundsachen/.test(h.text)));      // Elternbrief 10.12.
  assert.ok(ids("2026-12-18").includes("schule-2026-12-18-fruehstueck"));  // Elternbrief 11.12.: Mitbringsel einkaufen
  assert.ok(ids("2026-12-18").includes("schule-2026-12-18"));              // Fundsachen bleibt
  assert.ok(ids("2026-12-20").includes("schule-vorher-2026-12-21"));       // Tüte packen, nussfrei
  assert.ok(L.hinweise("2026-12-20").some(h => /Walnüss/.test(h.text) && /Turnbeutel/.test(h.text)));
  assert.ok(ids("2026-12-21").includes("schule-2026-12-21"));
  assert.ok(ids("2026-12-21").includes("schule-vorher-2026-12-22"));
  assert.ok(ids("2026-12-22").includes("schule-2026-12-22"));
  assert.ok(L.inFerien("2026-12-23") && !L.inFerien("2026-12-22"));
});
test("Schultermine liegen an Schultagen und sind sortiert", () => {
  const ids = L.SCHULTERMINE.map(t => t.datum + (t.id ? "-" + t.id : ""));
  assert.strictEqual(new Set(ids).size, ids.length);                    // ids eindeutig
  L.SCHULTERMINE.forEach((t, i) => {
    const w = L.wochentag(t.datum);
    assert.ok(w >= 1 && w <= 5, t.datum);
    assert.ok(!L.inFerien(t.datum), t.datum);
  });
  const k = L.kommendeSchultermine("2026-11-29");
  assert.strictEqual(k[0].datum, "2026-12-07");
  assert.ok(!L.kommendeSchultermine("2027-07-07").some(t => t.datum < "2027-07-07"));
});
test("Elternbrief 17.12.: Ganztagskonferenz 09.02. und Schulstart 07.01.", () => {
  const ids = iso => L.hinweise(iso).map(h => h.id);
  assert.ok(ids("2026-12-17").includes("schule-2026-12-17-bedarfsabfrage"));
  assert.ok(ids("2026-12-17").includes("schule-2026-12-17"));              // Waffeltag bleibt
  assert.ok(ids("2026-12-21").includes("schule-vorher-2026-12-22-bedarfsabfrage"));
  assert.ok(ids("2026-12-22").includes("schule-2026-12-22-bedarfsabfrage"));
  assert.ok(ids("2026-12-22").includes("schule-2026-12-22"));              // letzter Schultag bleibt
  assert.ok(ids("2027-01-06").includes("schule-vorher-2027-01-07"));
  assert.ok(ids("2027-01-07").includes("schule-2027-01-07-anmeldung-0902"));
  assert.ok(ids("2027-02-08").includes("schule-vorher-2027-02-09"));
  assert.ok(L.hinweise("2027-02-09").some(h => /Ganztagskonferenz/.test(h.text) && /Arbeitsplan/.test(h.text)));
  assert.ok(L.inFerien("2027-01-06") && !L.inFerien("2027-01-07"));
});
test("Neujahrs-Klassenfest 14.01. mit Vorabend-Hinweis", () => {
  const ids = iso => L.hinweise(iso).map(h => h.id);
  assert.ok(ids("2027-01-13").includes("schule-vorher-2027-01-14-klassenfest"));
  assert.ok(ids("2027-01-14").includes("schule-2027-01-14-klassenfest"));
  assert.ok(L.hinweise("2027-01-14").some(h => /Klassenfest/.test(h.text) && /15:30/.test(h.text)));
});
test("Familientermin Straßen-Weihnachtsfeier 18.12. mit Vorabend-Hinweis", () => {
  const ids = iso => L.hinweise(iso).map(h => h.id);
  assert.ok(ids("2026-12-18").includes("familie-2026-12-18-strassenfeier"));
  assert.ok(ids("2026-12-18").includes("schule-2026-12-18"));             // Fundsachen bleibt
  assert.ok(ids("2026-12-17").includes("familie-vorher-2026-12-18-strassenfeier"));
  assert.ok(L.hinweise("2026-12-18").some(h => /17:00/.test(h.text) && /Becher/.test(h.text)));
  assert.ok(!L.kommendeSchultermine("2026-12-12").some(t => t.id === "strassenfeier")); // nicht in der Schul-Übersicht
  const alle = L.FAMILIENTERMINE.map(t => t.datum + "-" + t.id);
  assert.strictEqual(new Set(alle).size, alle.length);
});

test("Lenas Geburtstagsparty 22.05.2027 mit Zusage bis 01.05.", () => {
  const ids = iso => L.hinweise(iso).map(h => h.id);
  assert.ok(ids("2027-04-30").includes("familie-vorher-2027-05-01-lena-zusage"));
  assert.ok(ids("2027-05-01").includes("familie-2027-05-01-lena-zusage"));
  assert.ok(ids("2027-05-21").includes("familie-vorher-2027-05-22-lena-geburtstag"));
  assert.ok(ids("2027-05-22").includes("familie-2027-05-22-lena-geburtstag"));
  assert.ok(L.hinweise("2027-05-22").some(h => /19:30/.test(h.text) && /Lena/.test(h.text)));
});

test("Kita-Termine Tilda: Teamsitzung 18.12. mit Vorabend, Weihnachtsfeier 22.12.", () => {
  const ids = iso => L.hinweise(iso).map(h => h.id);
  assert.ok(ids("2026-12-18").includes("kita-2026-12-18-teamsitzung"));
  assert.ok(ids("2026-12-18").includes("familie-2026-12-18-strassenfeier"));   // bleibt
  assert.ok(ids("2026-12-17").includes("kita-vorher-2026-12-18-teamsitzung"));
  assert.ok(L.hinweise("2026-12-18").some(h => /14:00/.test(h.text)));
  assert.ok(ids("2026-12-22").includes("kita-2026-12-22-weihnachtsfeier"));
  assert.ok(ids("2026-12-22").includes("schule-2026-12-22"));                  // Bennos letzter Schultag bleibt
  assert.ok(!L.kommendeSchultermine("2026-12-12").some(t => t.id === "teamsitzung")); // nicht bei Benno
  assert.deepStrictEqual(L.kommendeKitatermine("2026-12-19").map(t => t.id), ["weihnachtsfeier"]);
  const alle = L.KITATERMINE.map(t => t.datum + "-" + t.id);
  assert.strictEqual(new Set(alle).size, alle.length);
});
test("Ferien und Urlaub stehen nicht bei den heutigen Terminen", () => {
  const tag = "2026-12-28";
  const sichtbar = (titel, extra) => L.termine([Object.assign({ datum: tag, titel, uhrzeit: null }, extra)], tag).length === 1;
  ["Ferien", "Osterferien Benno", "Sommerferien", "Urlaub", "Urlaub Maike", "🏖️ Urlaub"].forEach(t => assert.ok(!sichtbar(t), t));
  assert.ok(!sichtbar("Urlaub an der Nordsee", { mehrtaegig: true }));
  ["Urlaub einreichen", "Anmeldung Osterferien", "Ferienspiele", "Schule zu", "Benno Geburtstag"].forEach(t => assert.ok(sichtbar(t), t));
  assert.ok(sichtbar("Urlaub besprechen", { uhrzeit: "20:00" }));
  assert.ok(sichtbar("IPA Fraunhofer", { mehrtaegig: true }));
});
