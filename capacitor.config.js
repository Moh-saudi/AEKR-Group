// The store app opens the bundled AEKR Blood app (npm run sync, which needs
// VITE_API_ORIGIN set to the live server). AEKR_TEST_URL makes a private test
// build instead, which opens the preview site and asks for its code.
const test = process.env.AEKR_TEST_URL;
module.exports = {
  appId: "com.aekr.healthcare",
  appName: "AEKR Blood",
  webDir: "dist-app",
  backgroundColor: "#ffffff",
  // Dark clock and icons over the white app, whatever the phone's own theme.
  plugins: { SystemBars: { style: "LIGHT", initialViewportFitValueHint: "cover" } },
  ...(test ? { server: { url: test } } : {}),
};
