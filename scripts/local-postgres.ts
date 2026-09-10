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
import os from 'node:os';
import path from 'node:path';

/**
 * Folders whose contents are continuously synced by a background agent.
 *
 * A cloud-sync client will happily lock, copy and replace files underneath a
 * running PostgreSQL data directory. The result is not a clean failure: backend
 * processes are terminated by an external exception, the postmaster reports
 * "terminating any other active server processes" and reinitialises, and every
 * in-flight query fails. That was diagnosed here after three separate incidents
 * where the database died mid-run and an entire test suite failed with
 * "Can't reach database server".
 */
const SYNCED_FOLDER = /[\\/](OneDrive|Dropbox|Google ?Drive|iCloud ?Drive)([\\/]|$)/i;

/**
 * Where the cluster lives.
 *
 * Kept in the project by default, which is convenient and easy to find. Moved out
 * automatically when the project sits inside a synced folder, because correctness
 * beats convenience and a database that randomly dies is worse than one in a less
 * obvious place. `LOCAL_PG_DATA_DIR` overrides both.
 */
function resolveDataDir(): { dir: string; movedOutOfSync: boolean } {
  const override = process.env.LOCAL_PG_DATA_DIR;
  if (override) return { dir: path.resolve(override), movedOutOfSync: false };

  const inProject = path.join(process.cwd(), '.pgdata');
  if (!SYNCED_FOLDER.test(process.cwd())) return { dir: inProject, movedOutOfSync: false };

  const base =
    process.env.LOCALAPPDATA ?? path.join(os.homedir(), '.cache');
  return { dir: path.join(base, 'pastpaper-salone', 'pgdata'), movedOutOfSync: true };
}

const { dir: DATA_DIR, movedOutOfSync: MOVED_OUT_OF_SYNC } = resolveDataDir();
const PORT = Number(process.env.LOCAL_PG_PORT ?? 5433);
const DB_NAME = process.env.LOCAL_PG_DATABASE ?? 'pastpaper_salone';

async function main() {
  if (MOVED_OUT_OF_SYNC) {
    process.stdout.write(
      `This project is inside a cloud-synced folder, which corrupts a running\n` +
        `PostgreSQL cluster. Using ${DATA_DIR} instead.\n` +
        `Override with LOCAL_PG_DATA_DIR if you want it somewhere else.\n\n`,
    );
  }

  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: true,
    /**
     * Force UTF-8 rather than inheriting the host locale.
     *
     * On a Windows machine `initdb` defaults to the system codepage, which here
     * produced a WIN1252 cluster. That cluster cannot store a subscript — writing
     * CO₂ fails outright with "no equivalent in encoding WIN1252" — and chemistry
     * notation is a stated product requirement, not an edge case. Neon is UTF-8,
     * so this also makes local behaviour match production.
     */
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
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
