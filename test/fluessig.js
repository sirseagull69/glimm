// Flüssig-Messung: misst Bildzeiten (requestAnimationFrame) in der Oberfläche während jeder Animation.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/fluessig.js electron . --no-sandbox
// Ausgabe je Szene: Bilder, Mittel, 95 %, längstes Bild, Ruckler (> 34 ms = mindestens ein Bild verpasst)
module.exports = function (g) {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const S = 'http://127.0.0.1:8765/';
  const ergebnisse = [];
  const messer = `window.__m = window.__m || (() => {
    let d = [], letzt = 0, an = false, lang = 0, gen = 0;
    try { new PerformanceObserver((l) => { if (an) for (const e of l.getEntries()) lang += e.duration; }).observe({ type: 'longtask' }); } catch (e) {}
    const takt = (g) => (t) => { if (an && g === gen) { if (letzt) d.push(t - letzt); letzt = t; requestAnimationFrame(takt(g)); } };
    return { start() { d = []; letzt = 0; lang = 0; an = true; gen += 1; requestAnimationFrame(takt(gen)); },
      stop() { an = false; const s = d.slice().sort((a, b) => a - b); const sum = d.reduce((a, b) => a + b, 0);
        return { n: d.length, mittel: +(sum / Math.max(1, d.length)).toFixed(1), p95: +(s[Math.floor(s.length * .95)] || 0).toFixed(1), max: +(s[s.length - 1] || 0).toFixed(1), ruckler: d.filter((x) => x > 34).length, lang: Math.round(lang) }; } };
  })(); 1`;
  const szene = async (name, los, dauer) => {
    await ui(messer); await ui('__m.start(); 1');
    await los();
    await w(dauer);
    const e = await ui('__m.stop()');
    ergebnisse.push({ szene: name, ...e });
    console.log('MESSUNG', name.padEnd(22), JSON.stringify(e));
  };
  (async () => {
    try {
      await w(2500);
      if (process.env.GLIMM_TABS) g.befehl('layout', { schluessel: 'tabs', wert: process.env.GLIMM_TABS });
      await szene('Ruhe (Grundlinie)', async () => {}, 2000);
      await szene('Bau-Animation', async () => g.befehl('eingerichtet'), 11500);
      for (const n of ['wetter', 'rezepte', 'nachrichten']) { g.befehl('neuerTab', { url: S + n + '.html' }); await w(400); }
      await w(800);
      await szene('Neuer Tab', async () => g.befehl('neuerTab'), 1200);
      await szene('Tab schließen', async () => g.befehl('schliesse', { id: g.zustand().aktiv }), 1000);
      await szene('Tab-Menü auf/zu', async () => {
        await ui("(() => { const t = document.querySelectorAll('.tabs .tab')[1]; const r = t.getBoundingClientRect(); t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.left + 40, clientY: r.top + 20 })); })()");
        await w(700); await ui('schliesseMenue(); 1');
      }, 700);
      await szene('Übersicht auf/zu', async () => { g.befehl('uebersicht', { an: true }); await w(1000); g.befehl('uebersicht', { an: false }); }, 900);
      await szene('Einstellungen öffnen', async () => g.befehl('seite', { name: 'einstellungen' }), 1200);
      await szene('Design wechseln', async () => g.befehl('design', { wert: 'ozean' }), 1200);
      await szene('Leiste breit', async () => { g.befehl('layout', { schluessel: 'seite', wert: 'breit' }); await w(900); g.befehl('layout', { schluessel: 'seite', wert: 'schmal' }); }, 900);
      await szene('KI-Seite auf/zu', async () => { g.befehl('ki', { an: true }); await w(1400); g.befehl('ki', { an: false }); }, 1200);
      g.befehl('glutZeit', { min: 30 });
      await szene('Glut fällt ab', async () => { g.glutTakt(4000000); }, 2500);
      await szene('Glut-Menü', async () => { await ui('teile.glut && teile.glut.click(); 1'); await w(700); await ui('schliesseMenue(); 1'); }, 700);
      await szene('Neue Bühne (Umbau)', async () => {
        await ui("neueBuehne(null); 1"); await w(500);
        await ui("(() => { const b = [...document.querySelectorAll('.bneu .fch')].find((x) => x.textContent === 'Arbeit'); if (b) b.click(); document.querySelector('.bneu').requestSubmit(); })()");
      }, 3500);
      await szene('Bühne zurück', async () => g.befehl('bereich', { id: 'privat' }), 3500);
      await szene('Startseite tippen', async () => { await ui("(() => { const a = document.querySelector('.adr input'); a.focus(); a.value = 're'; a.dispatchEvent(new Event('input')); return 1; })()"); await w(800); await ui("document.activeElement.blur(); 1"); }, 600);
      require('fs').writeFileSync(process.env.GLIMM_MESS_DATEI || '/tmp/messung.json', JSON.stringify(ergebnisse, null, 1));
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(500);
    require('electron').app.quit();
  })();
};
