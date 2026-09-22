/**
 * Removes every seeded stand-in question from the content bank.
 *
 *   npm run seed:purge-mock
 *
 * The whole point of the `isMockData` flag is that this is one query per table and
 * nothing else is affected. When real papers are digitised, run this once and the
 * placeholder content is gone — no manual selection, no risk of taking real rows
 * with it.
 *
 * Papers themselves are left alone. They carry their own `isDemoContent` flag and
 * their own rights basis, and removing them is a separate decision from removing
 * the questions attached to them.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const force = process.argv.includes('--force');

  const [questions, solutions, options] = await Promise.all([
    prisma.question.count({ where: { isMockData: true } }),
    prisma.solution.count({ where: { isMockData: true } }),
    prisma.option.count({ where: { question: { isMockData: true } } }),
  ]);

  if (questions === 0) {
    process.stdout.write('No mock questions found. Nothing to do.\n');
    return;
  }

  process.stdout.write(
    `This will delete ${questions} question(s), ${options} option(s) and ${solutions} solution(s).\n`,
  );

  if (!force) {
    process.stdout.write(
      '\nNothing has been changed. Re-run with --force if that is what you want:\n' +
        '  npm run seed:purge-mock -- --force\n',
    );
    return;
  }

  // Options and solutions cascade from Question, so one delete is enough. Counted
  // above first so the report is accurate rather than assumed.
  const result = await prisma.question.deleteMany({ where: { isMockData: true } });

  process.stdout.write(`Removed ${result.count} mock question(s) and their dependants.\n`);
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`Purge failed: ${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
