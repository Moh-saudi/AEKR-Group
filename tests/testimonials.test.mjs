import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("client stories are managed by admins and only active ones are public", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-stories-"));
  const app = createApp({ folder });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
    rmSync(folder, { recursive: true });
  });
  const tokens = {};
  async function call(who, path, data, status = 200) {
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method: data ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (tokens[who] || "") },
      body: data ? JSON.stringify(data) : undefined,
    });
    const out = await res.json();
    assert.equal(res.status, status, who + " " + (data?.act || path) + " " + out.error);
    return out;
  }
  for (const who of ["admin", "member"]) {
    const r = await call("guest", "register", { name: who, email: who + "@example.invalid", password: "isolated-suite-only" });
    tokens[who] = r.token;
    if (who === "admin") app.locals.db.prepare("UPDATE users SET role='admin' WHERE id=?").run(r.me.id);
  }
  const story = {
    act: "addTestimonial",
    name_ar: "اسم تجريبي",
    name_en: "Test name",
    sector: "healthcare",
    quote_ar: "نص تجريبي طويل بما يكفي لاختبار حفظ التجربة في قاعدة البيانات.",
    quote_en: "A long enough test sentence to check that the story is stored.",
    image: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==",
  };
  assert.deepEqual(await call("guest", "testimonials"), []);
  await call("member", "action", story, 403);
  await call("admin", "action", { ...story, image: "data:image/png;base64,iVBORw0KGgo=" }, 400);
  await call("admin", "action", { ...story, sector: "unknown" }, 400);
  await call("admin", "action", story);
  const [saved] = await call("guest", "testimonials");
  assert.equal(saved.name_en, "Test name");
  assert.equal(saved.sector, "healthcare");

  await call("member", "testimonials/all", undefined, 403);
  await call("admin", "action", { act: "toggleTestimonial", id: saved.id });
  assert.deepEqual(await call("guest", "testimonials"), []);
  assert.equal((await call("admin", "testimonials/all"))[0].active, 0);

  await call("admin", "action", { act: "deleteTestimonial", id: saved.id });
  assert.deepEqual(await call("admin", "testimonials/all"), []);
});
