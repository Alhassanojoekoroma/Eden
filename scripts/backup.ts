/**
 * Database backup and restore.
 *
 * The deployment checklist has always asked for "backups configured and a
 * restore tested", and nothing implemented it. This is the missing half.
 *
 *   npm run db:backup                     # dump DATABASE_URL to backups/
 *   npm run db:restore -- <file> --force  # replace that database from a dump
 *
 * Uses `pg_dump`/`pg_restore` from the system PATH. The embedded-postgres
 * package ships a server but not the client tools, so this deliberately fails
 * with an explanation rather than pretending a backup was taken.
 *
 * Restore is destructive and therefore refuses to run without `--force`, and
 * refuses outright against a production URL — restoring production is an
 * operational decision that should never be one mistyped command away.
 */
import { execFile } from 'node:child_process';
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const BACKUP_DIR = path.join(process.cwd(), 'backups');

// tsx does not read .env the way `next` and `prisma` do. Node's own loader is
// enough here and keeps this script dependency-free.
try {
  process.loadEnvFile('.env');
} catch {
  // Absent .env is fine when DATABASE_URL is already exported.
}

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set. Check your .env file.');
  }
  return url;
}

/** Host and database only — never the password, which must not reach a log. */
function describe(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return '(unparseable DATABASE_URL)';
  }
}

async function assertToolAvailable(tool: string): Promise<void> {
  try {
    await run(tool, ['--version']);
  } catch {
    throw new Error(
      `${tool} was not found on PATH.\n\n` +
        'Install the PostgreSQL client tools and try again:\n' +
        '  Windows: winget install PostgreSQL.PostgreSQL\n' +
        '  macOS:   brew install libpq && brew link --force libpq\n' +
        '  Debian:  sudo apt-get install postgresql-client\n',
    );
  }
}

async function backup(): Promise<void> {
  const url = databaseUrl();
  await assertToolAvailable('pg_dump');
  await mkdir(BACKUP_DIR, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = path.join(BACKUP_DIR, `pastpaper-${stamp}.dump`);

  process.stdout.write(`Backing up ${describe(url)}\n`);

  // Custom format (-Fc): compressed, and restorable selectively.
  await run('pg_dump', ['--format=custom', '--no-owner', '--no-privileges', '--file', target, url], {
    maxBuffer: 1024 * 1024 * 512,
  });

  const { size } = await stat(target);
  process.stdout.write(`Wrote ${target} (${(size / 1_048_576).toFixed(1)} MB)\n`);
  process.stdout.write('\nA backup you have never restored is not a backup. Test it:\n');
  process.stdout.write(`  npm run db:restore -- "${target}" --force\n`);
}

async function restore(file: string, force: boolean): Promise<void> {
  const url = databaseUrl();

  if (/neon\.tech|amazonaws|\.rds\./i.test(url) || process.env.APP_ENV === 'production') {
    throw new Error(
      'Refusing to restore over what looks like a hosted or production database.\n' +
        'Restore into a scratch database and promote it deliberately instead.',
    );
  }

  if (!force) {
    throw new Error(
      `This REPLACES everything in ${describe(url)}.\n` +
        'Nothing has been changed. Re-run with --force if that is what you want:\n' +
        `  npm run db:restore -- "${file}" --force\n`,
    );
  }

  await assertToolAvailable('pg_restore');
  await stat(file); // throws a clear ENOENT if the path is wrong

  process.stdout.write(`Restoring ${describe(url)} from ${file}\n`);

  await run(
    'pg_restore',
    ['--clean', '--if-exists', '--no-owner', '--no-privileges', '--dbname', url, file],
    { maxBuffer: 1024 * 1024 * 512 },
  );

  process.stdout.write('Restore complete.\n');
}

async function list(): Promise<void> {
  try {
    const files = (await readdir(BACKUP_DIR)).filter((name) => name.endsWith('.dump')).sort();
    if (files.length === 0) {
      process.stdout.write('No backups yet. Run: npm run db:backup\n');
      return;
    }
    process.stdout.write(`${files.length} backup(s) in ${BACKUP_DIR}:\n`);
    for (const file of files) {
      const { size, mtime } = await stat(path.join(BACKUP_DIR, file));
      process.stdout.write(
        `  ${file}  ${(size / 1_048_576).toFixed(1)} MB  ${mtime.toISOString()}\n`,
      );
    }
  } catch {
    process.stdout.write('No backups yet. Run: npm run db:backup\n');
  }
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const force = rest.includes('--force');
  const file = rest.find((arg) => !arg.startsWith('--'));

  switch (command) {
    case 'backup':
      return backup();
    case 'restore':
      if (!file) throw new Error('Usage: npm run db:restore -- <file> --force');
      return restore(file, force);
    case 'list':
      return list();
    default:
      throw new Error('Usage: tsx scripts/backup.ts <backup|restore|list>');
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`\n${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
