import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, DragEvent, WheelEvent } from 'react';
import {
  ACCESSORIES, DEMO_COSTUMES, DEMO_EXPRESSIONS, STYLES, costumeRealImage, lookText,
  StageFigure, TriFigure, stageDragHandlers,
} from './contract';
import type { ThemeProps } from './contract';
import { FIELD_LABELS, OPTIONS } from '../data';
import { OPTION_THUMBS } from '../assets';
import type { Asset } from '../assets';
import { completeness, completenessMissing } from '../engine';
import type { LayerKey } from '../types';
import './space.css';

/**
 * 空间定妆舱：无侧栏的全屏空间画布。
 * 参数是环绕人物的悬浮玻璃气泡，素材是底部 Dock（可拖到人物身上），
 * 滚轮缩放、舞台拖拽旋转。数据/动作全部走 contract 的 ThemeProps。
 */

type BubbleKey = 'body' | 'hair' | 'makeup' | 'costume' | 'expression' | 'voice';

/* 轨道选参：六参数沿双椭圆轨道环绕美人（外轨/内轨交替），点节点展开选项。 */
const BUBBLES: { key: BubbleKey; label: string; glyph: string; side: 'left' | 'right'; x: string; y: string; ring: 'outer' | 'inner'; vpos: 'top' | 'mid' | 'bottom' }[] = [
  { key: 'body', label: '本体', glyph: '身', side: 'left', x: '19%', y: '26%', ring: 'outer', vpos: 'top' },
  { key: 'hair', label: '发型', glyph: '发', side: 'left', x: '11.5%', y: '50%', ring: 'inner', vpos: 'mid' },
  { key: 'makeup', label: '妆容', glyph: '妆', side: 'left', x: '19%', y: '74%', ring: 'outer', vpos: 'bottom' },
  { key: 'costume', label: '服装', glyph: '衣', side: 'right', x: '81%', y: '26%', ring: 'outer', vpos: 'top' },
  { key: 'expression', label: '表情', glyph: '情', side: 'right', x: '88.5%', y: '50%', ring: 'inner', vpos: 'mid' },
  { key: 'voice', label: '声音', glyph: '声', side: 'right', x: '81%', y: '74%', ring: 'outer', vpos: 'bottom' },
];

const LIGHTS: { key: ThemeProps['light']; label: string }[] = [
  { key: 'warm', label: '暖光' }, { key: 'cool', label: '冷光' },
  { key: 'neon', label: '霓虹' }, { key: 'dark', label: '暗场' },
];

/** 气泡收起时显示的一行当前值摘要。 */
function bubbleSummary(p: ThemeProps, key: BubbleKey): string {
  const c = p.current;
  switch (key) {
    case 'body': return `${c.body.faceShape} · ${c.body.temperament}`;
    case 'hair': return `${c.hair.color}${c.hair.style}`;
    case 'makeup': return c.makeup.style;
    case 'costume': return `${c.costume.color}${c.costume.outfit}`;
    case 'expression': return c.expression.base;
    case 'voice': return c.voice.timbre;
  }
}

type DockItem =
  | { kind: 'asset'; id: string; img: string; label: string; asset: Asset }
  | { kind: 'demo'; id: string; img: string; label: string; outfit: string; color: string };

