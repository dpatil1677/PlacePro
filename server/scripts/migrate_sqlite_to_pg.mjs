import '../env.js';
import { execFileSync } from 'child_process';
import { existsSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import prisma from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const defaultBackupPath = join(__dirname, '../prisma/dev.db.sqlite.backup');
const defaultDevDbPath = join(__dirname, '../prisma/dev.db');
const sqlitePath = resolve(
  process.argv[2] ||
    (existsSync(defaultBackupPath) ? defaultBackupPath : defaultDevDbPath)
);

if (!existsSync(sqlitePath)) {
  console.error(`SQLite database not found at: ${sqlitePath}`);
  process.exit(1);
}

function readSqliteTable(tableName) {
  const output = execFileSync(
    'sqlite3',
    ['-json', sqlitePath, `SELECT * FROM "${tableName}";`],
    { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024 }
  ).trim();
  if (!output) return [];
  return JSON.parse(output);
}

function toDate(val) {
  if (val === null || val === undefined || val === '') return undefined;
  return new Date(val);
}

function toBool(val) {
  return Boolean(val);
}

const TABLES = [
  {
    name: 'User',
    model: 'user',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'Company',
    model: 'company',
    map: (r) => ({
      ...r,
      eligible: toBool(r.eligible),
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'Drive',
    model: 'drive',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'Student',
    model: 'student',
    map: (r) => ({
      ...r,
      placed: toBool(r.placed),
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'Resume',
    model: 'resume',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'Progress',
    model: 'progress',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'Application',
    model: 'application',
    map: (r) => ({
      ...r,
      appliedAt: toDate(r.appliedAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'Question',
    model: 'question',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'AptitudeTest',
    model: 'aptitudeTest',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'AptitudeResult',
    model: 'aptitudeResult',
    map: (r) => ({
      ...r,
      date: toDate(r.date),
    }),
  },
  {
    name: 'CodingProblem',
    model: 'codingProblem',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'CodingSubmission',
    model: 'codingSubmission',
    map: (r) => ({
      ...r,
      submittedAt: toDate(r.submittedAt),
    }),
  },
  {
    name: 'SolvedProblem',
    model: 'solvedProblem',
    map: (r) => ({
      ...r,
      solvedAt: toDate(r.solvedAt),
    }),
  },
  {
    name: 'InterviewTopic',
    model: 'interviewTopic',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
  {
    name: 'InterviewSession',
    model: 'interviewSession',
    map: (r) => ({
      ...r,
      completedAt: toDate(r.completedAt),
    }),
  },
  {
    name: 'Notification',
    model: 'notification',
    map: (r) => ({
      ...r,
      read: toBool(r.read),
      createdAt: toDate(r.createdAt),
    }),
  },
  {
    name: 'ActivityLog',
    model: 'activityLog',
    map: (r) => ({
      ...r,
      createdAt: toDate(r.createdAt),
    }),
  },
  {
    name: 'PasswordResetOtp',
    model: 'passwordResetOtp',
    map: (r) => ({
      ...r,
      verified: toBool(r.verified),
      expiresAt: toDate(r.expiresAt),
      createdAt: toDate(r.createdAt),
      updatedAt: toDate(r.updatedAt),
    }),
  },
];

async function migrate() {
  console.log(`Source SQLite DB: ${sqlitePath}`);
  let mismatches = 0;

  for (const table of TABLES) {
    const rows = readSqliteTable(table.name);
    if (rows.length > 0) {
      const mapped = rows.map(table.map);
      await prisma[table.model].createMany({
        data: mapped,
        skipDuplicates: true,
      });
    }
    const pgCount = await prisma[table.model].count();
    const ok = pgCount >= rows.length;
    if (!ok) mismatches++;
    console.log(
      `${ok ? '✓' : '✗'} ${table.name}: SQLite=${rows.length} | PostgreSQL=${pgCount}`
    );
  }

  if (mismatches > 0) {
    throw new Error(`Migration validation failed with ${mismatches} table mismatch(es).`);
  }
  console.log('SQLite to PostgreSQL migration completed and validated.');
}

migrate()
  .catch((err) => {
    console.error('Migration error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

