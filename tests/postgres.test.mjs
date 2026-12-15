import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
test("AEKR foundation applies to PostgreSQL and blocks direct client access", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);",
  );
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/20261214163326_aekr_foundation.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const { rows } = await db.query(
    "select tablename,rowsecurity from pg_tables where schemaname='aekr'",
  );
  assert.equal(rows.length, 8);
  assert.ok(rows.every((r) => r.rowsecurity));
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(db.query("select * from aekr.orders"), {
      code: "42501",
    });
    await db.exec("reset role");
  }
});