export function SpaceTheme(props: ThemeProps | { p: ThemeProps }) {
  const p: ThemeProps = 'p' in props ? props.p : props;
  const c = p.current;
  const isStage = p.mode === 'stage';

  const [open, setOpen] = useState<BubbleKey | null>(null);
  const [scale, setScale] = useState(1);
  const [dragOver, setDragOver] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [flyImg, setFlyImg] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const flyTimer = useRef<number | undefined>(undefined);

  // stageDragHandlers 内部用闭包记 lastX，必须跨渲染保持同一份 handlers，
  // 否则每次 setAngle 重渲染都会把 lastX 重置为 null、拖拽断掉。
  const pRef = useRef(p);
  pRef.current = p;
  const drag = useMemo(
    () => stageDragHandlers({ setAngle: (fn: (a: number) => number) => pRef.current.setAngle(fn) } as ThemeProps),
    [],
  );

  useEffect(() => () => window.clearTimeout(flyTimer.current), []);

  const angleNorm = ((Math.round(p.angle) % 360) + 360) % 360;
  const complete = completeness(c);
  const showSchematic = isStage ? !p.stageImg : !(costumeRealImage(c.costume) || c.imageUrl);

  /** Dock：带真实图的素材（按图去重、服装/发型/表情优先）+ 演示换装图。 */
  const dockItems = useMemo<DockItem[]>(() => {
    const rank: Record<string, number> = { '服装': 0, '发型': 1, '表情': 2, '妆容': 3, '角色卡': 4 };
    const seen = new Set<string>();
    const assets = p.allAssets
      .filter(a => a.image)
      .sort((a, b) => (rank[a.category] ?? 9) - (rank[b.category] ?? 9))
      .filter(a => {
        const k = `${a.category}|${a.image}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 24)
      .map<DockItem>(a => ({ kind: 'asset', id: `asset:${a.id}`, img: a.image as string, label: a.name, asset: a }));
    const demos = DEMO_COSTUMES.map<DockItem>((d, i) => ({
      kind: 'demo', id: `demo:${i}`, img: d.img, label: d.label, outfit: d.outfit, color: d.color,
    }));
    return isStage ? [...demos, ...assets] : [...assets, ...demos];
  }, [p.allAssets, isStage]);

  const celebrate = (img: string) => {
    setPulse(n => n + 1);
    setFlyImg(img);
    window.clearTimeout(flyTimer.current);
    flyTimer.current = window.setTimeout(() => setFlyImg(null), 750);
  };

  const applyDock = (item: DockItem) => {
    if (item.kind === 'asset') {
      p.applyAsset(item.asset);
      p.notify(`已应用素材「${item.label}」`);
    } else {
      p.setField('costume', 'outfit', item.outfit);
      p.setField('costume', 'color', item.color);
      p.notify(`已换装「${item.label}」`);
    }
    celebrate(item.img);
  };

  const onDockDragStart = (e: DragEvent, item: DockItem) => {
    e.dataTransfer.setData('text/plain', item.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const id = e.dataTransfer.getData('text/plain');
    const item = dockItems.find(d => d.id === id);
    if (item) applyDock(item);
  };

  /** 滚轮缩放人物；面板/Dock/档案内滚动不劫持。 */
  const onWheel = (e: WheelEvent) => {
    if ((e.target as HTMLElement).closest('.sp-panel,.sp-dock,.sp-archive,.sp-persona')) return;
    setScale(s => Math.min(1.6, Math.max(0.7, +(s - Math.sign(e.deltaY) * 0.06).toFixed(2))));
  };

  const copyPrompt = (text: string, label: string) => {
    navigator.clipboard?.writeText(text)
      .then(() => p.notify(`已复制${label}提示词`))
      .catch(() => p.notify('复制失败，请手动选中文本'));
  };

  /* ---------- 气泡展开面板 ---------- */

  const renderFields = (layer: LayerKey) => (
    <>
      {Object.entries(OPTIONS[layer] ?? {}).map(([field, values]) => {
        const current = String((c[layer] as Record<string, unknown>)[field] ?? '');
        return (
          <div className="sp-field" key={field}>
            <div className="sp-field-label">{FIELD_LABELS[field] ?? field}</div>
            <div className="sp-chips">
              {values.map(v => {
                const thumb = OPTION_THUMBS[layer]?.[field]?.[v];
                const active = v === current;
                return (
                  <button
                    key={v} type="button"
                    className={`sp-chip${thumb ? ' sp-chip-thumb' : ''}${active ? ' sp-on' : ''}`}
                    aria-pressed={active}
                    onClick={() => p.setField(layer, field, v)}
                  >
                    {thumb && <img src={thumb} alt="" loading="lazy" />}
                    <span>{v}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );

  const slider = (
    label: string, value: number, min: number, max: number, step: number,
    onChange: (v: number) => void, format: (v: number) => string,
  ) => (
    <div className="sp-field">
      <div className="sp-field-label">{label}<em>{format(value)}</em></div>
      <input
        className="sp-range" type="range" min={min} max={max} step={step} value={value}
        aria-label={label}
        onChange={e => onChange(Number(e.target.value))}
      />
    </div>
  );

  const renderPanel = (key: BubbleKey) => {
    switch (key) {
      case 'body':
        return (
          <>
            {renderFields('body')}
            <div className="sp-field">
              <div className="sp-field-label">画风</div>
              <div className="sp-chips">
                {STYLES.map(s => (
                  <button key={s} type="button" className={`sp-chip${c.style === s ? ' sp-on' : ''}`}
                    aria-pressed={c.style === s}
                    onClick={() => p.update(x => ({ ...x, style: s }))}><span>{s}</span></button>
                ))}
              </div>
            </div>
            <div className="sp-field">
              <div className="sp-field-label">配饰</div>
              <div className="sp-chips">
                {ACCESSORIES.map(s => (
                  <button key={s} type="button" className={`sp-chip${c.accessory === s ? ' sp-on' : ''}`}
                    aria-pressed={c.accessory === s}
                    onClick={() => p.update(x => ({ ...x, accessory: s }))}><span>{s}</span></button>
                ))}
              </div>
            </div>
          </>
        );
      case 'hair':
        return renderFields('hair');
      case 'makeup':
        return (
          <>
            {renderFields('makeup')}
            {slider('妆容强度', c.makeup.intensity, 0, 100, 1,
              v => p.setField('makeup', 'intensity', v), v => `${v}%`)}
          </>
        );
      case 'costume':
        return (
          <>
            <div className="sp-field">
              <div className="sp-field-label">演示换装 · 真实图</div>
              <div className="sp-demo-grid">
                {DEMO_COSTUMES.map(d => {
                  const active = c.costume.outfit === d.outfit && c.costume.color === d.color;
                  return (
                    <button key={d.label} type="button" className={`sp-demo${active ? ' sp-on' : ''}`}
                      aria-pressed={active}
                      onClick={() => {
                        p.setField('costume', 'outfit', d.outfit);
                        p.setField('costume', 'color', d.color);
                        celebrate(d.img);
                      }}>
                      <img src={d.img} alt={d.label} loading="lazy" />
                      <span>{d.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {renderFields('costume')}
          </>
        );
      case 'expression':
        return (
          <>
            <div className="sp-field">
              <div className="sp-field-label">演示表情 · 真实图</div>
              <div className="sp-demo-grid sp-demo-faces">
                {DEMO_EXPRESSIONS.map(d => {
                  const active = c.expression.base === d.label;
                  return (
                    <button key={d.label} type="button" className={`sp-demo${active ? ' sp-on' : ''}`}
                      aria-pressed={active}
                      onClick={() => { p.setField('expression', 'base', d.label); celebrate(d.img); }}>
                      <img src={d.img} alt={d.label} loading="lazy" />
                      <span>{d.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {renderFields('expression')}
            {slider('表情强度', c.expression.intensity, 0, 100, 1,
              v => p.setField('expression', 'intensity', v), v => `${v}%`)}
          </>
        );
      case 'voice':
        return (
          <>
            {renderFields('voice')}
            {slider('音调', c.voice.pitch, 0.5, 1.5, 0.01,
              v => p.setField('voice', 'pitch', v), v => v.toFixed(2))}
            {slider('语速', c.voice.rate, 0.5, 1.5, 0.01,
              v => p.setField('voice', 'rate', v), v => v.toFixed(2))}
            <div className="sp-field">
              <div className="sp-field-label">试听台词</div>
              <div className="sp-line-row">
                <input
                  className="sp-input" value={p.line} placeholder={c.personaLayer.catchphrase || '输入一句台词'}
                  onChange={e => p.setLine(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') p.speak(); }}
                />
                <button type="button" className="sp-mini-btn sp-mini-primary" onClick={p.speak}>试听</button>
              </div>
            </div>
          </>
        );
    }
  };

  /* ---------- 渲染 ---------- */

  return (
    <div
      className={`sp-root sp-light-${p.light}${isStage ? ' sp-stage-mode' : ''}`}
      onWheel={onWheel}
      onClick={e => { if (e.target === e.currentTarget) setOpen(null); }}
    >
      <div className="sp-halo sp-halo-a" aria-hidden />
      <div className="sp-halo sp-halo-b" aria-hidden />
      <div className="sp-halo sp-halo-c" aria-hidden />
      {/* 轨道选参：双椭圆轨道 + 月洞门，节点沿轨道环绕美人 */}
      <div className="sp-orbits" aria-hidden>
        <span className="sp-moon-gate" />
        <span className="sp-orbit sp-orbit-outer" />
        <span className="sp-orbit sp-orbit-inner" />
        <span className="sp-orbit sp-orbit-tilt" />
        <span className="sp-orbit-dot sp-dot-a" /><span className="sp-orbit-dot sp-dot-b" />
        <span className="sp-orbit-dot sp-dot-c" /><span className="sp-orbit-dot sp-dot-d" />
        <span className="sp-vertical-motto">定妆 · 造型 · 登场</span>
      </div>

      {/* 角色切换（左上悬浮） */}
      <div className="sp-chars" role="tablist" aria-label="切换角色">
        {p.chars.map(ch => (
          <button key={ch.id} type="button" role="tab" aria-selected={ch.id === c.id}
            className={`sp-char-pill${ch.id === c.id ? ' sp-on' : ''}`}
            onClick={() => p.onSelectChar(ch.id)}>
            {ch.imageUrl && !ch.imageUrl.startsWith('idb://') && <img src={ch.imageUrl} alt="" onError={e=>{e.currentTarget.style.display='none';}} />}
            <span>{ch.name}</span>
          </button>
        ))}
      </div>

      {/* 右上悬浮工具 */}
      <div className="sp-tools">
        <button type="button" className="sp-tool" onClick={p.goAssets} title="打开素材库">素材库</button>
        <button type="button" className="sp-tool" onClick={p.speak} title="试听当前音色">试听</button>
        <button type="button" className="sp-tool" onClick={p.openExport} title="导出角色档案">导出</button>
      </div>

      {/* 顶部中央：工作台一句话配齐 / 舞台灯光与旋转控制 */}
      {!isStage ? (
        <form
          className="sp-persona"
          onSubmit={e => { e.preventDefault(); p.createFromPersona(); }}
        >
          <span className="sp-persona-dot" aria-hidden />
          <input
            value={p.personaInput}
            placeholder="一句话配齐：如「民国上海滩女特工，冷艳能打」"
            aria-label="一句话人设"
            onChange={e => p.setPersonaInput(e.target.value)}
          />
          <button type="submit" disabled={!p.personaInput.trim()}>配齐</button>
        </form>
      ) : (
        <div className="sp-stage-ctl">
          <span className="sp-angle" aria-label={`当前角度 ${angleNorm} 度`}>{angleNorm}°</span>
          <button type="button" className={`sp-tool${p.autoRotate ? ' sp-on' : ''}`}
            aria-pressed={p.autoRotate} onClick={() => p.setAutoRotate(v => !v)}>
            {p.autoRotate ? '旋转中' : '自动旋转'}
          </button>
          <span className="sp-ctl-sep" aria-hidden />
          {LIGHTS.map(l => (
            <button key={l.key} type="button" className={`sp-tool${p.light === l.key ? ' sp-on' : ''}`}
              aria-pressed={p.light === l.key} onClick={() => p.setLight(l.key)}>{l.label}</button>
          ))}
        </div>
      )}

      {/* 中央圆台 + 人物（drop 区） */}
      <div
        className={`sp-arena${dragOver ? ' sp-drop' : ''}`}
        onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <div className="sp-nameplate">
          <h2>{c.name}</h2>
          <p title={c.persona}>{lookText(c)}</p>
          <div className="sp-nameplate-meta">
            {(() => { const miss = completenessMissing(c); return (
              <span className="sp-complete" title={miss.length ? `缺失项：${miss.join('、')}` : '全套参数齐备'}>
                完整度 {complete}%{miss.length ? ` · 缺 ${miss.slice(0,3).join('、')}${miss.length>3?'…':''}` : ''}
              </span>); })()}
            {c.tags.slice(0, 3).map(t => <span key={t} className="sp-tag">{t}</span>)}
            {showSchematic && <span className="sp-schematic">示意预览</span>}
            <button type="button" className="sp-scale" title="滚轮缩放人物，点击复位"
              onClick={() => setScale(1)}>{Math.round(scale * 100)}%</button>
          </div>
        </div>

        <div
          className="sp-figure"
          style={{ '--sp-scale': scale } as CSSProperties}
          {...(isStage ? drag : {})}
          title={isStage ? '拖拽切换视角 · 滚轮缩放' : '滚轮缩放 · 可把底部素材拖到人物身上'}
        >
          {isStage
            ? <StageFigure p={p} height={560} />
            : <TriFigure p={p} height={520} className="sp-tri" />}
        </div>

        <div className="sp-podium" aria-hidden>
          <div className="sp-ring sp-ring-outer" />
          <div className="sp-ring sp-ring-inner" />
          <div key={pulse} className={pulse ? 'sp-pulse' : ''} />
          <div className="sp-reflection" />
        </div>
        {dragOver && <div className="sp-drop-hint">松手应用到 {c.name} 身上</div>}
        {flyImg && <img key={pulse} className="sp-fly" src={flyImg} alt="" aria-hidden />}
      </div>

      {/* 环绕气泡 */}
      {BUBBLES.map(b => {
        const isOpen = open === b.key;
        return (
          <div key={b.key} className={`sp-bubble-wrap sp-orbit-node sp-${b.side} sp-ring-${b.ring} sp-v-${b.vpos}${isOpen ? ' sp-open' : ''}`} style={{ left: b.x, top: b.y }}>
            <button
              type="button" className="sp-bubble" aria-expanded={isOpen}
              aria-label={`${b.label}参数，当前 ${bubbleSummary(p, b.key)}`}
              onClick={() => setOpen(isOpen ? null : b.key)}
            >
              <span className="sp-bubble-glyph" aria-hidden>{b.glyph}</span>
              <span className="sp-bubble-text">
                <strong>{b.label}</strong>
                <small>{bubbleSummary(p, b.key)}</small>
              </span>
            </button>
            {isOpen && (
              <section className="sp-panel" aria-label={`${b.label}选项`}>
                <header className="sp-panel-head">
                  <strong>{b.label}</strong>
                  <button type="button" className="sp-panel-close" aria-label="收起"
                    onClick={() => setOpen(null)}>×</button>
                </header>
                <div className="sp-panel-body">{renderPanel(b.key)}</div>
              </section>
            )}
          </div>
        );
      })}

      {/* 生成后档案小浮窗 */}
      {p.generated && (
        <aside className={`sp-archive${archiveOpen ? ' sp-open' : ''}`} aria-label="角色档案">
          <button type="button" className="sp-archive-head" aria-expanded={archiveOpen}
            onClick={() => setArchiveOpen(v => !v)}>
            <span>{c.name} · 角色档案</span>
            <small>{p.checks.filter(x => x.ok).length}/{p.checks.length} 项质检通过</small>
            <span aria-hidden>{archiveOpen ? '−' : '+'}</span>
          </button>
          {archiveOpen && (
            <div className="sp-archive-body">
              <ul className="sp-checks">
                {p.checks.map((x, i) => (
                  <li key={i} className={x.ok ? 'sp-ok' : 'sp-warn'}>
                    <span aria-hidden>{x.ok ? '✓' : '!'}</span>
                    <span>{x.text}{x.fix ? <em>{x.fix}</em> : null}</span>
                  </li>
                ))}
              </ul>
              {([
                ['定妆图', p.prompts.image], ['视频', p.prompts.video], ['声音', p.prompts.voice],
              ] as const).map(([label, text]) => (
                <details key={label} className="sp-prompt">
                  <summary>{label}提示词</summary>
                  <p>{text}</p>
                  <button type="button" className="sp-mini-btn" onClick={() => copyPrompt(text, label)}>复制</button>
                </details>
              ))}
            </div>
          )}
        </aside>
      )}

      {/* 主行动浮钮 */}
      <div className="sp-actions">
        {!isStage ? (
          <>
            <button type="button" className="sp-action sp-action-primary"
              disabled={p.generating} onClick={p.generateCharacter}>
              {p.generating ? '生成中…' : p.generated ? '重新生成角色' : '生成角色'}
            </button>
            <button type="button" className="sp-action" onClick={p.goStage}>进入舞台 →</button>
            <button type="button" className="sp-action sp-action-ghost"
              disabled={p.imageGenerating}
              title={!p.hasApiKey ? '点击查看如何配置密钥' : !p.hasImageModel ? '点击去设置拉取并勾选图片模型' : '用已配置的模型生成定妆图'}
              onClick={p.generateImage}>
              {p.imageGenerating ? '定妆图生成中…' : !p.hasApiKey ? '定妆图（需密钥）' : !p.hasImageModel ? '定妆图（需选模型）' : '生成定妆图'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="sp-action sp-action-primary" onClick={p.goWorkbench}>← 回工作台</button>
            <button type="button" className="sp-action sp-action-ghost" disabled={p.imageGenerating}
              title={!p.hasApiKey ? '点击查看如何配置密钥' : !p.hasImageModel ? '点击去设置拉取并勾选图片模型' : '用已配置的模型生成定妆图'}
              onClick={p.generateImage}>
              {p.imageGenerating ? '定妆图生成中…' : !p.hasApiKey ? '定妆图（需密钥）' : !p.hasImageModel ? '定妆图（需选模型）' : '生成定妆图'}
            </button>
            <span className="sp-action-hint">多视角切换（非连续旋转）· 滚轮缩放 · 拖素材换装</span>
          </>
        )}
      </div>

      {/* 底部素材 Dock */}
      <nav className="sp-dock" aria-label={isStage ? '换装素材栏' : '素材栏'}>
        <span className="sp-dock-label">{isStage ? '换装' : '素材'}</span>
        <div className="sp-dock-track">
          {dockItems.map(item => (
            <button
              key={item.id} type="button" className="sp-dock-item"
              title={`${item.label}（点击看详情，拖到人物身上应用）`}
              draggable
              onDragStart={e => onDockDragStart(e, item)}
              onClick={() => item.kind === 'asset' ? p.openAssetDetail(item.asset) : applyDock(item)}
            >
              <img src={item.img} alt={item.label} loading="lazy" draggable={false} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default SpaceTheme;
