// 角匠登录页（全新设计）：登录 / 注册 / 恢复码找回 + 协议弹窗 + 恢复码保存页。
// App 只传回调与状态；字段校验在本组件内完成，服务端错误由 App 回传显示。
import { useEffect, useRef, useState } from 'react';
import type { Character } from './types';
import './auth.css';

/* ---------- 账号校验（与后端新密码策略一致；存量 8 位密码登录不受影响） ---------- */
export const normalizeEmail = (v: string) => v.trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function emailError(raw: string): string {
  const email = normalizeEmail(raw);
  if (!email) return '请填写邮箱。';
  if (!EMAIL_RE.test(email)) return '邮箱格式不对，请检查有没有漏掉 @ 或域名写错。';
  return '';
}
const EMAIL_DOMAIN_FIX: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com', 'qq.con': 'qq.com', 'qq.cm': 'qq.com', '163.con': '163.com', '126.con': '126.com',
  'hotmail.con': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'icloud.con': 'icloud.com', 'foxmail.con': 'foxmail.com',
};
function emailTypoSuggestion(raw: string): string {
  const email = normalizeEmail(raw);
  const at = email.lastIndexOf('@');
  if (at < 1) return '';
  const fix = EMAIL_DOMAIN_FIX[email.slice(at + 1)];
  return fix ? `${email.slice(0, at + 1)}${fix}` : '';
}
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', 'passw0rd', 'p@ssw0rd', '123456', '1234567', '12345678',
  '123456789', '1234567890', '123123123', '1111111111', '0000000000', 'qwerty123', 'qwertyuiop',
  '1q2w3e4r', '1qaz2wsx', 'abc123456', 'abcd1234', 'letmein123', 'admin123', 'administrator',
  'iloveyou', 'monkey123', 'dragon123', 'football', 'baseball', 'sunshine', 'superman', 'michael1',
  'ninja1234', 'mustang1', 'shadow123', 'master123', 'welcome123', 'login1234', 'changeme',
  'princess1', 'starwars', 'whatever1', 'freedom1', 'trustno1', 'zxcvbnm123', 'asdfghjkl',
  'woaini123', 'a123456789', 'aa123456', 'abc123123', '123456abc', 'q123456789',
]);
export interface PwRule { key: string; label: string; ok: boolean }
export function passwordRules(password: string, emailRaw: string): PwRule[] {
  const local = normalizeEmail(emailRaw).split('@')[0] || '';
  return [
    { key: 'len', label: '10–128 位', ok: password.length >= 10 && password.length <= 128 },
    { key: 'common', label: '不是常见弱密码（如 password123、1234567890）',
      ok: password.length > 0 && !COMMON_PASSWORDS.has(password.toLowerCase()) },
    { key: 'email', label: '不包含邮箱名（@ 前面的部分）',
      ok: !local || !password.toLowerCase().includes(local) },
    { key: 'same', label: '不全是同一个字符',
      ok: password.length > 0 && ![...password].every(ch => ch === password[0]) },
  ];
}
export function newPasswordError(password: string, emailRaw: string): string {
  if (!password) return '请填写新密码。';
  const bad = passwordRules(password, emailRaw).find(r => !r.ok);
  return bad ? `新密码不符合规则：${bad.label}。` : '';
}
export function passwordStrength(password: string): { score: number; label: string } {
  if (!password) return { score: 0, label: '未填写' };
  let score = 0;
  if (password.length >= 10) score++;
  if (password.length >= 14) score++;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(re => re.test(password)).length;
  if (classes >= 3) score++;
  if (password.length >= 18 || (classes === 4 && password.length >= 14)) score++;
  const s = Math.min(4, score);
  return { score: s, label: ['很弱', '偏弱', '一般', '较强', '强'][s] };
}
export function formatExpiry(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '';
  const ms = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v);
  if (!Number.isFinite(ms)) return String(v);
  const diff = ms - Date.now();
  const when = new Date(ms).toLocaleString('zh-CN', { hour12: false });
  if (diff <= 0) return `${when}（已到期）`;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  return `${when}（还剩 ${days > 0 ? `${days} 天 ` : ''}${hours} 小时）`;
}

