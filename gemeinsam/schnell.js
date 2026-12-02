/*
 * Schnell-Plus auf der Startseite: mit einem Tipp etwas auf die Einkaufsliste setzen
 * oder eine Aufgabe anlegen, ohne erst das Modul zu öffnen.
 * Braucht familie.js, essen/logik.js (EssenLogik) und aufgaben/aufgaben-daten.js (Aufgaben).
 * Einkauf: wie beim Siri-Kurzbefehl („Milch und Butter“, „dm: Zahnpasta“), landet in der laufenden
 * Einkaufswoche (Fr–Do) unter "familie.essen.v1". Ohne gewählte Liste gilt die gelernte Zuordnung, sonst LIDL.
 */
(function () {
  "use strict";

  var ESSEN_KEY = "familie.essen.v1";
  var WOCHENBEGINN = 5;           // Freitag, wie im Essensplan
  var STANDARDLISTE = "lidl";
  var L = window.EssenLogik;

  var art = "einkauf";            // einkauf | aufgabe
  var liste = null;               // null = automatisch
  var personId = null;
  var wann = "heute";             // heute | morgen

  function $(id) { return document.getElementById(id); }

  function knopfReihe(box, eintraege, aktiv, waehlen) {
    box.textContent = "";
    eintraege.forEach(function (e) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "s-wahl" + (e[0] === aktiv ? " an" : "");
      b.textContent = e[1];
      b.setAttribute("aria-pressed", e[0] === aktiv ? "true" : "false");
      b.addEventListener("click", function () { waehlen(e[0]); zeichnen(); });
      box.appendChild(b);
    });
  }

  function zeichnen() {
    knopfReihe($("s-art"), [["einkauf", "🛒 Einkauf"], ["aufgabe", "✅ Aufgabe"]], art, function (a) { art = a; });
    $("s-einkauf").hidden = art !== "einkauf";
    $("s-aufgabe").hidden = art !== "aufgabe";
    $("s-text").placeholder = art === "einkauf" ? "z. B. Milch und Butter" : "z. B. Kita-Formular abgeben";
    knopfReihe($("s-listen"), [[null, "Automatisch"]].concat(L.EINKAUFSLISTEN), liste, function (l) { liste = l; });
    knopfReihe($("s-personen"), [[null, "Alle"]].concat(Familie.personen().map(function (p) { return [p.id, p.name]; })),
      personId, function (p) { personId = p; });
    knopfReihe($("s-wann"), [["heute", "Heute"], ["morgen", "Morgen"]], wann, function (w) { wann = w; });
  }

  function oeffnen() {
    zeichnen();
    $("s-text").value = "";
    $("schnell-dialog").showModal();
    setTimeout(function () { $("s-text").focus(); }, 50);
  }

  function meldung(text) {
    var m = $("s-meldung");
    m.textContent = text;
    m.hidden = false;
    clearTimeout(meldung.uhr);
    meldung.uhr = setTimeout(function () { m.hidden = true; }, 3500);
  }

  function listenName(id) {
    var l = L.EINKAUFSLISTEN.find(function (x) { return x[0] === id; });
    return l ? l[1] : id;
  }

  function sichern(ev) {
    ev.preventDefault();
    var text = $("s-text").value.trim();
    if (!text) { $("s-text").focus(); return; }
    if (art === "einkauf") {
      var daten = Familie.laden(ESSEN_KEY, null) || { version: 1, gerichte: [], plan: {}, einkauf: {} };
      var namen = L.textAufListe(daten, text, {
        idBasis: "plus-" + Familie.id(), wer: Familie.ich(), wochenbeginn: WOCHENBEGINN, standard: STANDARDLISTE, liste: liste,
        listenIds: L.EINKAUFSLISTEN.map(function (x) { return x[0]; })
      });
      if (!namen.length) { $("s-text").focus(); return; }
      Familie.speichern(ESSEN_KEY, daten);
      var k = L.isoDatum(L.wochenStart(new Date(), WOCHENBEGINN));
      var ziele = {};
      daten.einkauf[k].extra.slice(-namen.length).forEach(function (x) { ziele[listenName(x.liste)] = true; });
      meldung("🛒 " + namen.join(", ") + " → " + Object.keys(ziele).join(", "));
      window.dispatchEvent(new CustomEvent("familie:aktualisiert", { detail: { key: ESSEN_KEY } }));
    } else {
      var d = new Date();
      if (wann === "morgen") d.setDate(d.getDate() + 1);
      var a = Aufgaben.speichern({ titel: text, personId: personId, start: Familie.isoDatum(d), wiederholung: { art: "keine" } });
      var p = a.personId && Familie.person(a.personId);
      meldung("✅ " + a.titel + (p ? " für " + p.name : "") + (wann === "morgen" ? ", morgen" : ", heute"));
      window.dispatchEvent(new CustomEvent("familie:aktualisiert", { detail: { key: "familie.aufgaben.v1" } }));
    }
    $("schnell-dialog").close();
  }

  if (!L || !window.Aufgaben || !$("schnell-dialog")) return;
  $("schnell-knopf").addEventListener("click", oeffnen);
  $("s-abbrechen").addEventListener("click", function () { $("schnell-dialog").close(); });
  $("schnell-form").addEventListener("submit", sichern);
})();
