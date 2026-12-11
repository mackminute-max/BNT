import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const profile = join(project, '.local-user');
const port = process.argv[2] ?? '43743';
mkdirSync(profile, { recursive: true });
const child = spawn(process.execPath, ['seam/supervisor.mjs', '--host-port', port, '--shell-check'], {
  cwd: project, windowsHide: true,
  env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile, BNT_DESKTOP_LOG: '' },
});
let stdout = '', stderr = '';
child.stdout.setEncoding('utf8').on('data', text => { stdout += text; process.stdout.write(text); });
child.stderr.setEncoding('utf8').on('data', text => { stderr += text; process.stderr.write(text); });
const done = new Promise(resolve => child.once('close', resolve));

try {
  const limit = Date.now() + 120000;
  while (!stdout.includes('Stable stand-in ready')) {
    assert.ok(Date.now() < limit && child.exitCode === null, 'The stand-in did not start');
    await wait(100);
  }
  const original = Number(stdout.match(/Management companion PID (\d+)/)?.[1]);
  assert.ok(original > 0);
  process.kill(original);
  while (child.exitCode === null) {
    assert.ok(Date.now() < limit, 'The lifecycle test did not exit');
    await wait(100);
  }
  assert.equal(await done, 0);
  assert.match(stdout, /error panel visible:/);
  assert.match(stdout, /Management companion recovered/);
  assert.equal([...stdout.matchAll(/Race cycle complete/g)].length, 2);
  assert.doesNotMatch(stdout + stderr, /SCRIPT ERROR|freed instance|lambda capture|ObjectDB|RID.*leak|shader.cache/i);
  const pids = [...stdout.matchAll(/(?:Management companion PID |Godot shell PID |race companion PID )(\d+)/g)]
    .map(match => Number(match[1]));
  assert.equal(pids.length, 5);
  for (const pid of pids) assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
  console.log('PASS management crash, in-game error, restart, two race cycles and shutdown');
} finally {
  if (child.exitCode === null) child.kill();
  await done;
}
