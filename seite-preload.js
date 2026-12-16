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

// Passkeys (WebAuthn): Glimm speichert Passkeys selbst (main.js, „Passkeys in Glimm“) und fragt
// mit einem eigenen Dialog. Dafür fängt ein kleiner Teil im Hauptteil der Seite
// navigator.credentials.create/get ab und schickt die Abfrage hierher, von hier geht sie an Glimm.
// Den Ursprung bestimmt Glimm selbst (aus dem Rahmen), nicht die Seite. Kennt Glimm keinen
// passenden Passkey oder will man „Handy oder Schlüssel“, geht es wie bisher an Windows Hello
// bzw. den Sicherheitsschlüssel; dann meldet der Mithörer nur „geklappt“ oder den Fehlernamen.
// Nicht auf Googles Anmeldeseiten: dort zählt jede Änderung am Seiten-JavaScript als Verdacht.
if (window.top === window && !istGoogle) {
  const { contextBridge } = require('electron');
  let glimmAn = false;
  try { glimmAn = !!ipcRenderer.sendSync('passkey-glimm-an'); } catch (e) { glimmAn = false; }
  window.addEventListener('glimm-passkey', (e) => {
    try {
      const d = JSON.parse(String(e.detail || ''));
      ipcRenderer.send('passkey-ergebnis', { art: String(d.art || ''), ok: !!d.ok, name: String(d.name || ''), msg: String(d.msg || ''), ms: Number(d.ms) || 0 });
    } catch (x) { /* kaputte Meldung ignorieren */ }
  });
  window.addEventListener('glimm-pk-frage', (e) => {
    let d;
    try { d = JSON.parse(String(e.detail || '')); } catch (x) { return; }
    const nr = Number(d && d.nr) || 0;
    ipcRenderer.invoke('passkey-glimm', { nr: nr, art: String(d.art || ''), mediation: String(d.mediation || ''), opts: d.opts })
      .catch(() => ({ weiter: true }))
      .then((a) => window.dispatchEvent(new CustomEvent('glimm-pk-antwort', { detail: JSON.stringify({ nr: nr, antwort: a || { weiter: true } }) })));
  });
  window.addEventListener('glimm-pk-abbruch', (e) => {
    try { ipcRenderer.send('passkey-abbruch', Number(JSON.parse(String(e.detail || '')).nr) || 0); } catch (x) { /* egal */ }
  });
  try {
    contextBridge.executeInMainWorld({
      args: [glimmAn],
      func: (glimmAn) => {
        const proto = window.CredentialsContainer && CredentialsContainer.prototype;
        const PKC = window.PublicKeyCredential;
        if (!proto || !PKC) return;
        const melde = (d) => { try { window.dispatchEvent(new CustomEvent('glimm-passkey', { detail: JSON.stringify(d) })); } catch (e) { /* egal */ } };
        const abbruch = (signal) => (signal && signal.reason !== undefined ? signal.reason : new DOMException('The operation was aborted.', 'AbortError'));
        // wie ein Autofill, bei dem nie jemand einen Vorschlag wählt: wartet, bis die Seite abbricht
        const warteBisAbbruch = (signal) => new Promise((_ja, nein) => {
          if (!signal) return;
          if (signal.aborted) return nein(abbruch(signal));
          signal.addEventListener('abort', () => nein(abbruch(signal)), { once: true });
        });

        const b64u = (x) => {
          const b = x instanceof ArrayBuffer ? new Uint8Array(x) : new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
          let s = '';
          for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
          return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        };
        const puffer = (s) => {
          s = String(s).replace(/-/g, '+').replace(/_/g, '/');
          while (s.length % 4) s += '=';
          const t = atob(s);
          const u = new Uint8Array(t.length);
          for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
          return u.buffer;
        };
        const bytes = (x) => { if (!(x instanceof ArrayBuffer || ArrayBuffer.isView(x))) throw new TypeError('BufferSource erwartet'); return b64u(x); };
        const liste = (l) => (Array.isArray(l) ? l.map((c) => ({ id: bytes(c.id), type: String(c.type || 'public-key') })) : []);
        // Optionen als reines JSON (Bytes als base64url) für Glimm
        const flach = (pk, art) => {
          const ext = pk.extensions || {};
          if (art === 'create') {
            const sel = pk.authenticatorSelection || {};
            return {
              rp: { id: pk.rp && pk.rp.id !== undefined ? String(pk.rp.id) : '', name: String((pk.rp && pk.rp.name) || '') },
              user: { id: bytes(pk.user.id), name: String(pk.user.name || ''), displayName: String(pk.user.displayName || '') },
              challenge: bytes(pk.challenge),
              pubKeyCredParams: Array.isArray(pk.pubKeyCredParams) ? pk.pubKeyCredParams.map((p) => ({ type: String(p.type || ''), alg: Number(p.alg) })) : [],
              excludeCredentials: liste(pk.excludeCredentials),
              authenticatorSelection: { authenticatorAttachment: String(sel.authenticatorAttachment || ''), residentKey: String(sel.residentKey || ''), userVerification: String(sel.userVerification || '') },
              timeout: Number(pk.timeout) || 0,
              extensions: { credProps: !!ext.credProps }
            };
          }
          return { rpId: pk.rpId !== undefined ? String(pk.rpId) : '', challenge: bytes(pk.challenge), allowCredentials: liste(pk.allowCredentials), timeout: Number(pk.timeout) || 0, userVerification: String(pk.userVerification || '') };
        };

        // Fertiger Passkey wie vom Browser: echte Prototypen (instanceof klappt), Werte als eigene Felder.
        // Beschreibbar, weil z. B. GitHub (webauthn-json) danach selbst credential.toJSON = … setzt.
        const def = (o, werte) => { for (const k of Object.keys(werte)) Object.defineProperty(o, k, { value: werte[k], writable: true, enumerable: true, configurable: true }); return o; };
        const baue = (art, c, credProps) => {
          const ext = credProps ? { credProps: { rk: true } } : {};
          let antwort, json;
          if (art === 'create') {
            antwort = def(Object.create((window.AuthenticatorAttestationResponse || Object).prototype), {
              clientDataJSON: puffer(c.clientDataJSON), attestationObject: puffer(c.attestationObject),
              getTransports: () => c.transports.slice(), getAuthenticatorData: () => puffer(c.authenticatorData),
              getPublicKey: () => puffer(c.publicKey), getPublicKeyAlgorithm: () => c.publicKeyAlgorithm
            });
            json = { clientDataJSON: c.clientDataJSON, attestationObject: c.attestationObject, authenticatorData: c.authenticatorData, transports: c.transports.slice(), publicKey: c.publicKey, publicKeyAlgorithm: c.publicKeyAlgorithm };
          } else {
            antwort = def(Object.create((window.AuthenticatorAssertionResponse || Object).prototype), {
              clientDataJSON: puffer(c.clientDataJSON), authenticatorData: puffer(c.authenticatorData),
              signature: puffer(c.signature), userHandle: c.userHandle ? puffer(c.userHandle) : null
            });
            json = { clientDataJSON: c.clientDataJSON, authenticatorData: c.authenticatorData, signature: c.signature, userHandle: c.userHandle || undefined };
          }
          return def(Object.create(PKC.prototype), {
            id: c.id, rawId: puffer(c.id), type: 'public-key', authenticatorAttachment: 'platform', response: antwort,
            getClientExtensionResults: () => JSON.parse(JSON.stringify(ext)),
            toJSON: () => ({ id: c.id, rawId: c.id, type: 'public-key', authenticatorAttachment: 'platform', clientExtensionResults: JSON.parse(JSON.stringify(ext)), response: json })
          });
        };

        let nr = 0;
        const warten = new Map();
        window.addEventListener('glimm-pk-antwort', (e) => {
          try {
            const d = JSON.parse(String(e.detail || ''));
            const w = warten.get(d.nr);
            if (w) { warten.delete(d.nr); w(d.antwort); }
          } catch (x) { /* egal */ }
        });
        const frageGlimm = (art, opts, mediation, signal) => new Promise((ja, nein) => {
          if (signal && signal.aborted) return nein(abbruch(signal));
          const n = ++nr;
          warten.set(n, ja);
          if (signal) signal.addEventListener('abort', () => {
            if (!warten.has(n)) return;
            warten.delete(n);
            window.dispatchEvent(new CustomEvent('glimm-pk-abbruch', { detail: JSON.stringify({ nr: n }) }));
            nein(abbruch(signal));
          }, { once: true });
          window.dispatchEvent(new CustomEvent('glimm-pk-frage', { detail: JSON.stringify({ nr: n, art: art, mediation: mediation || '', opts: opts }) }));
        });

        ['get', 'create'].forEach((art) => {
          const alt = Object.getOwnPropertyDescriptor(proto, art);
          if (!alt || typeof alt.value !== 'function') return;
          const orig = alt.value;
          const neu = { [art](opts) {
            if (!opts || !opts.publicKey) return orig.apply(this, arguments);
            const selbst = this, argumente = arguments;
            const m = opts.mediation;
            // Weg über Windows (Hello, Handy, Sicherheitsschlüssel)
            const nativ = () => {
              // Stille Abfragen (Passkey-Autofill „conditional“, „immediate“): Chrome zeigt dafür
              // nur einen Vorschlag im Eingabefeld. Electron hat diese Vorschläge nicht und öffnet
              // stattdessen sofort das Windows-Sicherheitsfenster – ungefragt, beim Laden der Seite.
              // Deshalb kommen sie gar nicht erst bei Windows an.
              if (m === 'conditional' && art === 'get') return warteBisAbbruch(opts.signal);
              if (m === 'conditional' || m === 'immediate') return Promise.reject(new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError'));
              const p = orig.apply(selbst, argumente);
              const start = Date.now();
              p.then(() => melde({ art: art, ok: true }), (f) => melde({ art: art, ok: false, name: f && f.name, msg: String((f && f.message) || '').slice(0, 300), ms: Date.now() - start }));
              return p;
            };
            if (!glimmAn || m === 'immediate' || (m === 'conditional' && art === 'create')) return nativ();
            let flachOpts;
            try { flachOpts = flach(opts.publicKey, art); } catch (e) { return nativ(); }   // falsche Typen: Chromium meldet den richtigen Fehler
            return frageGlimm(art, flachOpts, m, opts.signal).then((a) => {
              if (!a || a.weiter) return nativ();
              if (a.warte) return warteBisAbbruch(opts.signal);
              if (a.ok && a.cred) return baue(art, a.cred, a.credProps);
              throw new DOMException(a.msg || 'The operation either timed out or was not allowed.', a.fehler || 'NotAllowedError');
            });
          } }[art];
          Object.defineProperty(proto, art, { value: neu, writable: alt.writable, enumerable: alt.enumerable, configurable: alt.configurable });
        });

        // Glimm ist selbst ein Passkey-Speicher mit Bestätigung: Seiten dürfen „Passkey anlegen“ anbieten
        if (glimmAn) {
          const ja = { isUserVerifyingPlatformAuthenticatorAvailable() { return Promise.resolve(true); } }.isUserVerifyingPlatformAuthenticatorAvailable;
          try { Object.defineProperty(PKC, 'isUserVerifyingPlatformAuthenticatorAvailable', { value: ja, writable: true, configurable: true }); } catch (e) { /* egal */ }
          const fahig = PKC.getClientCapabilities;
          if (typeof fahig === 'function') {
            const neuF = { getClientCapabilities() {
              return fahig.call(PKC).catch(() => ({})).then((c) => Object.assign({}, c, { passkeyPlatformAuthenticator: true, userVerifyingPlatformAuthenticator: true, conditionalGet: true }));
            } }.getClientCapabilities;
            try { Object.defineProperty(PKC, 'getClientCapabilities', { value: neuF, writable: true, configurable: true }); } catch (e) { /* egal */ }
          }
        }
      }
    });
  } catch (e) { /* ältere Umgebung: dann eben ohne Glimm-Passkeys */ }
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

// Videos und Eingaben melden: Glimm legt Tabs mit laufendem Video, Bild-in-Bild oder halb
// ausgefüllten Formularen nicht schlafen und zeigt den Bild-in-Bild-Knopf nur, wo ein Video ist.
if (window.top === window) {
  let zuletzt = '';
  const melde = () => {
    const videos = [...document.querySelectorAll('video')];
    const d = {
      video: videos.some((v) => v.readyState > 0 && !v.disablePictureInPicture && (v.videoWidth || v.offsetWidth) > 120),
      spielt: videos.some((v) => !v.paused && !v.ended && v.readyState > 2),
      pip: !!document.pictureInPictureElement
    };
    const s = JSON.stringify(d);
    if (s === zuletzt) return;
    zuletzt = s;
    ipcRenderer.send('seite-medien', d);
  };
  let uhr = 0;
  const bald = () => { clearTimeout(uhr); uhr = setTimeout(melde, 150); };
  ['play', 'playing', 'pause', 'ended', 'emptied', 'loadedmetadata', 'enterpictureinpicture', 'leavepictureinpicture'].forEach((n) => document.addEventListener(n, bald, true));
  // Kopieren auf Webseiten zählt Glimm nur (für den Tipp „Funken“), der Text bleibt hier
  document.addEventListener('copy', () => ipcRenderer.send('seite-kopiert'), true);
  let getippt = false;
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (getippt || !t || t.type === 'password' || t.type === 'search') return;
    if (!(t.closest && (t.closest('form') || t.tagName === 'TEXTAREA' || t.isContentEditable))) return;
    getippt = true;
    ipcRenderer.send('seite-eingabe');
  }, true);
}

