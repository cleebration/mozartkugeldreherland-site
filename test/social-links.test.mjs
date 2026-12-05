// Auftrag 447: eigene Social-Konten im Fuß jeder Seite (Adressen laut Master-Sheet).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const dir = new URL("../public/", import.meta.url).pathname;
const soll = ["https://x.com/moz_art_kugel", "https://www.facebook.com/mozartkugeldreherland"];
const seiten = readdirSync(dir).filter((f) => f.endsWith(".html"));
let fehler = 0;
for (const f of seiten) {
  const html = readFileSync(join(dir, f), "utf8");
  if (!html.includes('class="site-foot"')) continue;
  for (const u of soll) if (!html.includes(`href="${u}"`)) { console.error(`✗ ${f}: ${u} fehlt`); fehler++; }
}
if (!seiten.length) { console.error("✗ keine Seiten gebaut"); process.exit(1); }
console.log(fehler ? `${fehler} Fehler` : `✓ Social-Links in allen Seiten mit Fuß (${seiten.length} Seiten geprüft)`);
process.exit(fehler ? 1 : 0);
