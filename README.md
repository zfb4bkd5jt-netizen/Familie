# Familie

Kleine Web-App, die den Mental Load in der Familie verringern soll: Dinge, an die sonst eine Person denken muss, stehen an einem Ort.

## Module

- **Aufgaben & Routinen** (`aufgaben/`): wiederkehrende und einmalige Aufgaben (Müll, Arzttermine, Geburtstage, Elternabende …) mit Zuständigkeit und Erinnerung.
- **Essensplan** (`essen/`): Wochenplan für Mittag- und Abendessen an jedem Tag (Nachmittag zuschaltbar), daraus automatisch die Einkaufsliste, sortiert nach den Gängen einer LIDL-Filiale (`EssenLogik.GAENGE`, Zuordnung per Stichwort in `gangRaten`, pro Artikel über ⇄ änderbar und gemerkt in `daten.gaenge.zuordnung`, Reihenfolge über „Gänge sortieren“ in `daten.gaenge.reihenfolge`), dazu die Familienrezeptsammlung (`essen/rezepte.js`). Unter der Einkaufsliste steht der „Verlauf dieser Woche“: wer was auf die Liste gesetzt, abgehakt, verschoben oder runtergenommen bzw. welches Gericht geplant hat (`daten.einkauf[woche].verlauf`, `EssenLogik.verlaufEintragen`/`verlaufText`, höchstens 300 Einträge pro Woche). Wer das ist, kommt aus `Familie.ich()`: die Person, die in den Einstellungen für dieses Handy gewählt ist, sonst der Gerätetyp. Einkaufslisten: LIDL, Edeka, DM, Heimweg, IKEA, Baumarkt, Apotheke (`EssenLogik.EINKAUFSLISTEN`). Lange drücken auf einen Eintrag öffnet „Eintrag ändern“ (Menge/Name ändern, löschen bzw. bei Rezept-Zutaten „Diese Woche nicht kaufen“); dort lässt sich der Eintrag auch auf eine andere Liste legen (z. B. LIDL → Edeka): standardmäßig nur diese Woche (Rezept-Zutaten in `daten.einkauf[woche].listen`, selbst eingetragene über ihr `liste`-Feld), mit Häkchen „Immer auf dieser Liste“ gemerkt in `daten.zuordnung` (`EssenLogik.listeBestimmen`); Änderungen an Rezept-Zutaten stehen in `daten.einkauf[woche].geaendert` und gelten nur, solange der Plan dieselbe Menge ergibt (`EssenLogik.aenderungenAnwenden`). Beim Tippen schlägt die App Artikelnamen aus früheren Einträgen, Rezepten und Vorrat vor (`vorschlagsQuellen`, `vorschlaegeFinden`). Tests: `node --test essen/logik.test.js`.
- **Vorrat & Haushalt** (`vorrat/`): häufige Dinge aus Küche, Bad und Haushalt. Ein Tipp auf „fast leer“ setzt den Artikel auf die passende Einkaufsliste des Essensplans (gelernte Zuordnung aus dem Einkauf zählt, sonst die Liste des Artikels, sonst LIDL). Wird er im Einkauf abgehakt, gilt er wieder als da. Daten unter `familie.vorrat.v1`. Tests: `node --test vorrat/logik.test.js`.
- **Packlisten** (`packlisten/`): wiederverwendbare Listen (Sporttasche Benno, Schwimmbad, Kita-Wechselsachen Tilda, Ausflug, Übernachten bei Opa Eddy, Urlaub). Abhaken beim Packen, „Alles auf offen“ setzt mit einem Tipp zurück (mit Rückgängig). Sachen lassen sich einer Person zuordnen, Listen kopieren und die offenen Sachen teilen. Daten unter `familie.packlisten.v1`, Haken als Objekt `gepackt`, damit der Abgleich Abhaken und Zurücksetzen sauber zusammenführt. Tests: `node --test packlisten/logik.test.js`.

