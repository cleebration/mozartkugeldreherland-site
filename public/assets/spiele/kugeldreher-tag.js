// mozartkugeldreherland – Kugeldreher, Ausbaustufe (Auftrag 446, Claude, 27.11.2026):
// Tagesauftrag (für alle gleich, Wiener Datum), Serie/Statistik (localStorage), Teilen als Text,
// Deutsch/Englisch (?lang= oder Cookie cleeb_lang), Tipp nach dem Spiel.
// Das freie Drehen (kugeldreher.js) bleibt unverändert; der Tagesauftrag ist ein eigener Sprint daneben.
// Keine Zählung, keine Übertragung: alles bleibt im Browser.
import { mount as mountFrei } from './kugeldreher.js';

export const ZEITZONE = 'Europe/Vienna';
export const START = '2026-11-27'; // Tagesauftrag Nr. 1
export const STAT_KEY = 'mkdl-kugeldreher-tag';
export const COOKIE = 'cleeb_lang';
export const SPRACHEN = ['de', 'en'];

/* ---------- reine Funktionen (in Node getestet) ---------- */

/** Kalenderdatum in Wien als JJJJ-MM-TT. */
export function wienerDatum(jetzt = new Date()) {
  const teile = new Intl.DateTimeFormat('en-CA', { timeZone: ZEITZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(jetzt);
  const w = Object.fromEntries(teile.map(t => [t.type, t.value]));
  return `${w.year}-${w.month}-${w.day}`;
}
const tagZahl = d => { const [j, m, t] = d.split('-').map(Number); return Math.round(Date.UTC(j, m - 1, t) / 864e5) };
export function tagDavor(d) { const x = new Date((tagZahl(d) - 1) * 864e5); return x.toISOString().slice(0, 10) }

/** FNV-1a → 32-bit-Saat, mulberry32 → Zufall 0..1 (gleich auf jedem Gerät). */
export function saat(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0 } return h >>> 0 }
export function zufall(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

const ERLASSE = [
  ['Die Kugelkommission tagt und braucht Nachschub.', 'The Ball Commission is in session and needs supplies.'],
  ['Ein Reisebus aus Übersee steht vor dem Kugelplatz.', 'A coach from overseas has pulled up at Ball Square.'],
  ['Der Landeshauptmann eröffnet heute einen Kreisverkehr.', 'The governor opens a roundabout today.'],
  ['Das Bundesamt für Kugeligkeit prüft die Rundung.', 'The Federal Office of Roundness is checking curvature.'],
  ['Die Festspiele haben das Pausenbuffet vergessen.', 'The festival forgot the interval buffet.'],
  ['Ein Förderantrag wurde versehentlich bewilligt.', 'A grant application was accidentally approved.'],
  ['Der Kugelkanzler hat Gäste und nichts im Haus.', 'The Ball Chancellor has guests and nothing in the house.'],
  ['Die Marzipanreserve der Republik ist aufgetaut.', 'The national marzipan reserve has thawed.'],
];
export const TIPPS = [
  ['Am Handy sind zwei Finger abwechselnd schneller als einer.', 'On a phone, two alternating fingers beat one.'],
  ['Mit der Tastatur geht es auch: Kugel anwählen, dann Leertaste oder Enter.', 'Keyboard works too: focus the ball, then Space or Enter.'],
  ['Gleichmäßig drehen schlägt hektisch drehen – der Takt zählt.', 'Steady beats frantic – keep a rhythm.'],
  ['Der Tagesauftrag ist für alle gleich. Vergleich dich mit Freundinnen und Freunden.', 'The daily task is the same for everyone. Compare with your friends.'],
  ['Unten dreht das Land weiter, auch wenn du weg bist – bis zu acht Stunden.', 'Below, the country keeps turning while you are away – up to eight hours.'],
  ['Wer fünf Lehrveranstaltungen der Landesakademie abschließt, wird Diplom-Kugeldreher.', 'Finish five courses at the State Academy to become a certified ball turner.'],
];

/** Tagesauftrag: für alle gleich, abgeleitet aus dem Wiener Datum. */
export function tagesauftrag(datum) {
  const r = zufall(saat('kugeldreher|' + datum));
  const sekunden = [15, 20, 25, 30][Math.floor(r() * 4)];
  const tempo = 4 + r() * 1.5; // Kugeln pro Sekunde – gut machbar, aber nicht geschenkt
  const ziel = Math.round(sekunden * tempo);
  const erlass = Math.floor(r() * ERLASSE.length);
  const tipp = Math.floor(r() * TIPPS.length);
  return { datum, nr: Math.max(1, tagZahl(datum) - tagZahl(START) + 1), sekunden, ziel, erlass, tipp };
}

export function leereStatistik() { return { v: 1, gespielt: 0, geschafft: 0, serie: 0, besteSerie: 0, rekord: 0, letzterTag: null, letzterSiegTag: null, heute: null } }

/** Ergebnis des ersten Versuchs eines Tages eintragen. Weitere Versuche desselben Tages zählen nicht. */
export function eintragen(stat, datum, kugeln, ziel) {
  const s = { ...leereStatistik(), ...(stat || {}) };
  if (s.letzterTag === datum) return s;
  const geschafft = kugeln >= ziel;
  s.gespielt += 1;
  if (geschafft) {
    s.geschafft += 1;
    s.serie = s.letzterSiegTag === tagDavor(datum) ? s.serie + 1 : 1;
    s.besteSerie = Math.max(s.besteSerie, s.serie);
    s.letzterSiegTag = datum;
  } else s.serie = 0;
  s.rekord = Math.max(s.rekord, kugeln);
  s.letzterTag = datum;
  s.heute = { datum, kugeln, ziel, geschafft };
  return s;
}

/** Laufende Serie: verfällt, wenn gestern und heute kein Auftrag erfüllt wurde. */
export function aktuelleSerie(stat, datum) {
  if (!stat || !stat.letzterSiegTag) return 0;
  return stat.letzterSiegTag === datum || stat.letzterSiegTag === tagDavor(datum) ? stat.serie : 0;
}

/** Sprache: ?lang= gewinnt, dann Cookie cleeb_lang, sonst Deutsch. */
export function spracheErkennen(suche = '', cookie = '') {
  const norm = v => { const k = String(v || '').toLowerCase().slice(0, 2); return SPRACHEN.includes(k) ? k : null };
  const q = norm(new URLSearchParams(suche).get('lang'));
  if (q) return q;
  const m = String(cookie).match(/(?:^|;\s*)cleeb_lang=([^;]*)/);
  return (m && norm(decodeURIComponent(m[1]))) || 'de';
}

export const TEXTE = {
  de: {
    locale: 'de-AT', titel: 'Kugeldreher',
    intro: 'Amtlicher Hinweis: Die Republik braucht Kugeln. Jede gedrehte Kugel zählt. Wer fleißig dreht, wird befördert – vom Kugelanwärter bis zum Ehren-Mozart.',
    hinweis: 'Satire. Dein Spielstand bleibt nur in diesem Browser.',
    auftrag: n => `Tagesauftrag Nr. ${n}`, fuerAlle: 'Für alle gleich · neu um Mitternacht (Wiener Zeit)',
    aufgabe: (z, s) => `Dreh ${z} Kugeln in ${s} Sekunden.`, start: 'Der erste Dreh startet die Uhr.',
    kugel: 'Mozartkugel für den Tagesauftrag drehen', rest: s => `noch ${s} s`, stand: (k, z) => `${k} / ${z} Kugeln`,
    erfuellt: 'Auftrag erfüllt!', verfehlt: 'Auftrag verfehlt.', ergebnis: (k, z, s) => `${k} von ${z} Kugeln in ${s} Sekunden.`,
    uebung: 'Übungsrunde – zählt nicht für die Statistik.', nochmal: 'Noch einmal üben', teilen: 'Ergebnis teilen',
    geteilt: 'Geteilt.', kopiert: 'In die Zwischenablage kopiert.', manuell: 'Zum Kopieren markieren:',
    tipp: 'Tipp', naechster: z => `Nächster Auftrag in ${z}.`,
    stat: { gespielt: 'gespielt', quote: 'erfüllt', serie: 'Serie', beste: 'beste Serie', rekord: 'Rekord' },
    frei: 'Freies Drehen', impressum: 'Impressum', datenschutz: 'Datenschutz', sprache: 'Sprache',
    teilText: (a, k, ok, serie, url, datum) => `Kugeldreher · Tagesauftrag Nr. ${a.nr} (${datum})\n${balken(k, a.ziel)} ${k}/${a.ziel} Kugeln in ${a.sekunden} s – ${ok ? 'erfüllt' : 'verfehlt'}\nSerie: ${serie}\n${url}`,
  },
  en: {
    locale: 'en-GB', titel: 'Ball Turner',
    intro: 'Official notice: the Republic needs balls. Every ball you turn counts. Turn diligently and you will be promoted – from Ball candidate to Honorary Mozart.',
    hinweis: 'Satire. Your progress stays in this browser only.',
    auftrag: n => `Daily task no. ${n}`, fuerAlle: 'Same for everyone · new at midnight (Vienna time)',
    aufgabe: (z, s) => `Turn ${z} balls in ${s} seconds.`, start: 'Your first turn starts the clock.',
    kugel: 'Turn a Mozartkugel for the daily task', rest: s => `${s} s left`, stand: (k, z) => `${k} / ${z} balls`,
    erfuellt: 'Task completed!', verfehlt: 'Task missed.', ergebnis: (k, z, s) => `${k} of ${z} balls in ${s} seconds.`,
    uebung: 'Practice round – does not count for your statistics.', nochmal: 'Practise again', teilen: 'Share result',
    geteilt: 'Shared.', kopiert: 'Copied to clipboard.', manuell: 'Select to copy:',
    tipp: 'Tip', naechster: z => `Next task in ${z}.`,
    stat: { gespielt: 'played', quote: 'completed', serie: 'streak', beste: 'best streak', rekord: 'record' },
    frei: 'Free turning', impressum: 'Legal notice', datenschutz: 'Privacy', sprache: 'Language',
    teilText: (a, k, ok, serie, url, datum) => `Ball Turner · Daily task no. ${a.nr} (${datum})\n${balken(k, a.ziel)} ${k}/${a.ziel} balls in ${a.sekunden} s – ${ok ? 'completed' : 'missed'}\nStreak: ${serie}\n${url}`,
  },
};

/** Zehn Felder: ● erreicht, ○ fehlt. */
export function balken(k, ziel) { const n = Math.max(0, Math.min(10, Math.floor(10 * k / Math.max(1, ziel)))); return '●'.repeat(n) + '○'.repeat(10 - n) }

export function datumAnzeige(datum, lang) { const [j, m, t] = datum.split('-'); return lang === 'en' ? `${j}-${m}-${t}` : `${+t}.${+m}.${j}` }

export function teilText(lang, auftrag, kugeln, serie, url = 'https://mozartkugeldreherland.at/kugeldreher') {
  const T = TEXTE[lang] || TEXTE.de;
  return T.teilText(auftrag, kugeln, kugeln >= auftrag.ziel, serie, url, datumAnzeige(auftrag.datum, lang));
}

/** Teilen: navigator.share, sonst Zwischenablage. Ergebnis: 'geteilt' | 'kopiert' | 'abgebrochen' | 'manuell'. */
export async function teilen(text, nav = globalThis.navigator) {
  if (nav && typeof nav.share === 'function') {
    try { await nav.share({ text }); return 'geteilt' } catch (e) { if (e && e.name === 'AbortError') return 'abgebrochen' }
  }
  try { if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') { await nav.clipboard.writeText(text); return 'kopiert' } } catch {}
  return 'manuell';
}

/** Zeit bis Mitternacht in Wien als „h:mm“. */
export function bisMitternacht(jetzt = new Date()) {
  const heute = wienerDatum(jetzt);
  let lo = 0, hi = 26 * 3600; // Sekunden; binäre Suche, robust gegen Sommerzeit
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (wienerDatum(new Date(jetzt.getTime() + mid * 1000)) === heute) lo = mid; else hi = mid }
  return `${Math.floor(hi / 3600)}:${String(Math.floor(hi % 3600 / 60)).padStart(2, '0')}`;
}

/* ---------- Oberfläche ---------- */

const lies = (k, f) => { try { const v = localStorage.getItem(k); return v == null ? f : JSON.parse(v) } catch { return f } };
const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function cookieSetzen(lang) { try { document.cookie = `${COOKIE}=${lang}; path=/; max-age=31536000; SameSite=Lax` } catch {} }
function leseCookie() { try { return document.cookie } catch { return '' } }

const CSS = `
.kd-leiste{display:flex;justify-content:flex-end;gap:6px;max-width:760px;margin:0 auto 10px}
.kd-leiste button{font:600 .8rem var(--sp-font-body,system-ui);padding:4px 10px;border-radius:8px;border:1.5px solid currentColor;background:transparent;color:inherit;cursor:pointer;opacity:.7}
.kd-leiste button[aria-pressed="true"]{opacity:1;background:var(--sp-akzent,#7A1E2C);border-color:var(--sp-akzent,#7A1E2C);color:#fff}
.sp.kd-tag{margin-bottom:18px;min-height:0}
.kd-kopf{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline}
.kd-kopf h2{font-family:var(--sp-font-display,inherit);font-size:1.3rem;margin:0;color:inherit}
.kd-klein{font-size:.82rem;opacity:.75;margin:0}
.kd-aufgabe{font-size:1.05rem;margin:0}
.kd-uhr{font-variant-numeric:tabular-nums;font-size:1.1rem}
.kd-stat{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;width:100%;text-align:center}
.kd-stat div{background:rgba(255,255,255,.08);border-radius:10px;padding:6px 2px}
.kd-stat b{display:block;font-size:1.15rem;font-variant-numeric:tabular-nums}
.kd-stat span{font-size:.72rem;opacity:.8}
@media(max-width:520px){.kd-stat{grid-template-columns:repeat(3,minmax(0,1fr))}}
.kd-tipp{background:rgba(255,255,255,.08);border-left:3px solid var(--sp-akzent2,#C9A13B);border-radius:8px;padding:8px 12px;margin:0;font-size:.9rem;text-align:left}
.kd-knoepfe{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.kd-knoepfe .sp-btn.kd-zweit{background:transparent;border:1.5px solid currentColor;color:inherit}
.kd-teiltext{width:100%;min-height:5.5em;font:inherit;font-size:.85rem;border-radius:8px;padding:6px}
.kd-frei-titel{font-family:var(--sp-font-display,inherit);text-align:center;font-size:1.2rem;margin:0 0 10px}
.kd-fuss{text-align:center;font-size:.85rem;margin-top:1rem}
`;

/**
 * Baut die ganze Spielseite in `seite` (Element mit data-kd-…-Platzhaltern):
 * Sprachumschalter, Tagesauftrag, freies Drehen, Fußzeile.
 */
export function starteSeite(seite, opts = {}) {
  if (!document.getElementById('kd-stil')) { const s = document.createElement('style'); s.id = 'kd-stil'; s.textContent = CSS; document.head.appendChild(s) }
  const suche = opts.suche ?? location.search;
  let lang = spracheErkennen(suche, leseCookie());
  if (new URLSearchParams(suche).get('lang')) cookieSetzen(lang);
  let abbauen = null;
  const htmlLang = () => { document.documentElement.lang = lang };
  // SiteI18n und site.js setzen <html lang> auf die Seitensprache (nur „de“) – danach die Spielsprache setzen.
  const nachI18n = () => setTimeout(htmlLang, 0);
  document.addEventListener('i18n:change', nachI18n);

  function aufbauen() {
    if (abbauen) abbauen();
    const T = TEXTE[lang];
    htmlLang();
    for (const el of seite.querySelectorAll('[data-kd-text]')) el.textContent = T[el.dataset.kdText];
    const leiste = seite.querySelector('[data-kd-sprache]');
    if (leiste) {
      leiste.className = 'kd-leiste'; leiste.setAttribute('role', 'group'); leiste.setAttribute('aria-label', T.sprache);
      leiste.innerHTML = SPRACHEN.map(l => `<button type="button" data-l="${l}" aria-pressed="${l === lang}">${l.toUpperCase()}</button>`).join('');
      leiste.querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.l === lang || seite.dataset.kdLaeuft) return; lang = b.dataset.l; cookieSetzen(lang); aufbauen() });
    }
    const fuss = seite.querySelector('[data-kd-fuss]');
    if (fuss) { fuss.className = 'kd-fuss'; fuss.innerHTML = `<a href="/impressum">${T.impressum}</a> · <a href="/datenschutz">${T.datenschutz}</a>` }
    const frei = seite.querySelector('[data-kd-frei]');
    let freiWeg = null;
    if (frei) { frei.className = ''; frei.innerHTML = ''; freiWeg = mountFrei(frei, { lang }) }
    const tag = seite.querySelector('[data-kd-tag]');
    const tagWeg = tag ? mountTag(tag, { lang, seite }) : null;
    abbauen = () => { freiWeg && freiWeg(); tagWeg && tagWeg() };
  }
  aufbauen();
  return () => { abbauen && abbauen(); document.removeEventListener('i18n:change', nachI18n) };
}

