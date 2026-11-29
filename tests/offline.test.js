// Prüft die Offline-Liste im Service Worker: node --test tests/offline.test.js
"use strict";
const test = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const wurzel = path.join(__dirname, "..");
const sw = fs.readFileSync(path.join(wurzel, "sw.js"), "utf8");
const DATEIEN = vm.runInNewContext(sw.match(/var DATEIEN = (\[[\s\S]*?\]);/)[1]);

function dateiZu(eintrag) {
  return path.join(wurzel, eintrag.endsWith("/") || eintrag === "./" ? path.join(eintrag, "index.html") : eintrag);
}

/* Alle Dateien, die die App braucht: Seiten, Scripts, Styles (ohne Tests, Anleitung und Teile für GitHub Actions). */
function appDateien(ordner, rel) {
  let liste = [];
  for (const name of fs.readdirSync(ordner)) {
    const voll = path.join(ordner, name), r = rel ? rel + "/" + name : name;
    if (fs.statSync(voll).isDirectory()) {
      if (["anleitung", "tests", "sicherung", "node_modules", "vendor", "icons"].includes(name) || name.startsWith(".")) continue;
      liste = liste.concat(appDateien(voll, r));
    } else if (/\.(html|js|css)$/.test(name) && !/\.test\.js$/.test(name) && r !== "push/senden.js" && r !== "sw.js") {
      liste.push(r);
    }
  }
  return liste;
}

test("jeder Eintrag der Offline-Liste existiert", () => {
  for (const d of DATEIEN) assert.ok(fs.existsSync(dateiZu(d)), d + " fehlt");
});

test("jede Seite, jedes Script und jedes Stylesheet steht in der Offline-Liste", () => {
  const drin = new Set(DATEIEN.map(d => path.relative(wurzel, dateiZu(d)).split(path.sep).join("/")));
  const fehlt = appDateien(wurzel, "").filter(d => !drin.has(d));
  assert.deepStrictEqual(fehlt, [], "in sw.js DATEIEN eintragen: " + fehlt.join(", "));
});
