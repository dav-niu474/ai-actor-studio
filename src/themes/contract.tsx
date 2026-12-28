import { useState, type RefObject } from 'react';
import type { Character, LayerKey } from '../types';
import { costumeRealImage, type Asset } from '../assets';

export { costumeRealImage };
/** 人设文案随当前造型实时生成（不写死旧造型）。 */
export function lookText(c: Character): string {
  return `${c.body.temperament}气质 · ${c.hair.color}${c.hair.style} · ${c.makeup.style} · 一身${c.costume.color}${c.costume.material}${c.costume.outfit} · ${c.expression.base}表情`;
}
/** 主图真实图：当前服装真实图优先；月白汉服演示用三视图；无真实图返回空走示意。 */
export function mainRealImage(c: Character): string {
  // 用户刚生成的定妆图（http/data）优先回显，不能被服装素材图盖住
  if (c.imageUrl && /^(https?:|data:)/.test(c.imageUrl)) return c.imageUrl;
  const costume = costumeRealImage(c.costume);
  if (c.costume.outfit === '汉服' && c.costume.color === '月白' && c.imageUrl?.includes('threeview')) return c.imageUrl;
  if (costume) return costume;
  if (c.imageUrl?.startsWith('/assets/card-')) {
    // 角色卡图只在服装与卡一致时展示，避免换装后主图不跟随
    const cardCostume: Record<string,string> = {'/assets/card-hanfu-white.webp':'月白汉服','/assets/card-suit-white.webp':'奶白西装套装','/assets/card-qipao-red.webp':'正红旗袍','/assets/card-gown-black.webp':'玄黑晚礼服'};
    return cardCostume[c.imageUrl] === `${c.costume.color}${c.costume.outfit}` ? c.imageUrl : '';
  }
  if (c.imageUrl?.startsWith('idb://')) return ''; // 生成图还在 IndexedDB 还原中，先走服装图/示意
  return c.imageUrl && !c.imageUrl.includes('threeview') ? c.imageUrl : '';
}
import type { Check } from '../engine';
import Figure, { type FigureView } from '../Figure';

/** 空间定妆舱状态/动作契约。 */
export interface ThemeProps {
  mode: 'workbench' | 'stage';
  current: Character;
  chars: Character[];
  onSelectChar: (id: string) => void;
  setField: (layer: LayerKey, field: string, value: string | number) => void;
  update: (fn: (c: Character) => Character) => void;
  applyAsset: (a: Asset) => void;
  allAssets: Asset[];
  generated: boolean;
  generating: boolean;
  generateCharacter: () => void;
  generateImage: () => void;
  goStage: () => void;
  goWorkbench: () => void;
  goAssets: () => void;
  openExport: () => void;
  speak: () => void;
  line: string;
  setLine: (s: string) => void;
  personaInput: string;
  setPersonaInput: (s: string) => void;
  createFromPersona: () => void;
  hasApiKey: boolean;
  imageGenerating: boolean;
  hasImageModel: boolean;
  angle: number;
  setAngle: (fn: (a: number) => number) => void;
  autoRotate: boolean;
  setAutoRotate: (v: boolean | ((v: boolean) => boolean)) => void;
  light: 'warm' | 'cool' | 'neon' | 'dark';
  setLight: (l: 'warm' | 'cool' | 'neon' | 'dark') => void;
  stageView: FigureView;
  flip: number;
  squash: number;
  stageImg: string;
  norm: number;
  checks: Check[];
  prompts: { image: string; video: string; voice: string };
  triRef: RefObject<HTMLDivElement | null>;
  notify: (s: string) => void;
  openAssetDetail: (a: Asset) => void;
}

export const STYLES = ['写实摄影','电影胶片','日系动漫','国风水墨','3D渲染','油画','赛博霓虹','复古港风','韩系清新','暗黑哥特','水彩','像素'];
export const ACCESSORIES = ['无','珍珠耳环','金耳环','项链','眼镜','墨镜','礼帽','棒球帽','发簪','步摇','围巾','手套','佩剑','折扇','耳机','面具','腰带'];

