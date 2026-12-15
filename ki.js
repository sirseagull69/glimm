// KI-Seite: eine Seitenleiste rechts neben der Webseite, in der Claude, ChatGPT, Gemini & Co.
// als ihre normalen Web-Apps laufen, mit deinen eigenen Logins (gleiche Sitzung wie die Tabs,
// also kein API-Schlüssel nötig). Jede KI bekommt pro Fenster eine eigene Ebene, die beim
// Umschalten offen bleibt, damit der Chat nicht verloren geht.
//
// Glimm-eigenes Extra: Seiten und markierten Text mit einem Klick an die KI geben. Dafür
// sucht Glimm das Eingabefeld der KI, fügt den Text über die Zwischenablage ein (das können
// alle Chat-Seiten, lange Texte werden dort z. B. zum Anhang) und schickt ihn auf Wunsch ab.
// Die Zwischenablage wird danach wiederhergestellt. Private Fenster haben keine KI-Seite.
'use strict';
const { WebContentsView, clipboard } = require('electron');

const KIS = [
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new', farbe: '#D97757', text: 'Von Anthropic. Schreibt, erklärt und denkt mit.' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', farbe: '#10A37F', text: 'Von OpenAI.' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', farbe: '#4C8DF6', text: 'Von Google, mit deinem Google-Konto.' },
  { id: 'lechat', name: 'Le Chat', url: 'https://chat.mistral.ai/chat', farbe: '#FA6E1E', text: 'Von Mistral aus Frankreich.' },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai/', farbe: '#20A3A0', text: 'Sucht im Netz und nennt Quellen.' },
  { id: 'copilot', name: 'Copilot', url: 'https://copilot.microsoft.com/', farbe: '#3A8EE6', text: 'Von Microsoft.' },
  { id: 'grok', name: 'Grok', url: 'https://grok.com/', farbe: '#9A9AA2', text: 'Von xAI.' },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com/', farbe: '#4D6BFE', text: 'Aus China, Daten liegen dort.' }
];
const STANDARD_ZEIGEN = ['claude', 'chatgpt', 'gemini', 'lechat', 'perplexity', 'copilot'];
const BREITEN = { schmal: 360, mittel: 430, breit: 540 };
const KOPF = 50;     // Kopf der KI-Seite (Logos und Knöpfe), gezeichnet von der Oberfläche
const INNEN = 6;     // Abstand der KI-Ebene zum Rand der Karte
const MELDUNG = 40;  // Platz für eine Meldung unter dem Kopf (z. B. „Gebe es an Claude …“)

