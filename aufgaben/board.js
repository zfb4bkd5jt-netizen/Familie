/*
 * Board-Ansicht (Kanban) der Aufgaben: Spalten Offen, Diese Woche, Läuft, Erledigt.
 * Braucht aufgaben-daten.js (Aufgaben) und aufgaben.js (AufgabenUI), optional essen/logik.js
 * (Schritt auf die Einkaufsliste setzen). Stellt global `AufgabenBoard` bereit.
 *
 * Bedienung: Spalten seitlich wischen oder oben antippen. Karte lange drücken und in eine
 * andere Spalte ziehen (am Computer einfach ziehen). Antippen öffnet das Ticket als Blatt.
 */
(function () {
  "use strict";

  var UI = window.AufgabenUI;
  if (!UI || !window.Aufgaben) return;
  var el = UI.el;
  var $ = function (sel) { return document.querySelector(sel); };
  var board = $("#board");
  var nav = $("#spalten-nav");
  var blatt = $("#ticket");
  var ESSEN_KEY = "familie.essen.v1";
  var L = window.EssenLogik;
  var offenId = null;          // Ticket, das gerade im Blatt offen ist
  var ersterAufbau = true;

  var WOCHENTAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  function kurzDatum(iso) {
    var d = Familie.ausIso(iso);
    return d.getDate() + "." + (d.getMonth() + 1) + ".";
  }
  function datumKurz(iso) {
    var t = Aufgaben.tageBis(iso);
    if (t === 0) return "heute";
    if (t === 1) return "morgen";
    if (t === -1) return "seit gestern";
    if (t < 0) return "seit " + -t + " Tagen";
    var d = Familie.ausIso(iso);
    return (t < 7 ? WOCHENTAGE[d.getDay()] + " " : "") + kurzDatum(iso);
  }

  function avatar(pid) {
    var p = pid ? Familie.person(pid) : null;
    if (!p) return null;
    return el("span", { class: "av", style: "background:" + p.farbe, title: p.name, text: p.name.charAt(0).toUpperCase() });
  }

  /* ---------- Karten ---------- */

  function karte(a, spalte) {
    var st = Aufgaben.status(a);
    var kat = Aufgaben.KATEGORIEN[a.kategorie];
    var routine = a.wiederholung.art !== "keine";
    var meta = [avatar(a.personId)];
    if (spalte === "erledigt") {
      var v = a.verlauf[a.verlauf.length - 1];
      meta.push(el("span", { class: "tag", text: "✓ " + (v ? kurzDatum(v.erledigtAm) : "") }));
    } else if (a.faellig) {
      var rot = st === "ueberfaellig" || st === "heute" || (st === "bald" && Aufgaben.tageBis(a.faellig) <= 1);
      meta.push(el("span", { class: "tag" + (rot ? " rot" : routine ? " rou" : ""), title: routine ? "Routine" : "", text: (routine ? "↻ " : "📅 ") + datumKurz(a.faellig) }));
    }
    if (a.kategorie !== "sonstiges") meta.push(el("span", { class: "tag", text: kat.symbol + " " + kat.name }));
    var fertig = a.schritte.filter(function (s) { return s.erledigt; }).length;
    if (a.schritte.length) meta.push(el("span", { class: "zaehler", text: "☑ " + fertig + "/" + a.schritte.length }));
    if (a.notizen.length) meta.push(el("span", { class: "zaehler", text: "💬 " + a.notizen.length }));
    var k = el("div", {
      class: "ticket" + (a.wichtig && spalte !== "erledigt" ? " wichtig" : "") + (spalte === "erledigt" ? " fertig" : ""),
      "data-id": a.id, role: "button", tabindex: "0",
      "aria-label": a.titel + ". Antippen zum Öffnen, lange drücken zum Verschieben."
    }, [
      el("div", { class: "t", text: a.titel }),
      el("div", { class: "m" }, meta)
    ]);
    if (a.schritte.length && spalte !== "erledigt") {
      var bar = el("div", { class: "fort" }, [el("i", { style: "width:" + Math.round(100 * fertig / a.schritte.length) + "%" })]);
      k.appendChild(bar);
    }
    return k;
  }

  /* ---------- Board zeichnen ---------- */

  function spalteIndex() {
    var s = board.children[0];
    if (!s) return 0;
    var breite = s.getBoundingClientRect().width + 11;
    return Math.max(0, Math.min(3, Math.round(board.scrollLeft / breite)));
  }

  function navAktualisieren() {
    var i = spalteIndex();
    [].forEach.call(nav.children, function (b, j) { b.setAttribute("aria-current", String(i === j)); });
  }

  function zuSpalte(i, sanft) {
    var s = board.children[i];
    if (!s) return;
    board.scrollTo({ left: s.offsetLeft - board.offsetLeft - parseFloat(getComputedStyle(board).paddingLeft), behavior: sanft ? "smooth" : "auto" });
  }

  function zeichnen() {
    var b = Aufgaben.board(Aufgaben.alle().filter(UI.passtZumFilter));
    var links = board.scrollLeft;
    nav.innerHTML = "";
    board.innerHTML = "";
    Aufgaben.SPALTEN.forEach(function (sp, i) {
      nav.appendChild(el("button", { type: "button", onclick: function () { zuSpalte(i, true); } }, [
        document.createTextNode(sp.kurz), el("b", { text: String(b[sp.id].length) })
      ]));
      var kopf = el("div", { class: "sp-kopf" }, [
        el("span", { class: "pkt", style: "background:" + sp.farbe }),
        el("span", { class: "sp-name" }, [el("span", { class: "lang", text: sp.name }), el("span", { class: "kurz", text: sp.kurz })]),
        el("span", { class: "z", text: String(b[sp.id].length) })
      ]);
      if (sp.id !== "erledigt") {
        kopf.appendChild(el("button", {
          type: "button", class: "plus-k", "aria-label": "Neu in " + sp.name, text: "＋",
          onclick: function () { UI.formularOeffnen(null, { start: null, spalte: sp.id }); }
        }));
      }
      var spalte = el("div", { class: "spalte", "data-spalte": sp.id }, [kopf]);
      b[sp.id].forEach(function (a) { spalte.appendChild(karte(a, sp.id)); });
      if (!b[sp.id].length) {
        spalte.appendChild(el("p", { class: "sp-leer", text: {
          offen: "Was irgendwann erledigt werden muss.",
          woche: "Nichts für diese Woche. 🎉",
          laeuft: "Was gerade jemand angefangen hat.",
          erledigt: "Hier landet, was fertig ist."
        }[sp.id] }));
      }
      board.appendChild(spalte);
    });
    if (ersterAufbau) { ersterAufbau = false; zuSpalte(1, false); } else board.scrollLeft = links;
    navAktualisieren();
    if (blatt.open && offenId) blattZeichnen();
  }

  board.addEventListener("scroll", function () {
    if (!ziehen) navAktualisieren();
  }, { passive: true });

  /* ---------- Ziehen (lange drücken) ---------- */

  var LANG = 350;          // ms bis zum Anheben
  var TOLERANZ = 10;       // px Bewegung, ab der es ein Wischen statt Drücken ist
  var druck = null;        // { karte, x, y, timer, art }
  var ziehen = null;       // { karte, geist, id, x, y, dx, dy, ziel }
  var klickSperre = false;

  function zielUnter(x, y) {
    if (ziehen) ziehen.geist.style.visibility = "hidden";
    var e = document.elementFromPoint(x, y);
    if (ziehen) ziehen.geist.style.visibility = "";
    var s = e && e.closest(".spalte");
    return s && board.contains(s) ? s : null;
  }

  function zielMarkieren(s) {
    if (ziehen.ziel === s) return;
    if (ziehen.ziel) { ziehen.ziel.classList.remove("ziel"); var alt = ziehen.ziel.querySelector(".drop"); if (alt) alt.remove(); }
    ziehen.ziel = s;
    if (s && s !== ziehen.start) {
      s.classList.add("ziel");
      s.appendChild(el("div", { class: "drop", text: "Hier loslassen" }));
    }
  }

  function anheben() {
    var k = druck.karte;
    var r = k.getBoundingClientRect();
    var geist = k.cloneNode(true);
    geist.classList.add("gezogen");
    geist.style.width = r.width + "px";
    document.body.appendChild(geist);
    ziehen = { karte: k, geist: geist, id: k.dataset.id, x: druck.x, y: druck.y, dx: druck.x - r.left, dy: druck.y - r.top, start: k.closest(".spalte"), ziel: null };
    k.classList.add("geist");
    document.body.classList.add("zieht");
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* egal */ }
    bewegen(druck.x, druck.y);
    druck = null;
    requestAnimationFrame(randScrollen);
  }

  function bewegen(x, y) {
    ziehen.x = x; ziehen.y = y;
    ziehen.geist.style.transform = "translate(" + (x - ziehen.dx) + "px," + (y - ziehen.dy) + "px) rotate(-3deg)";
    zielMarkieren(zielUnter(x, y));
  }

  function randScrollen() {
    if (!ziehen) return;
    var rand = 44, w = window.innerWidth, h = window.innerHeight;
    if (ziehen.x < rand) board.scrollLeft -= 10;
    else if (ziehen.x > w - rand) board.scrollLeft += 10;
    if (ziehen.y < 90) window.scrollBy(0, -8);
    else if (ziehen.y > h - 70) window.scrollBy(0, 8);
    zielMarkieren(zielUnter(ziehen.x, ziehen.y));
    requestAnimationFrame(randScrollen);
  }

  function loslassen(abbrechen) {
    if (druck) { clearTimeout(druck.timer); druck = null; }
    if (!ziehen) return;
    var z = ziehen;
    ziehen = null;
    z.geist.remove();
    z.karte.classList.remove("geist");
    document.body.classList.remove("zieht");
    if (z.ziel) { z.ziel.classList.remove("ziel"); var d = z.ziel.querySelector(".drop"); if (d) d.remove(); }
    klickSperre = true;
    setTimeout(function () { klickSperre = false; }, 400);
    if (abbrechen || !z.ziel || z.ziel === z.start) { navAktualisieren(); return; }
    statusSetzen(z.id, z.ziel.dataset.spalte);
  }

  /* Gemeinsam für Ziehen und die Status-Knöpfe im Blatt */
  function statusSetzen(id, ziel) {
    var vorher = Aufgaben.holen(id);
    var r = Aufgaben.verschieben(id, ziel);
    if (!r.ok) {
      UI.hinweis(r.grund === "routine"
        ? "Routinen kommen von selbst in „Diese Woche“. Zum Abhaken nach „Erledigt“ ziehen."
        : "Ist heute fällig und bleibt deshalb in „Diese Woche“. Zum Verschieben das Datum ändern.");
      UI.zeichnen();
      return;
    }
    UI.zeichnen();
    var name = Aufgaben.SPALTEN.find(function (s) { return s.id === ziel; }).name;
    var a = r.aufgabe;
    var text = ziel === "erledigt" && a && a.faellig ? "Erledigt. Nächstes Mal: " + UI.datumText(a.faellig) : "Verschoben nach „" + name + "“";
    UI.hinweis(text, { text: "Rückgängig", fn: function () {
      var jetzt = Aufgaben.holen(id);
      if (!jetzt) return;
      if (ziel === "erledigt") Aufgaben.rueckgaengig(id);
      else {
        if (Aufgaben.spalteVon(vorher) === "erledigt") { Aufgaben.speichern({ id: id, spalte: null }); Aufgaben.erledigen(id); }
        else Aufgaben.speichern({ id: id, spalte: vorher.spalte });
      }
      UI.zeichnen();
    } });
  }

  function druckStart(k, x, y, art) {
    druck = { karte: k, x: x, y: y, art: art };
    if (art === "touch") druck.timer = setTimeout(anheben, LANG);
  }

  // Touch: lange drücken, dann ziehen
  board.addEventListener("touchstart", function (ev) {
    var k = ev.target.closest(".ticket");
    if (!k || ev.touches.length > 1) return;
    druckStart(k, ev.touches[0].clientX, ev.touches[0].clientY, "touch");
  }, { passive: true });
  document.addEventListener("touchmove", function (ev) {
    var t = ev.touches[0];
    if (ziehen) { ev.preventDefault(); bewegen(t.clientX, t.clientY); return; }
    if (druck && (Math.abs(t.clientX - druck.x) > TOLERANZ || Math.abs(t.clientY - druck.y) > TOLERANZ)) {
      clearTimeout(druck.timer); druck = null;
    }
  }, { passive: false });
  document.addEventListener("touchend", function () { loslassen(false); });
  document.addEventListener("touchcancel", function () { loslassen(true); });
  board.addEventListener("contextmenu", function (ev) { if (ev.target.closest(".ticket")) ev.preventDefault(); });

  // Maus: ziehen, sobald sich die Maus bei gedrückter Taste bewegt
  board.addEventListener("mousedown", function (ev) {
    var k = ev.target.closest(".ticket");
    if (!k || ev.button !== 0) return;
    druckStart(k, ev.clientX, ev.clientY, "maus");
  });
  document.addEventListener("mousemove", function (ev) {
    if (ziehen) { bewegen(ev.clientX, ev.clientY); return; }
    if (druck && druck.art === "maus" && (Math.abs(ev.clientX - druck.x) > 6 || Math.abs(ev.clientY - druck.y) > 6)) {
      ev.preventDefault();
      anheben();
    }
  });
  document.addEventListener("mouseup", function () { loslassen(false); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && ziehen) loslassen(true); });

  board.addEventListener("click", function (ev) {
    var k = ev.target.closest(".ticket");
    if (!k || klickSperre) return;
    oeffnen(k.dataset.id);
  });
  board.addEventListener("keydown", function (ev) {
    var k = ev.target.closest(".ticket");
    if (k && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); oeffnen(k.dataset.id); }
  });

  /* ---------- Ticket-Blatt ---------- */

  function oeffnen(id) {
    offenId = id;
    blattZeichnen();
    if (!blatt.open) blatt.showModal();
  }

  function aendern(daten) {
    Aufgaben.speichern(Object.assign({ id: offenId }, daten));
    UI.zeichnen();
  }

  function zeitText(iso) {
    var d = new Date(iso);
    var tage = Math.round((Familie.ausIso(Familie.heute()) - Familie.ausIso(Familie.isoDatum(d))) / 86400000);
    var uhr = d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
    return tage === 0 ? "heute, " + uhr : tage === 1 ? "gestern" : kurzDatum(Familie.isoDatum(d));
  }

  function aufEinkaufsliste(a, s) {
    var daten = Familie.laden(ESSEN_KEY, null) || { version: 1, gerichte: [], plan: {}, einkauf: {} };
    var ids = L.EINKAUFSLISTEN.map(function (x) { return x[0]; });
    var namen = L.textAufListe(daten, s.text, { idBasis: "ticket-" + s.id, wer: Familie.ich(), wochenbeginn: 5, standard: "lidl", listenIds: ids });
    if (!namen.length) { UI.hinweis("Steht schon auf der Liste."); return; }
    Familie.speichern(ESSEN_KEY, daten);
    var k = L.isoDatum(L.wochenStart(new Date(), 5));
    var liste = daten.einkauf[k].extra.slice(-1)[0].liste;
    var name = (L.EINKAUFSLISTEN.find(function (x) { return x[0] === liste; }) || [liste, liste])[1];
    Aufgaben.schrittAendern(a.id, s.id, { einkauf: name });
    UI.hinweis("🛒 " + namen.join(", ") + " → " + name);
    UI.zeichnen();
  }

  function eingabeZeile(platzhalter, label, fn) {
    var input = el("input", { placeholder: platzhalter, "aria-label": label, enterkeyhint: "done" });
    var form = el("form", { class: "t-neu" }, [input, el("button", { class: "knopf klein", text: "Dazu" })]);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!input.value.trim()) return;
      fn(input.value);
      UI.zeichnen();
      var neu = blatt.querySelector("." + form.dataset.feld + " input");
      if (neu) neu.focus();
    });
    return form;
  }

  function blattZeichnen() {
    var a = Aufgaben.holen(offenId);
    if (!a) { blatt.close(); return; }
    var routine = a.wiederholung.art !== "keine";
    var spalte = Aufgaben.spalteVon(a);
    var scroll = blatt.scrollTop;
    blatt.innerHTML = "";

    blatt.appendChild(el("div", { class: "griff", "aria-hidden": "true" }));
    blatt.appendChild(el("h3", { id: "t-titel", text: a.titel }));
    var wer = [];
    if (a.angelegtVon) wer.push("angelegt von " + a.angelegtVon);
    if (a.angelegtAm) wer.push(kurzDatum(a.angelegtAm));
    if (wer.length) blatt.appendChild(el("p", { class: "leise t-sub", text: wer.join(" · ") }));

    // Status
    if (routine) {
      blatt.appendChild(el("p", { class: "t-routine" }, [
        el("span", { text: "↻ Routine, " + UI.rhythmusText(a.wiederholung).replace("🔁 ", "") + (a.faellig ? ". Dran: " + UI.datumText(a.faellig) : "") })
      ]));
      blatt.appendChild(el("div", { class: "t-status" }, [
        el("button", { type: "button", class: "knopf", text: "✓ Erledigt", onclick: function () { blatt.close(); statusSetzen(a.id, "erledigt"); } })
      ]));
    } else {
      blatt.appendChild(el("div", { class: "t-status", role: "group", "aria-label": "Status" }, Aufgaben.SPALTEN.map(function (sp) {
        return el("button", { type: "button", "aria-pressed": String(spalte === sp.id), text: sp.kurz, onclick: function () {
          if (spalte !== sp.id) statusSetzen(a.id, sp.id);
        } });
      })));
    }

    // Felder
    var personWahl = el("select", { "aria-label": "Wer kümmert sich?", onchange: function () { aendern({ personId: this.value || null }); } },
      [el("option", { value: "", text: "alle / offen" })].concat(Familie.personen().map(function (p) {
        return el("option", { value: p.id, text: p.name });
      })));
    personWahl.value = a.personId || "";
    var datum = el("input", { type: "date", "aria-label": "Bis wann?", value: a.faellig || "", onchange: function () {
      if (!this.value && routine) { this.value = a.faellig; return; }
      aendern({ start: this.value || null });
    } });
    var art = el("select", { "aria-label": "Art", onchange: function () { aendern({ kategorie: this.value }); } },
      Object.keys(Aufgaben.KATEGORIEN).map(function (k) {
        return el("option", { value: k, text: Aufgaben.KATEGORIEN[k].symbol + " " + Aufgaben.KATEGORIEN[k].name });
      }));
    art.value = a.kategorie;
    var wichtig = el("button", { type: "button", class: "t-wichtig", "aria-pressed": String(a.wichtig), text: a.wichtig ? "● ja" : "○ nein",
      onclick: function () { aendern({ wichtig: !a.wichtig }); } });
    blatt.appendChild(el("div", { class: "t-felder" }, [
      el("label", { class: "t-feld" }, [el("small", { text: "Wer kümmert sich?" }), personWahl]),
      el("label", { class: "t-feld" }, [el("small", { text: routine ? "Nächstes Mal" : "Bis wann?" }), datum]),
      el("label", { class: "t-feld" }, [el("small", { text: "Art" }), art]),
      el("div", { class: "t-feld" }, [el("small", { text: "Wichtig" }), wichtig])
    ]));

    if (a.notiz) blatt.appendChild(el("p", { class: "t-notiz", text: a.notiz }));

    // Schritte
    var fertig = a.schritte.filter(function (s) { return s.erledigt; }).length;
    blatt.appendChild(el("h2", { text: a.schritte.length ? "Schritte · " + fertig + " von " + a.schritte.length : "Schritte" }));
    var liste = el("div", { class: "t-schritte" });
    a.schritte.forEach(function (s) {
      var rechts = s.einkauf
        ? el("small", { class: "t-einkauf", text: "→ " + s.einkauf })
        : !s.erledigt && L ? el("button", { type: "button", class: "t-mini", title: "Auf die Einkaufsliste", "aria-label": "„" + s.text + "“ auf die Einkaufsliste", text: "🛒",
          onclick: function () { aufEinkaufsliste(a, s); } }) : null;
      liste.appendChild(el("div", { class: "check" + (s.erledigt ? " ok" : "") }, [
        el("button", { type: "button", class: "k", role: "checkbox", "aria-checked": String(!!s.erledigt), "aria-label": s.text, text: s.erledigt ? "✓" : "",
          onclick: function () { Aufgaben.schrittAendern(a.id, s.id, { erledigt: !s.erledigt }); UI.zeichnen(); } }),
        el("span", { class: "c-text", text: s.text }),
        rechts,
        el("button", { type: "button", class: "t-mini weg", "aria-label": "Schritt löschen: " + s.text, text: "×",
          onclick: function () { Aufgaben.schrittLoeschen(a.id, s.id); UI.zeichnen(); } })
      ]));
    });
    blatt.appendChild(liste);
    var sf = eingabeZeile("Schritt hinzufügen, z. B. Papier kaufen", "Neuer Schritt", function (t) { Aufgaben.schrittHinzufuegen(a.id, t); });
    sf.dataset.feld = "t-schritt-neu"; sf.classList.add("t-schritt-neu");
    blatt.appendChild(sf);

    // Notizen
    blatt.appendChild(el("h2", { text: "Notizen" }));
    a.notizen.forEach(function (n) {
      var p = Familie.personen().find(function (x) { return x.name === n.von; });
      blatt.appendChild(el("div", { class: "notiz" }, [
        p ? avatar(p.id) : el("span", { class: "av", style: "background:#8a9097", text: (n.von || "?").charAt(0) }),
        el("div", { class: "bl" }, [
          el("small", { text: (n.von || "Unbekannt") + " · " + zeitText(n.zeit) }),
          el("span", { text: n.text })
        ]),
        el("button", { type: "button", class: "t-mini weg", "aria-label": "Notiz löschen", text: "×",
          onclick: function () { Aufgaben.notizLoeschen(a.id, n.id); UI.zeichnen(); } })
      ]));
    });
    var nf = eingabeZeile("Notiz für die anderen …", "Neue Notiz", function (t) { Aufgaben.notizHinzufuegen(a.id, t, Familie.ich()); });
    nf.dataset.feld = "t-notiz-neu"; nf.classList.add("t-notiz-neu");
    blatt.appendChild(nf);

    blatt.appendChild(el("div", { class: "aktionen" }, [
      el("button", { type: "button", class: "knopf zweit", text: "Bearbeiten", onclick: function () { blatt.close(); UI.formularOeffnen(a); } }),
      el("span", { class: "luecke" }),
      el("button", { type: "button", class: "knopf", text: "Fertig", onclick: function () { blatt.close(); } })
    ]));
    blatt.scrollTop = scroll;
  }

  blatt.addEventListener("click", function (ev) { if (ev.target === blatt) blatt.close(); });
  blatt.addEventListener("close", function () { offenId = null; });

  window.AufgabenBoard = { zeichnen: zeichnen, oeffnen: oeffnen };
  UI.zeichnen();
})();
