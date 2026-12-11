import { spawn } from 'node:child_process';
import { closeSync, existsSync, openSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const runtime = join(project, 'runtime', 'Godot_v4.7.2-stable_win64_console.exe');
const args = process.argv.slice(2);
const headless = args.includes('--shell-check');
const portIndex = args.indexOf('--host-port');
const port = portIndex < 0 ? 43740 : Number(args[portIndex + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid management host port.');
const origin = 'http://127.0.0.1:' + port;
const log = process.env.BNT_DESKTOP_LOG ? openSync(process.env.BNT_DESKTOP_LOG, 'a') : null;
const stdio = log === null ? ['ignore', 'inherit', 'inherit'] : ['ignore', log, log];
function note(...parts) {
  if (log === null) console.log(...parts);
  else writeSync(log, parts.join(' ') + '\n');
}
const env = { ...process.env, BNT_PROTOCOL_NODE: process.execPath };
const watchers = new Set();
const lifetime = createServer(socket => {
  watchers.add(socket);
  socket.on('error', () => {});
  socket.on('close', () => watchers.delete(socket));
});
let host, closing = false;

function start(command, args, ipc = false) {
  const child = spawn(command, args, { cwd: project, env, windowsHide: true,
    stdio: ipc ? [...stdio, 'ipc'] : stdio });
  const done = new Promise(resolve => {
    child.once('error', error => { note(error.message); resolve(1); });
    child.once('close', code => resolve(code ?? 1));
  });
  return { child, done };
}

async function stopHost() {
  if (!host) return;
  const { child, done } = host;
  if (child.exitCode === null && child.signalCode === null) child.kill();
  await done;
  host = null;
}

async function supervise() {
  const script = fileURLToPath(new URL('./companion.mjs', import.meta.url));
  while (!closing) {
    host = start(process.execPath, [script, '--host-port', String(port),
      ...(args.includes('--autoplay') ? ['--autoplay'] : [])], true);
    const { child } = host;
    note('Management companion PID', child.pid);
    let failures = 0;
    while (!closing && child.exitCode === null && child.signalCode === null && child.pid) {
      try {
        const reply = await fetch(origin + '/health', { signal: AbortSignal.timeout(1000) });
        if (!reply.ok || (await reply.json()).pid !== child.pid) throw Error('Unexpected management host.');
        failures = 0;
      } catch {
        if (++failures >= 4) {
          note('Management companion stopped responding. Restarting it.');
          // Leave the outage visible long enough for the shell to report it.
          break;
        }
      }
      await wait(500);
    }
    await stopHost();
    if (!closing) await wait(1250);
  }
}

try {
  if (!existsSync(runtime)) throw Error('The bundled Godot Windows runtime is missing.');
  const godotArgs = ['--path', project];
  if (!existsSync(join(project, '.godot', 'global_script_class_cache.cfg'))) {
    const imported = await start(runtime, [...godotArgs, '--headless', '--audio-driver', 'Dummy', '--import']).done;
    if (imported !== 0) throw Error('Godot could not import the desktop project.');
  }
  lifetime.listen(0, '127.0.0.1');
  await once(lifetime, 'listening');
  env.BNT_SHELL_WATCH_PORT = String(lifetime.address().port);
  const supervision = supervise();
  const shell = start(runtime, [...godotArgs, ...(headless ? ['--headless', '--audio-driver', 'Dummy'] : []),
    'res://shell.tscn', '--', '--shell-url=' + origin, '--shell-started=' + Date.now(),
    ...(args.includes('--autoplay') ? ['--seam-autoplay'] : []), ...(headless ? ['--shell-check'] : [])]);
  note('Godot shell PID', shell.child.pid);
  process.exitCode = await shell.done;
  closing = true;
  await supervision;
  note('Godot shell and management companion exited.');
} catch (error) {
  note(error.message);
  process.exitCode = 1;
} finally {
  closing = true;
  await stopHost();
  for (const socket of watchers) socket.destroy();
  lifetime.close();
  if (log !== null) closeSync(log);
}
