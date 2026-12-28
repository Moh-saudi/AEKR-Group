// What only exists inside the installed app: the phone's back button and the
// colour of the clock and battery above each screen. In a browser it does nothing.
import { Capacitor, SystemBars, SystemBarType, SystemBarsStyle } from "@capacitor/core";
import { App } from "@capacitor/app";

const native = Capacitor.isNativePlatform();
// Android's app window has no "camera or gallery" question for a file field, so
// the screen offers the two separately. Browsers and iPhones ask by themselves.
export const asksForCamera = native && Capacitor.getPlatform() === "android";
let shade = "";
// With an older Android WebView the page starts below the status bar, over the
// window's white, where white icons would vanish.
const under = () =>
  Capacitor.getPlatform() === "ios" ||
  parseInt(getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-top")) > 0;
export function statusBar(light) {
  if (!native) return;
  const style = light && under() ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
  if (style === shade) return;
  shade = style;
  SystemBars.setStyle({ style, bar: SystemBarType.StatusBar }).catch(() => {});
}
// `back` answers false when there is nothing to go back to; then the app steps
// aside like any other, keeping its place.
export function onBack(back) {
  if (native) App.addListener("backButton", () => back() || App.minimizeApp());
}
