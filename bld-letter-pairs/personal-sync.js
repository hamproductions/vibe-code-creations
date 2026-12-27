// client/personal-sync/stored.ts
function fromText(text) {
  try {
    const value = JSON.parse(text);
    if (value !== null && typeof value === "object" || JSON.stringify(value) === text)
      return { value };
  } catch {
    return { text };
  }
  return { text };
}
var toText = (content) => {
  const { text, value } = content;
  return text ?? JSON.stringify(value);
};
function markIn({ mark }, isReadable = () => true, prepare = () => {
  return;
}) {
  return {
    check: () => localStorage.getItem(mark) !== null && isReadable(),
    mark: () => {
      prepare();
      localStorage.setItem(mark, "1");
    }
  };
}
function entryCollection(options) {
  const { includes, live = false, every, rules = {}, titles = {}, storage } = options;
  const read = (key) => {
    const text = includes(key) ? storage.get(key) : null;
    return text === null ? undefined : fromText(text);
  };
  const keys = () => storage.keys().filter(includes);
  return {
    live,
    every,
    unreported: markIn(options),
    ids: async () => keys(),
    entries: async () => keys().map((key) => [key, read(key)]),
    read: async (key) => read(key),
    async replace(key, decide) {
      if (!includes(key))
        return;
      const decision = decide(read(key));
      if (!decision)
        return;
      storage.set(key, "remove" in decision ? null : toText(decision.write));
      await storage.settled?.();
    },
    rule: (key) => {
      const rule = rules[key];
      return rule && ((path) => path[0] === "value" ? rule(path.slice(1)) : undefined);
    },
    title: (key) => titles[key]
  };
}

