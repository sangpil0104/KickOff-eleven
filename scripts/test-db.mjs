import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

await mkdir('.tools', { recursive: true });
if (!process.env.KICKOFF_DB_TEST_DIR) {
  const directory = await mkdtemp(resolve('.tools', 'database-check-'));
  const worker = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
    stdio: 'inherit', env: { ...process.env, KICKOFF_DB_TEST_DIR: directory },
  });
  // Native SQLite releases all Windows file handles when the worker exits.
  assert(directory.startsWith(resolve('.tools') + '\\') || directory.startsWith(resolve('.tools') + '/'));
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  process.exit(worker.status ?? 1);
}
await build({ entryPoints: ['lib/db.ts'], outfile: '.tools/db-test.mjs', bundle: true, platform: 'node', format: 'esm', packages: 'external' });
await build({ entryPoints: ['app/api/rooms/route.ts'], outfile: '.tools/route-test.mjs', bundle: true, platform: 'node', format: 'esm', packages: 'external' });
const { connectDatabase } = await import('../.tools/db-test.mjs');
const { POST } = await import('../.tools/route-test.mjs');
const temp = process.env.KICKOFF_DB_TEST_DIR;
const url = `file:${join(temp, 'rooms.db').replaceAll('\\', '/')}`;
let first, second, count = 0;
const pass = name => { count++; console.log(`PASS ${name}`); };
async function post(action, session, extra = {}) {
  const response = await POST(new Request('http://localhost/api/rooms', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.token}` } : {}) },
    body: JSON.stringify({ action, ...(session ? { id: session.id } : {}), ...extra }),
  }));
  return { status: response.status, data: await response.json() };
}
try {
  first = await connectDatabase({ url });
  globalThis.kickoffDatabase = Promise.resolve(first);
  const made = await post('create', null, { name: 'Persistence', title: 'DB verification' });
  assert.equal(made.status, 200);
  const host = made.data.session;
  second = await connectDatabase({ url });
  assert.equal((await second.prepare('SELECT * FROM rooms WHERE id=?').bind(host.id).first()).host_name, 'Persistence');
  pass('independent clients share rooms; cold initialization preserves existing data');

  const snapshot = { score: [2, 1], clock: 47, players: [] };
  await first.prepare('UPDATE rooms SET state=? WHERE id=?').bind(JSON.stringify(snapshot), host.id).run();
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { connectDatabase } from './.tools/db-test.mjs';
    const db = await connectDatabase({url: process.env.TEST_DATABASE_URL});
    const row = await db.prepare('SELECT state FROM rooms WHERE id=?').bind(process.env.TEST_ROOM_ID).first();
    if (JSON.parse(row.state).score[0] !== 2) process.exitCode = 1;
    await db.prepare('UPDATE rooms SET title=? WHERE id=?').bind('other process', process.env.TEST_ROOM_ID).run();
    db.client.close();
  `], { encoding: 'utf8', env: { ...process.env, TEST_DATABASE_URL: url, TEST_ROOM_ID: host.id } });
  assert.equal(child.status, 0, child.stderr);
  assert.equal((await first.prepare('SELECT title FROM rooms WHERE id=?').bind(host.id).first()).title, 'other process');
  pass('separate server process reads snapshots and writes shared state');

  first.client.close();
  first = await connectDatabase({ url });
  globalThis.kickoffDatabase = Promise.resolve(first);
  assert.deepEqual(JSON.parse((await first.prepare('SELECT state FROM rooms WHERE id=?').bind(host.id).first()).state), snapshot);
  pass('connection restart retains room and snapshot');

  await assert.rejects(first.batch([
    first.prepare('UPDATE rooms SET title=? WHERE id=?').bind('must roll back', host.id),
    first.prepare('INSERT INTO rooms (id) VALUES (?)').bind(host.id),
  ]));
  assert.equal((await second.prepare('SELECT title FROM rooms WHERE id=?').bind(host.id).first()).title, 'other process');
  pass('failed write batch rolls back all preceding changes');

  const joins = await Promise.all(Array.from({ length: 12 }, (_, i) => post('join', null, { id: host.id, name: `Guest ${i}` })));
  assert.equal(joins.filter(r => r.status === 200).length, 1);
  assert.equal(joins.filter(r => r.status === 409).length, 11);
  let guest = joins.find(r => r.status === 200).data.session;
  pass('twelve competing join requests admit exactly one guest');

  await post('club', host, { club: 'arsenal' });
  await post('club', guest, { club: 'bayern' });
  await Promise.all([post('ready', host), post('ready', guest)]);
  assert.equal((await first.prepare('SELECT status FROM rooms WHERE id=?').bind(host.id).first()).status, 'playing');
  pass('simultaneous readiness commits one playable match');

  // Pause a real route immediately after its authorization SELECT. Replace the
  // guest while that request is suspended, then let its original SQL continue.
  for (const [action, extra] of [['leave', {}], ['heartbeat', {}], ['club', { club: 'barcelona' }], ['ready', {}], ['signal', { answer: 'old answer' }], ['sync', { input: { seq: 999 } }]]) {
    await first.prepare("UPDATE rooms SET status='selecting',host_ready=0,guest_ready=0,host_club='arsenal',guest_club='bayern' WHERE id=?").bind(host.id).run();
    const client = first.client;
    const execute = client.execute.bind(client);
    let captured, resume;
    const capturedPromise = new Promise(resolve => { captured = resolve; });
    const resumePromise = new Promise(resolve => { resume = resolve; });
    let paused = false;
    client.execute = async statement => {
      const result = await execute(statement);
      if (!paused && statement.sql === 'SELECT * FROM rooms WHERE id=?') {
        paused = true;
        captured();
        await resumePromise;
      }
      return result;
    };
    const oldRequest = post(action, guest, extra);
    await capturedPromise;
    await post('leave', guest);
    guest = (await post('join', null, { id: host.id, name: 'Replacement' })).data.session;
    await post('club', guest, { club: 'man-city' });
    if (action === 'sync') await first.prepare("UPDATE rooms SET status='playing',state=? WHERE id=?").bind('{"newMatch":true}', host.id).run();
    const before = await second.prepare('SELECT * FROM rooms WHERE id=?').bind(host.id).first();
    resume();
    const response = await oldRequest;
    client.execute = execute;
    const after = await second.prepare('SELECT * FROM rooms WHERE id=?').bind(host.id).first();
    assert.deepEqual(after, before, `stale ${action} changed replacement guest`);
    if (action === 'sync') assert.equal(response.status, 403, 'departed guest must not receive replacement match data');
    pass(`delayed former guest ${action} cannot change replacement participant`);
  }

  for (const invalidUrl of ['', 'file:/tmp/rooms.db', ':memory:']) {
    const guarded = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import { database } from './.tools/db-test.mjs';
      try { await database(); process.exitCode = 1; }
      catch (error) { if (!error.message.includes('Vercel requires')) throw error; }
    `], { encoding: 'utf8', env: { ...process.env, VERCEL: '1', TURSO_DATABASE_URL: invalidUrl, TURSO_AUTH_TOKEN: '' } });
    assert.equal(guarded.status, 0, guarded.stderr);
  }
  pass('Vercel refuses missing credentials and non-shared local databases');
  console.log(`\n${count} database and concurrency checks passed.`);
} finally {
  delete globalThis.kickoffDatabase;
  first?.client.close();
  second?.client.close();
}
