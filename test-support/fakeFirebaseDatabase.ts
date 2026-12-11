/**
 * 테스트 전용 가짜 Firebase Realtime Database.
 * `vite build --mode fakefb` 일 때만 'firebase/database' 대신 연결됩니다 (실제 배포에는 포함되지 않음).
 * 같은 브라우저의 여러 탭(공용 화면 + 폰 2대)이 localStorage + BroadcastChannel로 실시간 동기화됩니다.
 */
type Listener = { path: string; cb: (snap: { val: () => unknown; exists: () => boolean }) => void };

const PREFIX = '__fakefb__:';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fakefb') : null;
const listeners = new Set<Listener>();

// 실제 Firebase처럼 경로마다 따로 저장 (여러 탭이 동시에 써도 서로 덮어쓰지 않게)
function parts(path: string) {
  return path.split('/').filter(Boolean);
}
function norm(path: string) {
  return parts(path).join('/');
}
function keyOf(path: string) {
  return PREFIX + norm(path);
}
// 탭 간 localStorage 반영이 늦을 수 있어, 변경 내용을 메시지로 받아 메모리에 먼저 반영
const mem = new Map<string, string | null>();
let pendingChanges: [string, string | null][] = [];
function putRaw(k: string, raw: string | null) {
  mem.set(k, raw);
  pendingChanges.push([k, raw]);
  if (raw === null) localStorage.removeItem(PREFIX + k);
  else localStorage.setItem(PREFIX + k, raw);
}
function allPaths(): string[] {
  const out = new Set<string>();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) out.add(k.slice(PREFIX.length));
  }
  for (const [k, v] of mem) {
    if (v === null) out.delete(k);
    else out.add(k);
  }
  return [...out];
}
function readKey(path: string): unknown {
  const k = norm(path);
  const raw = mem.has(k) ? mem.get(k)! : localStorage.getItem(PREFIX + k);
  return raw === null || raw === undefined ? undefined : JSON.parse(raw);
}
function navigate(v: any, rel: string[]): unknown {
  let cur = v;
  for (const p of rel) {
    if (cur == null || typeof cur !== 'object') return null;
    cur = cur[p];
  }
  return cur === undefined ? null : cur;
}
function setIn(obj: any, rel: string[], value: unknown) {
  let cur = obj;
  for (let i = 0; i < rel.length - 1; i++) {
    if (cur[rel[i]] == null || typeof cur[rel[i]] !== 'object') cur[rel[i]] = {};
    cur = cur[rel[i]];
  }
  if (value === null || value === undefined) delete cur[rel[rel.length - 1]];
  else cur[rel[rel.length - 1]] = value;
}
function getAt(_tree: unknown, path: string): unknown {
  if (path === '.info/connected') return true;
  const ps = parts(path);
  for (let i = 0; i <= ps.length; i++) {
    const anc = ps.slice(0, i).join('/');
    if (i > 0) {
      const v = readKey(anc);
      if (v !== undefined) return navigate(v, ps.slice(i));
    }
  }
  const base = norm(path);
  const obj: any = {};
  let found = false;
  for (const k of allPaths()) {
    if (base === '' || k.startsWith(base + '/')) {
      setIn(obj, parts(base === '' ? k : k.slice(base.length + 1)), readKey(k));
      found = true;
    }
  }
  return found ? obj : null;
}
function writeAt(path: string, value: unknown) {
  const ps = parts(path);
  const clean = value === undefined ? null : JSON.parse(JSON.stringify(value));
  for (let i = 1; i < ps.length; i++) {
    const anc = ps.slice(0, i).join('/');
    const v = readKey(anc);
    if (v !== undefined) {
      const obj: any = v && typeof v === 'object' ? v : {};
      setIn(obj, ps.slice(i), clean);
      putRaw(anc, JSON.stringify(obj));
      return;
    }
  }
  const base = norm(path);
  for (const k of allPaths()) if (k.startsWith(base + '/')) putRaw(k, null);
  putRaw(base, clean === null ? null : JSON.stringify(clean));
}
function readTree(): Record<string, unknown> {
  return {};
}
function related(a: string, b: string) {
  const x = parts(a).join('/');
  const y = parts(b).join('/');
  return x === y || x.startsWith(y + '/') || y.startsWith(x + '/');
}
function snap(v: unknown) {
  return { val: () => (v === undefined ? null : v), exists: () => v !== null && v !== undefined };
}
function notify(changedPath: string) {
  const tree = readTree();
  for (const l of [...listeners]) {
    if (related(l.path, changedPath)) l.cb(snap(getAt(tree, l.path)));
  }
}
channel?.addEventListener('message', (e) => {
  const { path, changes } = e.data as { path: string; changes: [string, string | null][] };
  for (const [k, raw] of changes) mem.set(k, raw);
  notify(path);
});
function flush(path: string) {
  const changes = pendingChanges;
  pendingChanges = [];
  setTimeout(() => notify(path), 0);
  channel?.postMessage({ path, changes });
}

export type Database = { __fake: true };
export type Unsubscribe = () => void;
export function getDatabase(): Database {
  return { __fake: true };
}
export function goOffline() {}
export function goOnline() {}
export function ref(_db: Database, path: string) {
  return { path };
}
export async function get(r: { path: string }) {
  return snap(getAt(readTree(), r.path));
}
export async function set(r: { path: string }, value: unknown) {
  writeAt(r.path, value);
  flush(r.path);
}
export async function update(r: { path: string }, values: Record<string, unknown>) {
  for (const [k, v] of Object.entries(values)) writeAt(`${r.path}/${k}`, v);
  flush(r.path);
}
export function onValue(r: { path: string }, cb: Listener['cb']): Unsubscribe {
  const l = { path: r.path, cb };
  listeners.add(l);
  setTimeout(() => cb(snap(getAt(readTree(), r.path))), 0);
  return () => listeners.delete(l);
}
export async function runTransaction(r: { path: string }, fn: (value: unknown) => unknown) {
  const prev = getAt(readTree(), r.path);
  const next = fn(prev);
  if (next === undefined) return { committed: false, snapshot: snap(prev) };
  await set(r, next);
  return { committed: true, snapshot: snap(next) };
}
export function onDisconnect() {
  return { update: async () => undefined, set: async () => undefined, remove: async () => undefined, cancel: async () => undefined };
}
export function serverTimestamp() {
  return Date.now();
}

// 테스트에서는 한 브라우저 안에 공용 화면·폰 탭이 함께 있으므로, 방 접속 세션은 탭별(sessionStorage)로 분리
(() => {
  const SESSION_KEYS = new Set(['hdp_multiplayer_session_v2', 'hdp_player_profile_v1']);
  const proto = Storage.prototype;
  const origGet = proto.getItem;
  const origSet = proto.setItem;
  const origRemove = proto.removeItem;
  proto.getItem = function (k: string) {
    if (this === window.localStorage && SESSION_KEYS.has(k)) return origGet.call(window.sessionStorage, k);
    return origGet.call(this, k);
  };
  proto.setItem = function (k: string, v: string) {
    if (this === window.localStorage && SESSION_KEYS.has(k)) return origSet.call(window.sessionStorage, k, v);
    return origSet.call(this, k, v);
  };
  proto.removeItem = function (k: string) {
    if (this === window.localStorage && SESSION_KEYS.has(k)) return origRemove.call(window.sessionStorage, k);
    return origRemove.call(this, k);
  };
})();
