// Probelauf für das Mac-Update: holt version.json + Zip von einem lokalen Server
// (GLIMM_UPDATE_QUELLE), prüft und packt aus und tauscht beim Neustart GLIMM_TEST_APP aus.
module.exports = function (g) {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (...a) => console.log('UPD', ...a);
  (async () => {
    await w(3000);
    g.befehl('eingerichtet');
    await g.update.pruefe(true);
    for (let i = 0; i < 60 && !['bereit', 'fehler', 'aktuell'].includes(g.update.stand().zustand); i++) await w(1000);
    const st = g.update.stand();
    log('stand', JSON.stringify(st));
    if (st.zustand !== 'bereit') { log('ERGEBNIS Fehler'); require('electron').app.exit(1); return; }
    log('neu starten');
    g.update.neuStarten(() => log('vorher gespeichert'));
  })();
};
