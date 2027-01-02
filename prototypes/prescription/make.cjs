// Draws the invented papers and photographs them badly, like a phone would.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const [fonts, out] = process.argv.slice(2);
const face = (name, pkg, file) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(fonts, pkg, "files", file)).toString("base64")})}`;
(async () => {
  const { cases } = await import("./cases.mjs");
  const css = [["ruqaa", "aref-ruqaa", "aref-ruqaa-arabic-400-normal.woff2"], ["reenie", "reenie-beanie", "reenie-beanie-latin-400-normal.woff2"], ["apple", "homemade-apple", "homemade-apple-latin-400-normal.woff2"], ["print", "cairo", "cairo-arabic-400-normal.woff2"]].map((f) => face(...f)).join("");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 1250 } });
  fs.mkdirSync(out, { recursive: true });
  for (const c of cases) {
    const family = c.hand === 0 ? "print,Arial" : c.hand === 1 ? "reenie,ruqaa" : Number(c.id) % 3 ? "reenie" : "apple";
    const size = c.hand === 0 ? 34 : family === "apple" ? 36 : 54;
    const t = (i) => (c.hand ? `transform:rotate(${((i * 37) % 5) * 0.5 - 1}deg) translateX(${(i * 23) % 17}px)` : "");
    await p.setContent(`<style>${css}*{box-sizing:border-box}body{margin:0;background:#8b6f55}main{margin:70px 90px;width:820px;height:1090px;background:#fdfcf7;padding:44px 54px;box-shadow:0 20px 50px #0007;font:24px Arial;color:#222}header{border-bottom:3px solid #2c5f8a;padding-bottom:16px;color:#2c5f8a;font-size:32px;font-weight:700}header small{display:block;font-size:20px;font-weight:400}section{padding-top:40px}p{margin:0 0 30px;display:flex;gap:18px;align-items:baseline;font:${size}px/1.35 ${family};color:${c.hand ? "#1c2a6b" : "#222"}}p b{font:24px Arial;color:#555;min-width:110px}s{text-decoration-thickness:5px}footer{margin-top:60px;font:${size * 0.9}px ${family};color:#1c2a6b}</style><main dir="${c.en ? "ltr" : "rtl"}"><header>${c.en ? "Test Example Hospital" : "مستشفى المثال التجريبي"}<small>${c.en ? "SAMPLE, not a real document" : "نموذج وهمي، ليس مستندًا حقيقيًا"}</small></header><section>${c.lines.map(([k, v], i) => `<p style="${t(i)}"><b>${k}</b><span id="l${i}">${v}</span></p>`).join("")}</section><footer>${c.dr}</footer></main>`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(out, c.id + ".png") });
    if (c.photo === "cover") fs.writeFileSync(path.join(out, c.id + ".json"), JSON.stringify(await p.evaluate(() => { const r = document.querySelector("#l2").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })));
  }
  await b.close();
})();
