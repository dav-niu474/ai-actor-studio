import { useId, type ReactNode } from 'react';
import type { Character } from './types';

/**
 * 角匠 · 参数化全身人物（SVG 插画）
 * 三视图设计工作台（正 / 侧 / 背）+ 360° 旋转舞台（多视角模拟）共用。
 * 透明背景：舞台 / 工作台自行加背景与地面。
 * 随 Character 参数实时变化：本体（性别/年龄/脸型/眼睛/肤色/身高感/体型/特征）、
 * 发型、妆容、服装、表情、动作姿势，及可选的 (c as any).style 画风、(c as any).accessory 配饰。
 */
export type FigureView = 'front' | 'side' | 'back' | 'three-quarter';

/* ------------------------------------------------------------------ */
/* 颜色工具                                                            */
/* ------------------------------------------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.padEnd(6, '0');
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
function rgbToHex(r: number, g: number, b: number): string {
  const p = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${p(r)}${p(g)}${p(b)}`;
}
/** amt: -100（黑）.. 100（白） */
function shade(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const k = Math.abs(amt) / 100;
  return rgbToHex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k);
}
function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const has = (s: string, ...keys: string[]) => keys.some((k) => s.includes(k));

/** 精确命中 → 子串命中（按表内顺序，长名优先排前）→ 回退色 */
function pickColor(map: Record<string, string>, value: string, fallback: string): string {
  if (!value) return fallback;
  if (map[value]) return map[value];
  for (const k of Object.keys(map)) if (value.includes(k)) return map[k];
  for (const k of Object.keys(map)) if (k.includes(value)) return map[k];
  return fallback;
}

/* 配色表（在 Avatar.tsx 基础上扩充；顺序即子串匹配优先级） */
const SKIN: Record<string, string> = {
  '冷白皮': '#f7e6d6', '粉白皮': '#f6ddcf', '苍白': '#f3e4d8', '自然白': '#f0d2b8',
  '暖白皮': '#eec9a8', '健康色': '#e0b184', '小麦色': '#d9a878', '蜜糖色': '#c98d5a',
  '古铜色': '#b57a4e', '深肤色': '#8a5a3b', '黝黑': '#6f4630',
};
const HAIR_COLOR: Record<string, string> = {
  '乌黑': '#1c1a1e', '纯黑': '#17151a', '玄黑': '#1e1c22', '黑色': '#211e24',
  '深棕': '#3d2a1e', '栗棕': '#5d3a22', '栗色': '#6b3f24', '浅棕': '#8a5f3a', '亚麻': '#a98a5f',
  '酒红': '#6e2230', '火红': '#a52a22', '红色': '#8e2f2a', '橙色': '#c96a2e', '焦糖': '#9a5c33',
  '银白': '#d8dbe2', '银灰': '#b9bec9', '白发': '#e6e8ee', '铂金': '#e3d3a8', '金色': '#d9b45c', '金发': '#d9b45c',
  '雾蓝': '#5a7ba6', '蓝色': '#3d5a8f', '青色': '#2e7d86', '墨绿': '#23483a', '绿色': '#3f7d4e',
  '樱粉': '#e8a7bd', '粉色': '#dd8fab', '紫罗兰': '#7a5aa0', '紫色': '#6b4a8f', '灰色': '#8b8f99',
};
const CLOTH: Record<string, string> = {
  '玄黑': '#23232a', '纯黑': '#1b1b20', '黑色': '#26262e', '炭灰': '#3c3f47', '雾灰': '#7a7f8a', '灰色': '#8b9099',
  '正红': '#a51f2d', '酒红': '#5e1f2a', '玫红': '#b52a5e', '红色': '#9c2733', '藕粉': '#d9a7a0', '粉色': '#dda0b4',
  '月白': '#e8e4da', '奶白': '#f0e9dc', '纯白': '#f2f0ea', '白色': '#ece9e2',
  '藏青': '#22355c', '宝蓝': '#2450a0', '天青': '#7fb3c8', '雾蓝': '#5a7ba6', '蓝色': '#33507e', '青色': '#2e7d86',
  '墨绿': '#1f4636', '军绿': '#4a5a3a', '绿色': '#2f6b4a',
  '香槟金': '#c9a45c', '金色': '#c9a45c', '焦糖': '#a06a3c', '驼色': '#b08a5e', '棕色': '#6b4630',
  '紫色': '#5b3f7d', '黄色': '#d9b84a', '橙色': '#c96a2e',
};
const LIP: Record<string, string> = {
  '裸粉': '#d99a8c', '豆沙': '#b96a63', '正红': '#c0273a', '枫叶红': '#b5502f', '浆果色': '#7e2a4a',
  '奶茶色': '#c08a6e', '橘红': '#cc5a35', '玫红': '#c22a5e', '紫调': '#8a4a6b', '裸色': '#c99a84',
  '粉色': '#dd8fab', '无': '#c08a74',
};

/* ------------------------------------------------------------------ */
/* 分类器：发型 / 服装 / 姿势 / 表情                                    */
/* ------------------------------------------------------------------ */

type HairKind =
  | 'longStraight' | 'wavy' | 'curly' | 'highPony' | 'lowPony' | 'bun' | 'updo'
  | 'fingerWave' | 'short' | 'bob' | 'buzz' | 'sidePart' | 'slickBack' | 'twinTail'
  | 'braid' | 'hime' | 'wolf' | 'medium';

function classifyHair(style: string): HairKind {
  const s = style || '';
  if (has(s, '双马尾', '双辫')) return 'twinTail';
  if (has(s, '高马尾')) return 'highPony';
  if (has(s, '低马尾', '侧马尾')) return 'lowPony';
  if (has(s, '马尾')) return 'highPony';
  if (has(s, '丸子')) return 'bun';
  if (has(s, '盘发', '发髻', '云髻')) return 'updo';
  if (has(s, '手推波', '波纹')) return 'fingerWave';
  if (has(s, '公主切', '姬发')) return 'hime';
  if (has(s, '狼尾', '鲻鱼')) return 'wolf';
  if (has(s, '羊毛卷', '卷发', '泡面', '爆炸头')) return 'curly';
  if (has(s, '波浪', '大卷', '梨花')) return 'wavy';
  if (has(s, '编发', '麻花', '辫')) return 'braid';
  if (has(s, '波波', 'bob', 'Bob', 'BOB')) return 'bob';
  if (has(s, '寸头', '板寸', '平头', '光头')) return 'buzz';
  if (has(s, '侧分', '三七分', '二八分')) return 'sidePart';
  if (has(s, '背头', '油头', '大背')) return 'slickBack';
  if (has(s, '短发', '碎发', '短碎')) return 'short';
  if (has(s, '长直', '黑长直', '长发', '直发')) return 'longStraight';
  return 'medium';
}

type OutfitKind =
  | 'qipao' | 'suit' | 'uniform' | 'hanfu' | 'martial' | 'trench' | 'dress' | 'leather'
  | 'school' | 'gown' | 'tech' | 'armor' | 'robe' | 'swim' | 'sport' | 'knit' | 'casual' | 'default';

function classifyOutfit(outfit: string): OutfitKind {
  const s = outfit || '';
  if (has(s, '旗袍')) return 'qipao';
  if (has(s, '汉服', '襦裙', '马面')) return 'hanfu';
  if (has(s, '铠甲', '铠', '甲胄', '盔甲')) return 'armor';
  if (has(s, '魔法袍', '长袍', '道袍', '斗篷', '法袍', '巫师')) return 'robe';
  if (has(s, '晚礼服', '礼服', '婚纱')) return 'gown';
  if (has(s, '连衣裙', '裙装', '短裙', '长裙', '裙')) return 'dress';
  if (has(s, '风衣', '大衣', '外套')) return 'trench';
  if (has(s, '机能', '赛博', '科技', '战术')) return 'tech';
  if (has(s, '皮夹克', '夹克', '皮衣')) return 'leather';
  if (has(s, '校服', '学生装', 'jk', 'JK')) return 'school';
  if (has(s, '军装', '制服', '警服')) return 'uniform';
  if (has(s, '泳装', '比基尼', '泳衣')) return 'swim';
  if (has(s, '运动', '球衣', '瑜伽', '健身')) return 'sport';
  if (has(s, '西装', '西服', '正装')) return 'suit';
  if (has(s, '劲装', '武侠', '侠客', '夜行')) return 'martial';
  if (has(s, '毛衣', '针织', '羊毛衫')) return 'knit';
  if (has(s, 'T恤', 't恤', '卫衣', '休闲', '牛仔', '衬衫', '日常')) return 'casual';
  if (has(s, '袍')) return 'robe';
  return 'default';
}

type PoseKind =
  | 'stand' | 'crossed' | 'lookback' | 'stride' | 'seated' | 'greeting' | 'salute'
  | 'wave' | 'forehead' | 'hairTouch' | 'glassesTouch' | 'fist' | 'lean' | 'turn'
  | 'handsOnHip' | 'chinRest' | 'openArms';

function classifyPose(text: string): PoseKind | null {
  const s = text || '';
  if (has(s, '坐姿', '端坐', '坐下', 'seated', 'sitting')) return 'seated';
  if (has(s, '抱臂', '双臂交叉', 'arms crossed')) return 'crossed';
  if (has(s, '回眸', '回头', 'turning back')) return 'lookback';
  if (has(s, '转身', '甩衣')) return 'turn';
  if (has(s, '迈步', '大步', '行走', '走路', 'striding', 'walking')) return 'stride';
  if (has(s, '抱拳', '行礼', '作揖', '拱手')) return 'greeting';
  if (has(s, '敬礼')) return 'salute';
  if (has(s, '挥手', '招手')) return 'wave';
  if (has(s, '扶额')) return 'forehead';
  if (has(s, '撩发', '撩头发', '拨发')) return 'hairTouch';
  if (has(s, '推眼镜', '扶眼镜')) return 'glassesTouch';
  if (has(s, '握拳', '蓄势')) return 'fist';
  if (has(s, '倚靠', '慵懒', 'leaning')) return 'lean';
  if (has(s, '叉腰')) return 'handsOnHip';
  if (has(s, '托腮', '托下巴')) return 'chinRest';
  if (has(s, '张开双臂', '展开双臂', '张臂')) return 'openArms';
  return null;
}

type MouthKind = 'neutral' | 'smile' | 'bigSmile' | 'open' | 'frown' | 'smirk' | 'flat' | 'wavy' | 'smallO' | 'asym' | 'pout';
interface ExprParams {
  browTilt: number;   // 正 = 眉内端下压（怒），负 = 眉内端上抬（悲）
  browY: number;      // 眉整体上下
  browAsym: number;   // 单侧挑眉
  eyeOpen: number;    // 0..1.3 眼睛开合
  happyEyes: boolean; // 笑眼弯弧
  mouth: MouthKind;
  mouthW: number;     // 嘴宽系数
  blushBoost: number;
  gazeX: number; gazeY: number;
  tear: boolean; sweat: boolean; underEye: boolean; noseWrinkle: boolean;
}

function exprParams(base: string): ExprParams {
  const d: ExprParams = {
    browTilt: 0, browY: 0, browAsym: 0, eyeOpen: 1, happyEyes: false,
    mouth: 'neutral', mouthW: 1, blushBoost: 0, gazeX: 0, gazeY: 0,
    tear: false, sweat: false, underEye: false, noseWrinkle: false,
  };
  switch (base) {
    case '微笑': case '轻笑': case '温柔': case '甜美':
      return { ...d, mouth: 'smile', eyeOpen: 0.88, blushBoost: 0.08 };
    case '大笑': case '兴奋': case '开心': case '活泼':
      return { ...d, mouth: 'bigSmile', mouthW: 1.25, happyEyes: true, browY: -3, blushBoost: 0.15 };
    case '愤怒': case '生气': case '威严': case '霸气':
      return { ...d, mouth: 'frown', browTilt: 9, browY: 4, eyeOpen: 0.82 };
    case '悲伤': case '忧郁': case '难过':
      return { ...d, mouth: 'frown', browTilt: -8, browY: -2, eyeOpen: 0.8, gazeY: 2, tear: true };
    case '惊讶': case '震惊':
      return { ...d, mouth: 'smallO', browY: -7, eyeOpen: 1.3 };
    case '冷漠': case '冷艳': case '高冷': case '神秘':
      return { ...d, mouth: 'flat', browTilt: 2, eyeOpen: 0.62, gazeX: 3 };
    case '魅惑': case '妩媚': case '性感':
      return { ...d, mouth: 'smirk', browTilt: 3, browY: -1, eyeOpen: 0.66, gazeX: 2, blushBoost: 0.22 };
    case '坚毅': case '坚定': case '果决':
      return { ...d, mouth: 'flat', browTilt: 5, browY: 2, eyeOpen: 0.92 };
    case '委屈': case '可怜':
      return { ...d, mouth: 'wavy', browTilt: -9, browY: -3, eyeOpen: 0.95, tear: true, blushBoost: 0.1 };
    case '害羞': case '羞涩': case '撒娇':
      return { ...d, mouth: 'smile', mouthW: 0.8, browTilt: -4, eyeOpen: 0.78, gazeX: -3, gazeY: 2, blushBoost: 0.4 };
    case '得意': case '傲娇': case '骄傲':
      return { ...d, mouth: 'smirk', browAsym: -6, browY: -2, eyeOpen: 0.85, gazeX: 2, blushBoost: 0.06 };
    case '疲惫': case '困倦': case '慵懒':
      return { ...d, mouth: 'open', mouthW: 0.55, browTilt: -3, browY: 2, eyeOpen: 0.42, underEye: true, gazeY: 2 };
    case '恐惧': case '害怕': case '惊恐':
      return { ...d, mouth: 'wavy', mouthW: 0.9, browTilt: -7, browY: -6, eyeOpen: 1.25, sweat: true };
    case '厌恶': case '嫌弃':
      return { ...d, mouth: 'asym', browTilt: 6, browAsym: 4, eyeOpen: 0.7, noseWrinkle: true, gazeX: -3 };
    case '沉思': case '思考': case '深沉':
      return { ...d, mouth: 'pout', mouthW: 0.7, browTilt: 4, browAsym: -3, eyeOpen: 0.8, gazeX: 3, gazeY: 2 };
    case '平静': case '中性': default:
      return { ...d, mouth: base === '中性' ? 'neutral' : 'smile', mouthW: base === '中性' ? 0.9 : 0.85 };
  }
}

/** 强度归一化：兼容 0..1 与 0..100 两种存法 */
function normIntensity(v: number | undefined, fallback = 0.6): number {
  if (v === undefined || v === null || Number.isNaN(v)) return fallback;
  return clamp(v > 1 ? v / 100 : v, 0, 1);
}

/** 肢体段：圆头粗描边（袖子 / 手臂 / 腿） */
function Limb({ x1, y1, x2, y2, w, fill, opacity = 1 }: {
  x1: number; y1: number; x2: number; y2: number; w: number; fill: string; opacity?: number;
}) {
  return (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={fill} strokeWidth={w}
      strokeLinecap="round" opacity={opacity} />
  );
}

/** 嘴形（正面 / 3/4 共用），k 为强度系数 */
function Mouth({ cx, cy, w, kind, k, lip, female }: {
  cx: number; cy: number; w: number; kind: MouthKind; k: number; lip: string; female: boolean;
}) {
  const hw = w / 2;
  const sw = female ? 3.4 : 2.6;
  const stroke = { stroke: lip, strokeWidth: sw, fill: 'none', strokeLinecap: 'round' as const };
  switch (kind) {
    case 'smile':
      return <path d={`M${cx - hw} ${cy - 2} Q${cx} ${cy + 3 + k * 7} ${cx + hw} ${cy - 2}`} {...stroke} />;
    case 'bigSmile':
      return (
        <g>
          <path d={`M${cx - hw} ${cy - 3} Q${cx} ${cy + 6 + k * 13} ${cx + hw} ${cy - 3} Q${cx} ${cy + 2} ${cx - hw} ${cy - 3}Z`}
            fill="#7d3038" stroke={lip} strokeWidth={2} />
          <path d={`M${cx - hw + 3} ${cy - 2} Q${cx} ${cy + 3} ${cx + hw - 3} ${cy - 2} L${cx + hw - 5} ${cy + 2.5} Q${cx} ${cy + 6} ${cx - hw + 5} ${cy + 2.5}Z`} fill="#fff" />
          <ellipse cx={cx} cy={cy + 6 + k * 8} rx={hw * 0.45} ry={3.2} fill="#d97a7a" />
        </g>
      );
    case 'open':
      return <ellipse cx={cx} cy={cy + 2} rx={hw * 0.55} ry={3 + k * 4} fill="#8a3b3b" stroke={lip} strokeWidth={1.8} />;
    case 'smallO':
      return <ellipse cx={cx} cy={cy + 2} rx={4 + k * 3} ry={5 + k * 5} fill="#8a3b3b" stroke={lip} strokeWidth={2} />;
    case 'frown':
      return <path d={`M${cx - hw} ${cy + 4} Q${cx} ${cy - 2 - k * 5} ${cx + hw} ${cy + 4}`} {...stroke} />;
    case 'smirk':
      return <path d={`M${cx - hw} ${cy + 1} Q${cx + hw * 0.3} ${cy + 3 + k * 4} ${cx + hw} ${cy - 3 - k * 2}`} {...stroke} />;
    case 'flat':
      return <path d={`M${cx - hw} ${cy} L${cx + hw} ${cy}`} {...stroke} />;
    case 'wavy':
      return (
        <path d={`M${cx - hw} ${cy + 2} q${hw * 0.5} ${-4 - k * 3} ${hw} 0 q${hw * 0.5} ${4 + k * 3} ${hw} 0`} {...stroke} />
      );
    case 'asym':
      return <path d={`M${cx - hw} ${cy + 3} Q${cx} ${cy - 1} ${cx + hw} ${cy - 3}`} {...stroke} />;
    case 'pout':
      return <path d={`M${cx - hw} ${cy} Q${cx} ${cy + 2.5} ${cx + hw} ${cy}`} {...stroke} strokeWidth={sw + 0.6} />;
    default:
      return <path d={`M${cx - hw} ${cy} Q${cx} ${cy + 1.5 + k * 2} ${cx + hw} ${cy}`} {...stroke} />;
  }
}

/* ------------------------------------------------------------------ */
/* 主组件                                                              */
/* ------------------------------------------------------------------ */

