// Wetter für die Startseite. Ohne Konto und ohne API-Schlüssel:
// – Wetter von Open-Meteo (api.open-meteo.com), Ortssuche über deren Geocoding (geocoding-api.open-meteo.com)
// – Ort „ungefähr“: Stadt aus der IP-Adresse über get.geojs.io (nur, solange kein eigener Ort gewählt ist)
// Alles läuft im Hauptprozess (die Oberfläche darf per CSP nichts laden) und wird höchstens alle 30 Minuten geholt.

const FRISCH = 30 * 60 * 1000;

function zahl(x) { const n = Number(x); return Number.isFinite(n) ? n : null; }

// Ort prüfen, wie er aus Einstellungen, Sync oder der Ortssuche kommt
function pruefeOrt(o) {
  if (!o || typeof o !== 'object') return null;
  const lat = zahl(o.lat), lon = zahl(o.lon);
  if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { name: String(o.name || '').trim().slice(0, 60) || 'Dein Ort', land: String(o.land || '').trim().slice(0, 60), lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 };
}

function erstelle(holeJson) {
  let laeuft = null;

  async function ortUngefaehr() {
    const d = await holeJson('https://get.geojs.io/v1/ip/geo.json');
    return pruefeOrt({ name: d.city || d.region || '', land: d.country || '', lat: d.latitude, lon: d.longitude });
  }

  async function wetterFuer(ort) {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + ort.lat + '&longitude=' + ort.lon +
      '&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset' +
      '&timezone=auto&forecast_days=1';
    const d = await holeJson(url);
    const c = d.current || {}, t = d.daily || {};
    const erstes = (a) => (Array.isArray(a) ? zahl(a[0]) : null);
    const temp = zahl(c.temperature_2m);
    if (temp === null) throw new Error('Kein Wetter bekommen');
    return {
      ort: ort.name, temp: Math.round(temp), code: zahl(c.weather_code) || 0, tag: c.is_day !== 0,
      max: erstes(t.temperature_2m_max) === null ? null : Math.round(erstes(t.temperature_2m_max)),
      min: erstes(t.temperature_2m_min) === null ? null : Math.round(erstes(t.temperature_2m_min)),
      regen: erstes(t.precipitation_probability_max),
      zeit: Date.now()
    };
  }

  // stand: bisheriges Wetter (oder null), ort: gewählter Ort (oder null = ungefähr über IP)
  // Gibt das neue Wetter zurück, oder den alten Stand, wenn er noch frisch ist.
  function auffrischen(stand, ort, erzwingen) {
    const name = ort ? ort.name : '';
    if (!erzwingen && stand && !stand.fehler && Date.now() - stand.zeit < FRISCH && (!ort || stand.ort === name)) return Promise.resolve(stand);
    if (laeuft) return laeuft;
    laeuft = (async () => {
      try {
        const wo = ort || await ortUngefaehr();
        if (!wo) throw new Error('Ort nicht gefunden');
        const neu = await wetterFuer(wo);
        neu.auto = !ort;
        return neu;
      } catch (e) {
        // Altes Wetter behalten, nur merken, dass es nicht geklappt hat (nächster Versuch frühestens in 5 Minuten)
        return Object.assign({}, stand || {}, { fehler: true, zeit: Date.now() - FRISCH + 5 * 60 * 1000 });
      } finally { laeuft = null; }
    })();
    return laeuft;
  }

  async function orteSuchen(text) {
    const q = String(text || '').trim().slice(0, 80);
    if (q.length < 2) return [];
    const d = await holeJson('https://geocoding-api.open-meteo.com/v1/search?count=6&language=de&format=json&name=' + encodeURIComponent(q));
    return (Array.isArray(d.results) ? d.results : [])
      .map((r) => pruefeOrt({ name: r.name, land: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }))
      .filter(Boolean);
  }

  return { auffrischen, orteSuchen };
}

module.exports = { erstelle, pruefeOrt, FRISCH };
