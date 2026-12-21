// Generates every logo asset from the client's source logo (brand/aekr-logo-source.jpg).
// Run with: node branding.mjs
import sharp from "sharp";
import { readdirSync, writeFileSync } from "node:fs";

const source = "brand/aekr-logo-source.jpg",
  android = "android/app/src/main/res",
  ios = "ios/App/App/Assets.xcassets";

// Trim the white margin, then turn white into transparency ("colour to alpha"),
// so the logo sits cleanly on any light background without a white box.
const trimmed = await sharp(source).trim({ background: "#ffffff", threshold: 30 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = trimmed.info;
const px = trimmed.data,
  rgba = Buffer.alloc(W * H * 4);
for (let i = 0, j = 0; i < px.length; i += 3, j += 4) {
  const a = Math.max(255 - px[i], 255 - px[i + 1], 255 - px[i + 2]) / 255;
  rgba[j + 3] = Math.round(a * 255);
  for (let k = 0; k < 3; k++) rgba[j + k] = a ? Math.round(Math.min(255, Math.max(0, (px[i + k] - 255 * (1 - a)) / a))) : 255;
}
const logo = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();

// Web: transparent logo for header, footer and the preview gate.
await sharp(logo).resize({ height: 240 }).webp({ quality: 90, alphaQuality: 100 }).toFile("public/logo.webp");
await sharp(logo).resize({ height: 240 }).png({ compressionLevel: 9 }).toFile("public/logo.png");

// Square icon: the full logo centred on white with breathing room.
async function square(size, scale, bg = "#ffffff") {
  const inner = Math.round(size * scale);
  const art = await sharp(logo).resize({ width: inner, height: inner, fit: "inside" }).toBuffer();
  const canvas = sharp({ create: { width: size, height: size, channels: 4, background: bg } }).composite([{ input: art, gravity: "centre" }]);
  return bg === "transparent" ? canvas.png().toBuffer() : canvas.flatten({ background: bg }).png().toBuffer();
}
for (const [file, size] of [["favicon-32.png", 32], ["favicon-64.png", 64], ["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]])
  writeFileSync("public/" + file, await square(size, size <= 64 ? 0.98 : 0.86));

async function fit(path, scale, bg) {
  const { width: w, height: h } = await sharp(path).metadata();
  const side = Math.min(w, h),
    inner = Math.round(side * scale);
  const art = await sharp(logo).resize({ width: inner, height: inner, fit: "inside" }).toBuffer();
  const out = sharp({ create: { width: w, height: h, channels: 4, background: bg ? "#ffffff" : { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: art, gravity: "centre" }]);
  await (bg ? out.flatten({ background: "#ffffff" }) : out).png().toFile(path + ".tmp");
  const { renameSync } = await import("node:fs");
  renameSync(path + ".tmp", path);
}
for (const dir of readdirSync(android)) {
  if (dir.startsWith("mipmap-") && !dir.includes("anydpi"))
    for (const file of readdirSync(android + "/" + dir)) {
      const fg = file.includes("foreground");
      if (file.endsWith(".png")) await fit(android + "/" + dir + "/" + file, fg ? 0.6 : 0.8, !fg);
    }
  if (dir.startsWith("drawable") && readdirSync(android + "/" + dir).includes("splash.png"))
    await fit(android + "/" + dir + "/splash.png", 0.42, true);
}
await fit(ios + "/AppIcon.appiconset/AppIcon-512@2x.png", 0.8, true);
for (const file of readdirSync(ios + "/Splash.imageset"))
  if (file.endsWith(".png")) await fit(ios + "/Splash.imageset/" + file, 0.3, true);
console.log("logo", W + "x" + H);
