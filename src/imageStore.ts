// 生成图持久化：大图（b64 data URL 可达数 MB）存 IndexedDB，
// localStorage 只存 idb:// 标记，避免 5MB 限额静默丢图。
import type { Character } from './types';

export const IDB_PREFIX = 'idb://generated/';
export const idbMarker = (charId: string) => `${IDB_PREFIX}${charId}`;
export const isIdbMarker = (v?: string) => !!v && v.startsWith(IDB_PREFIX);
export const isDataImage = (v?: string) => !!v && v.startsWith('data:image/');
export const isGeneratedImage = (v?: string) =>
  !!v && (/^(https?:|data:image\/|blob:)/.test(v) || isIdbMarker(v));

/** 写入 localStorage 前把生成大图替换为标记；其余字段原样。 */
export function stripImagesForStorage(chars: Character[]): Character[] {
  return chars.map(c => {
    if (isDataImage(c.imageUrl) || c.imageUrl?.startsWith('blob:'))
      return { ...c, imageUrl: idbMarker(c.id) };
    return c;
  });
}

const DB_NAME = 'actor-studio-images';
const STORE = 'generated';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('当前浏览器不支持 IndexedDB')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('打开 IndexedDB 失败'));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(db => new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB 操作失败'));
    t.oncomplete = () => db.close();
    t.onerror = () => { db.close(); reject(t.error || new Error('IndexedDB 事务失败')); };
  }));
}

/** 保存生成图（data URL 或 http URL 字符串），返回标记。失败抛错，绝不静默。 */
export async function saveGeneratedImage(charId: string, url: string): Promise<string> {
  await tx('readwrite', s => s.put(url, charId));
  return idbMarker(charId);
}

export async function loadGeneratedImage(charId: string): Promise<string | undefined> {
  const v = await tx<string | undefined>('readonly', s => s.get(charId) as IDBRequest<string | undefined>);
  return typeof v === 'string' && v ? v : undefined;
}

export async function deleteGeneratedImage(charId: string): Promise<void> {
  await tx('readwrite', s => s.delete(charId));
}

/** 清空本机全部生成图（退出登录/删除账号时防下一账号串数据）。失败抛错，不静默。 */
export async function clearGeneratedImages(): Promise<void> {
  await tx('readwrite', s => s.clear());
}
