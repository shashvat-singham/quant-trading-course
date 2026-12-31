// Lints every deck: node tools/check.mjs
import fs from "node:fs";
const viz = fs.readFileSync("assets/viz.js", "utf8");
const names = new Set([...viz.matchAll(/^\s{2}V\.(\w+) = /gm)].map((m) => m[1]));
let bad = 0; const say = (f, m) => { bad++; console.log(`FAIL ${f}: ${m}`); };
for (const f of fs.readdirSync("decks").filter((x) => x.endsWith(".html")).sort()) {
  const s = fs.readFileSync("decks/" + f, "utf8");
  const slides = s.split('<section class="slide').slice(1).map((x) => x.split("</section>")[0]);
  if (slides.length < 15 || slides.length > 24) say(f, `slide count ${slides.length} (want 15-24)`);
  if (!/<body data-deck="[^"]+" data-num="\d\d">/.test(s)) say(f, "body needs data-deck and data-num");
  if (!s.includes("../assets/viz.js") || !s.includes("../assets/deck.js") || !s.includes("../assets/deck.css")) say(f, "missing asset links");
  if (/claude|anthropic|chatgpt|ai[- ]generated|as an ai/i.test(s)) say(f, "mentions an AI tool");
  if (/guaranteed (profit|return)|risk[- ]free profit|can't lose|sure[- ]shot/i.test(s.replace(/no guaranteed|not guaranteed|never guaranteed/gi, ""))) say(f, "promise-of-profit wording");
  slides.forEach((x, i) => {
    const n = i + 1, text = x.replace(/<aside[\s\S]*?<\/aside>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!/<aside class="notes">[\s\S]{40,}<\/aside>/.test(x)) say(f, `slide ${n}: speaker notes missing or too short`);
    const hasViz = /data-viz=/.test(x), words = text.split(" ").length;
    if (words > (hasViz ? 120 : 190)) say(f, `slide ${n}: ${words} words on the slide, likely to overflow`);
    for (const m of x.matchAll(/data-viz="(\w+)"/g)) if (!names.has(m[1])) say(f, `slide ${n}: unknown viz "${m[1]}"`);
    for (const m of x.matchAll(/data-opts='([^']*)'/g)) { try { JSON.parse(m[1]); } catch (e) { say(f, `slide ${n}: data-opts is not valid JSON`); } }
    if (/data-opts="/.test(x)) say(f, `slide ${n}: data-opts must use single quotes around JSON`);
    const rows = (x.match(/<tr/g) || []).length; if (rows > 9) say(f, `slide ${n}: table has ${rows} rows (max 9)`);
    const cards = (x.match(/class="card/g) || []).length; if (cards > 10) say(f, `slide ${n}: ${cards} cards`);
  });
  const vz = (s.match(/data-viz=/g) || []).length; if (vz < 5) say(f, `only ${vz} visualisations (want 5+)`);
  console.log(`${f}: ${slides.length} slides, ${vz} visualisations`);
}
console.log(bad ? `\n${bad} problem(s)` : "\nall decks pass"); process.exit(bad ? 1 : 0);
