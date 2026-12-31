import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Character, LayerKey, Settings } from './types';
import { OPTIONS, FIELD_LABELS, PRESETS } from './data';
import { parsePersonaLocal, completeness, completenessMissing, qualityChecks, compilePrompts, uid } from './engine';
import { SEED_ASSETS, ASSET_CATEGORIES, OPTION_THUMBS, LIBRARIES, POSE_SYSTEMS, POSE_ANGLES, HAIR_LENGTHS, COSTUME_TAG_SYSTEM, STYLE_PRESETS_12, costumeRealImage, type Asset, type AssetCategory } from './assets';
import { lookText } from './themes/contract';
import Figure, { type FigureView } from './Figure';
import type { ThemeProps } from './themes/contract';
import SpaceTheme from './themes/SpaceTheme';
import { GROOROUTE_BASE_URL, GROOROUTE_SIGNUP_URL, normalizeSettings, providerLabel, classifyModel, fetchModels, toggleEnabled, chatComplete, generateImageUrl } from './provider';
import { cloudMe, cloudRegister, cloudLogin, cloudResetPassword, cloudChangePassword, cloudRegenerateRecoveryCode, cloudLogout, cloudLogoutAll, cloudDeleteAccount, cloudListCharacters, cloudSyncCharacters, cloudDeleteCharacter, cloudShare, cloudFetchShare, cloudGenerations, cloudRecordGeneration, compressForCloud, isAuthExpiredError, type CloudUser, type Generation } from './cloud';
import { clearGeneratedImages, isDataImage, isGeneratedImage, isIdbMarker, loadGeneratedImage, saveGeneratedImage, stripImagesForStorage } from './imageStore';
import AuthPage, { GateChecking, PasswordInput, PasswordRules, RecoveryCodeSave, ShareGate, formatExpiry, newPasswordError } from './AuthPage';

type View = 'workbench' | 'stage' | 'library' | 'assets' | 'settings';
const COLOR_DOT: Record<string,string> = {乌黑:'#1c1512',深棕:'#3a2417',栗色:'#6b3a22',酒红:'#7a1f2d',银白:'#e6e6ea',金色:'#d9b45b',雾蓝:'#7d9bb8',樱粉:'#f2b8c6',雾紫:'#a58bc4',奶茶棕:'#b08a63',亚麻灰:'#b8b0a0',玄黑:'#17171c',正红:'#b51f2d',月白:'#f2eee2',藏青:'#22355c',墨绿:'#1f4d3a',香槟金:'#d9bc7a',雾灰:'#9aa0a8',天青:'#7fb3c8',藕粉:'#e3b7bd',焦糖:'#a96a35',奶白:'#f5efe0',炭灰:'#3c3f45',军绿:'#4c5b3a',驼色:'#b08d5f',宝蓝:'#2456b8',玫红:'#c22a6b',紫棠:'#6d3a6e',裸粉:'#e8b7a8',豆沙:'#b76e63',枫叶红:'#b04a2f',浆果色:'#7e2a4a',奶茶色:'#c49a72',梅子色:'#8e3a5c',冷白皮:'#f6e3d3',自然白:'#f0d3b8',暖黄皮:'#e5bd92',小麦色:'#c98f5f',蜜糖色:'#b57a45',古铜色:'#96603a'};
const LS_C = 'actor-studio-characters-v1';
const LS_S = 'actor-studio-settings-v1';
const LS_A = 'actor-studio-my-assets-v1';
const LS_T = 'actor-studio-theme-v1';
const LS_REMEMBER_EMAIL = 'actor-studio-remember-email-v1'; // 只存邮箱，绝不存密码
const LS_OWNER_EMAIL = 'actor-studio-owner-email-v1'; // 本机数据属于哪个账号，防换账号串数据

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}

const PARAM_TABS: { key: string; label: string; layer?: LayerKey; fields: string[]; assetCat?: AssetCategory }[] = [
  { key: 'body', label: '本体', layer: 'body', fields: ['gender','age','faceShape','eyes','skin','height','build','feature','temperament'], assetCat: '本体脸型' },
  { key: 'hair', label: '发型', layer: 'hair', fields: ['style','color','length'], assetCat: '发型' },
  { key: 'makeup', label: '妆容', layer: 'makeup', fields: ['style','lip','brow'], assetCat: '妆容' },
  { key: 'costume', label: '服装', layer: 'costume', fields: ['outfit','color','material','era'], assetCat: '服装' },
  { key: 'expression', label: '表情', layer: 'expression', fields: ['base'], assetCat: '表情' },
  { key: 'action', label: '动作', layer: 'action', fields: ['posture','gesture','signature'], assetCat: '姿势动作' },
  { key: 'voice', label: '声音', layer: 'voice', fields: ['timbre','accent','emotion'], assetCat: '声音' },
  { key: 'style', label: '画风配饰', fields: [], assetCat: '画风' },
];
const STYLES = ['写实摄影','电影胶片','日系动漫','国风水墨','3D渲染','油画','赛博霓虹','复古港风','韩系清新','暗黑哥特','水彩','像素'];
const ACCESSORIES = ['无','珍珠耳环','金耳环','项链','眼镜','墨镜','礼帽','棒球帽','发簪','步摇','围巾','手套','佩剑','折扇','耳机','面具','腰带'];

