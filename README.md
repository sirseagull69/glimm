# Glimm

Ein eigener Browser auf Chromium-Basis (Electron), im Glimm-Look: warmes Schwarz, Koralle, runde Formen.

## Herunterladen

Unter [Releases › aktuell](../../releases/tag/aktuell) liegt immer die neueste Version für Windows.
`Glimm-Setup.exe` installiert Glimm ohne Admin-Rechte nach `%LOCALAPPDATA%\Programs\Glimm`, legt Verknüpfungen an
und aktualisiert sich danach selbst. `Glimm.exe` ist die portable Variante (zieht beim ersten Update in die Installation um).

Die Datei ist nicht signiert. Windows zeigt deshalb beim ersten Start eine SmartScreen-Warnung
(„Weitere Informationen“ › „Trotzdem ausführen“).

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
- Sync zwischen deinen PCs über OneDrive & Co. (siehe unten)
- Downloads mit Fortschritt, Pause, Abbrechen, Öffnen und Im-Ordner-zeigen
- Erlaubnis-Fragen (Standort, Kamera ...) als Leiste im Browser statt als Windows-Fenster
- Einfacher Werbeblocker mit kleiner eingebauter Liste und Zähler je Tab
- Sitzung wird gespeichert, Tabs sind nach dem Neustart wieder da (laden erst beim Anklicken)
- Eigene Fehlerseite, Rechtsklick-Menü, Vollbild für Videos

## Sync zwischen PCs

Unter **Einstellungen › Sync** auf jedem PC einmal „OneDrive nehmen“ (oder einen anderen Ordner, den Dropbox, Google Drive o. ä. abgleicht) – fertig, kein Konto nötig.

- Abgeglichen werden Lesezeichen mit Ordnern, Favoriten, Apps, Design, Akzentfarbe, Aufbau, Suchmaschine und Werbeblocker.
  Passwörter, Verlauf, offene Tabs und der Claude-Konnektor bleiben auf jedem PC für sich.
- Glimm legt dafür den Unterordner `Glimm Sync` an. Jeder PC schreibt nur seine eigene Datei (`geraet-<id>.json`) und liest die der anderen,
  deshalb entstehen keine Konfliktkopien. Zusammengeführt wird Stück für Stück: das zuletzt Geänderte gewinnt, Gelöschtes bleibt gelöscht (`sync.js`).
- Kommt ein PC neu dazu, übernimmt er Aussehen und Einstellungen der anderen; seine Lesezeichen werden dazugelegt.
- Abgleich beim Start, kurz nach jeder Änderung, alle 30 Sekunden und beim Beenden.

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

| Kürzel | Aktion |
| --- | --- |
| Strg+T | Neuer Tab |
| Strg+W | Tab schließen |
| Strg+Umschalt+T | Geschlossenen Tab wieder öffnen |
| Strg+L | Adresszeile |
| Strg+F | Auf der Seite suchen |
| Strg+D | Lesezeichen setzen oder entfernen |
| Strg+Umschalt+O | Lesezeichen |
| Strg+Umschalt+A | Tab-Übersicht |
| Strg+Tab | Nächster Tab |
| Strg+H | Verlauf |
| Strg+J | Downloads |
| Strg+, | Einstellungen |
| F5 oder Strg+R | Neu laden |
| Alt+← / Alt+→ | Zurück / Vorwärts |
| Strg + / − / 0 | Zoom |
| F11 | Vollbild |
| F12 | Entwicklerwerkzeuge |

## Was noch fehlt

Werbeblocker-Erweiterungen nach Manifest V3 (siehe oben).
Der Werbeblocker ist bewusst simpel und kein Ersatz für eine richtige Filterliste.

## Selbst bauen

```
npm install
npm start        # startet Glimm zum Entwickeln
npm run build    # baut dist/Glimm-Setup.exe und dist/Glimm.exe (unter Windows)
```

Jeder Push auf `main` baut die EXE automatisch über GitHub Actions und erneuert das Release „aktuell“.

Schrift: Outfit (SIL Open Font License, siehe `ui/fonts/OFL-LIZENZ.txt`).
