import sharp from "sharp";
import { readFileSync, readdirSync } from "node:fs";
const mark = readFileSync("public/mark.svg", "utf8")
  .split("/>")
  .slice(1)
  .join("/>")
  .replace("</svg>", "");
const android = "android/app/src/main/res",
  ios = "ios/App/App/Assets.xcassets";
async function render(path, scale, bg = true) {
  const { width: w, height: h } = await sharp(path).metadata();
  const size = Math.min(w, h) * scale;
  const img =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '">' +
    (bg ? '<rect width="100%" height="100%" fill="#102945"/>' : "") +
    '<g transform="translate(' +
    (w - size) / 2 +
    " " +
    (h - size) / 2 +
    ") scale(" +
    size / 100 +
    ')">' +
    mark +
    "</g></svg>";
  const source = sharp(Buffer.from(img));
  if (bg) source.removeAlpha();
  await source.png().toFile(path);
}
for (const dir of readdirSync(android)) {
  if (dir.startsWith("mipmap-") && !dir.includes("anydpi"))
    for (const file of readdirSync(android + "/" + dir)) {
      const fg = file.includes("foreground");
      if (file.endsWith(".png"))
        await render(android + "/" + dir + "/" + file, fg ? 0.67 : 0.83, !fg);
    }
  if (
    dir.startsWith("drawable") &&
    readdirSync(android + "/" + dir).includes("splash.png")
  )
    await render(android + "/" + dir + "/splash.png", 0.32);
}
await render(ios + "/AppIcon.appiconset/AppIcon-512@2x.png", 0.81);
for (const file of readdirSync(ios + "/Splash.imageset"))
  if (file.endsWith(".png"))
    await render(ios + "/Splash.imageset/" + file, 0.2);
