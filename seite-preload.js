// Läuft in jeder Webseite, aber abgeschottet (die Seite selbst kommt nicht heran).
// Einzige Aufgabe: Passwörter. Beim Absenden eines Anmeldeformulars meldet es Name und
// Passwort an Glimm (Glimm fragt dann "Passwort speichern?"), und beim Laden einer
// Anmeldeseite füllt es gespeicherte Daten ein. Glimm prüft selbst, auf welcher Adresse
// die Seite wirklich ist, und gibt nur die passenden Daten heraus.
const { ipcRenderer } = require('electron');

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
if (window.top === window) {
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
          const neu = { [art](opts) {
            const p = orig.apply(this, arguments);
            // Nur echte Passkey-Abfragen; Autofill (conditional) bricht ständig still ab
            if (!opts || !opts.publicKey || opts.mediation === 'conditional') return p;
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

// Google-Anmeldung (siehe google-anmeldung.js): Gibt sich Glimm dort als Firefox aus,
// verraten Chrome-Merkmale im JavaScript der Seite den Schwindel. Nur auf accounts.google.*
// und nur in dieser Art verstecken wir sie, bevor die Seite selbst etwas ausführt.
if (/^accounts\.google\.[a-z.]+$/i.test(location.hostname)) {
  let art = '';
  try { art = ipcRenderer.sendSync('google-art'); } catch (e) { art = ''; }
  if (art === 'firefox') {
    try {
      require('electron').contextBridge.executeInMainWorld({
        func: () => {
          const weg = (obj, name, wert) => {
            try { Object.defineProperty(obj, name, { get: () => wert, configurable: true, enumerable: true }); } catch (e) { /* egal */ }
          };
          const N = Navigator.prototype;
          try { delete N.userAgentData; } catch (e) { /* egal */ }
          if ('userAgentData' in navigator) weg(N, 'userAgentData', undefined);
          weg(N, 'vendor', '');
          try { delete window.chrome; } catch (e) { /* egal */ }
        }
      });
    } catch (e) { /* ältere Umgebung: dann nur die Kennung */ }
  }
}
