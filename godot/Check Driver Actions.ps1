param([switch]$Replay)
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    $env:APPDATA = Join-Path $PSScriptRoot '.local-user'
    $env:LOCALAPPDATA = $env:APPDATA
    if ($Replay) {
        New-Item -ItemType Directory -Force -Path '.godot/driver-replay' | Out-Null
        @'
import { createRaceSession } from './bnt/src/arcade/headless.js';
import { readFileSync, writeFileSync } from 'node:fs';

for (const name of ['contacts', 'abilities', 'combat-lance', 'joust', 'arena', 'oval-finish', 'fittings', 'pause', 'practice']) {
  const session = createRaceSession();
  const frames = [];
  const input = readFileSync('./replays/' + name + '.jsonl', 'utf8').trim();
  for (const line of input.split(/\r?\n/)) {
    const replies = await session.handle(JSON.parse(line));
    for (const reply of replies) {
      if (reply.t === 'error') throw new Error(name + ': ' + JSON.stringify(reply));
      if (reply.t === 'raceReady' || (reply.t === 'frame' &&
        (reply.events.length || reply.step % 12 === 0 || reply.seq == null))) {
        frames.push(JSON.stringify(reply));
      }
    }
  }
  writeFileSync('.godot/driver-replay/' + name + '.jsonl', frames.join('\n') + '\n');
}
'@ | node --input-type=module
        if ($LASTEXITCODE -ne 0) { throw 'The companion could not replay the recorded inputs.' }
    }
    & '.\runtime\Godot_v4.7.2-stable_win64_console.exe' --headless --audio-driver Dummy --script res://driver_check.gd
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
