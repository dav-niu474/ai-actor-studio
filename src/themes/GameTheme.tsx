import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ACCESSORIES, DEMO_COSTUMES, DEMO_EXPRESSIONS, STYLES,
  StageFigure, TriFigure, stageDragHandlers,
  type ThemeProps,
} from './contract';
import { FIELD_LABELS, OPTIONS } from '../data';
import { OPTION_THUMBS, type Asset } from '../assets';
import { completeness } from '../engine';
import type { Character, LayerKey } from '../types';
import './game.css';

/* ================= 稀有度与评分（全部确定性：名称哈希 + 当前参数） ================= */

type Rarity = 'N' | 'R' | 'SR' | 'SSR';
const RARITY_POINTS: Record<Rarity, number> = { N: 4, R: 10, SR: 18, SSR: 30 };

function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** 按名称哈希确定性分配稀有度：SSR 8% / SR 20% / R 32% / N 40%。 */
function rarityOf(name: string): Rarity {
  const roll = hashOf(name) % 100;
  if (roll < 8) return 'SSR';
  if (roll < 28) return 'SR';
  if (roll < 60) return 'R';
  return 'N';
}

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));

/** 当前已装备的八个部位（名称用于稀有度与微分，确定性）。 */
function equippedNames(c: Character): { slot: string; name: string; filled: boolean }[] {
  return [
    { slot: '服装', name: `${c.costume.color}${c.costume.outfit}`, filled: !!c.costume.outfit },
    { slot: '发型', name: `${c.hair.color}${c.hair.style}`, filled: !!c.hair.style },
    { slot: '妆容', name: c.makeup.style, filled: !!c.makeup.style },
    { slot: '表情', name: c.expression.base, filled: !!c.expression.base },
    { slot: '配饰', name: c.accessory || '无', filled: !!c.accessory && c.accessory !== '无' },
    { slot: '本体', name: c.body.temperament, filled: !!c.body.temperament },
    { slot: '声音', name: c.voice.timbre, filled: !!c.voice.timbre },
    { slot: '动作', name: c.action.signature, filled: !!c.action.signature },
  ];
}

const AURA_BASE: Record<string, number> = {
  冷艳: 86, 霸气: 88, 贵气: 90, 神秘: 84, 清冷: 85, 妩媚: 87,
  英气: 82, 温柔: 78, 甜美: 76, 阳光: 77, 忧郁: 74, 少年感: 75,
};

interface Stats {
  score: number; charm: number; aura: number; fashion: number;
  stars: number; level: number; expPct: number;
  unlocked: number; comp: number; topRarity: Rarity;
}

function computeStats(c: Character, checksOk: number, checksTotal: number): Stats {
  const comp = completeness(c);
  const eq = equippedNames(c);
  const rarities = eq.map(e => rarityOf(e.name));
  const avgRarity = rarities.reduce((s, r) => s + RARITY_POINTS[r], 0) / rarities.length;
  // 每件装备带 0~6 的哈希微分：换装几乎总会让评分动起来（浮字反馈），且完全确定性
  const micro = eq.reduce((s, e) => s + (hashOf(e.slot + e.name) % 7), 0);
  const checkBonus = checksTotal ? (checksOk / checksTotal) * 63 : 0;
  const score = clamp(comp * 6 + avgRarity * 9 + checkBonus + micro - 24, 0, 999);

  const bySlot = (slot: string) => RARITY_POINTS[rarityOf(eq.find(e => e.slot === slot)?.name ?? '')];
  const charm = clamp(30 + comp * 0.34 + bySlot('妆容') * 0.55 + bySlot('表情') * 0.4
    + c.makeup.intensity * 0.07 + c.expression.intensity * 0.04);
  const aura = clamp((AURA_BASE[c.body.temperament] ?? 76) * 0.62 + comp * 0.24 + bySlot('本体') * 0.45);
  const fashion = clamp(26 + comp * 0.3 + bySlot('服装') * 0.85 + bySlot('发型') * 0.5 + bySlot('配饰') * 0.45);
  const topRarity = (['SSR', 'SR', 'R', 'N'] as Rarity[]).find(r => rarities.includes(r)) ?? 'N';

  return {
    score, charm, aura, fashion,
    stars: clamp(Math.round(score / 190), 1, 5),
    level: 1 + Math.floor(score / 120),
    expPct: Math.round(((score % 120) / 120) * 100),
    unlocked: eq.filter(e => e.filled).length,
    comp, topRarity,
  };
}

