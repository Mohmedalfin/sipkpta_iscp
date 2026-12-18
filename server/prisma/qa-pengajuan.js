import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { Client } from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const database = 'sipkita_test_qa_pengajuan';
const mode = process.argv[2];
assert.ok(['setup', 'verify', 'serve'].includes(mode), 'Gunakan setup, verify, atau serve.');
const verificationScope = process.argv[3];
assert.ok(verificationScope === undefined || (mode === 'verify' && ['lanjut', 'kaprodi', 'bimbingan', 'reviewer'].includes(verificationScope)),
  'Gunakan verify lanjut, verify kaprodi, verify bimbingan, atau verify reviewer untuk membatasi skenario.');
const url = new URL(process.env.DATABASE_URL);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'PostgreSQL sumber harus lokal.');
url.search = '';
url.hash = '';
url.pathname = '/postgres';

async function ensureTestDatabase() {
  const catalog = new Client({ connectionString: url.toString() });
  await catalog.connect();
  try {
    const result = await catalog.query('SELECT datname FROM pg_database WHERE datname = $1', [database]);
    if (!result.rowCount) await catalog.query('CREATE DATABASE sipkita_test_qa_pengajuan');
  } finally {
    await catalog.end();
  }
}

if (mode === 'setup') await ensureTestDatabase();
url.pathname = '/' + database;
process.env.DATABASE_URL = url.toString();
process.env.SIPKITA_PRIVATE_STORAGE_DIR = join(tmpdir(), 'sipkita-test-qa-pengajuan-files');
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SECRET_KEY = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.SIPKITA_ISCP_PROPOSAL_CODE = 'PROPOSAL_ISCP';
process.env.SIPKITA_TA_PROPOSAL_CODE = 'PROPOSAL_TA';
process.env.CLIENT_ORIGIN = 'http://127.0.0.1:5174';
process.env.JWT_ACCESS_SECRET_BASE64 = randomBytes(32).toString('base64url');

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
try {
  const [identity] = await db.$queryRaw`SELECT current_database() AS name`;
  assert.equal(identity.name, database);
  if (mode === 'setup') {
    const require = createRequire(import.meta.url);
    const cli = join(require.resolve('prisma/package.json'), '..', 'build', 'index.js');
    const migration = spawnSync(process.execPath, [cli, 'migrate', 'deploy'], { stdio: 'inherit' });
    assert.equal(migration.status, 0, 'Penerapan migrasi TEST gagal.');
    const { seedQaApplications } = await import('./seed/qa-applications.js');
    console.log(await seedQaApplications(db));
  } else {
    const { createApp } = await import('../src/app.js');
    const server = createApp({ prisma: db, mailService: {} }).listen(mode === 'serve' ? 5002 : 0, '127.0.0.1');
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    try {
      if (mode === 'serve') {
        console.log('SIPKITA QA aktif di http://127.0.0.1:5002');
        await new Promise((resolve) => {
          process.once('SIGINT', resolve);
          process.once('SIGTERM', resolve);
        });
      } else {
        const { verifyQaApplications } = await import('./seed/qa-applications.verify.js');
        await verifyQaApplications(db, 'http://127.0.0.1:' + server.address().port, {
          continuationOnly: verificationScope === 'lanjut',
          kaprodiOnly: verificationScope === 'kaprodi',
          guidanceOnly: verificationScope === 'bimbingan',
          reviewerOnly: verificationScope === 'reviewer',
        });
      }
    } finally {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
  }
} finally {
  await db.$disconnect();
}