- **Taschengeld** (`taschengeld/`): Bennos Taschengeld (0,50 € jeden Sonntag) und Fluchgeld (0,25 €, wenn ein Angehöriger vor ihm flucht). Beides wird getrennt als gezahlt abgehakt und landet in der Spardose. Das Fluchglas zeigt die offenen Münzen in der Farbe der Person (`FARBEN` in `logik.js`), darunter steht, wer wann geflucht hat und wann was gezahlt wurde. Nicht gezahlte Sonntage bleiben offen und stehen in der Heute-Karte. Beträge, Startdatum und Namen oben in `taschengeld/logik.js`. Key `familie.taschengeld.v1`. Tests: `node --test taschengeld/logik.test.js`.

- **Schule & Kita** (`kinder/`): pro Kind Nachrichten aus Schul- und Kita-App einfügen (Text oder per Live Text aus einem Screenshot). `kinder/logik.js` findet Daten, Uhrzeiten und „mitbringen/abgeben“ und schlägt Termine und Aufgaben vor, die nach dem Bestätigen als Aufgaben (Kategorie „Schule & Kita“) gespeichert werden und so auch in der Woche erscheinen. Key `familie.kinder.v1`. Bei Benno zeigt die Seite außerdem den Stundenplan (`kinder/stundenplan.js`, bei Änderungen dort anpassen) mit dem nächsten Schultag oben. Tests: `node --test kinder/logik.test.js kinder/stundenplan.test.js`.

- **Bring-Plan** (`bringen/`): wer morgens Tilda in die Kita und Benno zur Bushaltestelle bringt. Regelplan je Wochentag, einzelne Tage tauscht man mit einem Tipp auf den Namen (bei zwei Personen ein Tausch, mit Opa reihum), ✕ = fällt aus. Der Bus entfällt in den Schulferien (`HeuteLogik.FERIEN`). Steht bewusst nicht in der Heute-Karte, nur auf der eigenen Seite und in den Benachrichtigungen. Key `familie.bringen.v1`, `Bringen.termineZwischen(von, bis)` für Wochenansichten. Tests: `node --test bringen/logik.test.js`.

- **Geburtstage & Geschenke** (`geburtstage/`): Geburtstage, Jahrestage und andere Anlässe mit einer Ideenliste pro Anlass. Gekaufte Ideen erscheinen nach dem Anlass unter „Früher geschenkt“. Pro Anlass entsteht eine jährliche Aufgabe „Geschenk für …“, die rechtzeitig vorher fällig wird und sich abhakt, sobald ein Geschenk als gekauft markiert ist. Tests: `node --test geburtstage/geburtstage.test.js`.

- **Woche** (`kalender/`): Wochenansicht mit Google-Kalender-Terminen (nur lesen, jede Person meldet sich auf ihrem Handy mit Google an), Aufgaben und Essen. Termine aus dem Abfallkalender werden automatisch zur Aufgabe „Tonne rausstellen“ am Vorabend. Braucht eine OAuth-Client-ID in `kalender/google.js`. Weil Google reinen Web-Apps nur eine Stunde Zugriff gibt, lässt sich stattdessen ein kleines Google-Apps-Skript im eigenen Konto einrichten (`kalender/skript.html`, Anleitung und Code dort). Dessen Adresse und geheimer Schlüssel werden unter `familie.kalender.skript` mit allen Handys geteilt, dann braucht niemand mehr eine Anmeldung.

- **Heute** (`heute/`, auf der Startseite): Hinweise wie „Benno hat Sport“ (Mo + Do, nicht in den Ferien), heutige Google-Termine (ohne Ferien- und Urlaubszeiträume, die stehen nur unter „Woche“), überfällige und heute fällige Aufgaben zum Abhaken und das Essen des Tages. Feste Hinweise und schulfreie Tage (NRW-Ferien und Feiertage, eingetragen bis 31.08.2027) stehen in `heute/heute-logik.js`; ab Juli 2027 erinnert die Heute-Karte montags daran, das neue Schuljahr nachzutragen. Tests: `node --test heute/heute-logik.test.js`.

