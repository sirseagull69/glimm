# Glimm

Ein eigener Browser auf Chromium-Basis (Electron), im Glimm-Look: warmes Schwarz, Koralle, runde Formen.

## Herunterladen

Unter [Releases › aktuell](../../releases/tag/aktuell) liegt immer die neueste Version für Windows und Mac.

### Windows

`Glimm-Setup.exe` installiert Glimm ohne Admin-Rechte nach `%LOCALAPPDATA%\Programs\Glimm`, legt Verknüpfungen an
und aktualisiert sich danach selbst. `Glimm.exe` ist die portable Variante (zieht beim ersten Update in die Installation um).

Die Datei ist nicht signiert. Windows zeigt deshalb beim ersten Start eine SmartScreen-Warnung
(„Weitere Informationen“ › „Trotzdem ausführen“).

### Mac

`Glimm-Mac.dmg` öffnen und Glimm in den Ordner „Programme“ ziehen. Die App läuft auf Apple Silicon und Intel (macOS 12 oder neuer).

Glimm ist nicht bei Apple notarisiert (dafür bräuchte es ein bezahltes Apple-Entwicklerkonto). macOS blockt deshalb den ersten Start:

1. Glimm einmal per Doppelklick öffnen, die Meldung mit „Fertig“ schließen.
2. **Systemeinstellungen › Datenschutz & Sicherheit**, ganz nach unten scrollen, bei „Glimm wurde blockiert“ auf **„Dennoch öffnen“** klicken und mit dem Mac-Passwort bestätigen.

Oder im Terminal: `xattr -dr com.apple.quarantine /Applications/Glimm.app`. Das ist nur einmal nötig.
Danach aktualisiert sich Glimm selbst (lädt die Zip für deinen Prozessor, prüft die SHA-256-Summe und tauscht die App beim Neustart aus).
Das klappt nur, wenn Glimm in „Programme“ liegt und nicht direkt aus dem DMG läuft.

Auf dem Mac gibt es die echten Ampelknöpfe oben links, ein richtiges App-Menü und Kürzel mit ⌘ (siehe unten).
Gespeicherte Passwörter liegen verschlüsselt mit einem Schlüssel aus dem Mac-Schlüsselbund. Weil Glimm nicht fest signiert ist,
kann macOS nach einem Update einmal fragen, ob Glimm an den Schlüssel darf: „Immer erlauben“ klicken.
Beim Sync schlägt Glimm auf dem Mac OneDrive vor (dann treffen sich Mac und Windows-PCs), sonst Dropbox, Google Drive oder iCloud Drive.

## Was Glimm kann

- Tabs mit Titel, Seitensymbol, Lade- und Ton-Anzeige
- Adresszeile mit Vorschlägen beim Tippen (offene Tabs, Lesezeichen, Favoriten, Verlauf), Pfeiltasten zum Auswählen
- Suche auf der Seite mit Strg+F, Trefferzähler und Springen mit Enter
- Lesezeichen mit dem Stern in der Adresszeile (Name und Ordner gleich anpassen) oder Strg+D
- Lesezeichen-Seite mit Suche, Ordnern als Filter, Sortieren und Einsortieren per Ziehen, Bearbeiten und Rechtsklick-Menü
- Tabs per Ziehen sortieren
- Startseite mit Favoriten, die du hinzufügen, entfernen und verschieben kannst (sie stehen auch in der Leiste links)
- Tab-Übersicht mit Vorschaubildern, Gruppen nach Seite, Filtern und Suche
- Einstellungen: Akzentfarbe, Suchmaschine, Tabs beim Start wiederherstellen, Werbeblocker, Verlauf, Cookies und Cache löschen
- Verlauf mit Suche, nach Tagen sortiert, ganze Tage oder alles von einer Seite löschen (private Fenster landen nie im Verlauf)
- Glimm-Konto: Sync über den Glimm-Server, Ende-zu-Ende verschlüsselt, mit Passwörtern, Passkeys und Verlauf (siehe unten)
- Sync zwischen deinen PCs auch ohne Konto über OneDrive & Co.
- Downloads mit Fortschritt, Pause, Abbrechen, Öffnen und Im-Ordner-zeigen
- Erlaubnis-Fragen (Standort, Kamera ...) als Leiste im Browser statt als Windows-Fenster
- Einfacher Werbeblocker mit kleiner eingebauter Liste und Zähler je Tab
- Sitzung wird gespeichert, Tabs sind nach dem Neustart wieder da (laden erst beim Anklicken)
- Eigene Fehlerseite, Rechtsklick-Menü, Vollbild für Videos

