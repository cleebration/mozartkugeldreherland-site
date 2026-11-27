/**
 * Kugeldreher – Ausbaustufe (Auftrag 446): Tagesauftrag, Serie, Teilen, Sprache.
 *   node --test test/kugeldreher.test.mjs   (Teil von npm test, läuft nach dem Build)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as t from "../public/assets/spiele/kugeldreher-tag.js";
import { SHOP, TITEL, TEXTE as FREI } from "../public/assets/spiele/kugeldreher.js";

test("Wiener Datum: Tageswechsel um Mitternacht Wiener Zeit, nicht UTC", () => {
  assert.equal(t.wienerDatum(new Date("2026-11-27T22:59:00Z")), "2026-11-27"); // 23:59 MEZ
  assert.equal(t.wienerDatum(new Date("2026-11-27T23:00:00Z")), "2026-11-28"); // 00:00 MEZ
  assert.equal(t.wienerDatum(new Date("2026-07-01T21:59:00Z")), "2026-07-01"); // 23:59 MESZ
  assert.equal(t.wienerDatum(new Date("2026-07-01T22:00:00Z")), "2026-07-02");
});

test("Tagesauftrag: für alle gleich, je Tag verschieden, im machbaren Rahmen", () => {
  assert.deepEqual(t.tagesauftrag("2026-11-27"), t.tagesauftrag("2026-11-27"));
  assert.equal(t.tagesauftrag(t.START).nr, 1);
  assert.equal(t.tagesauftrag("2026-11-28").nr, 2);
  const tage = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 10, 27 + i)).toISOString().slice(0, 10));
  const auftraege = tage.map(t.tagesauftrag);
  for (const a of auftraege) {
    assert.ok([15, 20, 25, 30].includes(a.sekunden));
    assert.ok(a.ziel >= a.sekunden * 4 && a.ziel <= a.sekunden * 5.5, `Ziel ${a.ziel} in ${a.sekunden} s`);
  }
  assert.ok(new Set(auftraege.map((a) => a.ziel)).size > 10, "Ziele wechseln");
});

test("Statistik: Serie zählt Tage am Stück, zweiter Versuch am selben Tag zählt nicht", () => {
  let s = t.leereStatistik();
  s = t.eintragen(s, "2026-11-27", 120, 100);
  s = t.eintragen(s, "2026-11-27", 10, 100); // Übung – ignoriert
  assert.equal(s.gespielt, 1); assert.equal(s.serie, 1);
  s = t.eintragen(s, "2026-11-28", 101, 100);
  assert.equal(s.serie, 2); assert.equal(s.besteSerie, 2); assert.equal(s.rekord, 120);
  assert.equal(t.aktuelleSerie(s, "2026-11-29"), 2, "gestern erfüllt → Serie läuft");
  assert.equal(t.aktuelleSerie(s, "2026-11-30"), 0, "einen Tag ausgelassen → Serie verfallen");
  s = t.eintragen(s, "2026-11-30", 130, 100);
  assert.equal(s.serie, 1, "nach Lücke beginnt die Serie neu");
  s = t.eintragen(s, "2026-12-01", 50, 100);
  assert.equal(s.serie, 0); assert.equal(s.besteSerie, 2);
  assert.equal(s.gespielt, 4); assert.equal(s.geschafft, 3); assert.equal(s.rekord, 130);
  assert.deepEqual(s.heute, { datum: "2026-12-01", kugeln: 50, ziel: 100, geschafft: false });
  assert.equal(t.tagDavor("2027-01-01"), "2026-12-31");
  assert.equal(t.tagDavor("2028-03-01"), "2028-02-29");
});

test("Sprache: ?lang= vor Cookie cleeb_lang, sonst Deutsch", () => {
  assert.equal(t.spracheErkennen("", ""), "de");
  assert.equal(t.spracheErkennen("?lang=en", "cleeb_lang=de"), "en");
  assert.equal(t.spracheErkennen("?lang=EN-gb", ""), "en");
  assert.equal(t.spracheErkennen("", "a=1; cleeb_lang=en; b=2"), "en");
  assert.equal(t.spracheErkennen("?lang=fr", "cleeb_lang=xx"), "de");
  for (const T of [t.TEXTE.de, t.TEXTE.en]) assert.deepEqual(Object.keys(T).sort(), Object.keys(t.TEXTE.de).sort());
  assert.deepEqual(Object.keys(FREI.en).sort(), Object.keys(FREI.de).sort());
});

test("Teilen: Text, navigator.share, Zwischenablage, Abbruch", async () => {
  const a = t.tagesauftrag("2026-11-27");
  const de = t.teilText("de", a, a.ziel + 3, 4);
  assert.match(de, /Tagesauftrag Nr\. 1 \(27\.11\.2026\)/);
  assert.match(de, /erfüllt/); assert.match(de, /Serie: 4/); assert.match(de, /mozartkugeldreherland\.at\/kugeldreher/);
  assert.match(t.teilText("en", a, 1, 0), /Daily task no\. 1 .*\n○{10} 1\/\d+ balls .* missed\nStreak: 0/);
  assert.equal(t.balken(50, 100), "●●●●●○○○○○");
  assert.equal(t.balken(500, 100), "●".repeat(10));
  let geteilt = null, kopiert = null;
  assert.equal(await t.teilen("x", { share: async (d) => { geteilt = d } }), "geteilt");
  assert.deepEqual(geteilt, { text: "x" });
  assert.equal(await t.teilen("y", { clipboard: { writeText: async (s) => { kopiert = s } } }), "kopiert");
  assert.equal(kopiert, "y");
  const abbruch = Object.assign(new Error("x"), { name: "AbortError" });
  assert.equal(await t.teilen("z", { share: async () => { throw abbruch } }), "abgebrochen");
  assert.equal(await t.teilen("z", { share: async () => { throw new Error("nicht erlaubt") }, clipboard: { writeText: async () => {} } }), "kopiert");
  assert.equal(await t.teilen("z", {}), "manuell");
});

test("Countdown bis Mitternacht in Wien", () => {
  assert.equal(t.bisMitternacht(new Date("2026-11-27T22:00:00Z")), "1:00");
  assert.equal(t.bisMitternacht(new Date("2026-11-27T23:00:00Z")), "24:00");
});

test("freies Drehen: Spielwerte unverändert", () => {
  assert.deepEqual(SHOP.map((x) => [x.id, x.proSek, x.preis]), [["lehrling", 0.5, 15], ["bank", 3, 110], ["laden", 15, 650], ["amt", 80, 4200], ["kanzlei", 450, 30000]]);
  assert.deepEqual(TITEL.map((x) => x[0]), [0, 50, 500, 5000, 50000, 500000]);
  const quelle = readFileSync(new URL("../public/assets/spiele/kugeldreher.js", import.meta.url), "utf8");
  assert.ok(quelle.includes("Math.pow(1.15") && quelle.includes("8 * 3600") && quelle.includes("proSek() / 4"), "Preissteigerung, Offline-Grenze, Takt");
});

test("gebaute Seite: Tagesauftrag eingebunden, Fußzeile mit Impressum/Datenschutz, keine Zählung", () => {
  const html = readFileSync(new URL("../public/kugeldreher.html", import.meta.url), "utf8");
  assert.ok(html.includes("/assets/spiele/kugeldreher-tag.js") && html.includes("data-kd-tag") && html.includes("data-kd-frei"));
  assert.ok(html.includes('href="/impressum"') && html.includes('href="/datenschutz"'));
  assert.doesNotMatch(html, /\{\{\w+\}\}/);
  const js = readFileSync(new URL("../public/assets/spiele/kugeldreher-tag.js", import.meta.url), "utf8");
  assert.doesNotMatch(js, /fetch\(|sendBeacon|\/api\/event/, "keine Datenübertragung");
  const ds = readFileSync(new URL("../public/datenschutz.html", import.meta.url), "utf8");
  assert.ok(ds.includes("cleeb_lang") && ds.includes("Tagesauftrag"), "Datenschutz nennt Cookie und Tagesauftrag");
});
