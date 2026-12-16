import dictionary from "./translations.json";
import "./language.css";
export const english = localStorage.getItem("aekr-language") === "en";
export function tr(text) {
  return english && Object.hasOwn(dictionary, text) ? dictionary[text] : text;
}
const arabic = new Map(Object.entries(dictionary).map(([ar, en]) => [en, ar]));
export function localTopic(value) {
  return english ? tr(value) : arabic.get(value) || value;
}
const html = document.documentElement;
html.lang = english ? "en" : "ar";
html.dir = english ? "ltr" : "rtl";
if (!english) {
  const logo = document.querySelector("header .logo");
  logo.dir = "rtl";
  logo.replaceChildren(logo.querySelector("img"), Object.assign(document.createElement("small"), { textContent: "مجموعة" }), "AEKR");
}
const switcher = document.getElementById("language");
switcher.lang = english ? "ar" : "en";
switcher.textContent = english ? "العربية" : "English";
switcher.onclick = () => {
  localStorage.setItem("aekr-language", english ? "ar" : "en");
  location.reload();
};
if (english)
  for (const element of document.querySelectorAll(
    "header nav a,#sectorToggle,#account a",
  ))
    element.textContent = tr(element.textContent.trim());
