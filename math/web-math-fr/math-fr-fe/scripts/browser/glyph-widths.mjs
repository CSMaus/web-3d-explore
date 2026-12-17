// measures the width of every character a story label may use, in the font the stage draws text with (sText in
// src/scenes/kit.ts), once, in the browser, and writes src/test/glyphWidths.json, which the page checks read.
// usage: node glyph-widths.mjs. chrome must already be listening on the port below (docs/commands.md).
// the widths are for a size of 100 pixels; a text of another size scales them.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const PORT = 9390;
const SIZE = 100;
const FONT = '"Geist Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
// the ranges of code points measured: basic and extended latin, greek, cyrillic, punctuation, arrows, maths, shapes
const RANGES = [[0x20, 0x7e], [0xa0, 0x24f], [0x370, 0x3ff], [0x400, 0x4ff], [0x2010, 0x206f], [0x2190, 0x21ff], [0x2200, 0x22ff], [0x25a0, 0x25ff]];
const OUT = fileURLToPath(new URL("../../src/test/glyphWidths.json", import.meta.url));
const base = `http://127.0.0.1:${PORT}`;

const page = (await (await fetch(`${base}/json/list`)).json()).find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener("open", r, { once: true }));
let id = 0;
const waiting = new Map();
ws.addEventListener("message", e => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
});
const send = (method, params = {}) => new Promise(res => { const n = ++id; waiting.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });

const expression = `(() => {
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = ${JSON.stringify(`${SIZE}px ${FONT}`)};
  const out = [];
  for (const [from, to] of ${JSON.stringify(RANGES)}) {
    for (let c = from; c <= to; c += 1) out.push([String.fromCodePoint(c), ctx.measureText(String.fromCodePoint(c)).width]);
  }
  return JSON.stringify(out);
})()`;
const r = await send("Runtime.evaluate", { expression, returnByValue: true });
if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
const measured = JSON.parse(r.result.result.value);

// characters of one width are stored together: the table is a few groups, not one entry for each character
const groups = {};
for (const [ch, w] of measured) {
  const key = w.toFixed(3);
  groups[key] = (groups[key] ?? "") + ch;
}
// a character that was not measured is as wide as the commonest width
const fallback = Number(Object.entries(groups).sort((a, b) => b[1].length - a[1].length)[0][0]);
fs.writeFileSync(OUT, `${JSON.stringify({ font: FONT, size: SIZE, fallback, groups }, null, 1)}\n`);
console.log(`${measured.length} characters in ${Object.keys(groups).length} widths -> ${OUT}`);
ws.close();
process.exit(0);
