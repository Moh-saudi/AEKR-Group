// Every build opens the bundled AEKR Blood app (npm run sync, which needs
// VITE_API_ORIGIN set to the server it talks to). It never opens the website.
module.exports = {
  appId: "com.aekr.healthcare",
  appName: "AEKR Blood",
  webDir: "dist-app",
  backgroundColor: "#ffffff",
  // Dark clock and icons over the white app, whatever the phone's own theme.
  plugins: { SystemBars: { style: "LIGHT", initialViewportFitValueHint: "cover" } },
};
