import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("the company WhatsApp number defaults to 01208983666 and replaces the old default", () => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-contact-"));
  try {
    let app = createApp({ folder });
    const read = () => app.locals.db.prepare("SELECT value FROM settings WHERE name='whatsapp'").get().value;
    assert.equal(read(), "201208983666");
    // A database still holding the old default is moved to the new number on start.
    app.locals.db.prepare("UPDATE settings SET value='201001242884' WHERE name='whatsapp'").run();
    app.locals.db.close();
    app = createApp({ folder });
    assert.equal(read(), "201208983666");
    // A number the admin chose on purpose is kept.
    app.locals.db.prepare("UPDATE settings SET value='201555555555' WHERE name='whatsapp'").run();
    app.locals.db.close();
    app = createApp({ folder });
    assert.equal(read(), "201555555555");
    app.locals.db.close();
  } finally {
    rmSync(folder, { recursive: true });
  }
});