export default function Figure({ c, view = 'front', height = 520 }: {
  c: Character; view?: FigureView; height?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gid = (n: string) => `${n}-${uid}`;

  const anyC = c as unknown as Record<string, unknown>;
  const styleText = String(anyC.style ?? anyC.artStyle ?? anyC['画风'] ?? '');
  const accRaw = anyC.accessory ?? anyC.accessories ?? anyC['配饰'] ?? '';
  const accessoryText = typeof accRaw === 'string' ? accRaw : JSON.stringify(accRaw ?? '');

  const body = c.body ?? ({} as Character['body']);
  const hairCfg = c.hair ?? ({} as Character['hair']);
  const makeup = c.makeup ?? ({} as Character['makeup']);
  const costume = c.costume ?? ({} as Character['costume']);
  const action = c.action ?? ({} as Character['action']);

  const female = has(body.gender || '', '女') || /female/i.test(body.gender || '');
  const male = !female && (has(body.gender || '', '男') || /male/i.test(body.gender || ''));
  const anime = has(styleText, '二次元', '动漫', '日漫', 'anime');
  const ink = has(styleText, '水墨', '国风', '古风画');
  const cyber = has(styleText, '赛博', '科幻', '未来');
  const retro = has(styleText, '复古', '港风', '怀旧');

  /* ---- 调色 ---- */
  let skin = pickColor(SKIN, body.skin || '', '#f0d2b8');
  let hairCol = pickColor(HAIR_COLOR, hairCfg.color || '', '#1c1a1e');
  let cloth = pickColor(CLOTH, costume.color || '', '#23232a');
  const lipBase = pickColor(LIP, makeup.lip || '', '#c08a74');
  if (ink) { skin = mix(skin, '#e8e2d4', 0.35); hairCol = mix(hairCol, '#3a3a3a', 0.4); cloth = mix(cloth, '#8a8a8a', 0.35); }
  if (retro) { skin = mix(skin, '#e8b98a', 0.18); cloth = mix(cloth, '#8a5a3a', 0.15); }
  const skinShadow = shade(skin, -14);
  const hairLight = shade(hairCol, luminance(hairCol) > 0.6 ? -16 : 26);
  const hairDark = shade(hairCol, -22);
  const clothDark = shade(cloth, -26);
  const clothLight = shade(cloth, 20);
  const clothIsLight = luminance(cloth) > 0.62;
  const trim = cyber ? '#57e6ff'
    : has(costume.era || '', '古代', '民国') || has(costume.outfit || '', '汉服', '旗袍', '劲装', '魔法', '铠甲')
      ? '#c9a45c'
      : clothIsLight ? shade(cloth, -38) : '#d8c9a3';
  const makeupK = normIntensity(makeup.intensity, 0.5);
  const lip = mix(mix(skin, '#b96a63', 0.55), lipBase, 0.35 + makeupK * 0.65);
  const blushCol = has(makeup.style || '', '古风') ? '#e07856' : '#e88a7a';
  const shadowCol = has(makeup.style || '', '烟熏') ? '#4a3f55'
    : has(makeup.style || '', '古风') ? '#c96a4a'
    : has(makeup.style || '', '舞台', '精致') ? '#8a5aa0'
    : has(makeup.style || '', '复古') ? '#a06a4a' : '#d99a8c';
  const irisCol = has(body.feature || '', '异瞳') ? '#3d6ea5'
    : cyber ? '#2ec5d8' : has(body.temperament || '', '神秘') ? '#6b4a8f' : '#3d2617';
  const streakCol = has(hairCfg.color || '', '挑染')
    ? (has(hairCfg.color || '', '蓝') ? '#57a8e6' : has(hairCfg.color || '', '粉') ? '#f2a7c3'
      : has(hairCfg.color || '', '紫') ? '#a678d8' : has(hairCfg.color || '', '绿') ? '#5fc98a' : '#e65a8a')
    : '';

  /* ---- 分类 ---- */
  const hairKind = classifyHair(hairCfg.style || '');
  const outfit = classifyOutfit(costume.outfit || '');
  const pose: PoseKind =
    classifyPose(action.posture || '') ?? classifyPose(action.signature || '') ??
    classifyPose(action.gesture || '') ?? 'stand';
  const expr = exprParams(c.expression?.base || '中性');
  const exprK = normIntensity(c.expression?.intensity, 0.6);
  const material = costume.material || '';
  const sheen = has(material, '丝绸', '雪纺', '缎') ? 0.34
    : has(material, '皮革', '金属') ? 0.42 : has(material, '羊毛', '棉麻') ? 0.07 : 0.16;
  const embroidered = has(material, '刺绣', '锦缎');
  const accText = `${accessoryText} ${action.signature || ''}`;

  /* ---- 体型 / 身高感指标（viewBox 0 0 300 560） ---- */
  const slim = has(body.build || '', '纤细', '清瘦', '苗条', '娇小');
  const broad = has(body.build || '', '魁梧', '健美', '壮硕', '肌肉');
  const plump = has(body.build || '', '丰腴', '丰满');
  const tall = has(body.height || '', '高挑', '超模', '修长', '高大');
  const short = has(body.height || '', '娇小', '矮小', '萝莉', '小个');
  const young = has(body.age || '', '少女', '少年', '18', '萝莉', '正太');
  const mature = has(body.age || '', '45', '50', '老年', '成熟大叔', '中年');

  const CX = 150;
  const headRY = (tall ? 45 : short ? 52 : 48) + (has(body.faceShape || '', '长脸') ? 6 : has(body.faceShape || '', '圆脸') ? -3 : 0);
  const headRX = (female ? 39 : male ? 41 : 40) + (short ? 4 : tall ? -2 : 0)
    + (has(body.faceShape || '', '圆脸', '方脸') ? 4 : has(body.faceShape || '', '瓜子', '菱形') ? -3 : 0);
  const headCY = tall ? 80 : short ? 88 : 84;
  const shoulderY = tall ? 148 : short ? 157 : 152;
  const waistY = pose === 'seated' ? 264 : tall ? 230 : short ? 246 : 238;
  const hipY = pose === 'seated' ? 332 : tall ? 274 : short ? 292 : 283;
  const ankleY = 502;
  const kneeY = pose === 'seated' ? 404 : Math.round((hipY + ankleY) / 2);
  const shoulderHalf = (female ? 46 : male ? 57 : 51) + (slim ? -6 : 0) + (broad ? 11 : 0) + (plump ? 5 : 0);
  const waistHalf = (female ? 27 : male ? 35 : 31) + (slim ? -4 : 0) + (broad ? 9 : 0) + (plump ? 12 : 0);
  const hipHalf = (female ? 42 : male ? 38 : 40) + (slim ? -5 : 0) + (broad ? 8 : 0) + (plump ? 11 : 0);
  const armW = (female ? 16 : male ? 20 : 18) + (slim ? -3 : 0) + (broad ? 6 : 0) + (plump ? 4 : 0);
  const legW = (female ? 23 : male ? 26 : 24) + (slim ? -4 : 0) + (broad ? 7 : 0) + (plump ? 6 : 0);
  const neckW = female ? 12 : 15;

  /* 下装 / 袖型 */
  type Lower = 'pants' | 'skirt' | 'longSkirt' | 'shorts' | 'bare' | 'qipao';
  const lower: Lower =
    outfit === 'qipao' ? 'qipao'
    : outfit === 'hanfu' || outfit === 'robe' || outfit === 'gown' ? 'longSkirt'
    : outfit === 'dress' ? 'skirt'
    : outfit === 'school' ? (female ? 'skirt' : 'pants')
    : outfit === 'swim' ? 'bare'
    : outfit === 'sport' ? (has(costume.outfit || '', '瑜伽', '长裤', '紧身') ? 'pants' : 'shorts')
    : outfit === 'default' && female ? 'skirt' : 'pants';
  const sleeve: 'long' | 'short' | 'none' | 'wide' =
    outfit === 'gown' || outfit === 'swim' ? 'none'
    : outfit === 'dress' || outfit === 'sport' ? 'short'
    : outfit === 'hanfu' || outfit === 'robe' ? 'wide' : 'long';
  const pantsCol = outfit === 'leather' || outfit === 'casual' ? mix(cloth, '#33507e', 0.45)
    : outfit === 'sport' ? shade(cloth, -18)
    : outfit === 'school' && !female ? '#3a4152'
    : clothIsLight ? shade(cloth, -30) : shade(cloth, -14);
  const shoeKind: 'heel' | 'boot' | 'sneaker' | 'loafer' | 'cloth' | 'sandal' =
    outfit === 'qipao' || outfit === 'gown' || (outfit === 'dress' && female) ? 'heel'
    : outfit === 'martial' || outfit === 'tech' || outfit === 'leather' || outfit === 'armor' || outfit === 'trench' ? 'boot'
    : outfit === 'sport' || outfit === 'casual' ? 'sneaker'
    : outfit === 'hanfu' || outfit === 'robe' ? 'cloth'
    : outfit === 'swim' ? 'sandal' : 'loafer';
  const shoeCol = shoeKind === 'sneaker' ? '#e8e6e0'
    : shoeKind === 'cloth' ? shade(cloth, -20)
    : has(costume.color || '', '正红') && shoeKind === 'heel' ? '#8e1f2d' : '#2b2320';

  /* 发长（后发下摆） */
  const hairLenY = has(hairCfg.length || '', '超长') ? 440
    : has(hairCfg.length || '', '长') ? 368
    : has(hairCfg.length || '', '中长', '中') ? 302
    : has(hairCfg.length || '', '短') ? 232
    : hairKind === 'longStraight' || hairKind === 'wavy' || hairKind === 'hime' ? 368
    : hairKind === 'medium' || hairKind === 'curly' || hairKind === 'wolf' ? 292 : 240;

  /* ---- 正面手臂关节 ---- */
  interface Joints { sx: number; sy: number; ex: number; ey: number; wx: number; wy: number }
  function armJoints(tq: boolean): { L: Joints; R: Joints } {
    const shL = shoulderHalf * (tq ? 0.8 : 1);
    const shR = shoulderHalf * (tq ? 1.04 : 1);
    const baseL: Joints = { sx: CX - shL, sy: shoulderY + 8, ex: CX - shL - 11, ey: waistY + 4, wx: CX - hipHalf - 13, wy: hipY + 38 };
    const baseR: Joints = { sx: CX + shR, sy: shoulderY + (tq ? 4 : 8), ex: CX + shR + 11, ey: waistY + 4, wx: CX + hipHalf + 13, wy: hipY + 38 };
    switch (pose) {
      case 'crossed':
        return {
          L: { ...baseL, ex: CX - shL - 13, ey: waistY + 16, wx: CX + 20, wy: waistY - 16 },
          R: { ...baseR, ex: CX + shR + 13, ey: waistY + 16, wx: CX - 20, wy: waistY - 2 },
        };
      case 'greeting':
        return {
          L: { ...baseL, ex: CX - shL - 15, ey: waistY + 12, wx: CX - 7, wy: shoulderY + 62 },
          R: { ...baseR, ex: CX + shR + 15, ey: waistY + 12, wx: CX + 7, wy: shoulderY + 62 },
        };
      case 'wave':
        return { L: baseL, R: { ...baseR, ex: CX + shR + 24, ey: shoulderY - 2, wx: CX + shR + 30, wy: shoulderY - 62 } };
      case 'salute':
        return { L: baseL, R: { ...baseR, ex: CX + shR + 26, ey: shoulderY + 26, wx: CX + headRX - 2, wy: headCY - headRY + 16 } };
      case 'forehead':
        return { L: baseL, R: { ...baseR, ex: CX + shR + 28, ey: shoulderY + 42, wx: CX + 18, wy: headCY - headRY + 22 } };
      case 'hairTouch':
        return { L: baseL, R: { ...baseR, ex: CX + shR + 30, ey: shoulderY + 52, wx: CX + headRX + 4, wy: headCY - 6 } };
      case 'glassesTouch':
        return { L: baseL, R: { ...baseR, ex: CX + shR + 24, ey: shoulderY + 58, wx: CX + 20, wy: headCY + 10 } };
      case 'chinRest':
        return {
          L: { ...baseL, ex: CX - shL - 6, ey: waistY + 10, wx: CX + 14, wy: waistY - 8 },
          R: { ...baseR, ex: CX + shR + 18, ey: waistY + 2, wx: CX + 12, wy: headCY + headRY - 4 },
        };
      case 'fist':
        return { L: baseL, R: { ...baseR, ex: CX + shR + 16, ey: waistY + 8, wx: CX + shR + 8, wy: waistY - 34 } };
      case 'handsOnHip':
        return {
          L: { ...baseL, ex: CX - shL - 24, ey: waistY + 6, wx: CX - waistHalf - 8, wy: hipY - 4 },
          R: { ...baseR, ex: CX + shR + 24, ey: waistY + 6, wx: CX + waistHalf + 8, wy: hipY - 4 },
        };
      case 'openArms':
        return {
          L: { ...baseL, ex: CX - shL - 34, ey: shoulderY + 34, wx: CX - shL - 58, wy: shoulderY + 6 },
          R: { ...baseR, ex: CX + shR + 34, ey: shoulderY + 34, wx: CX + shR + 58, wy: shoulderY + 6 },
        };
      case 'stride':
        return {
          L: { ...baseL, ex: CX - shL - 14, ey: waistY - 2, wx: CX - hipHalf - 20, wy: hipY + 22 },
          R: { ...baseR, ex: CX + shR + 12, ey: waistY + 10, wx: CX + hipHalf + 8, wy: hipY + 52 },
        };
      case 'seated':
        return {
          L: { ...baseL, ex: CX - shL - 12, ey: waistY + 18, wx: CX - 44, wy: kneeY - 8 },
          R: { ...baseR, ex: CX + shR + 12, ey: waistY + 18, wx: CX + 44, wy: kneeY - 8 },
        };
      case 'lookback': case 'turn':
        return {
          L: { ...baseL, ex: CX - shL - 22, ey: waistY + 4, wx: CX - waistHalf - 6, wy: hipY - 2 },
          R: baseR,
        };
      default:
        return { L: baseL, R: baseR };
    }
  }
  /** 前臂是否画在躯干之前（垂臂）还是之后（交叉/行礼/抬手） */
  const forearmFront = ['crossed', 'greeting', 'wave', 'salute', 'forehead', 'hairTouch',
    'glassesTouch', 'chinRest', 'fist', 'openArms', 'seated'].includes(pose);

  /* ---- 鞋（正面） ---- */
  function shoeFront(x: number, dir: 1 | -1) {
    const y = ankleY;
    if (shoeKind === 'sandal') {
      return (
        <g>
          <path d={`M${x - 10} ${y + 16} Q${x + dir * 16} ${y + 20} ${x + dir * 18} ${y + 12} L${x - 8} ${y + 8}Z`} fill={shoeCol} />
          <path d={`M${x - 6} ${y + 8} L${x + dir * 8} ${y + 2} M${x + dir * 10} ${y + 10} L${x} ${y}`} stroke={shoeCol} strokeWidth={3} fill="none" />
        </g>
      );
    }
    if (shoeKind === 'sneaker') {
      return (
        <g>
          <path d={`M${x - 11} ${y + 4} L${x - 11} ${y + 16} Q${x + dir * 20} ${y + 20} ${x + dir * 19} ${y + 10} Q${x + dir * 6} ${y + 2} ${x - 2} ${y}Z`} fill={shoeCol} stroke="#c9c4ba" strokeWidth={1.2} />
          <path d={`M${x - 11} ${y + 16} L${x + dir * 19} ${y + 16}`} stroke={cloth} strokeWidth={4} />
          <path d={`M${x - 4} ${y + 6} l${dir * 8} 2 M${x - 4} ${y + 10} l${dir * 9} 2`} stroke="#b9b4aa" strokeWidth={1.6} />
        </g>
      );
    }
    return (
      <g>
        {shoeKind === 'boot' && <path d={`M${x - 12} ${y - 34} L${x + 12} ${y - 34} L${x + 11} ${y + 8} L${x - 11} ${y + 8}Z`} fill={shoeCol} />}
        {shoeKind === 'boot' && <rect x={x - 12} y={y - 38} width={24} height={7} rx={3} fill={shade(shoeCol, 18)} />}
        <path d={`M${x - 11} ${y + 2} Q${x - 12} ${y + 16} ${x - 4} ${y + 17} L${x + dir * 18} ${y + 17} Q${x + dir * 21} ${y + 8} ${x + dir * 8} ${y + 4} Q${x} ${y} ${x - 11} ${y + 2}Z`} fill={shoeCol} />
        {shoeKind === 'heel' && <path d={`M${x - 9} ${y + 17} L${x - 3} ${y + 17} L${x - 5} ${y + 30} L${x - 9} ${y + 30}Z`} fill={shade(shoeCol, -12)} />}
        {shoeKind === 'heel' && <ellipse cx={x + dir * 6} cy={y + 7} rx={7} ry={2.6} fill="#ffffff" opacity={0.28} />}
        {shoeKind === 'cloth' && <path d={`M${x - 10} ${y + 12} Q${x + dir * 8} ${y + 8} ${x + dir * 17} ${y + 13}`} stroke={trim} strokeWidth={2.4} fill="none" />}
        {shoeKind === 'loafer' && <rect x={x - 6} y={y + 4} width={13} height={4} rx={2} fill={trim} opacity={0.85} />}
      </g>
    );
  }

  /* ---- 脸（正面 / 3/4） ---- */
  function faceFront(cx: number, tq: boolean) {
    const rxL = headRX * (tq ? 0.86 : 1);
    const rxR = headRX * (tq ? 1.0 : 1);
    const top = headCY - headRY;
    const chin = headCY + headRY;
    const jaw = has(body.faceShape || '', '方脸') ? 0.8
      : has(body.faceShape || '', '圆脸') ? 0.74
      : has(body.faceShape || '', '瓜子') ? 0.36
      : has(body.faceShape || '', '菱形') ? 0.44 : 0.56;
    const facePath =
      `M${cx} ${top} C${cx + rxR * 0.84} ${top + 3} ${cx + rxR} ${headCY - 20} ${cx + rxR * 0.97} ${headCY + 8}` +
      ` C${cx + rxR * 0.92} ${headCY + headRY * 0.58} ${cx + rxR * jaw} ${chin - 7} ${cx + (tq ? 5 : 0)} ${chin}` +
      ` C${cx - rxL * jaw} ${chin - 7} ${cx - rxL * 0.92} ${headCY + headRY * 0.58} ${cx - rxL * 0.97} ${headCY + 8}` +
      ` C${cx - rxL} ${headCY - 20} ${cx - rxL * 0.84} ${top + 3} ${cx} ${top}Z`;
    const eyeY = headCY + 5;
    const eyeDX = headRX * 0.44;
    const exL = cx - eyeDX * (tq ? 0.78 : 1) + (tq ? 4 : 0);
    const exR = cx + eyeDX + (tq ? 4 : 0);
    const mouthY = chin - 17;
    const mouthCX = cx + (tq ? 6 : 0);
    const blushO = clamp((female ? 0.1 : 0.03) + makeupK * 0.34 + expr.blushBoost, 0, 0.72)
      * (has(makeup.style || '', '素颜', '男士') ? 0.35 : 1);
    const eyeScale = (anime ? 1.22 : 1) * (young ? 1.1 : 1) * (has(styleText, '写实') ? 0.92 : 1);
    const eyeW = (female ? 12.5 : 11.5) * eyeScale;
    const browThick = has(makeup.brow || '', '剑眉') || male ? 4.4 : has(makeup.brow || '', '柳叶') ? 2.6 : 3.4;
    const browArch = has(makeup.brow || '', '弯月', '柳叶') ? 6 : has(makeup.brow || '', '平眉') ? 1.5 : 3.5;
    const tiltK = 0.35 + exprK * 0.75;

    const eye = (ex: number, side: 1 | -1, wScale: number) => {
      const w = eyeW * wScale;
      const open = clamp(expr.eyeOpen * (0.75 + exprK * 0.4), 0.12, 1.35);
      const h = Math.max(1.1, w * 0.6 * open);
      const outerDy = has(body.eyes || '', '丹凤', '桃花') ? -3.2 : has(body.eyes || '', '下垂') ? 3 : -0.8;
      const innerX = ex - side * w / 2;
      const outerX = ex + side * w / 2;
      if (expr.happyEyes && exprK > 0.25) {
        return (
          <g key={side}>
            <path d={`M${innerX} ${eyeY + 2} Q${ex} ${eyeY - 6 - exprK * 3} ${outerX} ${eyeY + 1 + outerDy * 0.4}`}
              stroke="#2a211c" strokeWidth={3.2} fill="none" strokeLinecap="round" />
            {female && <path d={`M${outerX} ${eyeY + 1} l${side * 4} -2.5`} stroke="#2a211c" strokeWidth={2.2} strokeLinecap="round" />}
          </g>
        );
      }
      const irisR = Math.min(h * 0.92, w * 0.34);
      const gx = clamp(expr.gazeX, -3, 3) * 0.8;
      const gy = clamp(expr.gazeY, -2, 3) * 0.7;
      const thisIris = has(body.feature || '', '异瞳') && side < 0 ? '#8a5a2a' : irisCol;
      return (
        <g key={side}>
          {/* 眼影 */}
          {makeupK > 0.08 && !has(makeup.style || '', '素颜', '男士') && (
            <ellipse cx={ex} cy={eyeY - h - 2.5} rx={w * 0.62} ry={4.6}
              fill={shadowCol} opacity={makeupK * (has(makeup.style || '', '烟熏') ? 0.75 : 0.45)} />
          )}
          <path d={`M${innerX} ${eyeY} Q${ex} ${eyeY - h * 1.7} ${outerX} ${eyeY + outerDy} Q${ex} ${eyeY + h * 1.25} ${innerX} ${eyeY}Z`}
            fill="#fffaf4" />
          <circle cx={ex + gx} cy={eyeY + gy * 0.6} r={irisR} fill={thisIris} />
          <circle cx={ex + gx} cy={eyeY + gy * 0.6} r={irisR * 0.52} fill="#17100c" />
          <circle cx={ex + gx + irisR * 0.36} cy={eyeY + gy * 0.6 - irisR * 0.38} r={Math.max(1, irisR * 0.3)} fill="#fff" />
          {/* 上眼线 / 睫毛 */}
          <path d={`M${innerX} ${eyeY} Q${ex} ${eyeY - h * 1.85} ${outerX} ${eyeY + outerDy}`}
            stroke="#241a14" strokeWidth={female ? 3 : 2.4} fill="none" strokeLinecap="round" />
          {female && makeupK > 0.25 && (
            <path d={`M${outerX} ${eyeY + outerDy} l${side * (4 + makeupK * 3)} ${-2.4 - makeupK * 1.6}`}
              stroke="#241a14" strokeWidth={2.4} strokeLinecap="round" />
          )}
          <path d={`M${innerX + side * 1.5} ${eyeY + h * 0.9} Q${ex} ${eyeY + h * 1.35} ${outerX - side * 1.5} ${eyeY + outerDy + h * 0.55}`}
            stroke={skinShadow} strokeWidth={1.3} fill="none" opacity={0.8} />
          {!has(body.eyes || '', '单眼皮') && (
            <path d={`M${innerX + side * 2} ${eyeY - h - 3.4} Q${ex} ${eyeY - h * 1.9 - 3} ${outerX - side * 2} ${eyeY + outerDy - 3.6}`}
              stroke={skinShadow} strokeWidth={1.4} fill="none" opacity={0.75} />
          )}
          {has(body.eyes || '', '单眼皮') && (
            <path d={`M${innerX} ${eyeY - 2.6} Q${ex} ${eyeY - h - 4.4} ${outerX} ${eyeY + outerDy - 2.6}`}
              stroke={skinShadow} strokeWidth={1.6} fill="none" opacity={0.9} />
          )}
          {expr.underEye && (
            <path d={`M${ex - w * 0.36} ${eyeY + h + 5} Q${ex} ${eyeY + h + 8} ${ex + w * 0.36} ${eyeY + h + 5}`}
              stroke={mix(skin, '#7a5a6b', 0.55)} strokeWidth={1.7} fill="none" opacity={0.75} />
          )}
        </g>
      );
    };

    const brow = (ex: number, side: 1 | -1, wScale: number) => {
      const w = eyeW * 1.24 * wScale;
      const innerX = ex - side * w / 2;
      const outerX = ex + side * w / 2;
      const baseY = eyeY - 15 + expr.browY * tiltK + (side > 0 ? expr.browAsym * tiltK : 0);
      const innerY = baseY + expr.browTilt * tiltK;
      const outerY = baseY - expr.browTilt * 0.35 * tiltK
        + (has(makeup.brow || '', '挑眉') ? -4 : has(makeup.brow || '', '剑眉') ? 1.5 : 0);
      return (
        <path key={side}
          d={`M${innerX} ${innerY} Q${ex} ${Math.min(innerY, outerY) - browArch} ${outerX} ${outerY}`}
          stroke={mix(hairCol, '#2a211c', 0.45)} strokeWidth={browThick} fill="none" strokeLinecap="round" />
      );
    };

    return (
      <g>
        {/* 耳 */}
        <ellipse cx={cx - rxL - 1} cy={headCY + 9} rx={6.5} ry={10} fill={skin} />
        <ellipse cx={cx + rxR + 1} cy={headCY + 9} rx={6.5} ry={10} fill={skin} />
        <ellipse cx={cx - rxL - 1} cy={headCY + 9} rx={3} ry={5.5} fill={skinShadow} opacity={0.7} />
        <ellipse cx={cx + rxR + 1} cy={headCY + 9} rx={3} ry={5.5} fill={skinShadow} opacity={0.7} />
        {/* 脸 */}
        <path d={facePath} fill={`url(#${gid('skin')})`} />
        <path d={`M${cx + rxR * 0.55} ${top + 16} Q${cx + rxR * 0.98} ${headCY + 6} ${cx + rxR * 0.6} ${chin - 14} Q${cx + rxR * 0.86} ${headCY + 4} ${cx + rxR * 0.55} ${top + 16}Z`}
          fill={skinShadow} opacity={tq ? 0.34 : 0.2} />
        <ellipse cx={cx - rxL * 0.34} cy={top + 26} rx={rxL * 0.42} ry={15} fill="#ffffff" opacity={0.2} />
        {/* 腮红 / 高光 */}
        <ellipse cx={cx - rxL * 0.58} cy={mouthY - 13} rx={11} ry={6} fill={blushCol} opacity={blushO} />
        <ellipse cx={cx + rxR * 0.58} cy={mouthY - 13} rx={11} ry={6} fill={blushCol} opacity={blushO} />
        {mature && (
          <g stroke={skinShadow} strokeWidth={1.4} fill="none" opacity={0.8}>
            <path d={`M${cx - 15} ${top + 24} Q${cx} ${top + 21} ${cx + 15} ${top + 24}`} />
            <path d={`M${mouthCX - 14} ${mouthY - 9} Q${mouthCX - 17} ${mouthY + 1} ${mouthCX - 13} ${mouthY + 7}`} />
            <path d={`M${mouthCX + 14} ${mouthY - 9} Q${mouthCX + 17} ${mouthY + 1} ${mouthCX + 13} ${mouthY + 7}`} />
          </g>
        )}
        {brow(exL, -1, tq ? 0.82 : 1)}
        {brow(exR, 1, 1)}
        {eye(exL, -1, tq ? 0.8 : 1)}
        {eye(exR, 1, 1)}
        {/* 鼻 */}
        <path d={`M${mouthCX + 1} ${eyeY + 9} Q${mouthCX - 2.5} ${mouthY - 13} ${mouthCX + 0.5} ${mouthY - 10} Q${mouthCX + 4} ${mouthY - 9} ${mouthCX + 5.5} ${mouthY - 11}`}
          stroke={skinShadow} strokeWidth={2} fill="none" strokeLinecap="round" />
        {expr.noseWrinkle && (
          <g stroke={skinShadow} strokeWidth={1.7} fill="none" strokeLinecap="round">
            <path d={`M${mouthCX - 7} ${eyeY + 10} l5 3 M${mouthCX + 8} ${eyeY + 10} l-5 3`} />
          </g>
        )}
        <Mouth cx={mouthCX} cy={mouthY} w={(female ? 25 : 23) * expr.mouthW} kind={expr.mouth} k={exprK} lip={lip} female={female} />
        {female && makeupK > 0.3 && expr.mouth !== 'bigSmile' && (
          <ellipse cx={mouthCX - 3} cy={mouthY + 2.6} rx={5} ry={1.5} fill="#ffffff" opacity={0.35} />
        )}
        {has(body.feature || '', '虎牙') && (expr.mouth === 'bigSmile' || expr.mouth === 'smile') && (
          <path d={`M${mouthCX + 7} ${mouthY} l2.6 0 l-1.3 5Z`} fill="#fff" stroke="#d8cfc4" strokeWidth={0.7} />
        )}
        {/* 标志特征 */}
        {has(body.feature || '', '泪痣') && <circle cx={exR - 4} cy={eyeY + 13} r={2.3} fill="#3a2a22" />}
        {has(body.feature || '', '眉间痣') && <circle cx={cx + (tq ? 4 : 0)} cy={eyeY - 13} r={2.3} fill="#3a2a22" />}
        {has(body.feature || '', '酒窝') && (
          <g fill={skinShadow}><circle cx={mouthCX - 17} cy={mouthY - 1} r={2.8} /><circle cx={mouthCX + 17} cy={mouthY - 1} r={2.8} /></g>
        )}
        {has(body.feature || '', '雀斑') && (
          <g fill="#c98d5a" opacity={0.85}>
            {[-16, -9, -3, 5, 11, 17].map((dx) => <circle key={dx} cx={mouthCX + dx} cy={mouthY - 16 + Math.abs(dx) * 0.14} r={1.5} />)}
          </g>
        )}
        {has(body.feature || '', '伤疤', '疤痕') && (
          <path d={`M${cx - rxL * 0.62} ${mouthY - 24} l9 13`} stroke={mix(skin, '#b56a5a', 0.6)} strokeWidth={2.2} strokeLinecap="round" />
        )}
        {has(body.feature || '', '胡须', '胡子', '络腮', '胡茬') && (
          <g>
            <path d={`M${cx - rxL * 0.82} ${mouthY - 16} Q${cx - rxL * 0.7} ${chin - 2} ${cx} ${chin + 1} Q${cx + rxR * 0.7} ${chin - 2} ${cx + rxR * 0.82} ${mouthY - 16} Q${cx + rxR * 0.5} ${mouthY + 9} ${cx} ${mouthY + 10} Q${cx - rxL * 0.5} ${mouthY + 9} ${cx - rxL * 0.82} ${mouthY - 16}Z`}
              fill={hairCol} opacity={0.88} />
            <path d={`M${mouthCX - 11} ${mouthY - 4} Q${mouthCX} ${mouthY - 8} ${mouthCX + 11} ${mouthY - 4} Q${mouthCX} ${mouthY - 1} ${mouthCX - 11} ${mouthY - 4}Z`} fill={hairCol} />
          </g>
        )}
        {has(makeup.style || '', '古风') && (
          <g fill="#c0273a" opacity={0.9}>
            <ellipse cx={cx + (tq ? 4 : 0)} cy={eyeY - 14} rx={2.2} ry={4} />
            <ellipse cx={cx + (tq ? 4 : 0) - 4.4} cy={eyeY - 12} rx={1.8} ry={3.2} transform={`rotate(-32 ${cx - 4} ${eyeY - 12})`} />
            <ellipse cx={cx + (tq ? 4 : 0) + 4.4} cy={eyeY - 12} rx={1.8} ry={3.2} transform={`rotate(32 ${cx + 4} ${eyeY - 12})`} />
          </g>
        )}
        {expr.tear && (
          <path d={`M${exL - 8} ${eyeY + 9} q-3.4 7 0 10 q3.4 -3 0 -10Z`} fill="#9fd4e8" opacity={0.9} />
        )}
        {expr.sweat && (
          <path d={`M${cx + rxR + 7} ${top + 30} q-4.4 8.4 0 12 q4.4 -3.6 0 -12Z`} fill="#9fd4e8" opacity={0.9} />
        )}
      </g>
    );
  }

  /* ---- 发型：后层（正面 / 3/4，画在身体之后） ---- */
  function hairBack(cx: number) {
    const T = headCY - headRY - 8;
    const strand = (d: string, o = 0.4) => (
      <path d={d} stroke={hairLight} strokeWidth={2.2} fill="none" opacity={o} strokeLinecap="round" />
    );
    switch (hairKind) {
      case 'buzz': case 'short': case 'sidePart': case 'slickBack': case 'fingerWave':
        return null;
      case 'bun':
        return <g><circle cx={cx} cy={T + 2} r={17} fill={`url(#${gid('hair')})`} />
          <path d={`M${cx - 12} ${T - 4} Q${cx} ${T - 14} ${cx + 12} ${T - 4}`} stroke={hairLight} strokeWidth={2.4} fill="none" opacity={0.55} /></g>;
      case 'updo':
        return <g><ellipse cx={cx} cy={T + 6} rx={24} ry={19} fill={`url(#${gid('hair')})`} />
          <path d={`M${cx - 18} ${T + 2} Q${cx} ${T - 12} ${cx + 18} ${T + 2} M${cx - 14} ${T + 12} Q${cx} ${T} ${cx + 14} ${T + 12}`}
            stroke={hairLight} strokeWidth={2.2} fill="none" opacity={0.5} /></g>;
      case 'highPony':
        return (
          <g>
            <path d={`M${cx + 4} ${T + 4} Q${cx + 58} ${T + 34} ${cx + 52} ${headCY + 96} Q${cx + 48} ${hairLenY - 52} ${cx + 34} ${hairLenY - 18} Q${cx + 40} ${headCY + 90} ${cx + 16} ${T + 26} Q${cx + 6} ${T + 12} ${cx + 4} ${T + 4}Z`}
              fill={`url(#${gid('hair')})`} />
            {strand(`M${cx + 26} ${T + 30} Q${cx + 46} ${headCY + 90} ${cx + 38} ${hairLenY - 60}`)}
            <circle cx={cx + 5} cy={T + 7} r={8} fill={hairCol} />
          </g>
        );
      case 'twinTail': {
        const tail = (dir: 1 | -1) => (
          <g key={dir}>
            <path d={`M${cx + dir * (headRX - 2)} ${headCY - 26} Q${cx + dir * (headRX + 30)} ${headCY + 40} ${cx + dir * (headRX + 22)} ${hairLenY - 26} Q${cx + dir * (headRX + 8)} ${hairLenY} ${cx + dir * (headRX - 4)} ${hairLenY - 34} Q${cx + dir * (headRX - 8)} ${headCY + 50} ${cx + dir * (headRX - 12)} ${headCY - 14}Z`}
              fill={`url(#${gid('hair')})`} />
            {strand(`M${cx + dir * (headRX + 12)} ${headCY + 10} Q${cx + dir * (headRX + 20)} ${headCY + 110} ${cx + dir * (headRX + 12)} ${hairLenY - 70}`)}
          </g>
        );
        return <g>{tail(-1)}{tail(1)}</g>;
      }
      case 'bob': {
        const by = headCY + headRY + 26;
        return (
          <g>
            <path d={`M${cx - headRX - 9} ${headCY + 6} Q${cx - headRX - 12} ${T + 2} ${cx} ${T} Q${cx + headRX + 12} ${T + 2} ${cx + headRX + 9} ${headCY + 6} L${cx + headRX + 7} ${by} Q${cx} ${by + 13} ${cx - headRX - 7} ${by}Z`}
              fill={`url(#${gid('hair')})`} />
            {strand(`M${cx - headRX + 4} ${T + 26} Q${cx - headRX - 2} ${headCY + 30} ${cx - headRX + 2} ${by - 8}`)}
            {strand(`M${cx + headRX - 4} ${T + 26} Q${cx + headRX + 2} ${headCY + 30} ${cx + headRX - 2} ${by - 8}`)}
          </g>
        );
      }
      case 'curly': {
        const circles: ReactNode[] = [];
        const rows = Math.max(3, Math.round((hairLenY - headCY) / 34));
        for (let i = 0; i < rows; i++) {
          const y = headCY - 22 + i * 32;
          const spread = headRX + 12 - Math.max(0, i - 3) * 3;
          circles.push(<circle key={`l${i}`} cx={cx - spread} cy={y} r={17} fill={hairCol} />);
          circles.push(<circle key={`r${i}`} cx={cx + spread} cy={y} r={17} fill={hairCol} />);
          circles.push(<circle key={`l2${i}`} cx={cx - spread + 13} cy={y + 13} r={14} fill={shade(hairCol, 8)} />);
          circles.push(<circle key={`r2${i}`} cx={cx + spread - 13} cy={y + 13} r={14} fill={shade(hairCol, 8)} />);
        }
        return <g>{circles}</g>;
      }
      case 'wavy': {
        const w = headRX + 21;
        const bumps = 6;
        let left = `M${cx - w} ${headCY - 30}`;
        let right = '';
        for (let i = 0; i < bumps; i++) {
          const y0 = headCY - 30 + ((hairLenY - headCY + 30) / bumps) * i;
          const y1 = headCY - 30 + ((hairLenY - headCY + 30) / bumps) * (i + 1);
          left += ` Q${cx - w - 11} ${(y0 + y1) / 2} ${cx - w + 3} ${y1}`;
          right = ` Q${cx + w + 11} ${(y0 + y1) / 2} ${cx + w - 3} ${y0}` + right;
        }
        return (
          <g>
            <path d={`${left} Q${cx} ${hairLenY + 16} ${cx + w - 3} ${hairLenY}${right} Q${cx + w - 6} ${T} ${cx} ${T} Q${cx - w + 6} ${T} ${cx - w} ${headCY - 30}Z`}
              fill={`url(#${gid('hair')})`} />
            {strand(`M${cx - w + 15} ${headCY} q-9 44 2 88 q9 44 -2 88`, 0.45)}
            {strand(`M${cx + w - 15} ${headCY} q9 44 -2 88 q-9 44 2 88`, 0.45)}
          </g>
        );
      }
      case 'wolf': {
        const by = Math.min(hairLenY, headCY + 128);
        const spikes: string[] = [];
        for (let i = 0; i <= 6; i++) {
          const x = cx - headRX - 12 + ((headRX + 12) * 2 / 6) * i;
          spikes.push(`L${x} ${by - (i % 2 === 0 ? 0 : 22)}`);
        }
        return (
          <path d={`M${cx - headRX - 12} ${headCY - 20} Q${cx - headRX - 14} ${T} ${cx} ${T} Q${cx + headRX + 14} ${T} ${cx + headRX + 12} ${headCY - 20} ${spikes.reverse().join(' ')}Z`}
            fill={`url(#${gid('hair')})`} />
        );
      }
      default: {
        /* longStraight / hime / medium / braid / lowPony：垂背发片 */
        const w = headRX + (hairKind === 'medium' ? 14 : 17);
        const by = hairKind === 'braid' || hairKind === 'lowPony' ? headCY + 92 : hairLenY;
        return (
          <g>
            <path d={`M${cx - w} ${headCY - 26} Q${cx - w - 4} ${T + 4} ${cx} ${T} Q${cx + w + 4} ${T + 4} ${cx + w} ${headCY - 26} L${cx + w - 5} ${by - 14} Q${cx} ${by + 12} ${cx - w + 5} ${by - 14}Z`}
              fill={`url(#${gid('hair')})`} />
            {strand(`M${cx - w + 14} ${headCY} L${cx - w + 17} ${by - 42}`)}
            {strand(`M${cx + w - 14} ${headCY} L${cx + w - 17} ${by - 42}`)}
            {strand(`M${cx - 12} ${T + 30} L${cx - 16} ${by - 70}`, 0.28)}
          </g>
        );
      }
    }
  }

  /* ---- 发型：前层（刘海 / 侧发 / 辫子，画在脸与躯干之上） ---- */
  function hairFront(cx: number) {
    const T = headCY - headRY - 8;
    const L = cx - headRX;
    const R = cx + headRX;
    const cap = (inner: string) =>
      `M${L - 5} ${headCY + 12} Q${L - 9} ${T + 2} ${cx} ${T} Q${R + 9} ${T + 2} ${R + 5} ${headCY + 12} ${inner}Z`;
    const shine = (d: string, o = 0.5) => (
      <path d={d} stroke={hairLight} strokeWidth={2.4} fill="none" opacity={o} strokeLinecap="round" />
    );
    const streak = streakCol ? (
      <path d={`M${L + 9} ${T + 24} Q${L + 2} ${headCY + 70} ${L + 10} ${Math.min(hairLenY, headCY + 190)}`}
        stroke={streakCol} strokeWidth={6} fill="none" opacity={0.9} strokeLinecap="round" />
    ) : null;

    switch (hairKind) {
      case 'buzz':
        return (
          <g>
            <path d={cap(`Q${R - 2} ${headCY - headRY + 24} ${cx} ${headCY - headRY + 17} Q${L + 2} ${headCY - headRY + 24} ${L - 5} ${headCY + 12}`)}
              fill={hairCol} opacity={0.94} />
            {shine(`M${L + 12} ${T + 22} Q${cx} ${T + 10} ${R - 12} ${T + 22}`, 0.35)}
          </g>
        );
      case 'fingerWave':
        return (
          <g>
            <path d={cap(`Q${R} ${headCY - 16} ${cx + 14} ${headCY - headRY + 30} Q${cx - 8} ${headCY - headRY + 18} ${L + 4} ${headCY - 12} Q${L - 2} ${headCY + 2} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            <g stroke={hairLight} strokeWidth={2.2} fill="none" opacity={0.65} strokeLinecap="round">
              <path d={`M${L + 8} ${T + 26} q16 -9 32 0 q16 9 32 0`} />
              <path d={`M${L + 6} ${T + 38} q16 -9 32 0 q16 9 30 -1`} />
              <path d={`M${L + 10} ${T + 50} q14 -8 28 0 q14 8 26 0`} />
            </g>
            <circle cx={L + 3} cy={headCY + 16} r={6} fill={hairCol} />
            <circle cx={R - 3} cy={headCY + 16} r={6} fill={hairCol} />
          </g>
        );
      case 'slickBack':
        return (
          <g>
            <path d={cap(`Q${R - 4} ${headCY - headRY + 20} ${cx} ${headCY - headRY + 13} Q${L + 4} ${headCY - headRY + 20} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            <g stroke={hairLight} strokeWidth={2} fill="none" opacity={0.55} strokeLinecap="round">
              <path d={`M${cx - 20} ${headCY - headRY + 18} Q${cx - 24} ${T + 12} ${cx - 14} ${T + 5}`} />
              <path d={`M${cx} ${headCY - headRY + 15} Q${cx} ${T + 8} ${cx + 4} ${T + 3}`} />
              <path d={`M${cx + 20} ${headCY - headRY + 18} Q${cx + 24} ${T + 12} ${cx + 16} ${T + 5}`} />
            </g>
          </g>
        );
      case 'sidePart':
        return (
          <g>
            <path d={cap(`Q${R + 2} ${headCY - 6} ${cx + 20} ${headCY - headRY + 26} Q${cx - 16} ${headCY - headRY + 34} ${L + 2} ${headCY - headRY + 16} Q${L - 4} ${headCY} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            {shine(`M${L + 14} ${T + 18} Q${cx + 8} ${T + 8} ${R - 8} ${T + 26}`, 0.6)}
            {shine(`M${cx - 22} ${headCY - headRY + 30} Q${cx + 16} ${headCY - headRY + 24} ${R - 4} ${headCY - 14}`, 0.4)}
          </g>
        );
      case 'short':
        return (
          <g>
            <path d={cap(`L${R + 3} ${headCY + 22} L${R - 7} ${headCY + 8} Q${cx + 18} ${headCY - headRY + 34} ${cx - 2} ${headCY - headRY + 26} Q${cx - 24} ${headCY - headRY + 36} ${L + 7} ${headCY + 6} L${L - 3} ${headCY + 22}`)}
              fill={`url(#${gid('hair')})`} />
            {shine(`M${L + 14} ${T + 20} Q${cx} ${T + 9} ${R - 14} ${T + 20}`)}
            {streak}
          </g>
        );
      case 'wolf':
        return (
          <g>
            <path d={cap(
              `L${R + 4} ${headCY + 44} l-11 -16 l-3 20 l-10 -24 Q${cx + 22} ${headCY - headRY + 38} ${cx + 10} ${headCY - headRY + 24} ` +
              `l-8 14 l-9 -15 l-9 14 Q${cx - 26} ${headCY - headRY + 38} ${L + 8} ${headCY + 24} l-3 -20 l-11 16`)}
              fill={`url(#${gid('hair')})`} />
            {shine(`M${L + 12} ${T + 24} Q${cx} ${T + 10} ${R - 12} ${T + 24}`)}
            {streak}
          </g>
        );
      case 'bun': case 'updo': case 'highPony':
        return (
          <g>
            <path d={cap(`Q${R - 3} ${headCY - headRY + 22} ${cx + 6} ${headCY - headRY + 15} Q${cx - 14} ${headCY - headRY + 17} ${L + 3} ${headCY - headRY + 24} Q${L - 3} ${headCY - 4} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            {shine(`M${L + 14} ${T + 20} Q${cx} ${T + 8} ${R - 14} ${T + 20}`, 0.55)}
            <path d={`M${L + 5} ${headCY + 8} q-2 16 3 26 M${R - 5} ${headCY + 8} q2 16 -3 26`}
              stroke={hairCol} strokeWidth={4.5} fill="none" strokeLinecap="round" />
            {hairKind === 'highPony' && <circle cx={cx + 5} cy={T + 7} r={5.5} fill={trim} />}
          </g>
        );
      case 'curly': {
        const fringe: ReactNode[] = [];
        for (let i = 0; i < 7; i++) {
          const x = cx - headRX + 6 + (headRX * 2 - 12) * (i / 6);
          const y = T + 16 + Math.abs(i - 3) * 5;
          fringe.push(<circle key={i} cx={x} cy={y} r={14.5} fill={i % 2 ? shade(hairCol, 9) : hairCol} />);
        }
        return (
          <g>{fringe}
            <circle cx={L - 4} cy={headCY - 6} r={15} fill={hairCol} />
            <circle cx={R + 4} cy={headCY - 6} r={15} fill={hairCol} />
            {shine(`M${L + 16} ${T + 12} Q${cx} ${T + 2} ${R - 16} ${T + 12}`, 0.4)}
            {streak}
          </g>
        );
      }
      case 'twinTail':
        return (
          <g>
            <path d={cap(`Q${R - 2} ${headCY - headRY + 34} ${cx} ${headCY - headRY + 29} Q${L + 2} ${headCY - headRY + 34} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            <g fill={trim}>
              <path d={`M${L + 2} ${headCY - 30} l-13 -8 l2 15Z M${L + 2} ${headCY - 30} l-4 -14 l11 8Z`} />
              <path d={`M${R - 2} ${headCY - 30} l13 -8 l-2 15Z M${R - 2} ${headCY - 30} l4 -14 l-11 8Z`} />
            </g>
            {shine(`M${L + 16} ${T + 18} Q${cx} ${T + 8} ${R - 16} ${T + 18}`)}
          </g>
        );
      case 'braid': {
        const segs: ReactNode[] = [];
        const bx = cx + headRX + 14;
        for (let i = 0; i < 7; i++) {
          const y = headCY + 52 + i * 25;
          segs.push(
            <ellipse key={i} cx={bx + (i % 2 === 0 ? -5 : 5)} cy={y} rx={13 - i * 0.7} ry={15}
              fill={i % 2 ? shade(hairCol, 10) : hairCol}
              transform={`rotate(${i % 2 === 0 ? 24 : -24} ${bx} ${y})`} />,
          );
        }
        return (
          <g>
            <path d={cap(`Q${R} ${headCY - 10} ${cx + 16} ${headCY - headRY + 30} Q${cx - 18} ${headCY - headRY + 24} ${L + 2} ${headCY - 14} Q${L - 4} ${headCY} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            <path d={`M${L + 4} ${headCY + 4} q-3 44 4 84`} stroke={hairCol} strokeWidth={11} fill="none" strokeLinecap="round" />
            {segs}
            <path d={`M${bx - 3} ${headCY + 228} l7 20 l6 -19Z`} fill={hairCol} />
            <rect x={bx - 9} y={headCY + 216} width={19} height={8} rx={4} fill={trim} transform={`rotate(-8 ${bx} ${headCY + 220})`} />
            {shine(`M${L + 14} ${T + 20} Q${cx} ${T + 9} ${R - 14} ${T + 20}`)}
          </g>
        );
      }
      case 'lowPony':
        return (
          <g>
            <path d={cap(`Q${R - 2} ${headCY - headRY + 26} ${cx + 4} ${headCY - headRY + 17} Q${cx - 16} ${headCY - headRY + 20} ${L + 3} ${headCY - headRY + 28} Q${L - 3} ${headCY} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            <path d={`M${L + 2} ${headCY + 26} Q${L - 16} ${headCY + 110} ${L - 6} ${Math.min(hairLenY, headCY + 238)} Q${L + 6} ${Math.min(hairLenY, headCY + 238) + 12} ${L + 14} ${headCY + 120} Q${L + 16} ${headCY + 52} ${L + 12} ${headCY + 30}Z`}
              fill={`url(#${gid('hair')})`} />
            <circle cx={L + 4} cy={headCY + 34} r={6} fill={trim} />
            {shine(`M${L + 14} ${T + 20} Q${cx} ${T + 9} ${R - 14} ${T + 20}`)}
          </g>
        );
      case 'hime':
        return (
          <g>
            <path d={cap(`Q${R - 1} ${headCY - headRY + 36} ${cx} ${headCY - headRY + 33} Q${L + 1} ${headCY - headRY + 36} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            {/* 公主切标志性颊边平切发束 */}
            <path d={`M${L - 7} ${headCY - 18} L${L + 9} ${headCY - 18} L${L + 8} ${headCY + 58} L${L - 6} ${headCY + 58}Z`} fill={hairCol} />
            <path d={`M${R + 7} ${headCY - 18} L${R - 9} ${headCY - 18} L${R - 8} ${headCY + 58} L${R + 6} ${headCY + 58}Z`} fill={hairCol} />
            {shine(`M${L + 16} ${T + 16} Q${cx} ${T + 7} ${R - 16} ${T + 16}`, 0.55)}
            {streak}
          </g>
        );
      case 'bob':
        return (
          <g>
            <path d={cap(`Q${R - 2} ${headCY - headRY + 35} ${cx} ${headCY - headRY + 30} Q${L + 2} ${headCY - headRY + 35} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            <path d={`M${L - 6} ${headCY - 8} q-3 46 3 76 l13 0 q-5 -40 -3 -76Z`} fill={hairCol} />
            <path d={`M${R + 6} ${headCY - 8} q3 46 -3 76 l-13 0 q5 -40 3 -76Z`} fill={hairCol} />
            {shine(`M${L + 14} ${T + 18} Q${cx} ${T + 7} ${R - 14} ${T + 18}`, 0.55)}
            {streak}
          </g>
        );
      default: {
        /* longStraight / wavy / medium：中分或侧分垂帘 + 侧发 */
        const wavy = hairKind === 'wavy';
        const sideY = Math.min(hairLenY - 30, headCY + (wavy ? 196 : 172));
        return (
          <g>
            <path d={cap(
              wavy
                ? `Q${R + 1} ${headCY - 12} ${cx + 22} ${headCY - headRY + 28} Q${cx - 14} ${headCY - headRY + 20} ${L + 1} ${headCY - 16} Q${L - 4} ${headCY} ${L - 5} ${headCY + 12}`
                : `Q${R} ${headCY - 14} ${cx + 13} ${headCY - headRY + 22} Q${cx} ${headCY - headRY + 30} ${cx - 13} ${headCY - headRY + 22} Q${L} ${headCY - 14} ${L - 5} ${headCY + 12}`)}
              fill={`url(#${gid('hair')})`} />
            <path d={wavy
              ? `M${L - 4} ${headCY - 6} q-13 36 -3 66 q9 28 -2 58 q-8 24 3 ${sideY - headCY - 120} l15 0 q-8 -90 -4 -${sideY - headCY - 8}Z`
              : `M${L - 4} ${headCY - 6} q-6 84 2 ${sideY - headCY} l14 0 q-7 -88 -4 -${sideY - headCY - 6}Z`}
              fill={hairCol} />
            <path d={wavy
              ? `M${R + 4} ${headCY - 6} q13 36 3 66 q-9 28 2 58 q8 24 -3 ${sideY - headCY - 120} l-15 0 q8 -90 4 -${sideY - headCY - 8}Z`
              : `M${R + 4} ${headCY - 6} q6 84 -2 ${sideY - headCY} l-14 0 q7 -88 4 -${sideY - headCY - 6}Z`}
              fill={hairCol} />
            {shine(`M${L + 15} ${T + 19} Q${cx} ${T + 8} ${R - 15} ${T + 19}`, 0.55)}
            {streak}
          </g>
        );
      }
    }
  }

  /* ---- 正面腿部坐标 ---- */
  function legCoords(tq: boolean) {
    const hipLX = CX - hipHalf * 0.48 + (tq ? 4 : 0);
    const hipRX = CX + hipHalf * 0.48 + (tq ? 4 : 0);
    if (pose === 'seated') {
      return {
        hipL: [hipLX, hipY] as const, kneeL: [CX - 50, kneeY] as const, ankL: [CX - 50, ankleY] as const,
        hipR: [hipRX, hipY] as const, kneeR: [CX + 50, kneeY] as const, ankR: [CX + 50, ankleY] as const,
      };
    }
    if (pose === 'stride') {
      return {
        hipL: [hipLX, hipY] as const, kneeL: [CX - 40, kneeY] as const, ankL: [CX - 56, ankleY] as const,
        hipR: [hipRX, hipY] as const, kneeR: [CX + 34, kneeY - 16] as const, ankR: [CX + 58, ankleY - 4] as const,
      };
    }
    if (pose === 'lean') {
      return {
        hipL: [hipLX, hipY] as const, kneeL: [CX - 26, kneeY] as const, ankL: [CX - 30, ankleY] as const,
        hipR: [hipRX, hipY] as const, kneeR: [CX + 6, kneeY + 6] as const, ankR: [CX - 8, ankleY] as const,
      };
    }
    return {
      hipL: [hipLX, hipY] as const, kneeL: [CX - 23 + (tq ? 3 : 0), kneeY] as const, ankL: [CX - 25 + (tq ? 3 : 0), ankleY] as const,
      hipR: [hipRX, hipY] as const, kneeR: [CX + 23 + (tq ? 3 : 0), kneeY] as const, ankR: [CX + 25 + (tq ? 3 : 0), ankleY] as const,
    };
  }

  function legsFront(tq: boolean) {
    const c = legCoords(tq);
    const leg = (
      hip: readonly [number, number], knee: readonly [number, number], ank: readonly [number, number],
      dir: 1 | -1, far: boolean,
    ) => {
      const dim = far && tq ? 0.82 : 1;
      const skinFill = far && tq ? skinShadow : skin;
      let thigh: ReactNode;
      let shin: ReactNode;
      if (lower === 'pants' || outfit === 'armor') {
        const pc = far && tq ? shade(pantsCol, -16) : pantsCol;
        thigh = <Limb x1={hip[0]} y1={hip[1] - 6} x2={knee[0]} y2={knee[1]} w={legW + 7} fill={pc} opacity={dim} />;
        shin = outfit === 'armor' ? (
          <g opacity={dim}>
            <Limb x1={knee[0]} y1={knee[1]} x2={ank[0]} y2={ank[1]} w={legW + 2} fill={mix(cloth, '#9aa2ae', 0.55)} />
            <path d={`M${knee[0]} ${knee[1] + 8} L${ank[0]} ${ank[1] - 8}`} stroke={trim} strokeWidth={2.4} opacity={0.8} />
            <circle cx={knee[0]} cy={knee[1]} r={legW * 0.42} fill={mix(cloth, '#b8bfc9', 0.6)} stroke={trim} strokeWidth={1.6} />
          </g>
        ) : (
          <g opacity={dim}>
            <Limb x1={knee[0]} y1={knee[1]} x2={ank[0]} y2={ank[1]} w={legW + 3} fill={pc} />
            <path d={`M${hip[0]} ${hip[1] + 16} L${knee[0]} ${knee[1]} L${ank[0]} ${ank[1] - 6}`}
              stroke={shade(pantsCol, 22)} strokeWidth={1.8} fill="none" opacity={0.55} />
            {outfit === 'tech' && (
              <g>
                <rect x={knee[0] - 13} y={knee[1] - 26} width={26} height={20} rx={4} fill={shade(pantsCol, -14)} stroke="#57e6ff" strokeWidth={1.2} opacity={0.9} />
                <rect x={hip[0] + dir * 8 - 11} y={hip[1] + 34} width={22} height={26} rx={4} fill={shade(pantsCol, -10)} opacity={0.9} />
              </g>
            )}
          </g>
        );
      } else {
        thigh = <Limb x1={hip[0]} y1={hip[1] - 4} x2={knee[0]} y2={knee[1]} w={legW} fill={skinFill} opacity={dim} />;
        shin = (
          <g opacity={dim}>
            <Limb x1={knee[0]} y1={knee[1]} x2={ank[0]} y2={ank[1]} w={legW - 5} fill={skinFill} />
            <path d={`M${knee[0] + dir * 5} ${knee[1] + 14} L${ank[0] + dir * 4} ${ank[1] - 12}`}
              stroke={skinShadow} strokeWidth={2} opacity={0.5} strokeLinecap="round" />
            {outfit === 'school' && (
              <g>
                <Limb x1={knee[0] + (ank[0] - knee[0]) * 0.34} y1={knee[1] + (ank[1] - knee[1]) * 0.34}
                  x2={ank[0]} y2={ank[1]} w={legW - 3} fill="#f2efe8" />
                <path d={`M${knee[0] + (ank[0] - knee[0]) * 0.36 - 10} ${knee[1] + (ank[1] - knee[1]) * 0.36} l20 0`}
                  stroke={cloth} strokeWidth={3.4} />
              </g>
            )}
          </g>
        );
      }
      return (
        <g key={dir}>
          {thigh}{shin}
          {shoeFront(ank[0], dir)}
        </g>
      );
    };
    return (
      <g>
        {leg(c.hipL, c.kneeL, c.ankL, -1, true)}
        {leg(c.hipR, c.kneeR, c.ankR, 1, false)}
      </g>
    );
  }

  /* ---- 正面手臂 ---- */
  function armFront(j: Joints, side: 1 | -1, phase: 'back' | 'front') {
    const sleeveCol = outfit === 'armor' ? mix(cloth, '#9aa2ae', 0.5) : cloth;
    const upper = (() => {
      if (sleeve === 'none') {
        return <Limb x1={j.sx} y1={j.sy} x2={j.ex} y2={j.ey} w={armW} fill={skin} />;
      }
      if (sleeve === 'short') {
        const mx = j.sx + (j.ex - j.sx) * 0.52;
        const my = j.sy + (j.ey - j.sy) * 0.52;
        return (
          <g>
            <Limb x1={j.sx} y1={j.sy} x2={j.ex} y2={j.ey} w={armW} fill={skin} />
            <Limb x1={j.sx} y1={j.sy} x2={mx} y2={my} w={armW + 9} fill={sleeveCol} />
            <Limb x1={mx - side * 2} y1={my - 3} x2={mx + side * 2} y2={my + 3} w={armW + 10} fill={trim} opacity={0.75} />
          </g>
        );
      }
      return (
        <g>
          <Limb x1={j.sx} y1={j.sy} x2={j.ex} y2={j.ey} w={armW + (sleeve === 'wide' ? 13 : 7)} fill={sleeveCol} />
          <path d={`M${j.sx + side * 4} ${j.sy + 12} L${j.ex + side * 5} ${j.ey - 8}`}
            stroke={clothLight} strokeWidth={2.4} opacity={0.5} strokeLinecap="round" />
        </g>
      );
    })();

    const hand = (() => {
      if (pose === 'fist' && side > 0) return <circle cx={j.wx} cy={j.wy - 4} r={10} fill={skin} stroke={skinShadow} strokeWidth={1.4} />;
      if (pose === 'greeting') {
        return <ellipse cx={j.wx} cy={j.wy - 8} rx={7.5} ry={14} fill={skin} stroke={skinShadow} strokeWidth={1.2}
          transform={`rotate(${side * -8} ${j.wx} ${j.wy - 8})`} />;
      }
      if (pose === 'wave' && side > 0) {
        return (
          <g stroke={skin} strokeWidth={4.6} strokeLinecap="round">
            <path d={`M${j.wx - 7} ${j.wy - 4} l-3 -13 M${j.wx} ${j.wy - 6} l0 -15 M${j.wx + 7} ${j.wy - 4} l3 -13`} fill="none" />
            <circle cx={j.wx} cy={j.wy} r={8.5} fill={skin} stroke="none" />
          </g>
        );
      }
      const glove = has(accText, '手套');
      return (
        <ellipse cx={j.wx} cy={j.wy + 7} rx={7.6} ry={11.5} fill={glove ? shade(cloth, -18) : skin}
          stroke={glove ? clothDark : skinShadow} strokeWidth={1.1}
          transform={`rotate(${side * 7} ${j.wx} ${j.wy + 7})`} />
      );
    })();

    const forearm = (() => {
      if (sleeve === 'wide') {
        return (
          <g>
            <path d={`M${j.ex - 17} ${j.ey - 6} L${j.ex + 17} ${j.ey - 6} L${j.wx + 27} ${j.wy + 20} Q${j.wx} ${j.wy + 34} ${j.wx - 27} ${j.wy + 20}Z`}
              fill={clothDark} opacity={0.96} />
            <path d={`M${j.wx - 27} ${j.wy + 20} Q${j.wx} ${j.wy + 34} ${j.wx + 27} ${j.wy + 20}`}
              stroke={trim} strokeWidth={3} fill="none" opacity={0.85} />
            {hand}
          </g>
        );
      }
      const foreCol = sleeve === 'long' ? sleeveCol : skin;
      return (
        <g>
          <Limb x1={j.ex} y1={j.ey} x2={j.wx} y2={j.wy} w={armW + (sleeve === 'long' ? 5 : -1)} fill={foreCol} />
          {sleeve === 'long' && (
            <Limb x1={j.ex + (j.wx - j.ex) * 0.84} y1={j.ey + (j.wy - j.ey) * 0.84}
              x2={j.wx} y2={j.wy} w={armW + 7}
              fill={outfit === 'martial' || outfit === 'tech' ? trim : shade(cloth, -16)} opacity={outfit === 'martial' ? 0.95 : 0.8} />
          )}
          {outfit === 'tech' && (
            <path d={`M${j.ex + side * 6} ${j.ey + 8} L${j.wx + side * 5} ${j.wy - 10}`}
              stroke="#57e6ff" strokeWidth={2.4} opacity={0.9} strokeLinecap="round" />
          )}
          {hand}
        </g>
      );
    })();

    const shoulderCap = outfit === 'armor' ? (
      <g>
        <circle cx={j.sx} cy={j.sy + 2} r={armW + 9} fill={mix(cloth, '#aab2be', 0.55)} stroke={trim} strokeWidth={2} />
        <path d={`M${j.sx - armW - 6} ${j.sy + 12} Q${j.sx} ${j.sy + armW + 12} ${j.sx + armW + 6} ${j.sy + 12}`}
          stroke={trim} strokeWidth={2.4} fill="none" opacity={0.85} />
      </g>
    ) : outfit === 'uniform' || outfit === 'trench' ? (
      <rect x={j.sx - 15} y={j.sy - 11} width={30} height={9} rx={4} fill={trim} opacity={0.92}
        transform={`rotate(${side * 14} ${j.sx} ${j.sy - 6})`} />
    ) : null;

    if (phase === 'back') {
      return <g key={side}>{upper}{shoulderCap}{!forearmFront && forearm}</g>;
    }
    return forearmFront ? <g key={side}>{forearm}</g> : null;
  }

  /* ---- 正面服装 ---- */
  function costumeFront(tq: boolean) {
    const shL = shoulderHalf * (tq ? 0.8 : 1);
    const shR = shoulderHalf * (tq ? 1.04 : 1);
    const seated = pose === 'seated';
    const torso = (hemHalf: number, hemY: number, fill: string, waist = waistHalf, hip = hipHalf) => (
      <path
        d={`M${CX - shL} ${shoulderY + 7} Q${CX - shL - 5} ${waistY - 34} ${CX - waist} ${waistY}` +
          ` Q${CX - hip - 2} ${(waistY + hemY) / 2} ${CX - hemHalf} ${hemY}` +
          ` Q${CX} ${hemY + 13} ${CX + hemHalf} ${hemY}` +
          ` Q${CX + hip + 2} ${(waistY + hemY) / 2} ${CX + waist} ${waistY}` +
          ` Q${CX + shR + 5} ${waistY - 34} ${CX + shR} ${shoulderY + 7}` +
          ` Q${CX} ${shoulderY - 13} ${CX - shL} ${shoulderY + 7}Z`}
        fill={fill} />
    );
    const skirt = (hemHalf: number, hemY: number, fill: string, topY = waistY - 4) => (
      <path
        d={`M${CX - waistHalf - 3} ${topY} Q${CX - hemHalf} ${(topY + hemY) / 2} ${CX - hemHalf} ${hemY}` +
          ` Q${CX} ${hemY + 15} ${CX + hemHalf} ${hemY} Q${CX + hemHalf} ${(topY + hemY) / 2} ${CX + waistHalf + 3} ${topY}` +
          ` Q${CX} ${topY + 11} ${CX - waistHalf - 3} ${topY}Z`}
        fill={fill} />
    );
    const pleats = (hemHalf: number, hemY: number, topY = waistY) => (
      <g stroke={clothDark} strokeWidth={2} opacity={0.42} fill="none">
        {[-0.72, -0.44, -0.16, 0.16, 0.44, 0.72].map((f) => (
          <path key={f} d={`M${CX + waistHalf * f} ${topY + 8} Q${CX + hemHalf * f * 0.94} ${(topY + hemY) / 2} ${CX + hemHalf * f} ${hemY - 4}`} />
        ))}
      </g>
    );
    const shadeSide = (hemHalf: number, hemY: number) => (
      <g>
        <path d={`M${CX + waistHalf * 0.45} ${shoulderY + 16} Q${CX + shR - 3} ${waistY - 20} ${CX + waistHalf} ${waistY} Q${CX + hemHalf - 4} ${(waistY + hemY) / 2} ${CX + hemHalf - 6} ${hemY - 4} Q${CX + hemHalf * 0.5} ${hemY + 6} ${CX + waistHalf * 0.45} ${waistY + 6}Z`}
          fill="#000000" opacity={0.14} />
        <path d={`M${CX - shL + 13} ${shoulderY + 22} Q${CX - waistHalf - 2} ${waistY} ${CX - hemHalf + 16} ${hemY - 16}`}
          stroke="#ffffff" strokeWidth={7} fill="none" opacity={sheen * 0.55} strokeLinecap="round" />
      </g>
    );
    const bust = female && outfit !== 'armor' ? (
      <g stroke={clothDark} strokeWidth={2.2} fill="none" opacity={0.4}>
        <path d={`M${CX - waistHalf - 3} ${shoulderY + 52} Q${CX - 13} ${shoulderY + 66} ${CX - 2} ${shoulderY + 54}`} />
        <path d={`M${CX + waistHalf + 3} ${shoulderY + 52} Q${CX + 13} ${shoulderY + 66} ${CX + 2} ${shoulderY + 54}`} />
      </g>
    ) : null;
    const belt = (y: number, col: string, h = 13) => (
      <g>
        <path d={`M${CX - waistHalf - 5} ${y} Q${CX} ${y + 8} ${CX + waistHalf + 5} ${y} L${CX + waistHalf + 4} ${y + h} Q${CX} ${y + h + 8} ${CX - waistHalf - 4} ${y + h}Z`} fill={col} />
        <rect x={CX - 9} y={y + 1} width={18} height={h - 1} rx={3} fill="none" stroke={trim} strokeWidth={2.6} />
      </g>
    );
    const embroideryBand = (hemHalf: number, hemY: number) => embroidered ? (
      <g fill={trim} opacity={0.75}>
        {[-0.8, -0.55, -0.3, -0.05, 0.2, 0.45, 0.7].map((f) => (
          <g key={f}>
            <circle cx={CX + hemHalf * f} cy={hemY - 17} r={3.4} />
            <circle cx={CX + hemHalf * f + 6} cy={hemY - 24} r={2} />
          </g>
        ))}
      </g>
    ) : null;
    const clothFill = `url(#${gid('cloth')})`;

    switch (outfit) {
      case 'qipao': {
        const hemY = seated ? kneeY + 26 : 434;
        const lc = legCoords(tq);
        return (
          <g>
            {torso(hipHalf + 5, hemY, clothFill)}
            {shadeSide(hipHalf + 5, hemY)}
            {bust}
            {/* 开衩露腿 */}
            {!seated && (
              <g>
                <Limb x1={lc.hipR[0] + 7} y1={hipY + 44} x2={lc.kneeR[0] + 4} y2={lc.kneeR[1]} w={legW - 2} fill={skin} />
                <Limb x1={lc.kneeR[0] + 4} y1={lc.kneeR[1]} x2={lc.ankR[0]} y2={lc.ankR[1]} w={legW - 6} fill={skin} />
                <path d={`M${CX + hipHalf + 3} ${hipY + 40} Q${CX + hipHalf + 7} ${(hipY + hemY) / 2} ${CX + hipHalf + 3} ${hemY - 2}`}
                  stroke={trim} strokeWidth={3} fill="none" />
              </g>
            )}
            <path d={`M${CX - hipHalf - 3} ${hemY - 3} Q${CX} ${hemY + 10} ${CX + hipHalf + 3} ${hemY - 3}`}
              stroke={trim} strokeWidth={3} fill="none" opacity={0.9} />
            {/* 立领 + 斜襟盘扣 */}
            <path d={`M${CX - neckW - 6} ${shoulderY + 4} Q${CX} ${shoulderY - 8} ${CX + neckW + 6} ${shoulderY + 4} L${CX + neckW + 5} ${shoulderY + 17} Q${CX} ${shoulderY + 7} ${CX - neckW - 5} ${shoulderY + 17}Z`}
              fill={clothDark} stroke={trim} strokeWidth={1.8} />
            <path d={`M${CX + neckW + 4} ${shoulderY + 14} Q${CX + waistHalf + 8} ${shoulderY + 44} ${CX + waistHalf - 2} ${waistY - 8}`}
              stroke={trim} strokeWidth={2.6} fill="none" />
            {[0.18, 0.45, 0.72].map((t) => {
              const x = CX + neckW + 4 + (waistHalf - neckW - 6) * t + Math.sin(t * Math.PI) * 9;
              const y = shoulderY + 16 + (waistY - shoulderY - 26) * t;
              return (
                <g key={t} stroke={trim} strokeWidth={2.2} fill="none">
                  <circle cx={x} cy={y} r={3.6} fill={trim} stroke="none" />
                  <path d={`M${x - 8} ${y} q8 -5 16 0 q-8 5 -16 0Z`} />
                </g>
              );
            })}
            <g fill={trim} opacity={0.34}>
              <circle cx={CX - 20} cy={waistY + 44} r={5} /><circle cx={CX - 12} cy={waistY + 36} r={3.4} />
              <circle cx={CX + 16} cy={hipY + 66} r={4.4} /><circle cx={CX + 24} cy={hipY + 58} r={3} />
            </g>
            {embroideryBand(hipHalf, hemY)}
          </g>
        );
      }
      case 'suit': case 'uniform': {
        const hemY = hipY + 52;
        return (
          <g>
            {torso(hipHalf + 7, hemY, clothFill)}
            {shadeSide(hipHalf + 7, hemY)}
            {/* 衬衫 + 领带 */}
            <path d={`M${CX - 17} ${shoulderY + 2} L${CX + 17} ${shoulderY + 2} L${CX} ${waistY + 16}Z`} fill="#f0ece2" />
            {outfit === 'suit' ? (
              <g>
                <path d={`M${CX - 5} ${shoulderY + 8} L${CX + 5} ${shoulderY + 8} L${CX + 3.4} ${waistY + 2} L${CX} ${waistY + 14} L${CX - 3.4} ${waistY + 2}Z`}
                  fill={has(costume.color || '', '正红', '酒红') ? '#2b3a5c' : '#8e2434'} />
                <path d={`M${CX - 6} ${shoulderY + 3} L${CX + 6} ${shoulderY + 3} L${CX} ${shoulderY + 14}Z`} fill="#6e1b29" />
              </g>
            ) : (
              <g fill={trim}>
                {[0, 1, 2].map((i) => <circle key={i} cx={CX} cy={shoulderY + 34 + i * 26} r={3.6} />)}
                <circle cx={CX - 24} cy={shoulderY + 40} r={5} fill="#c9a45c" />
                <path d={`M${CX - 24} ${shoulderY + 30} l4 6 l-8 0Z`} fill="#a51f2d" />
              </g>
            )}
            {/* 驳领 */}
            <path d={`M${CX - 17} ${shoulderY} L${CX - 34} ${shoulderY + 26} L${CX - 12} ${shoulderY + 58} L${CX} ${waistY + 16} L${CX - 17} ${shoulderY + 2}Z`} fill={clothDark} />
            <path d={`M${CX + 17} ${shoulderY} L${CX + 34} ${shoulderY + 26} L${CX + 12} ${shoulderY + 58} L${CX} ${waistY + 16} L${CX + 17} ${shoulderY + 2}Z`} fill={clothDark} />
            <path d={`M${CX} ${waistY + 16} L${CX} ${hemY - 4}`} stroke={clothDark} strokeWidth={2.4} />
            <circle cx={CX} cy={waistY + 22} r={3.8} fill={trim} />
            {outfit === 'suit' && <path d={`M${CX - 36} ${shoulderY + 52} l13 -4 l-2 9 l-11 2Z`} fill="#f0ece2" opacity={0.95} />}
            <path d={`M${CX - hipHalf + 4} ${hipY + 22} h24 M${CX + hipHalf - 28} ${hipY + 22} h24`} stroke={clothDark} strokeWidth={3} />
          </g>
        );
      }
      case 'hanfu': {
        const hemY = seated ? ankleY - 6 : 508;
        const hemHalf = seated ? 84 : 76;
        return (
          <g>
            {skirt(hemHalf, hemY, clothFill, waistY - 8)}
            {pleats(hemHalf, hemY, waistY)}
            {torso(hipHalf + 9, waistY + 30, clothFill)}
            {shadeSide(hemHalf, hemY)}
            {/* 交领右衽 */}
            <path d={`M${CX - 19} ${shoulderY} L${CX + 15} ${shoulderY + 52} L${CX + 27} ${shoulderY + 44} L${CX - 4} ${shoulderY - 4}Z`} fill="#f2ede0" />
            <path d={`M${CX + 19} ${shoulderY} L${CX - 15} ${shoulderY + 52} L${CX - 27} ${shoulderY + 44} L${CX + 4} ${shoulderY - 4}Z`} fill={clothLight} opacity={0.92} />
            <path d={`M${CX - 19} ${shoulderY} L${CX + 24} ${shoulderY + 50}`} stroke={trim} strokeWidth={3} />
            {belt(waistY - 4, shade(cloth, -22), 15)}
            <path d={`M${CX + 12} ${waistY + 12} q10 34 4 66 l-11 0 q-2 -34 -3 -62Z`} fill={trim} opacity={0.88} />
            <path d={`M${CX - hemHalf + 6} ${hemY - 8} Q${CX} ${hemY + 8} ${CX + hemHalf - 6} ${hemY - 8}`} stroke={trim} strokeWidth={3.4} fill="none" opacity={0.9} />
            {embroideryBand(hemHalf, hemY)}
          </g>
        );
      }
      case 'robe': {
        const hemY = seated ? ankleY - 4 : 512;
        const hemHalf = seated ? 86 : 79;
        return (
          <g>
            {/* 兜帽垂在背后 */}
            <path d={`M${CX - 34} ${shoulderY + 16} Q${CX} ${shoulderY - 26} ${CX + 34} ${shoulderY + 16} Q${CX} ${shoulderY + 34} ${CX - 34} ${shoulderY + 16}Z`}
              fill={clothDark} />
            {skirt(hemHalf, hemY, clothFill, waistY - 10)}
            {torso(hipHalf + 11, waistY + 34, clothFill)}
            {shadeSide(hemHalf, hemY)}
            <path d={`M${CX - 16} ${shoulderY + 2} L${CX} ${shoulderY + 44} L${CX + 16} ${shoulderY + 2} Q${CX} ${shoulderY + 12} ${CX - 16} ${shoulderY + 2}Z`} fill={skinShadow} />
            <path d={`M${CX} ${shoulderY + 44} L${CX} ${hemY - 12}`} stroke={clothDark} strokeWidth={2.6} opacity={0.7} />
            {belt(waistY - 2, '#6b4a2f', 11)}
            <path d={`M${CX + 8} ${waistY + 10} q6 30 2 52`} stroke="#c9a45c" strokeWidth={3.4} fill="none" />
            <circle cx={CX + 10} cy={waistY + 66} r={5} fill="#c9a45c" />
            <g fill={trim} opacity={0.85}>
              <path d={`M${CX - 34} ${hipY + 62} l3.4 7 l7 1 l-5 5 l1.4 7 l-6.8 -3.6 l-6.8 3.6 l1.4 -7 l-5 -5 l7 -1Z`} />
              <path d={`M${CX + 38} ${hipY + 104} a8 8 0 1 0 6 13 a10 10 0 1 1 -6 -13Z`} />
              <circle cx={CX - 46} cy={hipY + 128} r={2.6} /><circle cx={CX + 24} cy={hipY + 44} r={2.6} />
            </g>
            <path d={`M${CX - hemHalf + 6} ${hemY - 9} Q${CX} ${hemY + 7} ${CX + hemHalf - 6} ${hemY - 9}`} stroke={trim} strokeWidth={3.4} fill="none" opacity={0.9} />
          </g>
        );
      }
      case 'armor': {
        const hemY = hipY + 66;
        return (
          <g>
            {torso(hipHalf + 9, waistY + 26, `url(#${gid('metal')})`)}
            <path d={`M${CX} ${shoulderY + 12} L${CX} ${waistY + 20}`} stroke={trim} strokeWidth={3} opacity={0.85} />
            <path d={`M${CX - waistHalf - 4} ${shoulderY + 48} Q${CX} ${shoulderY + 64} ${CX + waistHalf + 4} ${shoulderY + 48}`}
              stroke={shade(cloth, -30)} strokeWidth={3} fill="none" opacity={0.65} />
            <circle cx={CX} cy={shoulderY + 42} r={13} fill="none" stroke={trim} strokeWidth={3} />
            <path d={`M${CX} ${shoulderY + 32} l3.4 6.6 l7.2 1 l-5.2 5 l1.2 7.2 l-6.6 -3.4 l-6.6 3.4 l1.2 -7.2 l-5.2 -5 l7.2 -1Z`} fill={trim} />
            <ellipse cx={CX - 20} cy={shoulderY + 30} rx={15} ry={22} fill="#ffffff" opacity={0.2} transform={`rotate(-16 ${CX - 20} ${shoulderY + 30})`} />
            {belt(waistY + 8, '#4a3423', 15)}
            {/* 甲裙层叠片 */}
            {[0, 1, 2].map((i) => {
              const y = waistY + 26 + i * 17;
              const w = hipHalf + 12 + i * 5;
              return (
                <path key={i}
                  d={`M${CX - w} ${y} Q${CX} ${y + 13} ${CX + w} ${y} L${CX + w - 5} ${y + 19} ` +
                    `q-13 9 -26 0 q-13 9 -26 0 q-13 9 -26 0 q-13 9 -26 0 L${CX - w + 5} ${y + 19}Z`}
                  fill={mix(cloth, '#8f97a3', 0.42 - i * 0.09)} stroke={trim} strokeWidth={1.4} opacity={0.97} />
              );
            })}
            <path d={`M${CX - shL + 4} ${shoulderY + 10} Q${CX} ${shoulderY - 6} ${CX + shR - 4} ${shoulderY + 10} L${CX + 18} ${shoulderY + 22} Q${CX} ${shoulderY + 12} ${CX - 18} ${shoulderY + 22}Z`}
              fill={shade(cloth, -18)} />
            <title>{`甲裙至${hemY}`}</title>
          </g>
        );
      }
      case 'gown': {
        const hemY = 524;
        const hemHalf = seated ? 92 : 87;
        return (
          <g>
            {skirt(hemHalf, hemY, clothFill, waistY - 6)}
            {pleats(hemHalf, hemY, waistY)}
            {shadeSide(hemHalf, hemY)}
            {/* 抹胸上身 */}
            <path d={`M${CX - waistHalf - 7} ${shoulderY + 40} Q${CX - 14} ${shoulderY + 24} ${CX} ${shoulderY + 38} Q${CX + 14} ${shoulderY + 24} ${CX + waistHalf + 7} ${shoulderY + 40} Q${CX + waistHalf + 3} ${waistY} ${CX + waistHalf} ${waistY + 6} L${CX - waistHalf} ${waistY + 6} Q${CX - waistHalf - 3} ${waistY} ${CX - waistHalf - 7} ${shoulderY + 40}Z`}
              fill={clothFill} />
            <path d={`M${CX - waistHalf - 7} ${shoulderY + 40} Q${CX - 14} ${shoulderY + 24} ${CX} ${shoulderY + 38} Q${CX + 14} ${shoulderY + 24} ${CX + waistHalf + 7} ${shoulderY + 40}`}
              stroke={trim} strokeWidth={3} fill="none" />
            {belt(waistY - 8, shade(cloth, -20), 12)}
            <circle cx={CX} cy={waistY - 2} r={6} fill={trim} stroke="#ffffff" strokeWidth={1.4} />
            <g fill="#ffffff" opacity={0.75}>
              {[-52, -30, -8, 18, 42, 60].map((dx, i) => (
                <circle key={dx} cx={CX + dx} cy={hipY + 56 + (i % 3) * 52} r={2.2} />
              ))}
            </g>
            {embroideryBand(hemHalf, hemY)}
          </g>
        );
      }
      case 'dress': {
        const hemY = seated ? kneeY + 30 : 390;
        const hemHalf = seated ? 86 : 81;
        return (
          <g>
            {skirt(hemHalf, hemY, clothFill)}
            {pleats(hemHalf, hemY)}
            {torso(hipHalf + 2, waistY + 14, clothFill)}
            {shadeSide(hemHalf, hemY)}
            {bust}
            <path d={`M${CX - 18} ${shoulderY + 1} Q${CX} ${shoulderY + 30} ${CX + 18} ${shoulderY + 1} Q${CX} ${shoulderY + 12} ${CX - 18} ${shoulderY + 1}Z`} fill={skin} />
            <path d={`M${CX - 18} ${shoulderY + 1} Q${CX} ${shoulderY + 30} ${CX + 18} ${shoulderY + 1}`} stroke={trim} strokeWidth={2.8} fill="none" />
            {belt(waistY - 6, shade(cloth, -22), 12)}
            <g fill={trim}>
              <path d={`M${CX} ${waistY} l-15 -8 l2 15Z M${CX} ${waistY} l15 -8 l-2 15Z`} />
              <circle cx={CX} cy={waistY} r={4} />
            </g>
            <path d={`M${CX - hemHalf + 5} ${hemY - 6} Q${CX} ${hemY + 10} ${CX + hemHalf - 5} ${hemY - 6}`} stroke={trim} strokeWidth={3} fill="none" opacity={0.85} />
            {embroideryBand(hemHalf, hemY)}
          </g>
        );
      }
      case 'trench': {
        const hemY = seated ? kneeY + 40 : 426;
        const hemHalf = hipHalf + 24;
        return (
          <g>
            {/* 内搭 */}
            {torso(waistHalf + 9, hipY + 30, shade(cloth, clothIsLight ? -42 : 34))}
            {/* 大衣两侧衣片（敞开前襟露出内搭与裤装） */}
            <path d={`M${CX - shL} ${shoulderY + 7} Q${CX - shL - 6} ${waistY - 30} ${CX - waistHalf - 9} ${waistY} Q${CX - hemHalf} ${(waistY + hemY) / 2} ${CX - hemHalf} ${hemY} Q${CX - 22} ${hemY + 8} ${CX - 15} ${hemY - 6} L${CX - 17} ${waistY + 6} Q${CX - 20} ${shoulderY + 44} ${CX - 15} ${shoulderY + 8} Q${CX - shL * 0.6} ${shoulderY - 8} ${CX - shL} ${shoulderY + 7}Z`}
              fill={clothFill} />
            <path d={`M${CX + shR} ${shoulderY + 7} Q${CX + shR + 6} ${waistY - 30} ${CX + waistHalf + 9} ${waistY} Q${CX + hemHalf} ${(waistY + hemY) / 2} ${CX + hemHalf} ${hemY} Q${CX + 22} ${hemY + 8} ${CX + 15} ${hemY - 6} L${CX + 17} ${waistY + 6} Q${CX + 20} ${shoulderY + 44} ${CX + 15} ${shoulderY + 8} Q${CX + shR * 0.6} ${shoulderY - 8} ${CX + shR} ${shoulderY + 7}Z`}
              fill={clothFill} />
            {/* 大翻领 */}
            <path d={`M${CX - 15} ${shoulderY + 4} L${CX - 40} ${shoulderY + 30} L${CX - 18} ${shoulderY + 66} L${CX - 14} ${shoulderY + 16}Z`} fill={clothDark} />
            <path d={`M${CX + 15} ${shoulderY + 4} L${CX + 40} ${shoulderY + 30} L${CX + 18} ${shoulderY + 66} L${CX + 14} ${shoulderY + 16}Z`} fill={clothDark} />
            <g fill={trim}>
              {[0, 1].map((i) => (
                <g key={i}>
                  <circle cx={CX - waistHalf - 3} cy={waistY + 34 + i * 34} r={3.8} />
                  <circle cx={CX + waistHalf + 3} cy={waistY + 34 + i * 34} r={3.8} />
                </g>
              ))}
            </g>
            {belt(waistY - 2, shade(cloth, -24), 14)}
            <path d={`M${CX - hemHalf + 8} ${hemY - 52} h30 M${CX + hemHalf - 38} ${hemY - 52} h30`} stroke={clothDark} strokeWidth={3.4} />
          </g>
        );
      }
      case 'leather': {
        const hemY = hipY + 22;
        return (
          <g>
            {torso(hipHalf + 7, hemY, clothFill)}
            <path d={`M${CX - shL + 16} ${shoulderY + 26} Q${CX - 8} ${waistY} ${CX - 18} ${hemY - 18}`}
              stroke="#ffffff" strokeWidth={9} fill="none" opacity={0.2} strokeLinecap="round" />
            {shadeSide(hipHalf + 7, hemY)}
            {/* 立起衣领 + 不对称拉链 */}
            <path d={`M${CX - 22} ${shoulderY + 12} L${CX - 26} ${shoulderY - 12} L${CX - 6} ${shoulderY + 4}Z`} fill={clothDark} />
            <path d={`M${CX + 22} ${shoulderY + 12} L${CX + 26} ${shoulderY - 12} L${CX + 6} ${shoulderY + 4}Z`} fill={clothDark} />
            <path d={`M${CX - 13} ${shoulderY + 8} L${CX + 15} ${hemY - 14}`} stroke="#c8ccd4" strokeWidth={3.4} strokeDasharray="5 3.4" />
            <path d={`M${CX - 13} ${shoulderY + 8} L${CX - 30} ${shoulderY + 40} L${CX - 6} ${shoulderY + 52}Z`} fill={clothDark} />
            <path d={`M${CX - hipHalf + 6} ${hipY - 6} l24 10 M${CX + hipHalf - 30} ${hipY - 6} l24 10`}
              stroke="#c8ccd4" strokeWidth={2.8} strokeDasharray="4 3" />
            <path d={`M${CX - hipHalf - 5} ${hemY - 15} Q${CX} ${hemY - 5} ${CX + hipHalf + 5} ${hemY - 15} L${CX + hipHalf + 5} ${hemY - 2} Q${CX} ${hemY + 8} ${CX - hipHalf - 5} ${hemY - 2}Z`}
              fill={clothDark} />
            <rect x={CX - 10} y={hemY - 14} width={20} height={11} rx={2.5} fill="none" stroke="#c8ccd4" strokeWidth={2.6} />
          </g>
        );
      }
      case 'school': {
        const hemY = hipY + 40;
        return (
          <g>
            {female && skirt(72, seated ? kneeY + 28 : 364, clothFill)}
            {female && pleats(72, seated ? kneeY + 28 : 364)}
            {torso(hipHalf + 6, hemY, clothFill)}
            {shadeSide(hipHalf + 6, hemY)}
            <path d={`M${CX - 16} ${shoulderY + 2} L${CX + 16} ${shoulderY + 2} L${CX} ${shoulderY + 52}Z`} fill="#f4f1e8" />
            {female ? (
              <g fill="#a51f2d">
                <path d={`M${CX} ${shoulderY + 16} l-15 -8 l2 16Z M${CX} ${shoulderY + 16} l15 -8 l-2 16Z`} />
                <circle cx={CX} cy={shoulderY + 16} r={4.4} />
              </g>
            ) : (
              <path d={`M${CX - 4.6} ${shoulderY + 8} L${CX + 4.6} ${shoulderY + 8} L${CX + 3} ${shoulderY + 48} L${CX} ${shoulderY + 56} L${CX - 3} ${shoulderY + 48}Z`} fill="#a51f2d" />
            )}
            <path d={`M${CX - 16} ${shoulderY} L${CX - 32} ${shoulderY + 24} L${CX - 10} ${shoulderY + 54} L${CX} ${shoulderY + 52}Z`} fill={clothDark} />
            <path d={`M${CX + 16} ${shoulderY} L${CX + 32} ${shoulderY + 24} L${CX + 10} ${shoulderY + 54} L${CX} ${shoulderY + 52}Z`} fill={clothDark} />
            <path d={`M${CX} ${shoulderY + 52} L${CX} ${hemY - 4}`} stroke={clothDark} strokeWidth={2.4} />
            <circle cx={CX} cy={waistY + 8} r={3.6} fill={trim} />
            <path d={`M${CX - 34} ${shoulderY + 44} h15 v17 q-7.5 6 -15 0Z`} fill={trim} opacity={0.92} />
            <path d={`M${CX - 30} ${shoulderY + 50} l3.5 5 l3.5 -5`} stroke={clothDark} strokeWidth={2} fill="none" />
          </g>
        );
      }
      case 'tech': {
        const hemY = hipY + 34;
        return (
          <g>
            {torso(hipHalf + 8, hemY, clothFill)}
            {shadeSide(hipHalf + 8, hemY)}
            <path d={`M${CX - neckW - 7} ${shoulderY + 10} Q${CX} ${shoulderY - 4} ${CX + neckW + 7} ${shoulderY + 10} L${CX + neckW + 6} ${shoulderY + 24} Q${CX} ${shoulderY + 12} ${CX - neckW - 6} ${shoulderY + 24}Z`}
              fill={clothDark} stroke="#57e6ff" strokeWidth={1.6} />
            <path d={`M${CX} ${shoulderY + 24} L${CX} ${hemY - 8}`} stroke="#57e6ff" strokeWidth={2.6} opacity={0.9} />
            <path d={`M${CX - waistHalf - 6} ${shoulderY + 56} Q${CX} ${shoulderY + 70} ${CX + waistHalf + 6} ${shoulderY + 56}`}
              stroke="#57e6ff" strokeWidth={2.4} fill="none" opacity={0.85} />
            <path d={`M${CX - waistHalf - 8} ${waistY + 16} h${(waistHalf + 8) * 2}`} stroke="#57e6ff" strokeWidth={2.2} opacity={0.7} />
            {/* 胸前绑带 + 工具腰带 */}
            <path d={`M${CX - waistHalf - 4} ${shoulderY + 38} L${CX + waistHalf + 2} ${waistY - 14} L${CX + waistHalf - 8} ${waistY - 4} L${CX - waistHalf - 8} ${shoulderY + 52}Z`}
              fill={shade(cloth, -30)} opacity={0.9} />
            <rect x={CX - 8} y={shoulderY + 62} width={17} height={13} rx={3} fill="none" stroke="#c8ccd4" strokeWidth={2.6} />
            {belt(waistY + 20, shade(cloth, -28), 15)}
            <rect x={CX - waistHalf - 2} y={waistY + 38} width={20} height={24} rx={4} fill={shade(cloth, -18)} stroke="#57e6ff" strokeWidth={1.2} />
            <rect x={CX + waistHalf - 18} y={waistY + 38} width={20} height={24} rx={4} fill={shade(cloth, -18)} stroke="#57e6ff" strokeWidth={1.2} />
          </g>
        );
      }
      case 'martial': {
        const hemY = hipY + 42;
        return (
          <g>
            {torso(hipHalf + 7, hemY, clothFill)}
            {shadeSide(hipHalf + 7, hemY)}
            <path d={`M${CX - 18} ${shoulderY + 1} L${CX + 14} ${shoulderY + 50} L${CX + 26} ${shoulderY + 42} L${CX - 3} ${shoulderY - 3}Z`} fill={shade(cloth, 26)} />
            <path d={`M${CX + 18} ${shoulderY + 1} L${CX - 14} ${shoulderY + 50} L${CX - 26} ${shoulderY + 42} L${CX + 3} ${shoulderY - 3}Z`} fill={clothDark} />
            <path d={`M${CX - waistHalf - 6} ${shoulderY + 66} L${CX + waistHalf + 4} ${waistY - 6}`} stroke="#6b4a2f" strokeWidth={8} opacity={0.9} />
            {belt(waistY + 2, '#3a2c20', 16)}
            <path d={`M${CX + 14} ${waistY + 18} q8 26 3 48 l-10 0 q-2 -26 -2 -46Z`} fill={trim} opacity={0.9} />
            <path d={`M${CX - hipHalf - 4} ${hemY - 6} Q${CX} ${hemY + 7} ${CX + hipHalf + 4} ${hemY - 6}`} stroke={trim} strokeWidth={2.8} fill="none" opacity={0.8} />
          </g>
        );
      }
      case 'swim': {
        if (female) {
          return (
            <g>
              {torso(hipHalf + 1, hipY + 22, skin, waistHalf, hipHalf)}
              <path d={`M${CX - waistHalf - 6} ${shoulderY + 38} Q${CX - 13} ${shoulderY + 22} ${CX} ${shoulderY + 36} Q${CX + 13} ${shoulderY + 22} ${CX + waistHalf + 6} ${shoulderY + 38} Q${CX + waistHalf + 2} ${waistY} ${CX + hipHalf} ${hipY + 8} Q${CX + 18} ${hipY + 30} ${CX} ${hipY + 28} Q${CX - 18} ${hipY + 30} ${CX - hipHalf} ${hipY + 8} Q${CX - waistHalf - 2} ${waistY} ${CX - waistHalf - 6} ${shoulderY + 38}Z`}
                fill={clothFill} />
              <path d={`M${CX - waistHalf + 2} ${shoulderY + 36} L${CX - 15} ${shoulderY + 4} M${CX + waistHalf - 2} ${shoulderY + 36} L${CX + 15} ${shoulderY + 4}`}
                stroke={cloth} strokeWidth={7} strokeLinecap="round" />
              <path d={`M${CX - waistHalf - 4} ${waistY - 8} Q${CX} ${waistY + 6} ${CX + waistHalf + 4} ${waistY - 8}`}
                stroke="#ffffff" strokeWidth={5} fill="none" opacity={0.85} />
              <circle cx={CX} cy={shoulderY + 58} r={7} fill={trim} opacity={0.9} />
            </g>
          );
        }
        return (
          <g>
            {torso(hipHalf + 1, hipY + 6, skin, waistHalf, hipHalf)}
            <g stroke={skinShadow} strokeWidth={2.4} fill="none" opacity={0.75}>
              <path d={`M${CX - waistHalf - 2} ${shoulderY + 50} Q${CX - 13} ${shoulderY + 62} ${CX - 2} ${shoulderY + 52}`} />
              <path d={`M${CX + waistHalf + 2} ${shoulderY + 50} Q${CX + 13} ${shoulderY + 62} ${CX + 2} ${shoulderY + 52}`} />
              <path d={`M${CX} ${shoulderY + 66} L${CX} ${waistY + 22} M${CX - 13} ${waistY - 12} h26 M${CX - 13} ${waistY + 8} h26`} />
            </g>
            <path d={`M${CX - hipHalf - 3} ${hipY - 8} Q${CX} ${hipY + 3} ${CX + hipHalf + 3} ${hipY - 8} L${CX + hipHalf - 2} ${hipY + 48} Q${CX + 16} ${hipY + 38} ${CX} ${hipY + 42} Q${CX - 16} ${hipY + 38} ${CX - hipHalf + 2} ${hipY + 48}Z`}
              fill={clothFill} />
            <path d={`M${CX - hipHalf - 3} ${hipY - 8} Q${CX} ${hipY + 3} ${CX + hipHalf + 3} ${hipY - 8}`} stroke="#ffffff" strokeWidth={4.4} fill="none" opacity={0.85} />
          </g>
        );
      }
      case 'sport': {
        const hemY = hipY + 8;
        return (
          <g>
            {lower === 'shorts' && (
              <path d={`M${CX - hipHalf - 5} ${hipY - 10} Q${CX} ${hipY + 2} ${CX + hipHalf + 5} ${hipY - 10} L${CX + hipHalf} ${hipY + 58} Q${CX + 17} ${hipY + 46} ${CX} ${hipY + 52} Q${CX - 17} ${hipY + 46} ${CX - hipHalf} ${hipY + 58}Z`}
                fill={shade(cloth, -24)} />
            )}
            {torso(hipHalf + 5, hemY, clothFill)}
            {shadeSide(hipHalf + 5, hemY)}
            <path d={`M${CX - 15} ${shoulderY + 1} Q${CX} ${shoulderY + 20} ${CX + 15} ${shoulderY + 1} Q${CX} ${shoulderY + 9} ${CX - 15} ${shoulderY + 1}Z`} fill={skin} />
            <path d={`M${CX - waistHalf - 8} ${shoulderY + 52} Q${CX} ${shoulderY + 64} ${CX + waistHalf + 8} ${shoulderY + 52} L${CX + waistHalf + 8} ${shoulderY + 68} Q${CX} ${shoulderY + 80} ${CX - waistHalf - 8} ${shoulderY + 68}Z`}
              fill="#ffffff" opacity={0.88} />
            <text x={CX} y={waistY + 12} textAnchor="middle" fontSize={30} fontWeight={800}
              fill={clothIsLight ? shade(cloth, -40) : '#ffffff'} opacity={0.92}>7</text>
          </g>
        );
      }
      case 'knit': {
        const hemY = hipY + 38;
        return (
          <g>
            {torso(hipHalf + 8, hemY, clothFill)}
            <g stroke={clothDark} strokeWidth={1.8} opacity={0.34}>
              {[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((f) => (
                <path key={f} d={`M${CX + waistHalf * f * 1.25} ${shoulderY + 26} Q${CX + waistHalf * f} ${waistY} ${CX + (hipHalf + 4) * f} ${hemY - 16}`} fill="none" />
              ))}
            </g>
            {shadeSide(hipHalf + 8, hemY)}
            <path d={`M${CX - neckW - 8} ${shoulderY + 12} Q${CX} ${shoulderY} ${CX + neckW + 8} ${shoulderY + 12} L${CX + neckW + 7} ${shoulderY + 26} Q${CX} ${shoulderY + 15} ${CX - neckW - 7} ${shoulderY + 26}Z`}
              fill={clothDark} />
            <path d={`M${CX - hipHalf - 5} ${hemY - 16} Q${CX} ${hemY - 5} ${CX + hipHalf + 5} ${hemY - 16} L${CX + hipHalf + 5} ${hemY - 2} Q${CX} ${hemY + 9} ${CX - hipHalf - 5} ${hemY - 2}Z`}
              fill={clothDark} opacity={0.85} />
          </g>
        );
      }
      case 'casual': {
        const hemY = hipY + 24;
        const hoodie = has(costume.outfit || '', '卫衣');
        const shirt = has(costume.outfit || '', '衬衫');
        return (
          <g>
            {hoodie && (
              <path d={`M${CX - 30} ${shoulderY + 18} Q${CX} ${shoulderY - 18} ${CX + 30} ${shoulderY + 18} Q${CX} ${shoulderY + 36} ${CX - 30} ${shoulderY + 18}Z`} fill={clothDark} />
            )}
            {torso(hipHalf + 7, hemY, clothFill)}
            {shadeSide(hipHalf + 7, hemY)}
            {shirt ? (
              <g>
                <path d={`M${CX - 15} ${shoulderY + 1} L${CX} ${shoulderY + 30} L${CX + 15} ${shoulderY + 1} L${CX + 22} ${shoulderY + 14} L${CX} ${shoulderY + 44} L${CX - 22} ${shoulderY + 14}Z`} fill={clothLight} />
                <path d={`M${CX} ${shoulderY + 44} L${CX} ${hemY - 6}`} stroke={clothDark} strokeWidth={2.2} />
                <g fill={trim}>{[0, 1, 2].map((i) => <circle key={i} cx={CX} cy={shoulderY + 62 + i * 30} r={3} />)}</g>
              </g>
            ) : hoodie ? (
              <g>
                <path d={`M${CX - 9} ${shoulderY + 18} q-3 22 1 38 M${CX + 9} ${shoulderY + 18} q3 22 -1 38`}
                  stroke="#f0ece2" strokeWidth={3.4} fill="none" strokeLinecap="round" />
                <path d={`M${CX - 26} ${hipY - 16} L${CX + 26} ${hipY - 16} L${CX + 19} ${hemY - 8} L${CX - 19} ${hemY - 8}Z`}
                  fill={clothDark} opacity={0.55} />
              </g>
            ) : (
              <g>
                <path d={`M${CX - 16} ${shoulderY + 1} Q${CX} ${shoulderY + 22} ${CX + 16} ${shoulderY + 1} Q${CX} ${shoulderY + 10} ${CX - 16} ${shoulderY + 1}Z`} fill={skin} />
                <circle cx={CX} cy={shoulderY + 66} r={17} fill="none" stroke={trim} strokeWidth={3.4} opacity={0.9} />
                <path d={`M${CX - 9} ${shoulderY + 66} q9 -11 18 0 q-9 11 -18 0Z`} fill={trim} opacity={0.9} />
              </g>
            )}
          </g>
        );
      }
      default: {
        const hemY = hipY + 36;
        return (
          <g>
            {lower === 'skirt' && skirt(76, seated ? kneeY + 28 : 378, clothFill)}
            {lower === 'skirt' && pleats(76, seated ? kneeY + 28 : 378)}
            {torso(hipHalf + 5, lower === 'skirt' ? waistY + 16 : hemY, clothFill)}
            {shadeSide(hipHalf + 5, hemY)}
            {bust}
            <path d={`M${CX - 17} ${shoulderY + 1} Q${CX} ${shoulderY + 28} ${CX + 17} ${shoulderY + 1} Q${CX} ${shoulderY + 11} ${CX - 17} ${shoulderY + 1}Z`} fill={skin} />
            <path d={`M${CX - 17} ${shoulderY + 1} Q${CX} ${shoulderY + 28} ${CX + 17} ${shoulderY + 1}`} stroke={trim} strokeWidth={2.6} fill="none" />
            {belt(waistY - 4, shade(cloth, -24), 12)}
            {embroideryBand(hipHalf, hemY)}
          </g>
        );
      }
    }
  }

  /* ---- 配饰（正面 / 3/4） ---- */
  function accessoriesFront(cx: number, tq: boolean) {
    const eyeY = headCY + 5;
    const eyeDX = headRX * 0.44;
    const exL = cx - eyeDX * (tq ? 0.78 : 1) + (tq ? 4 : 0);
    const exR = cx + eyeDX + (tq ? 4 : 0);
    const top = headCY - headRY;
    const joints = armJoints(tq);
    const items: ReactNode[] = [];
    const sunglasses = has(accText, '墨镜', '太阳镜');
    const glasses = sunglasses || has(accText, '眼镜');

    if (has(accText, '耳环', '耳坠', '耳钉')) {
      const drop = has(accText, '耳坠', '流苏');
      items.push(
        <g key="earring">
          {[-1, 1].map((dir) => {
            const x = cx + dir * (headRX + 1);
            return (
              <g key={dir}>
                <circle cx={x} cy={headCY + 17} r={3.2} fill="#c9a45c" />
                {drop && <path d={`M${x} ${headCY + 20} l0 17`} stroke="#c9a45c" strokeWidth={2} />}
                {drop && <circle cx={x} cy={headCY + 41} r={4.6} fill="#c9a45c" stroke="#ffffff" strokeWidth={1} />}
              </g>
            );
          })}
        </g>,
      );
    }
    if (has(accText, '项链', '吊坠', '项圈', 'choker', '锁骨链')) {
      const choker = has(accText, '项圈', 'choker');
      items.push(
        choker ? (
          <path key="choker" d={`M${CX - neckW - 3} ${shoulderY - 16} Q${CX} ${shoulderY - 6} ${CX + neckW + 3} ${shoulderY - 16} L${CX + neckW + 3} ${shoulderY - 6} Q${CX} ${shoulderY + 3} ${CX - neckW - 3} ${shoulderY - 6}Z`}
            fill="#26222a" />
        ) : (
          <g key="necklace">
            <path d={`M${CX - neckW - 5} ${shoulderY - 14} Q${CX} ${shoulderY + 30} ${CX + neckW + 5} ${shoulderY - 14}`}
              stroke="#c9a45c" strokeWidth={2.4} fill="none" />
            <path d={`M${CX} ${shoulderY + 24} l7 10 l-7 10 l-7 -10Z`} fill="#c9a45c" stroke="#ffffff" strokeWidth={1.2} />
          </g>
        ),
      );
    }
    if (has(accText, '围巾')) {
      items.push(
        <g key="scarf">
          <path d={`M${CX - neckW - 13} ${shoulderY - 8} Q${CX} ${shoulderY + 8} ${CX + neckW + 13} ${shoulderY - 8} L${CX + neckW + 11} ${shoulderY + 14} Q${CX} ${shoulderY + 28} ${CX - neckW - 11} ${shoulderY + 14}Z`}
            fill={mix(cloth, '#a51f2d', 0.45)} />
          <path d={`M${CX + 12} ${shoulderY + 16} q12 52 6 104 l-24 0 q-2 -54 -4 -100Z`} fill={mix(cloth, '#a51f2d', 0.35)} />
          <path d={`M${CX - 4} ${shoulderY + 118} l-2 14 M${CX + 6} ${shoulderY + 119} l0 14 M${CX + 15} ${shoulderY + 118} l2 14`}
            stroke={mix(cloth, '#a51f2d', 0.35)} strokeWidth={3} strokeLinecap="round" />
          <path d={`M${CX - neckW - 10} ${shoulderY + 2} Q${CX} ${shoulderY + 16} ${CX + neckW + 10} ${shoulderY + 2}`}
            stroke="#ffffff" strokeWidth={3} fill="none" opacity={0.5} />
        </g>,
      );
    }
    if (has(accText, '佩剑', '长剑', '宝剑', '剑')) {
      items.push(
        <g key="sword">
          <path d={`M${CX - hipHalf - 8} ${hipY - 16} L${CX - hipHalf - 44} ${hipY + 104} L${CX - hipHalf - 30} ${hipY + 108} L${CX - hipHalf + 2} ${hipY - 6}Z`}
            fill="#3a3f47" />
          <path d={`M${CX - hipHalf - 8} ${hipY - 16} L${CX - hipHalf - 40} ${hipY + 100}`}
            stroke="#c8ccd4" strokeWidth={2.4} opacity={0.8} />
          <rect x={CX - hipHalf - 20} y={hipY - 26} width={30} height={8} rx={4} fill="#c9a45c"
            transform={`rotate(24 ${CX - hipHalf - 5} ${hipY - 22})`} />
          <path d={`M${CX - hipHalf + 2} ${hipY - 30} l14 -18`} stroke="#4a3423" strokeWidth={8} strokeLinecap="round" />
          <circle cx={CX - hipHalf + 18} cy={hipY - 51} r={5.5} fill="#c9a45c" />
          <path d={`M${CX - hipHalf + 18} ${hipY - 46} q6 16 2 30`} stroke="#a51f2d" strokeWidth={3.4} fill="none" />
        </g>,
      );
    }
    if (has(accText, '扇子', '折扇', '团扇', '羽扇')) {
      const hx = joints.R.wx;
      const hy = joints.R.wy + 6;
      const round = has(accText, '团扇');
      items.push(
        round ? (
          <g key="fan">
            <path d={`M${hx} ${hy} L${hx + 20} ${hy - 34}`} stroke="#6b4a2f" strokeWidth={5} strokeLinecap="round" />
            <circle cx={hx + 30} cy={hy - 52} r={27} fill="#f2e8d4" stroke="#c9a45c" strokeWidth={3} />
            <path d={`M${hx + 16} ${hy - 44} q13 -13 27 -3 q-12 12 -27 3Z`} fill="#c96a7a" opacity={0.8} />
          </g>
        ) : (
          <g key="fan">
            <path d={`M${hx} ${hy} L${hx - 34} ${hy - 52} A62 62 0 0 1 ${hx + 46} ${hy - 40}Z`}
              fill="#f2e8d4" stroke="#c9a45c" strokeWidth={2.6} />
            <g stroke="#b08a5e" strokeWidth={2}>
              <path d={`M${hx} ${hy} L${hx - 20} ${hy - 60} M${hx} ${hy} L${hx + 6} ${hy - 62} M${hx} ${hy} L${hx + 30} ${hy - 54}`} />
            </g>
            <path d={`M${hx - 12} ${hy - 40} q16 -13 32 -4`} stroke="#a51f2d" strokeWidth={3} fill="none" opacity={0.8} />
          </g>
        ),
      );
    }
    if (has(accText, '手提包', '挎包', '背包', '包包')) {
      items.push(
        <g key="bag">
          <path d={`M${CX - shoulderHalf + 8} ${shoulderY + 16} L${CX + hipHalf + 16} ${hipY + 30}`}
            stroke="#4a3423" strokeWidth={6} opacity={0.92} />
          <path d={`M${CX + hipHalf - 2} ${hipY + 28} h46 l-5 52 h-36Z`} fill={mix(cloth, '#6b4630', 0.4)} />
          <path d={`M${CX + hipHalf - 2} ${hipY + 28} h46 l-2 17 h-42Z`} fill={shade(cloth, -24)} />
          <circle cx={CX + hipHalf + 21} cy={hipY + 52} r={5} fill="#c9a45c" />
        </g>,
      );
    }
    if (glasses) {
      const lensW = headRX * 0.52;
      const lens = (ex: number, wScale: number) => (
        <rect key={ex} x={ex - (lensW * wScale) / 2} y={eyeY - 11} width={lensW * wScale} height={23} rx={sunglasses ? 9 : 7}
          fill={sunglasses ? '#1d1d24' : '#cfe4ee'} opacity={sunglasses ? 0.94 : 0.32}
          stroke={sunglasses ? '#111116' : '#3a3430'} strokeWidth={2.8} />
      );
      items.push(
        <g key="glasses">
          {lens(exL, tq ? 0.82 : 1)}
          {lens(exR, 1)}
          <path d={`M${exL + lensW * (tq ? 0.41 : 0.5)} ${eyeY - 3} Q${cx + (tq ? 4 : 0)} ${eyeY - 8} ${exR - lensW / 2} ${eyeY - 3}`}
            stroke="#3a3430" strokeWidth={2.8} fill="none" />
          <path d={`M${exL - lensW * (tq ? 0.41 : 0.5)} ${eyeY - 4} L${cx - headRX - 3} ${eyeY - 7} M${exR + lensW / 2} ${eyeY - 4} L${cx + headRX + 3} ${eyeY - 7}`}
            stroke="#3a3430" strokeWidth={2.6} />
          {sunglasses && (
            <path d={`M${exL - 7} ${eyeY + 6} l11 -13 M${exR - 7} ${eyeY + 6} l11 -13`}
              stroke="#ffffff" strokeWidth={3.4} opacity={0.4} strokeLinecap="round" />
          )}
        </g>,
      );
    }
    if (has(accText, '发簪', '簪子', '步摇')) {
      const bx = hairKind === 'bun' || hairKind === 'updo' ? cx : cx + headRX - 8;
      const by = hairKind === 'bun' || hairKind === 'updo' ? top - 4 : top + 18;
      items.push(
        <g key="hairpin">
          <path d={`M${bx - 30} ${by + 10} L${bx + 32} ${by - 12}`} stroke="#c9a45c" strokeWidth={4} strokeLinecap="round" />
          <circle cx={bx + 35} cy={by - 14} r={6.5} fill="#c0273a" stroke="#c9a45c" strokeWidth={2} />
          <path d={`M${bx + 35} ${by - 7} q3 15 -1 26`} stroke="#c9a45c" strokeWidth={2.2} fill="none" />
          <circle cx={bx + 34} cy={by + 22} r={3.6} fill="#c9a45c" />
        </g>,
      );
    }
    if (has(accText, '蝴蝶结', '发带', '头饰')) {
      items.push(
        <g key="bow">
          <path d={`M${cx - headRX + 2} ${headCY - 14} Q${cx} ${top - 14} ${cx + headRX - 2} ${headCY - 14}`}
            stroke={trim} strokeWidth={6} fill="none" />
          <path d={`M${cx + headRX - 12} ${top + 8} l-19 -11 l3 19Z M${cx + headRX - 12} ${top + 8} l5 -20 l13 14Z`} fill={trim} />
          <circle cx={cx + headRX - 12} cy={top + 8} r={5} fill={shade(trim, -18)} />
        </g>,
      );
    }
    if (has(accText, '帽', '斗笠', '头盔')) {
      const hatCol = mix(cloth, '#8a6a42', has(accText, '斗笠', '草帽') ? 0.75 : 0.25);
      if (has(accText, '斗笠', '草帽')) {
        items.push(
          <g key="hat">
            <path d={`M${cx - headRX - 42} ${top + 26} Q${cx} ${top - 26} ${cx + headRX + 42} ${top + 26} Q${cx} ${top + 40} ${cx - headRX - 42} ${top + 26}Z`} fill={hatCol} />
            <path d={`M${cx - headRX - 30} ${top + 27} Q${cx} ${top - 12} ${cx + headRX + 30} ${top + 27}`}
              stroke={shade(hatCol, -20)} strokeWidth={2.2} fill="none" opacity={0.7} />
          </g>,
        );
      } else if (has(accText, '鸭舌', '棒球')) {
        items.push(
          <g key="hat">
            <path d={`M${cx - headRX - 4} ${top + 24} Q${cx - headRX} ${top - 12} ${cx} ${top - 13} Q${cx + headRX} ${top - 12} ${cx + headRX + 4} ${top + 24} Q${cx} ${top + 13} ${cx - headRX - 4} ${top + 24}Z`}
              fill={hatCol} />
            <path d={`M${cx - headRX + 6} ${top + 22} Q${cx + (tq ? 26 : 4)} ${top + 34} ${cx + headRX + (tq ? 30 : 16)} ${top + 28} Q${cx + 8} ${top + 18} ${cx - headRX + 6} ${top + 22}Z`}
              fill={shade(hatCol, -18)} />
            <circle cx={cx} cy={top - 12} r={4.4} fill={trim} />
          </g>,
        );
      } else if (has(accText, '贝雷')) {
        items.push(
          <g key="hat">
            <ellipse cx={cx + 7} cy={top + 10} rx={headRX + 13} ry={17} fill={hatCol} transform={`rotate(-9 ${cx + 7} ${top + 10})`} />
            <rect x={cx + 3} y={top - 12} width={7} height={9} rx={3} fill={shade(hatCol, -16)} transform={`rotate(-9 ${cx + 6} ${top - 8})`} />
          </g>,
        );
      } else if (has(accText, '头盔', '盔')) {
        items.push(
          <g key="hat">
            <path d={`M${cx - headRX - 7} ${headCY + 16} Q${cx - headRX - 9} ${top - 16} ${cx} ${top - 17} Q${cx + headRX + 9} ${top - 16} ${cx + headRX + 7} ${headCY + 16} L${cx + headRX - 4} ${headCY + 16} Q${cx + headRX - 2} ${top + 8} ${cx} ${top + 6} Q${cx - headRX + 2} ${top + 8} ${cx - headRX + 4} ${headCY + 16}Z`}
              fill={mix(cloth, '#9aa2ae', 0.55)} stroke={trim} strokeWidth={2} />
            <path d={`M${cx} ${top - 17} q3 22 0 40`} stroke={trim} strokeWidth={4} fill="none" />
          </g>,
        );
      } else {
        /* 礼帽 / 通用帽 */
        items.push(
          <g key="hat">
            <ellipse cx={cx} cy={top + 22} rx={headRX + 24} ry={10} fill={hatCol} />
            <path d={`M${cx - headRX + 3} ${top + 22} L${cx - headRX + 9} ${top - 22} Q${cx} ${top - 30} ${cx + headRX - 9} ${top - 22} L${cx + headRX - 3} ${top + 22} Q${cx} ${top + 30} ${cx - headRX + 3} ${top + 22}Z`}
              fill={hatCol} />
            <path d={`M${cx - headRX + 5} ${top + 12} Q${cx} ${top + 20} ${cx + headRX - 5} ${top + 12} L${cx + headRX - 4} ${top + 21} Q${cx} ${top + 29} ${cx - headRX + 4} ${top + 21}Z`}
              fill={trim} />
          </g>,
        );
      }
    }
    if (has(accText, '面纱')) {
      items.push(
        <path key="veil" d={`M${cx - headRX + 2} ${eyeY + 12} Q${cx} ${eyeY + 22} ${cx + headRX - 2} ${eyeY + 12} Q${cx + headRX - 8} ${headCY + headRY + 16} ${cx} ${headCY + headRY + 20} Q${cx - headRX + 8} ${headCY + headRY + 16} ${cx - headRX + 2} ${eyeY + 12}Z`}
          fill="#ffffff" opacity={0.42} stroke="#e8e2d4" strokeWidth={1.6} />,
      );
    }
    return <g>{items}</g>;
  }

  /* ---- 正面 / 3/4 组装 ---- */
  function renderFront(tq: boolean) {
    const headShift = pose === 'lookback' ? 11 : pose === 'turn' ? -9 : 0;
    const headCX = CX + headShift + (tq ? 5 : 0);
    const joints = armJoints(tq);
    const cape = (has(accText, '披风', '斗篷') || has(costume.outfit || '', '披风')) && outfit !== 'robe';
    return (
      <g>
        {cape && (
          <path d={`M${CX - shoulderHalf - 4} ${shoulderY + 12} Q${CX - shoulderHalf - 34} ${hipY + 90} ${CX - 66} ${ankleY + 18} Q${CX} ${ankleY + 34} ${CX + 66} ${ankleY + 18} Q${CX + shoulderHalf + 34} ${hipY + 90} ${CX + shoulderHalf + 4} ${shoulderY + 12} Q${CX} ${shoulderY + 34} ${CX - shoulderHalf - 4} ${shoulderY + 12}Z`}
            fill={shade(cloth, -30)} opacity={0.96} />
        )}
        {pose === 'seated' && (
          <g stroke="#5a4632" strokeWidth={6} strokeLinecap="round">
            <path d={`M${CX - 58} ${hipY + 14} h116`} strokeWidth={9} />
            <path d={`M${CX - 46} ${hipY + 18} L${CX - 54} ${ankleY + 22} M${CX + 46} ${hipY + 18} L${CX + 54} ${ankleY + 22}`} />
            <path d={`M${CX - 50} ${ankleY - 34} h100`} strokeWidth={4} opacity={0.8} />
          </g>
        )}
        {hairBack(headCX)}
        {armFront(joints.L, -1, 'back')}
        {armFront(joints.R, 1, 'back')}
        {legsFront(tq)}
        {/* 脖子（领口之下） */}
        <path d={`M${CX - neckW} ${headCY + headRY - 18} L${CX - neckW} ${shoulderY + 16} Q${CX} ${shoulderY + 26} ${CX + neckW} ${shoulderY + 16} L${CX + neckW} ${headCY + headRY - 18} Q${CX} ${headCY + headRY - 4} ${CX - neckW} ${headCY + headRY - 18}Z`}
          fill={skinShadow} />
        <path d={`M${CX - neckW} ${headCY + headRY - 18} Q${CX} ${headCY + headRY - 4} ${CX + neckW} ${headCY + headRY - 18} L${CX + neckW} ${shoulderY + 2} Q${CX} ${shoulderY + 12} ${CX - neckW} ${shoulderY + 2}Z`}
          fill={skin} opacity={0.55} />
        {costumeFront(tq)}
        {/* 抹胸/泳装露肩：补肩部皮肤 */}
        {(outfit === 'gown' || outfit === 'swim') && (
          <g fill={skin}>
            <ellipse cx={CX - shoulderHalf + 6} cy={shoulderY + 12} rx={17} ry={12} />
            <ellipse cx={CX + shoulderHalf - 6} cy={shoulderY + 12} rx={17} ry={12} />
          </g>
        )}
        {faceFront(headCX, tq)}
        {hairFront(headCX)}
        {armFront(joints.L, -1, 'front')}
        {armFront(joints.R, 1, 'front')}
        {accessoriesFront(headCX, tq)}
        {cyber && (
          <path d={`M${CX + shoulderHalf + 16} ${shoulderY + 26} Q${CX + hipHalf + 22} ${hipY + 60} ${CX + 40} ${ankleY - 8}`}
            stroke="#57e6ff" strokeWidth={2.6} fill="none" opacity={0.75} strokeLinecap="round" />
        )}
      </g>
    );
  }

  /* ------------------------------------------------------------------ */
  /* 侧面（朝右）：侧脸曲线 + 单眼单耳 + 身体侧线                          */
  /* ------------------------------------------------------------------ */
  function renderSide() {
    const top = headCY - headRY;
    const chin = headCY + headRY;
    const eyeY = headCY + 5;
    const eyeX = 167;
    const mouthY = chin - 17;
    const bustX = female ? 189 : 182;
    const frontWaistX = 169 + (plump ? 11 : broad ? 6 : slim ? -4 : 0);
    const backWaistX = 131 - (plump ? 9 : broad ? 5 : slim ? -3 : 0);
    const seated = pose === 'seated';

    const shoeSide = (x: number, far: boolean) => {
      const y = ankleY;
      const col = far ? shade(shoeCol, -18) : shoeCol;
      if (shoeKind === 'sandal') {
        return (
          <g>
            <path d={`M${x - 12} ${y + 15} L${x + 24} ${y + 15} Q${x + 28} ${y + 9} ${x + 18} ${y + 8} L${x - 10} ${y + 9}Z`} fill={col} />
            <path d={`M${x - 4} ${y + 9} L${x + 6} ${y} M${x + 12} ${y + 9} L${x + 4} ${y}`} stroke={col} strokeWidth={3} fill="none" />
          </g>
        );
      }
      return (
        <g>
          {shoeKind === 'boot' && <path d={`M${x - 12} ${y - 36} L${x + 11} ${y - 36} L${x + 10} ${y + 8} L${x - 11} ${y + 8}Z`} fill={col} />}
          {shoeKind === 'boot' && <rect x={x - 12} y={y - 40} width={23} height={7} rx={3} fill={shade(col, 18)} />}
          <path d={`M${x - 12} ${y + 1} Q${x - 13} ${y + 15} ${x - 6} ${y + 16} L${x + 23} ${y + 16} Q${x + 27} ${y + 8} ${x + 12} ${y + 5} Q${x + 2} ${y - 1} ${x - 12} ${y + 1}Z`}
            fill={col} stroke={shoeKind === 'sneaker' ? '#c9c4ba' : 'none'} strokeWidth={1.2} />
          {shoeKind === 'heel' && <path d={`M${x - 11} ${y + 16} L${x - 5} ${y + 16} L${x - 7} ${y + 30} L${x - 11} ${y + 30}Z`} fill={shade(col, -12)} />}
          {shoeKind === 'sneaker' && <path d={`M${x - 12} ${y + 13} L${x + 24} ${y + 13}`} stroke={cloth} strokeWidth={4} />}
          {shoeKind === 'cloth' && <path d={`M${x - 10} ${y + 11} Q${x + 8} ${y + 6} ${x + 22} ${y + 12}`} stroke={trim} strokeWidth={2.4} fill="none" />}
        </g>
      );
    };

    const legSide = (
      hip: readonly [number, number], knee: readonly [number, number], ank: readonly [number, number], far: boolean,
    ) => {
      const dim = far ? 0.78 : 1;
      const skinFill = far ? skinShadow : skin;
      return (
        <g opacity={dim}>
          {lower === 'pants' || outfit === 'armor' ? (
            <g>
              <Limb x1={hip[0]} y1={hip[1] - 6} x2={knee[0]} y2={knee[1]} w={legW + 7} fill={far ? shade(pantsCol, -18) : pantsCol} />
              <Limb x1={knee[0]} y1={knee[1]} x2={ank[0]} y2={ank[1]} w={legW + 3}
                fill={outfit === 'armor' ? mix(cloth, '#9aa2ae', 0.55) : far ? shade(pantsCol, -18) : pantsCol} />
              {outfit === 'armor' && <circle cx={knee[0] + 6} cy={knee[1]} r={legW * 0.4} fill={mix(cloth, '#b8bfc9', 0.6)} stroke={trim} strokeWidth={1.6} />}
            </g>
          ) : (
            <g>
              <Limb x1={hip[0]} y1={hip[1] - 4} x2={knee[0]} y2={knee[1]} w={legW} fill={skinFill} />
              <Limb x1={knee[0]} y1={knee[1]} x2={ank[0]} y2={ank[1]} w={legW - 5} fill={skinFill} />
              {outfit === 'school' && (
                <Limb x1={knee[0] + (ank[0] - knee[0]) * 0.36} y1={knee[1] + (ank[1] - knee[1]) * 0.36}
                  x2={ank[0]} y2={ank[1]} w={legW - 3} fill="#f2efe8" />
              )}
            </g>
          )}
          {shoeSide(ank[0], far)}
        </g>
      );
    };

    const legs = (() => {
      if (seated) {
        return (
          <g>
            {legSide([138, hipY], [196, kneeY - 4], [196, ankleY], true)}
            {legSide([150, hipY], [210, kneeY], [210, ankleY], false)}
          </g>
        );
      }
      if (pose === 'stride') {
        return (
          <g>
            {legSide([146, hipY], [124, kneeY], [102, ankleY], true)}
            {legSide([154, hipY], [186, kneeY - 14], [208, ankleY - 4], false)}
          </g>
        );
      }
      return (
        <g>
          {legSide([142, hipY], [140, kneeY], [138, ankleY], true)}
          {legSide([156, hipY], [160, kneeY], [160, ankleY], false)}
        </g>
      );
    })();

    /* 侧面躯干轮廓 */
    const torsoSide = (hemBackX: number, hemFrontX: number, hemY: number, fill: string) => (
      <path
        d={`M128 ${shoulderY + 9} Q${backWaistX - 12} ${waistY - 36} ${backWaistX} ${waistY}` +
          ` Q${backWaistX - 17} ${hipY + 8} ${hemBackX + 8} ${Math.min(hemY, hipY + 44)}` +
          ` L${hemBackX} ${hemY} Q${(hemBackX + hemFrontX) / 2} ${hemY + 13} ${hemFrontX} ${hemY}` +
          ` Q${frontWaistX + 9} ${hipY + 22} ${frontWaistX} ${waistY + 14}` +
          ` Q${frontWaistX - 4} ${waistY - 18} ${bustX} ${shoulderY + 54}` +
          ` Q${bustX - 2} ${shoulderY + 24} 169 ${shoulderY + 7} Q148 ${shoulderY - 11} 128 ${shoulderY + 9}Z`}
        fill={fill} />
    );
    const skirtSide = (hemBackX: number, hemFrontX: number, hemY: number, fill: string) => (
      <path
        d={`M${backWaistX - 3} ${waistY - 4} Q${hemBackX - 4} ${(waistY + hemY) / 2} ${hemBackX} ${hemY}` +
          ` Q${(hemBackX + hemFrontX) / 2} ${hemY + 15} ${hemFrontX} ${hemY}` +
          ` Q${hemFrontX - 6} ${(waistY + hemY) / 2} ${frontWaistX + 4} ${waistY - 4} Q150 ${waistY + 9} ${backWaistX - 3} ${waistY - 4}Z`}
        fill={fill} />
    );
    const beltSide = (y: number, col: string) => (
      <path d={`M${backWaistX - 6} ${y} Q150 ${y + 9} ${frontWaistX + 6} ${y} L${frontWaistX + 5} ${y + 14} Q150 ${y + 23} ${backWaistX - 5} ${y + 14}Z`} fill={col} />
    );
    const clothFill = `url(#${gid('cloth')})`;

    const costumeSide = (() => {
      switch (outfit) {
        case 'qipao': {
          const hemY = seated ? kneeY + 24 : 434;
          return (
            <g>
              {torsoSide(122, 184, hemY, clothFill)}
              <path d={`M158 ${shoulderY + 2} Q172 ${shoulderY - 4} 176 ${shoulderY + 10} L172 ${shoulderY + 22} Q162 ${shoulderY + 16} 156 ${shoulderY + 14}Z`}
                fill={clothDark} stroke={trim} strokeWidth={1.8} />
              <path d={`M172 ${shoulderY + 18} Q186 ${shoulderY + 48} ${frontWaistX + 2} ${waistY - 10}`} stroke={trim} strokeWidth={2.6} fill="none" />
              {!seated && <path d={`M168 ${hipY + 42} Q176 ${(hipY + hemY) / 2} 172 ${hemY - 3}`} stroke={trim} strokeWidth={3} fill="none" />}
              <path d={`M124 ${hemY - 3} Q152 ${hemY + 10} 182 ${hemY - 3}`} stroke={trim} strokeWidth={3} fill="none" />
              <circle cx={150} cy={waistY + 52} r={5} fill={trim} opacity={0.35} />
            </g>
          );
        }
        case 'hanfu': case 'robe': {
          const hemY = seated ? ankleY - 6 : outfit === 'robe' ? 512 : 508;
          return (
            <g>
              {outfit === 'robe' && (
                <path d={`M122 ${shoulderY + 18} Q142 ${shoulderY - 22} 166 ${shoulderY + 8} Q146 ${shoulderY + 32} 122 ${shoulderY + 18}Z`} fill={clothDark} />
              )}
              {skirtSide(seated ? 84 : 96, 192, hemY, clothFill)}
              {torsoSide(124, 186, waistY + 30, clothFill)}
              <path d={`M164 ${shoulderY + 2} L${frontWaistX + 4} ${shoulderY + 54} L${frontWaistX - 8} ${shoulderY + 60} L152 ${shoulderY + 8}Z`}
                fill={outfit === 'hanfu' ? '#f2ede0' : clothLight} opacity={0.94} />
              {beltSide(waistY - 4, shade(cloth, -22))}
              <path d={`M100 ${hemY - 8} Q146 ${hemY + 8} 190 ${hemY - 8}`} stroke={trim} strokeWidth={3.2} fill="none" opacity={0.9} />
              {outfit === 'robe' && <circle cx={132} cy={hipY + 74} r={3} fill={trim} />}
            </g>
          );
        }
        case 'gown': {
          return (
            <g>
              {/* 拖尾向后 */}
              <path d={`M${backWaistX} ${waistY} Q84 ${hipY + 90} 52 522 Q128 536 196 524 Q196 ${hipY + 80} ${frontWaistX + 4} ${waistY}Z`}
                fill={clothFill} />
              <path d={`M96 ${hipY + 110} Q84 470 66 518 M150 ${hipY + 96} Q146 470 140 522`}
                stroke={clothDark} strokeWidth={2.2} fill="none" opacity={0.45} />
              <path d={`M${backWaistX - 2} ${shoulderY + 42} Q156 ${shoulderY + 26} ${bustX - 4} ${shoulderY + 42} Q${frontWaistX + 4} ${waistY} ${frontWaistX} ${waistY + 6} L${backWaistX} ${waistY + 6} Q${backWaistX - 4} ${waistY} ${backWaistX - 2} ${shoulderY + 42}Z`}
                fill={clothFill} />
              {beltSide(waistY - 8, shade(cloth, -20))}
              <g fill="#ffffff" opacity={0.75}><circle cx={120} cy={hipY + 90} r={2.2} /><circle cx={162} cy={hipY + 140} r={2.2} /></g>
            </g>
          );
        }
        case 'dress': case 'school': {
          const hemY = seated ? kneeY + 28 : outfit === 'dress' ? 390 : 364;
          if (outfit === 'school' && !female) {
            return (
              <g>
                {torsoSide(124, 186, hipY + 40, clothFill)}
                <path d={`M164 ${shoulderY + 2} L182 ${shoulderY + 34} L172 ${shoulderY + 58} L156 ${shoulderY + 10}Z`} fill="#f4f1e8" />
                <path d={`M170 ${shoulderY + 12} l7 4 l-3 36 l-7 -8Z`} fill="#a51f2d" />
              </g>
            );
          }
          return (
            <g>
              {skirtSide(seated ? 80 : 94, 196, hemY, clothFill)}
              <path d={`M122 ${waistY + 16} Q112 ${(waistY + hemY) / 2} 108 ${hemY - 6} M176 ${waistY + 16} Q188 ${(waistY + hemY) / 2} 188 ${hemY - 6}`}
                stroke={clothDark} strokeWidth={2} fill="none" opacity={0.42} />
              {torsoSide(126, 186, outfit === 'school' ? hipY + 40 : waistY + 14, clothFill)}
              {outfit === 'school' ? (
                <g>
                  <path d={`M164 ${shoulderY + 2} L182 ${shoulderY + 34} L172 ${shoulderY + 58} L156 ${shoulderY + 10}Z`} fill="#f4f1e8" />
                  <path d={`M172 ${shoulderY + 16} l13 -6 l-2 14Z`} fill="#a51f2d" />
                </g>
              ) : (
                <path d={`M160 ${shoulderY + 2} Q176 ${shoulderY + 16} 182 ${shoulderY + 34} Q166 ${shoulderY + 24} 156 ${shoulderY + 12}Z`} fill={skin} />
              )}
              {beltSide(waistY - 6, shade(cloth, -22))}
            </g>
          );
        }
        case 'armor': {
          return (
            <g>
              {torsoSide(122, 188, waistY + 26, `url(#${gid('metal')})`)}
              <path d={`M${bustX - 6} ${shoulderY + 20} Q${bustX + 4} ${shoulderY + 58} ${frontWaistX + 2} ${waistY + 16}`}
                stroke={trim} strokeWidth={3} fill="none" opacity={0.85} />
              <ellipse cx={168} cy={shoulderY + 42} rx={12} ry={24} fill="#ffffff" opacity={0.18} transform={`rotate(-14 168 ${shoulderY + 42})`} />
              {beltSide(waistY + 8, '#4a3423')}
              {[0, 1, 2].map((i) => (
                <path key={i} d={`M${118 - i * 4} ${waistY + 26 + i * 17} Q150 ${waistY + 40 + i * 17} ${184 + i * 4} ${waistY + 26 + i * 17} L${180 + i * 4} ${waistY + 46 + i * 17} q-15 8 -30 0 q-15 8 -30 0 L${122 - i * 4} ${waistY + 46 + i * 17}Z`}
                  fill={mix(cloth, '#8f97a3', 0.42 - i * 0.09)} stroke={trim} strokeWidth={1.4} />
              ))}
            </g>
          );
        }
        case 'trench': {
          const hemY = seated ? kneeY + 40 : 426;
          return (
            <g>
              {torsoSide(112, 192, hemY, clothFill)}
              <path d={`M156 ${shoulderY + 2} L188 ${shoulderY + 30} L176 ${shoulderY + 68} L158 ${shoulderY + 20}Z`} fill={clothDark} />
              <path d={`M120 ${shoulderY + 44} Q148 ${shoulderY + 58} 178 ${shoulderY + 50}`} stroke={clothDark} strokeWidth={3} fill="none" opacity={0.6} />
              {beltSide(waistY - 2, shade(cloth, -24))}
              <rect x={frontWaistX - 4} y={waistY} width={17} height={12} rx={3} fill="none" stroke={trim} strokeWidth={2.6} />
              <g fill={trim}><circle cx={frontWaistX + 6} cy={waistY + 38} r={3.8} /><circle cx={frontWaistX + 8} cy={waistY + 72} r={3.8} /></g>
              <path d={`M126 ${hemY - 54} h28`} stroke={clothDark} strokeWidth={3.4} />
            </g>
          );
        }
        case 'swim': {
          if (female) {
            return (
              <g>
                {torsoSide(126, 186, hipY + 10, skin)}
                <path d={`M${backWaistX} ${shoulderY + 44} Q158 ${shoulderY + 28} ${bustX - 4} ${shoulderY + 44} Q${frontWaistX + 3} ${waistY} ${frontWaistX + 8} ${hipY + 6} Q156 ${hipY + 28} ${backWaistX + 2} ${hipY + 16} Q${backWaistX - 3} ${waistY} ${backWaistX} ${shoulderY + 44}Z`}
                  fill={clothFill} />
                <path d={`M166 ${shoulderY + 40} L160 ${shoulderY + 6}`} stroke={cloth} strokeWidth={7} strokeLinecap="round" />
                <path d={`M${backWaistX} ${waistY - 8} Q156 ${waistY + 4} ${frontWaistX + 4} ${waistY - 8}`} stroke="#ffffff" strokeWidth={5} fill="none" opacity={0.85} />
              </g>
            );
          }
          return (
            <g>
              {torsoSide(126, 186, hipY + 4, skin)}
              <path d={`M${backWaistX - 4} ${hipY - 8} Q156 ${hipY + 3} ${frontWaistX + 12} ${hipY - 8} L${frontWaistX + 8} ${hipY + 48} Q156 ${hipY + 38} ${backWaistX} ${hipY + 48}Z`}
                fill={clothFill} />
            </g>
          );
        }
        case 'suit': case 'uniform': {
          return (
            <g>
              {torsoSide(120, 188, hipY + 52, clothFill)}
              <path d={`M162 ${shoulderY + 2} L186 ${shoulderY + 36} L174 ${shoulderY + 66} L154 ${shoulderY + 12}Z`} fill="#f0ece2" />
              {outfit === 'suit'
                ? <path d={`M170 ${shoulderY + 12} l8 4 l-4 52 l-8 -10Z`} fill="#8e2434" />
                : <circle cx={166} cy={shoulderY + 44} r={5} fill="#c9a45c" />}
              <path d={`M162 ${shoulderY} L188 ${shoulderY + 28} L176 ${shoulderY + 62} L158 ${shoulderY + 16}Z`} fill={clothDark} opacity={0.9} />
              <path d={`M126 ${hipY + 6} L124 ${hipY + 48}`} stroke={clothDark} strokeWidth={3} />
              <path d={`M158 ${hipY + 22} h24`} stroke={clothDark} strokeWidth={3} />
            </g>
          );
        }
        case 'leather': {
          return (
            <g>
              {torsoSide(122, 188, hipY + 22, clothFill)}
              <path d={`M158 ${shoulderY + 14} L152 ${shoulderY - 12} L170 ${shoulderY + 4}Z`} fill={clothDark} />
              <path d={`M178 ${shoulderY + 16} Q186 ${waistY} ${frontWaistX + 8} ${hipY + 12}`}
                stroke="#c8ccd4" strokeWidth={3.2} strokeDasharray="5 3.4" fill="none" />
              <path d={`M138 ${shoulderY + 30} Q132 ${waistY} 140 ${hipY}`} stroke="#ffffff" strokeWidth={8} fill="none" opacity={0.18} strokeLinecap="round" />
            </g>
          );
        }
        case 'tech': {
          return (
            <g>
              {torsoSide(122, 188, hipY + 34, clothFill)}
              <path d={`M156 ${shoulderY + 8} Q170 ${shoulderY} 178 ${shoulderY + 14} L174 ${shoulderY + 26} Q162 ${shoulderY + 18} 154 ${shoulderY + 20}Z`}
                fill={clothDark} stroke="#57e6ff" strokeWidth={1.6} />
              <path d={`M132 ${shoulderY + 56} Q158 ${shoulderY + 68} 184 ${shoulderY + 56}`} stroke="#57e6ff" strokeWidth={2.4} fill="none" opacity={0.85} />
              {beltSide(waistY + 20, shade(cloth, -28))}
              <rect x={frontWaistX - 8} y={waistY + 38} width={21} height={24} rx={4} fill={shade(cloth, -18)} stroke="#57e6ff" strokeWidth={1.2} />
            </g>
          );
        }
        case 'martial': {
          return (
            <g>
              {torsoSide(122, 188, hipY + 42, clothFill)}
              <path d={`M162 ${shoulderY + 2} L${frontWaistX + 6} ${shoulderY + 52} L${frontWaistX - 8} ${shoulderY + 58} L150 ${shoulderY + 8}Z`} fill={clothDark} />
              {beltSide(waistY + 2, '#3a2c20')}
              <path d={`M${frontWaistX + 4} ${waistY + 18} q8 26 3 48 l-10 0 q-2 -26 -2 -46Z`} fill={trim} opacity={0.9} />
            </g>
          );
        }
        case 'sport': {
          return (
            <g>
              {lower === 'shorts' && (
                <path d={`M${backWaistX - 6} ${hipY - 10} Q156 ${hipY + 2} ${frontWaistX + 14} ${hipY - 10} L${frontWaistX + 10} ${hipY + 58} Q156 ${hipY + 46} ${backWaistX - 2} ${hipY + 58}Z`}
                  fill={shade(cloth, -24)} />
              )}
              {torsoSide(124, 188, hipY + 8, clothFill)}
              <path d={`M126 ${shoulderY + 54} Q156 ${shoulderY + 66} 186 ${shoulderY + 54} L186 ${shoulderY + 70} Q156 ${shoulderY + 82} 126 ${shoulderY + 70}Z`}
                fill="#ffffff" opacity={0.88} />
            </g>
          );
        }
        case 'knit': {
          return (
            <g>
              {torsoSide(122, 188, hipY + 38, clothFill)}
              <g stroke={clothDark} strokeWidth={1.8} opacity={0.34}>
                {[136, 148, 160, 172].map((x) => <path key={x} d={`M${x} ${shoulderY + 28} Q${x - 4} ${waistY} ${x} ${hipY + 24}`} fill="none" />)}
              </g>
              <path d={`M154 ${shoulderY + 10} Q168 ${shoulderY} 178 ${shoulderY + 12} L176 ${shoulderY + 26} Q164 ${shoulderY + 16} 152 ${shoulderY + 22}Z`} fill={clothDark} />
            </g>
          );
        }
        default: {
          const hemY = hipY + (lower === 'skirt' ? 14 : 36);
          return (
            <g>
              {lower === 'skirt' && skirtSide(seated ? 82 : 96, 194, seated ? kneeY + 28 : 378, clothFill)}
              {torsoSide(124, 187, hemY, clothFill)}
              <path d={`M158 ${shoulderY + 2} Q174 ${shoulderY + 14} 180 ${shoulderY + 32} Q164 ${shoulderY + 22} 154 ${shoulderY + 12}Z`} fill={skin} />
              {beltSide(waistY - 4, shade(cloth, -24))}
            </g>
          );
        }
      }
    })();

    /* 侧面手臂 */
    const armSide = (far: boolean) => {
      const dx = far ? -15 : 0;
      const sx = 150 + dx;
      const sy = shoulderY + 14;
      let ex = 140 + dx;
      let ey = waistY + 6;
      let wx = 152 + dx;
      let wy = hipY + 40;
      if (!far) {
        switch (pose) {
          case 'crossed': ex = 136; ey = waistY + 14; wx = 188; wy = waistY - 12; break;
          case 'greeting': ex = 138; ey = waistY + 10; wx = 196; wy = shoulderY + 64; break;
          case 'wave': ex = 178; ey = shoulderY - 4; wx = 190; wy = shoulderY - 60; break;
          case 'salute': ex = 184; ey = shoulderY + 24; wx = 176; wy = top + 22; break;
          case 'forehead': ex = 186; ey = shoulderY + 44; wx = 172; wy = top + 30; break;
          case 'hairTouch': ex = 182; ey = shoulderY + 52; wx = 128; wy = headCY - 16; break;
          case 'glassesTouch': ex = 180; ey = shoulderY + 58; wx = 176; wy = eyeY + 4; break;
          case 'chinRest': ex = 176; ey = waistY; wx = 172; wy = chin - 2; break;
          case 'fist': ex = 142; ey = waistY + 8; wx = 178; wy = waistY - 34; break;
          case 'handsOnHip': case 'lookback': case 'turn': ex = 116; ey = waistY + 4; wx = 146; wy = hipY - 4; break;
          case 'openArms': ex = 186; ey = shoulderY + 36; wx = 222; wy = shoulderY + 8; break;
          case 'stride': ex = 162; ey = waistY + 8; wx = 184; wy = hipY + 30; break;
          case 'seated': ex = 142; ey = waistY + 20; wx = 198; wy = kneeY - 10; break;
          default: break;
        }
      } else if (pose === 'stride') {
        ex = 118; ey = waistY + 2; wx = 104; wy = hipY + 34;
      }
      const sleeveCol = outfit === 'armor' ? mix(cloth, '#9aa2ae', 0.5) : far ? clothDark : cloth;
      const hand = pose === 'fist' && !far
        ? <circle cx={wx} cy={wy - 4} r={10} fill={skin} stroke={skinShadow} strokeWidth={1.4} />
        : <ellipse cx={wx} cy={wy + 7} rx={7.4} ry={11} fill={far ? skinShadow : skin} stroke={skinShadow} strokeWidth={1.1} />;
      return (
        <g opacity={far ? 0.8 : 1}>
          {sleeve === 'none' ? (
            <g>
              <Limb x1={sx} y1={sy} x2={ex} y2={ey} w={armW} fill={far ? skinShadow : skin} />
              <Limb x1={ex} y1={ey} x2={wx} y2={wy} w={armW - 2} fill={far ? skinShadow : skin} />
            </g>
          ) : sleeve === 'short' ? (
            <g>
              <Limb x1={sx} y1={sy} x2={ex} y2={ey} w={armW} fill={far ? skinShadow : skin} />
              <Limb x1={sx} y1={sy} x2={sx + (ex - sx) * 0.52} y2={sy + (ey - sy) * 0.52} w={armW + 9} fill={sleeveCol} />
              <Limb x1={ex} y1={ey} x2={wx} y2={wy} w={armW - 2} fill={far ? skinShadow : skin} />
            </g>
          ) : sleeve === 'wide' ? (
            <g>
              <Limb x1={sx} y1={sy} x2={ex} y2={ey} w={armW + 13} fill={sleeveCol} />
              <path d={`M${ex - 17} ${ey - 6} L${ex + 17} ${ey - 6} L${wx + 26} ${wy + 20} Q${wx} ${wy + 34} ${wx - 26} ${wy + 20}Z`}
                fill={far ? shade(cloth, -36) : clothDark} opacity={0.96} />
            </g>
          ) : (
            <g>
              <Limb x1={sx} y1={sy} x2={ex} y2={ey} w={armW + 7} fill={sleeveCol} />
              <Limb x1={ex} y1={ey} x2={wx} y2={wy} w={armW + 5} fill={sleeveCol} />
              <Limb x1={ex + (wx - ex) * 0.84} y1={ey + (wy - ey) * 0.84} x2={wx} y2={wy} w={armW + 7}
                fill={outfit === 'martial' || outfit === 'tech' ? trim : shade(cloth, -16)} opacity={0.85} />
            </g>
          )}
          {outfit === 'armor' && !far && (
            <circle cx={sx} cy={sy + 2} r={armW + 9} fill={mix(cloth, '#aab2be', 0.55)} stroke={trim} strokeWidth={2} />
          )}
          {hand}
        </g>
      );
    };

    /* 侧脸 */
    const faceSide = (
      <g>
        <path d={`M140 ${chin - 16} L142 ${shoulderY + 18} Q156 ${shoulderY + 28} 168 ${shoulderY + 16} L164 ${chin - 12} Q152 ${chin} 140 ${chin - 16}Z`}
          fill={skinShadow} />
        <path
          d={`M150 ${top - 2} C172 ${top + 2} 180 ${headCY - 26} 178 ${headCY - 10}` +
            ` C177 ${eyeY + 1} 185 ${eyeY + 8} 194 ${eyeY + 16} Q195 ${eyeY + 21} 185 ${eyeY + 24}` +
            ` Q189 ${mouthY - 7} 185 ${mouthY - 2} Q190 ${mouthY + 3} 184 ${mouthY + 7}` +
            ` Q187 ${chin - 9} 179 ${chin - 2} Q165 ${chin + 3} 154 ${chin - 11}` +
            ` C140 ${chin - 15} 128 ${chin - 20} 120 ${headCY + 16}` +
            ` C110 ${headCY - 8} 114 ${top + 20} 128 ${top + 6} Q139 ${top - 3} 150 ${top - 2}Z`}
          fill={`url(#${gid('skin')})`} />
        <ellipse cx={156} cy={mouthY - 13} rx={10} ry={5.6} fill={blushCol}
          opacity={clamp((female ? 0.1 : 0.03) + makeupK * 0.32 + expr.blushBoost, 0, 0.7)} />
        {/* 眉（单侧） */}
        <path d={`M${eyeX - 10} ${eyeY - 15 + expr.browY * (0.35 + exprK * 0.75) + expr.browTilt * (0.35 + exprK * 0.75)} Q${eyeX + 2} ${eyeY - 20 + expr.browY * 0.6} ${eyeX + 12} ${eyeY - 15 + expr.browY * 0.6}`}
          stroke={mix(hairCol, '#2a211c', 0.45)} strokeWidth={male ? 4.4 : 3.4} fill="none" strokeLinecap="round" />
        {/* 眼（单侧） */}
        {expr.happyEyes && exprK > 0.25 ? (
          <path d={`M${eyeX - 8} ${eyeY + 2} Q${eyeX + 1} ${eyeY - 7} ${eyeX + 10} ${eyeY + 1}`}
            stroke="#2a211c" strokeWidth={3.2} fill="none" strokeLinecap="round" />
        ) : (
          <g>
            {makeupK > 0.08 && !has(makeup.style || '', '素颜', '男士') && (
              <ellipse cx={eyeX + 1} cy={eyeY - 8} rx={9} ry={4.4} fill={shadowCol} opacity={makeupK * 0.5} />
            )}
            <path d={`M${eyeX - 8} ${eyeY} Q${eyeX + 2} ${eyeY - 7 * clamp(expr.eyeOpen, 0.2, 1.3)} ${eyeX + 11} ${eyeY - 1} Q${eyeX + 2} ${eyeY + 5 * clamp(expr.eyeOpen, 0.2, 1.3)} ${eyeX - 8} ${eyeY}Z`}
              fill="#fffaf4" />
            <circle cx={eyeX + 4} cy={eyeY} r={Math.min(4.4, 2 + expr.eyeOpen * 2.2)} fill={irisCol} />
            <circle cx={eyeX + 4} cy={eyeY} r={2} fill="#17100c" />
            <circle cx={eyeX + 5.6} cy={eyeY - 1.8} r={1.2} fill="#fff" />
            <path d={`M${eyeX - 8} ${eyeY} Q${eyeX + 2} ${eyeY - 8 * clamp(expr.eyeOpen, 0.2, 1.3)} ${eyeX + 11} ${eyeY - 1}`}
              stroke="#241a14" strokeWidth={female ? 3 : 2.4} fill="none" strokeLinecap="round" />
            {female && makeupK > 0.25 && (
              <path d={`M${eyeX + 11} ${eyeY - 1} l6 -3`} stroke="#241a14" strokeWidth={2.4} strokeLinecap="round" />
            )}
          </g>
        )}
        <circle cx={187} cy={eyeY + 21} r={1.7} fill={skinShadow} />
        {/* 嘴（侧面小曲线随表情） */}
        {expr.mouth === 'smallO' || expr.mouth === 'open' ? (
          <ellipse cx={184} cy={mouthY + 2} rx={3.6} ry={4 + exprK * 4} fill="#8a3b3b" stroke={lip} strokeWidth={1.8} />
        ) : expr.mouth === 'bigSmile' ? (
          <path d={`M176 ${mouthY - 2} Q186 ${mouthY + 3} 186 ${mouthY + 7} Q180 ${mouthY + 8} 176 ${mouthY + 4}Z`} fill="#7d3038" stroke={lip} strokeWidth={1.8} />
        ) : (
          <path d={`M175 ${mouthY + (expr.mouth === 'frown' || expr.mouth === 'asym' ? 4 : 1)} Q182 ${mouthY + (expr.mouth === 'smile' || expr.mouth === 'smirk' ? -2 - exprK * 2 : expr.mouth === 'frown' ? -3 : 1)} 186 ${mouthY + 1}`}
            stroke={lip} strokeWidth={female ? 3.2 : 2.5} fill="none" strokeLinecap="round" />
        )}
        {has(body.feature || '', '泪痣') && <circle cx={eyeX + 2} cy={eyeY + 13} r={2.2} fill="#3a2a22" />}
        {has(body.feature || '', '胡须', '胡子', '络腮', '胡茬') && (
          <path d={`M150 ${chin - 14} Q172 ${chin + 2} 182 ${chin - 6} Q186 ${mouthY + 12} 178 ${mouthY + 9} Q160 ${mouthY + 14} 150 ${chin - 14}Z`}
            fill={hairCol} opacity={0.88} />
        )}
        {expr.tear && <path d={`M${eyeX - 4} ${eyeY + 10} q-3.2 6.6 0 9.4 q3.2 -2.8 0 -9.4Z`} fill="#9fd4e8" />}
        {expr.sweat && <path d={`M188 ${top + 34} q-4.2 8 0 11.4 q4.2 -3.4 0 -11.4Z`} fill="#9fd4e8" />}
      </g>
    );

    /* 侧面发型：后层 + 头顶层 */
    const hairSideBack = (() => {
      switch (hairKind) {
        case 'buzz': case 'short': case 'sidePart': case 'slickBack': case 'fingerWave': case 'bun': case 'updo':
          return null;
        case 'highPony':
          return (
            <g>
              <path d={`M132 ${top + 2} Q88 ${top + 40} 92 ${headCY + 110} Q94 ${hairLenY - 60} 108 ${hairLenY - 24} Q122 ${hairLenY - 70} 120 ${headCY + 80} Q122 ${top + 44} 142 ${top + 16}Z`}
                fill={`url(#${gid('hair')})`} />
              <path d={`M118 ${top + 44} Q104 ${headCY + 90} 110 ${hairLenY - 80}`} stroke={hairLight} strokeWidth={2.2} fill="none" opacity={0.45} />
            </g>
          );
        case 'lowPony': case 'twinTail':
          return (
            <path d={`M124 ${headCY + 22} Q96 ${headCY + 90} 102 ${hairLenY - 40} Q106 ${hairLenY - 6} 120 ${hairLenY - 22} Q128 ${headCY + 100} 136 ${headCY + 40}Z`}
              fill={`url(#${gid('hair')})`} />
          );
        case 'braid': {
          const segs: ReactNode[] = [];
          for (let i = 0; i < 7; i++) {
            const y = headCY + 44 + i * 25;
            segs.push(<ellipse key={i} cx={116 + (i % 2 === 0 ? -4 : 4)} cy={y} rx={12 - i * 0.6} ry={14.5}
              fill={i % 2 ? shade(hairCol, 10) : hairCol} transform={`rotate(${i % 2 === 0 ? 22 : -22} 116 ${y})`} />);
          }
          return <g>{segs}<path d={`M112 ${headCY + 222} l6 20 l7 -19Z`} fill={hairCol} /></g>;
        }
        case 'curly': {
          const cs: ReactNode[] = [];
          const rows = Math.max(3, Math.round((hairLenY - headCY) / 34));
          for (let i = 0; i < rows; i++) {
            cs.push(<circle key={i} cx={112 - (i % 2) * 8} cy={headCY - 16 + i * 32} r={17} fill={i % 2 ? shade(hairCol, 8) : hairCol} />);
          }
          return <g>{cs}</g>;
        }
        case 'bob':
          return (
            <path d={`M172 ${top + 22} Q168 ${top - 10} 142 ${top - 9} Q108 ${top - 2} 106 ${headCY + 30} L110 ${chin + 26} Q140 ${chin + 38} 162 ${chin + 24} L164 ${headCY + 10} Q170 ${top + 40} 172 ${top + 22}Z`}
              fill={`url(#${gid('hair')})`} />
          );
        case 'wolf': {
          const by = Math.min(hairLenY, headCY + 126);
          return (
            <path d={`M174 ${top + 26} Q170 ${top - 10} 142 ${top - 9} Q106 ${top} 104 ${headCY + 40} L96 ${by - 30} L114 ${by - 42} L110 ${by} L128 ${by - 34} L134 ${by - 6} L142 ${headCY + 60} Q160 ${headCY + 6} 174 ${top + 26}Z`}
              fill={`url(#${gid('hair')})`} />
          );
        }
        case 'wavy': {
          let d = `M174 ${top + 28} Q170 ${top - 10} 142 ${top - 9} Q104 ${top} 102 ${headCY + 20}`;
          const bumps = 5;
          for (let i = 0; i < bumps; i++) {
            const y1 = headCY + 20 + ((hairLenY - headCY - 20) / bumps) * (i + 1);
            d += ` Q90 ${(headCY + 20 + y1) / 2 + i * 8} 106 ${y1}`;
          }
          d += ` Q132 ${hairLenY + 12} 146 ${hairLenY - 26} Q142 ${headCY + 70} 152 ${headCY + 8} Q166 ${top + 44} 174 ${top + 28}Z`;
          return (
            <g>
              <path d={d} fill={`url(#${gid('hair')})`} />
              <path d={`M122 ${headCY + 10} q-10 44 0 88 q8 40 -2 80`} stroke={hairLight} strokeWidth={2.2} fill="none" opacity={0.45} fillRule="evenodd" />
            </g>
          );
        }
        default: {
          /* longStraight / hime / medium */
          const by = hairLenY;
          return (
            <g>
              <path d={`M174 ${top + 28} Q170 ${top - 10} 142 ${top - 9} Q106 ${top} 104 ${headCY + 34} L110 ${by - 16} Q130 ${by + 10} 148 ${by - 24} Q144 ${headCY + 70} 152 ${headCY + 8} Q166 ${top + 44} 174 ${top + 28}Z`}
                fill={`url(#${gid('hair')})`} />
              <path d={`M122 ${headCY + 16} L126 ${by - 52}`} stroke={hairLight} strokeWidth={2.2} opacity={0.42} strokeLinecap="round" />
            </g>
          );
        }
      }
    })();

    const earExposed = ['buzz', 'short', 'sidePart', 'slickBack', 'fingerWave', 'bun', 'updo', 'highPony', 'lowPony', 'wolf'].includes(hairKind);
    const hairSideCap = (() => {
      const capBase = (hairline: string) =>
        `M176 ${top + 30} Q172 ${top - 11} 144 ${top - 10} Q110 ${top - 2} 108 ${headCY + 18} ${hairline}Z`;
      switch (hairKind) {
        case 'buzz':
          return <path d={capBase(`Q126 ${headCY - 8} 140 ${top + 16} Q162 ${top + 12} 176 ${top + 30}`)} fill={hairCol} opacity={0.94} />;
        case 'fingerWave':
          return (
            <g>
              <path d={capBase(`Q124 ${headCY + 2} 138 ${top + 24} Q160 ${top + 16} 176 ${top + 30}`)} fill={`url(#${gid('hair')})`} />
              <g stroke={hairLight} strokeWidth={2.2} fill="none" opacity={0.65} strokeLinecap="round">
                <path d={`M122 ${top + 22} q15 -9 30 0 q13 8 24 1`} />
                <path d={`M120 ${top + 35} q15 -9 30 0 q12 7 22 1`} />
              </g>
              <circle cx={126} cy={headCY + 18} r={6.5} fill={hairCol} />
            </g>
          );
        case 'slickBack':
          return (
            <g>
              <path d={capBase(`Q126 ${headCY - 4} 142 ${top + 15} Q164 ${top + 11} 176 ${top + 30}`)} fill={`url(#${gid('hair')})`} />
              <g stroke={hairLight} strokeWidth={2} fill="none" opacity={0.55} strokeLinecap="round">
                <path d={`M168 ${top + 24} Q146 ${top + 6} 124 ${top + 12}`} />
                <path d={`M162 ${top + 34} Q140 ${top + 18} 120 ${top + 26}`} />
              </g>
            </g>
          );
        case 'sidePart':
          return (
            <g>
              <path d={capBase(`Q124 ${headCY + 6} 136 ${top + 28} Q162 ${top + 20} 176 ${top + 34}`)} fill={`url(#${gid('hair')})`} />
              <path d={`M126 ${top + 16} Q150 ${top + 2} 172 ${top + 20}`} stroke={hairLight} strokeWidth={2.4} fill="none" opacity={0.6} strokeLinecap="round" />
            </g>
          );
        case 'short':
          return (
            <g>
              <path d={capBase(`L112 ${headCY + 30} L126 ${headCY + 12} Q140 ${top + 30} 162 ${top + 26} Q172 ${top + 28} 176 ${top + 34}`)}
                fill={`url(#${gid('hair')})`} />
              <path d={`M124 ${top + 18} Q148 ${top + 4} 170 ${top + 18}`} stroke={hairLight} strokeWidth={2.4} fill="none" opacity={0.55} strokeLinecap="round" />
            </g>
          );
        case 'bun':
          return (
            <g>
              <circle cx={116} cy={top + 8} r={17} fill={`url(#${gid('hair')})`} />
              <path d={capBase(`Q124 ${headCY} 140 ${top + 17} Q164 ${top + 13} 176 ${top + 30}`)} fill={`url(#${gid('hair')})`} />
              <path d={`M104 ${top} Q116 ${top - 10} 128 ${top}`} stroke={hairLight} strokeWidth={2.4} fill="none" opacity={0.55} />
            </g>
          );
        case 'updo':
          return (
            <g>
              <ellipse cx={118} cy={top + 14} rx={23} ry={19} fill={`url(#${gid('hair')})`} />
              <path d={capBase(`Q124 ${headCY} 140 ${top + 17} Q164 ${top + 13} 176 ${top + 30}`)} fill={`url(#${gid('hair')})`} />
              <path d={`M102 ${top + 8} Q118 ${top - 6} 134 ${top + 8} M106 ${top + 20} Q118 ${top + 8} 132 ${top + 20}`}
                stroke={hairLight} strokeWidth={2.2} fill="none" opacity={0.5} fillRule="evenodd" />
            </g>
          );
        case 'highPony': case 'lowPony': case 'twinTail': case 'braid':
          return (
            <g>
              <path d={capBase(`Q124 ${headCY + 2} 140 ${top + 18} Q164 ${top + 14} 176 ${top + 30}`)} fill={`url(#${gid('hair')})`} />
              <path d={`M126 ${top + 18} Q148 ${top + 4} 170 ${top + 18}`} stroke={hairLight} strokeWidth={2.4} fill="none" opacity={0.55} strokeLinecap="round" />
              {hairKind === 'highPony' && <circle cx={130} cy={top + 6} r={6} fill={trim} />}
              {hairKind === 'twinTail' && <circle cx={124} cy={headCY - 22} r={6} fill={trim} />}
            </g>
          );
        case 'curly': {
          const cs: ReactNode[] = [];
          for (let i = 0; i < 6; i++) {
            const x = 118 + i * 11;
            const y = top + 12 - Math.sin((i / 5) * Math.PI) * 10;
            cs.push(<circle key={i} cx={x} cy={y} r={14.5} fill={i % 2 ? shade(hairCol, 9) : hairCol} />);
          }
          return <g>{cs}</g>;
        }
        case 'hime':
          return (
            <g>
              <path d={`M176 ${top + 34} L162 ${top + 34} L162 ${chin + 42} L176 ${chin + 42}Z`} fill={hairCol} />
              <path d={capBase(`Q130 ${headCY - 6} 146 ${top + 22} Q166 ${top + 24} 176 ${top + 34}`)} fill={`url(#${gid('hair')})`} />
            </g>
          );
        case 'bob':
          return (
            <path d={`M176 ${top + 32} Q172 ${top - 11} 144 ${top - 10} Q110 ${top - 2} 108 ${headCY + 18} L112 ${chin + 24} Q138 ${chin + 34} 160 ${chin + 22} L162 ${headCY + 6} Q170 ${top + 44} 176 ${top + 32}Z`}
              fill={`url(#${gid('hair')})`} opacity={0.98} />
          );
        default:
          return (
            <g>
              <path d={capBase(`Q128 ${headCY + 4} 144 ${top + 22} Q166 ${top + 20} 176 ${top + 32}`)} fill={`url(#${gid('hair')})`} />
              <path d={`M168 ${top + 36} Q164 ${headCY + 70} 170 ${Math.min(hairLenY - 40, headCY + 176)}`}
                stroke={hairCol} strokeWidth={10} fill="none" strokeLinecap="round" opacity={0.95} />
              {streakCol && (
                <path d={`M160 ${top + 30} Q154 ${headCY + 80} 160 ${Math.min(hairLenY - 60, headCY + 170)}`}
                  stroke={streakCol} strokeWidth={5.4} fill="none" strokeLinecap="round" />
              )}
            </g>
          );
      }
    })();

    const accessoriesSide = (() => {
      const items: ReactNode[] = [];
      const sunglasses = has(accText, '墨镜', '太阳镜');
      if (sunglasses || has(accText, '眼镜')) {
        items.push(
          <g key="glasses">
            <rect x={eyeX - 9} y={eyeY - 11} width={24} height={23} rx={8}
              fill={sunglasses ? '#1d1d24' : '#cfe4ee'} opacity={sunglasses ? 0.94 : 0.32}
              stroke="#2a2521" strokeWidth={2.8} />
            <path d={`M${eyeX - 9} ${eyeY - 5} L140 ${eyeY - 3}`} stroke="#2a2521" strokeWidth={2.8} />
            {sunglasses && <path d={`M${eyeX - 3} ${eyeY + 6} l11 -13`} stroke="#ffffff" strokeWidth={3.2} opacity={0.4} strokeLinecap="round" />}
          </g>,
        );
      }
      if (has(accText, '耳环', '耳坠', '耳钉') && earExposed) {
        items.push(
          <g key="earring">
            <circle cx={140} cy={eyeY + 19} r={3.2} fill="#c9a45c" />
            {has(accText, '耳坠', '流苏') && <path d={`M140 ${eyeY + 22} l0 16`} stroke="#c9a45c" strokeWidth={2} />}
            {has(accText, '耳坠', '流苏') && <circle cx={140} cy={eyeY + 42} r={4.4} fill="#c9a45c" />}
          </g>,
        );
      }
      if (has(accText, '项链', '吊坠')) {
        items.push(
          <g key="necklace">
            <path d={`M150 ${shoulderY - 14} Q172 ${shoulderY + 16} 180 ${shoulderY + 30}`} stroke="#c9a45c" strokeWidth={2.4} fill="none" />
            <path d={`M180 ${shoulderY + 28} l6 9 l-6 9 l-6 -9Z`} fill="#c9a45c" />
          </g>,
        );
      }
      if (has(accText, '围巾')) {
        items.push(
          <g key="scarf">
            <path d={`M136 ${shoulderY - 10} Q158 ${shoulderY + 4} 178 ${shoulderY - 6} L176 ${shoulderY + 16} Q156 ${shoulderY + 26} 138 ${shoulderY + 14}Z`}
              fill={mix(cloth, '#a51f2d', 0.45)} />
            <path d={`M140 ${shoulderY + 14} q-12 52 -8 102 l22 0 q0 -54 4 -98Z`} fill={mix(cloth, '#a51f2d', 0.35)} />
          </g>,
        );
      }
      if (has(accText, '佩剑', '长剑', '宝剑', '剑')) {
        items.push(
          <g key="sword">
            <path d={`M138 ${hipY - 14} L96 ${hipY + 104} L110 ${hipY + 108} L148 ${hipY - 4}Z`} fill="#3a3f47" />
            <rect x={126} y={hipY - 26} width={30} height={8} rx={4} fill="#c9a45c" transform={`rotate(22 141 ${hipY - 22})`} />
            <path d={`M150 ${hipY - 28} l16 -16`} stroke="#4a3423" strokeWidth={8} strokeLinecap="round" />
            <circle cx={169} cy={hipY - 47} r={5.5} fill="#c9a45c" />
          </g>,
        );
      }
      if (has(accText, '扇子', '折扇', '团扇', '羽扇')) {
        items.push(
          <g key="fan">
            <path d={`M196 ${shoulderY + 70} L164 ${shoulderY + 22} A58 58 0 0 1 232 ${shoulderY + 34}Z`}
              fill="#f2e8d4" stroke="#c9a45c" strokeWidth={2.6} opacity={0.97} />
            <path d={`M196 ${shoulderY + 70} L188 ${shoulderY + 16} M196 ${shoulderY + 70} L214 ${shoulderY + 24}`}
              stroke="#b08a5e" strokeWidth={2} />
          </g>,
        );
      }
      if (has(accText, '发簪', '簪子', '步摇')) {
        items.push(
          <g key="hairpin">
            <path d={`M92 ${top + 24} L146 ${top - 2}`} stroke="#c9a45c" strokeWidth={4} strokeLinecap="round" />
            <circle cx={150} cy={top - 4} r={6.5} fill="#c0273a" stroke="#c9a45c" strokeWidth={2} />
          </g>,
        );
      }
      if (has(accText, '帽', '斗笠', '头盔')) {
        const hatCol = mix(cloth, '#8a6a42', has(accText, '斗笠', '草帽') ? 0.75 : 0.25);
        if (has(accText, '斗笠', '草帽')) {
          items.push(<path key="hat" d={`M92 ${top + 28} Q150 ${top - 30} 214 ${top + 28} Q152 ${top + 44} 92 ${top + 28}Z`} fill={hatCol} />);
        } else if (has(accText, '鸭舌', '棒球')) {
          items.push(
            <g key="hat">
              <path d={`M112 ${top + 24} Q114 ${top - 14} 148 ${top - 14} Q178 ${top - 12} 180 ${top + 24} Q146 ${top + 12} 112 ${top + 24}Z`} fill={hatCol} />
              <path d={`M168 ${top + 20} Q204 ${top + 26} 218 ${top + 34} Q192 ${top + 38} 168 ${top + 30}Z`} fill={shade(hatCol, -18)} />
            </g>,
          );
        } else if (has(accText, '贝雷')) {
          items.push(<ellipse key="hat" cx={146} cy={top + 10} rx={52} ry={16} fill={hatCol} transform={`rotate(-8 146 ${top + 10})`} />);
        } else if (has(accText, '头盔', '盔')) {
          items.push(
            <path key="hat" d={`M106 ${headCY + 18} Q102 ${top - 18} 146 ${top - 18} Q186 ${top - 14} 186 ${headCY + 6} L172 ${headCY + 6} Q172 ${top + 8} 146 ${top + 6} Q118 ${top + 8} 118 ${headCY + 18}Z`}
              fill={mix(cloth, '#9aa2ae', 0.55)} stroke={trim} strokeWidth={2} />,
          );
        } else {
          items.push(
            <g key="hat">
              <ellipse cx={148} cy={top + 22} rx={64} ry={10} fill={hatCol} />
              <path d={`M118 ${top + 22} L124 ${top - 24} Q148 ${top - 32} 172 ${top - 24} L178 ${top + 22} Q148 ${top + 30} 118 ${top + 22}Z`} fill={hatCol} />
              <path d={`M120 ${top + 11} Q148 ${top + 19} 176 ${top + 11} L177 ${top + 21} Q148 ${top + 29} 119 ${top + 21}Z`} fill={trim} />
            </g>,
          );
        }
      }
      return <g>{items}</g>;
    })();

    const cape = (has(accText, '披风', '斗篷') || has(costume.outfit || '', '披风')) && outfit !== 'robe';
    return (
      <g>
        {cape && (
          <path d={`M136 ${shoulderY + 10} Q84 ${hipY + 80} 66 ${ankleY + 18} Q118 ${ankleY + 34} 158 ${ankleY + 16} Q140 ${hipY + 60} 152 ${shoulderY + 24} Q144 ${shoulderY + 8} 136 ${shoulderY + 10}Z`}
            fill={shade(cloth, -30)} opacity={0.96} />
        )}
        {seated && (
          <g stroke="#5a4632" strokeWidth={6} strokeLinecap="round">
            <path d={`M104 ${hipY + 14} h104`} strokeWidth={9} />
            <path d={`M118 ${hipY + 18} L110 ${ankleY + 22} M192 ${hipY + 18} L200 ${ankleY + 22}`} />
          </g>
        )}
        {hairSideBack}
        {armSide(true)}
        {legs}
        {costumeSide}
        {faceSide}
        {hairSideCap}
        {earExposed && (
          <g>
            <ellipse cx={140} cy={eyeY + 10} rx={6.4} ry={9.6} fill={skin} />
            <ellipse cx={141} cy={eyeY + 10} rx={2.9} ry={5.2} fill={skinShadow} opacity={0.75} />
          </g>
        )}
        {armSide(false)}
        {accessoriesSide}
        {cyber && (
          <path d={`M196 ${shoulderY + 40} Q198 ${hipY + 60} 182 ${ankleY - 8}`}
            stroke="#57e6ff" strokeWidth={2.6} fill="none" opacity={0.75} strokeLinecap="round" />
        )}
      </g>
    );
  }

  /* ------------------------------------------------------------------ */
  /* 背面：后脑头发覆盖、无五官、背部服装线条                            */
  /* ------------------------------------------------------------------ */
  function renderBack() {
    const top = headCY - headRY - 8;
    const seated = pose === 'seated';
    const clothFill = `url(#${gid('cloth')})`;
    const torsoB = (hemHalf: number, hemY: number, fill: string) => (
      <path d={`M${CX - shoulderHalf} ${shoulderY + 7} Q${CX - shoulderHalf - 5} ${waistY - 34} ${CX - waistHalf} ${waistY} Q${CX - hipHalf - 2} ${(waistY + hemY) / 2} ${CX - hemHalf} ${hemY} Q${CX} ${hemY + 13} ${CX + hemHalf} ${hemY} Q${CX + hipHalf + 2} ${(waistY + hemY) / 2} ${CX + waistHalf} ${waistY} Q${CX + shoulderHalf + 5} ${waistY - 34} ${CX + shoulderHalf} ${shoulderY + 7} Q${CX} ${shoulderY - 13} ${CX - shoulderHalf} ${shoulderY + 7}Z`} fill={fill} />
    );
    const skirtB = (hemHalf: number, hemY: number) => (
      <path d={`M${CX - waistHalf - 3} ${waistY - 4} Q${CX - hemHalf} ${(waistY + hemY) / 2} ${CX - hemHalf} ${hemY} Q${CX} ${hemY + 15} ${CX + hemHalf} ${hemY} Q${CX + hemHalf} ${(waistY + hemY) / 2} ${CX + waistHalf + 3} ${waistY - 4} Q${CX} ${waistY + 9} ${CX - waistHalf - 3} ${waistY - 4}Z`} fill={clothFill} />
    );
    const beltB = (y: number, col: string, bow = false) => (
      <g>
        <path d={`M${CX - waistHalf - 5} ${y} Q${CX} ${y + 8} ${CX + waistHalf + 5} ${y} L${CX + waistHalf + 4} ${y + 13} Q${CX} ${y + 21} ${CX - waistHalf - 4} ${y + 13}Z`} fill={col} />
        {bow && <g fill={trim}><path d={`M${CX} ${y + 7} l-17 -9 l2 17Z M${CX} ${y + 7} l17 -9 l-2 17Z`} /><circle cx={CX} cy={y + 7} r={4.4} />
          <path d={`M${CX - 6} ${y + 12} q-4 26 -10 42 l11 2 q4 -20 5 -40Z M${CX + 6} ${y + 12} q4 26 10 42 l-11 2 q-4 -20 -5 -40Z`} /></g>}
      </g>
    );
    const seam = (y2: number) => <path d={`M${CX} ${shoulderY + 18} L${CX} ${y2}`} stroke={clothDark} strokeWidth={2.4} opacity={0.65} strokeDasharray="6 4" />;

    const costumeBack = (() => {
      switch (outfit) {
        case 'qipao': {
          const hemY = seated ? kneeY + 26 : 434;
          return <g>{torsoB(hipHalf + 5, hemY, clothFill)}{seam(hemY - 8)}
            <path d={`M${CX - neckW - 6} ${shoulderY + 4} Q${CX} ${shoulderY - 8} ${CX + neckW + 6} ${shoulderY + 4} L${CX + neckW + 5} ${shoulderY + 16} Q${CX} ${shoulderY + 7} ${CX - neckW - 5} ${shoulderY + 16}Z`} fill={clothDark} stroke={trim} strokeWidth={1.8} />
            <path d={`M${CX - hipHalf - 3} ${hemY - 3} Q${CX} ${hemY + 10} ${CX + hipHalf + 3} ${hemY - 3}`} stroke={trim} strokeWidth={3} fill="none" /></g>;
        }
        case 'hanfu': case 'robe': {
          const hemY = seated ? ankleY - 6 : outfit === 'robe' ? 512 : 508;
          return <g>{skirtB(seated ? 86 : 78, hemY)}{torsoB(hipHalf + 10, waistY + 32, clothFill)}
            {outfit === 'robe'
              ? <path d={`M${CX - 30} ${shoulderY + 14} Q${CX} ${shoulderY - 20} ${CX + 30} ${shoulderY + 14} Q${CX} ${shoulderY + 52} ${CX - 30} ${shoulderY + 14}Z`} fill={clothDark} />
              : <path d={`M${CX - 24} ${shoulderY + 8} Q${CX} ${shoulderY + 26} ${CX + 24} ${shoulderY + 8} L${CX + 20} ${shoulderY + 24} Q${CX} ${shoulderY + 40} ${CX - 20} ${shoulderY + 24}Z`} fill="#f2ede0" opacity={0.9} />}
            {beltB(waistY - 4, shade(cloth, -22), true)}
            <path d={`M${CX - 70} ${hemY - 8} Q${CX} ${hemY + 8} ${CX + 70} ${hemY - 8}`} stroke={trim} strokeWidth={3.2} fill="none" opacity={0.9} /></g>;
        }
        case 'gown': case 'dress': {
          const hemY = outfit === 'gown' ? 524 : seated ? kneeY + 30 : 390;
          const hemHalf = outfit === 'gown' ? 88 : 81;
          return <g>{skirtB(hemHalf, hemY)}
            <path d={`M${CX - waistHalf - 7} ${shoulderY + 40} Q${CX} ${shoulderY + 58} ${CX + waistHalf + 7} ${shoulderY + 40} Q${CX + waistHalf + 3} ${waistY} ${CX + waistHalf} ${waistY + 6} L${CX - waistHalf} ${waistY + 6} Q${CX - waistHalf - 3} ${waistY} ${CX - waistHalf - 7} ${shoulderY + 40}Z`} fill={clothFill} />
            <path d={`M${CX - waistHalf - 7} ${shoulderY + 40} Q${CX} ${shoulderY + 58} ${CX + waistHalf + 7} ${shoulderY + 40}`} stroke={trim} strokeWidth={3} fill="none" />
            {seam(waistY)}{beltB(waistY - 8, shade(cloth, -20), true)}</g>;
        }
        case 'armor':
          return <g>{torsoB(hipHalf + 9, waistY + 26, `url(#${gid('metal')})`)}
            <path d={`M${CX - waistHalf - 4} ${shoulderY + 30} Q${CX} ${shoulderY + 48} ${CX + waistHalf + 4} ${shoulderY + 30} M${CX} ${shoulderY + 20} L${CX} ${waistY + 18}`} stroke={trim} strokeWidth={2.8} fill="none" opacity={0.8} />
            <circle cx={CX} cy={shoulderY + 62} r={12} fill="none" stroke={trim} strokeWidth={3} />
            {beltB(waistY + 8, '#4a3423')}
            {[0, 1, 2].map((i) => <path key={i} d={`M${CX - hipHalf - 12 - i * 5} ${waistY + 26 + i * 17} Q${CX} ${waistY + 40 + i * 17} ${CX + hipHalf + 12 + i * 5} ${waistY + 26 + i * 17} L${CX + hipHalf + 7 + i * 5} ${waistY + 46 + i * 17} q-14 9 -28 0 q-14 9 -28 0 q-14 9 -28 0 L${CX - hipHalf - 7 - i * 5} ${waistY + 46 + i * 17}Z`} fill={mix(cloth, '#8f97a3', 0.42 - i * 0.09)} stroke={trim} strokeWidth={1.4} />)}</g>;
        case 'trench': {
          const hemY = seated ? kneeY + 40 : 426;
          return <g>{torsoB(hipHalf + 24, hemY, clothFill)}
            <path d={`M${CX - shoulderHalf + 4} ${shoulderY + 34} Q${CX} ${shoulderY + 52} ${CX + shoulderHalf - 4} ${shoulderY + 34} L${CX + shoulderHalf - 8} ${shoulderY + 66} Q${CX} ${shoulderY + 82} ${CX - shoulderHalf + 8} ${shoulderY + 66}Z`} fill={clothDark} opacity={0.75} />
            {seam(hemY - 30)}{beltB(waistY - 2, shade(cloth, -24))}
            <path d={`M${CX} ${hemY - 44} L${CX} ${hemY - 4}`} stroke={clothDark} strokeWidth={3.4} /></g>;
        }
        case 'swim':
          return female ? <g>{torsoB(hipHalf + 1, hipY + 16, skin)}
            <path d={`M${CX - waistHalf - 4} ${waistY - 16} Q${CX} ${waistY - 2} ${CX + waistHalf + 4} ${waistY - 16} Q${CX + hipHalf} ${hipY + 8} ${CX + 16} ${hipY + 28} Q${CX} ${hipY + 32} ${CX - 16} ${hipY + 28} Q${CX - hipHalf} ${hipY + 8} ${CX - waistHalf - 4} ${waistY - 16}Z`} fill={clothFill} />
            <path d={`M${CX - 20} ${shoulderY + 8} L${CX + 14} ${waistY - 20} M${CX + 20} ${shoulderY + 8} L${CX - 14} ${waistY - 20}`} stroke={cloth} strokeWidth={7} strokeLinecap="round" /></g>
            : <g>{torsoB(hipHalf + 1, hipY + 4, skin)}
              <path d={`M${CX} ${shoulderY + 24} L${CX} ${waistY + 16}`} stroke={skinShadow} strokeWidth={2.4} opacity={0.7} />
              <path d={`M${CX - hipHalf - 3} ${hipY - 8} Q${CX} ${hipY + 3} ${CX + hipHalf + 3} ${hipY - 8} L${CX + hipHalf - 2} ${hipY + 48} Q${CX} ${hipY + 38} ${CX - hipHalf + 2} ${hipY + 48}Z`} fill={clothFill} /></g>;
        case 'sport':
          return <g>{lower === 'shorts' && <path d={`M${CX - hipHalf - 5} ${hipY - 10} Q${CX} ${hipY + 2} ${CX + hipHalf + 5} ${hipY - 10} L${CX + hipHalf} ${hipY + 58} Q${CX} ${hipY + 46} ${CX - hipHalf} ${hipY + 58}Z`} fill={shade(cloth, -24)} />}
            {torsoB(hipHalf + 5, hipY + 8, clothFill)}
            <text x={CX} y={waistY + 6} textAnchor="middle" fontSize={44} fontWeight={800} fill={clothIsLight ? shade(cloth, -40) : '#ffffff'} opacity={0.92}>7</text></g>;
        case 'school':
          return <g>{female && skirtB(72, seated ? kneeY + 28 : 364)}{torsoB(hipHalf + 6, hipY + 40, clothFill)}{seam(hipY + 34)}</g>;
        case 'tech':
          return <g>{torsoB(hipHalf + 8, hipY + 34, clothFill)}
            <path d={`M${CX} ${shoulderY + 22} L${CX} ${hipY + 24}`} stroke="#57e6ff" strokeWidth={3} opacity={0.9} />
            <path d={`M${CX - waistHalf - 6} ${shoulderY + 56} Q${CX} ${shoulderY + 70} ${CX + waistHalf + 6} ${shoulderY + 56}`} stroke="#57e6ff" strokeWidth={2.4} fill="none" opacity={0.85} />
            {beltB(waistY + 20, shade(cloth, -28))}</g>;
        case 'casual':
          return <g>{has(costume.outfit || '', '卫衣') && <path d={`M${CX - 30} ${shoulderY + 16} Q${CX} ${shoulderY - 16} ${CX + 30} ${shoulderY + 16} Q${CX} ${shoulderY + 50} ${CX - 30} ${shoulderY + 16}Z`} fill={clothDark} />}
            {torsoB(hipHalf + 7, hipY + 24, clothFill)}{seam(hipY + 16)}</g>;
        default: {
          const hemY = hipY + (outfit === 'leather' ? 22 : outfit === 'knit' ? 38 : outfit === 'martial' ? 42 : 40);
          return <g>{lower === 'skirt' && skirtB(76, seated ? kneeY + 28 : 378)}
            {torsoB(hipHalf + 6, lower === 'skirt' ? waistY + 16 : hemY, clothFill)}{seam(hemY - 8)}
            {(outfit === 'martial' || lower !== 'skirt') && beltB(waistY + (outfit === 'martial' ? 2 : -4), shade(cloth, -24), outfit === 'martial')}</g>;
        }
      }
    })();

    /* 背面手臂：交叉/行礼等前臂在身前，背面只露上臂与肘 */
    const joints = armJoints(false);
    const armBack = (j: Joints, side: 1 | -1) => {
      const hideForearm = ['crossed', 'greeting', 'chinRest', 'glassesTouch'].includes(pose);
      const sleeveCol = outfit === 'armor' ? mix(cloth, '#9aa2ae', 0.5) : cloth;
      return (
        <g key={side}>
          {sleeve === 'none' || sleeve === 'short' ? (
            <g>
              <Limb x1={j.sx} y1={j.sy} x2={j.ex} y2={j.ey} w={armW} fill={skin} />
              {sleeve === 'short' && <Limb x1={j.sx} y1={j.sy} x2={j.sx + (j.ex - j.sx) * 0.52} y2={j.sy + (j.ey - j.sy) * 0.52} w={armW + 9} fill={sleeveCol} />}
              {!hideForearm && <Limb x1={j.ex} y1={j.ey} x2={j.wx} y2={j.wy} w={armW - 2} fill={skin} />}
            </g>
          ) : sleeve === 'wide' ? (
            <g>
              <Limb x1={j.sx} y1={j.sy} x2={j.ex} y2={j.ey} w={armW + 13} fill={sleeveCol} />
              {!hideForearm && <path d={`M${j.ex - 17} ${j.ey - 6} L${j.ex + 17} ${j.ey - 6} L${j.wx + 27} ${j.wy + 20} Q${j.wx} ${j.wy + 34} ${j.wx - 27} ${j.wy + 20}Z`} fill={clothDark} opacity={0.96} />}
            </g>
          ) : (
            <g>
              <Limb x1={j.sx} y1={j.sy} x2={j.ex} y2={j.ey} w={armW + 7} fill={sleeveCol} />
              {!hideForearm && <Limb x1={j.ex} y1={j.ey} x2={j.wx} y2={j.wy} w={armW + 5} fill={sleeveCol} />}
            </g>
          )}
          {outfit === 'armor' && <circle cx={j.sx} cy={j.sy + 2} r={armW + 9} fill={mix(cloth, '#aab2be', 0.55)} stroke={trim} strokeWidth={2} />}
          {hideForearm
            ? <circle cx={j.ex} cy={j.ey} r={armW * 0.52} fill={sleeve === 'none' ? skin : sleeveCol} />
            : <ellipse cx={j.wx} cy={j.wy + 7} rx={7.6} ry={11.5} fill={skin} stroke={skinShadow} strokeWidth={1.1} />}
        </g>
      );
    };

    /* 背面腿 + 鞋跟 */
    const lc = legCoords(false);
    const legBack = (hip: readonly [number, number], knee: readonly [number, number], ank: readonly [number, number], dir: 1 | -1) => (
      <g key={dir}>
        {lower === 'pants' || outfit === 'armor' ? (
          <g>
            <Limb x1={hip[0]} y1={hip[1] - 6} x2={knee[0]} y2={knee[1]} w={legW + 7} fill={pantsCol} />
            <Limb x1={knee[0]} y1={knee[1]} x2={ank[0]} y2={ank[1]} w={legW + 3} fill={outfit === 'armor' ? mix(cloth, '#9aa2ae', 0.55) : pantsCol} />
          </g>
        ) : (
          <g>
            <Limb x1={hip[0]} y1={hip[1] - 4} x2={knee[0]} y2={knee[1]} w={legW} fill={skin} />
            <Limb x1={knee[0]} y1={knee[1]} x2={ank[0]} y2={ank[1]} w={legW - 5} fill={skin} />
            {outfit === 'school' && <Limb x1={knee[0] + (ank[0] - knee[0]) * 0.36} y1={knee[1] + (ank[1] - knee[1]) * 0.36} x2={ank[0]} y2={ank[1]} w={legW - 3} fill="#f2efe8" />}
          </g>
        )}
        {shoeKind === 'boot' && <path d={`M${ank[0] - 12} ${ankleY - 36} L${ank[0] + 12} ${ankleY - 36} L${ank[0] + 11} ${ankleY + 10} L${ank[0] - 11} ${ankleY + 10}Z`} fill={shoeCol} />}
        <path d={`M${ank[0] - 12} ${ankleY + 2} Q${ank[0]} ${ankleY - 3} ${ank[0] + 12} ${ankleY + 2} L${ank[0] + 11} ${ankleY + 17} Q${ank[0]} ${ankleY + 21} ${ank[0] - 11} ${ankleY + 17}Z`} fill={shoeCol} />
        {shoeKind === 'heel' && <path d={`M${ank[0] - 5} ${ankleY + 17} L${ank[0] + 5} ${ankleY + 17} L${ank[0] + 3} ${ankleY + 30} L${ank[0] - 3} ${ankleY + 30}Z`} fill={shade(shoeCol, -12)} />}
        {shoeKind === 'sneaker' && <path d={`M${ank[0] - 12} ${ankleY + 14} L${ank[0] + 12} ${ankleY + 14}`} stroke={cloth} strokeWidth={4} />}
      </g>
    );

    /* 后脑头发（无五官，头发覆盖） */
    const hairBackView = (() => {
      const strand = (d: string, o = 0.42) => <path d={d} stroke={hairLight} strokeWidth={2.2} fill="none" opacity={o} strokeLinecap="round" />;
      const panel = (w: number, by: number) => (
        <g>
          <path d={`M${CX - w} ${headCY - 24} Q${CX - w - 4} ${top + 2} ${CX} ${top} Q${CX + w + 4} ${top + 2} ${CX + w} ${headCY - 24} L${CX + w - 5} ${by - 14} Q${CX} ${by + 12} ${CX - w + 5} ${by - 14}Z`} fill={`url(#${gid('hair')})`} />
          {strand(`M${CX - w + 15} ${headCY} L${CX - w + 18} ${by - 44}`)}
          {strand(`M${CX + w - 15} ${headCY} L${CX + w - 18} ${by - 44}`)}
          {strand(`M${CX} ${top + 16} L${CX - 3} ${by - 64}`, 0.3)}
          {streakCol && <path d={`M${CX - w + 24} ${headCY - 10} L${CX - w + 27} ${Math.min(by - 40, headCY + 180)}`} stroke={streakCol} strokeWidth={6} strokeLinecap="round" opacity={0.9} />}
        </g>
      );
      switch (hairKind) {
        case 'buzz':
          return <path d={`M${CX - headRX - 3} ${headCY + 14} Q${CX - headRX - 6} ${top} ${CX} ${top} Q${CX + headRX + 6} ${top} ${CX + headRX + 3} ${headCY + 14} Q${CX} ${headCY + 26} ${CX - headRX - 3} ${headCY + 14}Z`} fill={hairCol} opacity={0.94} />;
        case 'short': case 'sidePart': case 'slickBack': case 'fingerWave': {
          const by = headCY + headRY - 6;
          return <g>{panel(headRX + 6, by)}
            {hairKind === 'fingerWave' && <g stroke={hairLight} strokeWidth={2.2} fill="none" opacity={0.6}><path d={`M${CX - 30} ${top + 26} q15 -9 30 0 q15 9 30 0`} /><path d={`M${CX - 28} ${top + 40} q14 -8 28 0 q14 8 28 0`} /></g>}
            {hairKind === 'slickBack' && <g stroke={hairLight} strokeWidth={2} fill="none" opacity={0.5}><path d={`M${CX - 18} ${top + 14} Q${CX - 22} ${headCY + 20} ${CX - 16} ${by - 8}`} /><path d={`M${CX + 18} ${top + 14} Q${CX + 22} ${headCY + 20} ${CX + 16} ${by - 8}`} /></g>}</g>;
        }
        case 'bun': case 'updo':
          return <g>{panel(headRX + 5, headCY + headRY - 2)}
            {hairKind === 'bun'
              ? <circle cx={CX} cy={top + 4} r={18} fill={`url(#${gid('hair')})`} />
              : <ellipse cx={CX} cy={top + 10} rx={25} ry={20} fill={`url(#${gid('hair')})`} />}
            {strand(`M${CX - 14} ${top + 2} Q${CX} ${top - 10} ${CX + 14} ${top + 2}`, 0.55)}</g>;
        case 'highPony': case 'lowPony': {
          const startY = hairKind === 'highPony' ? top + 8 : headCY + 34;
          return <g>{panel(headRX + 5, headCY + headRY + 6)}
            <path d={`M${CX - 13} ${startY} Q${CX - 20} ${(startY + hairLenY) / 2} ${CX - 9} ${hairLenY - 22} Q${CX} ${hairLenY + 8} ${CX + 10} ${hairLenY - 22} Q${CX + 20} ${(startY + hairLenY) / 2} ${CX + 13} ${startY} Q${CX} ${startY - 12} ${CX - 13} ${startY}Z`} fill={`url(#${gid('hair')})`} />
            {strand(`M${CX - 5} ${startY + 26} L${CX - 3} ${hairLenY - 60}`)}
            <circle cx={CX} cy={startY + 2} r={7} fill={trim} /></g>;
        }
        case 'twinTail':
          return <g>{panel(headRX + 5, headCY + headRY + 4)}
            {[-1, 1].map((dir) => <g key={dir}>
              <path d={`M${CX + dir * (headRX - 4)} ${headCY - 28} Q${CX + dir * (headRX + 30)} ${headCY + 42} ${CX + dir * (headRX + 21)} ${hairLenY - 26} Q${CX + dir * (headRX + 6)} ${hairLenY} ${CX + dir * (headRX - 6)} ${hairLenY - 34} Q${CX + dir * (headRX - 10)} ${headCY + 44} ${CX + dir * (headRX - 14)} ${headCY - 14}Z`} fill={`url(#${gid('hair')})`} />
              <circle cx={CX + dir * (headRX - 6)} cy={headCY - 26} r={6.5} fill={trim} /></g>)}</g>;
        case 'braid': {
          const segs: ReactNode[] = [];
          for (let i = 0; i < 8; i++) {
            const y = headCY + 30 + i * 25;
            segs.push(<ellipse key={i} cx={CX + (i % 2 === 0 ? -6 : 6)} cy={y} rx={14 - i * 0.7} ry={15.5} fill={i % 2 ? shade(hairCol, 10) : hairCol} transform={`rotate(${i % 2 === 0 ? 24 : -24} ${CX} ${y})`} />);
          }
          return <g>{panel(headRX + 6, headCY + headRY + 8)}{segs}
            <rect x={CX - 10} y={headCY + 222} width={20} height={8} rx={4} fill={trim} />
            <path d={`M${CX - 4} ${headCY + 230} l4 20 l5 -20Z`} fill={hairCol} /></g>;
        }
        case 'curly': {
          const cs: ReactNode[] = [];
          const rows = Math.max(3, Math.round((hairLenY - headCY) / 32));
          for (let i = 0; i < rows; i++) {
            const y = headCY - 30 + i * 31;
            const spread = headRX + 10 - Math.max(0, i - 4) * 3;
            cs.push(<circle key={`a${i}`} cx={CX - spread} cy={y} r={17} fill={hairCol} />);
            cs.push(<circle key={`b${i}`} cx={CX} cy={y - 6} r={17} fill={shade(hairCol, 7)} />);
            cs.push(<circle key={`c${i}`} cx={CX + spread} cy={y} r={17} fill={hairCol} />);
          }
          return <g>{cs}</g>;
        }
        case 'bob':
          return panel(headRX + 10, headCY + headRY + 28);
        case 'wolf': {
          const by = Math.min(hairLenY, headCY + 130);
          const spikes: string[] = [];
          for (let i = 0; i <= 6; i++) spikes.push(`L${CX - headRX - 13 + ((headRX + 13) * 2 / 6) * i} ${by - (i % 2 === 0 ? 0 : 24)}`);
          return <path d={`M${CX - headRX - 13} ${headCY - 20} Q${CX - headRX - 15} ${top} ${CX} ${top} Q${CX + headRX + 15} ${top} ${CX + headRX + 13} ${headCY - 20} ${spikes.reverse().join(' ')}Z`} fill={`url(#${gid('hair')})`} />;
        }
        case 'wavy': {
          const w = headRX + 22;
          let left = `M${CX - w} ${headCY - 28}`;
          let right = '';
          for (let i = 0; i < 6; i++) {
            const y0 = headCY - 28 + ((hairLenY - headCY + 28) / 6) * i;
            const y1 = headCY - 28 + ((hairLenY - headCY + 28) / 6) * (i + 1);
            left += ` Q${CX - w - 11} ${(y0 + y1) / 2} ${CX - w + 3} ${y1}`;
            right = ` Q${CX + w + 11} ${(y0 + y1) / 2} ${CX + w - 3} ${y0}` + right;
          }
          return <g><path d={`${left} Q${CX} ${hairLenY + 16} ${CX + w - 3} ${hairLenY}${right} Q${CX + w - 6} ${top} ${CX} ${top} Q${CX - w + 6} ${top} ${CX - w} ${headCY - 28}Z`} fill={`url(#${gid('hair')})`} />
            {strand(`M${CX - w + 16} ${headCY} q-9 44 2 88 q9 44 -2 88`, 0.45)}
            {strand(`M${CX + w - 16} ${headCY} q9 44 -2 88 q-9 44 2 88`, 0.45)}</g>;
        }
        default:
          return panel(headRX + (hairKind === 'medium' ? 15 : 18), hairLenY);
      }
    })();

    const cape = (has(accText, '披风', '斗篷') || has(costume.outfit || '', '披风')) && outfit !== 'robe';
    const earPeek = ['buzz', 'short', 'sidePart', 'slickBack', 'fingerWave', 'bun', 'updo', 'highPony', 'lowPony'].includes(hairKind);
    return (
      <g>
        {seated && (
          <g stroke="#5a4632" strokeWidth={6} strokeLinecap="round">
            <path d={`M${CX - 58} ${hipY + 14} h116`} strokeWidth={9} />
            <path d={`M${CX - 46} ${hipY + 18} L${CX - 54} ${ankleY + 22} M${CX + 46} ${hipY + 18} L${CX + 54} ${ankleY + 22}`} />
          </g>
        )}
        {legBack(lc.hipL, lc.kneeL, lc.ankL, -1)}
        {legBack(lc.hipR, lc.kneeR, lc.ankR, 1)}
        <path d={`M${CX - neckW} ${headCY + headRY - 16} L${CX - neckW} ${shoulderY + 16} Q${CX} ${shoulderY + 26} ${CX + neckW} ${shoulderY + 16} L${CX + neckW} ${headCY + headRY - 16}Z`} fill={skinShadow} />
        {costumeBack}
        {cape && (
          <g>
            <path d={`M${CX - shoulderHalf - 6} ${shoulderY + 10} Q${CX - shoulderHalf - 30} ${hipY + 90} ${CX - 68} ${ankleY + 18} Q${CX} ${ankleY + 36} ${CX + 68} ${ankleY + 18} Q${CX + shoulderHalf + 30} ${hipY + 90} ${CX + shoulderHalf + 6} ${shoulderY + 10} Q${CX} ${shoulderY + 36} ${CX - shoulderHalf - 6} ${shoulderY + 10}Z`} fill={shade(cloth, -26)} />
            <circle cx={CX} cy={shoulderY + 86} r={17} fill="none" stroke={trim} strokeWidth={3} opacity={0.9} />
            <path d={`M${CX} ${shoulderY + 74} l4 8 l9 1.4 l-6.4 6.2 l1.4 9 l-8 -4.2 l-8 4.2 l1.4 -9 l-6.4 -6.2 l9 -1.4Z`} fill={trim} opacity={0.9} />
          </g>
        )}
        {armBack(joints.L, -1)}
        {armBack(joints.R, 1)}
        {earPeek && <g fill={skin}><ellipse cx={CX - headRX - 2} cy={headCY + 10} rx={6.4} ry={10} /><ellipse cx={CX + headRX + 2} cy={headCY + 10} rx={6.4} ry={10} /></g>}
        {hairBackView}
        {has(accText, '耳环', '耳坠') && earPeek && (
          <g fill="#c9a45c"><circle cx={CX - headRX - 2} cy={headCY + 24} r={3.4} /><circle cx={CX + headRX + 2} cy={headCY + 24} r={3.4} /></g>
        )}
        {has(accText, '围巾') && (
          <g>
            <path d={`M${CX - neckW - 13} ${shoulderY - 8} Q${CX} ${shoulderY + 8} ${CX + neckW + 13} ${shoulderY - 8} L${CX + neckW + 11} ${shoulderY + 14} Q${CX} ${shoulderY + 28} ${CX - neckW - 11} ${shoulderY + 14}Z`} fill={mix(cloth, '#a51f2d', 0.45)} />
            <path d={`M${CX - 20} ${shoulderY + 16} q-8 56 -4 108 l24 0 q0 -56 4 -104Z`} fill={mix(cloth, '#a51f2d', 0.35)} />
          </g>
        )}
        {has(accText, '佩剑', '长剑', '宝剑', '剑') && (
          <g>
            <path d={`M${CX + 34} ${shoulderY + 26} L${CX - 52} ${hipY + 96} L${CX - 38} ${hipY + 102} L${CX + 44} ${shoulderY + 38}Z`} fill="#3a3f47" />
            <path d={`M${CX + 38} ${shoulderY + 14} l18 -20`} stroke="#4a3423" strokeWidth={8} strokeLinecap="round" />
            <rect x={CX + 22} y={shoulderY + 16} width={30} height={8} rx={4} fill="#c9a45c" transform={`rotate(-42 ${CX + 37} ${shoulderY + 20})`} />
            <circle cx={CX + 59} cy={shoulderY - 9} r={5.5} fill="#c9a45c" />
          </g>
        )}
        {has(accText, '手提包', '挎包', '背包', '包包') && (
          <g>
            <path d={`M${CX - shoulderHalf + 8} ${shoulderY + 16} L${CX + hipHalf + 16} ${hipY + 30}`} stroke="#4a3423" strokeWidth={6} />
            <path d={`M${CX + hipHalf - 2} ${hipY + 28} h46 l-5 52 h-36Z`} fill={mix(cloth, '#6b4630', 0.4)} />
            <circle cx={CX + hipHalf + 21} cy={hipY + 52} r={5} fill="#c9a45c" />
          </g>
        )}
        {has(accText, '发簪', '簪子', '步摇') && (
          <g>
            <path d={`M${CX - 32} ${top + 16} L${CX + 34} ${top - 6}`} stroke="#c9a45c" strokeWidth={4} strokeLinecap="round" />
            <circle cx={CX + 37} cy={top - 8} r={6.5} fill="#c0273a" stroke="#c9a45c" strokeWidth={2} />
          </g>
        )}
        {has(accText, '帽', '斗笠', '头盔') && (
          has(accText, '斗笠', '草帽')
            ? <path d={`M${CX - headRX - 42} ${top + 26} Q${CX} ${top - 28} ${CX + headRX + 42} ${top + 26} Q${CX} ${top + 42} ${CX - headRX - 42} ${top + 26}Z`} fill={mix(cloth, '#8a6a42', 0.75)} />
            : has(accText, '贝雷')
              ? <ellipse cx={CX + 7} cy={top + 12} rx={headRX + 13} ry={17} fill={mix(cloth, '#8a6a42', 0.25)} transform={`rotate(-9 ${CX + 7} ${top + 12})`} />
              : <g><ellipse cx={CX} cy={top + 24} rx={headRX + 24} ry={10} fill={mix(cloth, '#8a6a42', 0.25)} />
                  <path d={`M${CX - headRX + 3} ${top + 24} L${CX - headRX + 9} ${top - 20} Q${CX} ${top - 28} ${CX + headRX - 9} ${top - 20} L${CX + headRX - 3} ${top + 24} Q${CX} ${top + 32} ${CX - headRX + 3} ${top + 24}Z`} fill={mix(cloth, '#8a6a42', 0.25)} /></g>
        )}
      </g>
    );
  }

  const viewLabel = view === 'front' ? '正面' : view === 'side' ? '侧面' : view === 'back' ? '背面' : '四分之三侧面';
  const leanDeg = pose === 'lean' ? (view === 'back' ? 3.2 : -3.2) : 0;
  return (
    <svg viewBox="0 0 300 560" width={(height * 300) / 560} height={height}
      role="img" aria-label={`${c.name || '角色'}${viewLabel}定妆示意`} style={{ display: 'block' }}>
      <defs>
        <linearGradient id={gid('skin')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shade(skin, 7)} /><stop offset="100%" stopColor={shade(skin, -7)} />
        </linearGradient>
        <linearGradient id={gid('hair')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shade(hairCol, luminance(hairCol) > 0.6 ? -6 : 16)} />
          <stop offset="55%" stopColor={hairCol} /><stop offset="100%" stopColor={hairDark} />
        </linearGradient>
        <linearGradient id={gid('cloth')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={clothLight} /><stop offset="52%" stopColor={cloth} />
          <stop offset="100%" stopColor={clothDark} />
        </linearGradient>
        <linearGradient id={gid('metal')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={mix(cloth, '#cfd6df', 0.72)} />
          <stop offset="52%" stopColor={mix(cloth, '#8f97a3', 0.48)} />
          <stop offset="100%" stopColor={mix(cloth, '#565e69', 0.5)} />
        </linearGradient>
        <filter id={gid('soft')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <ellipse cx={CX} cy={538} rx={pose === 'stride' ? 86 : 68} ry={11} fill="#000000" opacity={0.2} filter={`url(#${gid('soft')})`} />
      <g transform={leanDeg ? `rotate(${leanDeg} 150 532)` : undefined}>
        {view === 'side' ? renderSide() : view === 'back' ? renderBack() : renderFront(view === 'three-quarter')}
      </g>
    </svg>
  );
}
