// Rendert build/icon.svg, icon-klein.svg (16/32 px) und icon-mac.svg zu PNGs.
// Aufruf: electron build/icon-bauen.js  (danach build/icon-pakete.py für .ico/.icns)
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const hier = __dirname;
const bild = async (w, datei, groesse) => {
  const svg = fs.readFileSync(path.join(hier, datei), 'utf8');
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<html><body style="margin:0;background:transparent"><img style="display:block" width="' + groesse + '" height="' + groesse + '" src="data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + '"></body></html>'));
  w.setContentSize(groesse, groesse);
  await new Promise((r) => setTimeout(r, 300));
  return (await w.webContents.capturePage({ x: 0, y: 0, width: groesse, height: groesse })).toPNG();
};
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1024, height: 1024, show: false, transparent: true, frame: false, webPreferences: { offscreen: true } });
  for (const g of [16, 32, 48, 64, 128, 256, 512]) fs.writeFileSync(path.join(hier, 'icons', g + '.png'), await bild(w, g <= 32 ? 'icon-klein.svg' : 'icon.svg', g));
  fs.copyFileSync(path.join(hier, 'icons', '512.png'), path.join(hier, 'icon.png'));
  fs.writeFileSync(path.join(hier, 'icon-mac.png'), await bild(w, 'icon-mac.svg', 1024));
  app.quit();
});