/** 密码输入框：显示/隐藏、CapsLock 提示、无障碍标注。登录页与设置共用。 */
export function PasswordInput(props: {
  id: string; label: string; name: string; value: string;
  onChange: (v: string) => void; autoComplete: string; placeholder?: string;
  error?: string; hint?: string; wrapperClass?: string;
}) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const describedBy = [props.error && `${props.id}-error`, props.hint && `${props.id}-hint`, caps && `${props.id}-caps`]
    .filter(Boolean).join(' ') || undefined;
  const checkCaps = (e: React.KeyboardEvent) => setCaps(!!e.getModifierState?.('CapsLock'));
  return (
    <div className={props.wrapperClass || 'gate-field'}>
      <label htmlFor={props.id}>{props.label}</label>
      <span className="pw-wrap">
        <input id={props.id} name={props.name} type={show ? 'text' : 'password'} required
          value={props.value}
          onChange={e => props.onChange(e.target.value)}
          onKeyDown={checkCaps} onKeyUp={checkCaps} onBlur={() => setCaps(false)}
          placeholder={props.placeholder} autoComplete={props.autoComplete}
          autoCapitalize="off" autoCorrect="off" spellCheck={false}
          aria-invalid={props.error ? true : undefined} aria-describedby={describedBy}/>
        <button type="button" className="pw-show" aria-pressed={show}
          aria-label={`${show ? '隐藏' : '显示'}${props.label}`} onClick={() => setShow(v => !v)}>
          {show ? '隐藏' : '显示'}</button>
      </span>
      {caps && <p className="field-warn" id={`${props.id}-caps`} role="status">大写锁定（CapsLock）已开启，密码大小写可能输错。</p>}
      {props.hint && <p className="field-hint" id={`${props.id}-hint`}>{props.hint}</p>}
      {props.error && <p className="field-error" id={`${props.id}-error`}>{props.error}</p>}
    </div>
  );
}

/** 新密码规则清单 + 强度条（实时勾选）。 */
export function PasswordRules({ password, email, confirm }: { password: string; email: string; confirm?: string }) {
  const rules = passwordRules(password, email);
  const strength = passwordStrength(password);
  const confirmOk = !!confirm && confirm === password;
  return (
    <div className="pw-rules" aria-label="新密码规则">
      <div className="pw-strength">
        <span>密码强度：{strength.label}</span>
        <span className="pw-bars" aria-hidden>
          {[1, 2, 3, 4].map(i => <i key={i} className={i <= strength.score ? `on s${strength.score}` : ''}/>)}
        </span>
      </div>
      <ul>
        {rules.map(r => <li key={r.key} className={r.ok ? 'ok' : ''}>
          <span aria-hidden>{r.ok ? '✓' : '○'}</span> {r.label}
          <span className="sr-only">{r.ok ? '（已满足）' : '（未满足）'}</span></li>)}
        {confirm !== undefined && <li className={confirmOk ? 'ok' : ''}>
          <span aria-hidden>{confirmOk ? '✓' : '○'}</span> 两次输入的新密码一致
          <span className="sr-only">{confirmOk ? '（已满足）' : '（未满足）'}</span></li>}
      </ul>
    </div>
  );
}