- **Schnell-Plus** (`gemeinsam/schnell.js`, runder ＋-Knopf auf der Startseite): etwas auf die Einkaufsliste setzen („Milch und Butter“, „dm: Zahnpasta“, wie beim Siri-Kurzbefehl, über `EssenLogik.textAufListe`) oder eine einmalige Aufgabe für heute/morgen anlegen, ohne das Modul zu öffnen.

- **Ohne Netz** (`sw.js`): Der Service Worker wird auf jeder Seite registriert (`gemeinsam/familie.js`) und speichert die App-Dateien. Anfragen gehen zuerst ins Netz; kommt nach 2,5 s nichts, wird die gespeicherte Fassung gezeigt. Neue Seiten/Scripts in `DATEIEN` in `sw.js` eintragen, `tests/offline.test.js` prüft das.

- **Verbundene Handys** (Einstellungen): Jedes Handy trägt sich beim Öffnen (höchstens alle 15 Minuten) in `familie.geraete.v1` = `[{id, typ, name, personId, zuletzt, offline}]` ein. Die Einstellungen zeigen, wann jedes Handy zuletzt offen war, ob Push an ist und ob es ohne Netz geht.

- **Sicherungen** (`sicherung/`, `.github/workflows/sicherung.yml`): Jeden Tag liest GitHub Actions alle `familie.*`-Daten aus Firestore, verschlüsselt sie mit einem Schlüssel aus dem Familien-Code (AES-256-GCM, Secret `FAMILIE_CODE`) und legt sie im Branch `sicherungen` ab (die letzten 14, also zwei Wochen). Wiederherstellen unter Einstellungen → Sicherungen (`gemeinsam/sicherung.js`). Tests: `node --test sicherung/sicherung.test.js`.

- **Automatische Prüfung** (`.github/workflows/tests.yml`): Bei jedem Pull Request und jeder Änderung auf main laufen alle Tests (`node --test $(git ls-files '*.test.js')`) und eine Syntaxprüfung aller Scripts.

- **Benachrichtigungen** (`gemeinsam/benachrichtigungen.html`, Startseite → ⚙️ Einstellungen): Push-Erinnerungen aufs Handy, auch wenn die App zu ist. Gegen 6:30 Uhr, was heute ansteht (wer bringt laut Bring-Plan, Hinweise wie Sport, heute fällige und überfällige Aufgaben, also auch Müll und Geschenke vor Geburtstagen), gegen 19:30 Uhr, was man für morgen vorbereiten muss. Pro Handy wählbar: wer es nutzt (Aufgaben anderer Personen kommen dann nicht) und welche Uhrzeiten. Auf dem iPhone nur aus der App auf dem Home-Bildschirm (ab iOS 16.4).
  - Technik: Standard-Web-Push (VAPID), kein eigener Server. `sw.js` (Service Worker) zeigt die Nachrichten, `gemeinsam/push.js` legt das Abo an und speichert das Gerät im synchronisierten Key `familie.push.v1` = `[{id, name, personId, morgens, abends, abo}]`. `push/nachrichten.js` baut den Text, `push/senden.js` läuft per GitHub Actions (`.github/workflows/push.yml`, zweimal morgens und abends wegen Sommer-/Winterzeit, jede Runde nur einmal am Tag, gemerkt im Firestore-Dokument `push.status`), liest die Familiendaten per Firestore-REST und verschickt. Abgelaufene Abos werden entfernt.
  - Einrichtung: Repository-Secrets `FAMILIE_CODE` (aus dem Einladungslink hinter `#familie=`) und `VAPID_PRIVATE_KEY` (passt zum öffentlichen Schlüssel in `push/nachrichten.js`). Test: Actions → „Push-Benachrichtigungen“ → Run workflow → `test`. Tests: `node --test push/nachrichten.test.js`.

