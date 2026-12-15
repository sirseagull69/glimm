// Glimm-Konnektor übers Internet: verbindet Glimm mit der Glimm-Brücke (bruecke/), damit
// claude.ai im Browser, am Handy und in Projekten Glimm bedienen kann.
//
// Glimm öffnet dafür keinen Port. Es meldet sich von innen bei der Brücke an und fragt
// dann ständig „Gibt's was für mich?“ (Long-Polling, je bis zu 25 s). Kommt ein Auftrag,
// erledigt ihn der normale Konnektor (konnektor.js) mit denselben Regeln wie lokal:
// keine privaten Fenster, keine Passwörter, abgeschaltete Werkzeuge gibt es nicht.
//
// Drei Werte, alle in konnektor.json im Glimm-Ordner:
// - kanal: Teil der Adresse, die du in claude.ai einträgst (allein nutzlos)
// - claude: der Schlüssel, den claude.ai mitschickt (Authorization: Bearer …)
// - glimm: das Geheimnis, mit dem nur dieses Glimm Aufträge abholen darf
// Die Brücke speichert von claude und glimm nur den SHA-256-Fingerabdruck.
const crypto = require('crypto');

const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = function erstelleFern(o) {
  // o: { basis, holen: fetch-Funktion, daten(): {kanal, claude, glimm}, werkzeuge(), verarbeite(n), gemeldet() }
  let laeuft = false;
  let runde = 0;              // jede neue Verbindung bekommt eine Nummer, alte Schleifen hören dann auf
  let abbruch = null;
  let status = 'aus';         // aus | verbindet | verbunden | fehler
  let fehler = '';
  let seit = 0;

  const adresse = () => o.basis + '/k/' + o.daten().kanal + '/mcp';
  function setze(s, f) {
    if (s === status && (f || '') === fehler) return;
    status = s; fehler = f || '';
    if (s === 'verbunden') seit = Date.now();
    o.gemeldet();
  }
  async function post(pfad, koerper, signal) {
    const res = await o.holen(o.basis + '/k/' + o.daten().kanal + '/glimm/' + pfad, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + o.daten().glimm },
      body: JSON.stringify(koerper || {}),
      signal: signal
    });
    let j = null;
    try { j = await res.json(); } catch (e) { /* leer */ }
    if (!res.ok) {
      const f = new Error((j && j.error) || ('HTTP ' + res.status));
      f.status = res.status;
      throw f;
    }
    return j;
  }
  function anmelden(signal) {
    return post('anmelden', { claude_hash: hash(o.daten().claude), werkzeuge: o.werkzeuge() }, signal);
  }

  async function erledige(a) {
    let antwort;
    try {
      antwort = await o.verarbeite(a.nachricht);
    } catch (e) {
      antwort = { jsonrpc: '2.0', id: 1, error: { code: -32603, message: String((e && e.message) || e) } };
    }
    if (!antwort) return;
    for (let i = 0; i < 3; i++) {
      try { await post('antwort', { id: a.id, antwort: antwort }); return; } catch (e) { await warte(800); }
    }
  }

  async function schleife(meine) {
    let pause = 1000;
    while (laeuft && meine === runde) {
      abbruch = new AbortController();
      try {
        if (status !== 'verbunden') { setze('verbindet'); await anmelden(abbruch.signal); }
        setze('verbunden');
        pause = 1000;
        while (laeuft && meine === runde) {
          const j = await post('abholen', {}, abbruch.signal);
          (j && j.auftraege || []).forEach((a) => { erledige(a); });
        }
      } catch (e) {
        if (!laeuft || meine !== runde) break;
        const f = e && e.status === 401 ? 'Die Brücke kennt dieses Glimm nicht mehr. Schalte den Fernzugriff einmal aus und wieder an.'
          : (e && e.status === 429 ? String(e.message) : 'Keine Verbindung zur Brücke. Neuer Versuch gleich …');
        setze('fehler', f);
        await warte(pause);
        pause = Math.min(pause * 2, 60000);
      }
    }
  }

  return {
    starte() {
      if (laeuft) return;
      laeuft = true;
      runde += 1;
      status = 'aus';
      setze('verbindet');
      schleife(runde);
    },
    stoppe() {
      if (!laeuft) return;
      laeuft = false;
      runde += 1;
      try { abbruch && abbruch.abort(); } catch (e) { /* egal */ }
      post('abmelden').catch(() => {});
      setze('aus');
    },
    // Neuer Schlüssel oder andere Werkzeuge: der Brücke sofort Bescheid geben
    neuAnmelden() {
      if (!laeuft) return;
      anmelden().catch(() => { runde += 1; try { abbruch && abbruch.abort(); } catch (e) { /* egal */ } status = 'fehler'; schleife(runde); });
    },
    stand() { return { status: status, fehler: fehler, seit: seit, adresse: adresse() }; }
  };
};
