// Läuft in jeder Webseite, aber abgeschottet (die Seite selbst kommt nicht heran).
// Einzige Aufgabe: Passwörter. Beim Absenden eines Anmeldeformulars meldet es Name und
// Passwort an Glimm (Glimm fragt dann "Passwort speichern?"), und beim Laden einer
// Anmeldeseite füllt es gespeicherte Daten ein. Glimm prüft selbst, auf welcher Adresse
// die Seite wirklich ist, und gibt nur die passenden Daten heraus.
const { ipcRenderer } = require('electron');
const istGoogle = /^accounts\.google\.[a-z.]+$/i.test(location.hostname);

if (window.top === window) {
  let zuletzt = '';

  const sichtbar = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const nameFeld = (bereich, pw) => {
    const felder = [...bereich.querySelectorAll('input')].filter((i) => /^(text|email|tel|)$/i.test(i.type) && sichtbar(i));
    // das letzte Text-/Mail-Feld vor dem Passwortfeld
    const davor = felder.filter((i) => i.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING);
    return davor.pop() || felder[0] || null;
  };

  const sammle = (bereich) => {
    const wurzel = bereich && bereich.querySelectorAll ? bereich : document;
    const pw = [...wurzel.querySelectorAll('input[type=password]')].find((i) => i.value && sichtbar(i));
    if (!pw) return;
    const nf = nameFeld(pw.form || wurzel, pw);
    const user = nf ? nf.value.trim() : '';
    const schluessel = user + '\u0000' + pw.value;
    if (schluessel === zuletzt) return;
    zuletzt = schluessel;
    setTimeout(() => { zuletzt = ''; }, 4000);
    ipcRenderer.send('pw-gesehen', { user: user, pass: pw.value });
  };

  document.addEventListener('submit', (e) => sammle(e.target), true);
  document.addEventListener('click', (e) => {
    const k = e.target && e.target.closest && e.target.closest('button, input[type=submit], [role=button]');
    if (k) sammle(k.closest('form') || document);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.type === 'password') sammle(e.target.form || document);
  }, true);

  // Gespeicherte Daten einfüllen (einmal pro Seite, auch wenn das Formular später erscheint)
  let gefuellt = false;
  const setze = (el, wert) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, wert);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const fuelle = () => {
    if (gefuellt) return;
    const pw = [...document.querySelectorAll('input[type=password]')].find(sichtbar);
    if (!pw || pw.value) return;
    gefuellt = true;
    ipcRenderer.invoke('pw-hole').then((d) => {
      if (!d || pw.value) return;
      const nf = nameFeld(pw.form || document, pw);
      if (nf && !nf.value && d.user) setze(nf, d.user);
      setze(pw, d.pass);
    }).catch(() => {});
  };
  window.addEventListener('DOMContentLoaded', () => {
    fuelle();
    if (gefuellt) return;
    const beob = new MutationObserver(() => { fuelle(); if (gefuellt) beob.disconnect(); });
    beob.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => beob.disconnect(), 15000);
  });
}

