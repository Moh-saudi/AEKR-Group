import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("admins manage accounts without locking the system out", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-users-"));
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
  const pw = "isolated-suite-only";
  const boss = await call("guest", "register", { name: "Boss", email: "boss@example.invalid", password: pw });
  tokens.boss = boss.token;
  app.locals.db.prepare("UPDATE users SET role='admin' WHERE id=?").run(boss.me.id);

  const made = await call("boss", "action", { act: "user", name: "Mona", email: "mona@example.invalid", password: pw, role: "member", bank: 0 });
  const mona = made.id;
  tokens.mona = (await call("guest", "login", { email: "mona@example.invalid", password: pw })).token;

  let state = await call("boss", "data");
  let row = state.users.find((u) => u.id === mona);
  assert.ok(row.created, "created date stored");
  assert.ok(row.last_login, "last login stored");
  assert.equal(row.sessions, 1);
  assert.ok(!("password" in row), "password hash never leaves the server");

  // Members cannot use admin tools.
  await call("mona", "action", { act: "editUser", id: mona, name: "x", email: "x@example.invalid", role: "admin" }, 403);
  await call("mona", "action", { act: "resetPassword", id: boss.me.id, password: "another-long-pass" }, 403);

  // Edit details and role; email must stay unique.
  await call("boss", "action", { act: "editUser", id: mona, name: "Mona", email: "boss@example.invalid", role: "member" }, 400);
  await call("boss", "action", { act: "editUser", id: mona, name: "Mona A.", email: "mona.a@example.invalid", role: "coordinator" });
  state = await call("boss", "data");
  row = state.users.find((u) => u.id === mona);
  assert.equal(row.name, "Mona A.");
  assert.equal(row.role, "coordinator");
  assert.equal(row.sessions, 0, "role change signs the user out");

  // Password reset signs out and the new password works.
  tokens.mona = (await call("guest", "login", { email: "mona.a@example.invalid", password: pw })).token;
  await call("boss", "action", { act: "resetPassword", id: mona, password: "short" }, 400);
  await call("boss", "action", { act: "resetPassword", id: mona, password: "brand-new-password-1" });
  await call("mona", "data", undefined, 401);
  await call("guest", "login", { email: "mona.a@example.invalid", password: pw }, 401);
  tokens.mona = (await call("guest", "login", { email: "mona.a@example.invalid", password: "brand-new-password-1" })).token;

  // Sign out everywhere.
  await call("boss", "action", { act: "endSessions", id: mona });
  await call("mona", "data", undefined, 401);

  // The admin edits own details but cannot change own role, reset own password here, or suspend self.
  await call("boss", "action", { act: "editUser", id: boss.me.id, name: "Boss Two", email: "boss@example.invalid", role: "member" });
  state = await call("boss", "data");
  assert.equal(state.users.find((u) => u.id === boss.me.id).role, "admin");
  await call("boss", "action", { act: "resetPassword", id: boss.me.id, password: "brand-new-password-2" }, 400);
  await call("boss", "action", { act: "toggleUser", id: boss.me.id }, 400);

  const audit = (await call("boss", "data")).audit.map((a) => a.act);
  for (const act of ["user", "editUser", "resetPassword", "endSessions"]) assert.ok(audit.includes(act), act + " is audited");
});
