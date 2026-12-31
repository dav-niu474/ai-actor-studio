// 云端客户端：账号 / 角色同步 / 生成记录 / 图片上云 / 分享。
// 供应商 Key 只存本地浏览器，绝不发往本服务器。
import type { Character } from './types';

export interface CloudUser { id: string; email: string }
export interface Generation { id: string; char_id: string | null; kind: string; model: string; prompt: string; image_id: string | null; created_at: number }
export interface AuthResult { user: CloudUser; recoveryCode?: string }
export interface MeResult {
  user: CloudUser | null;
  sessionExpiresAt?: string | number | null;
  limits?: Record<string, unknown> | null;
}

/** 带状态码的云端错误，App 据此区分 401 过期与其它失败。 */
export class CloudError extends Error {
  status?: number;
  kind: 'timeout' | 'offline' | 'network' | 'server' | 'http';
  constructor(message: string, kind: CloudError['kind'], status?: number) {
    super(message);
    this.name = 'CloudError';
    this.kind = kind;
    this.status = status;
  }
}
export const isAuthExpiredError = (e: unknown) => e instanceof CloudError && e.status === 401;

const TIMEOUT_MS = 20000;
// 这些接口本身的 401 是「凭据不对/未登录」，不是会话过期，不派发过期事件。
const NO_EXPIRE_EVENT = ['/api/auth/me', '/api/auth/register', '/api/auth/login', '/api/auth/reset'];

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: { 'content-type': 'application/json', ...(init?.headers || {}) },
      signal: controller.signal,
    });
  } catch (e) {
    if (timedOut)
      throw new CloudError('请求超时（超过 20 秒没有响应），请检查网络后重试。', 'timeout');
    if (typeof navigator !== 'undefined' && navigator.onLine === false)
      throw new CloudError('当前似乎已断网，请恢复网络连接后重试。', 'offline');
    const msg = e instanceof Error ? e.message : String(e);
    throw new CloudError(`网络连接失败，无法联系服务器，请检查网络后重试。（${msg}）`, 'network');
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok) {
    if (res.status === 401 && !NO_EXPIRE_EVENT.some(p => path.startsWith(p)) && typeof window !== 'undefined')
      window.dispatchEvent(new CustomEvent('actor-auth-expired', { detail: { path } }));
    const serverMsg = typeof data.error === 'string' ? data.error : '';
    if (res.status >= 500)
      throw new CloudError(serverMsg ? `服务器异常：${serverMsg}（HTTP ${res.status}），请稍后重试。`
        : `服务器异常（HTTP ${res.status}），请稍后重试。`, 'server', res.status);
    throw new CloudError(serverMsg || `请求失败（HTTP ${res.status}），请检查后重试。`, 'http', res.status);
  }
  return data as T;
}

export const cloudMe = () => api<MeResult>('/api/auth/me');
export const cloudRegister = (email: string, password: string) =>
  api<AuthResult>('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) });
export const cloudLogin = (email: string, password: string) =>
  api<{ user: CloudUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const cloudResetPassword = (email: string, recoveryCode: string, newPassword: string) =>
  api<AuthResult>('/api/auth/reset', { method: 'POST', body: JSON.stringify({ email, recoveryCode, newPassword }) });
export const cloudChangePassword = (currentPassword: string, newPassword: string) =>
  api('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
export const cloudRegenerateRecoveryCode = (password: string) =>
  api<{ recoveryCode: string }>('/api/auth/recovery-code', { method: 'POST', body: JSON.stringify({ password }) });
export const cloudLogout = () => api('/api/auth/logout', { method: 'POST', body: '{}' });
export const cloudLogoutAll = () => api('/api/auth/logout-all', { method: 'POST', body: '{}' });
export const cloudDeleteAccount = (password: string) =>
  api('/api/auth/delete-account', { method: 'POST', body: JSON.stringify({ password }) });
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
