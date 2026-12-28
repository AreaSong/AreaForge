// 本次验收的合成环境执行器；仅在用户确认资源包后调用 provision。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const root = '/Users/as/Ai-Project/project/AreaForge';
const out = path.join(root, 'output/playwright/v13-local-acceptance-20261005');
const privateRoot = '/tmp/areaforge-v13-local-20261005';
const container = 'areaforge-v13-local-20261005-db';
const volume = container + '-data';
const databases = ['areaforge_test_v13journey_20261005_current', 'areaforge_test_v13subjectmerge_20261005_current'];
const { Client } = require(require.resolve('pg', { paths: [path.join(root, 'packages/db')] }));
const run = (cmd, args, options = {}) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', ...options }).trim();
const readPrivate = () => JSON.parse(fs.readFileSync(path.join(privateRoot, 'access.json'), 'utf8'));
function url(config, database) {
  return `postgresql://fixture:${config.databasePassword}@127.0.0.1:${config.port}/${database}`;
}
function environment(config, database) {
  return { ...process.env, CI: 'true', DATABASE_URL: url(config, database),
    AUTH_SESSION_SECRET: crypto.createHash('sha256').update('session:' + config.databasePassword).digest('hex'),
    AUTH_ACTION_TOKEN_SECRET: crypto.createHash('sha256').update('action:' + config.databasePassword).digest('hex'),
    AREAFORGE_DEV_TEST_DATABASE_URL: url(config, database),
    AUTH_MULTI_USER_ENABLED: 'false', AUTH_RBAC_ENABLED: 'false',
    AUTH_ADMIN_EMAIL: config.accounts[0].email, AUTH_ADMIN_PASSWORD_HASH: config.accounts[0].hash,
    AI_ENABLED: 'false', AI_LOG_PROMPTS: 'false', AI_ALLOW_SENSITIVE_CONTEXT: 'false',
    AI_API_KEY: '', AI_BASE_URL: 'http://127.0.0.1:1', AI_MODEL: '',
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASSWORD: '', SMTP_FROM: '',
    DATA_LIFECYCLE_ENABLED: 'false', DATA_EXPORT_ENABLED: 'false', DATA_DELETE_ENABLED: 'false',
    DATA_JOB_WORKER_ENABLED: 'false', RANKING_ENABLED: 'false', SEARCH_INDEX_ENABLED: 'false',
    UPLOAD_DIR: path.join(privateRoot, 'uploads') };
}
function command(config, database, args, filename) {
  const result = spawnSync('pnpm', args, { cwd: root, env: environment(config, database), encoding: 'utf8', maxBuffer: 40 * 1024 * 1024 });
  const text = (result.stdout || '') + (result.stderr || '');
  const clean = text.replace(/postgres(?:ql)?:\/\/[^\s"']+/g, '[REDACTED_DATABASE_URL]')
    .replaceAll(config.databasePassword, '[REDACTED]');
  fs.appendFileSync(path.join(out, filename), `\n--- ${new Date().toISOString()} ---\n${clean}`);
  console.log(JSON.stringify({ command: ['pnpm', ...args].join(' '), exitCode: result.status, log: filename }));
  if (result.status !== 0) throw new Error(`Command failed: ${filename}`);
}
async function connect(config, database) {
  const client = new Client({ connectionString: url(config, database) });
  await client.connect();
  return client;
}
async function provision() {
  if (fs.existsSync(privateRoot)) throw new Error('Private fixture already exists; refusing replacement');
  if (spawnSync('docker', ['inspect', container]).status === 0) throw new Error('Container already exists');
  if (spawnSync('docker', ['volume', 'inspect', volume]).status === 0) throw new Error('Volume already exists');
  fs.mkdirSync(privateRoot, { mode: 0o700 });
  fs.mkdirSync(path.join(privateRoot, 'uploads'), { mode: 0o700 });
  const config = { container, volume, databases, databasePassword: crypto.randomBytes(24).toString('hex'), accounts: [] };
  for (const role of ['journey', 'templates', 'emptyreview', 'longname']) {
    const password = crypto.randomBytes(20).toString('base64url');
    const salt = crypto.randomBytes(16);
    const key = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    config.accounts.push({ role, id: 'v13-current-' + role, email: `v13-current-${role}@example.test`, password,
      hash: ['scrypt', 16384, 8, 1, salt.toString('base64url'), key.toString('base64url')].join('$') });
  }
  const envFile = path.join(privateRoot, 'postgres.env');
  fs.writeFileSync(envFile, `POSTGRES_USER=fixture\nPOSTGRES_PASSWORD=${config.databasePassword}\nPOSTGRES_DB=${databases[0]}\n`, { mode: 0o600 });
  run('docker', ['volume', 'create', '--label', 'com.areaforge.fixture=v13-local-20261005', volume]);
  run('docker', ['run', '-d', '--name', container, '--label', 'com.areaforge.fixture=v13-local-20261005', '--env-file', envFile,
    '-p', '127.0.0.1::5432', '-v', `${volume}:/var/lib/postgresql/data`, 'postgres:17']);
  config.port = JSON.parse(run('docker', ['inspect', container]))[0].NetworkSettings.Ports['5432/tcp'][0].HostPort;
  fs.writeFileSync(path.join(privateRoot, 'access.json'), JSON.stringify(config), { mode: 0o600 });
  for (let i = 0; i < 30; i++) {
    if (spawnSync('docker', ['exec', container, 'pg_isready', '-U', 'fixture']).status === 0) break;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  run('docker', ['exec', container, 'createdb', '-U', 'fixture', databases[1]]);
  for (const [i, database] of databases.entries()) command(config, database, ['exec', 'prisma', 'migrate', 'deploy'], `migration-${i}.log`);
  const client = await connect(config, databases[0]);
  try {
    const before = await client.query('SELECT count(*)::int AS count FROM "ExamWorkspace"');
    if (before.rows[0].count !== 0) throw new Error('Journey database must be empty');
    for (const account of config.accounts) {
      await client.query('INSERT INTO "User" (id,email,"passwordHash","updatedAt") VALUES ($1,$2,$3,NOW())', [account.id, account.email, account.hash]);
    }
    fs.writeFileSync(path.join(out, 'empty-baseline.json'), JSON.stringify({
      database: databases[0], workspaces: 0, accounts: config.accounts.map(x => ({ id: x.id, role: 'personal owner', scenario: x.role })),
      counts: (await client.query('SELECT (SELECT count(*) FROM "Subject")::int AS subjects, (SELECT count(*) FROM "StudyTask")::int AS tasks, (SELECT count(*) FROM "StudySession")::int AS sessions, (SELECT count(*) FROM "StagePlan")::int AS stages')).rows,
      migrations: (await client.query('SELECT count(*)::int AS count FROM _prisma_migrations WHERE finished_at IS NOT NULL')).rows,
    }, null, 2));
  } finally { await client.end(); }
  console.log(JSON.stringify({ provisioned: container, port: config.port, databases, accounts: config.accounts.length }));
}
async function main() {
  const mode = process.argv[2];
  if (mode === 'provision') return provision();
  const config = readPrivate();
  if (mode === 'refresh') return command(config, databases[0], ['dev:test:refresh', '--', '--slot', '1', '--note', 'v1.3 current-source local acceptance 20261005', '--json'], 'refresh.log');
  if (mode === 'merge-runtime') {
    process.env.AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB = '1';
    return command(config, databases[1], ['ops:v13:subject-merge:runtime:selftest'], 'merge-runtime.log');
  }
  if (mode === 'merge-extra') {
    process.env.TSX_TSCONFIG_PATH='apps/web/tsconfig.json';
    return command(config, databases[1], ['exec','tsx','output/playwright/v13-local-acceptance-20261005/merge-regressions.ts'], 'merge-regressions.log');
  }
  if (mode === 'merge-browser-fixture') {
    process.env.TSX_TSCONFIG_PATH='apps/web/tsconfig.json';
    return command(config, databases[0], ['exec','tsx','output/playwright/v13-local-acceptance-20261005/merge-browser-fixture.ts'], 'merge-browser-fixture.log');
  }
  if (mode === 'merge-browser-assert') {
    process.env.TSX_TSCONFIG_PATH='apps/web/tsconfig.json';
    return command(config, databases[0], ['exec','tsx','output/playwright/v13-local-acceptance-20261005/merge-browser-assert.ts',process.argv[3]], 'merge-browser-assert.log');
  }
  if (mode === 'legacy-fixture') {
    process.env.TSX_TSCONFIG_PATH='apps/web/tsconfig.json';
    return command(config, databases[0], ['exec','tsx','output/playwright/v13-local-acceptance-20261005/legacy-fixture.ts'], 'legacy-fixture.log');
  }
  if (mode === 'query') {
    const client = await connect(config, databases[0]);
    try { const result=await client.query(fs.readFileSync(0, 'utf8')); console.log(JSON.stringify(Array.isArray(result)?result.map(x=>x.rows):result.rows, null, 2)); }
    finally { await client.end(); }
    return;
  }
  throw new Error('Expected provision, refresh, merge-runtime, query');
}
if (require.main === module) main().catch(error => { console.error(error.message.replace(/postgres(?:ql)?:\/\/\S+/g, '[REDACTED_DATABASE_URL]')); process.exitCode = 1; });
module.exports = { readPrivate, environment, connect, databases, out, root };