// Eingabefeld der KI finden, fokussieren und den Cursor ans Ende setzen.
// Reihenfolge: bekannte Felder der großen KIs zuerst, dann alles, was nach Eingabe aussieht.
const FOKUS_JS = `(() => {
  const auswahl = ['#prompt-textarea', 'div.ProseMirror[contenteditable="true"]', 'rich-textarea [contenteditable="true"]',
    '.ql-editor[contenteditable="true"]', '#ask-input', '#userInput', '#chat-input', 'textarea:not([readonly]):not([disabled])',
    '[contenteditable="true"][role="textbox"]', '[contenteditable="true"]'];
  const sichtbar = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 60 && r.height > 12 && s.visibility !== 'hidden' && s.display !== 'none'; };
  for (const s of auswahl) {
    for (const e of document.querySelectorAll(s)) {
      if (!sichtbar(e)) continue;
      e.focus();
      if (e.isContentEditable) {
        const r = document.createRange(); r.selectNodeContents(e); r.collapse(false);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      } else if (typeof e.value === 'string') { e.selectionStart = e.selectionEnd = e.value.length; }
      return true;
    }
  }
  return false;
})()`;

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = function erstelleKi(h) {
  // h: einst() -> einst.ki, sitzung(), hintergrund(), kuerzel(f, eingabe), neuerTab(f, url), popup(f),
  //    menue(f, x, y, punkte), gemeldet(), testUrl() (nur für Tests: alle KIs zeigen auf diese Seite)

  function kiVon(id) { return KIS.find((k) => k.id === id) || null; }
  function adresse(k) { const t = h.testUrl(); return t ? t + '?ki=' + k.id : k.url; }
  function breite() { return BREITEN[h.einst().breite] || BREITEN.mittel; }

  // Stand eines Fensters anlegen
  function neu(f) {
    f.ki = { offen: !f.privat && !!h.einst().offen, wahl: h.einst().standard, views: {}, bereit: {}, fehler: {}, meldung: '', meldTimer: null, bau: false, arbeitet: false };
  }

  function view(f, id) {
    if (f.ki.views[id]) return f.ki.views[id];
    const k = kiVon(id);
    const v = new WebContentsView({
      webPreferences: { session: h.sitzung(), sandbox: true, contextIsolation: true, nodeIntegration: false }
    });
    v.setBackgroundColor(h.hintergrund());
    if (typeof v.setBorderRadius === 'function') v.setBorderRadius(10);
    v.setVisible(false);
    f.win.contentView.addChildView(v);
    h.nachOben(f);
    f.ki.views[id] = v;
    const wc = v.webContents;
    wc.on('did-stop-loading', () => {
      if (!f.ki.bereit[id]) { f.ki.bereit[id] = true; h.gemeldet(true); }
    });
    wc.on('did-fail-load', (_e, code, text, _url, hauptrahmen) => {
      if (!hauptrahmen || code === -3) return;
      f.ki.fehler[id] = text || 'Nicht erreichbar';
      f.ki.bereit[id] = true;
      h.gemeldet(true);
    });
    wc.on('did-start-navigation', (d) => {
      if (!d || !d.isMainFrame || d.isSameDocument) return;
      if (f.ki.fehler[id]) { f.ki.fehler[id] = ''; h.gemeldet(true); }
      // Google-Anmeldung (z. B. für Gemini): gleiche Firefox-Kennung wie in den Tabs
      h.kennung(wc, d.url);
    });
    wc.setWindowOpenHandler(({ url, disposition }) => {
      if (!/^https?:/i.test(url)) return { action: 'deny' };
      // Anmelde-Popups brauchen ein echtes Fenster, alles andere wird ein Tab im selben Fenster
      if (disposition === 'new-window') return { action: 'allow', overrideBrowserWindowOptions: h.popup(f) };
      h.neuerTab(f, url);
      return { action: 'deny' };
    });
    wc.on('before-input-event', (e, eingabe) => { if (h.kuerzel(f, eingabe)) e.preventDefault(); });
    wc.on('context-menu', (_e, p) => menue(f, v, p));
    wc.loadURL(adresse(k)).catch(() => { /* kommt über did-fail-load */ });
    return v;
  }

  // Kleines Rechtsklick-Menü in der KI-Seite
  function menue(f, v, p) {
    const wc = v.webContents;
    const b = v.getBounds();
    const punkte = [];
    if (p.linkURL && /^https?:/i.test(p.linkURL)) {
      punkte.push({ text: 'Link in neuem Tab öffnen', sym: 'tabneu', tu: () => h.neuerTab(f, p.linkURL) });
      punkte.push({ text: 'Link-Adresse kopieren', sym: 'kopie', tu: () => clipboard.writeText(p.linkURL) }, '-');
    }
    const e = p.editFlags || {};
    if (p.isEditable) {
      punkte.push({ text: 'Ausschneiden', sym: 'schere', aus: !e.canCut, kuerzel: 'Strg+X', tu: () => wc.cut() });
      punkte.push({ text: 'Kopieren', sym: 'kopie', aus: !e.canCopy, kuerzel: 'Strg+C', tu: () => wc.copy() });
      punkte.push({ text: 'Einfügen', sym: 'einfuegen', aus: !e.canPaste, kuerzel: 'Strg+V', tu: () => wc.paste() });
      punkte.push({ text: 'Alles markieren', sym: 'markieren', kuerzel: 'Strg+A', tu: () => wc.selectAll() }, '-');
    } else if (p.selectionText && p.selectionText.trim()) {
      punkte.push({ text: 'Kopieren', sym: 'kopie', kuerzel: 'Strg+C', tu: () => wc.copy() }, '-');
    }
    punkte.push({ text: 'Neu laden', sym: 'neu', tu: () => wc.reload() });
    h.menue(f, b.x + p.x, b.y + p.y, punkte);
  }

  // Lage der KI-Seite setzen. r = Rahmen der ganzen Karte oder null (nicht zeigen)
  function ordne(f, r) {
    if (!f.ki) return;
    const sichtbar = r && !f.ki.bau ? f.ki.wahl : null;
    Object.keys(f.ki.views).forEach((id) => {
      const v = f.ki.views[id];
      if (id !== sichtbar || !f.ki.bereit[id] || f.ki.fehler[id]) { v.setVisible(false); return; }
      const kopf = KOPF + (f.ki.meldung ? MELDUNG : 0) + (h.zusatz(f) || 0);
      v.setBounds({ x: r.x + INNEN, y: r.y + kopf, width: Math.max(100, r.width - INNEN * 2), height: Math.max(100, r.height - kopf - INNEN) });
      v.setVisible(true);
    });
    // Ebene für die gewählte KI erst anlegen, wenn die Seite wirklich offen ist
    if (sichtbar && !f.ki.views[sichtbar]) { view(f, sichtbar); h.gemeldet(true); }
  }

  function melde(f, text, ms) {
    f.ki.meldung = text;
    clearTimeout(f.ki.meldTimer);
    if (ms) f.ki.meldTimer = setTimeout(() => { f.ki.meldung = ''; h.gemeldet(true); }, ms);
    h.gemeldet(true);
  }

  // Zwischenablage kurz ausleihen und danach zurücklegen. In Electron 45 ist die Zwischenablage
  // asynchron (readText/writeText geben Promises) und kennt kein HTML/Bild mehr einzeln: der Text
  // kommt zurück, ein Bild in der Zwischenablage geht dabei leider verloren.
  async function leiheAblage() {
    let text = '';
    try { text = String((await clipboard.readText()) || ''); } catch (e) { text = ''; }
    return async () => {
      try { if (text) await clipboard.writeText(text); else await clipboard.clear(); } catch (e) { /* egal */ }
    };
  }

  // Text an die gewählte KI geben. senden: gleich abschicken, sonst steht der Cursor dahinter
  async function gib(f, text, senden) {
    if (!f.ki || f.privat || f.ki.arbeitet) return;
    const id = f.ki.wahl;
    const k = kiVon(id);
    f.ki.arbeitet = true;
    try {
      const v = view(f, id);
      const wc = v.webContents;
      melde(f, 'Gebe es an ' + k.name + ' …');
      for (let i = 0; i < 60 && !f.ki.bereit[id]; i++) await warte(250);
      if (wc.isDestroyed()) return;
      let gefunden = false;
      for (let i = 0; i < 24 && !gefunden; i++) {
        try { gefunden = await wc.executeJavaScript(FOKUS_JS, true); } catch (e) { gefunden = false; }
        if (!gefunden) await warte(500);
      }
      if (!gefunden) {
        await clipboard.writeText(text);
        melde(f, 'Kein Eingabefeld gefunden. Bist du bei ' + k.name + ' angemeldet? Der Text liegt in der Zwischenablage (' + h.taste('Strg+V') + ').', 9000);
        return;
      }
      wc.focus();
      const zurueck = await leiheAblage();
      await clipboard.writeText(text);
      wc.paste();
      await warte(400);
      await zurueck();
      if (senden) {
        // Lange Texte werden bei manchen KIs erst zum Anhang, kurz warten, dann Enter
        await warte(text.length > 4000 ? 1400 : 700);
        if (!wc.isDestroyed()) {
          wc.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
          wc.sendInputEvent({ type: 'char', keyCode: '\r' });
          wc.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
        }
        melde(f, '', 0);
      } else {
        melde(f, 'Steht bei ' + k.name + ' im Eingabefeld. Schreib deine Frage dazu.', 6000);
      }
    } catch (e) {
      melde(f, 'Das hat nicht geklappt: ' + ((e && e.message) || e), 7000);
    } finally {
      f.ki.arbeitet = false;
    }
  }

  function zeigeStart(f, id) {
    const v = f.ki.views[id];
    if (v) { f.ki.fehler[id] = ''; v.webContents.loadURL(adresse(kiVon(id))).catch(() => {}); }
  }

  function schliesse(f) {
    if (!f.ki) return;
    Object.values(f.ki.views).forEach((v) => { try { v.webContents.close(); } catch (e) { /* schon weg */ } });
    f.ki.views = {};
  }

  function stand(f, sichtbar) {
    const e = h.einst();
    const ki = f && f.ki;
    const wahl = ki ? ki.wahl : e.standard;
    return {
      an: !!sichtbar,
      wahl: wahl,
      laedt: !!(ki && ki.views[wahl] && !ki.bereit[wahl]),
      fehler: (ki && ki.fehler[wahl]) || '',
      meldung: (ki && ki.meldung) || '',
      breite: breite(),
      liste: KIS.map((k) => ({ id: k.id, name: k.name, url: k.url, farbe: k.farbe, text: k.text })),
      einst: { standard: e.standard, zeigen: e.zeigen, breite: e.breite, menue: e.menue }
    };
  }

  return { KIS, STANDARD_ZEIGEN, BREITEN, KOPF, kiVon, neu, ordne, gib, zeigeStart, schliesse, stand, breite, adresse, melde, view };
};