/* ---------- 协议文本 ---------- */
const TERMS: [string, string][] = [
  ['服务内容', '角匠是 AI 演员定妆工具：三视图工作台、360° 多视角舞台、参考素材库。未登录不能进入任何工作界面，分享只读链接除外。'],
  ['账号与恢复码', '注册时系统会给出一个恢复码，只显示一次。本服务没有邮件找回：忘记密码只能用恢复码重置；恢复码也丢了，账号将无法找回，云端数据无法迁移。请把恢复码存到安全的地方，不要发给任何人——拿到恢复码的人可以重置你的密码。登录后可在设置里凭当前密码重新生成恢复码，生成后旧恢复码失效。'],
  ['供应商密钥', '你在设置里填的模型供应商密钥（如 GrooRoute）只保存在本机浏览器，不上传角匠服务器。生成图片/文本时由浏览器直接调用供应商并按供应商价格计费，费用与额度由你与供应商结算。退出登录会清除本机保存的密钥。'],
  ['云端同步', '登录后，你的角色与生成图会同步到角匠云端，换设备登录可读回。删除账号会删除云端账号数据且不可恢复。'],
  ['使用规范', '不要用本服务生成违法、侵权或冒充他人的内容；你对自己生成和分享的内容负责。分享链接是公开只读页，拿到链接的人都能看，请勿分享不想公开的角色。'],
  ['服务变更', '服务可能因维护、供应商或不可抗力中断；重要角色请自行导出备份。'],
];
const PRIVACY: [string, string][] = [
  ['我们存什么', '账号邮箱、加密后的密码与恢复码校验信息、你同步的角色数据与生成图、生成记录。密码和恢复码不以明文保存。'],
  ['密钥不上传', '模型供应商密钥只存在你的浏览器本地存储里，不发送到角匠服务器；退出登录时本机清除。'],
  ['本机数据', '角色、设置、生成图会在本机浏览器保存一份以便快速打开；退出登录会清除本机角色、设置、供应商密钥与生成图，云端数据保留。勾选「记住邮箱」时本机只保存邮箱，不保存密码。'],
  ['没有邮件找回', '我们不发找回邮件。忘记密码靠注册时的恢复码重置；没有恢复码无法找回账号，这是为了不让邮箱成为单点入口，请务必保存好恢复码。'],
  ['分享', '只有你主动生成分享链接时，对应角色才公开只读可见；可随时在角色库取消分享。'],
  ['删除', '你可在设置里凭密码删除账号，云端账号与数据随之删除、不可恢复。'],
];

export type AuthMode = 'login' | 'register' | 'forgot';
export interface AuthPageProps {
  initialEmail: string;
  rememberDefault: boolean;
  busy: boolean;
  serverError: string;
  info: string;
  onClearServerError: () => void;
  onLogin: (email: string, password: string, remember: boolean) => void;
  onRegister: (email: string, password: string, remember: boolean) => void;
  onReset: (email: string, recoveryCode: string, newPassword: string, remember: boolean) => void;
}

