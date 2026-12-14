// Baut aus der Apple-Silicon- und der Intel-App eine Universal-App (läuft auf jedem Mac).
// Aufruf (im Mac-Build): node build/mac-universal.js
const path = require('path');
const { makeUniversalApp } = require('@electron/universal');

const dist = path.join(__dirname, '..', 'dist');
makeUniversalApp({
  x64AppPath: path.join(dist, 'mac', 'Glimm.app'),
  arm64AppPath: path.join(dist, 'mac-arm64', 'Glimm.app'),
  outAppPath: path.join(dist, 'mac-universal', 'Glimm.app'),
  force: true
}).then(() => console.log('Universal-App fertig')).catch((e) => { console.error(e); process.exit(1); });
