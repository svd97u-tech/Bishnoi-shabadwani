import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isMigrationFile, migrationName, pendingMigrations } from "./migration-plan.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("_migrations keys on basename, not path", () => {
  assert.equal(migrationName("/migrations/0002_shared_texts.sql"), "0002_shared_texts.sql");
  assert.equal(migrationName("0003_shabad_overrides.sql"), "0003_shabad_overrides.sql");
});

test("pending migrations are returned in name order and skip applied files", () => {
  assert.deepEqual(
    pendingMigrations(
      ["/migrations/0003_c.sql", "/migrations/0001_a.sql", "/migrations/0002_b.sql"],
      ["0001_a.sql"],
    ),
    [
      { name: "0002_b.sql", path: "/migrations/0002_b.sql" },
      { name: "0003_c.sql", path: "/migrations/0003_c.sql" },
    ],
  );
});

test("non-.sql entries are dropped", () => {
  assert.equal(isMigrationFile("README.md"), false);
  assert.deepEqual(pendingMigrations(["notes", "README.md"], []), []);
});

test("workspace migrations directory contains ordered SQL schemas", () => {
  const migrationsDir = join(root, "migrations");
  const pending = pendingMigrations(readdirSync(migrationsDir), []);
  assert.ok(pending.length >= 6);
  assert.ok(pending.every((m) => m.name.endsWith(".sql")));
});
