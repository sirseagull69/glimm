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

// Funken: Markierter Text bekommt eine kleine Blase „Funke“, ein Klick legt ihn in die Sammlung.
// Alt+Klick (Mac: ⌥-Klick) auf ein Bild oder einen Link sammelt direkt. Die Blase lebt in einem
// geschlossenen Shadow-DOM, damit die Seite sie weder sieht noch verstellt. Alles nur per CSSOM
// gebaut (kein innerHTML, keine <style>-Blöcke), so stören strenge Seiten-Regeln (CSP) nicht.
if (window.top === window) {
  const AKZENT = '#E8603C';
  const SCHRIFT = 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif';
  const PFAD = 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z';
  let info = null;
  let infoZeit = 0;
  const frage = () => {
    if (info && Date.now() - infoZeit < 5000) return Promise.resolve(info);
    return ipcRenderer.invoke('funke-info').then((d) => { info = d || { an: false }; infoZeit = Date.now(); return info; }).catch(() => ({ an: false }));
  };
  const setze = (e, stil) => { Object.assign(e.style, stil); return e; };
  const svg = (groesse, farbe) => {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', groesse); s.setAttribute('height', groesse);
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', farbe);
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', PFAD);
    s.append(p);
    return s;
  };
  let wirt = null, wurzel = null, blase = null, wort = null, auswahlText = '', offen = false;
  const baue = () => {
    if (wirt && wirt.isConnected) return;
    wirt = document.createElement('glimm-funke');
    setze(wirt, { all: 'initial', position: 'fixed', left: '0', top: '0', width: '0', height: '0', zIndex: '2147483647', pointerEvents: 'none' });
    wurzel = wirt.attachShadow({ mode: 'closed' });
    blase = setze(document.createElement('button'), {
      all: 'initial', position: 'fixed', left: '0', top: '0', display: 'none', alignItems: 'center', gap: '7px', boxSizing: 'border-box',
      height: '34px', padding: '0 14px 0 11px', borderRadius: '12px', background: '#1E1B1A', color: '#F4EFEC',
      border: '1px solid rgba(255,255,255,.09)', boxShadow: '0 10px 28px rgba(0,0,0,.32), 0 2px 6px rgba(0,0,0,.22)',
      font: '600 13px/1 ' + SCHRIFT, letterSpacing: '0', cursor: 'pointer', pointerEvents: 'auto', whiteSpace: 'nowrap',
      transition: 'background .15s ease, transform .15s ease', userSelect: 'none'
    });
    blase.setAttribute('aria-label', 'Als Funken sammeln');
    blase.title = 'In deine Funken legen';
    wort = document.createElement('span');
    wort.textContent = 'Funke';
    blase.append(svg(16, AKZENT), wort);
    blase.addEventListener('mouseenter', () => { blase.style.background = '#2A2523'; });
    blase.addEventListener('mouseleave', () => { blase.style.background = '#1E1B1A'; });
    // Klick darf die Markierung nicht aufheben
    blase.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
    blase.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!auswahlText) return;
      ipcRenderer.send('funke', { art: 'text', text: auswahlText });
      const r = blase.getBoundingClientRect();
      spruehen(r.left + 19, r.top + r.height / 2);
      wort.textContent = 'Gesammelt';
      blase.style.background = AKZENT; blase.style.color = '#FFFFFF'; blase.style.borderColor = 'transparent';
      blase.firstChild.setAttribute('stroke', '#FFFFFF');
      blase.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      setTimeout(() => zu(true), 650);
    });
    wurzel.append(blase);
    (document.body || document.documentElement).append(wirt);
  };
  // Kleine Funken stieben auseinander (bestätigt das Sammeln, auch beim Alt+Klick)
  const spruehen = (x, y) => {
    baue();
    for (let i = 0; i < 9; i++) {
      const k = setze(document.createElement('i'), { all: 'initial', position: 'fixed', left: x - 2.5 + 'px', top: y - 2.5 + 'px', width: '5px', height: '5px', borderRadius: '50%', pointerEvents: 'none',
        background: i % 3 ? AKZENT : '#FFD2B8', boxShadow: '0 0 8px ' + AKZENT });
      wurzel.append(k);
      const w = (Math.PI * 2 * i) / 9 + Math.random() * 0.5, d = 18 + Math.random() * 18;
      k.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(w) * d + 'px,' + (Math.sin(w) * d - 10) + 'px) scale(.3)', opacity: 0 }],
        { duration: 520 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => k.remove();
    }
  };
  const zu = (sanft) => {
    if (!blase || !offen) return;
    offen = false;
    auswahlText = '';
    if (!sanft) { blase.style.display = 'none'; return; }
    blase.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px) scale(.96)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' })
      .onfinish = () => { if (!offen) blase.style.display = 'none'; };
  };
  const imFeld = (n) => {
    const e = n && (n.nodeType === 1 ? n : n.parentElement);
    return !!(e && e.closest && e.closest('input, textarea, select, [contenteditable=""], [contenteditable=true]'));
  };
  const zeige = async () => {
    const sel = window.getSelection();
    const text = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    if (text.length < 2 || imFeld(sel.anchorNode)) { zu(false); return; }
    const i = await frage();
    if (!i.an || !i.blase) return;
    const r = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
    if (!r || (!r.width && !r.height)) return;
    baue();
    auswahlText = text.slice(0, 4000);
    wort.textContent = 'Funke';
    Object.assign(blase.style, { background: '#1E1B1A', color: '#F4EFEC', borderColor: 'rgba(255,255,255,.09)', display: 'flex', opacity: '1' });
    blase.firstChild.setAttribute('stroke', AKZENT);
    const b = blase.offsetWidth || 92, h = 34;
    const x = Math.max(8, Math.min(window.innerWidth - b - 8, r.left + r.width / 2 - b / 2));
    const oben = r.top - h - 10;
    const y = oben > 8 ? oben : Math.min(window.innerHeight - h - 8, r.bottom + 10);
    blase.style.left = x + 'px'; blase.style.top = y + 'px';
    if (!offen) blase.animate([{ opacity: 0, transform: 'translateY(6px) scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.34,1.4,.64,1)' });
    offen = true;
  };
  const vonUns = (e) => !!(wirt && e.composedPath && e.composedPath().includes(wirt));
  document.addEventListener('mouseup', (e) => { if (e.button === 0 && !vonUns(e)) setTimeout(zeige, 10); }, true);
  document.addEventListener('keyup', (e) => { if (e.shiftKey || e.key === 'Shift') setTimeout(zeige, 10); }, true);
  document.addEventListener('mousedown', (e) => { if (!vonUns(e)) zu(false); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') zu(false); }, true);
  window.addEventListener('scroll', () => zu(false), true);
  window.addEventListener('blur', () => zu(false));
  // Alt+Klick auf Bild oder Link
  document.addEventListener('click', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0 || vonUns(e)) return;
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
