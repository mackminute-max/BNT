(() => {
  const marker = '__bntDesktopDigest';
  const owned = key => /^bnt[.-]/.test(key);
  const matches = name => name.startsWith('BNT-');
  const requested = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error('A career database is open in another window.'));
  });

  async function request(path, options) {
    const reply = await fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(30000), ...options });
    const value = await reply.json();
    if (!reply.ok) throw Error(value.error ?? 'The desktop save service did not respond.');
    return value;
  }

  async function readDatabase({ name }) {
    const db = await requested(indexedDB.open(name));
    try {
      const names = [...db.objectStoreNames];
      if (!names.length) return { name, version: db.version, stores: [] };
      const tx = db.transaction(names, 'readonly');
      return { name, version: db.version, stores: await Promise.all(names.map(async name => {
        const store = tx.objectStore(name);
        const indexes = [...store.indexNames].map(name => {
          const { keyPath, unique, multiEntry } = store.index(name);
          return { name, keyPath, unique, multiEntry };
        });
        const [keys, values] = await Promise.all([requested(store.getAllKeys()), requested(store.getAll())]);
        return { name, keyPath: store.keyPath, autoIncrement: store.autoIncrement,
          indexes, rows: keys.map((key, i) => [key, values[i]]) };
      })) };
    } finally {
      db.close();
    }
  }

  async function snapshot() {
    const catalog = (await indexedDB.databases()).filter(db => matches(db.name)).sort((a, b) =>
      a.name.localeCompare(b.name));
    const databases = await Promise.all(catalog.map(readDatabase));
    const local = Object.keys(localStorage).filter(owned).sort().map(key => [key, localStorage.getItem(key)]);
    return { local, databases };
  }

  // The bundled career stores contain JSON records and string keys. Fail visibly if
  // a future build introduces another record type so it never silently loses data.
  function serialize(payload) {
    return JSON.stringify(payload, function (key, value) {
      const original = this[key];
      if ((original !== null && typeof original === 'object' && !Array.isArray(original) &&
          Object.getPrototypeOf(original) !== Object.prototype) ||
          (typeof original === 'number' && !Number.isFinite(original)) ||
          ['undefined', 'bigint', 'function', 'symbol'].includes(typeof original)) {
        throw Error('The career contains a record type the desktop save cannot copy.');
      }
      return value;
    });
  }

  async function digest(text) {
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
      .map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function restore(payload) {
    for (const { name } of (await indexedDB.databases()).filter(db => matches(db.name))) {
      await requested(indexedDB.deleteDatabase(name));
    }
    for (const { name, version, stores } of payload.databases) {
      const open = indexedDB.open(name, version);
      open.onupgradeneeded = () => {
        for (const { name, keyPath, autoIncrement, indexes, rows } of stores) {
          const store = open.result.createObjectStore(name, { keyPath, autoIncrement });
          for (const { name, keyPath, unique, multiEntry } of indexes) {
            store.createIndex(name, keyPath, { unique, multiEntry });
          }
          for (const [key, value] of rows) {
            if (keyPath === null) store.put(value, key);
            else store.put(value);
          }
        }
      };
      (await requested(open)).close();
    }
    for (const key of Object.keys(localStorage).filter(owned)) localStorage.removeItem(key);
    for (const [key, value] of payload.local) localStorage.setItem(key, value);
  }

  let persisted = '';
  let pending = Promise.resolve();
  const hasCareer = payload => payload.databases.some(db => db.stores.some(store => store.rows.length)) ||
    payload.local.some(([key]) => /^bnt\.(career|session)/.test(key));

  async function write(body) {
    const value = await request('/save', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body });
    localStorage.setItem(marker, value.digest);
    persisted = body;
  }

  async function boot() {
    const file = await request('/save');
    const live = await snapshot();
    const body = serialize(live);
    const last = localStorage.getItem(marker);
    if (file.payload) {
      // A restore can span several database transactions. A durable marker forces
      // the same restore after an interruption before any game script can run.
      const interrupted = last === 'restoring';
      const previousCopy = !!last && await digest(body) === last;
      const emptyProfile = !hasCareer(live) && (!last || live.databases.length === 0);
      if (interrupted || emptyProfile || (previousCopy && last !== file.digest && !file.recovered)) {
        localStorage.setItem(marker, 'restoring');
        await restore(file.payload);
        localStorage.setItem(marker, file.digest);
        persisted = serialize(await snapshot());
        return file.recovered ? 'The desktop save was restored from a backup.' : '';
      }
      if (body === serialize(file.payload)) {
        localStorage.setItem(marker, file.digest);
        persisted = body;
      } else {
        await write(body);
      }
      return file.recovered ? 'A desktop backup was recovered. Your WebView save has been kept.' : '';
    }
    if (file.corrupt && !hasCareer(live)) {
      throw Error('The desktop save and its backups could not be read. Restore a known good save before retrying.');
    }
    // First run copies the existing WebView records to disk before the game opens.
    await write(body);
    return file.corrupt ? 'The desktop save was rebuilt from your WebView save.' : '';
  }

  function flush() {
    const save = pending.catch(() => {}).then(async () => {
      const body = serialize(await snapshot());
      if (persisted !== body) await write(body);
    });
    pending = save;
    return save;
  }

  window.__bntDesktopSave = { boot, flush };
})();