## Startseite

Jeder neue Tab zeigt oben links Uhr und Datum, oben rechts das Wetter, als Überschrift einen Gruß passend zur Tageszeit
(auf Wunsch mit deinem Namen) und darunter einen kurzen Satz für heute (Feiertage, Wetter, Wochentag).
Unter den Favoriten liegen die drei zuletzt gesammelten Funken.

- Klick aufs Wetter zeigt die Woche (7 Tage mit Regenwahrscheinlichkeit und Temperaturbalken), das Zahnrad dort führt zu den Einstellungen. Die Wetterbilder bewegen sich ganz leicht (Sonne dreht, Regen fällt), bei „Animationen aus“ stehen sie still.
- Alles einzeln abschaltbar unter **Einstellungen › Startseite**, dort auch Name und Ort fürs Wetter.
- Wetter von [Open-Meteo](https://open-meteo.com), ohne Konto und Schlüssel, höchstens alle 30 Minuten und nur bei offener Startseite (`wetter.js`, läuft im Hauptprozess).
  Ohne eigenen Ort bestimmt Glimm die Stadt grob über die IP-Adresse (get.geojs.io).
- Test: `GLIMM_TEST_DATEI=./test/startseite.js` mit `GLIMM_WETTER_TEST='{"ort":"Berlin","temp":4,"code":3,"tag":true,"max":6,"min":1,"regen":40}'` (kein Netz nötig).

## Passkeys in Glimm

Glimm speichert Passkeys selbst, so wie Passwörter: Legt eine Seite einen Passkey an, fragt ein Glimm-Dialog
„Passkey in Glimm speichern?“, beim nächsten Mal reicht ein Klick auf „Anmelden“ (bei mehreren Konten die Kontowahl).
Kein Windows Hello, keine PIN, kein Handy nötig.

- Schlüssel: ES256 (P-256), geheimer Teil mit safeStorage verschlüsselt in `userData/passkeys.json`. Antworten nach WebAuthn (Format „none“), geprüft mit `@simplewebauthn/server`.
- „Handy oder Schlüssel“ im Dialog gibt die Abfrage wie bisher an Windows weiter (Handy per QR-Code, Sicherheitsschlüssel, Windows Hello). Kennt Glimm keinen passenden Passkey, geht es ebenfalls dorthin.
- Autofill-Abfragen („conditional“) bietet Glimm einmal pro Seite leise an. Nicht auf Googles Anmeldeseiten und nicht in Rahmen (iframes).
- Einstellungen › Datenschutz › Passkeys: an/aus, Liste, Löschen.
- Technik: `passkeys.js` (Schlüssel, CBOR, Antworten), `main.js` Abschnitt „Passkeys in Glimm“, `seite-preload.js` (fängt `navigator.credentials` ab).
- Test: `GLIMM_TEST_DATEI=./test/passkey-glimm.js` mit `--password-store=basic` (Port 8768). Mit `GLIMM_WEBAUTHN_JSON=<Pfad zu webauthn-json.browser-ponyfill.js>` prüft er zusätzlich GitHubs eigene Passkey-Bibliothek.

## Geteilte Ansicht

Zwei Webseiten nebeneinander in einem Tab, z. B. Rezept und Einkaufsliste oder zwei Shops zum Vergleichen.

- **Starten:** Knopf mit den zwei Rechtecken in der Adresszeile, **Strg+Umschalt+S** (Mac ⇧⌘S), einen Tab auf die **Mitte** eines anderen ziehen,
  Rechtsklick auf einen Tab („Neben aktuellem Tab zeigen“) oder Rechtsklick auf einen Link („Link daneben öffnen“).
- Ist eine Seite noch leer, zeigt sie **„Was kommt daneben?“**: offene Tabs, Seiten aus den Funken, Favoriten und ein Suchfeld.
- **Trenner** in der Mitte ziehen ändert die Breite, Doppelklick macht beide gleich breit, Pfeiltasten gehen auch. Klick in eine Seite gibt ihr den Fokus, die Adresszeile zeigt dann sie.
- Menü am Knopf (oder Rechtsklick auf den Trenner): Seiten tauschen, gleich breit, **beide Seiten mit der KI vergleichen**, **als Paar merken**, Teilung aufheben.
  Gemerkte Paare öffnen sich dort mit einem Klick wieder nebeneinander und werden mit dem Sync abgeglichen.
- In der Tableiste hängen die beiden Tabs an einem feinen Faden in der Akzentfarbe. Geteilte Ansichten bleiben nach dem Neustart erhalten.
- Eine Glimm-Seite (Einstellungen, Verlauf …) in einer Hälfte hebt die Teilung auf, Schließen einer Seite lässt die andere stehen.
- Technik: `tab.partner` und `tab.anteil` in `main.js` (Abschnitt „Geteilte Ansicht“), die Oberfläche zeichnet Fuge, Trenner und „Was kommt daneben?“ aus `zustand.teilung`.
- Test: `GLIMM_TEST_DATEI=./test/teilen.js` (eigener Webserver Port 8769, zieht den Trenner mit `xdotool`).

## Schlafende Tabs, Leseansicht, Bild-in-Bild

- **Schlafende Tabs:** Tabs, die eine Weile (Standard 30 Minuten, einstellbar unter Einstellungen › Allgemein › Tabs & Videos) nicht zu sehen waren,
  geben ihren Arbeitsspeicher frei. In der Tableiste werden sie blasser. Ein Klick weckt sie: gleiche Adresse, Zurück-Verlauf und Scrollstelle sind wieder da.
  Nie schlafen: Tabs mit Ton, laufendem Video oder Bild-in-Bild, angefangener Eingabe in einem Formular, offener Abfrage oder Entwicklerwerkzeugen.
  Rechtsklick auf einen Tab: „Schlafen legen“ oder „Immer wach lassen“ (z. B. für WhatsApp Web). Nach dem Neustart laden Tabs ohnehin erst beim Anklicken.
  Technik: `schlafenLegen()` in `main.js` merkt sich `navigationHistory.getAllEntries()`, schließt den Seitenprozess und setzt eine leere Ansicht ein; `lade()` holt den Verlauf mit `navigationHistory.restore()` zurück.
- **Leseansicht:** Bei Artikeln erscheint ein Buch im Adressfeld (oder **F9**, Mac **⇧⌘R**, oder Rechtsklick › „Leseansicht“). Die Seite wird zu ruhigem Text ohne Werbung und Menüs,
  mit Schrift größer/kleiner, Serif oder ohne, Hell/Sepia/Dunkel (Standard passend zum Glimm-Design) und Lesefortschritt oben. Esc oder × bringt die Seite unverändert zurück.
  Technik: Mozillas Readability (`leseansicht.js`) läuft in einer abgeschotteten Welt der Seite, `seite-preload.js` baut den Text Knoten für Knoten nach (nur harmlose Tags, kein innerHTML) und legt ihn in einem geschlossenen Shadow-DOM über die Seite.
- **Bild-in-Bild:** Bei Videos erscheint ein Knopf im Adressfeld (oder **Strg+Umschalt+P**, Mac **⌥⌘P**, oder Rechtsklick aufs Video). Läuft ein Video und du wechselst den Tab,
  schwebt es automatisch weiter und kommt zurück auf die Seite, wenn du wieder hinwechselst (abschaltbar). Klappt auch mit Videos in eingebetteten Rahmen.
- Knöpfe abschaltbar unter Anpassen › Knöpfe. Einstellungen werden mit dem Sync abgeglichen.
- **Tipps „Probier mal …“:** Glimm merkt, wann eine Funktion gerade passen würde, und schlägt sie unten rechts mit einer kleinen Karte vor
  („Zeig mal“ macht es sofort, „Später“, „Keine Tipps mehr“). Erkannt werden: langer Artikel → Leseansicht, Video läuft eine Weile → Bild-in-Bild,
  ständiges Hin und Her zwischen zwei Tabs → geteilte Ansicht, mehrmals Text kopiert → Funken, Seite an 4 Tagen besucht → Favorit, 15+ Tabs → Tab-Übersicht,
  langer Artikel nach dem Leseansicht-Tipp → KI-Zusammenfassung. Höchstens ein Tipp in 15 Minuten, keiner in den ersten 2 Minuten, nie in privaten Fenstern,
  jeder höchstens zweimal. Einstellungen › Allgemein › Tipps (Einschalten setzt alle zurück). Technik: `TIPPS` in `main.js`, Karte in `ui/schwebe.js`.
- Test: `GLIMM_TEST_DATEI=./test/leistung.js` (eigener Webserver Port 8771 mit Artikel, Leinwand-Video und Formular).

## Funken

Text, Bilder und Links von jeder Seite mit einem Klick sammeln – die Sammlung liegt hinter dem Funken-Knopf in der Adresszeile.

- **Text:** markieren, dann auf die kleine Blase „Funke“ klicken (oder Rechtsklick › „Als Funken sammeln“).
- **Bilder und Links:** Alt+Klick (Mac: ⌥-Klick) oder Rechtsklick › „Bild/Link als Funken sammeln“. Bilder bekommen eine kleine Vorschau.
- In der Sammlung macht die KI-Seite (Claude oder die gewählte KI) daraus auf Wunsch eine **Zusammenfassung**, eine **Einkaufsliste**, einen **Vergleich** oder nimmt eine eigene Frage dazu.
- Jede Bühne hat ihre eigene Sammlung (max. 200 Funken). Private Fenster und Glimm-Seiten sammeln nie.
- Einstellungen › Funken schaltet alles oder nur die Blase beim Markieren aus.
- Technik: `seite-preload.js` zeichnet Blase und Alt+Klick in einem geschlossenen Shadow-DOM (nur CSSOM, kein innerHTML) und schickt `funke` an `main.js`; die Oberfläche holt die Liste über den Kanal `funken`, sobald `zustand.funkenStand` sich ändert.

## Bühnen

Bühnen sind eigene Arbeitsbereiche, z. B. „Arbeit“ und „Freizeit“. Jede hat ihr eigenes Design, ihre Akzentfarbe, Apps, Favoriten und Tabs.

- Die Pille neben „Alle Tabs“ zeigt die aktuelle Bühne, Klick öffnet die Auswahl und „Neue Bühne“. Kürzel: Strg+Umschalt+1 … 9 (Mac: ⌘⌥1 … 9).
- Beim Wechsel baut sich Glimm kurz im Design der Bühne neu auf.
- Alle Bühnen teilen sich die Logins, außer man legt eine mit „Eigene Logins“ an (getrennte Cookies, z. B. für ein zweites Google-Konto; Erweiterungen laufen dort nicht).
- Jedes Fenster zeigt eine Bühne, zwei Fenster können also zwei Bühnen zeigen. Verwalten unter Einstellungen › Bühnen.
- Der Sync nimmt Bühnen mit Design, Apps und Favoriten mit, die Tabs bleiben auf jedem PC für sich.

## Glimm-Konto

Unter **Einstellungen › Sync** (oder im Einrichtungsschritt „Konto“) ein Konto mit E-Mail und Passwort anlegen, auf jedem weiteren Gerät anmelden.
Abgeglichen wird alles wie beim Ordner-Sync, dazu Passwörter, Passkeys und Verlauf. Angemeldet zeigt die Leiste unten ein Personen-Symbol mit Punkt (grün = abgeglichen).

- **Ende-zu-Ende verschlüsselt** (`konto.js`): Aus E-Mail und Passwort leitet Glimm auf dem Gerät mit scrypt einen Schlüssel und ein Login-Geheimnis ab.
  Der Server bekommt nur das Login-Geheimnis (als gesalzenen Hash gespeichert) und den zufälligen Datenschlüssel, verschlüsselt mit dem Passwort-Schlüssel.
  Jeder Geräte-Stand geht gzip + AES-256-GCM verschlüsselt hoch. Der Server sieht nie Passwort, Datenschlüssel oder Inhalte.
- **Wiederherstellungsschlüssel**: Beim Anlegen zeigt Glimm einmal einen Schlüssel (`XXXXX-XXXXX-XXXXX-XXXXX-XXXXX`). Nur damit lässt sich ein vergessenes Passwort ersetzen, ohne die Daten zu verlieren.
- Auf dem Gerät liegen Sitzung und Datenschlüssel mit safeStorage verschlüsselt in `userData/konto.json`. In `sync.json` stehen von Passwörtern, Passkeys und Verlauf nur Zeiten.
- Zusammengeführt wird wie beim Ordner (`sync.js`, „Listen“): je Eintrag gewinnt der neueste, Gelöschtes hinterlässt Grabsteine.
- Server: Supabase-Funktion `glimm-konto` (`bruecke/supabase/functions/glimm-konto/`, Kern plattformfrei in `kern.mjs`), Tabellen im Schema `glimm` (`bruecke/supabase/migrations/002_glimm_konto.sql`).
  Sperre nach 6 falschen Passwörtern für 15 Minuten, höchstens 20 Geräte je Konto. `GLIMM_KONTO` überschreibt die Server-Adresse.
- **E-Mails** (über Brevo): Beim Anlegen und auf jedem neuen Gerät kommt ein 6-stelliger Code (10 Minuten gültig, 5 Versuche, höchstens 6 Codes pro Stunde),
  erst damit gibt es eine Sitzung. Hinweis-Mails bei Passwort-Änderung, Wiederherstellung und Konto-Löschung. Der Server braucht dafür die Secrets
  `BREVO_API_KEY` und `GLIMM_MAIL_ABSENDER` (in Brevo bestätigte Absenderadresse); ohne sie läuft alles ohne Codes.
- **Absturzberichte** (Einstellungen › Über Glimm, Standard aus): schickt Fehlerart und Fehlermeldung ohne Konto an denselben Server, Pfade, Adressen und E-Mails werden vorher entfernt. Höchstens 60 Berichte am Tag.
- Tests: `node test/konto-server.mjs` (Server-Kern), `node test/sync-test.js` (auch Konto-Abgleich), Electron:
  `GLIMM_KONTO=http://127.0.0.1:8798 GLIMM_TEST_DATEI=./test/konto.js electron . --password-store=basic` (startet `test/konto-lokal.mjs`).

## Sync zwischen PCs (ohne Konto)

Unter **Einstellungen › Sync** auf jedem PC einmal „OneDrive nehmen“ (oder einen anderen Ordner, den Dropbox, Google Drive o. ä. abgleicht) – fertig, kein Konto nötig.

- Abgeglichen werden Lesezeichen mit Ordnern, Favoriten, Apps, Design, Akzentfarbe, Aufbau, Bühnen, Funken-Einstellung, Suchmaschine und Werbeblocker.
  Passwörter, Verlauf, offene Tabs und der Claude-Konnektor bleiben auf jedem PC für sich.
- Glimm legt dafür den Unterordner `Glimm Sync` an. Jeder PC schreibt nur seine eigene Datei (`geraet-<id>.json`) und liest die der anderen,
  deshalb entstehen keine Konfliktkopien. Zusammengeführt wird Stück für Stück: das zuletzt Geänderte gewinnt, Gelöschtes bleibt gelöscht (`sync.js`).
- Kommt ein PC neu dazu, übernimmt er Aussehen und Einstellungen der anderen; seine Lesezeichen werden dazugelegt.
- Abgleich beim Start, kurz nach jeder Änderung, alle 30 Sekunden und beim Beenden.

## KI-Seite

Glimm hat eine KI eingebaut: **Strg+Umschalt+K** (Mac ⇧⌘K) oder der KI-Knopf rechts in der Adresszeile öffnet sie
neben der Webseite. Standard ist Claude, mit einem Klick oben in der KI-Seite geht es zu ChatGPT, Gemini, Le Chat,
Perplexity, Copilot, Grok oder DeepSeek (`ki.js`).

- Die KIs laufen als ihre normalen Web-Apps mit deinen eigenen Logins (gleiche Sitzung wie die Tabs), kein API-Schlüssel nötig.
  Jede KI bleibt pro Fenster offen, beim Umschalten geht kein Chat verloren.
- **Zusammenfassen** und **Seite geben** im Kopf der KI-Seite: Glimm liest die aktuelle Seite (Titel, Adresse, Text) und
  fügt sie ins Eingabefeld der KI ein. Zusammenfassen schickt gleich ab, „Seite geben“ lässt dich selbst fragen.
- **Rechtsklick:** markierter Text → „Frag Claude dazu“, „Mit Claude erklären“, „Mit Claude übersetzen“; auf der Seite →
  „Seite mit Claude zusammenfassen“, „Frag Claude zu dieser Seite“ (Name je nach gewählter KI, abschaltbar).
- Einfügen läuft über die Zwischenablage (das verstehen alle Chat-Seiten); ihr Text wird danach wiederhergestellt.
  Findet Glimm kein Eingabefeld (z. B. nicht angemeldet), bleibt der Text in der Zwischenablage.
- Einstellungen › KI: Standard-KI, welche KIs zur Auswahl stehen, Breite, Rechtsklick-Einträge. Wird mit Sync abgeglichen.
- Private Fenster haben keine KI-Seite. Glimm gibt nur weiter, was du selbst anklickst.
- Test: `GLIMM_TEST_DATEI=./test/ki.js` (startet selbst einen kleinen Webserver und lädt `test/ki-seite.html` statt der echten KIs).

### Claude sieht mit (über den Glimm-Konnektor)

Ist der Glimm-Konnektor in claude.ai eingetragen, liest Claude in der KI-Seite selbst, was du gerade in Glimm offen hast,
statt dass Glimm Text einfügt. Kein API-Schlüssel, es bleibt dein normaler claude.ai-Login.

- **Verbinden:** Hinweis oben in der KI-Seite oder Einstellungen › KI › „Claude sieht mit“. Glimm schaltet Konnektor und
  „Auch über claude.ai“ ein, öffnet die Konnektor-Seite von claude.ai in der KI-Seite, kopiert die Adresse und zeigt eine
  kurze Anleitung (Adresse, Anmeldung „API key“, Schlüssel). „Fertig, testen“ fragt Claude nach der offenen Seite.
  Sobald der erste Werkzeug-Aufruf über die Brücke ankommt, gilt Claude als verbunden (grüner Punkt am Logo).
- **Neue Werkzeuge:** `aktuelle_seite` (sichtbarer Tab mit Titel, Adresse, markiertem Text und Seitentext) und
  `funken_liste` (gesammelte Funken der Bühne, optional nach Thema).
- **Ein Klick, kurzer Auftrag:** Zusammenfassen, Seite geben, Vergleichen (geteilte Ansicht) und die Funken-Aufträge
  schicken nur noch einen kurzen Satz, Claude holt sich den Inhalt selbst. Ohne Verbindung (oder mit einer anderen KI) wie bisher per Einfügen.
- **Claude fragen in der Adresszeile:** Frage tippen und „Claude fragen“ wählen (steht bei einem Fragezeichen am Ende oben),
  **Umschalt+Enter**, oder der KI-Knopf im Adressfeld („Frag Claude …“). Die Frage landet in der KI-Seite.
- Liest Claude gerade aus der KI-Seite heraus mit, glimmt dort das Claude-Logo statt der „Claude“-Pille in der Adresszeile.
- Test: `GLIMM_BRUECKE=http://127.0.0.1:8799 GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/ki-konnektor.js electron .` (Brücke lokal, Test-KI statt claude.ai).

## Claude-Konnektor

Glimm hat einen eingebauten Konnektor (MCP-Server), über den Claude den Browser bedienen kann:
Tabs auflisten, öffnen, wechseln und schließen, Seiten aufrufen, lesen, scrollen, klicken, tippen und Bildschirmfotos.

- Einschalten unter **Einstellungen › Claude**. Standardmäßig aus.
- **Claude Desktop:** „Eintragen“ schreibt Glimm in `claude_desktop_config.json`, danach Claude Desktop neu starten.
  Claude Desktop startet dafür `Glimm.exe` als Brücke (`konnektor-bruecke.js`, läuft mit `ELECTRON_RUN_AS_NODE=1`), braucht also kein Node.js.
  Klappt nur mit der installierten Version, nicht mit der portablen.
- **Claude Code:** „Befehl kopieren“ und einmal im Terminal ausführen (`claude mcp add --transport http glimm http://127.0.0.1:47917/mcp …`).
- Sicherheit: nur über `127.0.0.1` erreichbar, jede Anfrage braucht einen geheimen Schlüssel (in den Einstellungen neu erzeugbar),
  Anfragen aus Webseiten werden abgelehnt. Private Fenster, Passwörter, Verlauf und Cookies sieht Claude nie, Passwortfelder füllt der
  Konnektor nicht aus, und es gibt kein freies JavaScript. Solange Claude etwas tut, zeigt die Adresszeile eine „Claude“-Pille.
- **Auch über claude.ai** (Web, Handy, Claude-Projekte): zweiter Schalter unter Einstellungen › Claude, Standard aus.
  Glimm verbindet sich dann selbst mit der **Glimm-Brücke** (`fern.js` → `bruecke/`, eine Supabase-Funktion), es wird kein Port geöffnet.
  In claude.ai: Einstellungen › Konnektoren › Eigenen Konnektor hinzufügen, „Adresse kopieren“ einfügen, Anmeldung „API key“,
  „Schlüssel kopieren“ einfügen. Die Brücke kennt nur SHA-256-Fingerabdrücke der Schlüssel, Aufträge sind nach der Antwort weg.
  Ist Glimm zu, bekommt Claude eine klare Meldung statt eines Fehlers. „Neue Schlüssel“ sperrt sofort alles aus.
- **Was Claude darf:** einzelne Werkzeuge (z. B. Klicken, Tippen) lassen sich abschalten, gilt lokal und über claude.ai.
- Brücke ausliefern: `bruecke/supabase/migrations/*.sql` einspielen, Funktion `glimm-bruecke` mit `verify_jwt = false` deployen
  (prüft selbst). Test ohne Internet: `GLIMM_BRUECKE=http://127.0.0.1:8799 GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/fern.js electron .`

## Erweiterungen

Glimm kann Chrome-Erweiterungen (Manifest V3) aus dem Chrome Web Store installieren, über
[electron-chrome-extensions](https://github.com/samuelmaddock/electron-browser-shell) und electron-chrome-web-store.

- **Installieren:** im Chrome Web Store auf „Hinzufügen“ klicken (Glimm fragt vorher nach), oder unter
  `glimm://erweiterungen` den Link bzw. die ID einfügen. Entpackte Erweiterungen lädt „Ordner laden“.
- **Verwalten:** `glimm://erweiterungen` (auch über Einstellungen › Erweiterungen): an/aus, Optionen, entfernen.
  Updates holt Glimm selbst aus dem Web Store.
- **Knöpfe:** rechts neben der Adresszeile, Klick öffnet das Popup, Rechtsklick das Menü (Optionen, Ausschalten, Entfernen).
- **Private Fenster:** keine Erweiterungen.
- Ablage: `Erweiterungen/` im Glimm-Ordner, ausgeschaltete und Ordner-Erweiterungen in `erweiterungen.json`.
- Getestet: Dark Reader und Bitwarden laufen. Werbeblocker nach Manifest V3 (uBlock Origin Lite, AdGuard …) blocken
  nichts, weil Electron `declarativeNetRequest` nicht kann. Der eingebaute Glimm-Blocker bleibt dafür zuständig.
- Test: `GLIMM_TEST_DATEI=./test/erweiterungen.js GLIMM_ERW_ORDNER=<Ordner mit entpackten Erweiterungen>`.
  Service Worker der Erweiterungen brauchen die Chromium-Sandbox, also nicht mit `--no-sandbox` testen.

## Tastenkürzel

| Windows | Mac | Aktion |
| --- | --- | --- |
| Strg+T | ⌘T | Neuer Tab |
| Strg+W | ⌘W | Tab schließen |
| Strg+N / Strg+Umschalt+N | ⌘N / ⇧⌘N | Neues / privates Fenster |
| Strg+Umschalt+T | ⇧⌘T | Geschlossenen Tab wieder öffnen |
| Strg+L | ⌘L | Adresszeile |
| Strg+F | ⌘F | Auf der Seite suchen |
| Strg+D | ⌘D | Lesezeichen setzen oder entfernen |
| Strg+Umschalt+O | ⇧⌘O | Lesezeichen |
| Strg+Umschalt+A | ⇧⌘A | Tab-Übersicht |
| Strg+Umschalt+K | ⇧⌘K | KI-Seite |
| Strg+Umschalt+S | ⇧⌘S | Geteilte Ansicht an/aus |
| F9 | ⇧⌘R | Leseansicht |
| Strg+Umschalt+P | ⌥⌘P | Bild-in-Bild |
| Strg+Tab | ⌃Tab, ⇧⌘] oder ⌥⌘→ | Nächster Tab |
| – | ⌘1 … ⌘9 | Tab 1 … 8, letzter Tab |
| Strg+H | ⌘Y | Verlauf |
| Strg+J | ⌘J | Downloads |
| Strg+, | ⌘, | Einstellungen |
| F5 oder Strg+R | ⌘R | Neu laden |
| Alt+← / Alt+→ | ⌘[ / ⌘] | Zurück / Vorwärts |
| Strg + / − / 0 | ⌘ + / − / 0 | Zoom |
| F11 | ⌃⌘F | Vollbild |
| F12 | ⌥⌘I | Entwicklerwerkzeuge |
| – | ⌘H, ⌘M, ⌘Q | Ausblenden, Im Dock ablegen, Beenden |

## Was noch fehlt

Werbeblocker-Erweiterungen nach Manifest V3 (siehe oben).
Der Werbeblocker ist bewusst simpel und kein Ersatz für eine richtige Filterliste.

## Selbst bauen

```
npm install
npm start        # startet Glimm zum Entwickeln
npm run build    # baut dist/Glimm-Setup.exe und dist/Glimm.exe (unter Windows)
npm run build:mac  # baut dist/Glimm-Mac.dmg und die Update-Zips (auf einem Mac)
```

Jeder Push auf `main` baut Windows und Mac automatisch über GitHub Actions und erneuert das Release „aktuell“.
Ein Push auf einen Zweig `probe/…` baut nur und macht auf einem Mac-Runner einen Probelauf mit Bildschirmfotos (`test/mac.js`), ohne Release.

Schrift: Outfit (SIL Open Font License, siehe `ui/fonts/OFL-LIZENZ.txt`).
