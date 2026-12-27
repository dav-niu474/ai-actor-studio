import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ACCESSORIES, DEMO_COSTUMES, DEMO_EXPRESSIONS, STYLES, StageFigure, stageDragHandlers,
  type ThemeProps,
} from './contract';
import { FIELD_LABELS, OPTIONS } from '../data';
import { OPTION_THUMBS, type Asset } from '../assets';
import { completeness } from '../engine';
import Figure, { type FigureView } from '../Figure';
import './cinema.css';

/**
 * 电影片场主题 —— 导演监视器式体验。
 * 中央取景器单机位大画面 + 右下三视图监视器墙；左侧场记板/镜头表；
 * 右侧灯光台（滑杆实时改画面滤镜与光晕）+ 造型部门；底部表情时间线。
 * 与其它主题共用 ThemeProps 契约，布局与交互完全独立。
 */

type Cam = 'A' | 'B' | 'C';
type LightKey = ThemeProps['light'];
type WardrobeTab = 'costume' | 'makeup' | 'hair';

const CAM_VIEW: Record<Cam, FigureView> = { A: 'front', B: 'side', C: 'back' };
const CAM_LABEL: Record<Cam, string> = { A: '正面', B: '侧面', C: '背面' };
/** 林清遥演示角色真实三视图切图（整图 /assets/threeview-hanfu.webp）。 */
const DEMO_CUTS: Record<Cam, string> = {
  A: '/assets/threeview-front.webp',
  B: '/assets/threeview-side.webp',
  C: '/assets/threeview-back.webp',
};

interface Shot { id: string; no: string; label: string; cam: Cam; scale: number; focal: number; note: string }
const SHOTS: Shot[] = [
  { id: 'wide', no: '01', label: '定妆全景', cam: 'A', scale: 1, focal: 35, note: '全身 · 造型总览' },
  { id: 'close', no: '02', label: '面部特写', cam: 'A', scale: 2.35, focal: 85, note: '脸型 · 妆容细节' },
  { id: 'side', no: '03', label: '侧面机位', cam: 'B', scale: 1.12, focal: 50, note: '轮廓 · 发型层次' },
  { id: 'back', no: '04', label: '背面机位', cam: 'C', scale: 1.05, focal: 50, note: '背影 · 服装背面' },
  { id: 'expr', no: '05', label: '表情特写', cam: 'A', scale: 2.7, focal: 100, note: '情绪 · 眼神戏' },
];

const LIGHT_PRESETS: Record<LightKey, { label: string; angle: number; temp: number; intensity: number; tint: string }> = {
  warm: { label: '暖光', angle: -35, temp: 3200, intensity: 112, tint: '255,176,102' },
  cool: { label: '冷光', angle: 32, temp: 6500, intensity: 96, tint: '150,190,255' },
  neon: { label: '霓虹', angle: -52, temp: 7500, intensity: 122, tint: '255,80,180' },
  dark: { label: '暗场', angle: 46, temp: 4200, intensity: 46, tint: '255,210,160' },
};

/** 独立走动的时码 HH:MM:SS:FF（25fps），自带 state 避免整页 25fps 重渲染。 */
function Timecode() {
  const [frames, setFrames] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setFrames(f => f + 1), 40);
    return () => window.clearInterval(t);
  }, []);
  const ff = frames % 25;
  const s = Math.floor(frames / 25) % 60;
  const m = Math.floor(frames / 1500) % 60;
  const h = Math.floor(frames / 90000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return <span className="cn-tc">{pad(h)}:{pad(m)}:{pad(s)}:{pad(ff)}</span>;
}

function dedupeAssets(list: Asset[], n: number): Asset[] {
  const seen = new Set<string>();
  const out: Asset[] = [];
  for (const a of list) {
    if (!a.image || seen.has(a.image)) continue;
    seen.add(a.image);
    out.push(a);
    if (out.length >= n) break;
  }
  return out;
}

