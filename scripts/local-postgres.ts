/**
 * Local development database.
 *
 * The project targets PostgreSQL on Neon in staging/production (PRD section 14).
 * For local development and integration tests we boot a real PostgreSQL server
 * from the `embedded-postgres` package so contributors do not need Docker or a
 * system-wide Postgres install. It is the same engine, so migrations and SQL
 * behave identically to Neon.
 *
 *   npm run db:local          # start and keep running (Ctrl+C to stop)
 *   npm run db:local -- --once  # start, ensure the database exists, then exit
 */
import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), '.pgdata');
const PORT = Number(process.env.LOCAL_PG_PORT ?? 5433);
const DB_NAME = process.env.LOCAL_PG_DATABASE ?? 'pastpaper_salone';

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: true,
  });

  const fs = await import('node:fs');
  const alreadyInitialised = fs.existsSync(path.join(DATA_DIR, 'PG_VERSION'));

  if (!alreadyInitialised) {
    process.stdout.write(`Initialising PostgreSQL cluster in ${DATA_DIR} ...\n`);
    await pg.initialise();
  }

  await pg.start();
  process.stdout.write(`PostgreSQL listening on 127.0.0.1:${PORT}\n`);

  try {
    await pg.createDatabase(DB_NAME);
    process.stdout.write(`Created database "${DB_NAME}".\n`);
  } catch {
    process.stdout.write(`Database "${DB_NAME}" already exists.\n`);
  }

  process.stdout.write(
    `\nDATABASE_URL="postgresql://postgres:postgres@127.0.0.1:${PORT}/${DB_NAME}"\n\n`,
  );

  if (process.argv.includes('--once')) {
    await pg.stop();
    process.stdout.write('Stopped (--once).\n');
    return;
  }

  process.stdout.write('Press Ctrl+C to stop the database.\n');

  const shutdown = async () => {
    process.stdout.write('\nStopping PostgreSQL ...\n');
    await pg.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Keep the process alive.
  await new Promise(() => {});
}

main().catch((error: unknown) => {
  process.stderr.write(`Failed to start local PostgreSQL: ${String(error)}\n`);
  process.exit(1);
});