// Leseansicht: Glimm schickt den herausgeschälten Artikel (siehe leseansicht.js), hier wird er als
// ruhige Ebene über die Seite gelegt. Geschlossenes Shadow-DOM, Stile als Constructable Stylesheet
// (zählt nicht als Inline-Stil, CSP der Seite stört also nicht). Der Artikel wird nicht per innerHTML
// eingesetzt, sondern Knoten für Knoten nachgebaut: nur harmlose Tags, nur Links und Bilder über
// http(s), keine Attribute außer den nötigen. Esc oder der Knopf oben schließt, die Seite darunter
// ist dann genau so wie vorher (auch die Scrollstelle).
if (window.top === window) {
  const TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'EM', 'STRONG', 'B', 'I', 'U', 'S', 'SUB', 'SUP',
    'A', 'IMG', 'FIGURE', 'FIGCAPTION', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'CAPTION', 'BR', 'HR', 'DL', 'DT', 'DD', 'MARK', 'SMALL', 'Q', 'CITE', 'ABBR', 'TIME', 'DEL', 'INS', 'KBD']);
  const WEG = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'SVG', 'MATH', 'TEMPLATE', 'LINK', 'META', 'CANVAS', 'VIDEO', 'AUDIO']);
  const webAdresse = (u) => { try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
  const baueNach = (quelle, ziel) => {
    for (const n of [...quelle.childNodes]) {
      if (n.nodeType === 3) { ziel.append(document.createTextNode(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName.toUpperCase();
      if (WEG.has(tag)) continue;
      if (!TAGS.has(tag)) { baueNach(n, ziel); continue; }   // div, span, section …: nur den Inhalt übernehmen
      if (tag === 'IMG') {
        const src = webAdresse(n.getAttribute('src') || '');
        if (!src) continue;
        const img = document.createElement('img');
        img.src = src; img.alt = n.getAttribute('alt') || ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer-when-downgrade';
        ziel.append(img);
        continue;
      }
      const e = document.createElement(tag.toLowerCase());
      if (tag === 'A') {
        const href = webAdresse(n.getAttribute('href') || '');
        if (href) e.href = href;
      }
      if ((tag === 'TD' || tag === 'TH') && /^\d{1,2}$/.test(n.getAttribute('colspan') || '')) e.colSpan = Number(n.getAttribute('colspan'));
      baueNach(n, e);
      ziel.append(e);
    }
  };
  const THEMEN = {
    hell: { grund: '#FBFAF8', text: '#1F1C1B', leise: '#6E6762', linie: 'rgba(0,0,0,.09)', flaeche: 'rgba(0,0,0,.045)' },
    sepia: { grund: '#F4ECDD', text: '#3B2F23', leise: '#7D6B57', linie: 'rgba(80,55,20,.14)', flaeche: 'rgba(80,55,20,.07)' },
    dunkel: { grund: '#17151A', text: '#E9E4E0', leise: '#9D958F', linie: 'rgba(255,255,255,.10)', flaeche: 'rgba(255,255,255,.06)' }
  };
  const STIL = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .ebene { position: fixed; inset: 0; overflow-y: auto; overflow-x: hidden; background: var(--grund); color: var(--text); outline: none;
      font-family: var(--schrift); -webkit-font-smoothing: antialiased; scroll-behavior: smooth; }
    .ebene.rein { animation: rein .32s cubic-bezier(.2,.8,.25,1); }
    .ebene.raus { animation: raus .2s ease-in forwards; }
    @keyframes rein { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    @keyframes raus { to { opacity: 0; transform: translateY(8px); } }
    @media (prefers-reduced-motion: reduce) { .ebene.rein, .ebene.raus { animation-duration: .01s; } .ebene { scroll-behavior: auto; } }
    .fortschritt { position: sticky; top: 0; height: 3px; margin-bottom: -3px; z-index: 2; background: var(--akzent); transform-origin: 0 50%; transform: scaleX(0); }
    .kopf { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 6px; padding: 12px 18px; background: color-mix(in srgb, var(--grund) 88%, transparent);
      backdrop-filter: blur(12px); font: 500 13px/1 "Segoe UI", system-ui, sans-serif; color: var(--leise); transition: box-shadow .2s; }
    .kopf.schatten { box-shadow: 0 1px 0 var(--linie); }
    .kopf .quelle { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-left: 4px; color: var(--text); font-weight: 600; }
    .kopf.mittitel .quelle { animation: rein .25s ease-out; }
    .kopf button { all: unset; cursor: default; height: 30px; min-width: 30px; padding: 0 9px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      color: var(--text); font: 500 13px/1 "Segoe UI", system-ui, sans-serif; transition: background .15s; }
    .kopf button:hover { background: var(--flaeche); }
    .kopf button:focus-visible { outline: 2px solid var(--akzent); outline-offset: 1px; }
    .kopf button.an { background: var(--flaeche); box-shadow: inset 0 0 0 1px var(--linie); }
    .kopf .gruppe { display: flex; gap: 2px; padding: 0 6px; border-left: 1px solid var(--linie); }
    .kopf .punkt { width: 16px; height: 16px; border-radius: 50%; box-shadow: inset 0 0 0 1px var(--linie); }
    .kopf svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    article { max-width: var(--breite); margin: 0 auto; padding: 34px 28px 120px; font-size: var(--groesse); line-height: 1.68; }
    .seite { font: 600 12px/1 "Segoe UI", system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: var(--akzent); }
    h1.titel { font-family: var(--titelschrift); font-size: 1.85em; line-height: 1.2; font-weight: 700; letter-spacing: -.01em; margin: 14px 0 12px; text-wrap: balance; }
    .info { font: 14px/1.4 "Segoe UI", system-ui, sans-serif; color: var(--leise); padding-bottom: 26px; margin-bottom: 30px; border-bottom: 1px solid var(--linie); }
    .text h1, .text h2, .text h3, .text h4 { font-family: var(--titelschrift); line-height: 1.3; margin: 1.6em 0 .5em; }
    .text h1 { font-size: 1.4em; } .text h2 { font-size: 1.3em; } .text h3 { font-size: 1.12em; } .text h4, .text h5, .text h6 { font-size: 1em; }
    .text p { margin: 0 0 1.1em; }
    .text a { color: var(--akzent); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
    .text img { display: block; max-width: 100%; height: auto; margin: 1.6em auto; border-radius: 10px; }
    .text figure { margin: 1.8em 0; } .text figure img { margin: 0 auto .6em; }
    .text figcaption { font: 13.5px/1.45 "Segoe UI", system-ui, sans-serif; color: var(--leise); text-align: center; }
    .text blockquote { margin: 1.4em 0; padding: .1em 0 .1em 1.1em; border-left: 3px solid var(--akzent); color: var(--leise); font-style: italic; }
    .text pre, .text code, .text kbd { font-family: Consolas, "SF Mono", ui-monospace, monospace; font-size: .86em; background: var(--flaeche); border-radius: 6px; }
    .text code, .text kbd { padding: .12em .35em; }
    .text pre { padding: 14px 16px; overflow-x: auto; line-height: 1.5; } .text pre code { background: none; padding: 0; }
    .text ul, .text ol { padding-left: 1.4em; margin: 0 0 1.1em; } .text li { margin: .3em 0; }
    .text hr { border: 0; border-top: 1px solid var(--linie); margin: 2em 0; }
    .text table { border-collapse: collapse; width: 100%; font-size: .88em; margin: 1.4em 0; display: block; overflow-x: auto; }
    .text th, .text td { border: 1px solid var(--linie); padding: 6px 10px; text-align: left; vertical-align: top; }
    .text mark { background: color-mix(in srgb, var(--akzent) 30%, transparent); color: inherit; }
    .ende { margin-top: 48px; display: flex; justify-content: center; }
    .ende button { all: unset; cursor: default; font: 500 13px/1 "Segoe UI", system-ui, sans-serif; color: var(--leise); padding: 10px 16px; border-radius: 999px; box-shadow: inset 0 0 0 1px var(--linie); }
    .ende button:hover { color: var(--text); background: var(--flaeche); }
  `;
  const SVG = { zu: 'M6 6l12 12M18 6L6 18', klein: 'M5 18L9.5 6h1L15 18M6.6 14h6.8', gross: 'M3 19L9 4h2l6 15M5.2 14h9.6M18 8v6M15 11h6' };
  const ns = 'http://www.w3.org/2000/svg';
  const bild = (d) => { const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.append(p); return s; };
  let offen = null;   // { wirt, ebene, overflowVorher }

  const schliessen = (melden) => {
    if (!offen) return;
    const o = offen;
    offen = null;
    document.removeEventListener('keydown', o.taste, true);
    document.documentElement.style.overflow = o.overflowVorher;
    const weg = () => o.wirt.remove();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) weg();
    else { o.ebene.classList.add('raus'); setTimeout(weg, 200); }
    if (melden !== false) ipcRenderer.send('lesen-stand', { an: false });
  };

  const oeffnen = (a, e) => {
    if (offen) schliessen(false);
    const wirt = document.createElement('glimm-lesen');
    wirt.style.setProperty('all', 'initial', 'important');
    wirt.style.setProperty('position', 'fixed', 'important');
    wirt.style.setProperty('inset', '0', 'important');
    wirt.style.setProperty('z-index', '2147483647', 'important');
    const wurzel = wirt.attachShadow({ mode: 'closed' });
    const blatt = new CSSStyleSheet();
    blatt.replaceSync(STIL);
    wurzel.adoptedStyleSheets = [blatt];

    const ebene = document.createElement('div');
    ebene.className = 'ebene rein';
    ebene.tabIndex = -1;
    ebene.setAttribute('role', 'document');
    ebene.lang = a.sprache || '';
    ebene.dir = a.richtung || 'ltr';
    const stelle = () => {
      const t = THEMEN[e.thema] || THEMEN.hell;
      const serif = e.schrift !== 'ohne';
      const werte = { '--grund': t.grund, '--text': t.text, '--leise': t.leise, '--linie': t.linie, '--flaeche': t.flaeche, '--akzent': e.akzent || '#E8603C',
        '--groesse': e.groesse + 'px', '--breite': Math.round(e.groesse * 36) + 'px',
        '--schrift': serif ? 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, Cambria, serif' : '"Segoe UI", system-ui, -apple-system, sans-serif',
        '--titelschrift': serif ? 'Charter, "Iowan Old Style", Georgia, serif' : '"Segoe UI", system-ui, -apple-system, sans-serif' };
      Object.keys(werte).forEach((k) => ebene.style.setProperty(k, werte[k]));
      ebene.style.colorScheme = e.thema === 'dunkel' ? 'dark' : 'light';
      themenKnoepfe.forEach((k) => k.classList.toggle('an', k.dataset.thema === e.thema));
      schriftKnopf.textContent = serif ? 'Serif' : 'Ohne Serifen';
    };
    const aendere = (neu) => { Object.assign(e, neu); stelle(); ipcRenderer.send('lesen-einst', { groesse: e.groesse, thema: e.thema, schrift: e.schrift }); };

    const knopf = (titel, inhalt, klick) => { const b = document.createElement('button'); b.title = titel; b.setAttribute('aria-label', titel); if (typeof inhalt === 'string') b.textContent = inhalt; else b.append(inhalt); b.addEventListener('click', klick); return b; };
    const kopf = document.createElement('div');
    kopf.className = 'kopf';
    const quelle = document.createElement('span');
    quelle.className = 'quelle';
    quelle.textContent = '';
    const kleiner = knopf('Schrift kleiner', bild(SVG.klein), () => aendere({ groesse: Math.max(14, e.groesse - 1) }));
    const groesser = knopf('Schrift größer', bild(SVG.gross), () => aendere({ groesse: Math.min(28, e.groesse + 1) }));
    const schriftKnopf = knopf('Schriftart wechseln', '', () => aendere({ schrift: e.schrift === 'ohne' ? 'serif' : 'ohne' }));
    const themenKnoepfe = Object.keys(THEMEN).map((n) => {
      const p = document.createElement('i'); p.className = 'punkt'; p.style.background = THEMEN[n].grund;
      const b = knopf({ hell: 'Hell', sepia: 'Sepia', dunkel: 'Dunkel' }[n], p, () => aendere({ thema: n }));
      b.dataset.thema = n;
      return b;
    });
    const gruppe = (...k) => { const g = document.createElement('div'); g.className = 'gruppe'; g.append(...k); return g; };
    const zu = knopf('Leseansicht schließen (Esc)', bild(SVG.zu), () => schliessen());
    kopf.append(quelle, gruppe(kleiner, groesser, schriftKnopf), gruppe(...themenKnoepfe), zu);
    const fortschritt = document.createElement('div');
    fortschritt.className = 'fortschritt';

    const art = document.createElement('article');
    const seite = document.createElement('div'); seite.className = 'seite'; seite.textContent = a.seite || '';
    const h1 = document.createElement('h1'); h1.className = 'titel'; h1.textContent = a.titel || document.title;
    const info = document.createElement('div'); info.className = 'info';
    const minuten = Math.max(1, Math.round((a.worte || 0) / 220));
    info.textContent = [a.autor, minuten + ' Min. Lesezeit'].filter(Boolean).join(' · ');
    const text = document.createElement('div'); text.className = 'text';
    const roh = new DOMParser().parseFromString(String(a.html || ''), 'text/html');   // inertes Dokument: nichts lädt, nichts läuft
    baueNach(roh.body, text);
    // Steht die Überschrift des Artikels noch vorne im Text, ist sie der bessere Titel (der Seitentitel
    // hat oft noch „– Name der Zeitung“ dran): als Titel nehmen und nicht doppelt zeigen
    const erste = text.firstElementChild && /^H[12]$/.test(text.firstElementChild.tagName) ? text.firstElementChild : null;
    const t1 = h1.textContent.trim().toLowerCase(), t2 = erste ? erste.textContent.trim().toLowerCase() : '';
    if (erste && t2 && (t1 === t2 || t1.includes(t2) || t2.includes(t1) || t2.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && t1.includes(w)).length >= 2)) {
      h1.textContent = erste.textContent.trim();
      erste.remove();
    }
    const ende = document.createElement('div'); ende.className = 'ende';
    ende.append(knopf('Zur Originalseite', 'Zur Originalseite', () => schliessen()));
    art.append(seite, h1, info, text, ende);
    ebene.append(fortschritt, kopf, art);
    wurzel.append(ebene);
    stelle();

    ebene.addEventListener('scroll', () => {
      const max = ebene.scrollHeight - ebene.clientHeight;
      fortschritt.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, ebene.scrollTop / max) : 0) + ')';
      kopf.classList.toggle('schatten', ebene.scrollTop > 4);
      // Ist die Überschrift weggescrollt, steht sie klein oben im Kopf
      const weg = h1.getBoundingClientRect().bottom < 56;
      if (weg !== kopf.classList.contains('mittitel')) { kopf.classList.toggle('mittitel', weg); quelle.textContent = weg ? h1.textContent : ''; }
    }, { passive: true });
    const taste = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); schliessen(); } };
    document.addEventListener('keydown', taste, true);
    const overflowVorher = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    (document.body || document.documentElement).append(wirt);
    offen = { wirt, ebene, taste, overflowVorher };
    ebene.focus({ preventScroll: true });
    ipcRenderer.send('lesen-stand', { an: true });
  };

  ipcRenderer.on('lesen-zeigen', (_e, d) => { if (d && d.artikel) oeffnen(d.artikel, Object.assign({ groesse: 19, thema: 'hell', schrift: 'serif' }, d.einst || {})); });
  ipcRenderer.on('lesen-aus', () => schliessen());
  window.addEventListener('pagehide', () => { if (offen) schliessen(); });
}
