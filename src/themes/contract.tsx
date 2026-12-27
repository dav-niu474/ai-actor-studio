import type { RefObject } from 'react';
import type { Character, LayerKey } from '../types';
import type { Asset } from '../assets';
import type { Check } from '../engine';
import Figure, { type FigureView } from '../Figure';

/** 三套主题体验共用的状态/动作契约：数据与素材共用，布局与交互各自独立实现。 */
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
}

export const STYLES = ['写实摄影','电影胶片','日系动漫','国风水墨','3D渲染','油画','赛博霓虹','复古港风','韩系清新','暗黑哥特','水彩','像素'];
export const ACCESSORIES = ['无','珍珠耳环','金耳环','项链','眼镜','墨镜','礼帽','棒球帽','发簪','步摇','围巾','手套','佩剑','折扇','耳机','面具','腰带'];

/** 三视图人物（真人图或参数化 SVG），各主题自行决定外层排布。 */
export function TriFigure({ p, height = 460, className = '' }: { p: ThemeProps; height?: number; className?: string }) {
  const c = p.current;
  if (c.imageUrl) {
    return (
      <div className={className} ref={p.triRef}>
        <img src={c.imageUrl} alt={`${c.name}三视图定妆图`} style={{ maxWidth: '100%', maxHeight: height, objectFit: 'contain', borderRadius: 24,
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

/** 360 舞台人物（按角度视角），各主题自行决定舞台排布；拖拽逻辑由主题实现或用 useStageDrag。 */
export function StageFigure({ p, height = 470 }: { p: ThemeProps; height?: number }) {
  return (
    <div style={{ transform: `scaleX(${p.flip * p.squash})`, transition: 'transform .08s linear' }}>
      {p.stageImg
        ? <img src={p.stageImg} alt={`${p.current.name}舞台展示`} style={{ height, objectFit: 'contain', borderRadius: 28,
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
