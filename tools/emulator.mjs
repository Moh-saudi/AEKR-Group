// npm run emulator: builds the app as the stores will get it, installs it on the
// running Android emulator (or a phone on USB) and opens it against the server
// on this computer. Start that first with "npm run build" and "npm start".
import { execFileSync } from "node:child_process";
import { join } from "node:path";
const windows = process.platform === "win32";
const run = (cmd, args, options = {}) => execFileSync(cmd, args, { stdio: "inherit", shell: windows, ...options });
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
const adb = sdk ? join(sdk, "platform-tools", windows ? "adb.exe" : "adb") : "adb";
const local = "http://127.0.0.1:5190";

await fetch(local + "/api/whatsapp").catch(() => {
  console.error("The server is not running. In another window: npm run build, then npm start.");
  process.exit(1);
});
run("npm", ["run", "sync"], { env: { ...process.env, VITE_API_ORIGIN: local, AEKR_TEST_URL: "" } });
run(windows ? "gradlew.bat" : "./gradlew", ["assembleDebug", "-q"], { cwd: "android" });
run(adb, ["wait-for-device"]);
run(adb, ["reverse", "tcp:5190", "tcp:5190"]);
run(adb, ["install", "-r", join("android", "app", "build", "outputs", "apk", "debug", "app-debug.apk")]);
run(adb, ["shell", "am", "start", "-n", "com.aekr.healthcare/.MainActivity"]);