// client/personal-sync/browser.ts
var TABLES = ["known", "staged", "queue", "meta"];
var finished = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
function indexedDbStore(name) {
  let opening;
  const open = () => {
    opening ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        for (const table of TABLES)
          request.result.createObjectStore(table);
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        request.result.onclose = () => {
          opening = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        opening = undefined;
        reject(request.error);
      };
    });
    return opening;
  };
  return {
    async get(table, key) {
      return finished((await open()).transaction(table).objectStore(table).get(key));
    },
    async list(table, prefix = "") {
      const records = (await open()).transaction(table).objectStore(table);
      const range = prefix ? IDBKeyRange.bound(prefix, `${prefix}￿`) : undefined;
      const [keys, values] = await Promise.all([finished(records.getAllKeys(range)), finished(records.getAll(range))]);
      return keys.map((key, index) => [String(key), values[index]]);
    },
    async write(changes) {
      if (!changes.length)
        return;
      const transaction = (await open()).transaction(TABLES, "readwrite");
      const done = new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
      });
      for (const { table, key, value, when } of changes) {
        const entries = transaction.objectStore(table);
        const apply = () => {
          if (value === undefined)
            entries.delete(key);
          else
            entries.put(value, key);
        };
        if (when === undefined)
          apply();
        else {
          const current = entries.get(key);
          current.onsuccess = () => {
            if ((current.result?.mark ?? null) === when)
              apply();
          };
        }
      }
      await done;
    }
  };
}
function browserPlatform(app, token, server = "") {
  return {
    store: indexedDbStore(`personal-sync:${app}`),
    async send(action, body) {
      const bearer = token?.();
      const response = await fetch(`${server}/api/personal/sync/${app}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...bearer ? { authorization: `Bearer ${bearer}` } : {} },
        credentials: bearer ? "omit" : "same-origin",
        body: JSON.stringify(body)
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    },
    now: () => Date.now(),
    newId: () => Array.from(crypto.getRandomValues(new Uint32Array(3)), (part) => part.toString(36)).join(""),
    later(milliseconds, task) {
      const timer = setTimeout(task, milliseconds);
      return () => clearTimeout(timer);
    },
    onWake(task) {
      window.addEventListener("online", task);
      document.addEventListener("visibilitychange", task);
      return () => {
        window.removeEventListener("online", task);
        document.removeEventListener("visibilitychange", task);
      };
    },
    async openWindow(task) {
      const name = `personal-open:${app}`;
      if (!navigator.locks)
        return task(true);
      const wasOnly = await navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
        if (lock)
          await task(true);
        return lock !== null;
      });
      if (!wasOnly)
        await task(false);
      await new Promise((opened, failed) => {
        navigator.locks.request(name, { mode: "shared" }, () => {
          opened();
          return new Promise(() => {
            return;
          });
        }).catch(failed);
      });
    },
    async alone(task) {
      if (!navigator.locks) {
        await task();
        return true;
      }
      return navigator.locks.request(`personal-sync:${app}`, { ifAvailable: true }, async (lock) => {
        if (!lock)
          return false;
        await task();
        return true;
      });
    }
  };
}
var put = (key, text) => {
  if (text === null)
    localStorage.removeItem(key);
  else
    localStorage.setItem(key, text);
};
var quietStorage = { keys: () => Object.keys(localStorage), get: (key) => localStorage.getItem(key), set: put };
var liveStorage = {
  ...quietStorage,
  set(key, text) {
    put(key, text);
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: text, storageArea: localStorage }));
  }
};
var localStorageCollection = (options) => entryCollection({ ...options, mark: `personal-sync:${options.mark}`, storage: options.live ? liveStorage : quietStorage });
// client/personal-sync/merge.ts
function stableJson(value) {
  if (Array.isArray(value))
    return `[${value.map((entry) => stableJson(entry ?? null)).join(",")}]`;
  if (value && typeof value === "object") {
    const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}
function byteLength(text) {
  let bytes = text.length;
  for (let index = 0;index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code > 127)
      bytes += code > 2047 && (code < 55296 || code > 57343) ? 2 : 1;
  }
  return bytes;
}
function hashOf(value) {
  const text = stableJson(value);
  let high = 3735928559;
  let low = 1103547991;
  for (let index = 0;index < text.length; index++) {
    const code = text.charCodeAt(index);
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  high = Math.imul(high ^ high >>> 16, 2246822507) ^ Math.imul(low ^ low >>> 13, 3266489909);
  low = Math.imul(low ^ low >>> 16, 2246822507) ^ Math.imul(high ^ high >>> 13, 3266489909);
  return `${text.length.toString(36)}-${(high >>> 0).toString(36)}-${(low >>> 0).toString(36)}`;
}
var same = (left, right) => left === right || left !== undefined && right !== undefined && stableJson(left) === stableJson(right);
var at = (fields, key) => fields && Object.hasOwn(fields, key) ? fields[key] : undefined;
var isFields = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
function identify(entries) {
  for (const key of ["id", "key"]) {
    const ids = entries.map((entry) => isFields(entry) ? entry[key] : undefined);
    if (ids.every((id) => typeof id === "string" || typeof id === "number"))
      return ids.map(String);
  }
  return;
}
function mergeKeyed(order, base, mine, theirs, prefer, rule, path) {
  const entries = [];
  let dropped = false;
  for (const key of order) {
    const before = at(base, key);
    const left = at(mine, key);
    const right = at(theirs, key);
    if (left === undefined || right === undefined) {
      const kept = left ?? right;
      if (before !== undefined && same(before, kept))
        continue;
      entries.push([key, kept]);
      continue;
    }
    const merged = merge(before, left, right, prefer, rule, [...path, key]);
    dropped ||= merged.dropped;
    entries.push([key, merged.value]);
  }
  return { entries, dropped };
}
var unique = (values) => [...new Set(values)];
var byId = (ids, entries) => Object.fromEntries(ids.map((id, index) => [id, entries[index]]));
function mergeSet(base, mine, theirs) {
  const before = new Map((Array.isArray(base) ? base : []).map((entry) => [stableJson(entry), entry]));
  const left = new Map(mine.map((entry) => [stableJson(entry), entry]));
  const right = new Map(theirs.map((entry) => [stableJson(entry), entry]));
  return [...new Map([...left, ...right])].filter(([key]) => !before.has(key) || left.has(key) && right.has(key)).map(([, entry]) => entry);
}
function merge(base, mine, theirs, prefer, rule, path = []) {
  if (same(mine, theirs))
    return { value: mine, dropped: false };
  if (base !== undefined && same(base, mine))
    return { value: theirs, dropped: false };
  if (base !== undefined && same(base, theirs))
    return { value: mine, dropped: false };
  const chosen = rule?.(path);
  if (typeof chosen === "function") {
    const value = chosen(base, mine, theirs);
    return { value, dropped: !same(value, mine) };
  }
  if (chosen === "set" && Array.isArray(mine) && Array.isArray(theirs))
    return { value: mergeSet(base, mine, theirs), dropped: false };
  if (typeof mine === "number" && typeof theirs === "number") {
    if (chosen === "max")
      return { value: Math.max(mine, theirs), dropped: false };
    if (chosen === "min")
      return { value: Math.min(mine, theirs), dropped: false };
    if (chosen === "sum" && typeof base === "number")
      return { value: mine + theirs - base, dropped: false };
  }
  const [first, second] = prefer === "mine" ? [mine, theirs] : [theirs, mine];
  if (isFields(mine) && isFields(theirs)) {
    const { entries, dropped } = mergeKeyed(unique([...Object.keys(first), ...Object.keys(second)]), isFields(base) ? base : undefined, mine, theirs, prefer, rule, path);
    return { value: Object.fromEntries(entries), dropped };
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const mineIds = identify(mine);
    const theirIds = identify(theirs);
    const baseIds = Array.isArray(base) ? identify(base) : undefined;
    if (mineIds && theirIds && new Set(mineIds).size === mineIds.length && new Set(theirIds).size === theirIds.length) {
      const order = unique(prefer === "mine" ? [...mineIds, ...theirIds] : [...theirIds, ...mineIds]);
      const { entries, dropped } = mergeKeyed(order, baseIds && byId(baseIds, base), byId(mineIds, mine), byId(theirIds, theirs), prefer, rule, path);
      return { value: entries.map(([, entry]) => entry), dropped };
    }
  }
  return { value: first, dropped: prefer === "theirs" };
}

// client/personal-sync/records.ts
var keyOf = (collection, id) => `${collection}
${id}`;
var splitKey = (key) => {
  const cut = key.indexOf(`
`);
  return [key.slice(0, cut), key.slice(cut + 1)];
};
var ageOf = ({ origin, version }) => origin ?? version;
var agreed = (collection, version, content, keepBase = collection.keepBase !== false) => ({
  version,
  hash: hashOf(content),
  ...keepBase ? { base: content } : {}
});
var dequeue = (key, mark) => ({ table: "queue", key, value: undefined, when: mark });
async function parentStays(store, parent, parentKey) {
  const [, id] = splitKey(parentKey);
  const current = await parent.read(id);
  if (current === undefined)
    return false;
  if (!(await store.get("staged", parentKey))?.deleted)
    return true;
  return (await store.get("known", parentKey))?.hash !== hashOf(current);
}
async function settle(store, collections, key, atStart) {
  const staged = await store.get("staged", key);
  if (!staged)
    return "same";
  const known = await store.get("known", key);
  const queued = await store.get("queue", key);
  const [name, id] = splitKey(key);
  const collection = collections[name];
  const gone = { version: staged.version, hash: null };
  if (staged.deleted && collection.partOf && await parentStays(store, collections[collection.partOf], keyOf(collection.partOf, id))) {
    await store.write([{ table: "known", key, value: gone }, { table: "staged", key, value: undefined }]);
    return "unsent";
  }
  const stagedHash = staged.deleted ? null : hashOf(staged.content);
  let outcome = "same";
  const answer = await collection.replace(id, (current) => {
    const currentHash = current === undefined ? null : hashOf(current);
    if (currentHash === stagedHash) {
      outcome = "same";
      return;
    }
    const isNewer = known?.restored === true && known.version > ageOf(staged);
    if (current !== undefined && (isNewer || currentHash !== known?.hash)) {
      outcome = "unsent";
      return;
    }
    if (collection.live === false && !atStart) {
      outcome = "waiting";
      return;
    }
    outcome = "written";
    return staged.deleted ? { remove: true } : { write: staged.content };
  });
  if (answer === "not yet")
    return "waiting";
  if (outcome === "waiting" || outcome === "unsent")
    return outcome;
  await store.write([
    { table: "known", key, value: staged.deleted ? gone : agreed(collection, staged.version, staged.content) },
    { table: "staged", key, value: undefined },
    ...queued?.deleted ? [dequeue(key, queued.mark)] : []
  ]);
  return outcome;
}

// client/personal-sync/push.ts
var BATCH_BYTES = 1500000;
var BATCH_RECORDS = 200;
var RECORD_BYTES = 4000000;
var originOf = (known, staged) => known?.restored ? { origin: Math.max(known.version, staged ? ageOf(staged) : 0) } : {};
async function baseOf(ask, collection, known) {
  if (!known || known.base !== undefined || known.hash === null)
    return known?.base;
  const { records } = await ask("fetch", { collection, version: known.version });
  return records[0]?.content ?? undefined;
}
function prepareDeletion(key, queued, known, staged) {
  const [collection, id] = splitKey(key);
  const refuse = () => [];
  const isNewer = staged !== undefined && known?.restored === true && known.version > ageOf(staged);
  if (staged && !isNewer) {
    return { key, refuse, finish: () => [
      dequeue(key, queued.mark),
      ...staged.deleted ? [
        { table: "known", key, value: { version: staged.version, hash: null } },
        { table: "staged", key, value: undefined }
      ] : []
    ] };
  }
  return {
    key,
    refuse,
    change: { collection, id, base_version: staged?.version ?? known?.version, deleted: true, ...originOf(known, staged) },
    finish: (version) => [
      dequeue(key, queued.mark),
      { table: "known", key, value: { version, hash: null } },
      { table: "staged", key, value: undefined }
    ]
  };
}
async function prepare(store, collections, ask, now, key, queued) {
  const [name, id] = splitKey(key);
  const collection = collections[name];
  const known = await store.get("known", key);
  const staged = await store.get("staged", key);
  const mine = await collection.read(id);
  const drop = { key, finish: () => [dequeue(key, queued.mark)], refuse: () => [] };
  if (mine === undefined)
    return queued.deleted ? prepareDeletion(key, queued, known, staged) : drop;
  const hash = hashOf(mine);
  if (known?.hash === hash && !known.restored)
    return drop;
  const firstMeeting = !known || known.hash === null;
  const isNewer = staged !== undefined && known?.restored === true && known.version > ageOf(staged);
  if (known?.hash === hash && staged?.deleted && !isNewer) {
    const { restored: _restored, ...settled } = known;
    return { ...drop, finish: () => [{ table: "known", key, value: settled }, dequeue(key, queued.mark)] };
  }
  const title = collection.title?.(id, mine);
  const merged = staged && !staged.deleted && !isNewer ? merge(known?.hash === hash ? mine : await baseOf(ask, name, known), mine, staged.content, firstMeeting ? "theirs" : "mine", collection.rule?.(id)) : { value: mine, dropped: false };
  const isWhole = hashOf(merged.value) === hash;
  const isTheirs = staged !== undefined && !staged.deleted && hashOf(merged.value) === hashOf(staged.content);
  return {
    key,
    change: isTheirs ? undefined : { collection: name, id, base_version: staged?.version ?? known?.version, content: merged.value, title, ...originOf(known, staged) },
    aside: merged.dropped ? { collection: name, id, content: mine, aside: true, title } : undefined,
    finish: (version) => [
      { table: "known", key, value: { ...agreed(collection, version, mine, !isWhole || collection.keepBase !== false), sentAt: now } },
      { table: "staged", key, value: isWhole ? undefined : { version, deleted: false, content: merged.value } },
      dequeue(key, queued.mark)
    ],
    refuse: (reason) => [{ table: "queue", key, value: { ...queued, refused: reason }, when: queued.mark }]
  };
}
async function fetchContents(ask, wanted) {
  const found = [];
  const byCollection = new Map;
  for (const key of wanted) {
    const [collection, id] = splitKey(key);
    byCollection.set(collection, [...byCollection.get(collection) ?? [], id]);
  }
  for (const [collection, ids] of byCollection) {
    let rest = ids;
    while (rest.length) {
      const { records, later } = await ask("fetch", { collection, ids: rest.slice(0, 100) });
      found.push(...records);
      rest = [...later, ...rest.slice(100)];
    }
  }
  return found;
}
var stage = (records) => records.map(({ collection, id, version, origin, deleted, content }) => ({ table: "staged", key: keyOf(collection, id), value: { version, origin, deleted, content } }));
var sizeOf = (change) => change?.content === undefined ? 0 : byteLength(JSON.stringify(change.content));
async function pushQueue(store, collections, ask, now, urgent, onProgress) {
  const order = Object.keys(collections);
  const placeOf = (key) => order.indexOf(splitKey(key)[0]);
  const isEarly = async (key) => {
    const every = urgent ? undefined : collections[splitKey(key)[0]].every;
    const known = every === undefined ? undefined : await store.get("known", key);
    return every !== undefined && known !== undefined && !known.restored && now - (known.sentAt ?? 0) < every;
  };
  let done = 0;
  for (let round = 0;round < 6; round++) {
    const waiting = [];
    for (const [key, entry] of await store.list("queue")) {
      if (!entry.refused && placeOf(key) >= 0 && !await isEarly(key))
        waiting.push([key, entry]);
    }
    waiting.sort(([left], [right]) => placeOf(left) - placeOf(right));
    if (!waiting.length)
      return;
    let batch = [];
    let bytes = 0;
    const flush = async () => {
      const changes = batch.flatMap(({ aside, change }) => [aside, change].filter((entry) => entry !== undefined));
      const { results } = changes.length ? await ask("push", { changes }) : { results: [] };
      const conflicts = [];
      const writes = [];
      let index = 0;
      for (const prepared of batch) {
        if (prepared.aside)
          index += 1;
        const result = prepared.change ? results[index++] : undefined;
        if (result?.status === "refused")
          writes.push(...prepared.refuse(result.reason));
        else if (result?.status === "conflict") {
          conflicts.push(prepared.key);
          if (result.stored !== undefined)
            writes.push(...prepared.finish(result.stored));
        } else
          writes.push(...prepared.finish(result?.version ?? (await store.get("staged", prepared.key))?.version ?? 0));
      }
      await store.write(writes);
      if (conflicts.length)
        await store.write(stage(await fetchContents(ask, conflicts)));
      done += batch.length - conflicts.length;
      onProgress(done, done + Math.max(0, waiting.length - done));
      batch = [];
      bytes = 0;
    };
    for (const [key, queued] of waiting) {
      const prepared = await prepare(store, collections, ask, now, key, queued);
      const [size, asideSize] = [sizeOf(prepared.change), sizeOf(prepared.aside)];
      if (Math.max(size, asideSize) > RECORD_BYTES) {
        await store.write(prepared.refuse(`${splitKey(key)[1]} is too large to sync`));
        continue;
      }
      if (batch.length && (bytes + size + asideSize > BATCH_BYTES || batch.length >= BATCH_RECORDS))
        await flush();
      batch.push(prepared);
      bytes += size + asideSize;
    }
    if (batch.length)
      await flush();
  }
}

// client/personal-sync/index.ts
class Stopped extends Error {
  phase;
  constructor(phase, message) {
    super(message);
    this.phase = phase;
  }
}

class ServerReplaced extends Error {
  epoch;
  constructor(epoch) {
    super("The server keeps being replaced");
    this.epoch = epoch;
  }
}
var SOON = 2000;
var REGULARLY = 5 * 60000;
var DAY = 24 * 60 * 60000;
async function* everyRecord(collection) {
  if (collection.entries)
    return yield* await collection.entries();
  for (const id of await collection.ids()) {
    const content = await collection.read(id);
    if (content !== undefined)
      yield [id, content];
  }
}
var isFull = (error) => error instanceof Error && (error.name === "QuotaExceededError" || /quota/i.test(error.message));
function createSync({ collections, platform, backup, onApplied }) {
  const { store } = platform;
  const listeners = new Set;
  let status = { phase: "idle", done: 0, total: 0, waiting: 0, staged: 0, refused: 0 };
  let cancelTimer;
  let dueAt = Infinity;
  let failures = 0;
  let started = false;
  let running;
  let next;
  let wanted = { everything: false, urgent: false };
  let marks = Promise.resolve();
  const show = (next2) => {
    status = { ...status, ...next2 };
    for (const listener of listeners)
      listener();
  };
  async function ask(action, body) {
    const epoch = await store.get("meta", "epoch");
    let answer;
    try {
      answer = await platform.send(action, { ...body, epoch });
    } catch {
      throw new Stopped("offline", "The server cannot be reached");
    }
    if (answer.status === 401 || answer.status === 403)
      throw new Stopped("signed-out", "Sign in again to sync");
    if (answer.status !== 200) {
      const reason = answer.body?.error;
      throw new Stopped(answer.status >= 500 && answer.status !== 507 ? "offline" : "failed", reason ?? `The server answered ${answer.status}`);
    }
    if (!answer.body)
      throw new Stopped("offline", "The connection was cut off");
    const { reset, epoch: current } = answer.body;
    if (reset)
      throw new ServerReplaced(current ?? null);
    return answer.body;
  }
  const queueWrite = (key, deleted, when) => ({ table: "queue", key, value: { mark: platform.newId(), ...deleted ? { deleted } : {} }, ...when === undefined ? {} : { when } });
  function mark(collection, id, deleted) {
    marks = marks.then(() => store.write([queueWrite(keyOf(collection, id), deleted)])).catch(() => store.write([{ table: "meta", key: "compare", value: true }])).catch(() => {
      return;
    });
    schedule(SOON);
  }
  async function compare(everything = true) {
    if (everything)
      show({ phase: "checking", done: 0, total: 0 });
    const missing = [];
    let onDevice = 0;
    const compared = Object.entries(collections).filter(([, collection]) => everything || collection.unreported);
    for (const [name, collection] of compared) {
      const isIntact = collection.unreported?.check() ?? false;
      const wasCleared = !isIntact && await store.get("meta", `marked ${name}`) !== undefined;
      const known = new Map(await store.list("known", keyOf(name, "")));
      const writes = [];
      for await (const [id, content] of everyRecord(collection)) {
        const key = keyOf(name, id);
        onDevice += 1;
        const queued = await store.get("queue", key);
        const entry = known.get(key);
        if (entry && wasCleared)
          writes.push({ table: "known", key, value: undefined });
        const isChanged = wasCleared || entry?.restored || entry?.hash !== hashOf(content);
        if (queued ? queued.refused : isChanged)
          writes.push(queueWrite(key, undefined, queued?.mark ?? null));
        known.delete(key);
      }
      for (const [key, entry] of known) {
        if (entry.hash === null || (await store.get("queue", key))?.deleted || await store.get("staged", key))
          continue;
        if (isIntact)
          writes.push(queueWrite(key, true, null));
        else
          missing.push(key);
      }
      if (writes.length)
        await store.write(writes);
    }
    if (everything && !await store.get("meta", "connected")) {
      if (onDevice)
        await backup?.();
      await store.write([{ table: "meta", key: "connected", value: platform.now() }]);
    }
    if (missing.length) {
      const found = await fetchContents(ask, missing);
      await store.write([...missing.map((key) => ({ table: "known", key, value: undefined })), ...stage(found)]);
    }
    for (const [name, collection] of compared) {
      if (!collection.unreported || collection.unreported.check())
        continue;
      try {
        collection.unreported.mark();
        await store.write([{ table: "meta", key: `marked ${name}`, value: true }]);
      } catch (error) {
        if (!isFull(error))
          throw error;
        await store.write([{ table: "meta", key: `marked ${name}`, value: undefined }]);
      }
    }
    if (everything)
      await store.write([{ table: "meta", key: "compared", value: platform.now() }, { table: "meta", key: "compare", value: undefined }]);
  }
  async function hasData() {
    if (await store.get("meta", "synced") === undefined)
      return false;
    for (const [name, { unreported }] of Object.entries(collections)) {
      if (unreported && !unreported.check() && await store.get("meta", `marked ${name}`))
        return false;
    }
    return true;
  }
  async function settleAll(atStart) {
    const applied = new Map;
    let staged = 0;
    for (const [key] of await store.list("staged")) {
      const [name, id] = splitKey(key);
      if (!collections[name])
        continue;
      const outcome = await settle(store, collections, key, atStart);
      if (outcome === "written")
        applied.set(name, [...applied.get(name) ?? [], id]);
      if (outcome === "waiting")
        staged += 1;
      if (outcome === "unsent")
        await store.write([queueWrite(key, undefined, null)]);
    }
    show({ staged });
    for (const [name, ids] of applied)
      onApplied?.(name, ids);
  }
  async function forgetVersions(epoch) {
    const known = await store.list("known");
    const staged = await store.list("staged");
    await store.write([
      ...known.map(([key, entry]) => ({ table: "known", key, value: { ...entry, restored: true } })),
      ...known.filter(([, entry]) => entry.hash === null).map(([key]) => queueWrite(key, true, null)),
      ...staged.map(([key]) => ({ table: "staged", key, value: undefined })),
      { table: "meta", key: "positions", value: undefined },
      { table: "meta", key: "epoch", value: epoch },
      { table: "meta", key: "compare", value: true }
    ]);
  }
  async function pull() {
    let received = 0;
    for (;; ) {
      const saved = await store.get("meta", "positions");
      const positions = Object.fromEntries(Object.keys(collections).map((name) => [name, saved?.[name] ?? 0]));
      const page = await ask("pull", { positions, problem: status.refused ? `${status.refused} records refused` : undefined });
      const fresh = [];
      for (const record of page.records) {
        const key = keyOf(record.collection, record.id);
        const seen = Math.max((await store.get("known", key))?.version ?? 0, (await store.get("staged", key))?.version ?? 0);
        if (record.version > seen)
          fresh.push(record);
      }
      await store.write([
        ...stage(fresh),
        { table: "meta", key: "positions", value: { ...saved, ...page.positions } },
        ...page.epoch ? [{ table: "meta", key: "epoch", value: page.epoch }] : []
      ]);
      received += page.records.length;
      if (received)
        show({ phase: "receiving", done: received, total: received + page.left });
      await settleAll(false);
      if (page.left === 0)
        return;
    }
  }
  const push = (urgent) => pushQueue(store, collections, ask, platform.now(), urgent, (done, total) => show({ phase: "sending", done, total }));
  async function round(everything, urgent, replaced = 0) {
    await marks;
    try {
      await pass(everything, urgent);
    } catch (error) {
      if (!(error instanceof ServerReplaced) || replaced > 1)
        throw error;
      await forgetVersions(error.epoch);
      await round(true, urgent, replaced + 1);
    }
  }
  async function pass(everything, urgent) {
    const compared = await store.get("meta", "compared");
    if (everything || compared === undefined || platform.now() - compared > DAY || await store.get("meta", "compare"))
      await compare();
    else
      await compare(false);
    await push(urgent);
    await pull();
    await settleAll(false);
    await push(urgent);
  }
  async function report(phase, message) {
    const queue = await store.list("queue").catch(() => []);
    const refused = queue.filter(([, entry]) => entry.refused);
    show({
      phase,
      message: message ?? refused[0]?.[1].refused,
      done: 0,
      total: 0,
      waiting: queue.length - refused.length,
      refused: refused.length,
      lastSynced: await store.get("meta", "synced").catch(() => {
        return;
      })
    });
  }
  async function run(everything, urgent) {
    let entered = false;
    try {
      entered = await platform.alone(async () => {
        await round(everything, urgent);
        await store.write([{ table: "meta", key: "synced", value: platform.now() }]);
      });
      failures = 0;
      await report("idle");
      schedule(entered ? REGULARLY : SOON * 3);
    } catch (error) {
      failures += 1;
      const phase = error instanceof Stopped ? error.phase : isFull(error) ? "full" : "failed";
      const message = error instanceof Error ? error.message : String(error);
      await report(phase, phase === "full" ? "This browser has no space left. New progress is still sent to the server" : message);
      if (phase !== "signed-out")
        schedule(Math.min(5000 * 2 ** (failures - 1), REGULARLY * 2));
    }
  }
  function schedule(delay) {
    const at2 = platform.now() + delay;
    if (!started || at2 >= dueAt)
      return;
    cancelTimer?.();
    dueAt = at2;
    cancelTimer = platform.later(delay, () => {
      dueAt = Infinity;
      syncNow(false, false);
    });
  }
  function begin() {
    next = undefined;
    if (running)
      return running;
    const { everything, urgent } = wanted;
    wanted = { everything: false, urgent: false };
    running = run(everything, urgent).finally(() => {
      running = undefined;
    });
    return running;
  }
  async function syncNow(everything, urgent) {
    if (running && !everything && !urgent) {
      await running;
      return schedule(SOON);
    }
    wanted = { everything: wanted.everything || everything, urgent: wanted.urgent || urgent };
    if (!running)
      return begin();
    next ??= running.then(begin);
    return next;
  }
  const pause = (milliseconds, signal) => new Promise((resolve) => {
    const done = () => {
      stopTimer();
      stopWake();
      signal.removeEventListener("abort", done);
      resolve();
    };
    const stopTimer = platform.later(milliseconds, done);
    const stopWake = platform.onWake(done);
    signal.addEventListener("abort", done);
  });
  return {
    touch: (collection, id) => mark(collection, id),
    removed: (collection, id) => mark(collection, id, true),
    open: (download) => platform.openWindow(async (isOnly) => {
      const apply = async () => {
        if (isOnly)
          await settleAll(true).catch(() => {
            return;
          });
      };
      await apply();
      if (!download || await hasData().catch(() => true))
        return;
      await download();
      await apply();
    }),
    compareSoon() {
      marks = marks.then(() => store.write([{ table: "meta", key: "compare", value: true }])).catch(() => {
        return;
      });
      schedule(SOON);
    },
    start() {
      if (started)
        return () => {
          return;
        };
      started = true;
      const stop = platform.onWake(() => {
        syncNow(false, true);
      });
      syncNow(false, true);
      return () => {
        started = false;
        cancelTimer?.();
        dueAt = Infinity;
        stop();
      };
    },
    syncNow: () => syncNow(true, true),
    async firstSync(signal) {
      for (let attempt = 0;!signal.aborted; attempt++) {
        await syncNow(true, true);
        if (status.phase === "idle")
          return !signal.aborted;
        if (!signal.aborted)
          await pause(Math.min(2000 * 2 ** attempt, 30000), signal);
      }
      return false;
    },
    async adopt(name, records) {
      const collection = collections[name];
      let added = 0;
      for (const [id, content] of records) {
        await collection.replace(id, (current) => {
          const value = current === undefined ? content : merge(undefined, current, content, "mine", collection.rule?.(id)).value;
          if (current !== undefined && hashOf(value) === hashOf(current))
            return;
          added += 1;
          return { write: value };
        });
      }
      this.compareSoon();
      return added;
    },
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}

// client/personal-sync/pages.ts
var NOTE_STYLE = `
.ps-note{position:fixed;z-index:2147483647;left:50%;translate:-50% 0;bottom:calc(16px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:14px;box-sizing:border-box;max-width:calc(100vw - 32px);padding:10px 16px;border-radius:10px;background:#101114;color:#fff;box-shadow:0 0 0 1px #ffffff40;font:500 15px/1.4 system-ui,sans-serif}
.ps-note button{font:inherit;font-weight:700;min-height:44px;padding:0 12px;border:0;border-radius:8px;background:#fff;color:#101114;cursor:pointer}.ps-note button:focus-visible{outline:3px solid #fff;outline-offset:2px}`;
var FIRST_MOMENT = 1500;
var count = (value) => value.toLocaleString("en-US");
var WORDS = {
  en: {
    unsent: (n) => `, ${n} not sent yet`,
    sending: "Sending",
    receiving: "Receiving",
    progress: (done, total) => ` ${done} of ${total}`,
    checking: "Comparing with your account",
    offline: "Not connected",
    signedOut: "Signed out",
    failed: "The last sync did not finish",
    never: "Not synced yet",
    now: "just now",
    minutes: (n) => `${n} min ago`,
    synced: (when) => `Synced ${when}`,
    locale: "en-GB"
  },
  ja: {
    unsent: (n) => `、未送信 ${n}件`,
    sending: "送信中",
    receiving: "受信中",
    progress: (done, total) => ` ${done} / ${total}`,
    checking: "アカウントと照合中",
    offline: "接続なし",
    signedOut: "サインアウト済み",
    failed: "前回の同期が完了していません",
    never: "未同期",
    now: "たった今",
    minutes: (n) => `${n}分前`,
    synced: (when) => `同期済み（${when}）`,
    locale: "ja-JP"
  }
};
function describeSync({ phase, done, total, waiting, lastSynced, message }, now = Date.now(), language = "en") {
  const words = WORDS[language.startsWith("ja") ? "ja" : "en"];
  const unsent = waiting ? words.unsent(count(waiting)) : "";
  if (phase === "sending" || phase === "receiving")
    return `${words[phase]}${total ? words.progress(count(done), count(total)) : ""}`;
  if (phase === "checking")
    return words.checking;
  if (phase === "offline")
    return `${words.offline}${unsent}`;
  if (phase === "signed-out")
    return `${words.signedOut}${unsent}`;
  if (phase === "full" || phase === "failed")
    return message ?? words.failed;
  if (lastSynced === undefined)
    return words.never;
  const minutes = Math.floor((now - lastSynced) / 60000);
  const when = minutes < 1 ? words.now : minutes < 60 ? words.minutes(minutes) : new Date(lastSynced).toLocaleString(words.locale, { dateStyle: "medium", timeStyle: "short" });
  return `${words.synced(when)}${unsent}`;
}
async function readAll(app, collections) {
  const records = {};
  for (const [name, collection] of Object.entries(collections)) {
    if (collection.entries)
      records[name] = await collection.entries();
    else {
      records[name] = [];
      for (const id of await collection.ids())
        records[name].push([id, await collection.read(id)]);
    }
  }
  return { format: "personal-records", app, savedAt: new Date().toISOString(), records };
}
function showNote(text, action) {
  document.querySelector(".ps-note")?.remove();
  const note = document.createElement("div");
  note.className = "ps-note";
  note.setAttribute("role", "status");
  const style = document.createElement("style");
  style.textContent = NOTE_STYLE;
  note.append(style, text);
  if (action) {
    const button = document.createElement("button");
    button.textContent = action.label;
    button.addEventListener("click", action.run);
    note.append(button);
  }
  document.body.append(note);
  setTimeout(() => note.remove(), action ? 30000 : 6000);
}
function offerNewer() {
  const [text, label] = document.documentElement.lang.startsWith("ja") ? ["学習記録を受け取りました", "表示する"] : ["Your progress is here", "Show it"];
  showNote(text, { label, run: () => window.location.reload() });
}
async function openAtOnce(sync, start = () => sync.start(), isInUse = () => false) {
  let isHere = true;
  await sync.open(async () => {
    const waiting = new AbortController;
    const enough = setTimeout(() => waiting.abort(), FIRST_MOMENT);
    isHere = await Promise.race([
      sync.firstSync(waiting.signal),
      new Promise((resolve) => waiting.signal.addEventListener("abort", () => resolve(false)))
    ]);
    clearTimeout(enough);
  });
  start();
  if (isHere)
    return;
  let isTouched = false;
  const touched = () => {
    isTouched = true;
  };
  for (const kind of ["pointerdown", "keydown"])
    window.addEventListener(kind, touched, { once: true, capture: true });
  const stop = sync.subscribe(() => {
    const { phase, staged } = sync.getStatus();
    if (phase !== "idle")
      return;
    stop();
    if (!staged)
      return;
    if (isTouched || isInUse())
      offerNewer();
    else
      window.location.reload();
  });
}

// client/personal-sync/direct.ts
var SERVER = "https://personal.ham-san.net";
var LEFT = "personal-connect";
var RETRIED = "personal-retried";
var RETRY_AFTER = 60000;
var encode = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
var random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
function createDirect({ app, publicUrl, collections, onApplied, isInUse, offersNewer = false, server = SERVER }) {
  const flag = `personal-sync:${app}`;
  const store = indexedDbStore(flag);
  let token;
  const isMarked = (mark2) => {
    try {
      return localStorage.getItem(flag) === mark2;
    } catch {
      return false;
    }
  };
  const mark = (value) => {
    try {
      if (value)
        localStorage.setItem(flag, value);
      else
        localStorage.removeItem(flag);
    } catch {}
  };
  const isConnected = () => isMarked("on");
  const sync = createSync({
    collections,
    onApplied,
    platform: browserPlatform(app, () => token, server),
    backup: () => readAll(app, collections).then((saved) => indexedDbStore(`personal-before:${app}`).write([{ table: "meta", key: saved.savedAt, value: saved }])).catch(() => {
      return;
    })
  });
  async function connect(leave = (address) => window.location.assign(address), quiet = false) {
    mark("wanted");
    const left = { app, state: random(), verifier: random(), back: window.location.pathname + window.location.search + window.location.hash };
    const challenge = encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(left.verifier))));
    sessionStorage.setItem(LEFT, JSON.stringify(left));
    leave(`${server}/auth/app?${new URLSearchParams({ app, redirect_uri: publicUrl, code_challenge: challenge, state: left.state, ...quiet ? { quiet: "1" } : {} })}`);
  }
  async function mayRetry() {
    if (Date.now() - Number(sessionStorage.getItem(RETRIED) ?? 0) < RETRY_AFTER)
      return false;
    sessionStorage.setItem(RETRIED, String(Date.now()));
    return fetch(`${server}/auth/token`, { method: "POST", body: "{}", credentials: "omit", signal: AbortSignal.timeout(3000) }).then(() => true, () => false);
  }
  async function finish(answer) {
    const left = JSON.parse(sessionStorage.getItem(LEFT) ?? "null");
    sessionStorage.removeItem(LEFT);
    const isMine = left?.app === app && left.state === answer.get("state");
    const isElsewhere = isMine && new URL(left.back, window.location.href).pathname !== window.location.pathname;
    window.history.replaceState(null, "", isMine && !isElsewhere ? left.back : window.location.pathname);
    if (!isMine)
      return;
    const back = isElsewhere ? left.back : undefined;
    if (answer.has("error")) {
      mark();
      return back;
    }
    const response = await fetch(`${server}/auth/token`, {
      method: "POST",
      credentials: "omit",
      signal: AbortSignal.timeout(1e4),
      body: JSON.stringify({ code: answer.get("code"), code_verifier: left.verifier })
    });
    if (!response.ok)
      return back;
    token = (await response.json()).token;
    await store.write([{ table: "meta", key: "token", value: token }, { table: "meta", key: "compare", value: true }]);
    mark("on");
    return back;
  }
  const replace = (address) => window.location.replace(address);
  return {
    sync,
    isConnected,
    connect,
    async open(start = () => sync.start()) {
      const address = new URL(window.location.href);
      const answer = new URLSearchParams(address.hash.slice(1));
      if (answer.has("state") && (answer.has("code") || answer.has("error"))) {
        const back = await finish(answer).catch(() => {
          return;
        });
        if (back) {
          replace(back);
          return true;
        }
      } else if (address.searchParams.has("sync")) {
        address.searchParams.delete("sync");
        window.history.replaceState(null, "", address.pathname + address.search + address.hash);
        if (!isConnected())
          return connect(replace).then(() => true, () => false);
      }
      if (isMarked("wanted") && await mayRetry().catch(() => false))
        return connect(replace, true).then(() => true, () => false);
      if (!isConnected())
        return false;
      token ??= await store.get("meta", "token").catch(() => {
        return;
      });
      if (!token) {
        mark("wanted");
        return false;
      }
      sync.subscribe(() => {
        if (sync.getStatus().phase === "signed-out")
          mark();
      });
      await openAtOnce(sync, start, isInUse);
      let offered = 0;
      if (offersNewer)
        sync.subscribe(() => {
          const { phase, staged } = sync.getStatus();
          if (phase !== "idle" || staged === offered)
            return;
          offered = staged;
          if (staged)
            offerNewer();
        });
      return false;
    }
  };
}
export {
  localStorageCollection,
  describeSync,
  createDirect
};
