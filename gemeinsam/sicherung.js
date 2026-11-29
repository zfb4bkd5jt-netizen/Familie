/*
 * Wöchentliche Sicherungen (Branch "sicherungen" im Repository, erstellt von sicherung/sichern.js)
 * anzeigen und wiederherstellen. Klassisches Script, braucht familie.js und sync.js.
 * Stellt global `FamilieSicherung` bereit.
 * Die Dateien sind mit einem Schlüssel aus dem Familien-Code verschlüsselt (AES-256-GCM, WebCrypto).
 */
(function (global) {
  "use strict";

  var REPO = "zfb4bkd5jt-netizen/Familie";
  var BRANCH = "sicherungen";
  var SALZ = "familie-sicherung-v1:";

  function b64(text) {
    var roh = atob(text), a = new Uint8Array(roh.length);
    for (var i = 0; i < roh.length; i++) a[i] = roh.charCodeAt(i);
    return a;
  }

  /* Verschlüsselte Datei + Familien-Code -> {format: "familie-export", erstellt, daten}. */
  function entschluesseln(datei, code) {
    var c = global.crypto.subtle;
    if (!datei || datei.format !== "familie-sicherung") return Promise.reject(new Error("Das ist keine Familie-Sicherung."));
    return c.digest("SHA-256", new TextEncoder().encode(SALZ + code))
      .then(function (h) { return c.importKey("raw", h, { name: "AES-GCM" }, false, ["decrypt"]); })
      .then(function (k) { return c.decrypt({ name: "AES-GCM", iv: b64(datei.iv) }, k, b64(datei.daten)); })
      .then(function (klar) { return JSON.parse(new TextDecoder().decode(klar)); },
        function () { throw new Error("Sicherung passt nicht zu diesem Familien-Code."); });
  }

  /* Liste der Sicherungen, neueste zuerst: [{datum: "2026-11-29", url}] */
  function liste() {
    return fetch("https://api.github.com/repos/" + REPO + "/contents/?ref=" + BRANCH, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error("GitHub antwortet nicht (" + r.status + ")");
        return r.json();
      })
      .then(function (dateien) {
        return dateien.map(function (d) {
          var m = /^sicherung-(\d{4}-\d{2}-\d{2})\.json$/.exec(d.name);
          return m ? { datum: m[1], url: d.download_url } : null;
        }).filter(Boolean).sort(function (a, b) { return a.datum < b.datum ? 1 : -1; });
      });
  }

  function laden(eintrag, code) {
    return fetch(eintrag.url, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("Sicherung nicht gefunden"); return r.json(); })
      .then(function (d) { return entschluesseln(d, code); });
  }

  /* Spielt die Sicherung ein: die enthaltenen Bereiche bekommen den Stand der Sicherung, auf allen Handys. */
  function wiederherstellen(exportObj) {
    global.Familie.importieren(exportObj);
    return Object.keys(exportObj.daten).length;
  }

  global.FamilieSicherung = { entschluesseln: entschluesseln, liste: liste, laden: laden, wiederherstellen: wiederherstellen };
})(typeof window !== "undefined" ? window : globalThis);
