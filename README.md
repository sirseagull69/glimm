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
- Lesezeichen mit dem Stern in der Adresszeile oder Strg+D, eigene Lesezeichen-Seite mit Suche
- Tabs per Ziehen sortieren
- Startseite mit Favoriten, die du hinzufügen, entfernen und verschieben kannst (sie stehen auch in der Leiste links)
- Tab-Übersicht mit Vorschaubildern, Gruppen nach Seite, Filtern und Suche
- Einstellungen: Akzentfarbe, Suchmaschine, Tabs beim Start wiederherstellen, Werbeblocker, Verlauf, Cookies und Cache löschen
- Verlauf mit Suche, nach Tagen sortiert
- Downloads mit Fortschritt, Pause, Abbrechen, Öffnen und Im-Ordner-zeigen
- Erlaubnis-Fragen (Standort, Kamera ...) als Leiste im Browser statt als Windows-Fenster
- Einfacher Werbeblocker mit kleiner eingebauter Liste und Zähler je Tab
- Sitzung wird gespeichert, Tabs sind nach dem Neustart wieder da (laden erst beim Anklicken)
- Eigene Fehlerseite, Rechtsklick-Menü, Vollbild für Videos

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

Passwörter, Chrome-Erweiterungen, automatische Updates.
Der Werbeblocker ist bewusst simpel und kein Ersatz für eine richtige Filterliste.

## Selbst bauen

```
npm install
npm start        # startet Glimm zum Entwickeln
npm run build    # baut dist/Glimm-Setup.exe und dist/Glimm.exe (unter Windows)
```

Jeder Push auf `main` baut die EXE automatisch über GitHub Actions und erneuert das Release „aktuell“.

Schrift: Outfit (SIL Open Font License, siehe `ui/fonts/OFL-LIZENZ.txt`).
