const { Client } = require("pg");
const fs = require("fs");
const path = require("path");

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

async function migrate() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing");
  }

  try {
    await client.connect();
    console.log("Connected to Prisma Postgres");

    await client.query("BEGIN");

    const existing = await client.query(`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public'
    `);

    if (existing.rows.length > 0) {
      throw new Error("Database already contains tables. Migration stopped.");
    }

    const folder = path.join(
      __dirname,
      "../Backend/internal/database/migrations"
    );

    const files = [
      "00001_baseline.sql",
      "00002_open_session_index.sql",
      "00003_app_settings.sql",
      "00004_preferences_and_day.sql",
      "00005_day_version.sql",
      "00006_timer_lease.sql",
    ];

    for (const file of files) {
      const sql = fs.readFileSync(
        path.join(folder, file),
        "utf8"
      );

      const up = sql.split("-- +goose Up")[1];

      if (!up) throw new Error(`Invalid migration: ${file}`);

      const migration = up.split("-- +goose Down")[0];

      await client.query(migration);

      console.log("Migrated:", file);
    }

    await client.query("COMMIT");

    console.log("Migration completed successfully");

    const result = await client.query(`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename
    `);

    console.table(result.rows);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

migrate();