/** Tagesauftrag-Kasten. */
export function mountTag(root, { lang = 'de', seite = root } = {}) {
  const T = TEXTE[lang] || TEXTE.de;
  root.className = 'sp kd-tag';
  const datum = wienerDatum();
  const a = tagesauftrag(datum);
  let stat = { ...leereStatistik(), ...lies(STAT_KEY, {}) };
  let uhr = null, kugeln = 0, ende = 0, uebung = false;
  const zahl = n => n.toLocaleString(T.locale);

  function kopf() {
    return `<div class="kd-kopf"><h2>${T.auftrag(a.nr)}</h2><p class="kd-klein">${T.fuerAlle}</p></div>
      <p class="kd-klein">${esc(ERLASSE[a.erlass][lang === 'en' ? 1 : 0])}</p>`;
  }
  function statistik() {
    const q = stat.gespielt ? Math.round(100 * stat.geschafft / stat.gespielt) + ' %' : '–';
    const S = T.stat;
    return `<div class="kd-stat">${[[stat.gespielt, S.gespielt], [q, S.quote], [aktuelleSerie(stat, datum), S.serie], [stat.besteSerie, S.beste], [zahl(stat.rekord), S.rekord]].map(([w, n]) => `<div><b>${w}</b><span>${n}</span></div>`).join('')}</div>`;
  }
  function bereit() {
    uebung = stat.letzterTag === datum;
    root.innerHTML = `${kopf()}<div class="sp-mitte">
      <p class="kd-aufgabe"><strong>${T.aufgabe(a.ziel, a.sekunden)}</strong></p>
      <div class="kd-uhr" data-uhr aria-live="polite">${uebung ? T.uebung : T.start}</div>
      <button class="mk-kugel" type="button" aria-label="${T.kugel}"></button>
      <div class="sp-gross" data-stand>${T.stand(0, a.ziel)}</div></div>`;
    root.querySelector('.mk-kugel').onclick = dreh;
  }
  function dreh() {
    if (!uhr) { kugeln = 0; ende = Date.now() + a.sekunden * 1000; seite.dataset.kdLaeuft = '1'; uhr = setInterval(tick, 100) }
    if (Date.now() >= ende) return;
    kugeln++;
    root.querySelector('[data-stand]').textContent = T.stand(kugeln, a.ziel);
  }
  function tick() {
    const rest = Math.max(0, Math.ceil((ende - Date.now()) / 1000));
    const el = root.querySelector('[data-uhr]'); if (el) el.textContent = T.rest(rest);
    if (Date.now() >= ende) fertig();
  }
  function fertig() {
    clearInterval(uhr); uhr = null; delete seite.dataset.kdLaeuft;
    if (!uebung) { stat = eintragen(stat, datum, kugeln, a.ziel); schreib(STAT_KEY, stat) }
    ergebnis(kugeln, uebung);
  }
  function ergebnis(k, warUebung) {
    const ok = k >= a.ziel;
    const tipp = TIPPS[(a.tipp + (warUebung ? 1 + (k % (TIPPS.length - 1)) : 0)) % TIPPS.length][lang === 'en' ? 1 : 0];
    root.innerHTML = `${kopf()}<div class="sp-mitte">
      <div class="sp-gross">${ok ? T.erfuellt : T.verfehlt}</div>
      <p class="kd-aufgabe">${T.ergebnis(zahl(k), zahl(a.ziel), a.sekunden)}</p>
      ${warUebung ? `<p class="kd-klein">${T.uebung}</p>` : ''}
      ${statistik()}
      <p class="kd-tipp"><strong>${T.tipp}:</strong> ${esc(tipp)}</p>
      <div class="kd-knoepfe"><button type="button" class="sp-btn" data-teilen>${T.teilen}</button><button type="button" class="sp-btn kd-zweit" data-nochmal>${T.nochmal}</button></div>
      <p class="kd-klein" data-meldung aria-live="polite"></p>
      <p class="kd-klein">${T.naechster(bisMitternacht())}</p></div>`;
    const geteilt = stat.heute && stat.heute.datum === datum ? stat.heute.kugeln : k;
    root.querySelector('[data-teilen]').onclick = async () => {
      const text = teilText(lang, a, geteilt, aktuelleSerie(stat, datum));
      const r = await teilen(text);
      const m = root.querySelector('[data-meldung]');
      if (r === 'geteilt') m.textContent = T.geteilt;
      else if (r === 'kopiert') m.textContent = T.kopiert;
      else if (r === 'manuell') { m.innerHTML = `${T.manuell}<br><textarea class="kd-teiltext" readonly>${esc(text)}</textarea>`; const ta = m.querySelector('textarea'); ta.focus(); ta.select() }
    };
    root.querySelector('[data-nochmal]').onclick = bereit;
  }

  if (stat.heute && stat.heute.datum === datum) ergebnis(stat.heute.kugeln, false); else bereit();
  return () => { if (uhr) { clearInterval(uhr); uhr = null; delete seite.dataset.kdLaeuft } };
}
