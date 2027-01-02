// Every size and colour step of the phone app lives in mobile/design.css, so one
// change reaches every screen on Android and iPhone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const design = readFileSync("mobile/design.css", "utf8");
const style = readFileSync("mobile/style.css", "utf8");
test("the app's styles take their text sizes from design.css", () => {
  assert.deepEqual(style.match(/font-size:[^;}]+/g), null);
  // The letters drawn on the blood bag are part of the picture.
  const fonts = style.match(/[^{}\n]*\{[^}]*\bfont: (?!var\(--text-|inherit)[^;}]+/g) || [];
  assert.deepEqual(fonts.map((x) => x.split("{")[0].trim()), [".bagText"]);
});
test("every design value the app uses exists", () => {
  const has = new Set((design + style).match(/--[\w-]+(?=:)/g));
  const missing = [...new Set((design + style).match(/(?<=var\()--[\w-]+/g))].filter((x) => !has.has(x));
  assert.deepEqual(missing, ["--safe-area-inset-top", "--safe-area-inset-bottom"]);
});
