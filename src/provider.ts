// 模型供应商：GrooRoute 预设 + 自定义（OpenAI 兼容）
// 模型列表实时拉取 /models，绝不写死；用户勾选启用后才可用于生成。
import type { Settings } from './types';

export const GROOROUTE_BASE_URL = 'https://grooroute.com/v1';
export const GROOROUTE_SIGNUP_URL = 'https://grooroute.com/sign-up?aff=2OTo';

export const DEFAULT_SETTINGS: Settings = {
  provider: 'grooroute',
  baseUrl: GROOROUTE_BASE_URL,
  apiKey: '',
  model: '',
  imageModel: '',
  enabledModels: [],
  availableModels: [],
  modelsFetchedAt: 0,
};

/** 存量设置迁移：旧版无 provider 字段时按地址推断，已填模型视为已启用。 */
export function normalizeSettings(raw: Partial<Settings> | null | undefined): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  if (!raw?.provider) {
    s.provider = (raw?.baseUrl || '').includes('grooroute.com') ? 'grooroute' : (raw?.apiKey || raw?.baseUrl ? 'custom' : 'grooroute');
    if (s.provider === 'grooroute' && !raw?.apiKey) { s.baseUrl = GROOROUTE_BASE_URL; s.model = ''; s.imageModel = ''; }
  }
  // 首次访问/未配置过的空自定义不算存量配置：默认选中 GrooRoute 预设；
  // 已填地址、密钥或模型的自定义配置不覆盖。
  if (s.provider === 'custom' && !raw?.apiKey?.trim() && !raw?.baseUrl?.trim()
      && !raw?.model && !raw?.imageModel
      && !(raw?.enabledModels?.length) && !(raw?.availableModels?.length)) {
    s.provider = 'grooroute';
    s.baseUrl = GROOROUTE_BASE_URL;
  }
  if (s.provider === 'grooroute') s.baseUrl = GROOROUTE_BASE_URL;
  s.enabledModels = Array.isArray(s.enabledModels) ? [...new Set(s.enabledModels.filter(Boolean))] : [];
  s.availableModels = Array.isArray(s.availableModels) ? [...new Set(s.availableModels.filter(Boolean))] : [];
  for (const m of [s.model, s.imageModel])
    if (m && raw?.apiKey && !s.enabledModels.includes(m)) s.enabledModels.push(m);
  // 未勾选启用的模型不能被选中使用
  if (s.model && !s.enabledModels.includes(s.model)) s.model = '';
  if (s.imageModel && !s.enabledModels.includes(s.imageModel)) s.imageModel = '';
  return s;
}

export function providerLabel(s: Settings): string {
  return s.provider === 'grooroute' ? 'GrooRoute' : '自定义供应商';
}

export function apiBase(s: Settings): string {
  return (s.provider === 'grooroute' ? GROOROUTE_BASE_URL : s.baseUrl).replace(/\/+$/, '');
}

const IMAGE_HINT = /(image|dall|flux|sdxl|stable[-_ ]?diffusion|midjourney|imagen|seedream|qwen[-_ ]?image|gpt-image|wanx|kolors|recraft|ideogram)/i;
export type ModelKind = 'image' | 'text';
export function classifyModel(id: string): ModelKind {
  return IMAGE_HINT.test(id) ? 'image' : 'text';
}

