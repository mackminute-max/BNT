import { createHash, randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const SAVE_LIMIT = 512 * 1024 * 1024;
const BACKUPS = 3;
const hash = text => createHash('sha256').update(text).digest('hex');

export function saveDirectory() {
  if (process.env.BNT_SAVE_DIR) return resolve(process.env.BNT_SAVE_DIR);
  if (!process.env.APPDATA) throw Error('APPDATA is unavailable. Set BNT_SAVE_DIR to a writable folder.');
  return join(process.env.APPDATA, 'BloodAndThunder',
    process.argv.includes('--autoplay') ? 'test-saves' : 'saves');
}

function validate(payload) {
  if (!payload || !Array.isArray(payload.local) || !Array.isArray(payload.databases) ||
      !payload.local.every(row => Array.isArray(row) && row.length === 2 &&
        row.every(value => typeof value === 'string') && /^bnt[.-]/.test(row[0])) ||
      !payload.databases.every(db => /^BNT-/.test(db?.name) && Number.isSafeInteger(db.version) &&
        db.version > 0 && Array.isArray(db.stores) && db.stores.every(store =>
          typeof store?.name === 'string' && Array.isArray(store.rows) && Array.isArray(store.indexes)))) {
    throw Error('The desktop save has an invalid structure.');
  }
}

function read(path) {
  try {
    const text = readFileSync(path, 'utf8');
    const record = JSON.parse(text);
    if (record.version !== 1 || record.digest !== hash(JSON.stringify(record.payload))) {
      throw Error('The desktop save checksum does not match.');
    }
    validate(record.payload);
    return { text, record };
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    if (error.code) throw error;
    return { corrupt: true };
  }
}

function atomic(path, text) {
  const temp = path + '.' + randomUUID() + '.tmp';
  try {
    const fd = openSync(temp, 'wx', 0o600);
    try {
      writeFileSync(fd, text);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

export function createSaveStore(directory) {
  const path = join(directory, 'management.json');
  const backup = i => join(directory, 'management.backup-' + i + '.json');

  function load() {
    const current = read(path);
    if (current?.record) return current.record;
    let corrupt = current?.corrupt;
    for (let i = 1; i <= BACKUPS; i++) {
      const previous = read(backup(i));
      corrupt ||= previous?.corrupt;
      if (previous?.record) {
        if (current?.corrupt) {
          atomic(join(directory, 'management.corrupt-' + randomUUID() + '.json'), readFileSync(path));
        }
        atomic(path, previous.text);
        return { ...previous.record, recovered: true };
      }
    }
    return { payload: null, corrupt: Boolean(corrupt) };
  }

  function write(payload) {
    validate(payload);
    const body = JSON.stringify(payload);
    const digest = hash(body);
    const current = read(path);
    if (current?.record?.digest === digest) return { digest };
    const text = '{"version":1,"digest":' + JSON.stringify(digest) + ',"payload":' + body + '}';
    if (Buffer.byteLength(text) > SAVE_LIMIT) throw Error('The desktop save exceeds the file size limit.');
    mkdirSync(directory, { recursive: true });
    if (current?.record) {
      for (let i = BACKUPS - 1; i >= 1; i--) {
        const previous = read(backup(i));
        if (previous?.record) atomic(backup(i + 1), previous.text);
      }
      atomic(backup(1), current.text);
    } else if (current?.corrupt) {
      atomic(join(directory, 'management.corrupt-' + randomUUID() + '.json'), readFileSync(path));
    }
    atomic(path, text);
    return { digest };
  }

  return { load, write };
}