export default function AuthPage(props: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState(props.initialEmail);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [remember, setRemember] = useState(props.rememberDefault);
  const [agree, setAgree] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState('');
  const [doc, setDoc] = useState<'terms' | 'privacy' | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const summaryError = localError || props.serverError;
  useEffect(() => { if (summaryError) errorRef.current?.focus(); }, [summaryError]);
  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDoc(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc]);

  const typo = emailTypoSuggestion(email);
  function switchMode(next: AuthMode) {
    setMode(next); setPassword(''); setConfirm(''); setRecoveryCode('');
    setFieldErrors({}); setLocalError(''); props.onClearServerError();
  }
  function fail(errors: Record<string, string>, summary: string) {
    setFieldErrors(errors); setLocalError(summary);
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (props.busy) return;
    setLocalError(''); props.onClearServerError();
    const normalized = normalizeEmail(email);
    const errors: Record<string, string> = {};
    const ee = emailError(email);
    if (ee) errors.email = ee;
    if (mode === 'login') {
      if (!password) errors.password = '请填写密码。';
    } else {
      const pe = newPasswordError(password, normalized);
      if (pe) errors.password = pe;
      if (!confirm) errors.confirm = '请再输入一次新密码确认。';
      else if (confirm !== password) errors.confirm = '两次输入的新密码不一致，请重新输入。';
      if (mode === 'forgot' && !recoveryCode.trim()) errors.recovery = '请填写注册时保存的恢复码。';
      if (mode === 'register' && !agree) errors.agree = '请先勾选同意用户协议与隐私说明，才能注册。';
    }
    if (Object.keys(errors).length) {
      fail(errors, Object.values(errors)[0]);
      return;
    }
    setFieldErrors({});
    if (mode === 'login') props.onLogin(normalized, password, remember);
    else if (mode === 'register') props.onRegister(normalized, password, remember);
    else props.onReset(normalized, recoveryCode.trim(), password, remember);
  }

  const heading = mode === 'login' ? '登录角匠' : mode === 'register' ? '注册角匠账号' : '用恢复码重置密码';
  const intro = mode === 'login'
    ? '已有账号：输入邮箱和密码登录。还没有账号？点「注册新账号」。'
    : mode === 'register'
      ? '第一次使用：填邮箱、设置 10 位以上密码并同意协议。注册成功会给你一个恢复码，务必保存。'
      : '角匠没有邮件找回。填邮箱、注册时保存的恢复码和新密码，即可重置并登录。没有恢复码，账号无法找回。';

  return (
    <div className="gate">
      <div className="gate-orbs" aria-hidden><i/><i/><i/></div>
      <div className="gate-layout">
        <section className="gate-brand" aria-label="角匠介绍">
          <img className="gate-visual" src="/assets/threeview-hanfu.webp" alt="" aria-hidden/>
          <div className="gate-veil" aria-hidden/>
          <div className="gate-orbit" aria-hidden><i/><i/><i/></div>
          <div className="gate-logo-row"><span className="gate-logo" aria-hidden>角</span>
            <div><p className="gate-name">角匠</p><p className="gate-tag">AI ACTOR ATELIER</p></div>
            <span className="gate-coord" aria-hidden>SPACE CAPSULE — 360°</span></div>
          <div className="gate-hero">
            <p className="gate-eyebrow">空间定妆舱 · CHARACTER ATELIER</p>
            <h1>先定妆，<br/>再登台。</h1>
            <p className="gate-brand-copy">三视图定妆 × 360° 多视角舞台。<br/>登录后角色与生成图云端同步，换设备接着做。</p>
            <ul className="gate-features">
              <li>三视图工作台</li>
              <li>360° 舞台</li>
              <li>密钥只存本机</li>
            </ul>
          </div>
          <p className="gate-vertical" aria-hidden>定妆 · 造型 · 登场</p>
        </section>

        <form className={`gate-card${mode !== 'login' ? ' gate-card-long' : ''}`} onSubmit={submit} noValidate aria-label={heading}>
          <p className="gate-form-eyebrow">{mode === 'login' ? 'WELCOME BACK' : mode === 'register' ? 'CREATE ACCOUNT' : 'RECOVER ACCOUNT'}</p>
          <h2>{heading}</h2>
          <p className="gate-intro">{intro}</p>
          <div className="gate-tabs" role="tablist" aria-label="选择登录、注册或找回密码">
            <button type="button" role="tab" aria-selected={mode === 'login'}
              className={mode === 'login' ? 'gate-tab on' : 'gate-tab'} onClick={() => switchMode('login')}>
              登录<span>已有账号</span></button>
            <button type="button" role="tab" aria-selected={mode === 'register'}
              className={mode === 'register' ? 'gate-tab on' : 'gate-tab'} onClick={() => switchMode('register')}>
              注册新账号<span>第一次使用</span></button>
            <button type="button" role="tab" aria-selected={mode === 'forgot'}
              className={mode === 'forgot' ? 'gate-tab on' : 'gate-tab'} onClick={() => switchMode('forgot')}>
              找回密码<span>用恢复码</span></button>
          </div>

          {props.info && !summaryError && <p className="gate-info" role="status">{props.info}</p>}
          {summaryError && <p className="gate-error" role="alert" tabIndex={-1} ref={errorRef}>⚠ {summaryError}</p>}

          <div className="gate-field">
            <label htmlFor="auth-email">邮箱</label>
            <input id="auth-email" name="email" type="email" required value={email}
              onChange={e => { setEmail(e.target.value); setFieldErrors(f => ({ ...f, email: '' })); }}
              placeholder="请输入邮箱，例如 you@example.com" autoComplete="username" inputMode="email"
              autoCapitalize="off" autoCorrect="off" spellCheck={false}
              aria-invalid={fieldErrors.email ? true : undefined}
              aria-describedby={[fieldErrors.email && 'auth-email-error', typo && 'auth-email-typo'].filter(Boolean).join(' ') || undefined}/>
            {typo && <p className="field-warn" id="auth-email-typo">邮箱域名可能写错了，你是不是想填 {typo}？
              <button type="button" className="gate-inline-btn" onClick={() => setEmail(typo)}>用这个邮箱</button></p>}
            {fieldErrors.email && <p className="field-error" id="auth-email-error">{fieldErrors.email}</p>}
          </div>

          {mode === 'forgot' && (
            <div className="gate-field">
              <label htmlFor="auth-recovery">恢复码</label>
              <input id="auth-recovery" name="recovery-code" type="text" required value={recoveryCode}
                onChange={e => { setRecoveryCode(e.target.value); setFieldErrors(f => ({ ...f, recovery: '' })); }}
                placeholder="请输入注册时保存的恢复码" autoComplete="off"
                autoCapitalize="characters" autoCorrect="off" spellCheck={false}
                aria-invalid={fieldErrors.recovery ? true : undefined}
                aria-describedby={fieldErrors.recovery ? 'auth-recovery-error' : 'auth-recovery-hint'}/>
              <p className="field-hint" id="auth-recovery-hint">恢复码在注册成功时显示过一次；重置成功后会发新恢复码，旧的作废。没有恢复码无法找回账号，只能重新注册新账号（旧云端数据无法迁移）。</p>
              {fieldErrors.recovery && <p className="field-error" id="auth-recovery-error">{fieldErrors.recovery}</p>}
            </div>
          )}

          <PasswordInput id="auth-password" name={mode === 'login' ? 'password' : 'new-password'}
            label={mode === 'login' ? '密码' : '新密码（10–128 位）'} value={password}
            onChange={v => { setPassword(v); setFieldErrors(f => ({ ...f, password: '' })); }}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder={mode === 'login' ? '请输入登录密码' : '请设置新密码，10 位以上'}
            error={fieldErrors.password || undefined}
            hint={mode === 'login' ? '老账号原来的 8 位密码照常登录；10 位新规则只用于注册、重置和修改密码。' : undefined}/>

          {mode !== 'login' && <>
            <PasswordRules password={password} email={email} confirm={confirm}/>
            <PasswordInput id="auth-confirm" name="confirm-password" label="确认新密码" value={confirm}
              onChange={v => { setConfirm(v); setFieldErrors(f => ({ ...f, confirm: '' })); }}
              autoComplete="new-password" placeholder="再输入一次新密码"
              error={fieldErrors.confirm || undefined}/>
          </>}

          {mode === 'login' && (
            <button type="button" className="gate-forgot" onClick={() => switchMode('forgot')}>
              忘记密码？用恢复码重置 →</button>
          )}
          {mode === 'forgot' && (
            <button type="button" className="gate-forgot" onClick={() => switchMode('login')}>
              ← 想起密码了，返回登录</button>
          )}

          <label className="gate-check">
            <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}/>
            <span>记住邮箱（只在本机保存邮箱，不保存密码）</span>
          </label>

          {mode === 'register' && <>
            <div className="gate-check">
              <input id="auth-agree" type="checkbox" checked={agree} aria-invalid={fieldErrors.agree ? true : undefined}
                aria-describedby={fieldErrors.agree ? 'auth-agree-error' : undefined}
                onChange={e => { setAgree(e.target.checked); setFieldErrors(f => ({ ...f, agree: '' })); }}/>
              <span><label htmlFor="auth-agree">我已阅读并同意</label>
                <button type="button" className="gate-doc-link" onClick={() => setDoc('terms')}>《用户协议》</button>和
                <button type="button" className="gate-doc-link" onClick={() => setDoc('privacy')}>《隐私说明》</button>
              </span>
            </div>
            {fieldErrors.agree && <p className="field-error" id="auth-agree-error">{fieldErrors.agree}</p>}
            {!agree && <p className="field-hint">勾选同意后才能注册。协议要点：供应商密钥只存本机、角色与生成图云端同步、没有邮件找回、靠恢复码重置密码。</p>}
          </>}

          <button className="gate-submit" type="submit"
            disabled={props.busy || (mode === 'register' && !agree)}
            aria-describedby={mode === 'register' && !agree ? 'auth-submit-hint' : undefined}>
            {props.busy
              ? (mode === 'login' ? '正在登录…' : mode === 'register' ? '正在注册…' : '正在重置密码…')
              : mode === 'register' && !agree ? '勾选同意协议后可注册'
              : mode === 'login' ? '登录并进入角匠' : mode === 'register' ? '注册并进入角匠' : '重置密码并登录'}
          </button>
          {mode === 'register' && !agree && <p className="field-hint" id="auth-submit-hint">注册按钮当前不可用：先勾选上方「我已阅读并同意」，按钮会变亮。</p>}
          <p className="gate-note">未登录不能进入工作台、舞台、素材库与设置。登录后角色与生成图云端同步；供应商密钥只存本机浏览器，不上传服务器。</p>
          <p className="gate-docs">
            <button type="button" className="gate-doc-link" onClick={() => setDoc('terms')}>《用户协议》</button>
            <button type="button" className="gate-doc-link" onClick={() => setDoc('privacy')}>《隐私说明》</button>
          </p>
        </form>
      </div>

      {doc && (
        <div className="gate-modal" role="dialog" aria-modal="true"
          aria-label={doc === 'terms' ? '用户协议' : '隐私说明'} onClick={() => setDoc(null)}>
          <div className="gate-modal-box" onClick={e => e.stopPropagation()}>
            <h3>{doc === 'terms' ? '用户协议' : '隐私说明'}</h3>
            {(doc === 'terms' ? TERMS : PRIVACY).map(([title, body]) => (
              <section key={title}><h4>{title}</h4><p>{body}</p></section>
            ))}
            <button type="button" className="gate-submit" onClick={() => setDoc(null)}>看完了，关闭</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 恢复码保存页：注册/重置成功先保存才进入；设置里重新生成时作弹窗。 */
export function RecoveryCodeSave(props: {
  code: string; email: string; source: 'register' | 'reset' | 'settings';
  variant: 'page' | 'modal'; onDone: () => void;
}) {
  const [saved, setSaved] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(props.code);
      setFeedback('恢复码已复制，请粘贴保存到安全的地方。');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = props.code; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand?.('copy');
      ta.remove();
      setFeedback(ok ? '恢复码已复制，请粘贴保存到安全的地方。' : '复制失败，请长按或选中恢复码手动复制。');
    }
  }
  function downloadCode() {
    const text = `角匠恢复码\n账号：${props.email}\n恢复码：${props.code}\n\n忘记密码时用它重置。角匠没有邮件找回，没有恢复码无法找回账号。\n不要把恢复码发给任何人。\n`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = '角匠恢复码.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setFeedback('已下载「角匠恢复码.txt」，请确认文件保存好了。');
  }
  const card = (
    <div className="gate-card recovery-card" role="dialog" aria-modal="true" aria-label="保存恢复码">
      <h2>保存你的恢复码</h2>
      <p className="gate-intro">
        {props.source === 'register' ? '注册成功。' : props.source === 'reset' ? '密码已重置。' : '新恢复码已生成，旧恢复码已失效。'}
        这是找回账号的唯一凭证，只显示这一次：角匠没有邮件找回，忘记密码只能用恢复码重置；恢复码丢了，账号无法找回。
      </p>
      <p className="recovery-email">账号：{props.email}</p>
      <p className="recovery-code" aria-label={`恢复码 ${props.code}`}>{props.code}</p>
      <div className="recovery-actions">
        <button type="button" onClick={copyCode}>复制恢复码</button>
        <button type="button" onClick={downloadCode}>下载 txt 保存</button>
      </div>
      {feedback && <p className="gate-info" role="status">{feedback}</p>}
      <p className="field-hint">不要把恢复码发给任何人——拿到它的人可以重置你的密码。如果刷新页面导致没保存好，登录后可在设置里凭密码重新生成。</p>
      <label className="gate-check">
        <input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)}/>
        <span>我已把恢复码保存到安全的地方</span>
      </label>
      <button type="button" className="gate-submit" disabled={!saved} onClick={props.onDone}>
        {props.variant === 'page' ? '已保存，进入角匠' : '已保存，关闭'}
      </button>
      {!saved && <p className="field-hint">勾选「我已保存」后才能继续。</p>}
    </div>
  );
  if (props.variant === 'modal') return <div className="gate-modal">{card}</div>;
  return (
    <div className="gate">
      <div className="gate-orbs" aria-hidden><i/><i/><i/></div>
      <div className="gate-single">{card}</div>
    </div>
  );
}