/** 解析 OpenAI 兼容 /models 响应，返回模型 id 列表（去重保序）。 */
export function parseModels(json: unknown): string[] {
  const data = (json as { data?: unknown })?.data;
  if (!Array.isArray(data)) return [];
  const ids: string[] = [];
  for (const item of data) {
    const id = typeof item === 'string' ? item : (item as { id?: unknown })?.id;
    if (typeof id === 'string' && id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

type FetchFn = typeof fetch;

/** 实时拉取供应商最新模型列表；失败抛上游原文。 */
async function fetchOrExplain(url: string, init: RequestInit, fetchFn: FetchFn): Promise<Response> {
  try {
    return await fetchFn(url, { ...init, signal: AbortSignal.timeout(180000) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`请求没发到供应商（${url}）：${msg}。常见原因：网络不通、供应商地址不对，或浏览器跨域（CORS）拦截。`);
  }
}

export async function fetchModels(s: Settings, fetchFn: FetchFn = fetch): Promise<string[]> {
  const res = await fetchOrExplain(`${apiBase(s)}/models`, {
    headers: { Authorization: `Bearer ${s.apiKey}` },
  }, fetchFn);
  const text = await res.text();
  if (!res.ok) throw new Error(text || `HTTP ${res.status}`);
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error(text.slice(0, 400)); }
  const ids = parseModels(json);
  if (!ids.length) throw new Error(`供应商未返回可用模型。响应原文：${text.slice(0, 400)}`);
  return ids;
}

/** 勾选/取消启用；取消时同步清掉文本/图片选择，启用时自动补位空缺选择。 */
export function toggleEnabled(s: Settings, id: string, on: boolean): Settings {
  const enabledModels = on
    ? [...new Set([...s.enabledModels, id])]
    : s.enabledModels.filter(m => m !== id);
  const next: Settings = { ...s, enabledModels };
  if (!on) {
    if (next.model === id) next.model = enabledModels.find(m => classifyModel(m) === 'text') || '';
    if (next.imageModel === id) next.imageModel = enabledModels.find(m => classifyModel(m) === 'image') || '';
  } else {
    if (!next.model && classifyModel(id) === 'text') next.model = id;
    if (!next.imageModel && classifyModel(id) === 'image') next.imageModel = id;
  }
  return next;
}

async function postJson(s: Settings, path: string, body: unknown, fetchFn: FetchFn): Promise<unknown> {
  const res = await fetchOrExplain(`${apiBase(s)}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.apiKey}` },
    body: JSON.stringify(body),
  }, fetchFn);
  const text = await res.text();
  if (!res.ok) throw new Error(text || `HTTP ${res.status}`); // 上游原文透传（如额度 403）
  try { return JSON.parse(text); } catch { throw new Error(text.slice(0, 400)); }
}

/** 一句话配齐：走所选文本模型。 */
export async function chatComplete(s: Settings, system: string, user: string, fetchFn: FetchFn = fetch): Promise<string> {
  const json = await postJson(s, '/chat/completions', {
    model: s.model,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    response_format: { type: 'json_object' },
  }, fetchFn) as { choices?: { message?: { content?: string } }[] };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error(`供应商未返回内容。响应原文：${JSON.stringify(json).slice(0, 400)}`);
  return content;
}

/** 归一化供应商图片字段：b64 可能自带 data: 前缀，url 可能是协议相对/相对路径。 */
export function normalizeImageValue(v: unknown, base = ''): string {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (!s) return '';
  if (s.startsWith('data:image/')) return s;
  if (/^https?:\/\//.test(s)) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('/')) {
    try { return new URL(s, base || undefined).href; } catch { return s; }
  }
  // 裸 base64（长串且只含 b64 字符）
  if (s.length > 200 && /^[A-Za-z0-9+/=\s]+$/.test(s))
    return `data:image/png;base64,${s.replace(/\s/g, '')}`;
  return s;
}

/** 从各家 OpenAI 兼容返回里提取图片：data[].url/b64_json/image_url、output、result 等。 */
export function extractImageUrl(json: unknown, base = ''): string {
  const j = json as Record<string, unknown> | null;
  if (!j || typeof j !== 'object') return '';
  const candidates: unknown[] = [];
  const pushFrom = (o: unknown) => {
    if (!o || typeof o !== 'object') return;
    const r = o as Record<string, unknown>;
    candidates.push(r.url, r.b64_json, r.image_url, r.imageUrl, r.output_url, r.image);
    const iu = r.image_url as Record<string, unknown> | undefined;
    if (iu && typeof iu === 'object') candidates.push(iu.url);
  };
  if (Array.isArray(j.data)) j.data.forEach(pushFrom);
  else pushFrom(j.data);
  pushFrom(j);
  if (Array.isArray(j.output)) j.output.forEach(pushFrom);
  pushFrom(j.result);
  const choices = j.choices as { message?: { images?: unknown[]; content?: unknown } }[] | undefined;
  choices?.forEach(ch => {
    ch.message?.images?.forEach(pushFrom);
    if (typeof ch.message?.content === 'string') {
      const m = ch.message.content.match(/https?:\/\/[^\s"')]+/);
      if (m) candidates.push(m[0]);
    }
  });
  for (const c of candidates) {
    const url = normalizeImageValue(c, base);
    if (url) return url;
  }
  return '';
}

/** 生成定妆图：走所选图片模型，兼容 url / b64_json 等返回。 */
export async function generateImageUrl(s: Settings, prompt: string, fetchFn: FetchFn = fetch): Promise<string> {
  const json = await postJson(s, '/images/generations', {
    model: s.imageModel, prompt, n: 1, size: '1536x1024',
  }, fetchFn);
  const url = extractImageUrl(json, apiBase(s));
  if (!url) throw new Error(`供应商未返回图片。响应原文：${JSON.stringify(json).slice(0, 400)}`);
  return url;
}
