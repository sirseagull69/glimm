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
