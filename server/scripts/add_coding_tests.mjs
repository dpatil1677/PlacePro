// Adds runner settings and test cases to the 10 built-in coding problems.
// Changes only the "runner" and "testCases" columns of those problems; nothing else.
// Safe to run more than once. Run after `npx prisma migrate deploy`:
//   node scripts/add_coding_tests.mjs
import { PrismaClient } from '@prisma/client';
import { codingTests } from '../data/codingTests.js';

const prisma = new PrismaClient();
let updated = 0;
for (const [id, t] of Object.entries(codingTests)) {
  const r = await prisma.codingProblem.updateMany({
    where: { id },
    data: { runner: JSON.stringify(t.runner), testCases: JSON.stringify(t.testCases) },
  });
  updated += r.count;
  console.log(`${r.count ? 'updated' : 'not found'}  ${id}  (${t.testCases.length} cases)`);
}
console.log(`${updated} of ${Object.keys(codingTests).length} problems updated.`);
await prisma.$disconnect();