/** 登录状态确认中（可重试，不静默跳登录页）。 */
export function GateChecking(props: { error: string; slow: boolean; onRetry: () => void; onGoLogin: () => void }) {
  return (
    <div className="gate">
      <div className="gate-orbs" aria-hidden><i/><i/><i/></div>
      <div className="gate-single">
        <div className="gate-card">
          <div className="gate-logo-row"><span className="gate-logo" aria-hidden>角</span>
            <div><p className="gate-name dark">角匠</p><p className="gate-tag dark">AI 演员 · 空间定妆舱</p></div></div>
          <h2>正在确认登录状态…</h2>
          {!props.error && <p className="gate-intro" role="status">
            {props.slow ? '网络有点慢，还在确认，请稍等。超过 20 秒会自动提示重试。' : '马上就好，未登录会进入登录页。'}</p>}
          {props.error && <>
            <p className="gate-error" role="alert">⚠ 登录状态确认失败：{props.error}</p>
            <button type="button" className="gate-submit" onClick={props.onRetry}>重新确认</button>
            <button type="button" className="gate-secondary" onClick={props.onGoLogin}>先去登录页</button>
          </>}
        </div>
      </div>
    </div>
  );
}

/** 分享只读页（公开打开，不进任何工作界面）。 */
export function ShareGate(props: { character: Character | null; error: string; look: string }) {
  const c = props.character;
  return (
    <div className="gate">
      <div className="gate-orbs" aria-hidden><i/><i/><i/></div>
      <div className="gate-single">
        <div className="gate-card share-gate">
          <div className="gate-logo-row"><span className="gate-logo" aria-hidden>角</span>
            <div><p className="gate-name dark">角匠</p><p className="gate-tag dark">AI 演员 · 分享角色（只读）</p></div></div>
          {c ? <>
            <h2>{c.name}</h2>
            {c.imageUrl && <img className="share-gate-img" src={c.imageUrl} alt={c.name}/>}
            <p>{c.persona}</p>
            <div className="share-gate-tags">{(c.tags || []).map(t => <span key={t}>{t}</span>)}</div>
            <p className="field-hint">{props.look}</p>
          </> : <p className="gate-intro" role={props.error ? 'alert' : 'status'}>{props.error || '正在打开分享角色…'}</p>}
          <a className="gate-submit gate-link-btn" href={location.pathname}>登录角匠</a>
          <p className="gate-note">分享页只读公开；登录后才能进入工作台、舞台、素材库与设置。</p>
        </div>
      </div>
    </div>
  );
}
