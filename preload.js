// Brücke zwischen der Glimm-Oberfläche und dem Hauptprozess.
// Die Oberfläche bekommt nur diese wenigen Funktionen, keinen Node-Zugriff.
const { contextBridge, ipcRenderer } = require('electron');

const KANAELE = ['zustand', 'vorschau', 'adresse-fokus', 'vorschlaege', 'suche-fokus', 'schwebe', 'schwebe-versatz', 'menue-wahl', 'logos', 'funken', 'orte', 'springe'];

contextBridge.exposeInMainWorld('glimm', {
  // 'darwin' auf dem Mac, 'win32' unter Windows (für Ampelknöpfe und Cmd-Kürzel)
  plattform: process.platform,
  // Befehl an den Hauptprozess schicken, z. B. sende('neuerTab', { url })
  sende(typ, daten) {
    ipcRenderer.send('befehl', String(typ), daten === undefined ? null : daten);
  },
  // Auf Nachrichten vom Hauptprozess hören
  bei(kanal, fn) {
    if (!KANAELE.includes(kanal)) return;
    ipcRenderer.on(kanal, (_ereignis, daten) => fn(daten));
  }
});
