import type { Character } from './types';
import { PRESETS } from './data';

export type AssetCategory = '角色卡'|'姿势'|'服装'|'发型人像'|'表情'|'妆容';
export interface Asset {
  id: string; category: AssetCategory; name: string; tags: string[];
  promptZh: string; promptEn: string; colors: string[];
  apply: (c: Character) => Character; mine?: boolean;
}
const patch = (fn: (c: Character) => void) => (c: Character) => { const n = JSON.parse(JSON.stringify(c)); fn(n); return n; };

const POSES: [string,string,string][] = [
  ['回眸一笑','回眸','turning back with a smile'],['抱臂而立','抱臂而立','arms crossed standing'],
  ['潇洒迈步','潇洒迈步','striding confidently'],['端庄坐姿','端庄坐姿','elegant seated pose'],
  ['慵懒倚靠','慵懒倚靠','leaning lazily'],['挺拔站姿','挺拔站姿','upright standing pose'],
];
const GESTURES: [string,string][] = [['指尖轻叩','指尖轻叩'],['撩发','撩发'],['推眼镜','推眼镜'],['握拳蓄势','握拳'],['抱拳行礼','抱拳行礼'],['扶额沉思','扶额'],['挑眉','挑眉'],['轻笑摇头','轻笑摇头']];
const OUTFITS: [string,string,string][] = [
  ['旗袍','丝绸','民国'],['西装套装','羊毛','现代'],['汉服','刺绣锦缎','古代'],['古装劲装','棉麻','古代'],
  ['现代风衣','棉麻','现代'],['连衣裙','雪纺','现代'],['皮夹克','皮革','现代'],['校服','棉麻','现代'],
  ['军装','羊毛','年代怀旧'],['晚礼服','丝绸','现代'],['机能服','金属机能面料','未来科幻'],['毛衣休闲','羊毛','现代'],
];
const COLORS: [string,string][] = [['玄黑','#23232a'],['正红','#a51f2d'],['月白','#e8e4da'],['藏青','#22355c'],['墨绿','#1f4636'],['香槟金','#c9a45c'],['雾灰','#7a7f8a'],['酒红','#5e1f2a']];
const HAIRS: [string,string,string][] = [
  ['大波浪','乌黑','长发'],['长直发','深棕','超长'],['高马尾','深棕','超长'],['丸子头','乌黑','中长'],
  ['盘发','乌黑','中长'],['短发','栗色','短发'],['寸头','乌黑','短发'],['侧分油头','乌黑','短发'],
  ['双马尾','酒红','长发'],['编发','栗色','长发'],['大波浪','金色','长发'],['短发','银白','短发'],
];
const EXPRS = ['中性','微笑','大笑','愤怒','悲伤','惊讶','冷漠','魅惑','坚毅','委屈'];
const MAKEUPS: [string,number,string,string][] = [
  ['素颜',10,'裸粉','自然眉'],['清透日常',30,'豆沙','自然眉'],['精致舞台',70,'正红','柳叶眉'],
  ['复古红唇',75,'正红','柳叶眉'],['烟熏',65,'浆果色','平眉'],['古风妆',45,'豆沙','弯月眉'],
  ['特效妆',85,'浆果色','英气剑眉'],['男士修容',20,'无','英气剑眉'],
];

export const SEED_ASSETS: Asset[] = [
  ...PRESETS.map((p,i): Asset => ({
    id:`asset-card-${i}`, category:'角色卡', name:`${p.name} · ${p.tags.join('/')}`, tags:p.tags,
    promptZh:`角色卡：${p.persona}`, promptEn:`character card: ${p.persona}`,
    colors:['#c9a45c','#23232a','#a51f2d'],
    apply: patch(c => { const keep={id:c.id,name:c.name}; Object.assign(c, JSON.parse(JSON.stringify(p)), keep); c.example=false; }),
  })),
  ...POSES.map(([name,posture,en],i): Asset => ({
    id:`asset-pose-${i}`, category:'姿势', name, tags:['姿势',posture], promptZh:`姿势：${name}`, promptEn:`pose: ${en}`,
    colors:['#7a7f8a','#23232a'], apply: patch(c => { c.action.posture = posture; }),
  })),
  ...GESTURES.map(([name,sig],i): Asset => ({
    id:`asset-gesture-${i}`, category:'姿势', name:`标志动作 · ${name}`, tags:['动作',sig], promptZh:`标志动作：${name}`, promptEn:`signature gesture: ${name}`,
    colors:['#c9a45c','#23232a'], apply: patch(c => { c.action.signature = sig; }),
  })),
  ...OUTFITS.flatMap(([outfit,material,era],i) => COLORS.slice(0,4).map(([color,hex],j): Asset => ({
    id:`asset-costume-${i}-${j}`, category:'服装', name:`${color}${outfit}`, tags:[era,outfit,material,color],
    promptZh:`服装：${color}${material}${outfit}，${era}风格`, promptEn:`outfit: ${color} ${material} ${outfit}, ${era} style`,
    colors:[hex,'#c9a45c','#e8e4da'],
    apply: patch(c => { c.costume = { outfit, material, color, era }; }),
  }))),
  ...HAIRS.map(([style,color,length],i): Asset => ({
    id:`asset-hair-${i}`, category:'发型人像', name:`${color}${style}`, tags:['发型',style,color],
    promptZh:`发型：${color}${style}（${length}）`, promptEn:`hairstyle: ${color} ${style}`,
    colors:['#3d2a1e','#c9a45c'], apply: patch(c => { c.hair = { style, color, length }; }),
  })),
  ...EXPRS.map((e,i): Asset => ({
    id:`asset-expr-${i}`, category:'表情', name:`${e}表情`, tags:['表情',e],
    promptZh:`表情：${e}`, promptEn:`expression: ${e}`, colors:['#e88a7a','#f0d2b8'],
    apply: patch(c => { c.expression.base = e; }),
  })),
  ...MAKEUPS.map(([style,intensity,lip,brow],i): Asset => ({
    id:`asset-makeup-${i}`, category:'妆容', name:style, tags:['妆容',style,lip],
    promptZh:`妆容：${style}，强度${intensity}%，${lip}唇，${brow}`, promptEn:`makeup: ${style}`,
    colors:['#c0273a','#e88a7a','#f0d2b8'],
    apply: patch(c => { c.makeup = { style, intensity, lip, brow }; }),
  })),
];
export const ASSET_CATEGORIES: AssetCategory[] = ['角色卡','姿势','服装','发型人像','表情','妆容'];