// Passkeys (WebAuthn): Glimm reicht sie an Windows Hello bzw. den Sicherheitsschlüssel durch.
// Damit wir merken, wenn das scheitert, schaut ein kleiner Mithörer im Hauptteil der Seite
// zu und meldet nur „geklappt“ oder den Fehlernamen – nie Schlüssel oder Inhalte.
// Nicht auf Googles Anmeldeseiten: dort zählt jede Änderung am Seiten-JavaScript als Verdacht.
if (window.top === window && !istGoogle) {
  const { contextBridge } = require('electron');
  window.addEventListener('glimm-passkey', (e) => {
    try {
      const d = JSON.parse(String(e.detail || ''));
      ipcRenderer.send('passkey-ergebnis', { art: String(d.art || ''), ok: !!d.ok, name: String(d.name || ''), msg: String(d.msg || ''), ms: Number(d.ms) || 0 });
    } catch (x) { /* kaputte Meldung ignorieren */ }
  });
  try {
    contextBridge.executeInMainWorld({
      func: () => {
        const proto = window.CredentialsContainer && CredentialsContainer.prototype;
        if (!proto || !window.PublicKeyCredential) return;
        const melde = (d) => { try { window.dispatchEvent(new CustomEvent('glimm-passkey', { detail: JSON.stringify(d) })); } catch (e) { /* egal */ } };
        ['get', 'create'].forEach((art) => {
          const alt = Object.getOwnPropertyDescriptor(proto, art);
          if (!alt || typeof alt.value !== 'function') return;
          const orig = alt.value;
          const abbruch = (signal) => (signal && signal.reason !== undefined ? signal.reason : new DOMException('The operation was aborted.', 'AbortError'));
          const neu = { [art](opts) {
            // Stille Abfragen (Passkey-Autofill „conditional“, „immediate“): Chrome zeigt dafür
            // nur einen Vorschlag im Eingabefeld. Electron hat diese Vorschläge nicht und öffnet
            // stattdessen sofort das Windows-Sicherheitsfenster – ungefragt, beim Laden der Seite.
            // Deshalb kommen sie gar nicht erst bei Windows an.
            const m = opts && opts.publicKey ? opts.mediation : '';
            if (m === 'conditional' && art === 'get') {
              // wie ein Autofill, bei dem nie jemand einen Vorschlag wählt: wartet, bis die Seite abbricht
              return new Promise((_ja, nein) => {
                const s = opts.signal;
                if (!s) return;
                if (s.aborted) return nein(abbruch(s));
                s.addEventListener('abort', () => nein(abbruch(s)), { once: true });
              });
            }
            if (m === 'conditional' || m === 'immediate') {
              return Promise.reject(new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError'));
            }
            const p = orig.apply(this, arguments);
            if (!opts || !opts.publicKey) return p;
            const start = Date.now();
            p.then(() => melde({ art: art, ok: true }), (f) => melde({ art: art, ok: false, name: f && f.name, msg: String((f && f.message) || '').slice(0, 300), ms: Date.now() - start }));
            return p;
          } }[art];
          Object.defineProperty(proto, art, { value: neu, writable: alt.writable, enumerable: alt.enumerable, configurable: alt.configurable });
        });
      }
    });
  } catch (e) { /* ältere Umgebung: dann eben ohne Hilfe */ }
}

// Google-Anmeldung (siehe google-anmeldung.js). Nur auf accounts.google.*, und bevor die
// Seite selbst etwas ausführt. Kennung und userAgentData stellt Glimm im Browser selbst um;
// hier geht es nur um window.chrome, das in Electron leer ist (in echtem Chrome nicht).
if (istGoogle) {
  let art = '';
  try { art = ipcRenderer.sendSync('google-art'); } catch (e) { art = ''; }
  try {
    require('electron').contextBridge.executeInMainWorld({
      args: [art],
      func: (art) => {
        if (art !== 'firefox' && art !== 'chrome') return;
        // Funktionen, die sich bei toString() wie eingebaute melden – wie im echten Browser
        const echt = new WeakSet();
        const tsAlt = Function.prototype.toString;
        // (Firefox schreibt es über drei Zeilen, Chrome in einer)
        const nativ = art === 'firefox' ? (n) => 'function ' + n + '() {\n    [native code]\n}' : (n) => 'function ' + n + '() { [native code] }';
        const ts = { toString() { return echt.has(this) ? nativ(this.name) : tsAlt.call(this); } }.toString;
        echt.add(ts);
        Object.defineProperty(Function.prototype, 'toString', { value: ts, writable: true, configurable: true, enumerable: false });
        const fn = (name, f) => { Object.defineProperty(f, 'name', { value: name }); echt.add(f); return f; };

        // Passkey-Autofill („conditional“): Google fragt das beim Laden ab. Chrome zeigt dafür nur
        // einen Vorschlag im Feld, Electron öffnet sofort „Sicherheitsschlüssel einstecken“.
        // Also: wie ein Autofill, bei dem niemand etwas wählt – wartet, bis Google abbricht.
        const cp = window.CredentialsContainer && CredentialsContainer.prototype;
        const getAlt = cp && Object.getOwnPropertyDescriptor(cp, 'get');
        if (getAlt && typeof getAlt.value === 'function') {
          const orig = getAlt.value;
          const abbruch = (sg) => (sg && sg.reason !== undefined ? sg.reason : new DOMException('The operation was aborted.', 'AbortError'));
          const neu = fn('get', { get(opts) {
            const m = opts && opts.publicKey ? opts.mediation : '';
            if (m === 'conditional') {
              return new Promise((_ja, nein) => {
                const sg = opts.signal;
                if (!sg) return;
                if (sg.aborted) return nein(abbruch(sg));
                sg.addEventListener('abort', () => nein(abbruch(sg)), { once: true });
              });
            }
            if (m === 'immediate') return Promise.reject(new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError'));
            return orig.apply(this, arguments);
          } }.get);
          Object.defineProperty(cp, 'get', { value: neu, writable: getAlt.writable, enumerable: getAlt.enumerable, configurable: getAlt.configurable });
        }

        if (art === 'firefox') {
          // Firefox hat weder userAgentData noch window.chrome
          try { delete Navigator.prototype.userAgentData; } catch (e) { /* egal */ }
          try { delete window.chrome; } catch (e) { /* egal */ }
          return;
        }

        // Electron erlaubt Mitteilungen von sich aus („granted“). Ein frischer Chrome fragt erst
        // („default“/„prompt“) – ein ungefragtes „granted“ auf Googles Anmeldeseite fällt auf.
        try {
          if (window.Notification) Object.defineProperty(Notification, 'permission', { get: fn('get permission', function () { return 'default'; }), configurable: true, enumerable: true });
          const pp = window.Permissions && Permissions.prototype;
          const qAlt = pp && pp.query;
          if (qAlt) {
            const q = fn('query', { query(d) {
              if (d && (d.name === 'notifications' || d.name === 'push')) {
                return qAlt.apply(this, arguments).then((st) => { try { Object.defineProperty(st, 'state', { value: 'prompt', configurable: true }); } catch (e) { /* egal */ } return st; });
              }
              return qAlt.apply(this, arguments);
            } }.query);
            Object.defineProperty(pp, 'query', { value: q, writable: true, enumerable: true, configurable: true });
          }
        } catch (e) { /* egal */ }

        const c = window.chrome || {};
        if (!window.chrome) Object.defineProperty(window, 'chrome', { value: c, writable: true, configurable: true, enumerable: true });
        const t0 = performance.timeOrigin / 1000;
        const nav = () => (performance.getEntriesByType('navigation')[0] || {});
        if (!c.loadTimes) {
          c.loadTimes = fn('loadTimes', function () {
            const n = nav();
            return {
              requestTime: t0 + (n.requestStart || 0) / 1000, startLoadTime: t0, commitLoadTime: t0 + (n.responseStart || 0) / 1000,
              finishDocumentLoadTime: t0 + (n.domContentLoadedEventEnd || 0) / 1000, finishLoadTime: t0 + (n.loadEventEnd || 0) / 1000,
              firstPaintTime: t0 + (n.responseEnd || 0) / 1000, firstPaintAfterLoadTime: 0, navigationType: 'Other',
              wasFetchedViaSpdy: true, wasNpnNegotiated: true, npnNegotiatedProtocol: 'h2', wasAlternateProtocolAvailable: false, connectionInfo: 'h2',
            };
          });
        }
        if (!c.csi) {
          c.csi = fn('csi', function () {
            const n = nav();
            return { startE: Math.round(performance.timeOrigin), onloadT: Math.round(performance.timeOrigin + (n.domContentLoadedEventEnd || 0)), pageT: performance.now(), tran: 15 };
          });
        }
        if (!c.app) {
          c.app = {
            isInstalled: false,
            InstallState: { DISABLED: 'disabled', INSTALLED: 'installed', NOT_INSTALLED: 'not_installed' },
            RunningState: { CANNOT_RUN: 'cannot_run', READY_TO_RUN: 'ready_to_run', RUNNING: 'running' },
            getDetails: fn('getDetails', function () { return null; }),
            getIsInstalled: fn('getIsInstalled', function () { return false; }),
            installState: fn('installState', function (cb) { if (typeof cb === 'function') setTimeout(() => cb('not_installed'), 0); }),
            runningState: fn('runningState', function () { return 'cannot_run'; }),
          };
        }
      }
    });
  } catch (e) { /* ältere Umgebung: dann nur die Kennung */ }
}

// Funken: Text mit gedrückter Alt-Taste (Mac: ⌥) markieren sammelt ihn sofort. Oder normal
// markieren und die Maus am Ende kurz still halten: ein kleiner Ring füllt sich, und wenn er
// voll ist, ist der Text gesammelt. Loslassen oder Bewegen vorher bricht ab. Alt+Klick auf ein
// Bild oder einen Link sammelt direkt. Ring und Funken leben in einem geschlossenen Shadow-DOM
// und werden nur per CSSOM gebaut (kein innerHTML, keine <style>-Blöcke), so stört CSP nicht.
if (window.top === window) {
  const AKZENT = '#E8603C';
  const WARTEN = 350;     // so lange still halten, bis der Ring erscheint
  const FUELLEN = 650;    // so lange füllt sich der Ring
  let info = null;
  let infoZeit = 0;
  const frage = () => {
    if (info && Date.now() - infoZeit < 5000) return Promise.resolve(info);
    return ipcRenderer.invoke('funke-info').then((d) => { info = d || { an: false }; infoZeit = Date.now(); return info; }).catch(() => ({ an: false }));
  };
  frage();
  const setze = (e, stil) => { Object.assign(e.style, stil); return e; };
  let wirt = null, wurzel = null;
  const baue = () => {
    if (wirt && wirt.isConnected) return;
    wirt = document.createElement('glimm-funke');
    setze(wirt, { all: 'initial', position: 'fixed', left: '0', top: '0', width: '0', height: '0', zIndex: '2147483647', pointerEvents: 'none' });
    wurzel = wirt.attachShadow({ mode: 'closed' });
    (document.body || document.documentElement).append(wirt);
  };
  // Funken stieben auseinander und ein Kern fliegt nach oben rechts (Richtung Funken-Leiste)
  const spruehen = (x, y) => {
    baue();
    for (let i = 0; i < 10; i++) {
      const k = setze(document.createElement('i'), { all: 'initial', position: 'fixed', left: x - 2.5 + 'px', top: y - 2.5 + 'px', width: '5px', height: '5px', borderRadius: '50%', pointerEvents: 'none',
        background: i % 3 ? AKZENT : '#FFD2B8', boxShadow: '0 0 8px ' + AKZENT });
      wurzel.append(k);
      const w = (Math.PI * 2 * i) / 10 + Math.random() * 0.5, d = 16 + Math.random() * 18;
      k.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(w) * d + 'px,' + (Math.sin(w) * d - 8) + 'px) scale(.3)', opacity: 0 }],
        { duration: 480 + Math.random() * 220, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => k.remove();
    }
    const kern = setze(document.createElement('i'), { all: 'initial', position: 'fixed', left: x - 5 + 'px', top: y - 5 + 'px', width: '10px', height: '10px', borderRadius: '50%', pointerEvents: 'none',
      background: 'radial-gradient(circle, #FFF3D6, ' + AKZENT + ' 60%)', boxShadow: '0 0 14px ' + AKZENT });
    wurzel.append(kern);
    const dx = window.innerWidth - x, dy = -y - 20;
    kern.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { transform: 'translate(' + dx * 0.35 + 'px,' + (dy * 0.35 - 30) + 'px) scale(1.2)', opacity: 1, offset: 0.35 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }).onfinish = () => kern.remove();
  };
  // Der Ring an der Maus: zwei Halbkreise per conic-gradient wären CSS-Text, darum ein SVG-Kreis
  let ring = null, kreis = null;
  const ringBauen = () => {
    baue();
    if (ring) return;
    const ns = 'http://www.w3.org/2000/svg';
    ring = document.createElementNS(ns, 'svg');
    ring.setAttribute('width', '34'); ring.setAttribute('height', '34'); ring.setAttribute('viewBox', '0 0 34 34');
    setze(ring, { position: 'fixed', left: '0', top: '0', pointerEvents: 'none', display: 'none', filter: 'drop-shadow(0 2px 6px rgba(0,0,0,.35))' });
    const grund = document.createElementNS(ns, 'circle');
    grund.setAttribute('cx', '17'); grund.setAttribute('cy', '17'); grund.setAttribute('r', '13');
    grund.setAttribute('fill', 'rgba(30,27,26,.88)'); grund.setAttribute('stroke', 'rgba(255,255,255,.18)'); grund.setAttribute('stroke-width', '3');
    kreis = document.createElementNS(ns, 'circle');
    kreis.setAttribute('cx', '17'); kreis.setAttribute('cy', '17'); kreis.setAttribute('r', '13');
    kreis.setAttribute('fill', 'none'); kreis.setAttribute('stroke', AKZENT); kreis.setAttribute('stroke-width', '3'); kreis.setAttribute('stroke-linecap', 'round');
    kreis.setAttribute('stroke-dasharray', String(2 * Math.PI * 13)); kreis.setAttribute('transform', 'rotate(-90 17 17)');
    const funke = document.createElementNS(ns, 'path');
    funke.setAttribute('d', 'M17 11v3M17 20v3M11 17h3M20 17h3M13 13l1.5 1.5M19.5 19.5L21 21M21 13l-1.5 1.5M14.5 19.5L13 21');
    funke.setAttribute('stroke', '#FFD2B8'); funke.setAttribute('stroke-width', '1.6'); funke.setAttribute('stroke-linecap', 'round');
    ring.append(grund, kreis, funke);
    wurzel.append(ring);
  };
  const imFeld = (n) => {
    const e = n && (n.nodeType === 1 ? n : n.parentElement);
    return !!(e && e.closest && e.closest('input, textarea, select, [contenteditable=""], [contenteditable=true]'));
  };
  const auswahl = () => {
    const sel = window.getSelection();
    const text = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    return text.length >= 2 && !imFeld(sel.anchorNode) ? text.slice(0, 4000) : '';
  };
  const sammleText = (text, x, y) => { ipcRenderer.send('funke', { art: 'text', text: text }); spruehen(x, y); };
  // Halten: Zustand der laufenden Markierung
  let gedrueckt = false, mx = 0, my = 0, still = 0, uhr = 0, gesammelt = false;
  const ringWeg = () => { if (ring) ring.style.display = 'none'; };
  const takt = () => {
    uhr = 0;
    if (!gedrueckt || gesammelt || !info || !info.an || info.halten === false) { ringWeg(); return; }
    const t = Date.now() - still;
    const text = t >= WARTEN ? auswahl() : '';
    if (!text) { ringWeg(); uhr = requestAnimationFrame(takt); return; }
    ringBauen();
    const anteil = Math.min(1, (t - WARTEN) / FUELLEN);
    const rx = mx + 44 > window.innerWidth ? mx - 44 : mx + 10, ry = my - 40 < 4 ? my + 14 : my - 40;
    setze(ring, { display: 'block', left: rx + 'px', top: ry + 'px' });
    kreis.setAttribute('stroke-dashoffset', String(2 * Math.PI * 13 * (1 - anteil)));
    if (anteil >= 1) { gesammelt = true; ringWeg(); sammleText(text, rx + 17, ry + 17); return; }
    uhr = requestAnimationFrame(takt);
  };
  document.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    gedrueckt = true; gesammelt = false; mx = e.clientX; my = e.clientY; still = Date.now();
    frage();
    if (!uhr) uhr = requestAnimationFrame(takt);
  }, true);
  document.addEventListener('mousemove', (e) => {
    if (!gedrueckt) return;
    if (Math.abs(e.clientX - mx) > 3 || Math.abs(e.clientY - my) > 3) { still = Date.now(); ringWeg(); }
    mx = e.clientX; my = e.clientY;
    if (!(e.buttons & 1)) gedrueckt = false;
  }, true);
  document.addEventListener('mouseup', (e) => {
    if (e.button !== 0) return;
    gedrueckt = false; ringWeg();
    // Mit Alt markiert: gleich sammeln
    if (e.altKey && !gesammelt) setTimeout(() => {
      const text = auswahl();
      if (!text) return;
      frage().then((i) => { if (i.an) sammleText(text, e.clientX, e.clientY); });
    }, 10);
  }, true);
  window.addEventListener('blur', () => { gedrueckt = false; ringWeg(); });
  // Alt+Klick auf Bild oder Link
  document.addEventListener('click', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    if (String(getSelection() || '').trim()) return;   // war eine Alt-Markierung, kein Klick
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const bild = t.closest('img, picture');
    const img = bild && (bild.tagName === 'IMG' ? bild : bild.querySelector('img'));
    const link = t.closest('a[href]');
    let d = null;
    if (img && (img.currentSrc || img.src)) d = { art: 'bild', ziel: img.currentSrc || img.src, text: (img.alt || img.title || '').trim() };
    else if (link && /^https?:/i.test(link.href)) d = { art: 'link', ziel: link.href, text: (link.innerText || link.title || '').trim().slice(0, 300) };
    if (!d || (info && !info.an)) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    frage().then((i) => { if (!i.an) return; ipcRenderer.send('funke', d); spruehen(e.clientX, e.clientY); });
  }, true);
}
