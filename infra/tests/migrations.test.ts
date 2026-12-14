import {
	cpSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { makeD1MigrationExecutor } from "@alchemy.run/cloudflare/D1/ApplyMigrations";
import { ALCHEMY_DEFAULT_TABLE } from "@alchemy.run/sql/Migrations";
import { applyMigrations } from "@alchemy.run/sql/Migrations/Registry";
import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import { afterEach, expect, it } from "vitest";

const scratch: string[] = [];

afterEach(() => {
	for (const dir of scratch.splice(0))
		rmSync(dir, { recursive: true, force: true });
});

const SOURCE = "../packages/api/database/migrations";

const sqlFiles = (dir: string) =>
	readdirSync(dir)
		.filter((name) => name.endsWith(".sql"))
		.sort();

// What `nx run api-database:build` writes to MIGRATIONS_DIR.
function migrationsBuild() {
	const dir = mkdtempSync(join(tmpdir(), "migrations-"));
	scratch.push(dir);
	for (const name of sqlFiles(SOURCE))
		cpSync(join(SOURCE, name), join(dir, name));
	return dir;
}

// The production database as Wrangler leaves it: every migration applied and
// recorded in d1_migrations.
function migratedByWrangler(dir: string) {
	const db = new DatabaseSync(":memory:");
	db.exec(`CREATE TABLE IF NOT EXISTS "d1_migrations"(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
	);`);
	for (const name of sqlFiles(dir)) {
		db.exec(readFileSync(join(dir, name), "utf8"));
		db.prepare(`INSERT INTO "d1_migrations" (name) VALUES (?)`).run(name);
	}
	return db;
}

function query(db: DatabaseSync, sql: string) {
	if (/^\s*(SELECT|PRAGMA)/i.test(sql)) return db.prepare(sql).all();
	db.exec(sql);
	return [];
}

const alchemyApplies = (db: DatabaseSync, dir: string) =>
	Effect.runPromise(
		applyMigrations({
			resolved: { dir, table: ALCHEMY_DEFAULT_TABLE },
			executor: makeD1MigrationExecutor((sql) =>
				Effect.sync(() => ({
					result: [{ results: query(db, sql), success: true }],
				})),
			),
		}).pipe(Effect.provide(NodeServices.layer)),
	);

const names = (db: DatabaseSync, table: string) =>
	db
		.prepare(`SELECT name FROM "${table}" ORDER BY name`)
		.all()
		.map((row) => row.name);

it("refuses drizzle-kit's folder as it is", async () => {
	const db = new DatabaseSync(":memory:");
	await expect(alchemyApplies(db, SOURCE)).rejects.toThrow(
		/meta\/_journal.json/,
	);
});

it("takes over Wrangler's history without re-running a migration", async () => {
	const dir = migrationsBuild();
	const db = migratedByWrangler(dir);

	await alchemyApplies(db, dir);

	expect(names(db, ALCHEMY_DEFAULT_TABLE)).toEqual(sqlFiles(dir));
	expect(names(db, "d1_migrations")).toEqual(sqlFiles(dir));
});

it("applies only migrations added after the takeover", async () => {
	const dir = migrationsBuild();
	const db = migratedByWrangler(dir);
	await alchemyApplies(db, dir);

	writeFileSync(
		join(dir, "99990101000000_later.sql"),
		"CREATE TABLE later (id INTEGER);",
	);
	await alchemyApplies(db, dir);

	expect(names(db, ALCHEMY_DEFAULT_TABLE)).toContain(
		"99990101000000_later.sql",
	);
	expect(db.prepare("SELECT count(*) AS n FROM later").get()).toEqual({ n: 0 });
});
