// The installed app must open without the website's preview code, and that must
// not open anything staff use.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({
  resolve: (name, context, next) =>
    name === "cloudflare:workers"
      ? { url: "data:text/javascript,export class DurableObject{}", shortCircuit: true }
      : next(name, context),
  load: (url, context, next) =>
    url.endsWith(".json") ? next(url, { ...context, importAttributes: { type: "json" } }) : next(url, context),
});
const { default: worker } = await import("../worker.mjs");
const reached = [];
const env = {
  DB: { getByName: () => ({ fetch: async (r) => (reached.push(new URL(r.url).pathname), Response.json({})) }) },
  ASSETS: { fetch: async () => new Response("site") },
};
const ask = (path, origin, method = "POST") =>
  worker.fetch(new Request("https://staging.test" + path, { method, headers: origin ? { origin } : {} }), env);

test("the installed app reaches the client services without the preview code", async () => {
  for (const origin of ["https://localhost", "capacitor://localhost"]) {
    const before = await ask("/api/intake", origin, "OPTIONS");
    assert.equal(before.status, 204);
    assert.equal(before.headers.get("access-control-allow-origin"), origin);
    assert.equal((await ask("/api/intake", origin)).status, 200);
    assert.equal((await ask("/api/components", origin, "GET")).status, 200);
    assert.equal((await ask("/api/places", origin, "GET")).status, 200);
  }
});
test("staff services and the website still ask for the code", async () => {
  reached.length = 0;
  for (const path of ["/api/login", "/api/register", "/api/action", "/api/document"])
    assert.equal((await ask(path, "https://localhost")).status, 403);
  for (const path of ["/api/data", "/api/queue", "/api/testimonials/all", "/", "/app", "/console"])
    assert.equal((await ask(path, "https://localhost", "GET")).status, 401);
  assert.equal((await ask("/api/intake", "https://other.example")).status, 403);
  assert.equal((await ask("/api/intake")).status, 401);
  assert.deepEqual(reached, []);
});