/* ================= 衣柜条目 ================= */

type TabKey = 'costume' | 'hair' | 'makeup' | 'expression' | 'accessory' | 'body' | 'voice' | 'action';
const TABS: { key: TabKey; label: string; glyph: string }[] = [
  { key: 'costume', label: '服装', glyph: '衣' },
  { key: 'hair', label: '发型', glyph: '发' },
  { key: 'makeup', label: '妆容', glyph: '妆' },
  { key: 'expression', label: '表情', glyph: '情' },
  { key: 'accessory', label: '配饰', glyph: '饰' },
  { key: 'body', label: '本体', glyph: '体' },
  { key: 'voice', label: '声音', glyph: '声' },
  { key: 'action', label: '动作', glyph: '动' },
];

interface WardrobeItem {
  id: string;
  name: string;
  sub: string;
  img?: string;
  colors?: string[];
  rarity: Rarity;
  selected: boolean;
  /** 点选后左侧大立绘切到这张真实图（演示换装/表情）；无则回三视图。 */
  preview?: string;
  apply: () => void;
}

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** 一键搭配：按气质给素材库条目打关键词分，挑服装+发型+妆容（带图优先、稀有度加权）。 */
const TEMPERAMENT_RECIPES: Record<string, { costume: string[]; hair: string[]; makeup: string[] }> = {
  冷艳: { costume: ['旗袍', '晚礼服', '玄黑', '正红'], hair: ['大波浪', '盘发'], makeup: ['复古红唇', '烟熏'] },
  温柔: { costume: ['连衣裙', '毛衣', '藕粉', '月白'], hair: ['低马尾', '长直发', '空气刘海'], makeup: ['清透日常', '韩式水光'] },
  英气: { costume: ['古装劲装', '侠客装', '机能服', '墨绿'], hair: ['高马尾', '短发'], makeup: ['清透日常', '男士修容'] },
  甜美: { costume: ['连衣裙', '校服', '藕粉'], hair: ['双马尾', '波波头', '羊毛卷'], makeup: ['日系透明感', '韩式水光'] },
  霸气: { costume: ['西装', '晚礼服', '玄黑', '铠甲'], hair: ['大波浪', '背头', '盘发'], makeup: ['欧美立体', '精致舞台'] },
  忧郁: { costume: ['风衣', '毛衣', '雾灰'], hair: ['长直发', '狼尾'], makeup: ['素颜', '清透日常'] },
  阳光: { costume: ['卫衣', '运动', '牛仔'], hair: ['高马尾', '丸子头'], makeup: ['清透日常', '素颜'] },
  神秘: { costume: ['魔法袍', '赛博装', '玄黑', '紫棠'], hair: ['长直发', '银白', '狼尾'], makeup: ['烟熏', '特效妆'] },
  清冷: { costume: ['汉服', '襦裙', '月白', '天青'], hair: ['盘发', '长直发', '编发'], makeup: ['古风妆', '清透日常'] },
  妩媚: { costume: ['旗袍', '晚礼服', '正红', '酒红'], hair: ['大波浪', '羊毛卷'], makeup: ['复古红唇', '精致舞台'] },
  少年感: { costume: ['卫衣', '校服', '牛仔'], hair: ['短发', '狼尾', '高马尾'], makeup: ['素颜', '清透日常'] },
  贵气: { costume: ['宫装', '晚礼服', '香槟金', '飞鱼服'], hair: ['盘发', '大波浪'], makeup: ['精致舞台', '花钿妆'] },
};

