// 云端客户端：账号 / 角色同步 / 生成记录 / 图片上云 / 分享。
// 供应商 Key 只存本地浏览器，绝不发往本服务器。
import type { Character } from './types';

export interface CloudUser { id: string; email: string }
export interface Generation { id: string; char_id: string | null; kind: string; model: string; prompt: string; image_id: string | null; created_at: number }

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    ...init,
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok) throw new Error(String(data.error || `请求失败 HTTP ${res.status}`));
  return data as T;
}

export const cloudMe = () => api<{ user: CloudUser | null }>('/api/auth/me');
export const cloudRegister = (email: string, password: string) =>
  api<{ user: CloudUser }>('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) });
export const cloudLogin = (email: string, password: string) =>
  api<{ user: CloudUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const cloudLogout = () => api('/api/auth/logout', { method: 'POST', body: '{}' });
export const cloudListCharacters = () =>
  api<{ characters: (Character & { _shared?: boolean })[] }>('/api/characters');
export const cloudSyncCharacters = (characters: Character[]) =>
  api<{ saved: number }>('/api/characters/sync', { method: 'POST', body: JSON.stringify({ characters }) });
export const cloudDeleteCharacter = (id: string) =>
  api(`/api/characters/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const cloudShare = (id: string) =>
  api<{ shareToken: string; url: string }>(`/api/characters/${encodeURIComponent(id)}/share`, { method: 'POST', body: '{}' });
export const cloudUnshare = (id: string) =>
  api(`/api/characters/${encodeURIComponent(id)}/share`, { method: 'DELETE' });
export const cloudFetchShare = (token: string) =>
  api<{ character: Character }>(`/api/share/${encodeURIComponent(token)}`);
export const cloudGenerations = () =>
  api<{ generations: Generation[]; imageUsedBytes: number; imageQuotaBytes: number }>('/api/generations');
export const cloudRecordGeneration = (body: { charId: string; kind: string; model: string; prompt: string; dataUrl?: string }) =>
  api<{ id: string; image: { id: string; url: string; size: number } | null }>('/api/generations',
    { method: 'POST', body: JSON.stringify(body) });

/** 生成图上云前压缩：最长边 1920、JPEG 0.85，控制在单图 4MB 上限内。http 图先取回转 data。 */
export async function compressForCloud(url: string): Promise<string> {
  let src = url;
  if (/^https?:/.test(url)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`取回生成图失败 HTTP ${res.status}`);
    const blob = await res.blob();
    src = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('读取生成图失败'));
      r.readAsDataURL(blob);
    });
  }
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i); i.onerror = () => reject(new Error('生成图无法解码，不能上云'));
    i.src = src;
  });
  const scale = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  let out = canvas.toDataURL('image/jpeg', 0.85);
  if (out.length > 3.8 * 1024 * 1024) out = canvas.toDataURL('image/jpeg', 0.7);
  return out;
}
