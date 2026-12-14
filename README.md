# Glimm

Ein eigener Browser auf Chromium-Basis (Electron), im Glimm-Look: warmes Schwarz, Koralle, runde Formen.

## Herunterladen

Unter [Releases › aktuell](../../releases/tag/aktuell) liegt immer die neueste `Glimm.exe` für Windows.
Sie ist portabel: herunterladen, starten, fertig. Eine Installation oder Admin-Rechte braucht es nicht.

Die Datei ist nicht signiert. Windows zeigt deshalb beim ersten Start eine SmartScreen-Warnung
(„Weitere Informationen“ › „Trotzdem ausführen“).

## Was Version 0.1 kann

- Tabs mit Titel, Seitensymbol, Lade- und Ton-Anzeige
- Adresszeile mit Suche (Google), Zurück, Vorwärts, Neu laden
- Startseite mit Favoriten
- Tab-Übersicht mit Vorschaubildern, Gruppen nach Seite, Filtern und Suche
- Drei Bereiche (Privat, Arbeit, Basteln) mit getrennten Logins und eigener Farbe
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
| Strg+Umschalt+A | Tab-Übersicht |
| Strg+Tab | Nächster Tab |
| F5 oder Strg+R | Neu laden |
| Alt+← / Alt+→ | Zurück / Vorwärts |
| Strg + / − / 0 | Zoom |
| F11 | Vollbild |
| F12 | Entwicklerwerkzeuge |

## Was noch fehlt

Lesezeichen, Verlauf, Downloads-Seite, Passwörter, Einstellungen, Chrome-Erweiterungen, automatische Updates.
Der Werbeblocker ist bewusst simpel und kein Ersatz für eine richtige Filterliste.

## Selbst bauen

```
npm install
npm start        # startet Glimm zum Entwickeln
npm run build    # baut dist/Glimm.exe (unter Windows)
```

Jeder Push auf `main` baut die EXE automatisch über GitHub Actions und erneuert das Release „aktuell“.

Schrift: Outfit (SIL Open Font License, siehe `ui/fonts/OFL-LIZENZ.txt`).