function bestAsset(assets: Asset[], category: string, keywords: string[], avoidName: string): Asset | undefined {
  let best: Asset | undefined;
  let bestScore = -Infinity;
  for (const a of assets) {
    if (a.category !== category) continue;
    const hay = `${a.name} ${a.tags.join(' ')}`;
    let s = keywords.reduce((n, k) => n + (hay.includes(k) ? 10 : 0), 0);
    if (a.image) s += 6;
    s += RARITY_POINTS[rarityOf(a.name)] * 0.3;
    if (a.name === avoidName) s -= 25; // 尽量换一套新的
    if (s > bestScore) { bestScore = s; best = a; }
  }
  return best;
}

/* ================= 主组件 ================= */

export function GameTheme(p: ThemeProps) {
  const c = p.current;
  const [tab, setTab] = useState<TabKey>('costume');
  const [subFilter, setSubFilter] = useState('全部');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<{ img: string; label: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [burst, setBurst] = useState(0);
  const [float, setFloat] = useState<{ text: string; up: boolean; key: number } | null>(null);
  const [collected, setCollected] = useState<string[]>([]);
  const [settled, setSettled] = useState(false);

  const checksOk = p.checks.filter(x => x.ok).length;
  const stats = computeStats(c, checksOk, p.checks.length);

  /* 评分变化浮字：同角色内评分变动才飘，换角色静默重置 */
  const prevRef = useRef<{ id: string; score: number } | null>(null);
  useEffect(() => {
    const prev = prevRef.current;
    if (prev && prev.id === c.id && prev.score !== stats.score) {
      const d = stats.score - prev.score;
      setFloat({ text: `${d > 0 ? '+' : ''}${d} 评分`, up: d > 0, key: Date.now() });
      const t = setTimeout(() => setFloat(null), 1500);
      prevRef.current = { id: c.id, score: stats.score };
      return () => clearTimeout(t);
    }
    prevRef.current = { id: c.id, score: stats.score };
  }, [c.id, stats.score]);

  /* 换角色：清掉上一位的立绘预览与结算态 */
  useEffect(() => {
    setPreview(null);
    setShowPreview(false);
    setSettled(false);
  }, [c.id]);

  const fireBurst = () => setBurst(b => b + 1);

  const equip = (item: WardrobeItem) => {
    item.apply();
    setCollected(prev => (prev.includes(item.id) ? prev : [...prev, item.id]));
    if (item.preview) {
      setPreview({ img: item.preview, label: item.name });
      setShowPreview(true);
    } else {
      // 参数已变，旧演示图不再代表当前造型 → 回三视图，避免误导
      setShowPreview(false);
    }
    fireBurst();
    p.notify(`已装备「${item.name}」· ${item.rarity}`);
  };

  /* ---------- 各分类衣柜条目 ---------- */
  const buildItems = (): WardrobeItem[] => {
    const dedupe = (items: WardrobeItem[]) => {
      const seen = new Set<string>();
      return items.filter(i => (seen.has(i.name) ? false : (seen.add(i.name), true)));
    };
    const imagedAssets = (category: string, selectedName: string): WardrobeItem[] =>
      p.allAssets
        .filter(a => a.category === category && a.image)
        .map(a => ({
          id: a.id, name: a.name, sub: a.tags[1] ?? category, img: a.image,
          colors: a.colors, rarity: rarityOf(a.name), selected: a.name === selectedName,
          apply: () => p.applyAsset(a),
        }))
        .sort((x, y) => RARITY_POINTS[y.rarity] - RARITY_POINTS[x.rarity]);

    switch (tab) {
      case 'costume': {
        const demo: WardrobeItem[] = DEMO_COSTUMES.map(d => ({
          id: `demo-costume-${d.label}`, name: d.label, sub: '演示同款 · 真实图',
          img: d.img, preview: d.img, rarity: rarityOf(d.label),
          selected: c.costume.outfit === d.outfit && c.costume.color === d.color,
          apply: () => {
            p.setField('costume', 'outfit', d.outfit);
            p.setField('costume', 'color', d.color);
          },
        }));
        return dedupe([...demo, ...imagedAssets('服装', `${c.costume.color}${c.costume.outfit}`)]);
      }
      case 'hair':
        return dedupe(imagedAssets('发型', `${c.hair.color}${c.hair.style}`));
      case 'makeup':
        return (OPTIONS.makeup.style ?? []).map(style => ({
          id: `makeup-${style}`, name: style, sub: '妆容风格',
          img: OPTION_THUMBS.makeup?.style?.[style],
          rarity: rarityOf(style), selected: c.makeup.style === style,
          apply: () => p.setField('makeup', 'style', style),
        }));
      case 'expression': {
        const demo: WardrobeItem[] = DEMO_EXPRESSIONS.map(d => ({
          id: `demo-expr-${d.label}`, name: d.label, sub: '演示同款 · 真实图',
          img: d.img, preview: d.img, rarity: rarityOf(d.label),
          selected: c.expression.base === d.label,
          apply: () => p.setField('expression', 'base', d.label),
        }));
        const rest: WardrobeItem[] = (OPTIONS.expression.base ?? [])
          .filter(b => !DEMO_EXPRESSIONS.some(d => d.label === b))
          .map(base => ({
            id: `expr-${base}`, name: base, sub: '基准表情',
            img: OPTION_THUMBS.expression?.base?.[base],
            rarity: rarityOf(base), selected: c.expression.base === base,
            apply: () => p.setField('expression', 'base', base),
          }));
        return [...demo, ...rest];
      }
      case 'accessory': {
        const fromAssets = p.allAssets.filter(a => a.category === '配饰');
        const names = [...ACCESSORIES, ...fromAssets.map(a => a.name).filter(n => !ACCESSORIES.includes(n))];
        return names.map(name => {
          const asset = fromAssets.find(a => a.name === name);
          return {
            id: `acc-${name}`, name, sub: asset?.tags[1] ?? '配饰',
            colors: asset?.colors, rarity: rarityOf(name),
            selected: (c.accessory || '无') === name,
            apply: () => p.update(ch => ({ ...ch, accessory: name })),
          };
        });
      }
      default: {
        // 本体 / 声音 / 动作：按字段平铺选项，子筛选按字段
        const layer = tab as LayerKey;
        const layerObj = c[layer] as unknown as Record<string, string | number>;
        return Object.entries(OPTIONS[layer] ?? {}).flatMap(([field, values]) =>
          values.map(v => ({
            id: `${layer}-${field}-${v}`, name: v, sub: FIELD_LABELS[field] ?? field,
            rarity: rarityOf(v), selected: layerObj[field] === v,
            apply: () => p.setField(layer, field, v),
          })),
        );
      }
    }
  };

  const allItems = buildItems();
  const subs = ['全部', ...Array.from(new Set(allItems.map(i => i.sub)))];
  const visibleItems = allItems
    .filter(i => subFilter === '全部' || i.sub === subFilter)
    .filter(i => !query.trim() || `${i.name}${i.sub}`.includes(query.trim()))
    .slice(0, 60);

  const switchTab = (t: TabKey) => {
    setTab(t);
    setSubFilter('全部');
    setQuery('');
  };

  /* ---------- 快捷动作 ---------- */
  const smartMatch = () => {
    const recipe = TEMPERAMENT_RECIPES[c.body.temperament] ?? TEMPERAMENT_RECIPES['清冷'];
    const costume = bestAsset(p.allAssets, '服装', recipe.costume, `${c.costume.color}${c.costume.outfit}`);
    const hair = bestAsset(p.allAssets, '发型', recipe.hair, `${c.hair.color}${c.hair.style}`);
    const makeup = bestAsset(p.allAssets, '妆容', recipe.makeup, c.makeup.style);
    const chosen = [costume, hair, makeup].filter((a): a is Asset => !!a);
    if (!chosen.length) { p.notify('素材库暂无可搭配条目'); return; }
    p.update(ch => chosen.reduce((acc, a) => a.apply(acc), ch));
    setCollected(prev => Array.from(new Set([...prev, ...chosen.map(a => a.id)])));
    if (costume?.image) {
      setPreview({ img: costume.image, label: costume.name });
      setShowPreview(true);
    } else setShowPreview(false);
    fireBurst();
    p.notify(`一键搭配（${c.body.temperament}气质）：${chosen.map(a => a.name).join(' + ')}`);
  };

  const randomMatch = () => {
    p.update(ch => ({
      ...ch,
      accessory: pick(ACCESSORIES),
      hair: { style: pick(OPTIONS.hair.style), color: pick(OPTIONS.hair.color), length: pick(OPTIONS.hair.length) },
      makeup: { ...ch.makeup, style: pick(OPTIONS.makeup.style), lip: pick(OPTIONS.makeup.lip), brow: pick(OPTIONS.makeup.brow) },
      costume: {
        outfit: pick(OPTIONS.costume.outfit), material: pick(OPTIONS.costume.material),
        color: pick(OPTIONS.costume.color), era: pick(OPTIONS.costume.era),
      },
      expression: { ...ch.expression, base: pick(OPTIONS.expression.base) },
    }));
    setShowPreview(false);
    fireBurst();
    p.notify('随机搭配完成，看看评分涨了多少');
  };

  const generate = () => {
    p.generateCharacter();
    setSettled(true);
    fireBurst();
  };

  const angleNorm = ((p.angle % 360) + 360) % 360;
  const inStage = p.mode === 'stage';
  const equipped = equippedNames(c);

  const attrBar = (label: string, value: number, cls: string) => (
    <div className="gm-attr" key={label}>
      <span className="gm-attr-label">{label}</span>
      <span className="gm-attr-track"><i className={`gm-attr-fill ${cls}`} style={{ width: `${value}%` }} /></span>
      <b className="gm-attr-num">{value}</b>
    </div>
  );

  const stars = (
    <span className="gm-stars" aria-label={`${stats.stars} 星`}>
      {'★★★★★'.slice(0, stats.stars)}<em>{'★★★★★'.slice(stats.stars)}</em>
    </span>
  );

  return (
    <div className="gm-root">
      {/* ===== 顶部：游戏任务栏（一句话配齐） ===== */}
      <header className="gm-quest">
        <span className="gm-quest-badge">主线任务</span>
        <div className="gm-quest-main">
          <b>一句话定妆</b>
          <span className="gm-quest-reward">奖励 · 全套参数 + 评分结算</span>
        </div>
        <input
          className="gm-quest-input"
          value={p.personaInput}
          onChange={e => p.setPersonaInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') p.createFromPersona(); }}
          placeholder="描述人设，如：民国上海滩女特工，冷艳，能打"
          aria-label="一句话人设"
        />
        <button className="gm-btn gm-btn-gold" onClick={p.createFromPersona}>领取任务 · 配齐</button>
        <label className="gm-char-switch">
          <span>出战角色</span>
          <select value={c.id} onChange={e => p.onSelectChar(e.target.value)} aria-label="切换角色">
            {p.chars.map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
          </select>
        </label>
        <span className="gm-chip">{p.hasApiKey ? 'AI 已连接' : '本地模式'}</span>
      </header>

      <div className="gm-main">
        {/* ===== 左侧：大立绘 + 属性面板 ===== */}
        <section className="gm-left">
          <div className="gm-nameplate">
            <div>
              <h2>{c.name}</h2>
              <p>{c.persona || '尚未填写人设'}</p>
            </div>
            <div className="gm-nameplate-side">
              {stars}
              <span className={`gm-rarity-tag gm-r-${stats.topRarity.toLowerCase()}`}>{stats.topRarity} 套装</span>
            </div>
          </div>
          {!!c.tags.length && (
            <div className="gm-tags">{c.tags.map(t => <span key={t}>{t}</span>)}</div>
          )}

          <div
            className={`gm-figure gm-aura-${stats.topRarity.toLowerCase()}${inStage ? ' gm-figure-stage' : ''}`}
            {...(inStage ? stageDragHandlers(p) : {})}
            title={inStage ? '拖拽旋转立绘' : undefined}
          >
            <span className="gm-figure-ring" aria-hidden />
            {inStage ? (
              <StageFigure p={p} height={500} />
            ) : showPreview && preview ? (
              <img className="gm-preview-img" src={preview.img} alt={`${c.name} · ${preview.label}`} />
            ) : (
              <TriFigure p={p} height={400} className="gm-tri" />
            )}

            {burst > 0 && (
              <span className="gm-burst" key={burst} aria-hidden>
                <i className="gm-flash" />
                {Array.from({ length: 16 }, (_, i) => {
                  const ang = (i / 16) * Math.PI * 2;
                  const dist = 90 + (i % 4) * 34;
                  return (
                    <i
                      key={i}
                      className="gm-particle"
                      style={{
                        '--dx': `${Math.cos(ang) * dist}px`,
                        '--dy': `${Math.sin(ang) * dist - 30}px`,
                        '--delay': `${(i % 5) * 24}ms`,
                      } as CSSProperties}
                    />
                  );
                })}
              </span>
            )}
            {float && (
              <span key={float.key} className={`gm-float${float.up ? '' : ' gm-float-down'}`}>{float.text}</span>
            )}

            <span className="gm-figure-badges">
              {!inStage && !c.imageUrl && !showPreview && <em>SVG 示意立绘</em>}
              {!inStage && showPreview && preview && <em>{preview.label} · 真实图</em>}
              {inStage && <em>拖拽旋转 · {Math.round(angleNorm)}°</em>}
              {p.generated && <em className="gm-badge-ok">已生成定妆</em>}
            </span>
            {!inStage && (
              <span className="gm-figure-tools">
                <button
                  className={!showPreview ? 'gm-on' : ''}
                  onClick={() => setShowPreview(false)}
                >三视图</button>
                <button
                  className={showPreview ? 'gm-on' : ''}
                  disabled={!preview}
                  onClick={() => setShowPreview(true)}
                  title={preview ? '看刚装备的真实图' : '先在衣柜点选一件演示服装/表情'}
                >立绘预览</button>
                <button onClick={p.generateImage} disabled={p.generating}
                  title={p.hasApiKey ? '用已配置模型生成定妆图' : '未配置 Key 时走本地/内置通道'}>
                  {p.generating ? '生成中…' : 'AI 生图'}
                </button>
              </span>
            )}
          </div>

          {/* 属性面板 */}
          <div className="gm-panel">
            <div className="gm-score-row">
              <div className="gm-score">
                <span>造型评分</span>
                <b>{stats.score}</b>
              </div>
              <div className="gm-level">
                <span>Lv.{stats.level} · 完整度 {stats.comp}%</span>
                <span className="gm-exp-track"><i style={{ width: `${stats.expPct}%` }} /></span>
                <small>经验 {stats.expPct}% · 距 Lv.{stats.level + 1} 还差 {120 - (stats.score % 120)} 分</small>
              </div>
            </div>
            {attrBar('魅力', stats.charm, 'gm-fill-charm')}
            {attrBar('气质', stats.aura, 'gm-fill-aura')}
            {attrBar('时尚', stats.fashion, 'gm-fill-fashion')}
            <div className="gm-collect">
              <div className="gm-collect-head">
                <span>套装收集 · 已解锁分类 {stats.unlocked}/8</span>
                <span>衣柜已收集 {collected.length} 件</span>
              </div>
              <span className="gm-exp-track gm-collect-track">
                <i style={{ width: `${(stats.unlocked / 8) * 100}%` }} />
              </span>
              <div className="gm-slots">
                {equipped.map(e => (
                  <span key={e.slot} className={`gm-slot${e.filled ? '' : ' gm-slot-empty'}`} title={`${e.slot}：${e.name}`}>
                    <b>{e.slot}</b>
                    <i className={`gm-r-${rarityOf(e.name).toLowerCase()}`}>{rarityOf(e.name)}</i>
                    <em>{e.name}</em>
                  </span>
                ))}
              </div>
            </div>
            <div className="gm-style-row">
              <span>画风</span>
              <div className="gm-style-chips">
                {STYLES.map(s => (
                  <button
                    key={s}
                    className={(c.style || '写实摄影') === s ? 'gm-on' : ''}
                    onClick={() => { p.update(ch => ({ ...ch, style: s })); fireBurst(); }}
                  >{s}</button>
                ))}
              </div>
            </div>
            <details className="gm-checks">
              <summary>造型质检 {checksOk}/{p.checks.length} 通过</summary>
              <ul>
                {p.checks.map((x, i) => (
                  <li key={i} className={x.ok ? 'gm-ok' : 'gm-warn'}>
                    {x.ok ? '✓' : '!'} {x.text}{!x.ok && x.fix ? ` — ${x.fix}` : ''}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </section>

        {/* ===== 右侧：衣柜网格 / 舞台结算 ===== */}
        {inStage ? (
          <section className="gm-right gm-settle">
            <h3 className="gm-settle-title">舞台结算</h3>
            <div className="gm-settle-score">
              <b>{stats.score}</b>
              <span>造型评分 · Lv.{stats.level}</span>
              {stars}
              <span className={`gm-rarity-tag gm-r-${stats.topRarity.toLowerCase()}`}>{stats.topRarity} 套装</span>
            </div>
            {attrBar('魅力', stats.charm, 'gm-fill-charm')}
            {attrBar('气质', stats.aura, 'gm-fill-aura')}
            {attrBar('时尚', stats.fashion, 'gm-fill-fashion')}
            <p className="gm-settle-line">
              {c.name} · {c.body.temperament}气质 · {c.costume.color}{c.costume.outfit} ·
              {' '}{c.hair.color}{c.hair.style} · {c.makeup.style} · {c.expression.base}表情
            </p>

            <div className="gm-stage-controls">
              <button
                className={`gm-btn${p.autoRotate ? ' gm-btn-gold' : ''}`}
                aria-pressed={p.autoRotate}
                onClick={() => p.setAutoRotate(v => !v)}
              >{p.autoRotate ? '自动旋转 · 开' : '自动旋转 · 关'}</button>
              <div className="gm-light-chips" role="group" aria-label="舞台灯光">
                {([['warm', '暖光'], ['cool', '冷光'], ['neon', '霓虹'], ['dark', '暗场']] as const).map(([k, label]) => (
                  <button key={k} className={p.light === k ? 'gm-on' : ''} onClick={() => p.setLight(k)}>{label}</button>
                ))}
              </div>
              <label className="gm-angle">
                <span>角度 {Math.round(angleNorm)}°</span>
                <input
                  type="range" min={0} max={359} value={Math.round(angleNorm)}
                  onChange={e => { const v = Number(e.target.value); p.setAngle(() => v); }}
                  aria-label="舞台角度"
                />
              </label>
            </div>

            <div className="gm-voice-box">
              <label htmlFor="gm-line">试听台词 · {c.voice.timbre}</label>
              <div>
                <input id="gm-line" value={p.line} onChange={e => p.setLine(e.target.value)} />
                <button className="gm-btn" onClick={p.speak}>♪ 试听</button>
              </div>
            </div>

            <ul className="gm-checks-list">
              {p.checks.map((x, i) => (
                <li key={i} className={x.ok ? 'gm-ok' : 'gm-warn'}>
                  {x.ok ? '✓' : '!'} {x.text}{!x.ok && x.fix ? ` — ${x.fix}` : ''}
                </li>
              ))}
            </ul>
            <details className="gm-prompts">
              <summary>生成提示词（图 / 视频 / 声音）</summary>
              <p><b>图</b>{p.prompts.image}</p>
              <p><b>视频</b>{p.prompts.video}</p>
              <p><b>声音</b>{p.prompts.voice}</p>
            </details>
          </section>
        ) : (
          <section className="gm-right">
            <nav className="gm-tabs" aria-label="衣柜分类">
              {TABS.map(t => (
                <button
                  key={t.key}
                  className={tab === t.key ? 'gm-on' : ''}
                  aria-pressed={tab === t.key}
                  onClick={() => switchTab(t.key)}
                >
                  <i>{t.glyph}</i>{t.label}
                </button>
              ))}
            </nav>

            <div className="gm-wardrobe-tools">
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={`搜索${TABS.find(t => t.key === tab)?.label}…`}
                aria-label="搜索衣柜"
              />
              <span className="gm-count">{visibleItems.length} / {allItems.length} 件</span>
              {tab === 'voice' && (
                <button className="gm-btn gm-btn-small" onClick={p.speak}>♪ 试听当前音色</button>
              )}
            </div>
            {subs.length > 2 && (
              <div className="gm-subchips">
                {subs.slice(0, 14).map(s => (
                  <button key={s} className={subFilter === s ? 'gm-on' : ''} onClick={() => setSubFilter(s)}>{s}</button>
                ))}
              </div>
            )}

            <div className="gm-grid">
              {visibleItems.map(item => (
                <button
                  key={item.id}
                  className={`gm-card gm-r-${item.rarity.toLowerCase()}${item.selected ? ' gm-selected' : ''}`}
                  aria-pressed={item.selected}
                  title={`${item.name} · ${item.rarity}${item.selected ? ' · 已装备' : ''}`}
                  onClick={() => equip(item)}
                >
                  <span className="gm-card-media">
                    {item.img ? (
                      <img src={item.img} alt={item.name} loading="lazy" />
                    ) : (
                      <span
                        className="gm-card-tile"
                        style={{
                          background: item.colors?.length
                            ? `linear-gradient(140deg, ${item.colors.join(', ')})`
                            : undefined,
                        }}
                      >{item.name.slice(0, 2)}</span>
                    )}
                    <i className={`gm-rarity-tag gm-r-${item.rarity.toLowerCase()}`}>{item.rarity}</i>
                    {item.selected && <i className="gm-equipped">已装备</i>}
                  </span>
                  <span className="gm-card-name">{item.name}</span>
                  <span className="gm-card-sub">{item.sub}</span>
                </button>
              ))}
              {!visibleItems.length && (
                <p className="gm-empty">衣柜里没有匹配的单品，换个关键词或去素材库逛逛。</p>
              )}
            </div>
            <p className="gm-wardrobe-hint">
              稀有度按名称确定性分配（N / R / SR / SSR），装备高稀有单品可提升评分；
              演示服装与表情为林清遥同款真实图，点选后左侧立绘同步预览。
            </p>
          </section>
        )}
      </div>

      {/* ===== 底部快捷栏 ===== */}
      <footer className="gm-quickbar">
        <button className="gm-btn gm-btn-gold gm-btn-big" onClick={generate} disabled={p.generating}>
          ✦ {p.generating ? '生成中…' : settled ? '重新生成角色' : '生成角色'}
          <small>结算评分 {stats.score}</small>
        </button>
        <button className="gm-btn gm-btn-big" onClick={inStage ? p.goWorkbench : p.goStage}>
          {inStage ? '⌂ 回工作台' : '➤ 进入舞台'}
          <small>{inStage ? '继续换装' : '360° 展示结算'}</small>
        </button>
        <button className="gm-btn gm-btn-big" onClick={smartMatch}>
          ⚑ 一键搭配<small>按{c.body.temperament}气质智能选套</small>
        </button>
        <button className="gm-btn gm-btn-big" onClick={randomMatch}>
          ⟳ 随机搭配<small>抽一套新造型</small>
        </button>
        <span className="gm-quick-sep" />
        <button className="gm-btn" onClick={p.openExport}>⇩ 导出</button>
        <button className="gm-btn" onClick={p.speak}>♪ 试听</button>
        <button className="gm-btn" onClick={p.goAssets}>▦ 素材库</button>
      </footer>
    </div>
  );
}

export default GameTheme;