export default function App() {
  const [view, setView] = useState<View>('workbench');
  // 唯一体验：空间定妆舱。存量主题选择自动回空间舱。
  useEffect(() => { localStorage.setItem(LS_T, JSON.stringify('space')); document.documentElement.dataset.theme = 'space'; }, []);
  const [chars, setChars] = useState<Character[]>(() => {
    const demo = PRESETS.find(c => c.id === 'preset-4')!;
    let cs = load<Character[]>(LS_C, PRESETS);
    // 存量修正：演示角色统一林清遥（名称/人设/真实图一致）
    cs = cs.map(c => {
      if (!(c.id === 'preset-4' || c.imageUrl?.includes('threeview-hanfu'))) return c;
      // 残留造型（银白短发/正红旗袍等与主图不一致）迁移回演示定妆：乌黑盘发/月白汉服
      const residual = c.hair?.color === '银白' || c.hair?.style === '短发'
        || (c.costume?.outfit === '旗袍' && c.costume?.color === '正红')
        || c.costume?.outfit !== '汉服' || c.costume?.color !== '月白'
        || c.hair?.style !== '盘发' || c.hair?.color !== '乌黑';
      const base = residual
        ? { ...c, body: demo.body, hair: demo.hair, makeup: demo.makeup, costume: demo.costume,
            expression: demo.expression, voice: demo.voice, action: demo.action,
            personaLayer: demo.personaLayer, style: demo.style, accessory: demo.accessory }
        : c;
      // 用户生成的定妆图（http/data/idb 标记）绝不能被演示图覆盖，否则刷新后生成图消失
      const keepGenerated = isGeneratedImage(c.imageUrl) && !c.imageUrl?.includes('threeview');
      return { ...base, id: 'preset-4', name: demo.name, persona: demo.persona, tags: demo.tags, example: true,
        imageUrl: keepGenerated ? c.imageUrl : demo.imageUrl };
    });
    // 去重 preset-4 并置顶为默认演示
    const seen = new Set<string>();
    cs = cs.filter(c => (seen.has(c.id) ? false : (seen.add(c.id), true)));
    if (!cs.some(c => c.id === 'preset-4')) cs = [demo, ...cs];
    else cs = [cs.find(c => c.id === 'preset-4')!, ...cs.filter(c => c.id !== 'preset-4')];
    return cs;
  });
  const [settings, setSettings] = useState<Settings>(() => normalizeSettings(load<Partial<Settings>|null>(LS_S, null)));
  const [modelQ, setModelQ] = useState('');
  const [fetchingModels, setFetchingModels] = useState(false);
  const [modelsError, setModelsError] = useState('');
  const [myAssets, setMyAssets] = useState<{id:string;name:string;tags:string[];snapshot:Character}[]>(() => load(LS_A, []));
  const [currentId, setCurrentId] = useState<string>(() => { const cs = load<Character[]>(LS_C, PRESETS); return (cs.find(c => c.id === 'preset-4') || cs[0])?.id || ''; });
  const [tab, setTab] = useState('body');
  const [personaInput, setPersonaInput] = useState('');
  const [notice, setNoticeState] = useState<{text:string; kind:'info'|'success'|'error'; action?:'settings'}|null>(null);
  const setNotice = (text: string) => setNoticeState(text ? { text, kind: 'info' } : null);
  const showNotice = (text: string, kind: 'info'|'success'|'error' = 'info', action?: 'settings') =>
    setNoticeState({ text, kind, action });
  useEffect(() => { if (!notice || notice.kind === 'error') return;
    const t = setTimeout(() => setNoticeState(null), 8000); return () => clearTimeout(t); }, [notice]);
  const [imageGenerating, setImageGenerating] = useState(false);
  const [genPreview, setGenPreview] = useState<{url:string; name:string; persisted:boolean; loadError?:string}|null>(null);
  const persistWarned = useRef(false);
  // 强制登录：未登录不能进入任何界面（分享只读链接除外，公开打开）
  const shareToken = new URLSearchParams(location.search).get('share');
  const [authState, setAuthState] = useState<'checking'|'guest'|'authed'>('checking');
  const [authError, setAuthError] = useState('');
  const [authInfo, setAuthInfo] = useState('');
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [syncState, setSyncState] = useState<'local'|'syncing'|'synced'|'error'>('local');
  const [authBusy, setAuthBusy] = useState(false);
  const [lastEmail, setLastEmail] = useState(() => { try { return localStorage.getItem(LS_REMEMBER_EMAIL) || ''; } catch { return ''; } });
  const [rememberPref, setRememberPref] = useState(() => { try { return !!localStorage.getItem(LS_REMEMBER_EMAIL); } catch { return false; } });
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [cloudUsage, setCloudUsage] = useState<{used:number;quota:number}|null>(null);
  const [sharedChar, setSharedChar] = useState<Character | null>(null);
  const [shareError, setShareError] = useState('');
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | number | null>(null);
  const [accountLimits, setAccountLimits] = useState<Record<string, unknown> | null>(null);
  const [pendingRecovery, setPendingRecovery] = useState<{code:string; user:CloudUser; source:'register'|'reset'|'settings'}|null>(null);
  const [checkError, setCheckError] = useState('');
  const [checkSlow, setCheckSlow] = useState(false);
  // 设置页账号区
  const [accountBusy, setAccountBusy] = useState('');
  const [accountInfo, setAccountInfo] = useState('');
  const [changeCurrent, setChangeCurrent] = useState('');
  const [changeNew, setChangeNew] = useState('');
  const [changeConfirm, setChangeConfirm] = useState('');
  const [changeErrors, setChangeErrors] = useState<Record<string,string>>({});
  const [recoveryPw, setRecoveryPw] = useState('');
  const [recoveryError, setRecoveryError] = useState('');
  const [deletePw, setDeletePw] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const cloudReady = useRef(false);
  const authBusyRef = useRef(false);
  const accountBusyRef = useRef(false);
  const checkBusyRef = useRef(false);
  const cloudUserRef = useRef<CloudUser | null>(null);
  const suppressPersistRef = useRef(false);
  const suppressExpiredRef = useRef(false);
  const dirtyRef = useRef(false);
  const charsRef = useRef(chars);
  charsRef.current = chars;
  const errMsg = (e: unknown) => e instanceof Error ? e.message : String(e);

  async function refreshGenerations(quiet = true) {
    try { const g = await cloudGenerations(); setGenerations(g.generations);
      setCloudUsage({ used: g.imageUsedBytes, quota: g.imageQuotaBytes });
      if (!quiet) showNotice(`生成记录已刷新，共 ${g.generations.length} 条。`, 'success');
    } catch (e) { if (!quiet && !isAuthExpiredError(e)) showNotice(`刷新生成记录失败：${errMsg(e)}`, 'error'); }
  }
  async function refreshMe() {
    try { const me = await cloudMe();
      setSessionExpiresAt(me.sessionExpiresAt ?? null);
      setAccountLimits(me.limits ?? null);
    } catch { /* 到期/额度只是展示，失败不挡使用；401 由过期事件处理 */ }
  }
  async function pullCloud(user: CloudUser) {
    const { characters: remote } = await cloudListCharacters();
    const byId = new Map(charsRef.current.map(c => [c.id, c]));
    for (const r of remote) {
      const l = byId.get(r.id);
      if (!l || (r.updatedAt || 0) >= (l.updatedAt || 0)) byId.set(r.id, r);
    }
    const demo = byId.get('preset-4');
    const rest = [...byId.values()].filter(c => c.id !== 'preset-4');
    const merged = demo ? [demo, ...rest] : rest;
    if (remote.length) setChars(merged);
    cloudReady.current = true;
    if (dirtyRef.current) {
      // 过期/断网期间没同步上去的本机改动，重新登录后补同步，不静默丢
      setSyncState('syncing');
      await cloudSyncCharacters(merged);
      dirtyRef.current = false;
    }
    setSyncState('synced');
    showNotice(`已登录 ${user.email}，云端 ${remote.length} 个角色已同步到本机。`, 'success');
    refreshGenerations();
  }
  /** 清除本机全部用户数据：三键 + IndexedDB 生成图 + 状态重置，防下一账号串数据/Key 泄露。 */
  async function clearLocalData(): Promise<string> {
    suppressPersistRef.current = true;
    try { localStorage.removeItem(LS_C); localStorage.removeItem(LS_S); localStorage.removeItem(LS_A); } catch { /* 忽略 */ }
    cloudReady.current = false; dirtyRef.current = false;
    setChars(JSON.parse(JSON.stringify(PRESETS)) as Character[]);
    setSettings(normalizeSettings(null));
    setMyAssets([]);
    setCurrentId((PRESETS.find(c => c.id === 'preset-4') || PRESETS[0])?.id || '');
    setGenerations([]); setCloudUsage(null); setSyncState('local');
    setGenPreview(null); setNoticeState(null); setModelsError(''); setModelQ('');
    setSessionExpiresAt(null); setAccountLimits(null);
    let warn = '';
    try { await clearGeneratedImages(); }
    catch (e) { warn = `本机生成图清除失败：${errMsg(e)}。`; }
    // 等重置触发的持久化 effect 跑完（期间被 suppress 跳过）再恢复写入
    setTimeout(() => { suppressPersistRef.current = false; }, 0);
    return warn;
  }
  /** 登录/注册/重置成功后：本机数据若属于别的账号，先清掉再进，绝不串号。 */
  async function prepareForUser(user: CloudUser) {
    let owner = '';
    try { owner = localStorage.getItem(LS_OWNER_EMAIL) || ''; } catch { /* 忽略 */ }
    if (owner && owner !== user.email) await clearLocalData();
    try { localStorage.setItem(LS_OWNER_EMAIL, user.email); } catch { /* 忽略 */ }
    setLastEmail(user.email);
  }
  function applyRemember(email: string, remember: boolean) {
    setRememberPref(remember);
    try {
      if (remember) localStorage.setItem(LS_REMEMBER_EMAIL, email);
      else localStorage.removeItem(LS_REMEMBER_EMAIL);
    } catch { /* 忽略 */ }
  }
  async function enterApp(user: CloudUser) {
    cloudUserRef.current = user;
    setCloudUser(user); setAuthError(''); setAuthInfo('');
    setAuthState('authed'); setView('workbench');
    refreshMe();
    await pullCloud(user).catch(e => {
      if (isAuthExpiredError(e)) return; // 过期事件已回登录页并提示
      setSyncState('error');
      showNotice(`云端同步失败：${errMsg(e)}。本机数据还在，检查网络后改动任意参数会重试同步。`, 'error');
    });
  }
  async function handleAuth(kind: 'login' | 'register' | 'reset', email: string, password: string, remember: boolean, recoveryCode?: string) {
    if (authBusyRef.current) return; // 防重复提交
    authBusyRef.current = true; setAuthBusy(true); setAuthError(''); setAuthInfo('');
    try {
      const result = kind === 'login' ? await cloudLogin(email, password)
        : kind === 'register' ? await cloudRegister(email, password)
        : await cloudResetPassword(email, recoveryCode || '', password);
      const user = result.user;
      await prepareForUser(user);
      applyRemember(email, remember);
      const code = (result as { recoveryCode?: string }).recoveryCode;
      if (kind !== 'login' && code) {
        // 先保存恢复码才进入；刷新丢失可在设置凭密码重新生成
        setPendingRecovery({ code, user, source: kind === 'register' ? 'register' : 'reset' });
        setAuthState('guest');
      } else {
        await enterApp(user);
        if (kind !== 'login')
          showNotice('账号已就绪，但服务器这次没返回恢复码。请到设置里凭密码重新生成恢复码并保存，否则忘记密码无法找回。', 'error');
      }
    } catch (e) {
      setAuthError(`${kind === 'login' ? '登录' : kind === 'register' ? '注册' : '重置密码'}失败：${errMsg(e)}`);
    } finally { authBusyRef.current = false; setAuthBusy(false); }
  }
  async function checkAuth() {
    if (checkBusyRef.current) return;
    checkBusyRef.current = true;
    setAuthState('checking'); setCheckError(''); setCheckSlow(false);
    const slowTimer = setTimeout(() => setCheckSlow(true), 6000);
    try {
      const me = await cloudMe();
      if (me.user) {
        setSessionExpiresAt(me.sessionExpiresAt ?? null);
        setAccountLimits(me.limits ?? null);
        await prepareForUser(me.user);
        await enterApp(me.user);
      } else setAuthState('guest');
    } catch (e) {
      if (isAuthExpiredError(e)) setAuthState('guest');
      else setCheckError(errMsg(e)); // 留在确认页给重试，不只报错进登录
    } finally { clearTimeout(slowTimer); setCheckSlow(false); checkBusyRef.current = false; }
  }
  useEffect(() => {
    checkAuth();
    if (shareToken) cloudFetchShare(shareToken).then(({ character }) => setSharedChar(character))
      .catch(e => setShareError(`分享链接打开失败：${errMsg(e)}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 会话过期（同步等任意请求 401）：回登录页、保留邮箱、明确提示，不静默失败
  useEffect(() => {
    const onExpired = () => {
      if (suppressExpiredRef.current || !cloudUserRef.current) return;
      const email = cloudUserRef.current.email;
      cloudUserRef.current = null; cloudReady.current = false;
      setCloudUser(null); setLastEmail(email);
      setSyncState(prev => prev === 'synced' ? 'synced' : 'error');
      setNoticeState(null); setPendingRecovery(null);
      setAuthInfo('');
      setAuthError('登录已过期，请重新登录。本机未同步的内容还在，用同一账号登录后会继续同步；换账号登录会先清除本机数据。');
      setAuthState('guest'); setView('workbench');
    };
    window.addEventListener('actor-auth-expired', onExpired);
    return () => window.removeEventListener('actor-auth-expired', onExpired);
  }, []);
  // 登录后角色变更自动同步（防抖）；失败明确提示，401 走过期事件
  useEffect(() => {
    if (!cloudUser || !cloudReady.current) return;
    dirtyRef.current = true;
    setSyncState('syncing');
    const t = setTimeout(() => {
      cloudSyncCharacters(chars).then(() => { dirtyRef.current = false; setSyncState('synced'); })
        .catch(e => {
          setSyncState('error');
          if (!isAuthExpiredError(e))
            showNotice(`云端同步失败：${errMsg(e)}。改动还在本机，检查网络后改动任意参数会重试；同步成功前不要退出登录。`, 'error');
        });
    }, 1500);
    return () => clearTimeout(t);
  }, [chars, cloudUser]);

  function clearAccountFields() {
    setChangeCurrent(''); setChangeNew(''); setChangeConfirm(''); setChangeErrors({});
    setRecoveryPw(''); setRecoveryError(''); setDeletePw(''); setDeleteError(''); setAccountInfo('');
  }
  async function finishSignOut(info: string, error = '') {
    const warn = await clearLocalData();
    try { localStorage.removeItem(LS_OWNER_EMAIL); } catch { /* 忽略 */ }
    cloudUserRef.current = null; setCloudUser(null);
    setPendingRecovery(null); clearAccountFields();
    setAuthError(error || warn);
    setAuthInfo(error || warn ? '' : info);
    setAuthState('guest'); setView('workbench');
  }
  async function doLogout() {
    const unsynced = syncState !== 'synced' || dirtyRef.current;
    const ok = confirm(
      '退出登录？\n\n将清除本机的角色、设置、供应商密钥和生成图（云端数据保留，重新登录可读回；供应商密钥需重新填写）。'
      + (unsynced ? '\n\n⚠ 当前还有内容没有同步成功，退出后未同步的内容会丢失。建议先检查网络、等同步成功再退出。' : '')
      + '\n\n确定退出？');
    if (!ok) return;
    suppressExpiredRef.current = true;
    let failure = '';
    try { await cloudLogout(); }
    catch (e) { failure = `退出登录时服务器没确认（${errMsg(e)}），但本机数据已清除；如担心会话仍有效，可重新登录后在设置里「退出所有设备」。`; }
    finally { suppressExpiredRef.current = false; }
    if (!rememberPref) setLastEmail('');
    await finishSignOut('已退出登录，本机角色、设置、供应商密钥与生成图已清除。', failure);
  }
  async function runAccount(key: string, fn: () => Promise<void>) {
    if (accountBusyRef.current) return;
    accountBusyRef.current = true; setAccountBusy(key); setAccountInfo('');
    try { await fn(); }
    finally { accountBusyRef.current = false; setAccountBusy(''); }
  }
  function submitChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!cloudUser) return;
    const errors: Record<string,string> = {};
    if (!changeCurrent) errors.current = '请填写当前密码。';
    const pe = newPasswordError(changeNew, cloudUser.email);
    if (pe) errors.next = pe;
    if (!changeConfirm) errors.confirm = '请再输入一次新密码确认。';
    else if (changeConfirm !== changeNew) errors.confirm = '两次输入的新密码不一致，请重新输入。';
    if (changeCurrent && changeNew && changeCurrent === changeNew) errors.next = '新密码不能与当前密码相同。';
    setChangeErrors(errors);
    if (Object.keys(errors).length) return;
    runAccount('change', async () => {
      try {
        await cloudChangePassword(changeCurrent, changeNew);
        setChangeCurrent(''); setChangeNew(''); setChangeConfirm(''); setChangeErrors({});
        setAccountInfo('密码已修改。下次登录请用新密码；恢复码不变。');
        refreshMe();
      } catch (err) {
        if (!isAuthExpiredError(err)) setChangeErrors({ form: `修改密码失败：${errMsg(err)}` });
      }
    });
  }
  function submitRegenerateRecovery(e: React.FormEvent) {
    e.preventDefault();
    if (!cloudUser) return;
    if (!recoveryPw) { setRecoveryError('请填写当前密码，确认是你本人操作。'); return; }
    setRecoveryError('');
    runAccount('recovery', async () => {
      try {
        const { recoveryCode } = await cloudRegenerateRecoveryCode(recoveryPw);
        setRecoveryPw('');
        setPendingRecovery({ code: recoveryCode, user: cloudUser, source: 'settings' });
      } catch (err) {
        if (!isAuthExpiredError(err)) setRecoveryError(`重新生成恢复码失败：${errMsg(err)}`);
      }
    });
  }
  function doLogoutAll() {
    if (!confirm('退出所有设备？\n\n所有设备上的登录都会失效，包括这台；本机角色、设置、供应商密钥与生成图也会清除（云端保留）。确定？')) return;
    runAccount('logoutAll', async () => {
      suppressExpiredRef.current = true;
      try {
        await cloudLogoutAll();
        suppressExpiredRef.current = false;
        if (!rememberPref) setLastEmail('');
        await finishSignOut('已退出所有设备，请重新登录。');
      } catch (err) {
        suppressExpiredRef.current = false;
        if (!isAuthExpiredError(err)) setAccountInfo('');
        if (!isAuthExpiredError(err)) showNotice(`退出所有设备失败：${errMsg(err)}，当前仍保持登录，可重试。`, 'error');
      }
    });
  }
  function submitDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!cloudUser) return;
    if (!deletePw) { setDeleteError('请填写当前密码，确认是你本人操作。'); return; }
    setDeleteError('');
    if (!confirm('删除账号？\n\n云端账号、角色与生成图会被删除且不可恢复，本机数据也会清除。确定删除？')) return;
    if (!confirm('再次确认：真的删除这个账号吗？删除后无法找回，也无法用恢复码恢复。')) return;
    const email = cloudUser.email;
    runAccount('delete', async () => {
      suppressExpiredRef.current = true;
      try {
        await cloudDeleteAccount(deletePw);
        suppressExpiredRef.current = false;
        if (lastEmail === email) { setLastEmail(''); applyRemember('', false); }
        await finishSignOut('账号已删除，云端与本机数据已清除。');
      } catch (err) {
        suppressExpiredRef.current = false;
        if (!isAuthExpiredError(err)) setDeleteError(`删除账号失败：${errMsg(err)}`);
      }
    });
  }
  async function migrateLocalToCloud() {
    if (!cloudUser) { showNotice('先登录，再一键迁移本地角色上云。', 'error'); return; }
    setSyncState('syncing');
    try {
      // 本地生成图（IndexedDB/data）逐张压缩上云并回填云端地址
      const prepared: Character[] = [];
      let images = 0;
      for (const c of chars) {
        let imageUrl = c.imageUrl;
        let dataUrl: string | undefined;
        if (isIdbMarker(imageUrl)) dataUrl = await loadGeneratedImage(c.id).catch(() => undefined);
        else if (isDataImage(imageUrl)) dataUrl = imageUrl;
        if (dataUrl) {
          const rec = await cloudRecordGeneration({ charId: c.id, kind: 'image', model: '本地迁移', prompt: c.persona || '', dataUrl: await compressForCloud(dataUrl) });
          if (rec.image) { imageUrl = rec.image.url; images++; }
        }
        prepared.push({ ...c, imageUrl: imageUrl && !isIdbMarker(imageUrl) && !isDataImage(imageUrl) ? imageUrl : undefined });
      }
      const { saved } = await cloudSyncCharacters(prepared);
      setChars(prepared);
      setSyncState('synced'); refreshGenerations();
      showNotice(`本地迁移完成：${saved} 个角色、${images} 张生成图已上云，换设备登录即可读回。`, 'success');
    } catch (e) { setSyncState('error'); if (!isAuthExpiredError(e)) showNotice(`迁移失败：${e instanceof Error ? e.message : e}`, 'error'); }
  }
  async function shareCharacter(c: Character) {
    if (!cloudUser) { setAuthState('guest'); return; }
    try {
      await cloudSyncCharacters([c]);
      const { url } = await cloudShare(c.id);
      const link = location.origin + url;
      await navigator.clipboard?.writeText(link).catch(() => undefined);
      showNotice(`「${c.name}」分享链接已复制：${link}（只读公开页，任何人可看）`, 'success');
    } catch (e) { if (!isAuthExpiredError(e)) showNotice(`分享失败：${e instanceof Error ? e.message : e}`, 'error'); }
  }

  const [busy, setBusy] = useState('');
  const [generated, setGenerated] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [line, setLine] = useState('好戏，才刚开始。');
  const [assetCat, setAssetCat] = useState<AssetCategory|'全部'|'我的资产'>('全部');
  const [libKey, setLibKey] = useState<string>('all');
  const [taxCat, setTaxCat] = useState<string>('全部');
  const [safeMode, setSafeMode] = useState(true);
  const [recipeMode, setRecipeMode] = useState<'free'|'card'>('free');
  const [recipe, setRecipe] = useState<Record<string, Asset | undefined>>({});
  const [stylePreset, setStylePreset] = useState(STYLE_PRESETS_12[1]);
  const [assetQ, setAssetQ] = useState('');
  const [assetLimit, setAssetLimit] = useState(120);
  useEffect(() => { setAssetLimit(120); }, [assetQ, libKey, taxCat]); // 安全模式切换保持分页
  const [showExport, setShowExport] = useState(false);
  const [detail, setDetail] = useState<{ list: Asset[]; index: number } | null>(null);
  const detailScroll = useRef(0);
  const [poseDepth, setPoseDepth] = useState(false);
  const [copied, setCopied] = useState('');
  function openDetail(list: Asset[], asset: Asset) {
    const index = list.findIndex(a => a.id === asset.id);
    detailScroll.current = window.scrollY;
    setPoseDepth(false);
    setDetail({ list, index: index >= 0 ? index : 0 });
  }
  function closeDetail() {
    setDetail(null);
    requestAnimationFrame(() => window.scrollTo({ top: detailScroll.current }));
  }
  const [angle, setAngle] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [light, setLight] = useState<'warm'|'cool'|'neon'|'dark'>('warm');
  const [stageTab, setStageTab] = useState('costume');
  const drag = useRef<{x:number;v:number;on:boolean;last:number}>({x:0,v:0,on:false,last:0});
  const stageRef = useRef<HTMLDivElement>(null);
  const triRef = useRef<HTMLDivElement>(null);

  const current = chars.find(c => c.id === currentId) || chars[0];
  // 刷新后从 IndexedDB 还原生成图（localStorage 只存标记）；存量 data 大图迁移进 IDB
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fixes = new Map<string, string>();
      for (const c of chars) {
        if (isIdbMarker(c.imageUrl)) {
          const url = await loadGeneratedImage(c.id).catch(() => undefined);
          if (url) fixes.set(c.id, url);
        } else if (isDataImage(c.imageUrl)) {
          await saveGeneratedImage(c.id, c.imageUrl!).catch(() => undefined);
        }
      }
      if (!cancelled && fixes.size)
        setChars(cs => cs.map(c => fixes.has(c.id) ? { ...c, imageUrl: fixes.get(c.id) } : c));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const safePersist = (key: string, value: unknown, label: string) => {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (e) {
      if (!persistWarned.current) {
        persistWarned.current = true;
        showNotice(`${label}保存到本地失败（浏览器存储限额）：${e instanceof Error ? e.message : String(e)}。生成图已单独存 IndexedDB；建议下载图片备份。`, 'error');
      }
    }
  };
  useEffect(() => { if (!suppressPersistRef.current) safePersist(LS_C, stripImagesForStorage(chars), '角色数据'); }, [chars]);
  useEffect(() => { if (!suppressPersistRef.current) safePersist(LS_S, settings, '设置'); }, [settings]);
  useEffect(() => { if (!suppressPersistRef.current) safePersist(LS_A, myAssets.map(m => ({ ...m, snapshot: stripImagesForStorage([m.snapshot])[0] })), '我的资产'); }, [myAssets]);
  useEffect(() => { window.scrollTo({top:0}); setShowExport(false); }, [view]);
  useEffect(() => {
    if (!detail) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDetail();
      if (e.key === 'ArrowLeft') { setPoseDepth(false); setDetail(d => d && d.index > 0 ? { ...d, index: d.index - 1 } : d); }
      if (e.key === 'ArrowRight') { setPoseDepth(false); setDetail(d => d && d.index < d.list.length - 1 ? { ...d, index: d.index + 1 } : d); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  }, [detail]);

  // 舞台自动旋转 + 惯性
  useEffect(() => {
    if (view !== 'stage') return;
    let raf = 0; let prev = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(50, t - prev); prev = t;
      if (!drag.current.on) {
        if (Math.abs(drag.current.v) > 0.25) {
          setAngle(a => a + Math.max(-6, Math.min(6, drag.current.v)) * dt * 0.045);
          drag.current.v *= Math.pow(0.80, dt / 16);
        } else if (autoRotate) setAngle(a => a + dt * 0.045);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [view, autoRotate]);

  useEffect(() => {
    if (view !== 'stage') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setAngle(a => a - 15);
      if (e.key === 'ArrowRight') setAngle(a => a + 15);
      if (e.key === ' ') { e.preventDefault(); setAutoRotate(v => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);

  function update(fn: (c: Character) => Character) {
    if (!current) return;
    setChars(cs => cs.map(c => c.id === current.id ? { ...fn(JSON.parse(JSON.stringify(c))), updatedAt: Date.now(), version: c.version + 1 } : c));
  }
  function setField(layer: LayerKey, field: string, value: string | number) {
    update(c => { (c[layer] as Record<string,unknown>)[field] = value;
      if (layer==='hair' && field==='style') {
        const m: Record<string,string> = {'短发':'短发','寸头':'齐耳','波波头':'齐耳','侧分油头':'短发','背头':'短发','狼尾':'中长','丸子头':'中长','盘发':'长发','手推波纹':'中长','高马尾':'长发','低马尾':'长发','双马尾':'长发','编发':'超长','公主切':'长发','大波浪':'长发','羊毛卷':'中长','长直发':'长发','空气刘海长发':'长发'};
        if (m[String(value)]) c.hair.length = m[String(value)];
      }
      if (layer==='makeup' && field==='style') {
        const brow: Record<string,string> = {'花钿妆':'弯月眉','古风妆':'弯月眉','戏曲妆':'细弯眉','复古红唇':'柳叶眉','烟熏':'平眉','欧美立体':'野生眉','男士修容':'英气剑眉'};
        if (brow[String(value)]) c.makeup.brow = brow[String(value)];
      }
      return c; });
  }
  function applyAsset(a: Asset) {
    if (!current) return;
    setChars(cs => cs.map(c => {
      if (c.id !== current.id) return c;
      const next = a.apply(c);
      next.id = c.id; next.name = c.name; // 所有角色卡应用一律不改名
      next.tags = [...new Set(next.tags)];
      if (a.category === '角色卡') {
        // 补齐唇形等缺失字段，完整度 100
        const fill = (obj: Record<string, unknown>, defaults: Record<string, string>) => {
          for (const [k, v] of Object.entries(defaults))
            if (!obj[k] || obj[k] === '无') obj[k] = v;
        };
        fill(next.body as unknown as Record<string, unknown>, { gender:'女', age:'25岁青年', faceShape:'鹅蛋脸', eyes:'杏眼', skin:'自然白', height:'标准', build:'纤细', feature:'眼下泪痣', temperament:'温柔' });
        fill(next.hair as unknown as Record<string, unknown>, { style:'长直发', color:'乌黑', length:'长发' });
        fill(next.makeup as unknown as Record<string, unknown>, { style:'清透日常', lip:'裸粉', brow:'自然眉' });
        fill(next.costume as unknown as Record<string, unknown>, { outfit:'连衣裙', material:'雪纺', color:'月白', era:'现代' });
        fill(next.expression as unknown as Record<string, unknown>, { base:'中性' });
        fill(next.voice as unknown as Record<string, unknown>, { timbre:'温柔治愈音', accent:'标准普通话', emotion:'平静' });
        fill(next.action as unknown as Record<string, unknown>, { posture:'挺拔站姿', gesture:'手势克制', signature:'回眸' });
        fill(next.personaLayer as unknown as Record<string, unknown>, { personality:'沉稳内敛', speech:'轻声细语', catchphrase:'好戏，才刚开始。', background: next.persona || '待补充背景故事' });
        if (!next.persona) next.persona = a.promptZh;
      }
      return { ...next, updatedAt: Date.now(), version: c.version + 1 };
    }));
    setNotice(`已应用参考：${a.name}`);
  }

  async function createFromPersona() {
    const input = personaInput.trim();
    if (!input) { setNotice('先输入一句话人设，如：民国上海滩女特工，冷艳，能打'); return; }
    let c: Character;
    if (settings.apiKey && settings.model) {
      setBusy(`Agent 正在用 ${providerLabel(settings)} · ${settings.model} 配齐参考参数…`);
      try {
        const content = await chatComplete(settings,
          '你是专业造型团队。根据一句话人设，只输出JSON，字段：name,tags(array),style,accessory,body{gender,age,faceShape,eyes,skin,height,build,feature,temperament},hair{style,color,length},makeup{style,intensity,lip,brow},costume{outfit,material,color,era},expression{base,intensity},voice{timbre,pitch,rate,accent,emotion},action{posture,gesture,signature},personaLayer{personality,speech,catchphrase,background}。值用中文短词。',
          input);
        const parsed = JSON.parse(content);
        const base = parsePersonaLocal(input);
        c = { ...base, ...parsed, id: uid(), persona: input, example:false,
          body:{...base.body,...parsed.body}, hair:{...base.hair,...parsed.hair},
          makeup:{...base.makeup,...parsed.makeup}, costume:{...base.costume,...parsed.costume},
          expression:{...base.expression,...parsed.expression}, voice:{...base.voice,...parsed.voice},
          action:{...base.action,...parsed.action}, personaLayer:{...base.personaLayer,...parsed.personaLayer} };
        setNotice(`大模型（${providerLabel(settings)} · ${settings.model}）已配齐参数，三视图已更新。`);
      } catch (e) {
        c = parsePersonaLocal(input);
        showNotice(`大模型调用失败，已用本地规则配齐。错误原文：${String(e instanceof Error ? e.message : e).slice(0,1000)}`, 'error', 'settings');
      } finally { setBusy(''); }
    } else {
      c = parsePersonaLocal(input);
      setNotice(settings.apiKey ? '已填密钥但未选文本模型：去设置拉取模型并勾选启用。当前用本地规则配齐。' : '本地智能配齐（规则引擎）。设置里填 GrooRoute 密钥并勾选文本模型后由大模型生成。');
    }
    setChars(cs => [c, ...cs]); setCurrentId(c.id); setGenerated(false); setView('workbench');
  }

  function generateCharacter() {
    setGenerating(true); setGenerated(false);
    setTimeout(() => { setGenerating(false); setGenerated(true);
      setNotice(`角色「${current?.name}」已生成：三视图定妆 + 角色档案完成，满意就进入 360° 多视角舞台（正/斜侧/侧/背切换）。`); }, 900);
  }

  async function generateImage() {
    if (imageGenerating) { showNotice('定妆图正在生成中，请等这一张完成，不要重复点击（避免重复计费）。'); return; }
    if (!current) { showNotice('还没有选中的角色，先在工作台选一个角色再生成定妆图。', 'error'); return; }
    if (!settings.apiKey.trim()) {
      showNotice('还没填密钥，生成不了真图。已带你到设置：填 GrooRoute 密钥 → 拉取最新模型列表 → 勾选启用一个图片模型，再回来点「生成定妆图」。', 'error', 'settings');
      setView('settings'); return;
    }
    if (!settings.imageModel) {
      showNotice('已填密钥但还没选图片模型。已带你到设置：点「拉取最新模型列表」→ 勾选启用一个图片模型（会自动选上），再回来生成。', 'error', 'settings');
      setView('settings'); return;
    }
    if (!confirm(`将通过 ${providerLabel(settings)} 生成 1 张三视图定妆图（图片模型 ${settings.imageModel}），按供应商单价计费 1 次。继续？`)) {
      showNotice('已取消生成，未调用供应商、未计费。'); return;
    }
    setImageGenerating(true);
    setBusy(`正在通过 ${providerLabel(settings)} · ${settings.imageModel} 生成三视图定妆图（1 张，通常需要几十秒）…`);
    const targetId = current.id; const targetName = current.name;
    try {
      let url = await generateImageUrl(settings, compilePrompts(current).image);
      // 先验证图片真的能加载，再报成功；http 图在 https 页会被浏览器拦截，自动试 https
      const tryLoad = (u: string) => new Promise<boolean>(resolve => {
        const img = new Image();
        const t = setTimeout(() => resolve(false), 30000);
        img.onload = () => { clearTimeout(t); resolve(img.naturalWidth > 0); };
        img.onerror = () => { clearTimeout(t); resolve(false); };
        img.src = u;
      });
      let loadable = await tryLoad(url);
      if (!loadable && url.startsWith('http://')) {
        const httpsUrl = 'https://' + url.slice(7);
        if (await tryLoad(httpsUrl)) { url = httpsUrl; loadable = true; }
      }
      // 先存 IndexedDB 再更新界面；存失败明确提示并给下载，不静默
      let persisted = true;
      try { await saveGeneratedImage(targetId, url); }
      catch { persisted = false; }
      setChars(cs => cs.map(c => c.id === targetId
        ? { ...c, imageUrl: url, updatedAt: Date.now(), version: c.version + 1 } : c));
      setGenerated(true);
      setGenPreview({ url, name: targetName, persisted,
        loadError: loadable ? undefined : '供应商返回了图片地址，但浏览器加载不出来（可能是地址过期、需登录或跨域拦截）。点「下载/打开原图」试试，或换图片模型重新生成。' });
      if (loadable && cloudUser) {
        try {
          const rec = await cloudRecordGeneration({ charId: targetId, kind: 'image', model: settings.imageModel,
            prompt: compilePrompts(current).image, dataUrl: await compressForCloud(url) });
          if (rec.image) {
            const cloudUrl = rec.image.url;
            setChars(cs => cs.map(c => c.id === targetId ? { ...c, imageUrl: cloudUrl } : c));
            setGenPreview(p => p ? { ...p, url: cloudUrl } : p);
            refreshGenerations();
          }
        } catch (e) { showNotice(`定妆图已生成并存本地，但上云失败：${e instanceof Error ? e.message : e}`, 'error'); }
      }
      if (loadable && persisted) showNotice('三视图定妆图已生成并保存，大图预览已打开，工作台与舞台主图也已替换。', 'success');
      else if (loadable) showNotice('定妆图已生成并显示，但保存到本地失败：请在预览里立即下载备份，刷新后可能消失。', 'error');
      else showNotice('供应商已返回，但图片加载不出来，已打开预览说明原因，未冒充成功。', 'error');
    } catch (e) {
      showNotice(`生成失败，供应商错误原文：${String(e instanceof Error ? e.message : e).slice(0, 1000)}`, 'error', 'settings');
    } finally { setBusy(''); setImageGenerating(false); }
  }

  async function downloadGenerated(url: string, name: string) {
    try {
      if (url.startsWith('data:')) {
        const a = document.createElement('a'); a.href = url;
        a.download = `${name}-定妆图.png`; a.click(); return;
      }
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      download(await res.blob(), `${name}-定妆图.png`);
    } catch {
      window.open(url, '_blank', 'noreferrer');
      showNotice('浏览器无法直接下载该图，已在新标签打开原图，可右键另存。', 'error');
    }
  }

  async function pullModels() {
    if (!settings.apiKey.trim()) { setModelsError('先填密钥，再拉取模型列表。'); return; }
    setFetchingModels(true); setModelsError('');
    try {
      const ids = await fetchModels(settings);
      setSettings(prev => {
        const enabledModels = prev.enabledModels.filter(m => ids.includes(m));
        return { ...prev, availableModels: ids, modelsFetchedAt: Date.now(), enabledModels,
          model: enabledModels.includes(prev.model) ? prev.model : '',
          imageModel: enabledModels.includes(prev.imageModel) ? prev.imageModel : '' };
      });
      setNotice(`已从 ${providerLabel(settings)} 实时拉取 ${ids.length} 个模型，勾选启用后才能用于生成。`);
    } catch (e) {
      const msg = `拉取失败，供应商错误原文：${String(e instanceof Error ? e.message : e).slice(0,1000)}`; setModelsError(msg); showNotice(msg, 'error');
    } finally { setFetchingModels(false); }
  }

  function speak() {
    if (!current) return;
    const u = new SpeechSynthesisUtterance(line || current.personaLayer.catchphrase);
    u.lang = 'zh-CN'; u.pitch = Math.max(0, Math.min(2, current.voice.pitch)); u.rate = Math.max(0.5, Math.min(2, current.voice.rate));
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    setNotice(`正在试听：${current.voice.timbre}（浏览器语音合成）`);
  }

  function download(blob: Blob, name: string) {
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  function exportJSON() {
    if (!current) return;
    const pack = { spec:'actor-pack/2.0', exportedAt:new Date().toISOString(), character: current, prompts: compilePrompts(current),
      recipe:{ body:current.body, hair:current.hair, makeup:current.makeup, costume:current.costume, expression:current.expression,
        voice:current.voice, action:current.action, style:current.style, accessory:current.accessory } };
    download(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}), `${current.name}-角色包.json`);
  }
  function exportCard() {
    if (!current) return;
    const svgs = triRef.current?.querySelectorAll('svg');
    const canvas = document.createElement('canvas'); canvas.width=1500; canvas.height=900;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle='#0b0c12'; ctx.fillRect(0,0,1500,900);
    ctx.fillStyle='#f2ead8'; ctx.font='bold 46px sans-serif'; ctx.fillText(`${current.name} · 三视图定妆卡`,56,78);
    ctx.fillStyle='#9aa0b4'; ctx.font='24px sans-serif'; ctx.fillText(lookText(current).slice(0,52),56,120);
    const drawInfo = () => {
      ctx.font='23px sans-serif'; ctx.fillStyle='#c8ccda';
      const lines=[`本体 ${current.body.gender} ${current.body.age} ${current.body.faceShape} ${current.body.temperament}　发型 ${current.hair.color}${current.hair.style}　妆容 ${current.makeup.style}`,
        `服装 ${current.costume.color}${current.costume.material}${current.costume.outfit}（${current.costume.era}）　表情 ${current.expression.base}　动作 ${current.action.signature}`,
        `声音 ${current.voice.timbre} ${current.voice.accent}　画风 ${current.style||'写实摄影'}　配饰 ${current.accessory||'无'}`];
      lines.forEach((l,i)=>ctx.fillText(l,56,800+i*36));
      canvas.toBlob(b=>b&&download(b,`${current.name}-三视图定妆卡.png`));
    };
    const photo = triRef.current?.querySelector('img');
    if (photo) {
      const img = new Image();
      img.onload = () => { ctx.drawImage(img, 180, 140, 1140, 620); drawInfo(); };
      img.onerror = () => drawInfo();
      img.src = photo.src;
    } else if (svgs && svgs.length) {
      let done = 0;
      svgs.forEach((svg,i) => {
        const img = new Image();
        img.onload = () => { ctx.drawImage(img, 120+i*440, 150, 340, 600); if (++done===svgs.length) drawInfo(); };
        img.onerror = () => { if (++done===svgs.length) drawInfo(); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      });
    } else drawInfo();
  }

  const allAssets: Asset[] = useMemo(() => [
    ...myAssets.map(m => ({ id:m.id, category:'角色卡' as AssetCategory, name:`我的资产 · ${m.name}`, tags:m.tags, mine:true,
      promptZh:`我的角色资产：${m.name}`, promptEn:`my actor asset: ${m.name}`, colors:['#8b7cf6','#23232a'], library:'character', libraryLabel:'角色卡', taxonomyCategory:'都市职场', subcategory:'我的资产', palette:['#8b7cf6','#23232a'], source:'self-generated', nsfw:false, searchText:`我的资产 ${m.name} ${m.tags.join(' ')}`.toLowerCase(),
      apply:(c:Character)=>{ const keep={id:c.id,name:c.name}; return {...JSON.parse(JSON.stringify(m.snapshot)),...keep,example:false}; } })),
    ...SEED_ASSETS,
  ], [myAssets]);
  const matchQ = (a: Asset) => !assetQ || (a.searchText || (a.name+a.tags.join(' ')+a.promptZh).toLowerCase()).includes(assetQ.toLowerCase());
  const visibleAssets = allAssets.filter(a => !safeMode || !a.nsfw);
  const inCat = visibleAssets.filter(a =>
    (libKey==='all' || (libKey==='mine' ? a.mine : a.library===libKey)) &&
    (taxCat==='全部' || a.taxonomyCategory===taxCat || a.subcategory===taxCat || a.section===taxCat || a.hairLength===taxCat || a.system===taxCat) &&
    matchQ(a));
  const crossCat = !!assetQ && libKey!=='all' && inCat.length===0;
  const denomAssets = libKey==='all' ? visibleAssets
    : libKey==='mine' ? visibleAssets.filter(a=>a.mine)
    : visibleAssets.filter(a=>a.library===libKey &&
        (taxCat==='全部' || a.taxonomyCategory===taxCat || a.subcategory===taxCat || a.section===taxCat || a.hairLength===taxCat || a.system===taxCat));
  const filteredAssets = crossCat ? visibleAssets.filter(matchQ) : inCat;
  const activeLib = LIBRARIES.find(l => l.key === libKey);
  const recipeSlots = recipeMode==='free'
    ? [['portrait','人像'],['costume','服装'],['pose','姿势']] as const
    : [['character','角色卡'],['pose','姿势'],['costume','换装(可选)']] as const;
  function addToRecipe(a: Asset) {
    const slot = a.library==='portrait' ? 'portrait' : a.library==='costume' ? 'costume'
      : a.library==='pose' ? 'pose' : a.library==='character' ? 'character' : '';
    if (!slot) { applyAsset(a); setNotice(`已直接应用定妆素材：${a.name}`); return; }
    if (slot==='character') setRecipeMode('card');
    if (slot==='portrait') setRecipeMode('free');
    setRecipe(r => ({ ...r, [slot]: a }));
    setNotice(`已加入配方（${({portrait:'人像',costume:'服装',pose:'姿势',character:'角色卡'} as Record<string,string>)[slot]||slot}）：${a.name}`);
  }
  function applyRecipe() {
    const order = recipeMode==='free' ? ['portrait','costume','pose'] : ['character','pose','costume'];
    const picked = order.map(k => recipe[k]).filter(Boolean) as Asset[];
    if (!picked.length) { setNotice('配方是空的，先在素材卡上点「加入配方」。'); return; }
    picked.forEach(a => applyAsset(a));
    setNotice(`配方已应用到「${current.name}」：${picked.map(a=>a.name).join(' + ')} · 画风 ${stylePreset}`);
    setView('workbench');
  }
  function exportRecipeSheet() {
    const picked = (recipeMode==='free' ? ['portrait','costume','pose'] : ['character','pose','costume'])
      .map(k => recipe[k]).filter(Boolean) as Asset[];
    const canvas = document.createElement('canvas'); canvas.width=1800; canvas.height=1200;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle='#111116'; ctx.fillRect(0,0,1800,1200);
    ctx.fillStyle='#f2ead8'; ctx.font='bold 52px sans-serif';
    ctx.fillText(`角匠参考拼图 · ${current.name}`,64,92);
    ctx.font='26px sans-serif'; ctx.fillStyle='#9aa0b4';
    ctx.fillText(`${recipeMode==='free'?'自由组合 人像+服装+姿势':'角色卡模式 角色卡+姿势'} · 画风 ${stylePreset} · ${lookText(current)}`,64,140);
    const finish = () => {
      ctx.font='24px sans-serif'; ctx.fillStyle='#c8ccda';
      const prompt = `结构化提示词：${stylePreset}，${lookText(current)}。${picked.map(a=>a.promptZh).join('；')}${recipeMode==='card'?'。保持同一角色一致性，不要网格拼贴、不要拆解图。':''}`;
      for (let i=0;i<Math.ceil(prompt.length/62);i++) ctx.fillText(prompt.slice(i*62,(i+1)*62),64,1010+i*36);
      canvas.toBlob(b=>b&&download(b,`${current.name}-参考拼图.png`));
    };
    if (!picked.length) { finish(); return; }
    let done=0;
    picked.forEach((a,i)=>{
      const x=64+i*580, y=190, w=540, h=760;
      ctx.fillStyle=a.colors[0]||'#333'; ctx.fillRect(x,y,w,h);
      ctx.fillStyle='#fff'; ctx.font='bold 30px sans-serif'; ctx.fillText(a.name.slice(0,18),x+24,y+h-64);
      ctx.font='22px sans-serif'; ctx.fillText(`${a.libraryLabel||a.category} · ${a.taxonomyCategory||''}${a.image?' · 真实图':' · 色卡示意'}`,x+24,y+h-26);
      if (a.image) { const img=new Image(); img.onload=()=>{ctx.drawImage(img,x,y,w,h-110); if(++done===picked.length)finish();};
        img.onerror=()=>{if(++done===picked.length)finish();}; img.src=a.image; }
      else if (++done===picked.length) finish();
    });
  }

  const checks = current ? qualityChecks(current) : [];
  const prompts = current ? compilePrompts(current) : {image:'',video:'',voice:''};
  const activeTab = PARAM_TABS.find(t => t.key === tab) || PARAM_TABS[0];
  const tabAssets = activeTab.assetCat ? allAssets.filter(a => a.category === activeTab.assetCat) : [];

  // 360 角度 -> 视角
  const norm = ((angle % 360) + 360) % 360;
  const stageView: FigureView = norm < 28 || norm >= 332 ? 'front'
    : norm < 68 || norm >= 292 ? 'three-quarter'
    : norm < 112 || norm >= 248 ? 'side' : 'back';
  const flip = norm > 180 ? -1 : 1;
  const stageImg = (() => {
    if (current.imageUrl && /^(https?:|data:)/.test(current.imageUrl)) return current.imageUrl;
    const costumeImg = costumeRealImage(current.costume);
    const isDemoHanfu = current.costume.outfit === '汉服' && current.costume.color === '月白'
      && (current.id === 'preset-4' || current.imageUrl?.includes('threeview'));
    if (isDemoHanfu) return stageView==='side' ? '/assets/threeview-side.webp'
      : stageView==='back' ? '/assets/threeview-back.webp' : '/assets/threeview-front.webp';
    if (costumeImg) return costumeImg; // 舞台延续当前服装真实图，不回月白汉服
    if (current.imageUrl?.startsWith('/assets/card-') || isIdbMarker(current.imageUrl)) return '';
    return current.imageUrl && !current.imageUrl.includes('threeview') ? current.imageUrl : '';
  })();
  const squash = 0.72 + 0.28 * Math.abs(Math.cos(norm * Math.PI / 180));

  const chipRow = (layer: LayerKey, field: string) => (
    <div className="field" key={field}>
      <label>{FIELD_LABELS[field] || field}</label>
      <div className="chips">{(OPTIONS[layer]?.[field] || []).map(o => {
        const thumb = OPTION_THUMBS[layer]?.[field]?.[o];
        return <button key={o} className={((current[layer] as Record<string,unknown>)[field]===o?'chip on':'chip')+(thumb?' chip-thumb':'')}
          onClick={()=>setField(layer,field,o)}>{thumb
            ? <img className="chip-img" src={thumb} alt={o} loading="lazy"/>
            : COLOR_DOT[o] && <i className="cdot" style={{background:COLOR_DOT[o]}}/>}{o}</button>; })}</div>
    </div>
  );

  // 分享只读链接公开打开，不进任何工作界面
  if (shareToken && authState !== 'authed')
    return <ShareGate character={sharedChar} error={shareError} look={sharedChar ? lookText(sharedChar) : ''}/>;
  if (authState === 'checking')
    return <GateChecking error={checkError} slow={checkSlow}
      onRetry={checkAuth} onGoLogin={() => { setCheckError(''); setAuthState('guest'); }}/>;
  // 注册/重置成功：先保存恢复码才进入
  if (pendingRecovery && pendingRecovery.source !== 'settings')
    return <RecoveryCodeSave code={pendingRecovery.code} email={pendingRecovery.user.email}
      source={pendingRecovery.source} variant="page"
      onDone={() => { const user = pendingRecovery.user; setPendingRecovery(null); enterApp(user); }}/>;
  if (authState === 'guest' || !cloudUser) {
    return <AuthPage initialEmail={lastEmail} rememberDefault={rememberPref}
      busy={authBusy} serverError={authError} info={authInfo}
      onClearServerError={() => setAuthError('')}
      onLogin={(email, password, remember) => handleAuth('login', email, password, remember)}
      onRegister={(email, password, remember) => handleAuth('register', email, password, remember)}
      onReset={(email, recoveryCode, newPassword, remember) => handleAuth('reset', email, newPassword, remember, recoveryCode)}/>;
  }
  if (!current) return <div className="app"><p style={{padding:40}}>暂无角色，请刷新。</p></div>;

  return (
    <div className="app theme-space" data-theme="space">
      <div className="ambient" aria-hidden>{Array.from({length:26}).map((_,i)=><i key={i} style={{left:`${(i*37)%100}%`,top:`${(i*53)%100}%`,animationDelay:`${(i%9)*0.7}s`,animationDuration:`${7+(i%6)}s`}}/>)}</div>
      <header className="topbar">
        <div className="brand"><span className="logo">角</span>
          <div><h1>角匠</h1><p>AI 演员 · 三视图定妆 × 360° 多视角舞台</p></div></div>
        <nav>
          {([['workbench','三视图工作台'],['stage','360° 多视角舞台'],['assets',`参考素材库 ${visibleAssets.length}`],['library','我的角色'],['settings','设置']] as [View,string][]).map(([v,l]) =>
            <button key={v} className={view===v?'nav on':'nav'} onClick={()=>setView(v)}>{l}</button>)}
          <button className="nav" onClick={()=>setView('settings')} title="账号与云同步">
            {`${cloudUser.email} · ${syncState==='synced'?'已同步':syncState==='error'?'同步失败':'同步中…'}`}</button>
        </nav>
      </header>
      {notice && <div className={`toast toast-${notice.kind}`} role={notice.kind==='error'?'alert':'status'}>
        <span>{notice.text}</span>
        {notice.action==='settings' && view!=='settings' && <button className="toast-action" onClick={()=>setView('settings')}>去设置</button>}
        <button aria-label="关闭提示" onClick={()=>setNoticeState(null)}>×</button></div>}
      {busy && <div className="toast toast-busy" role="status"><span className="toast-spin" aria-hidden/><span>{busy}</span></div>}

      {(view==='workbench' || view==='stage') && (() => {
        const p: ThemeProps = {
          mode: view, current, chars,
          onSelectChar: id => { setCurrentId(id); setGenerated(false); },
          setField, update, applyAsset, allAssets,
          generated, generating, generateCharacter, generateImage,
          goStage: () => { setView('stage'); setAutoRotate(true); },
          goWorkbench: () => setView('workbench'),
          goAssets: () => setView('assets'),
          openExport: () => setShowExport(true),
          speak, line, setLine, personaInput, setPersonaInput, createFromPersona,
          hasApiKey: !!settings.apiKey.trim(), imageGenerating, hasImageModel: !!settings.imageModel,
          angle, setAngle: fn => setAngle(fn), autoRotate, setAutoRotate,
          light, setLight, stageView, flip, squash, stageImg, norm,
          checks, prompts, triRef, notify: setNotice,
          openAssetDetail: (a: Asset) => openDetail(allAssets.filter(x => x.image), a),
        };
        return <SpaceTheme {...p}/>;
      })()}

      {view==='assets' && (
        <main className="page">
          <h2>参考素材库 <span className="count">{filteredAssets.length} / {denomAssets.length} 条（当前分类）{safeMode && allAssets.length>visibleAssets.length ? `（安全模式隐藏 ${allAssets.length-visibleAssets.length}）` : ''}</span></h2>
          <p className="hint">结构复刻四库（角色卡13分类 / 姿势4体系26分类5视角白模+深度图字段 / 服装9分类{COSTUME_TAG_SYSTEM.length}标签 / 人像2分区4发长51发型）+ 定妆五库（妆容/表情/声音/配饰/本体）。图片全部自生成：带真实图为真实素材，无图明确标注色卡示意，不冒充。点选应用到「{current.name}」，或加入配方双模式组合。</p>
          <div className="persona-row search">
            <input value={assetQ} onChange={e=>setAssetQ(e.target.value)} placeholder="跨库搜索：旗袍 / 汉服 / 回眸 / 烟熏 / 国风雅韵 / 正脸参考…"/>
            <label className="safe-toggle"><input type="checkbox" checked={safeMode} onChange={e=>setSafeMode(e.target.checked)}/> 安全模式（隐藏性感系）</label>
            <button onClick={()=>{const a=visibleAssets[Math.floor(Math.random()*visibleAssets.length)]; if(a) addToRecipe(a);}}>随机</button>
            <button onClick={()=>{const pool=visibleAssets.filter(a=>a.image); const a=pool[Math.floor(Math.random()*pool.length)]; if(a){applyAsset(a); setView('workbench');}}}>手气不错</button>
          </div>
          {crossCat && <p className="hint">当前库无匹配，已自动跨全库搜索到 {filteredAssets.length} 条。</p>}
          {(['四库','定妆五库','预设'] as const).map(group => (
            <div key={group} className="lib-group">
              <span className="lib-group-label">{group}</span>
              <div className="chips big">
                {group==='四库' && <button className={libKey==='all'?'chip on':'chip'} onClick={()=>{setLibKey('all');setTaxCat('全部');}}>全部 {visibleAssets.length}</button>}
                {group==='四库' && <button className={libKey==='mine'?'chip on':'chip'} onClick={()=>{setLibKey('mine');setTaxCat('全部');}}>我的资产 {myAssets.length}</button>}
                {LIBRARIES.filter(l=>l.group===group).map(l =>
                  <button key={l.key} title={l.note} className={libKey===l.key?'chip on':'chip'}
                    onClick={()=>{setLibKey(l.key);setTaxCat('全部');}}>
                    {l.label} {visibleAssets.filter(a=>a.library===l.key).length}
                  </button>)}
              </div>
            </div>
          ))}
          {activeLib && <p className="hint">{activeLib.label}：{activeLib.note}</p>}
          {activeLib && (
            <div className="chips">
              <button className={taxCat==='全部'?'chip on':'chip'} onClick={()=>setTaxCat('全部')}>全部分类</button>
              {activeLib.categories.filter(cat => !safeMode || !['纯欲辣妹','泳装度假','内衣睡衣','性感穿搭'].includes(cat)).map(cat => {
                const n = visibleAssets.filter(a=>a.library===activeLib.key && (a.taxonomyCategory===cat||a.subcategory===cat||a.section===cat)).length;
                return (
                <button key={cat} disabled={n===0} title={n===0?'该分类暂无条目，待补图扩容':''}
                  className={taxCat===cat?'chip on':'chip'} onClick={()=>setTaxCat(cat)}>
                  {cat} {n===0 ? '待补' : n}
                </button>); })}
              {activeLib.key==='pose' && POSE_SYSTEMS.filter(sys => !safeMode || !sys.includes('性感')).map(sys =>
                <button key={sys} className={taxCat===sys?'chip on':'chip'} onClick={()=>setTaxCat(sys)}>{sys}</button>)}
              {activeLib.key==='portrait' && HAIR_LENGTHS.map(len =>
                <button key={len} className={taxCat===len?'chip on':'chip'} onClick={()=>setTaxCat(len)}>{len}</button>)}
            </div>
          )}
          {activeLib?.key==='pose' && <p className="hint">姿势字段：体系 / 分类 / 姿势编号 / 视角（{POSE_ANGLES.join('/')}）/ 白模图 / 深度图（派生字段，真实白模图逐批补齐中，无图条目为色卡示意）。</p>}
          <section className="recipe-bar" aria-label="一键加入配方">
            <div className="chips">
              <button className={recipeMode==='free'?'chip on':'chip'} onClick={()=>setRecipeMode('free')}>自由组合：人像+服装+姿势</button>
              <button className={recipeMode==='card'?'chip on':'chip'} onClick={()=>setRecipeMode('card')}>角色卡模式：角色卡+姿势</button>
              <select value={stylePreset} onChange={e=>setStylePreset(e.target.value)} aria-label="画风预设">
                {STYLE_PRESETS_12.map(s=><option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="recipe-slots">
              {recipeSlots.map(([slot,label]) => (
                <span key={slot} className="recipe-slot">{label}：{recipe[slot]
                  ? <>{recipe[slot]!.image && <img src={recipe[slot]!.image} alt=""/>}{recipe[slot]!.name}
                      <button aria-label={`移除${label}`} onClick={()=>setRecipe(r=>({...r,[slot]:undefined}))}>×</button></>
                  : '未选'}</span>
              ))}
              <button className="primary" onClick={applyRecipe}>应用配方到角色</button>
              <button onClick={exportRecipeSheet}>导出参考拼图 1800×1200</button>
            </div>
          </section>
          <section className="asset-grid">
            {filteredAssets.slice(0, assetLimit).map(a => (
              <article key={a.id} className="asset">
                <div className="asset-thumb" role="button" tabIndex={0} title={`点击查看详情：${a.name}`}
                  style={{background:`linear-gradient(150deg, ${a.colors[0]||'#888'} 0%, ${a.colors[1]||'#333'} 78%)`, cursor:'pointer'}}
                  onClick={()=>openDetail(filteredAssets, a)}
                  onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDetail(filteredAssets, a);}}}>
                  {a.image
                    ? <><img className={`asset-img${a.category==='表情'||a.category==='妆容'?' face':''}`} src={a.image} alt={a.name} loading="lazy"/><span className="real-badge">真实素材</span></>
                    : <><span className="thumb-glyph">{(a.libraryLabel||a.category).slice(0,2)}</span>
                      <span className="swatches">{a.colors.map((col,i)=><i key={i} style={{background:col}}/>)}</span></>}
                </div>
                <span className="badge">{a.mine?'我的资产':`${a.libraryLabel||a.category} · ${a.taxonomyCategory||a.category}`}{a.image?' · 真实图':' · 色卡示意'}</span>
                <h3>{a.name}</h3>
                <div className="tags">{a.tags.slice(0,5).map(t=><span key={t}>{t}</span>)}</div>
                <p className="prompt-zh">{a.promptZh}</p>
                {a.library==='pose' && <p className="hint">{a.system} · {a.poseNo} · 视角{a.angle} · 白模{a.image?'真实图':'示意'} / 深度图{a.depthImage?'有':'待派生'}</p>}
                {a.library==='portrait' && <p className="hint">{a.section} · {a.hairLength} · {a.hairstyle}{a.featured?' · 精选':''}{a.popular?' · 热门':''}</p>}
                {a.library==='character' && <p className="hint">{a.style} · {a.gender} · {a.breakdown}</p>}
                <div className="cta-row">
                  <button className="primary" onClick={()=>{applyAsset(a); setView('workbench');}}>应用到三视图</button>
                  <button onClick={()=>addToRecipe(a)}>加入配方</button>
                </div>
              </article>))}
          </section>
          {filteredAssets.length > assetLimit && (
            <p className="hint">已显示 {assetLimit} / {filteredAssets.length} 条（分页加载防卡顿）
              <button onClick={()=>setAssetLimit(n=>n+120)}>加载更多</button>
              <button onClick={()=>setAssetLimit(filteredAssets.length)}>全部显示</button>
            </p>)}
          {filteredAssets.length===0 && <p className="hint">没有匹配素材，换个关键词{safeMode?'，或关闭安全模式看性感系分类':''}。</p>}
        </main>
      )}

      {view==='library' && (
        <main className="page">
          <h2>我的角色</h2>
          <section className="grid">
            {chars.map(c => (
              <article key={c.id} className="card" onClick={()=>{setCurrentId(c.id);setGenerated(false);setView('workbench');}}>
                <div className="card-img">{c.imageUrl && !isIdbMarker(c.imageUrl)
                  ? <img src={c.imageUrl} alt={c.name} onError={e=>{e.currentTarget.style.display='none';}}/>
                  : <Figure c={c} view="front" height={240}/>}</div>
                <div className="card-body">
                  <h3>{c.name} {c.example && <span className="badge">示例</span>}</h3>
                  <p>{c.persona}</p>
                  <div className="tags">{c.tags.map(t=><span key={t}>{t}</span>)}</div>
                  <p className="hint">完整度 {completeness(c)}% · v{c.version}{completenessMissing(c).length ? ` · 缺失：${completenessMissing(c).join('、')}` : ' · 全套齐备'}</p>
                  <div className="card-actions" onClick={e=>e.stopPropagation()}>
                    <button onClick={()=>{setCurrentId(c.id);setView('stage');setAutoRotate(true);}}>360° 多视角舞台</button>
                    <button onClick={()=>{const n=JSON.parse(JSON.stringify(c));n.id=uid();n.name+=' 副本';n.example=false;setChars(cs=>[n,...cs]);}}>复制</button>
                    <button onClick={()=>{setMyAssets(a=>[{id:uid(),name:c.name,tags:c.tags,snapshot:JSON.parse(JSON.stringify(c))},...a]);setNotice('已存入我的资产。');}}>存资产</button>
                    <button onClick={()=>shareCharacter(c)}>分享</button>
                    {!c.example && <button className="danger" onClick={()=>{if(confirm('删除该角色？')){setChars(cs=>cs.filter(x=>x.id!==c.id)); if(cloudUser) cloudDeleteCharacter(c.id).catch(e=>{ if (!isAuthExpiredError(e)) showNotice(`云端删除角色失败：${e instanceof Error ? e.message : e}，刷新后该角色可能还在。`, 'error'); });}}}>删除</button>}
                  </div>
                </div>
              </article>))}
          </section>
        </main>
      )}

      {view==='settings' && (
        <main className="page settings">
          <h2>模型供应商</h2>
          <p className="hint">密钥只存本地浏览器，不上传服务器。填密钥并勾选启用模型后：一句话大模型配齐、真人三视图图生成；不填：本地规则 + 示意预览。模型列表实时拉取供应商最新可用模型，不写死。</p>
          <div className="provider-cards" role="radiogroup" aria-label="选择供应商">
            <button className={settings.provider==='grooroute'?'provider-card on':'provider-card'} role="radio" aria-checked={settings.provider==='grooroute'}
              onClick={()=>setSettings(prev=>normalizeSettings({...prev, provider:'grooroute', baseUrl:GROOROUTE_BASE_URL, availableModels:[], enabledModels:[], model:'', imageModel:''}))}>
              <strong>GrooRoute</strong><span>预设供应商 · OpenAI 兼容</span><span>{GROOROUTE_BASE_URL}</span>
            </button>
            <button className={settings.provider==='custom'?'provider-card on':'provider-card'} role="radio" aria-checked={settings.provider==='custom'}
              onClick={()=>setSettings(prev=>({...prev, provider:'custom', baseUrl: prev.provider==='custom' ? prev.baseUrl : '', availableModels:[], enabledModels:[], model:'', imageModel:''}))}>
              <strong>自定义供应商</strong><span>OpenAI 兼容接口</span><span>地址与密钥自己填</span>
            </button>
          </div>
          {settings.provider==='grooroute' && (
            <p className="hint">还没有 GrooRoute 账号？
              <a className="signup-btn" href={GROOROUTE_SIGNUP_URL} target="_blank" rel="noreferrer">注册 GrooRoute</a>
              注册后在控制台创建密钥，填到下面即可。</p>
          )}
          {settings.provider==='custom' && (
            <label className="set-field">模型服务地址（OpenAI 兼容，如 https://api.openai.com/v1）
              <input type="text" value={settings.baseUrl} placeholder="https://…/v1"
                onChange={e=>setSettings(prev=>({...prev, baseUrl:e.target.value}))}/></label>
          )}
          <label className="set-field">{providerLabel(settings)} 密钥
            <input type="password" value={settings.apiKey} placeholder="只存本地浏览器"
              onChange={e=>{ const v=e.target.value; if (!v.trim()) setModelsError(''); setSettings(prev=>({...prev, apiKey:v})); }}/></label>
          <div className="cta-row">
            <button className="primary"
              disabled={fetchingModels || !settings.apiKey.trim() || (settings.provider==='custom' && !settings.baseUrl.trim())}
              title={fetchingModels ? '正在拉取模型列表，请稍候'
                : !settings.apiKey.trim() ? `先填写 ${providerLabel(settings)} 密钥，才能拉取模型列表`
                : settings.provider==='custom' && !settings.baseUrl.trim() ? '先填写模型服务地址，才能拉取模型列表'
                : '实时拉取供应商最新可用模型'}
              onClick={pullModels}>
              {fetchingModels ? '正在拉取模型…' : '拉取最新模型列表'}</button>
            {!fetchingModels && !settings.apiKey.trim() && <span className="hint">先填写密钥，才能拉取模型列表。</span>}
            {!fetchingModels && settings.apiKey.trim() && settings.provider==='custom' && !settings.baseUrl.trim() &&
              <span className="hint">先填写模型服务地址，才能拉取模型列表。</span>}
            {settings.modelsFetchedAt > 0 && <span className="hint">上次拉取 {new Date(settings.modelsFetchedAt).toLocaleString()} · 共 {settings.availableModels.length} 个 · 已启用 {settings.enabledModels.length} 个</span>}
          </div>
          {modelsError && <p className="models-error" role="alert">{modelsError}</p>}
          {settings.availableModels.length > 0 && (
            <>
              <label className="set-field">搜索模型
                <input type="text" value={modelQ} onChange={e=>setModelQ(e.target.value)} placeholder="输入模型名过滤"/></label>
              <div className="model-list" aria-label="模型列表，勾选启用">
                {settings.availableModels.filter(id=>id.toLowerCase().includes(modelQ.trim().toLowerCase())).map(id => (
                  <label key={id} className="model-row">
                    <input type="checkbox" checked={settings.enabledModels.includes(id)}
                      onChange={e=>setSettings(prev=>toggleEnabled(prev, id, e.target.checked))}/>
                    <span className="model-id">{id}</span>
                    <span className="badge">{classifyModel(id)==='image' ? '图片' : '文本'}</span>
                  </label>
                ))}
                {settings.availableModels.filter(id=>id.toLowerCase().includes(modelQ.trim().toLowerCase())).length===0 &&
                  <p className="hint">没有匹配的模型，换个关键词。</p>}
              </div>
            </>
          )}
          <label className="set-field">文本模型（一句话配齐用，只出已启用）
            <select value={settings.model} onChange={e=>setSettings(prev=>({...prev, model:e.target.value}))}>
              <option value="">未选择（用本地规则配齐）</option>
              {settings.enabledModels.map(id=><option key={id} value={id}>{id}{classifyModel(id)==='image' ? '（图片类）' : ''}</option>)}
            </select></label>
          <label className="set-field">图片模型（三视图定妆图用，只出已启用）
            <select value={settings.imageModel} onChange={e=>setSettings(prev=>({...prev, imageModel:e.target.value}))}>
              <option value="">未选择（示意预览）</option>
              {settings.enabledModels.map(id=><option key={id} value={id}>{id}{classifyModel(id)==='text' ? '（文本类）' : ''}</option>)}
            </select></label>
          <p className="hint">生成前会确认次数与计费：配齐 1 次文本调用、定妆图 1 张。报错直接显示供应商原文（如额度不足 403）。角色自动同步云端，换设备登录读回。</p>
          <h2>账号与云同步</h2>
          {cloudUser ? <>
            <p className="hint">已登录 {cloudUser.email} · 同步状态：{syncState==='synced'?'已同步':syncState==='syncing'?'同步中…':syncState==='error'?'同步失败，检查网络后改动任意参数会重试':'本地'}。角色自动同步到云端，生成图自动上云。供应商密钥仍只存本地浏览器，不上传服务器；退出登录会清除本机角色、设置、供应商密钥与生成图。</p>
            {sessionExpiresAt !== null && sessionExpiresAt !== '' &&
              <p className="hint">本次登录到期时间：{formatExpiry(sessionExpiresAt)}。到期后会回到登录页，重新登录即可继续。</p>}
            {accountLimits && Object.keys(accountLimits).length > 0 &&
              <p className="hint">账号额度：{Object.entries(accountLimits).map(([k, v]) => {
                const label = ({ characters:'角色数', maxCharacters:'角色上限', images:'图片数', maxImages:'图片上限',
                  imageBytes:'图片空间', imageQuotaBytes:'图片空间上限', generations:'生成次数',
                  generationsPerDay:'每日生成上限', dailyGenerations:'每日生成上限' } as Record<string,string>)[k] || k;
                const val = typeof v === 'number' && /bytes/i.test(k) ? `${(v/1048576).toFixed(0)}MB` : String(v);
                return `${label} ${val}`;
              }).join(' · ')}</p>}
            {accountInfo && <p className="account-info" role="status">{accountInfo}</p>}
            <div className="cta-row account-actions">
              <button className="primary" onClick={migrateLocalToCloud}>一键迁移本地角色与生成图上云</button>
              <button onClick={()=>refreshGenerations(false)}>刷新生成记录</button>
              <button onClick={doLogout}>退出登录</button>
            </div>
            {cloudUsage && <p className="hint">云端图片已用 {(cloudUsage.used/1048576).toFixed(1)}MB / {(cloudUsage.quota/1048576).toFixed(0)}MB</p>}
            {generations.length > 0 && <div className="model-list" aria-label="生成记录">
              {generations.map(g => <div key={g.id} className="model-row">
                {g.image_id && <img src={`/api/images/${g.image_id}`} alt="生成图" style={{width:64,height:64,objectFit:'cover',borderRadius:8}}/>}
                <span className="model-id">{new Date(g.created_at).toLocaleString()} · {g.model || g.kind}</span>
                <span className="badge">{g.kind}</span></div>)}
            </div>}

            <section className="account-box" aria-label="修改密码">
              <h3>修改密码</h3>
              <p className="hint">新密码需 10–128 位、非常见弱密码、不含邮箱名。修改后恢复码不变。</p>
              <form onSubmit={submitChangePassword} noValidate>
                <PasswordInput id="change-current" name="current-password" label="当前密码" value={changeCurrent}
                  onChange={v=>{setChangeCurrent(v); setChangeErrors(f=>({...f,current:''}));}}
                  autoComplete="current-password" placeholder="请输入当前密码"
                  wrapperClass="set-field pw-field" error={changeErrors.current || undefined}/>
                <PasswordInput id="change-new" name="new-password" label="新密码（10–128 位）" value={changeNew}
                  onChange={v=>{setChangeNew(v); setChangeErrors(f=>({...f,next:''}));}}
                  autoComplete="new-password" placeholder="请设置新密码，10 位以上"
                  wrapperClass="set-field pw-field" error={changeErrors.next || undefined}/>
                <PasswordRules password={changeNew} email={cloudUser.email} confirm={changeConfirm}/>
                <PasswordInput id="change-confirm" name="confirm-password" label="确认新密码" value={changeConfirm}
                  onChange={v=>{setChangeConfirm(v); setChangeErrors(f=>({...f,confirm:''}));}}
                  autoComplete="new-password" placeholder="再输入一次新密码"
                  wrapperClass="set-field pw-field" error={changeErrors.confirm || undefined}/>
                {changeErrors.form && <p className="account-error" role="alert">⚠ {changeErrors.form}</p>}
                <button className="primary account-btn" type="submit" disabled={accountBusy==='change'}>
                  {accountBusy==='change' ? '正在修改…' : '修改密码'}</button>
              </form>
            </section>

            <section className="account-box" aria-label="恢复码">
              <h3>恢复码</h3>
              <p className="hint">忘记密码只能用恢复码重置，角匠没有邮件找回。恢复码丢了或怀疑泄露，就凭当前密码重新生成；生成后旧恢复码立即失效，新恢复码只显示一次。</p>
              <form onSubmit={submitRegenerateRecovery} noValidate>
                <PasswordInput id="recovery-password" name="current-password" label="当前密码" value={recoveryPw}
                  onChange={v=>{setRecoveryPw(v); setRecoveryError('');}}
                  autoComplete="current-password" placeholder="请输入当前密码确认本人操作"
                  wrapperClass="set-field pw-field" error={recoveryError || undefined}/>
                <button className="primary account-btn" type="submit" disabled={accountBusy==='recovery'}>
                  {accountBusy==='recovery' ? '正在生成…' : '重新生成恢复码'}</button>
              </form>
            </section>

            <section className="account-box" aria-label="登录设备">
              <h3>登录设备</h3>
              <p className="hint">怀疑账号在别的设备上还登录着，就退出所有设备；这台也会退出并清除本机数据，云端保留。</p>
              <button className="account-btn" onClick={doLogoutAll} disabled={accountBusy==='logoutAll'}>
                {accountBusy==='logoutAll' ? '正在退出…' : '退出所有设备'}</button>
            </section>

            <section className="account-box danger-zone" aria-label="删除账号">
              <h3>删除账号</h3>
              <p className="hint">删除后云端账号、角色与生成图不可恢复，本机数据也会清除。需要输入当前密码并二次确认。</p>
              <form onSubmit={submitDeleteAccount} noValidate>
                <PasswordInput id="delete-password" name="current-password" label="当前密码" value={deletePw}
                  onChange={v=>{setDeletePw(v); setDeleteError('');}}
                  autoComplete="current-password" placeholder="请输入当前密码确认删除"
                  wrapperClass="set-field pw-field" error={deleteError || undefined}/>
                <button className="danger account-btn" type="submit" disabled={accountBusy==='delete'}>
                  {accountBusy==='delete' ? '正在删除…' : '删除账号'}</button>
              </form>
            </section>
          </> : <p className="hint" role="alert">登录状态已失效，正在回到登录页，请重新登录后进入。</p>}
        </main>
      )}

{detail && (() => {
        const a = detail.list[detail.index];
        if (!a) return null;
        const fields: [string, string | undefined][] = [
          ['所属库', a.libraryLabel || a.category], ['分类', a.taxonomyCategory || a.category],
          ['子分类', a.subcategory !== (a.taxonomyCategory || a.category) ? a.subcategory : undefined], ['画风', a.style], ['性别', a.gender],
          ['穿搭摘要', a.outfitSummary], ['拆解版式', a.breakdown],
          ['姿势体系', a.system], ['姿势编号', a.poseNo], ['视角/角度', a.angle], ['组编号', a.groupId],
          ['季节', a.season && a.season !== (a.taxonomyCategory || a.category) ? a.season : undefined], ['单品', a.items?.join('、')], ['颜色', a.colorNames?.join('、')], ['材质', a.materials?.join('、')],
          ['分区', a.section], ['发长', a.hairLength], ['发型', a.hairstyle],
          ['精选/热门', [a.featured && '精选', a.popular && '热门'].filter(Boolean).join('、') || undefined],
          ['来源', a.source === 'self-generated' ? 'AI 自生成' : a.source],
        ];
        const copy = (text: string, label: string) =>
          navigator.clipboard?.writeText(text)
            .then(() => { setCopied(`已复制${label}提示词`); setTimeout(()=>setCopied(''), 2500); })
            .catch(() => { setCopied('复制失败，请手动选中文本'); setTimeout(()=>setCopied(''), 2500); });
        const img = a.library === 'pose' && poseDepth && a.depthImage ? a.depthImage : a.image;
        return createPortal(
        <div className="modal detail-modal" onClick={closeDetail} role="dialog" aria-label={`素材详情：${a.name}`}>
          <div className="modal-box detail-box" onClick={e=>e.stopPropagation()}>
            <button className="detail-close" aria-label="关闭详情" onClick={closeDetail}>×</button>
            <div className="detail-media" style={{background:`linear-gradient(150deg, ${a.colors[0]||'#888'}, ${a.colors[1]||'#333'})`}}>
              {img
                ? <img src={img} alt={a.name}/>
                : <div className="detail-swatches">{(a.palette || a.colors).map((col,i)=><i key={i} style={{background:col}}/>) }
                    <span>色卡示意（暂无真实图）</span></div>}
              {a.image && <span className="real-badge">{a.library==='pose' && poseDepth ? '深度图' : '真实素材'}</span>}
            </div>
            <div className="detail-info">
              <span className="badge">{a.mine?'我的资产':`${a.libraryLabel||a.category} · ${a.taxonomyCategory||a.category}`}{a.image?' · 真实图':' · 色卡示意'}</span>
              <h3>{a.name}</h3>
              <div className="tags">{[...new Set(a.tags)].map(t=><span key={t}>{t}</span>)}</div>
              <div className="detail-palette" aria-label="色卡">
                {(a.palette || a.colors).map((col,i)=><span key={i}><i style={{background:col}}/>{col}</span>)}
              </div>
              <dl className="detail-fields">
                {fields.filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <div className="detail-prompt"><strong>中文提示词</strong><p>{a.promptZh}</p>
                <button onClick={()=>copy(a.promptZh,'中文')}>复制中文</button></div>
              <div className="detail-prompt"><strong>英文提示词</strong><p>{a.promptEn}</p>
                <button onClick={()=>copy(a.promptEn,'英文')}>复制英文</button></div>
              {a.library==='pose' && a.depthImage && (
                <div className="cta-row">
                  <button className={!poseDepth?'primary':''} onClick={()=>setPoseDepth(false)}>白模</button>
                  <button className={poseDepth?'primary':''} onClick={()=>setPoseDepth(true)}>深度图</button>
                </div>)}
              {copied && <p className="detail-copied" role="status">{copied}</p>}
              <div className="cta-row detail-actions">
                <button disabled={detail.index<=0} onClick={()=>{setPoseDepth(false);setDetail(d=>d&&{...d,index:d.index-1});}}>← 上一条</button>
                <span>{detail.index+1} / {detail.list.length}</span>
                <button disabled={detail.index>=detail.list.length-1} onClick={()=>{setPoseDepth(false);setDetail(d=>d&&{...d,index:d.index+1});}}>下一条 →</button>
              </div>
              <div className="cta-row">
                <button className="primary" onClick={()=>{applyAsset(a); closeDetail(); setView('workbench');}}>应用到角色「{current.name}」</button>
                <button onClick={()=>addToRecipe(a)}>加入配方</button>
                <button onClick={closeDetail}>返回列表</button>
              </div>
            </div>
          </div>
        </div>, document.body);
      })()}

      {sharedChar && createPortal(
        <div className="modal gen-preview" role="dialog" aria-label="分享角色">
          <div className="modal-box gen-preview-box">
            <h3>{sharedChar.name} · 分享角色（只读）</h3>
            {sharedChar.imageUrl && <img className="gen-preview-img" src={sharedChar.imageUrl} alt={sharedChar.name}/>}
            <p>{sharedChar.persona}</p>
            <div className="tags">{(sharedChar.tags||[]).map(t=><span key={t}>{t}</span>)}</div>
            <p className="hint">{lookText(sharedChar)}</p>
            <div className="cta-row">
              <button className="primary" onClick={()=>{const copy={...JSON.parse(JSON.stringify(sharedChar)),id:uid(),name:sharedChar.name+'（分享导入）',example:false}; setChars(cs=>[copy,...cs]); setCurrentId(copy.id); setSharedChar(null); setView('workbench'); showNotice('已导入到我的角色，可继续定妆。','success');}}>导入到我的角色</button>
              <button onClick={()=>{setSharedChar(null); history.replaceState(null,'',location.pathname);}}>关闭</button>
            </div>
          </div>
        </div>, document.body)}
      {pendingRecovery && pendingRecovery.source==='settings' && createPortal(
        <RecoveryCodeSave code={pendingRecovery.code} email={pendingRecovery.user.email}
          source="settings" variant="modal" onDone={() => setPendingRecovery(null)}/>, document.body)}
      {genPreview && createPortal(
        <div className="modal gen-preview" onClick={()=>setGenPreview(null)} role="dialog" aria-label="生成定妆图预览">
          <div className="modal-box gen-preview-box" onClick={e=>e.stopPropagation()}>
            <h3>{genPreview.name} · 生成定妆图</h3>
            {genPreview.loadError
              ? <p className="models-error" role="alert">{genPreview.loadError}</p>
              : <img className="gen-preview-img" src={genPreview.url} alt={`${genPreview.name}生成定妆图`}/>}
            <p className="hint">{genPreview.persisted
              ? '已保存到本地（IndexedDB），刷新后仍在工作台/舞台/角色库显示。'
              : '保存到本地失败，请立即下载备份，刷新后可能消失。'}</p>
            <div className="cta-row">
              <button className="primary" onClick={()=>downloadGenerated(genPreview.url, genPreview.name)}>下载图片</button>
              <button onClick={()=>{setGenPreview(null); setView('stage');}}>去舞台展示</button>
              <button onClick={()=>setGenPreview(null)}>关闭（主图已替换）</button>
            </div>
          </div>
        </div>, document.body)}
      {showExport && (
        <div className="modal" onClick={()=>setShowExport(false)}>
          <div className="modal-box" onClick={e=>e.stopPropagation()}>
            <h3>导出角色包 · {current.name}</h3>
            <p>角色包文件含全套参考参数、角色配方与生图/视频/配音提示词；定妆卡为正/侧/背三视图合成图。</p>
            <div className="cta-row">
              <button className="primary" onClick={exportJSON}>下载角色包文件</button>
              <button className="primary" onClick={exportCard}>下载三视图定妆卡 PNG</button>
              <button onClick={()=>setShowExport(false)}>关闭</button>
            </div>
          </div>
        </div>
      )}
      <footer>角匠 · 三视图设计工作台 × 360° 多视角舞台（视角切换，非连续3D旋转） · 精选素材为 AI 生成真实图，其余色卡示意</footer>
    </div>
  );
}

function Slider({label,value,min,max,step=1,onChange}:{label:string;value:number;min:number;max:number;step?:number;onChange:(v:number)=>void}) {
  return <div className="field slider"><label>{label} <b>{value}</b></label>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>;
}
