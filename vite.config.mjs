import { rename } from "node:fs/promises";

// "vite build --mode app" makes the store app: only app.html, as index.html, in
// dist-app. The normal build is the website, the console and the app at /app.
const store = {
  name: "store-app",
  async closeBundle() {
    await rename("dist-app/app.html", "dist-app/index.html");
  },
};

export default ({ mode }) => {
  // 127.0.0.1 is for the emulator (npm run emulator), which only a debug build allows.
  // Without a server address every request from the phone would fail.
  if (
    mode === "app" &&
    !/^(https:\/\/[^/]+|http:\/\/127\.0\.0\.1:\d+)$/.test(process.env.VITE_API_ORIGIN || "")
  )
    throw Error(
      "Set VITE_API_ORIGIN to the live server, e.g. https://example.com",
    );
  return {
    server: {
      port: 5187,
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:5190" },
    },
    plugins: mode === "app" ? [store] : [],
    publicDir: mode === "app" ? false : "public",
    build: {
      outDir: mode === "app" ? "dist-app" : "dist",
      rollupOptions: {
        input:
          mode === "app"
            ? { app: "app.html" }
            : { main: "index.html", console: "console.html", app: "app.html" },
      },
    },
  };
};