export default function CinemaTheme(p: ThemeProps) {
  const c = p.current;
  const [cam, setCam] = useState<Cam>('A');
  const [shot, setShot] = useState<Shot>(SHOTS[0]);
  const [exprPreview, setExprPreview] = useState<{ label: string; img: string } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playIdx, setPlayIdx] = useState(0);
  const [tab, setTab] = useState<WardrobeTab>('costume');
  const [director, setDirector] = useState('');
  const [dop, setDop] = useState('');
  const preset0 = LIGHT_PRESETS[p.light];
  const [lightAngle, setLightAngle] = useState(preset0.angle);
  const [lightTemp, setLightTemp] = useState(preset0.temp);
  const [lightIntensity, setLightIntensity] = useState(preset0.intensity);
  const previewTimer = useRef<number | undefined>(undefined);

  const isDemo = c.name === '林清遥' || !!c.imageUrl?.includes('threeview-hanfu');
  const hasRealImg = isDemo || !!c.imageUrl;
  const stage = p.mode === 'stage';

  /* 灯光预设被外部改动时同步滑杆；点预设按钮时本地也直接落值。 */
  useEffect(() => {
    const pr = LIGHT_PRESETS[p.light];
    setLightAngle(pr.angle); setLightTemp(pr.temp); setLightIntensity(pr.intensity);
  }, [p.light]);

  const applyLightPreset = (k: LightKey) => {
    const pr = LIGHT_PRESETS[k];
    p.setLight(k);
    setLightAngle(pr.angle); setLightTemp(pr.temp); setLightIntensity(pr.intensity);
    p.notify(`灯光台切到「${pr.label}」：${pr.temp}K · 强度 ${pr.intensity}%`);
  };

  /* 灯光 → 画面滤镜 + 光晕位置/颜色（假参数与真实 CSS 效果同源）。 */
  const imgFilter = useMemo(() => {
    const bright = (lightIntensity / 100) * (p.light === 'dark' ? 0.82 : 1);
    const sepia = Math.max(0, (5200 - lightTemp) / 5200) * 0.6;
    const hue = p.light === 'neon' ? -22 : lightTemp > 6000 ? 10 : lightTemp < 3600 ? -6 : 0;
    const sat = p.light === 'neon' ? 1.55 : p.light === 'dark' ? 0.72 : 1.05;
    const con = p.light === 'dark' ? 1.22 : p.light === 'neon' ? 1.14 : 1.04;
    return `brightness(${bright.toFixed(2)}) sepia(${sepia.toFixed(2)}) hue-rotate(${hue}deg) saturate(${sat}) contrast(${con})`;
  }, [lightIntensity, lightTemp, p.light]);
  const glowX = Math.min(96, Math.max(4, 50 + lightAngle));
  const glow = `radial-gradient(ellipse 62% 78% at ${glowX}% 30%, rgba(${LIGHT_PRESETS[p.light].tint},${(0.10 + lightIntensity / 420).toFixed(2)}) 0%, rgba(0,0,0,0) 62%)`;
  const aperture = lightIntensity > 112 ? 'f/4.0' : lightIntensity > 88 ? 'f/2.8' : lightIntensity > 62 ? 'f/2.0' : 'f/1.4';
  const iso = lightIntensity > 105 ? 200 : lightIntensity > 80 ? 400 : lightIntensity > 55 ? 800 : 1600;

  const showExpr = (label: string, img: string, holdMs = 2200) => {
    window.clearTimeout(previewTimer.current);
    setExprPreview({ label, img });
    if (holdMs > 0) previewTimer.current = window.setTimeout(() => setExprPreview(null), holdMs);
  };
  useEffect(() => () => window.clearTimeout(previewTimer.current), []);

  const applyExpression = (label: string, img: string, holdMs = 2200) => {
    p.setField('expression', 'base', label);
    if (!stage) { setCam('A'); setShot(SHOTS[4]); }
    showExpr(label, img, holdMs);
  };

  /* 时间线播放：逐帧应用表情并在取景器保持特写。 */
  useEffect(() => {
    if (!playing) return;
    const step = (i: number) => {
      const e = DEMO_EXPRESSIONS[i % DEMO_EXPRESSIONS.length];
      setPlayIdx(i % DEMO_EXPRESSIONS.length);
      p.setField('expression', 'base', e.label);
      if (!stage) { setCam('A'); setShot(SHOTS[4]); }
      showExpr(e.label, e.img, 0);
    };
    let i = playIdx;
    step(i);
    const t = window.setInterval(() => {
      i = (i + 1) % DEMO_EXPRESSIONS.length;
      step(i);
    }, 950);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const stopPlay = () => {
    setPlaying(false);
    window.clearTimeout(previewTimer.current);
    previewTimer.current = window.setTimeout(() => setExprPreview(null), 1400);
  };

  const pickShot = (s: Shot) => {
    setShot(s); setCam(s.cam);
    if (s.id === 'expr') {
      const e = DEMO_EXPRESSIONS.find(x => x.label === c.expression.base) ?? DEMO_EXPRESSIONS[0];
      showExpr(e.label, e.img);
    } else if (!playing) {
      window.clearTimeout(previewTimer.current);
      setExprPreview(null);
    }
    p.notify(`镜头 ${s.no}「${s.label}」· CAM ${s.cam} · ${s.focal}mm`);
  };

  const pickCam = (k: Cam) => {
    setCam(k);
    const s = SHOTS.find(x => x.cam === k && (k === 'A' ? x.id === 'wide' : true));
    if (s) setShot(s);
    if (!playing) { window.clearTimeout(previewTimer.current); setExprPreview(null); }
  };

  const mainImg = exprPreview?.img ?? (isDemo ? DEMO_CUTS[cam] : c.imageUrl);
  const makeupAssets = useMemo(() => dedupeAssets(p.allAssets.filter(a => a.category === '妆容'), 6), [p.allAssets]);
  const hairAssets = useMemo(() => dedupeAssets(p.allAssets.filter(a => a.category === '发型'), 8), [p.allAssets]);
  const hairThumbs = OPTION_THUMBS.hair?.style ?? {};
  const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const score = completeness(c);

  const archiveRows: [string, string][] = [
    ['人设', c.persona || '—'],
    ['本体', `${c.body.age} · ${c.body.faceShape} · ${c.body.eyes} · ${c.body.temperament}气质`],
    ['发型', `${c.hair.color}${c.hair.style}（${c.hair.length}）`],
    ['妆容', `${c.makeup.style} ${c.makeup.intensity}% · ${c.makeup.lip}唇 · ${c.makeup.brow}`],
    ['服装', `${c.costume.color}${c.costume.material}${c.costume.outfit} · ${c.costume.era}`],
    ['表情', `${c.expression.base} ${c.expression.intensity}%`],
    ['声音', `${c.voice.timbre} · ${c.voice.accent} · ${c.voice.emotion}`],
    ['动作', `${c.action.posture} · ${c.action.signature}`],
    ['人格', `${c.personaLayer.personality} · ${c.personaLayer.speech}`],
    ['口头禅', c.personaLayer.catchphrase || '—'],
    ['画风/配饰', `${c.style || '写实摄影'} · ${c.accessory || '无'}`],
  ];

  return (
    <div className="cn-root">
      {/* ── 制片条 ── */}
      <header className="cn-topbar">
        <div className="cn-brand">
          <span className="cn-brand-mark">🎬</span>
          <div>
            <strong>电影片场</strong>
            <small>导演监视器 · 定妆现场</small>
          </div>
        </div>
        <label className="cn-cast">
          演员
          <select value={c.id} onChange={e => p.onSelectChar(e.target.value)} aria-label="选择演员">
            {p.chars.map(ch => <option key={ch.id} value={ch.id}>{ch.name}{ch.example ? '（演示）' : ''}</option>)}
          </select>
        </label>
        <span className={`cn-badge ${p.generated ? 'cn-badge-ok' : ''}`}>{p.generated ? '已定妆' : '待定妆'}</span>
        <span className="cn-badge">{p.hasApiKey ? '生成 Key 已接' : '未配置生成 Key'}</span>
        <div className="cn-top-actions">
          <button type="button" className={stage ? '' : 'cn-on'} onClick={p.goWorkbench}>监视器</button>
          <button type="button" className={stage ? 'cn-on' : ''} onClick={p.goStage}>360° 片场</button>
          <button type="button" onClick={p.goAssets}>道具间 · 素材库（{p.allAssets.length}）</button>
          <button type="button" className="cn-out" onClick={p.openExport}>出片 · 导出</button>
        </div>
      </header>

      <div className="cn-layout">
        {/* ── 左：场记板 / 角色档案 / 镜头表 ── */}
        <aside className="cn-left">
          <section className="cn-slate" aria-label="场记板">
            <div className="cn-clapper" aria-hidden="true" />
            <div className="cn-slate-grid">
              <span>片名</span>
              <input className="cn-slate-title" value={c.name} aria-label="片名（角色名）"
                onChange={e => p.update(ch => ({ ...ch, name: e.target.value }))} />
              <span>镜号</span><b>{shot.no} · {shot.label}</b>
              <span>机位</span><b>CAM {stage ? '360' : cam} · {shot.focal}mm</b>
              <span>日期</span><b>{today}</b>
              <span>导演</span>
              <input value={director} placeholder="导演签名" aria-label="导演" onChange={e => setDirector(e.target.value)} />
              <span>摄影</span>
              <input value={dop} placeholder="摄影指导" aria-label="摄影" onChange={e => setDop(e.target.value)} />
            </div>
            <div className="cn-persona">
              <label htmlFor="cn-persona-input">一句话配齐 · 场记建组</label>
              <div>
                <input id="cn-persona-input" value={p.personaInput} placeholder="如：民国上海滩冷艳女特工"
                  onChange={e => p.setPersonaInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') p.createFromPersona(); }} />
                <button type="button" onClick={p.createFromPersona}>配齐全组</button>
              </div>
            </div>
          </section>

          <section className="cn-panel" aria-label="角色档案">
            <h3>角色档案 <em>完整度 {score}%</em></h3>
            <div className="cn-meter"><i style={{ width: `${score}%` }} /></div>
            <dl className="cn-archive">
              {archiveRows.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
            <ul className="cn-checks">
              {p.checks.map((ck, i) => (
                <li key={i} className={ck.ok ? 'cn-ok' : 'cn-warn'}>
                  {ck.ok ? '✓' : '⚠'} {ck.text}{ck.fix ? <small>{ck.fix}</small> : null}
                </li>
              ))}
            </ul>
            <details className="cn-prompts">
              <summary>通告单 · 生成提示词</summary>
              <p><b>定妆图</b>{p.prompts.image}</p>
              <p><b>视频</b>{p.prompts.video}</p>
              <p><b>声音</b>{p.prompts.voice}</p>
            </details>
            <div className="cn-voice">
              <label htmlFor="cn-line">台词试听 · {c.voice.timbre}</label>
              <div>
                <input id="cn-line" value={p.line} onChange={e => p.setLine(e.target.value)} placeholder="输入台词" />
                <button type="button" onClick={p.speak}>▶ 试听</button>
              </div>
            </div>
          </section>

          <section className="cn-panel" aria-label="镜头表">
            <h3>镜头表 <em>SHOT LIST</em></h3>
            <ol className="cn-shots">
              {SHOTS.map(s => (
                <li key={s.id}>
                  <button type="button" className={!stage && shot.id === s.id ? 'cn-on' : ''}
                    onClick={() => { if (stage) p.goWorkbench(); pickShot(s); }}>
                    <span className="cn-shot-no">{s.no}</span>
                    <span className="cn-shot-main"><b>{s.label}</b><small>{s.note}</small></span>
                    <span className="cn-shot-meta">CAM {s.cam}<small>{s.focal}mm</small></span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </aside>

        {/* ── 中：取景器 ── */}
        <main className="cn-center">
          <section
            className={`cn-viewfinder ${stage ? 'cn-stage' : ''}`}
            aria-label={stage ? '360 度片场监视器，可拖拽旋转' : '导演监视器取景器'}
            {...(stage ? stageDragHandlers(p) : {})}
          >
            <div className="cn-glow" style={{ background: glow }} aria-hidden="true" />
            <div className="cn-frame" style={{ filter: imgFilter }}>
              {stage && !exprPreview ? (
                <StageFigure p={p} height={560} />
              ) : mainImg ? (
                <img
                  key={mainImg}
                  className="cn-main-img"
                  src={mainImg}
                  alt={exprPreview ? `${c.name}表情特写：${exprPreview.label}` : `${c.name}${CAM_LABEL[cam]}定妆画面`}
                  style={{
                    transform: `scale(${exprPreview ? 1.06 : shot.scale})`,
                    transformOrigin: shot.scale > 1.6 && !exprPreview ? '50% 16%' : '50% 42%',
                  }}
                  draggable={false}
                />
              ) : (
                <div className="cn-svg-figure" style={{ transform: `scale(${shot.scale})`, transformOrigin: shot.scale > 1.6 ? '50% 16%' : '50% 42%' }}>
                  <Figure c={c} view={CAM_VIEW[cam]} height={560} />
                </div>
              )}
            </div>

            {/* 取景框标记 + 安全框 + 三分线 */}
            <div className="cn-safe" aria-hidden="true" />
            <div className="cn-thirds" aria-hidden="true" />
            <span className="cn-corner cn-tl" aria-hidden="true" /><span className="cn-corner cn-tr" aria-hidden="true" />
            <span className="cn-corner cn-bl" aria-hidden="true" /><span className="cn-corner cn-br" aria-hidden="true" />
            <span className="cn-cross" aria-hidden="true" />

            <div className="cn-hud cn-hud-tl">
              <span className="cn-rec"><i />REC</span>
              <Timecode />
            </div>
            <div className="cn-hud cn-hud-tr">
              {stage ? 'CAM 360°' : `CAM ${cam} · ${CAM_LABEL[cam]}`}
              <small>{stage ? '拖拽旋转 · 走位检查' : `镜 ${shot.no} ${shot.label}`}</small>
            </div>
            <div className="cn-hud cn-hud-bl">
              {shot.focal}mm · {aperture} · ISO {iso} · {lightTemp}K · 1/50
              <small>{LIGHT_PRESETS[p.light].label} · 灯位 {lightAngle > 0 ? `右 ${lightAngle}°` : lightAngle < 0 ? `左 ${-lightAngle}°` : '正前方'} · 强度 {lightIntensity}%</small>
            </div>
            <div className="cn-hud cn-hud-br cn-source">
              {exprPreview
                ? `表情特写 · ${exprPreview.label}`
                : stage
                  ? `角度 ${Math.round(((p.angle % 360) + 360) % 360)}°`
                  : isDemo
                    ? '真实三视图 · 林清遥演示'
                    : hasRealImg ? 'AI 定妆图' : 'SVG 示意 · 非真实定妆图'}
            </div>

            {/* 右下：三视图监视器墙 */}
            <div className="cn-wall" aria-label="三视图监视器墙" onPointerDown={e => e.stopPropagation()}>
              <span className="cn-wall-title">监视器墙</span>
              <div className="cn-wall-grid">
                {(Object.keys(CAM_VIEW) as Cam[]).map(k => (
                  <button key={k} type="button" className={!stage && cam === k && !exprPreview ? 'cn-on' : ''}
                    onClick={() => { if (stage) p.goWorkbench(); pickCam(k); }}
                    aria-label={`切到 CAM ${k} ${CAM_LABEL[k]}`}>
                    {isDemo ? (
                      <img src={DEMO_CUTS[k]} alt="" draggable={false} />
                    ) : c.imageUrl ? (
                      <img src={c.imageUrl} alt="" draggable={false}
                        style={{ objectPosition: k === 'A' ? '18% 50%' : k === 'B' ? '50% 50%' : '82% 50%' }} />
                    ) : (
                      <span className="cn-wall-svg"><Figure c={c} view={CAM_VIEW[k]} height={92} /></span>
                    )}
                    <em>CAM {k} · {CAM_LABEL[k]}</em>
                  </button>
                ))}
              </div>
              {!hasRealImg && <small className="cn-wall-note">SVG 示意</small>}
            </div>
          </section>

          {stage && (
            <div className="cn-stage-bar">
              <span>走位角度 {Math.round(((p.angle % 360) + 360) % 360)}°</span>
              <input type="range" min={0} max={360} step={1} aria-label="旋转角度"
                value={Math.round(((p.angle % 360) + 360) % 360)}
                onChange={e => p.setAngle(() => Number(e.target.value))} />
              <button type="button" className={p.autoRotate ? 'cn-on' : ''}
                onClick={() => p.setAutoRotate(v => !v)}>{p.autoRotate ? '■ 停转台' : '▶ 转台自动旋转'}</button>
              <button type="button" onClick={() => p.setAngle(() => 0)}>回正机位</button>
            </div>
          )}

          <div className="cn-actions">
            <button type="button" className="cn-primary" disabled={p.generating} onClick={p.generateCharacter}>
              {p.generating ? '● 拍摄中…' : '● 开机 · 定妆确认'}
            </button>
            <button type="button" disabled={p.generating} onClick={p.generateImage}>重拍定妆照</button>
            {stage
              ? <button type="button" onClick={p.goWorkbench}>返回监视器</button>
              : <button type="button" onClick={p.goStage}>进入 360° 片场</button>}
            <button type="button" onClick={p.goAssets}>道具间 · 素材库</button>
            <button type="button" className="cn-out" onClick={p.openExport}>出片 · 导出成片</button>
          </div>
          {!p.hasApiKey && <p className="cn-hint">未配置生成 Key：开机将走本地配齐与示意画面，接入 Key 后可生成真实定妆图。</p>}
        </main>

        {/* ── 右：灯光台 + 造型部门 ── */}
        <aside className="cn-right">
          <section className="cn-panel" aria-label="灯光台">
            <h3>灯光台 <em>LIGHTING</em></h3>
            <div className="cn-light-presets">
              {(Object.keys(LIGHT_PRESETS) as LightKey[]).map(k => (
                <button key={k} type="button" className={p.light === k ? 'cn-on' : ''}
                  onClick={() => applyLightPreset(k)}>
                  <i className={`cn-lamp cn-lamp-${k}`} />{LIGHT_PRESETS[k].label}
                </button>
              ))}
            </div>
            <label className="cn-slider">
              <span>灯光角度 <b>{lightAngle > 0 ? `右 ${lightAngle}°` : lightAngle < 0 ? `左 ${-lightAngle}°` : '正前'}</b></span>
              <input type="range" min={-60} max={60} step={1} value={lightAngle}
                onChange={e => setLightAngle(Number(e.target.value))} />
            </label>
            <label className="cn-slider">
              <span>色温 <b>{lightTemp}K</b></span>
              <input type="range" min={2700} max={7500} step={100} value={lightTemp}
                onChange={e => setLightTemp(Number(e.target.value))} />
            </label>
            <label className="cn-slider">
              <span>强度 <b>{lightIntensity}%</b></span>
              <input type="range" min={20} max={140} step={1} value={lightIntensity}
                onChange={e => setLightIntensity(Number(e.target.value))} />
            </label>
            <p className="cn-light-readout">
              曝光联动：{shot.focal}mm · {aperture} · ISO {iso}
              <small>滑杆实时改变取景器亮度、色偏与光晕方向</small>
            </p>
          </section>

          <section className="cn-panel cn-wardrobe" aria-label="造型部门">
            <h3>造型部门 <em>WARDROBE</em></h3>
            <div className="cn-tabs" role="tablist" aria-label="造型部门分类">
              {([['costume', '服装'], ['makeup', '妆容'], ['hair', '发型']] as [WardrobeTab, string][]).map(([k, label]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k}
                  className={tab === k ? 'cn-on' : ''} onClick={() => setTab(k)}>{label}</button>
              ))}
            </div>

            {tab === 'costume' && (
              <>
                <div className="cn-thumb-grid">
                  {DEMO_COSTUMES.map(d => (
                    <button key={d.label} type="button"
                      className={c.costume.outfit === d.outfit && c.costume.color === d.color ? 'cn-on' : ''}
                      onClick={() => {
                        p.setField('costume', 'outfit', d.outfit);
                        p.setField('costume', 'color', d.color);
                        p.notify(`服装部门换装：${d.label}（演示真实图，定妆图待重拍）`);
                      }}>
                      <img src={d.img} alt={`${d.label}服装参考`} draggable={false} />
                      <em>{d.label}</em>
                    </button>
                  ))}
                </div>
                <div className="cn-selects">
                  <label>{FIELD_LABELS.material}
                    <select value={c.costume.material} onChange={e => p.setField('costume', 'material', e.target.value)}>
                      {OPTIONS.costume.material.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </label>
                  <label>{FIELD_LABELS.era}
                    <select value={c.costume.era} onChange={e => p.setField('costume', 'era', e.target.value)}>
                      {OPTIONS.costume.era.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </label>
                </div>
              </>
            )}

            {tab === 'makeup' && (
              <>
                <div className="cn-thumb-grid">
                  {makeupAssets.map(a => (
                    <button key={a.id} type="button" className={a.name.includes(c.makeup.style) ? 'cn-on' : ''}
                      onClick={() => { p.applyAsset(a); p.notify(`妆容部门上妆：${a.name}`); }}>
                      <img src={a.image} alt={`${a.name}妆容参考`} draggable={false} />
                      <em>{a.name}</em>
                    </button>
                  ))}
                </div>
                <div className="cn-selects">
                  <label>妆容款式
                    <select value={c.makeup.style} onChange={e => p.setField('makeup', 'style', e.target.value)}>
                      {OPTIONS.makeup.style.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </label>
                  <label>{FIELD_LABELS.lip}
                    <select value={c.makeup.lip} onChange={e => p.setField('makeup', 'lip', e.target.value)}>
                      {OPTIONS.makeup.lip.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </label>
                </div>
                <label className="cn-slider">
                  <span>妆容强度 <b>{c.makeup.intensity}%</b></span>
                  <input type="range" min={0} max={100} value={c.makeup.intensity}
                    onChange={e => p.setField('makeup', 'intensity', Number(e.target.value))} />
                </label>
              </>
            )}

            {tab === 'hair' && (
              <>
                <div className="cn-thumb-grid">
                  {hairAssets.map(a => (
                    <button key={a.id} type="button" className={a.name.includes(c.hair.style) ? 'cn-on' : ''}
                      onClick={() => { p.applyAsset(a); p.notify(`发型部门做头：${a.name}`); }}>
                      <img src={a.image} alt={`${a.name}发型参考`} draggable={false} />
                      <em>{a.name}</em>
                    </button>
                  ))}
                </div>
                <div className="cn-chips">
                  {Object.keys(hairThumbs).map(s => (
                    <button key={s} type="button" className={c.hair.style === s ? 'cn-on' : ''}
                      onClick={() => p.setField('hair', 'style', s)}>{s}</button>
                  ))}
                </div>
                <div className="cn-selects">
                  <label>发色
                    <select value={c.hair.color} onChange={e => p.setField('hair', 'color', e.target.value)}>
                      {OPTIONS.hair.color.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </label>
                  <label>{FIELD_LABELS.length}
                    <select value={c.hair.length} onChange={e => p.setField('hair', 'length', e.target.value)}>
                      {OPTIONS.hair.length.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </label>
                </div>
              </>
            )}

            <div className="cn-selects cn-style-row">
              <label>画风
                <select value={c.style || '写实摄影'}
                  onChange={e => p.update(ch => ({ ...ch, style: e.target.value }))}>
                  {STYLES.map(o => <option key={o}>{o}</option>)}
                </select>
              </label>
              <label>配饰
                <select value={c.accessory || '无'}
                  onChange={e => p.update(ch => ({ ...ch, accessory: e.target.value }))}>
                  {ACCESSORIES.map(o => <option key={o}>{o}</option>)}
                </select>
              </label>
            </div>
          </section>
        </aside>
      </div>

      {/* ── 底：表情时间线 ── */}
      <footer className="cn-timeline" aria-label="表情时间线">
        <div className="cn-tl-head">
          <button type="button" className={`cn-play ${playing ? 'cn-on' : ''}`}
            onClick={() => (playing ? stopPlay() : setPlaying(true))}
            aria-label={playing ? '暂停表情序列' : '播放表情序列'}>
            {playing ? '■' : '▶'}
          </button>
          <div>
            <strong>表情时间线</strong>
            <small>{playing ? `播放中 · 第 ${playIdx + 1}/${DEMO_EXPRESSIONS.length} 帧` : '点选序列帧应用表情，取景器同步特写'}</small>
          </div>
          <span className="cn-tl-now">当前：{c.expression.base} {c.expression.intensity}%</span>
          <label className="cn-tl-intensity">
            强度
            <input type="range" min={0} max={100} value={c.expression.intensity} aria-label="表情强度"
              onChange={e => p.setField('expression', 'intensity', Number(e.target.value))} />
          </label>
        </div>
        <div className="cn-ruler" aria-hidden="true">
          {Array.from({ length: 25 }, (_, i) => (
            <span key={i} className={i % 4 === 0 ? 'cn-tick-major' : ''}>
              {i % 4 === 0 ? `00:00:${String(i).padStart(2, '0')}:00` : ''}
            </span>
          ))}
        </div>
        <div className="cn-frames">
          {DEMO_EXPRESSIONS.map((e, i) => (
            <button key={e.label} type="button"
              className={`${c.expression.base === e.label ? 'cn-on' : ''} ${playing && playIdx === i ? 'cn-playing' : ''}`}
              onClick={() => { if (playing) stopPlay(); setPlayIdx(i); applyExpression(e.label, e.img); }}
              aria-label={`应用表情 ${e.label}`}>
              <img src={e.img} alt={`${e.label}表情序列帧`} draggable={false} />
              <em>{e.label}</em>
              <small>00:00:{String(i * 4).padStart(2, '0')}:00</small>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
