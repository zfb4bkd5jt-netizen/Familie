/* Taschengeld: Oberfläche. Regeln und Beträge in logik.js. */
(function () {
  "use strict";

  var T = window.TaschengeldLogik;
  var TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  var NAMEN = { taschengeld: "Taschengeld", nachtrag: "Taschengeld von früher", fluchgeld: "Fluchgeld" };

  var $ = function (id) { return document.getElementById(id); };
  var zaehler = {};
  var neueMuenze = false;
  var uhr = null;

  function el(tag, attrs, kinder) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k.indexOf("on") === 0) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kinder || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  function zwei(n) { return String(n).padStart(2, "0"); }
  function tagText(d) { return TAGE[d.getDay()] + " " + zwei(d.getDate()) + "." + zwei(d.getMonth() + 1) + "."; }
  function zeitText(isoZeit) { var d = new Date(isoZeit); return tagText(d) + ", " + zwei(d.getHours()) + ":" + zwei(d.getMinutes()); }

  function laden() { return T.daten(Familie.laden(T.KEY, null)); }

  /* Frisch laden, ändern, speichern: so geht nichts verloren, was inzwischen vom anderen Handy kam. */
  function aendern(fn) {
    var d = laden();
    fn(d);
    Familie.speichern(T.KEY, d);
    zeichnen();
  }

  function hinweis(text, zurueck) {
    clearTimeout(uhr);
    var box = $("hinweis");
    box.replaceChildren(el("span", { text: text }), el("button", { type: "button", text: "Rückgängig", onclick: function () { box.hidden = true; zurueck(); } }));
    box.hidden = false;
    uhr = setTimeout(function () { box.hidden = true; }, 6000);
  }

  /* ---------- Aktionen ---------- */

  function geflucht(wer) {
    var id = Familie.id();
    neueMuenze = true;
    aendern(function (d) { T.fluchEintragen(d, wer, new Date().toISOString(), id); });
    hinweis(wer + ": Münze ist im Glas", function () { aendern(function (d) { T.fluchEntfernen(d, id); }); });
  }

  function fluchLoeschen(f) {
    aendern(function (d) { T.fluchEntfernen(d, f.id); });
    hinweis("Eintrag gelöscht", function () {
      aendern(function (d) { if (!d.fluche.some(function (x) { return x.id === f.id; })) d.fluche.push(f); });
    });
  }

  function zahlen(art) {
    var am = new Date().toISOString(), von = Familie.ich();
    aendern(function (d) {
      if (art === "taschengeld") T.taschengeldZahlen(d, Familie.heute(), am, von);
      else if (art === "nachtrag") T.nachtragZahlen(d, am, von);
      else T.fluchgeldZahlen(d, am, von);
    });
    hinweis(NAMEN[art] + " ist in der Spardose", function () { zuruecknehmen(art, am); });
  }

  function zuruecknehmen(art, am) {
    aendern(function (d) {
      T.zahlungen(d).forEach(function (z) { if (z.art === art && z.am === am) T.zahlungZuruecknehmen(d, z); });
    });
  }

  /* ---------- Anzeige ---------- */

  function zahlZeile(art, titel, info, betrag) {
    return el("div", { class: "art" }, [
      el("div", {}, [el("strong", { text: titel }), el("small", { text: info })]),
      el("b", { text: T.euro(betrag) }),
      el("button", { class: "knopf klein", type: "button", text: "✓ Gezahlt", "aria-label": titel + " gezahlt", onclick: function () { zahlen(art); } })
    ]);
  }

  /* Eine Münze je Fluch in der Farbe der Person, älteste unten. */
  function glasZeichnen(fluche) {
    var NS = "http://www.w3.org/2000/svg";
    var svg = $("glas");
    svg.innerHTML = '<rect class="deckel" x="48" y="4" width="94" height="20" rx="8"/>' +
      '<path class="bauch" d="M56 28h78c0 14 34 18 34 44v98a24 24 0 0 1-24 24H46a24 24 0 0 1-24-24V72c0-26 34-30 34-44z"/>';
    var p = T.muenzPlaetze(fluche.length);
    p.plaetze.forEach(function (ort, i) {
      var g = document.createElementNS(NS, "g");
      g.setAttribute("class", "muenze" + (neueMuenze && i === fluche.length - 1 ? " neu" : ""));
      g.style.setProperty("--f", T.farbe(fluche[i].wer));
      g.innerHTML = '<circle cx="' + ort[0] + '" cy="' + ort[1] + '" r="' + p.r + '"/>' +
        (p.r >= 12 ? '<text x="' + ort[0] + '" y="' + (ort[1] + 4) + '">' + T.FLUCHGELD + "</text>" : "");
      svg.appendChild(g);
    });
    neueMuenze = false;
  }

  function zeichnen() {
    var d = laden();
    var sonntage = T.offeneSonntage(d, Familie.heute());
    var offen = T.offeneFluche(d);
    var fluchgeld = T.summe(offen);
    var anzahl = offen.length + " × geflucht";

    $("spardose").textContent = T.euro(T.spardose(d));

    var arten = [];
    var nachtraege = T.offeneNachtraege(d);
    if (nachtraege.length) arten.push(zahlZeile("nachtrag", NAMEN.nachtrag, "noch nicht gezahlt", T.summe(nachtraege)));
    if (sonntage.length) {
      arten.push(zahlZeile("taschengeld", "Taschengeld", sonntage.length > 3 ? sonntage.length + " Sonntage"
        : sonntage.map(function (s) { return tagText(Familie.ausIso(s)); }).join(", "), sonntage.length * T.TASCHENGELD));
    }
    if (offen.length) arten.push(zahlZeile("fluchgeld", "Fluchgeld", anzahl, fluchgeld));
    $("zahlen").replaceChildren.apply($("zahlen"), [el("h3", { text: "Noch zu zahlen" })].concat(arten.length ? arten
      : [el("p", { class: "alles-gezahlt", text: "Alles gezahlt. Sonntags kommen " + T.euro(T.TASCHENGELD) + " Taschengeld dazu." })]));

    glasZeichnen(offen.slice().reverse());
    T.FLUCHER.forEach(function (n) {
      var k = offen.filter(function (f) { return f.wer === n; }).length;
      zaehler[n].textContent = k ? k + " ×" : "";
    });
    $("glas").setAttribute("aria-label", "Fluchglas mit " + offen.length + (offen.length === 1 ? " Münze" : " Münzen"));
    $("glas-betrag").textContent = T.euro(fluchgeld);
    $("glas-anzahl").textContent = offen.length ? anzahl : "Glas ist leer";

    $("fluche-bereich").hidden = !offen.length;
    $("fluche").replaceChildren.apply($("fluche"), offen.map(function (f) {
      return el("div", { class: "zeile" }, [
        el("span", { class: "bild person", style: "--f:" + T.farbe(f.wer), "aria-hidden": "true", text: f.wer.charAt(0) }),
        el("div", {}, [el("span", { text: f.wer }), el("small", { text: zeitText(f.zeit) })]),
        el("b", { text: T.euro(f.betrag) }),
        el("button", { class: "weg", type: "button", text: "✕", "aria-label": "Eintrag von " + f.wer + " löschen", onclick: function () { fluchLoeschen(f); } })
      ]);
    }));

    var zahlungen = T.zahlungen(d);
    $("verlauf-bereich").hidden = !zahlungen.length;
    $("verlauf").replaceChildren.apply($("verlauf"), zahlungen.map(function (z) {
      var tg = z.art !== "fluchgeld";
      var wofuer = tg ? z.eintraege.length > 1 ? z.eintraege.length + " Sonntage" : ""
        : z.eintraege.map(function (f) { return f.wer + " " + tagText(new Date(f.zeit)); }).join(" · ");
      return el("div", { class: "zeile" }, [
        el("span", { class: "bild " + (tg ? "taschengeld" : "fluchgeld"), "aria-hidden": "true", text: tg ? "T" : "F" }),
        el("div", {}, [el("span", { text: NAMEN[z.art] }),
          el("small", { text: zeitText(z.am) + " · " + z.von }), wofuer ? el("small", { text: wofuer }) : null]),
        el("b", { text: T.euro(z.betrag) }),
        el("button", { class: "weg", type: "button", text: "✕", "aria-label": "Zahlung zurücknehmen", onclick: function () {
          if (confirm("Diese Zahlung zurücknehmen? Der Betrag steht danach wieder als offen da.")) zuruecknehmen(z.art, z.am);
        } })
      ]);
    }));
  }

  T.FLUCHER.forEach(function (n) {
    $("flucher").appendChild(el("button", { type: "button", style: "--f:" + T.farbe(n), onclick: function () { geflucht(n); } }, [
      el("span", { class: "punkt", "aria-hidden": "true" }), el("span", { class: "name", text: n }), zaehler[n] = el("span", { class: "anzahl" })
    ]));
  });
  window.addEventListener("familie:aktualisiert", zeichnen);
  window.addEventListener("storage", zeichnen);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) zeichnen(); });
  zeichnen();
})();
