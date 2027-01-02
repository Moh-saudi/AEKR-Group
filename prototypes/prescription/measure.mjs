// node measure.mjs <folder of photos> <model> [calls per minute] [rounds]   key: GEMINI_API_KEY
import { readFileSync, writeFileSync } from "node:fs";
import { read } from "./read.mjs";
import { cases } from "./cases.mjs";
const [dir, model, rate = 14, rounds = 1] = process.argv.slice(2);
const key = process.env.GEMINI_API_KEY;
const jobs = Array.from({ length: +rounds }, () => cases).flat();
const results = [];
// One photo is two calls. Photos start evenly so the account's limit is respected.
const gap = (2 * 60000) / rate;
let next = Date.now();
const turn = () => { const at = Math.max(next, Date.now()); next = at + gap; return new Promise((r) => setTimeout(r, at - Date.now())); };
const score = { right: 0, blank: 0, WRONG: 0 };
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let c; (c = jobs.shift()); ) {
    const image = readFileSync(`${dir}/${c.id}.jpg`).toString("base64");
    let got;
    for (let i = 0; i < 3 && !got; i++) await turn(), got = await read(image, { model, key }).catch((e) => void console.log(c.id, e.message));
    if (!got) { results.push({ id: c.id, failed: true }); continue; }
    const marks = {};
    const fields = c.want.isBloodRequest ? ["isBloodRequest", "product", "abo", "rh", "units", "urgency", "date", "options"] : ["isBloodRequest"];
    for (const f of fields) {
      const g = f === "options" ? [...(got.options || [])].sort().join() : got[f] ?? null, t = f === "options" ? [...c.want.options].sort().join() : c.want[f];
      marks[f] = g === t ? "right" : g === null || g === "" ? "blank" : "WRONG";
      if (["product", "abo", "rh", "units"].includes(f)) score[marks[f]]++;
      if (marks[f] !== "right") console.log(c.id, f, marks[f], "got", g, "want", t);
    }
    results.push({ id: c.id, got, marks });
  }
}));
const done = results.filter((r) => r.got), ms = done.map((r) => r.got.ms).sort((a, b) => a - b);
const tokens = (k) => Math.round(done.flatMap((r) => r.got.usage).reduce((n, u) => n + (u[k] || 0), 0) / done.length);
console.log(model, score, "median s", ms[ms.length >> 1] / 1000, "max s", ms.at(-1) / 1000, "tokens per photo in/out/think", tokens("promptTokenCount"), tokens("candidatesTokenCount"), tokens("thoughtsTokenCount"), "failed", results.length - done.length);
writeFileSync(`${dir}/${model}.json`, JSON.stringify(results));