/** 三视图人物（真人图或参数化 SVG），空间舱排布。 */
export function TriFigure({ p, height = 460, className = '' }: { p: ThemeProps; height?: number; className?: string }) {
  const c = p.current;
  const mainImg = mainRealImage(c);
  const [broken, setBroken] = useState('');
  if (mainImg && broken !== mainImg) {
    return (
      <div className={className} ref={p.triRef}>
        <img src={mainImg} alt={`${c.name}当前造型真实图`} onError={() => setBroken(mainImg)} style={{ maxWidth: '100%', maxHeight: height, objectFit: 'contain', borderRadius: 24,
          boxShadow: '0 24px 70px rgba(0,0,0,.28)',
          WebkitMaskImage: 'radial-gradient(ellipse 96% 98% at 50% 48%, #000 86%, transparent 100%)',
          maskImage: 'radial-gradient(ellipse 96% 98% at 50% 48%, #000 86%, transparent 100%)' }} />
      </div>
    );
  }
  return (
    <div className={className} ref={p.triRef} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end' }}>
      {(['front', 'side', 'back'] as FigureView[]).map(v => (
        <figure key={v} style={{ margin: 0, textAlign: 'center' }}>
          <Figure c={c} view={v} height={height} />
          <figcaption>{v === 'front' ? '正面' : v === 'side' ? '侧面' : '背面'}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** 360 舞台人物（按角度视角），空间舱舞台排布。 */
export function StageFigure({ p, height = 470 }: { p: ThemeProps; height?: number }) {
  const [broken, setBroken] = useState('');
  return (
    <div style={{ transform: `scaleX(${p.flip * p.squash})`, transition: 'transform .08s linear' }}>
      {p.stageImg && broken !== p.stageImg
        ? <img src={p.stageImg} alt={`${p.current.name}舞台展示`} onError={() => setBroken(p.stageImg)} style={{ height, objectFit: 'contain', borderRadius: 28,
            boxShadow: '0 30px 80px rgba(0,0,0,.35)',
            WebkitMaskImage: 'radial-gradient(ellipse 92% 96% at 50% 46%, #000 78%, transparent 99%)',
            maskImage: 'radial-gradient(ellipse 92% 96% at 50% 46%, #000 78%, transparent 99%)' }} />
        : <Figure c={p.current} view={p.stageView} height={height} />}
    </div>
  );
}

/** 舞台拖拽旋转 handlers（灵敏度 0.18，松手惯性由 App 的 rAF 处理需配合 dragRef —— 此处提供简单版：直接改角度）。 */
export function stageDragHandlers(p: ThemeProps, sensitivity = 0.35) {
  let lastX: number | null = null;
  return {
    onPointerDown: (e: React.PointerEvent) => {
      lastX = e.clientX;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (lastX === null) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      p.setAngle(a => a + dx * sensitivity);
    },
    onPointerUp: () => { lastX = null; },
    onPointerCancel: () => { lastX = null; },
  };
}

/** 演示案例真实素材（林清遥同款人物）：表情序列 + 换装选项，点选应用参数并以真实图展示。 */
export const DEMO_EXPRESSIONS = [
  { label: '中性', img: '/assets/demo-expr-neutral.webp' },
  { label: '微笑', img: '/assets/demo-expr-smile.webp' },
  { label: '冷漠', img: '/assets/demo-expr-cold.webp' },
  { label: '悲伤', img: '/assets/demo-expr-tears.webp' },
  { label: '惊讶', img: '/assets/demo-expr-surprise.webp' },
  { label: '沉思', img: '/assets/demo-expr-gentle.webp' },
];
export const DEMO_COSTUMES = [
  { label: '月白汉服', outfit: '汉服', color: '月白', img: '/assets/demo-costume-hanfu-white.webp' },
  { label: '正红旗袍', outfit: '旗袍', color: '正红', img: '/assets/demo-costume-qipao-red.webp' },
  { label: '奶白西装', outfit: '西装套装', color: '奶白', img: '/assets/demo-costume-suit-white.webp' },
  { label: '玄黑晚礼服', outfit: '晚礼服', color: '玄黑', img: '/assets/demo-costume-gown-black.webp' },
  { label: '机能服', outfit: '机能服', color: '炭灰', img: '/assets/demo-costume-techwear.webp' },
  { label: '墨绿汉服', outfit: '汉服', color: '墨绿', img: '/assets/demo-costume-hanfu-green.webp' },
];