## Benutzen

Keine Installation, kein Build. Einfach `index.html` im Browser öffnen, oder lokal starten:

```sh
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

Die Daten liegen im Browser (localStorage). Unter ⚙︎ gibt es *Sicherung herunterladen / einspielen*.

**Handys verbinden:** Über ⚙️ *Einstellungen* → *Handys verbinden* auf der Startseite startet man eine Familie und schickt den Einladungslink an die anderen. Danach werden alle Listen über Firebase Firestore abgeglichen (`gemeinsam/sync.js`, `gemeinsam/sync-firebase.js`). Änderungen werden per Drei-Wege-Merge zusammengeführt, nicht überschrieben, sodass z. B. gleichzeitiges Abhaken auf zwei Handys erhalten bleibt. Ohne Netz wird lokal weitergearbeitet und später nachgeladen.

Erinnerungen: Die App zeigt beim Öffnen, was überfällig, heute oder bald fällig ist. Damit auch bei geschlossener App erinnert wird, lassen sich alle Aufgaben als `.ics` in den Handy-Kalender laden (mit Wiederholung und Alarm).

## Aufbau (für neue Module)

- `index.html`: Startseite mit der Heute-Karte und den Modulen als Kacheln (3 Spalten). `gemeinsam/einstellungen.html` bündelt Handys verbinden und Benachrichtigungen.
- `gemeinsam/logo.svg`: Team-Bieler-Logo (nach Maikes T-Shirt-Design). App-Icons in `gemeinsam/icons/`, `manifest.webmanifest` für „Zum Home-Bildschirm“.
- `gemeinsam/familie.js`: globales `Familie`-Objekt: `laden(key, fallback)`, `speichern(key, wert)`, `personen()`, `person(id)`, `personHinzufuegen(name)`, `isoDatum(date)`, `ausIso(iso)`, `heute()`, `exportieren()`, `importieren(obj)`.
- `gemeinsam/style.css`: Basis-Styles. Variablen `--hg --karte --text --text-leise --akzent --akzent-text --rand --gefahr --ok --radius`, Klassen `.kopf .inhalt .karte .knopf .knopf.zweit .chip`.
- Jedes Modul in einem eigenen Ordner mit `index.html`. Klassische Scripts, keine ES-Module, damit es auch per Doppelklick (`file://`) läuft.
- localStorage-Schlüssel immer `familie.<modul>.…`, Familienmitglieder unter `familie.personen` als `[{id, name, farbe}]`. Datumswerte als ISO-String `2026-11-30`.
- Abgleich: Jeder `familie.*`-Key wird synchronisiert, außer Keys mit `.geraet.` (nur dieses Gerät). Einträge in Listen brauchen ein `id`-Feld, damit sie einzeln zusammengeführt werden. Kommen Daten von einem anderen Gerät an, feuert `window` das Event `familie:aktualisiert` (`detail.key`); Module zeichnen dann neu. Script-Reihenfolge: `familie.js`, `sync-firebase.js`, `sync.js`, dann die Modul-Scripts.
- Tests für den Abgleich: `node tests/sync.test.js`.
- `aufgaben/aufgaben-daten.js` stellt `Aufgaben.termineZwischen(vonIso, bisIso)` bereit → `[{titel, datum, personId, kategorie, aufgabeId, modul: "aufgaben"}]`, z. B. für eine Kalenderübersicht.
- `geburtstage/geburtstage-daten.js` stellt `Anlaesse.termineZwischen(vonIso, bisIso)` bereit → `[{titel, datum, art, anlassId, modul: "geburtstage"}]` und `Anlaesse.demnaechst()` (sortiert, mit `tage` bis zum Anlass), z. B. für eine Heute-Ansicht.
