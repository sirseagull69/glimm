// Testskript: Web-Store-Erweiterung, die schon im Glimm-Ordner liegt (beim Start geladen),
// ausschalten, Neustart-fest, Installieren mit Link (ohne Netz: Fehlermeldung), Entfernen.
module.exports = function (g) {
  const fs = require('fs');
  (async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms));
    const log = (...a) => console.log('ERW', ...a);
    await w(2000);
    g.befehl('eingerichtet'); await w(9000);
    const id = process.env.GLIMM_ERW_ID;
    log('beim start', JSON.stringify(g.erw.stand().liste.map((x) => [x.id === id, x.name, x.quelle, x.an])));
    log('knoepfe', g.zustand().erw.knoepfe.length);
    log('idAus', g.erw.idAus('https://chromewebstore.google.com/detail/dark-reader/eimadpbcbfnmbkopoojfekhnkhdbieeh?hl=de'), g.erw.idAus('quatsch'));
    g.befehl('seite', { name: 'erweiterungen' }); await w(500);
    g.befehl('erwInstallieren', { text: 'https://chromewebstore.google.com/detail/bitwarden/nngceckbapebfimnlniiiahkandclblb' }); await w(8000);
    log('meldung', g.erw.stand().meldung);
    if (process.env.GLIMM_ERW_SCHRITT === '1') { g.befehl('erwSchalten', { id: id, an: false }); await w(1500); log('aus', JSON.stringify(g.erw.stand().liste.map((x) => x.an))); }
    if (process.env.GLIMM_ERW_SCHRITT === '2') { g.befehl('erwEntfernen', { id: id }); await w(1500); log('nach entfernen', g.erw.stand().liste.length, g.erw.stand().meldung); }
    log('ende');
    require('electron').app.quit();
  })().catch((e) => { console.log('ERW FEHLER', e.stack); require('electron').app.quit(); });
};
