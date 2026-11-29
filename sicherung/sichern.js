#!/usr/bin/env node
/*
 * Wöchentliche Sicherung aller Familiendaten aus Firestore.
 * Läuft per GitHub Actions (.github/workflows/sicherung.yml), die Dateien liegen im Branch "sicherungen".
 *
 *   node sicherung/sichern.js <ordner>
 *
 * Weil das Repository öffentlich ist, wird verschlüsselt (AES-256-GCM). Der Schlüssel kommt aus dem
 * Familien-Code (Secret FAMILIE_CODE): Wer den Code hat, kann die Daten ohnehin lesen, alle anderen nicht.
 * Inhalt nach dem Entschlüsseln: dasselbe Format wie „Sicherung herunterladen“ ({format: "familie-export", …}).
 * Die App entschlüsselt in gemeinsam/sicherung.js (Einstellungen → Sicherungen).
 */
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const SALZ = "familie-sicherung-v1:";

function schluessel(code) {
  return crypto.createHash("sha256").update(SALZ + code).digest();
}

/* Familien-Daten -> verschlüsselte Datei (Objekt, wird als JSON gespeichert). */
function verschluesseln(exportObj, code) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", schluessel(code), iv);
  const inhalt = Buffer.concat([c.update(JSON.stringify(exportObj), "utf8"), c.final(), c.getAuthTag()]);
  return { format: "familie-sicherung", version: 1, erstellt: exportObj.erstellt, iv: iv.toString("base64"), daten: inhalt.toString("base64") };
}

function entschluesseln(datei, code) {
  const roh = Buffer.from(datei.daten, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", schluessel(code), Buffer.from(datei.iv, "base64"));
  d.setAuthTag(roh.subarray(roh.length - 16));
  return JSON.parse(Buffer.concat([d.update(roh.subarray(0, roh.length - 16)), d.final()]).toString("utf8"));
}

/* Nur App-Daten sichern: keine Siri-Eingänge (werden sofort abgeholt) und keine Verwaltungsdokumente. */
function auswahl(daten) {
  const aus = {};
  Object.keys(daten).sort().forEach((k) => {
    if (k.indexOf("familie.") === 0 && k.indexOf("familie.eingang.") !== 0) aus[k] = daten[k];
  });
  return aus;
}

async function main() {
  const ordner = process.argv[2];
  if (!ordner) throw new Error("Aufruf: node sicherung/sichern.js <ordner>");
  const treffer = (process.env.FAMILIE_CODE || "").toLowerCase().match(/[0-9a-f]{32}/);
  if (!treffer) throw new Error("FAMILIE_CODE fehlt oder ist ungültig.");
  const code = treffer[0];

  const { allesLesen } = require("../push/senden.js");
  const { daten } = await allesLesen(code);
  const gesichert = auswahl(daten);
  const anzahl = Object.keys(gesichert).length;
  if (!anzahl) throw new Error("Keine Familiendaten gefunden, Sicherung abgebrochen.");

  const jetzt = new Date();
  const exportObj = { format: "familie-export", version: 1, erstellt: jetzt.toISOString(), daten: gesichert };
  const datei = verschluesseln(exportObj, code);
  const tag = jetzt.toISOString().slice(0, 10);
  fs.mkdirSync(ordner, { recursive: true });
  const ziel = path.join(ordner, "sicherung-" + tag + ".json");
  fs.writeFileSync(ziel, JSON.stringify(datei) + "\n");
  console.log("Gesichert: " + anzahl + " Bereiche, " + Math.round(fs.statSync(ziel).size / 1024) + " KB -> " + path.basename(ziel));
}

if (require.main === module) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { verschluesseln, entschluesseln, auswahl, SALZ };
