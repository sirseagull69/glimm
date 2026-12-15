// Bühnen: Bildschirmfotos über Markerdateien (Xvfb + import), GLIMM_TEST_ZIEL=Ordner
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/gb';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const foto = async (n, warte) => { fs.writeFileSync(ziel + '/' + n + '.marke', ''); await w(warte || 900); };
  const log = (...a) => console.log('GB', ...a);
  const S = 'http://127.0.0.1:8765/';
  (async () => {
    await w(2500);
    if (process.env.GLIMM_TABS) g.befehl('layout', { schluessel: 'tabs', wert: process.env.GLIMM_TABS });
    if (process.env.GLIMM_SEITE) g.befehl('layout', { schluessel: 'seite', wert: process.env.GLIMM_SEITE });
    g.befehl('eingerichtet');
    await w(1500);
    for (const n of ['wetter', 'rezepte', 'news', 'musik', 'docs']) { g.befehl('neuerTab', { url: S + n + '.html' }); await w(500); }
    const ids = () => g.zustand().tabs.map((t) => t.id);
    // Rechtsklick-Menü am Tab
    await ui("(() => { const t = document.querySelectorAll('.tabs .tab')[2]; const r = t.getBoundingClientRect(); t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.left + 40, clientY: r.top + 20 })); })()");
    await w(500); await foto('tabmenue');
    await ui("schliesseMenue()"); g.befehl('menueZu'); await w(300);
    log('tabs', ids().length);
    // Bühnen
    await ui("teile.buehne.click()"); await w(600); await foto('buehnenmenue');
    await ui("schliesseMenue(); neueBuehne(null)"); await w(500);
    await ui("(() => { const b = [...document.querySelectorAll('.bneu .fch')].find((x) => x.textContent === 'Arbeit'); if (b) b.click(); })()"); await w(400);
    await foto('neuebuehne');
    await ui("document.querySelector('.bneu').requestSubmit()");
    await w(250); await foto('umbau1', 50);
    await w(400); await foto('umbau2', 50);
    await w(500); await foto('umbau3', 50);
    await w(2000);
    g.befehl('appHinzu', { name: 'Outlook', url: 'https://outlook.office.com' });
    for (const n of ['mail', 'docs']) { g.befehl('neuerTab', { url: S + n + '.html' }); await w(500); }
    g.befehl('neuerTab'); await w(900);
    await foto('arbeit');
    log('bereiche', JSON.stringify(g.zustand().bereiche));
    // zurück zur ersten Bühne per Kürzel-Befehl
    g.befehl('bereich', { id: 'privat' }); await w(300); await foto('zurueck1', 50); await w(2500);
    await foto('zurueck');
    g.befehl('seite', { name: 'einstellungen' }); await w(900);
    await ui("einstellungenZeigen('funken'); document.querySelectorAll('.ekarte')[1].scrollIntoView({ block: 'start' })"); await w(400);
    await foto('einstellungen');
    await w(1200);
    if (process.env.GLIMM_NEUSTART) {
      // zweiter Lauf: ist alles wieder da?
    }
    log('ende');
    require('electron').app.quit();
  })().catch((e) => { console.log('GB FEHLER', e.stack); require('electron').app.quit(); });
};
