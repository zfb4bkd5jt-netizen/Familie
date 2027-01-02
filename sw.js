/*
 * Service Worker der Familien-App: Push-Benachrichtigungen und Offline-Speicher.
 * Liegt im Hauptordner, damit er für alle Seiten der App gilt. Registriert wird er von
 * gemeinsam/familie.js auf jeder Seite (und von gemeinsam/push.js fürs Push-Abo).
 * Nachricht vom Server (push/senden.js): { titel, text, url, tag }
 *
 * Offline: Die App-Dateien (DATEIEN) werden beim Installieren gespeichert. Jede Anfrage an die
 * App geht zuerst ins Netz, damit Änderungen sofort ankommen. Antwortet das Netz nicht innerhalb
 * von NETZ_WARTEN ms (z. B. schlechter Empfang im Laden) oder gar nicht, kommt die gespeicherte
 * Fassung, und die frische Antwort aktualisiert den Speicher im Hintergrund.
 * Fremde Adressen (Firebase, Google) gehen unverändert durchs Netz.
 * Neue Seiten oder Scripts unten in DATEIEN eintragen (tests/offline.test.js prüft das).
 */
"use strict";

var CACHE = "familie-app-v15";
var NETZ_WARTEN = 2500;
var DATEIEN = [
  "./",
  "manifest.webmanifest",
  "gemeinsam/familie.js", "gemeinsam/sync.js", "gemeinsam/sync-firebase.js", "gemeinsam/push.js",
  "gemeinsam/style.css", "gemeinsam/logo.svg",
  "gemeinsam/vendor/firebase-app-compat.js", "gemeinsam/vendor/firebase-firestore-compat.js",
  "gemeinsam/icons/icon-192.png", "gemeinsam/icons/badge-96.png", "gemeinsam/icons/apple-touch-icon.png",
  "gemeinsam/einstellungen.html", "gemeinsam/abgleich.html", "gemeinsam/benachrichtigungen.html",
  "heute/heute-logik.js", "heute/heute.js", "heute/heute.css",
  "aufgaben/", "aufgaben/aufgaben-daten.js", "aufgaben/aufgaben.js", "aufgaben/board.js", "aufgaben/aufgaben.css",
  "essen/", "essen/logik.js", "essen/rezepte.js", "essen/essen.js", "essen/essen.css", "essen/siri.html",
  "kalender/", "kalender/google.js", "kalender/kalender.js", "kalender/kalender.css", "kalender/skript.html",
  "bringen/", "bringen/logik.js", "bringen/bringen-daten.js", "bringen/bringen.js", "bringen/bringen.css",
  "kinder/", "kinder/logik.js", "kinder/stundenplan.js", "kinder/kinder.js", "kinder/kinder.css",
  "vorrat/", "vorrat/logik.js", "vorrat/vorrat.js", "vorrat/vorrat.css",
  "geburtstage/", "geburtstage/geburtstage-daten.js", "geburtstage/geburtstage.js", "geburtstage/geburtstage.css",
  "packlisten/", "packlisten/logik.js", "packlisten/packlisten.js", "packlisten/packlisten.css",
  "taschengeld/", "taschengeld/logik.js", "taschengeld/taschengeld.js", "taschengeld/taschengeld.css",
  "gemeinsam/schnell.js", "gemeinsam/sicherung.js",
  "push/nachrichten.js"
];

self.addEventListener("install", function (e) {
  self.skipWaiting();
  /* Einzeln speichern: fehlt eine Datei, klappt der Rest trotzdem. */
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(DATEIEN.map(function (d) {
      return c.add(new Request(d, { cache: "reload" })).catch(function () {});
    }));
  }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n.indexOf("familie-app-") === 0 && n !== CACHE; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function ausSpeicher(req) {
  return caches.open(CACHE).then(function (c) {
    /* Seiten ohne ?…/#… suchen, "essen/index.html" findet auch "essen/". */
    return c.match(req, { ignoreSearch: req.mode === "navigate" }).then(function (r) {
      if (r || !/index\.html$/.test(new URL(req.url).pathname)) return r;
      return c.match(req.url.replace(/index\.html(\?.*)?$/, ""));
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;

  var netz = fetch(req).then(function (antwort) {
    if (antwort && antwort.ok && antwort.type === "basic") {
      var kopie = antwort.clone();
      caches.open(CACHE).then(function (c) { c.put(req, kopie); });
    }
    return antwort;
  });

  e.respondWith(new Promise(function (fertig) {
    var erledigt = false;
    function nimm(r) { if (!erledigt && r) { erledigt = true; fertig(r); } }
    function ersatz() {
      return ausSpeicher(req).then(function (r) {
        if (r) nimm(r);
        return r;
      });
    }
    var uhr = setTimeout(ersatz, NETZ_WARTEN);
    netz.then(function (r) { clearTimeout(uhr); nimm(r); }).catch(function () {
      clearTimeout(uhr);
      ersatz().then(function (r) {
        if (!r) nimm(new Response("Offline und noch nicht gespeichert.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
      });
    });
  }));
  e.waitUntil(netz.catch(function () {}));
});

self.addEventListener("push", function (e) {
  var n = {};
  try { n = e.data ? e.data.json() : {}; } catch (x) { n = { text: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(n.titel || "Familie", {
    body: n.text || "",
    tag: n.tag || undefined,
    icon: "gemeinsam/icons/icon-192.png",
    badge: "gemeinsam/icons/badge-96.png",
    data: { url: new URL(n.url || "./", self.registration.scope).href }
  }));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var ziel = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (fenster) {
    for (var i = 0; i < fenster.length; i++) {
      if (fenster[i].url.indexOf(self.registration.scope) === 0 && "focus" in fenster[i]) {
        return fenster[i].navigate(ziel).then(function (f) { return (f || fenster[i]).focus(); }).catch(function () { return fenster[i].focus(); });
      }
    }
    return self.clients.openWindow(ziel);
  }));
});
