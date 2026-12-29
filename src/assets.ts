import type { Character } from './types';
import { PRESETS } from './data';
import expansionCharacters from './expansion/character-cards.json';
import expansionCostumes from './expansion/costumes.json';
import expansionPoses from './expansion/poses.json';
import expansionPortraits from './expansion/portraits.json';

/**
 * 角匠 · 参考素材库种子资产
 * 分类法借鉴 ai-pose-gallery-zh 的资产组织思路（按本体/发型/妆容/服装/姿势/表情…分库），
 * 精选条目带 AI 生成真实素材缩略图（public/assets/），其余为结构化色卡示意。
 * 生成方式：精选数据表 × 程序化合理组合（发色轮换、配色轮换、强度分档等），
 * apply 只写字符串/数值，不依赖 data.ts OPTIONS 是否已扩充对应选项。
 */

export type AssetCategory =
  | '角色卡' | '本体脸型' | '发型' | '妆容' | '服装'
  | '姿势动作' | '表情' | '声音' | '配饰' | '画风';

export interface Asset {
  id: string; category: AssetCategory; name: string; tags: string[];
  promptZh: string; promptEn: string; colors: string[];
  apply: (c: Character) => Character; mine?: boolean; image?: string;
  /* 参考库复刻统一字段（taxonomy） */
  library?: string; libraryLabel?: string; taxonomyCategory?: string; subcategory?: string;
  palette?: string[]; thumb?: string; angle?: string; groupId?: string;
  nsfw?: boolean; source?: string; searchText?: string;
  style?: string; gender?: string; outfitSummary?: string; breakdown?: string;
  system?: string; poseNo?: string; depthImage?: string;
  season?: string; items?: string[]; colorNames?: string[]; materials?: string[];
  section?: string; hairLength?: string; hairstyle?: string; featured?: boolean; popular?: boolean;
}

export const ASSET_CATEGORIES: AssetCategory[] = [
  '角色卡', '本体脸型', '发型', '妆容', '服装',
  '姿势动作', '表情', '声音', '配饰', '画风',
];

/** 深拷贝后打补丁，保证 apply 不污染原角色对象。 */
const patch = (fn: (c: Character) => void) => (c: Character): Character => {
  const n = JSON.parse(JSON.stringify(c)) as Character;
  fn(n);
  return n;
};
/** style / accessory 为 types.ts 将新增的可选字段，此处以 any 赋值不阻塞编译。 */
const setExtra = (c: Character, key: 'style' | 'accessory', value: string) => {
  (c as unknown as Record<string, unknown>)[key] = value;
};
/** 从数组里按步长轮换取 n 个，保证组合子集分布均匀且确定性。 */
const rotate = <T,>(arr: T[], start: number, n: number): T[] =>
  Array.from({ length: n }, (_, k) => arr[(start + k) % arr.length]);

/* ============================ 本体脸型 ============================ */
// [中文, 英文, 代表色]
type Named = [string, string, string];

const FACE_SHAPES: Named[] = [
  ['鹅蛋脸', 'oval face', '#f0d2b8'], ['瓜子脸', 'heart-shaped face with pointed chin', '#f2d7c4'],
  ['圆脸', 'round face', '#f4d9c2'], ['方脸', 'square jaw face', '#e9c9ae'],
  ['长脸', 'long face', '#eed3ba'], ['菱形脸', 'diamond face with prominent cheekbones', '#eccdb2'],
  ['心形脸', 'heart-shaped face', '#f3d8c6'], ['梨形脸', 'pear-shaped face', '#eac7a8'],
];
const EYES: Named[] = [
  ['杏眼', 'almond eyes', '#3a2a20'], ['丹凤眼', 'phoenix eyes with upturned corners', '#2c1e16'],
  ['桃花眼', 'peach-blossom eyes, soft and alluring', '#4a2e22'], ['深邃眼窝', 'deep-set eyes', '#241a14'],
  ['单眼皮', 'monolid eyes', '#33241b'], ['下垂眼', 'downturned puppy eyes', '#402c20'],
  ['圆眼', 'round bright eyes', '#38271c'], ['细长眼', 'narrow elongated eyes', '#2a1d15'],
];
const SKINS: Named[] = [
  ['冷白皮', 'cool porcelain fair skin', '#f6e3d4'], ['自然白', 'natural fair skin', '#f0d2b8'],
  ['暖黄皮', 'warm ivory skin', '#ecca9f'], ['小麦色', 'wheat tan skin', '#d9a877'],
  ['蜜糖色', 'honey tan skin', '#c98d5a'], ['古铜色', 'bronze skin', '#a9713f'],
];
const TEMPERAMENTS: Named[] = [
  ['冷艳', 'cold and glamorous aura', '#5e1f2a'], ['温柔', 'gentle and warm aura', '#e8b4a0'],
  ['英气', 'heroic and sharp aura', '#1f4636'], ['甜美', 'sweet and youthful aura', '#f2a7bb'],
  ['霸气', 'commanding dominant aura', '#23232a'], ['忧郁', 'melancholic aura', '#4a5a74'],
  ['阳光', 'sunny cheerful aura', '#e8a33d'], ['神秘', 'mysterious aura', '#3d2a4a'],
  ['清冷', 'aloof and ethereal aura', '#9db4c0'], ['妩媚', 'seductive charming aura', '#a51f2d'],
];
const FEATURES: Named[] = [
  ['眼下泪痣', 'teardrop mole under the eye', '#4a3428'], ['酒窝', 'dimples', '#e0a58c'],
  ['虎牙', 'small fang tooth', '#f6efe6'], ['眉间痣', 'mole between the brows', '#4a3428'],
  ['下颌线分明', 'sharp defined jawline', '#d9b294'], ['雀斑', 'light freckles across the nose', '#c98d5a'],
];

const bodyAssets: Asset[] = [
  // 单项条目：只改一个本体字段，便于局部微调
  ...FACE_SHAPES.map(([zh, en, hex], i): Asset => ({
    id: `body-face-${i}`, category: '本体脸型', name: `脸型 · ${zh}`, tags: ['本体', '脸型', zh],
    promptZh: `脸型：${zh}，轮廓清晰、比例协调`, promptEn: `face shape: ${en}, clean contour, balanced proportions`,
    colors: [hex, '#c9a45c'], apply: patch(c => { c.body.faceShape = zh; }),
  })),
  ...EYES.map(([zh, en, hex], i): Asset => ({
    id: `body-eyes-${i}`, category: '本体脸型', name: `眼睛 · ${zh}`, tags: ['本体', '眼睛', zh],
    promptZh: `眼睛：${zh}，眼神有戏、睫毛分明`, promptEn: `eyes: ${en}, expressive gaze, defined lashes`,
    colors: [hex, '#f0d2b8'], apply: patch(c => { c.body.eyes = zh; }),
  })),
  ...SKINS.map(([zh, en, hex], i): Asset => ({
    id: `body-skin-${i}`, category: '本体脸型', name: `肤色 · ${zh}`, tags: ['本体', '肤色', zh],
    promptZh: `肤色：${zh}，皮肤质感真实、毛孔细腻`, promptEn: `skin tone: ${en}, realistic skin texture, fine pores`,
    colors: [hex, '#e88a7a'], apply: patch(c => { c.body.skin = zh; }),
  })),
  ...TEMPERAMENTS.map(([zh, en, hex], i): Asset => ({
    id: `body-temperament-${i}`, category: '本体脸型', name: `气质 · ${zh}`, tags: ['本体', '气质', zh],
    promptZh: `整体气质：${zh}，气场与眼神统一`, promptEn: `overall temperament: ${en}, consistent aura and gaze`,
    colors: [hex, '#e8e4da'], apply: patch(c => { c.body.temperament = zh; }),
  })),
  ...FEATURES.map(([zh, en, hex], i): Asset => ({
    id: `body-feature-${i}`, category: '本体脸型', name: `标志特征 · ${zh}`, tags: ['本体', '特征', zh],
    promptZh: `标志性特征：${zh}，辨识度高、跨镜头保持一致`,
    promptEn: `signature feature: ${en}, highly recognizable, consistent across shots`,
    colors: [hex, '#f0d2b8'], apply: patch(c => { c.body.feature = zh; }),
  })),
  // 精选组合：脸型 × 眼睛 为主轴，肤色/气质/特征按确定性轮换搭配（24 组）
  ...FACE_SHAPES.flatMap((face, fi) =>
    rotate(EYES, fi * 3, 3).map((eye, k): Asset => {
      const skin = SKINS[(fi + k * 2) % SKINS.length];
      const temp = TEMPERAMENTS[(fi * 2 + k * 3) % TEMPERAMENTS.length];
      const feat = FEATURES[(fi + k) % FEATURES.length];
      return {
        id: `body-combo-${fi}-${k}`, category: '本体脸型',
        name: `${temp[0]}${face[0]} · ${eye[0]}`,
        tags: ['本体', '组合', face[0], eye[0], skin[0], temp[0]],
        promptZh: `本体组合：${face[0]}配${eye[0]}，${skin[0]}，气质${temp[0]}，标志特征${feat[0]}`,
        promptEn: `body combo: ${face[1]}, ${eye[1]}, ${skin[1]}, ${temp[1]}, ${feat[1]}`,
        colors: [skin[2], face[2], temp[2]],
        apply: patch(c => {
          c.body.faceShape = face[0]; c.body.eyes = eye[0];
          c.body.skin = skin[0]; c.body.temperament = temp[0]; c.body.feature = feat[0];
        }),
      };
    })),
];

/* ============================ 发型 ============================ */
// [款式, 英文, 长度, 适配标签]
const HAIR_STYLES: [string, string, string, string][] = [
  ['长直发', 'long straight hair', '超长', '清纯'], ['大波浪', 'big voluminous waves', '长发', '御姐'],
  ['羊毛卷', 'tight wool curls', '中长', '复古'], ['高马尾', 'high ponytail', '超长', '英气'],
  ['低马尾', 'low ponytail', '长发', '温柔'], ['丸子头', 'top bun', '中长', '元气'],
  ['盘发', 'elegant updo', '中长', '端庄'], ['手推波纹', 'finger-wave hairstyle', '中长', '民国'],
  ['短发', 'short bob haircut', '短发', '利落'], ['波波头', 'classic bob cut', '中长', '甜美'],
  ['寸头', 'buzz cut', '短发', '硬朗'], ['侧分油头', 'side-part slicked hair', '短发', '绅士'],
  ['背头', 'slicked-back hair', '短发', '霸气'], ['双马尾', 'twin tails', '长发', '少女'],
  ['编发', 'braided hair', '长发', '异域'], ['公主切', 'hime cut', '长发', '日系'],
  ['空气刘海长发', 'long hair with airy bangs', '长发', '韩系'], ['狼尾', 'wolf cut with mullet tail', '中长', '街头'],
];
const HAIR_COLORS: Named[] = [
  ['乌黑', 'jet black', '#1a1512'], ['深棕', 'dark brown', '#3d2a1e'], ['栗色', 'chestnut brown', '#6b4226'],
  ['酒红', 'wine red', '#5e1f2a'], ['银白', 'silver white', '#d8d8dc'], ['金色', 'golden blonde', '#d9b45c'],
  ['雾蓝', 'misty blue', '#5a7a9c'], ['奶茶棕', 'milk-tea brown', '#a97c50'],
  ['樱花粉', 'sakura pink', '#f2b8c6'], ['墨绿', 'dark green', '#1f4636'],
];

const hairAssets: Asset[] = HAIR_STYLES.flatMap(([style, en, length, vibe], si) =>
  // 每款取 4 种发色轮换子集，避免全笛卡尔积的无意义组合（如寸头樱花粉占比过高）
  rotate(HAIR_COLORS, si * 3, 4).map(([color, colorEn, hex], k): Asset => ({
    id: `hair-${si}-${k}`, category: '发型', name: `${color}${style}`,
    tags: ['发型', style, color, length, vibe],
    promptZh: `发型：${color}${style}（${length}），发丝根根分明、光泽自然，${vibe}感`,
    promptEn: `hairstyle: ${colorEn} ${en}, ${length === '超长' ? 'extra long' : length === '长发' ? 'long' : length === '中长' ? 'medium length' : 'short'}, individual strands, natural shine`,
    colors: [hex, '#c9a45c', '#f0d2b8'],
    apply: patch(c => { c.hair = { style, color, length }; }),
  })),
);

/* ============================ 妆容 ============================ */
// [风格, 英文, 基准强度, 眉形, 候选唇色(中文,英文,hex)[]]
const LIPS: Record<string, Named> = {
  '裸粉': ['裸粉', 'nude pink', '#d99a8c'], '豆沙': ['豆沙', 'mauve bean-paste', '#b06a5e'],
  '正红': ['正红', 'classic red', '#b01e28'], '枫叶红': ['枫叶红', 'maple red', '#a84a2c'],
  '浆果色': ['浆果色', 'berry', '#7a2438'], '蜜桃': ['蜜桃', 'peach pink', '#e89a7a'],
  '奶茶': ['奶茶', 'milk-tea nude', '#c08a6a'], '玫红': ['玫红', 'rose magenta', '#c2185b'],
  '无': ['无', 'no lipstick, natural lips', '#c98a76'],
};
const MAKEUP_STYLES: [string, string, number, string, string[]][] = [
  ['素颜', 'bare no-makeup look', 10, '自然眉', ['裸粉', '无', '蜜桃']],
  ['清透日常', 'fresh daily makeup', 30, '自然眉', ['豆沙', '蜜桃', '裸粉']],
  ['精致舞台', 'glamorous stage makeup', 70, '柳叶眉', ['正红', '玫红', '浆果色']],
  ['复古红唇', 'vintage red-lip makeup', 75, '柳叶眉', ['正红', '枫叶红', '浆果色']],
  ['烟熏', 'smoky eye makeup', 65, '平眉', ['浆果色', '奶茶', '正红']],
  ['古风妆', 'classical Chinese makeup', 45, '弯月眉', ['豆沙', '正红', '蜜桃']],
  ['花钿妆', 'huadian forehead-flower makeup', 55, '弯月眉', ['正红', '玫红', '豆沙']],
  ['特效妆', 'special-effects makeup', 85, '英气剑眉', ['浆果色', '无', '正红']],
  ['男士修容', 'mens grooming and contouring', 20, '英气剑眉', ['无', '裸粉', '奶茶']],
  ['欧美立体', 'western sculpted contour makeup', 65, '英气剑眉', ['奶茶', '枫叶红', '浆果色']],
  ['日系透明感', 'japanese sheer translucent makeup', 35, '平眉', ['蜜桃', '裸粉', '豆沙']],
  ['韩式水光', 'korean dewy glass-skin makeup', 40, '平眉', ['蜜桃', '玫红', '豆沙']],
  ['戏曲妆', 'chinese opera stage makeup', 90, '柳叶眉', ['正红', '玫红', '浆果色']],
  ['伤痕妆', 'wound and scar makeup', 80, '英气剑眉', ['无', '浆果色', '奶茶']],
];
const BROW_EN: Record<string, string> = {
  '自然眉': 'natural brows', '柳叶眉': 'willow-leaf arched brows', '英气剑眉': 'sharp sword brows',
  '平眉': 'straight flat brows', '弯月眉': 'crescent moon brows',
};

const makeupAssets: Asset[] = MAKEUP_STYLES.flatMap(([style, en, base, brow, lips], si) =>
  lips.map((lipName, k): Asset => {
    const lip = LIPS[lipName];
    const intensity = Math.min(100, base + k * 8);
    return {
      id: `makeup-${si}-${k}`, category: '妆容',
      name: k === 0 ? style : `${style} · ${lipName}唇`,
      tags: ['妆容', style, lipName, brow],
      promptZh: `妆容：${style}，强度${intensity}%，${lipName === '无' ? '无唇妆' : `${lipName}色唇妆`}，${brow}，底妆服帖不假面`,
      promptEn: `makeup: ${en}, intensity ${intensity}%, ${lip[1]} lips, ${BROW_EN[brow]}, seamless base`,
      colors: [lip[2], '#e88a7a', '#f0d2b8'],
      apply: patch(c => { c.makeup = { style, intensity, lip: lipName, brow }; }),
    };
  }),
);

/* ============================ 服装 ============================ */
// 配色池：[中文, 英文, hex]
const COSTUME_COLORS: Named[] = [
  ['玄黑', 'mystic black', '#23232a'], ['正红', 'vermilion red', '#a51f2d'],
  ['月白', 'moon white', '#e8e4da'], ['藏青', 'navy blue', '#22355c'],
  ['墨绿', 'deep ink green', '#1f4636'], ['香槟金', 'champagne gold', '#c9a45c'],
  ['雾灰', 'mist grey', '#7a7f8a'], ['酒红', 'wine red', '#5e1f2a'],
  ['天青', 'celadon blue', '#7fa8b8'], ['藕粉', 'lotus pink', '#d9a7a0'],
  ['姜黄', 'turmeric yellow', '#d9a441'], ['靛蓝', 'indigo', '#2e4a7a'],
];
const MATERIAL_EN: Record<string, string> = {
  '丝绸': 'silk', '棉麻': 'cotton-linen', '羊毛': 'wool', '皮革': 'leather', '雪纺': 'chiffon',
  '金属机能面料': 'metallic techwear fabric', '刺绣锦缎': 'embroidered brocade',
  '牛仔布': 'denim', '针织': 'knitwear', '羽绒面料': 'down-filled nylon', '缎面': 'satin',
  '薄纱': 'tulle', '粗花呢': 'tweed', '机能面料': 'technical fabric',
};
const ERA_EN: Record<string, string> = {
  '现代': 'modern', '民国': 'Republican-era China (1910s-1940s)', '古代': 'ancient Chinese',
  '未来科幻': 'futuristic sci-fi', '年代怀旧': 'nostalgic period', '近未来': 'near-future',
};
// [款式, 英文, 年代, 主材质, 备选材质]
const OUTFITS: [string, string, string, string, string][] = [
  // 现代
  ['西装套装', 'tailored suit', '现代', '羊毛', '粗花呢'], ['风衣', 'trench coat', '现代', '棉麻', '皮革'],
  ['连衣裙', 'dress', '现代', '雪纺', '丝绸'], ['皮夹克', 'leather jacket outfit', '现代', '皮革', '牛仔布'],
  ['校服', 'school uniform', '现代', '棉麻', '针织'], ['晚礼服', 'evening gown', '现代', '缎面', '薄纱'],
  ['毛衣休闲', 'casual sweater outfit', '现代', '针织', '羊毛'], ['卫衣街头', 'streetwear hoodie outfit', '现代', '棉麻', '牛仔布'],
  ['运动套装', 'athletic tracksuit', '现代', '机能面料', '棉麻'], ['泳装', 'swimsuit', '现代', '机能面料', '丝绸'],
  ['睡衣居家', 'home pajama set', '现代', '丝绸', '棉麻'], ['职业套裙', 'professional skirt suit', '现代', '粗花呢', '羊毛'],
  ['牛仔套装', 'denim set', '现代', '牛仔布', '棉麻'], ['羽绒服', 'down puffer jacket outfit', '现代', '羽绒面料', '机能面料'],
  // 民国
  ['旗袍', 'qipao cheongsam', '民国', '丝绸', '刺绣锦缎'], ['中山装', 'zhongshan suit', '民国', '羊毛', '棉麻'],
  ['长衫', 'long changshan robe', '民国', '棉麻', '丝绸'], ['军阀装', 'warlord-era military uniform', '民国', '羊毛', '皮革'],
  // 古装
  ['汉服', 'hanfu robe', '古代', '刺绣锦缎', '雪纺'], ['古装劲装', 'ancient martial-arts outfit', '古代', '棉麻', '皮革'],
  ['宫装', 'imperial palace gown', '古代', '刺绣锦缎', '丝绸'], ['侠客装', 'swordsman outfit', '古代', '棉麻', '皮革'],
  ['道袍', 'taoist robe', '古代', '棉麻', '丝绸'], ['铠甲', 'ancient battle armor', '古代', '金属机能面料', '皮革'],
  ['飞鱼服', 'ming-dynasty feiyu robe', '古代', '刺绣锦缎', '丝绸'], ['襦裙', 'ruqun skirt set', '古代', '雪纺', '刺绣锦缎'],
  // 幻想 / 科幻
  ['机能服', 'techwear outfit', '近未来', '机能面料', '金属机能面料'],
  ['机甲战衣', 'mecha combat suit', '未来科幻', '金属机能面料', '机能面料'],
  ['精灵长裙', 'elven flowing gown', '未来科幻', '薄纱', '雪纺'],
  ['魔法袍', 'wizard robe', '未来科幻', '羊毛', '刺绣锦缎'],
  ['赛博装', 'cyberpunk outfit', '未来科幻', '机能面料', '皮革'],
  ['宇航服', 'spacesuit', '未来科幻', '机能面料', '金属机能面料'],
];

const costumeAssets: Asset[] = OUTFITS.flatMap(([outfit, en, era, matA, matB], oi) =>
  // 每款 5 个配色（12 色池轮换）× 主/备材质交替，32 款 × 5 = 160 条
  rotate(COSTUME_COLORS, oi * 5, 5).map(([color, colorEn, hex], k): Asset => {
    const material = k % 3 === 2 ? matB : matA;
    return {
      id: `costume-${oi}-${k}`, category: '服装', name: `${color}${outfit}`,
      tags: ['服装', era, outfit, material, color],
      promptZh: `服装：${color}${material}${outfit}，${era}风格，剪裁合体、面料纹理真实、褶皱自然`,
      promptEn: `outfit: ${colorEn} ${MATERIAL_EN[material]} ${en}, ${ERA_EN[era]} style, tailored fit, realistic fabric texture and folds`,
      colors: [hex, '#c9a45c', '#e8e4da'],
      apply: patch(c => { c.costume = { outfit, material, color, era }; }),
    };
  }),
);

/* ============================ 姿势动作 ============================ */
// [名称, 英文, 写入字段, 字段值, 场景标签]
type PoseField = 'posture' | 'gesture' | 'signature';
const POSES: [string, string, PoseField, string, string][] = [
  // 站姿 / 坐姿
  ['挺拔站姿', 'upright confident standing pose', 'posture', '挺拔站姿', '站姿'],
  ['抱臂而立', 'standing with arms crossed', 'posture', '抱臂而立', '站姿'],
  ['慵懒倚靠', 'leaning lazily against a wall', 'posture', '慵懒倚靠', '站姿'],
  ['单手叉腰', 'standing with one hand on hip', 'posture', '单手叉腰', '站姿'],
  ['背手而立', 'standing with hands clasped behind back', 'posture', '背手而立', '站姿'],
  ['侧身回望', 'body turned sideways looking back', 'posture', '侧身回望', '站姿'],
  ['端庄坐姿', 'elegant upright seated pose', 'posture', '端庄坐姿', '坐姿'],
  ['翘腿而坐', 'seated with legs crossed', 'posture', '翘腿而坐', '坐姿'],
  ['盘腿打坐', 'cross-legged meditation pose', 'posture', '盘腿打坐', '坐姿'],
  ['托腮而坐', 'seated resting chin on hand', 'posture', '托腮而坐', '坐姿'],
  ['跪坐行礼', 'kneeling formal bow pose', 'posture', '跪坐行礼', '坐姿'],
  ['沙发瘫坐', 'slouching relaxed on a sofa', 'posture', '沙发瘫坐', '坐姿'],
  // 行走 / 奔跑 / 动态
  ['潇洒迈步', 'striding confidently forward', 'posture', '潇洒迈步', '行走'],
  ['疾步前行', 'walking briskly with purpose', 'posture', '疾步前行', '行走'],
  ['缓步踱步', 'pacing slowly in thought', 'posture', '缓步踱步', '行走'],
  ['奔跑追逐', 'running at full sprint', 'posture', '奔跑追逐', '奔跑'],
  ['回眸一笑', 'turning back over shoulder with a smile', 'signature', '回眸', '动态'],
  ['转身甩衣', 'spinning turn with coat flaring', 'signature', '转身甩衣', '动态'],
  ['迎风而立', 'standing against the wind, hair flowing', 'posture', '迎风而立', '动态'],
  ['跃起腾空', 'leaping into the air', 'posture', '跃起腾空', '动态'],
  // 打斗 / 舞蹈
  ['拔剑出鞘', 'drawing a sword from its scabbard', 'signature', '拔剑出鞘', '打斗'],
  ['持剑而立', 'holding a sword ready stance', 'posture', '持剑而立', '打斗'],
  ['出拳蓄势', 'fist pulled back ready to strike', 'gesture', '握拳蓄势', '打斗'],
  ['侧身闪避', 'dodging sideways', 'posture', '侧身闪避', '打斗'],
  ['抱拳行礼', 'fist-and-palm martial salute', 'signature', '抱拳行礼', '打斗'],
  ['起舞旋转', 'spinning dance pose', 'posture', '起舞旋转', '舞蹈'],
  ['水袖轻扬', 'flowing water-sleeve dance gesture', 'gesture', '水袖轻扬', '舞蹈'],
  ['芭蕾踮脚', 'ballet en pointe pose', 'posture', '芭蕾踮脚', '舞蹈'],
  ['探戈贴身', 'tango close-embrace pose', 'posture', '探戈贴身', '舞蹈'],
  // 日常手势 / 标志动作
  ['指尖轻叩', 'fingertips tapping the table', 'gesture', '指尖轻叩', '手势'],
  ['撩发', 'brushing hair behind the ear', 'gesture', '撩发', '手势'],
  ['推眼镜', 'pushing up glasses with one finger', 'gesture', '推眼镜', '手势'],
  ['扶额沉思', 'hand on forehead in thought', 'signature', '扶额', '手势'],
  ['挑眉', 'raising one eyebrow', 'signature', '挑眉', '手势'],
  ['轻笑摇头', 'chuckling and shaking head', 'signature', '轻笑摇头', '手势'],
  ['双手抱臂挑衅', 'arms crossed with a defiant smirk', 'gesture', '双手抱臂', '手势'],
  ['比心手势', 'finger heart gesture', 'gesture', '比心', '手势'],
  ['竖起大拇指', 'thumbs up gesture', 'gesture', '竖大拇指', '手势'],
  ['摊手无奈', 'shrugging with open palms', 'gesture', '摊手', '手势'],
  ['食指抵唇', 'index finger pressed to lips, shushing', 'gesture', '食指抵唇', '手势'],
  ['托下巴审视', 'hand under chin, scrutinizing gaze', 'gesture', '托下巴', '手势'],
  ['手势克制', 'restrained minimal hand gestures', 'gesture', '手势克制', '手势风格'],
  ['手势丰富', 'expressive animated hand gestures', 'gesture', '手势丰富', '手势风格'],
  ['端杯品茗', 'holding a teacup gracefully', 'gesture', '端杯品茗', '日常'],
  ['翻书阅读', 'reading a book, turning a page', 'gesture', '翻书阅读', '日常'],
  ['举手机自拍', 'holding phone up for a selfie', 'gesture', '举手机自拍', '日常'],
  ['撑伞而立', 'standing under an umbrella', 'posture', '撑伞而立', '日常'],
  ['伸懒腰', 'stretching arms overhead', 'gesture', '伸懒腰', '日常'],
  ['低头看表', 'looking down at wristwatch', 'gesture', '低头看表', '日常'],
];

const poseAssets: Asset[] = POSES.map(([name, en, field, value, scene], i): Asset => ({
  id: `pose-${i}`, category: '姿势动作', name,
  tags: ['姿势动作', scene, name],
  promptZh: `姿势动作：${name}（${scene}），肢体比例自然、重心稳定、动作连贯`,
  promptEn: `pose and action: ${en}, natural body proportions, stable balance, fluid motion`,
  colors: ['#7a7f8a', '#23232a', '#c9a45c'],
  apply: patch(c => { c.action[field] = value; }),
}));

/* ============================ 表情 ============================ */
// [情绪, 英文, 代表色]
const EXPRESSIONS: Named[] = [
  ['中性', 'neutral expression', '#b8a89a'], ['微笑', 'gentle smile', '#e8a58c'],
  ['大笑', 'bursting laughter', '#e88a5a'], ['愤怒', 'anger, furrowed brows', '#a51f2d'],
  ['悲伤', 'sadness, glistening eyes', '#4a5a74'], ['惊讶', 'surprise, wide eyes', '#d9a441'],
  ['冷漠', 'cold indifference', '#7a7f8a'], ['魅惑', 'alluring seductive gaze', '#7a2438'],
  ['坚毅', 'determined resolute look', '#1f4636'], ['委屈', 'aggrieved, pouting lips', '#c98aa0'],
  ['害羞', 'shy blushing expression', '#f2a7bb'], ['得意', 'smug triumphant grin', '#c9a45c'],
  ['疲惫', 'exhausted weary look', '#8a7f72'], ['痛苦', 'pain and anguish', '#5e3a2a'],
  ['恐惧', 'fear, trembling gaze', '#3d2a4a'], ['厌恶', 'disgust, wrinkled nose', '#5a6b3a'],
  ['沉思', 'deep in thought', '#22355c'],
];
const EXPR_LEVELS: [string, number, string][] = [
  ['轻', 30, 'subtle'], ['中', 60, 'moderate'], ['强', 90, 'intense'],
];

const expressionAssets: Asset[] = EXPRESSIONS.flatMap(([base, en, hex], ei) =>
  EXPR_LEVELS.map(([level, intensity, levelEn], k): Asset => ({
    id: `expr-${ei}-${k}`, category: '表情',
    name: k === 1 ? `${base}表情` : `${base} · ${level}强度`,
    tags: ['表情', base, `${level}强度`],
    promptZh: `表情：${base}，强度${intensity}%（${level}），面部肌肉走向真实、眼神与嘴角同步`,
    promptEn: `facial expression: ${levelEn} ${en}, intensity ${intensity}%, realistic facial muscles, eyes and mouth in sync`,
    colors: [hex, '#f0d2b8'],
    apply: patch(c => { c.expression = { base, intensity }; }),
  })),
);

/* ============================ 声音 ============================ */
// [音色, 英文, 基准音调, 基准语速]
const TIMBRES: [string, string, number, number][] = [
  ['清亮少女音', 'bright clear young female voice', 1.05, 1.05],
  ['低沉御姐音', 'low husky mature female voice', 0.85, 0.92],
  ['温柔治愈音', 'gentle healing voice', 0.95, 0.9],
  ['磁性男低音', 'magnetic deep male bass voice', 0.75, 0.88],
  ['清澈少年音', 'clear youthful male voice', 1.0, 1.02],
  ['沙哑烟嗓', 'raspy smoky voice', 0.88, 0.9],
  ['甜美萝莉音', 'sweet cute loli voice', 1.25, 1.08],
  ['威严帝王音', 'majestic imperial voice', 0.78, 0.85],
  ['慵懒猫系音', 'lazy soft cat-like voice', 1.02, 0.86],
  ['知性女主播音', 'intellectual female anchor voice', 0.97, 0.98],
  ['沧桑大叔音', 'weathered middle-aged male voice', 0.8, 0.9],
  ['空灵仙女音', 'ethereal fairy-like voice', 1.12, 0.88],
];
// [口音, 英文, 情绪语调, 情绪英文, 音调偏移, 语速偏移]
const VOICE_TONES: [string, string, string, string, number, number][] = [
  ['标准普通话', 'standard Mandarin', '平静', 'calm', 0, 0],
  ['上海腔', 'Shanghai accent', '克制隐忍', 'restrained and reserved', -0.03, -0.04],
  ['京腔', 'Beijing accent', '兴奋', 'energetic', 0.02, 0.06],
  ['粤语腔', 'Cantonese-accented Mandarin', '威严', 'authoritative', -0.02, -0.02],
  ['东北腔', 'Northeastern accent', '兴奋', 'hearty and lively', 0.03, 0.05],
  ['台湾腔', 'Taiwan accent', '撒娇', 'coquettish', 0.05, -0.02],
  ['四川腔', 'Sichuan accent', '兴奋', 'spicy and cheerful', 0.02, 0.04],
  ['标准普通话', 'standard Mandarin', '疲惫', 'weary', -0.06, -0.1],
];

const voiceAssets: Asset[] = TIMBRES.flatMap(([timbre, en, pitch, rate], ti) =>
  rotate(VOICE_TONES, ti * 3, 3).map(([accent, accentEn, emotion, emotionEn, dp, dr], k): Asset => {
    const p = Math.round((pitch + dp) * 100) / 100;
    const r = Math.round((rate + dr) * 100) / 100;
    return {
      id: `voice-${ti}-${k}`, category: '声音',
      name: k === 0 ? timbre : `${timbre} · ${accent}`,
      tags: ['声音', timbre, accent, emotion],
      promptZh: `声音：${timbre}，${accent}，情绪语调${emotion}，音调${p}、语速${r}，咬字清晰、气息稳定`,
      promptEn: `voice: ${en}, ${accentEn}, ${emotionEn} tone, pitch ${p}, speaking rate ${r}, clear articulation, steady breath`,
      colors: ['#22355c', '#7fa8b8', '#e8e4da'],
      apply: patch(c => { c.voice = { timbre, pitch: p, rate: r, accent, emotion }; }),
    };
  }),
);

/* ============================ 配饰 ============================ */
// [配饰, 英文, 色卡, 标签]
const ACCESSORIES: [string, string, string[], string][] = [
  ['珍珠耳环', 'pearl earrings', ['#f2ead8', '#c9a45c'], '耳饰'],
  ['流苏耳坠', 'tassel drop earrings', ['#a51f2d', '#c9a45c'], '耳饰'],
  ['银质耳钉', 'silver stud earrings', ['#d8d8dc', '#7a7f8a'], '耳饰'],
  ['金项链', 'gold necklace', ['#c9a45c', '#8a6d2f'], '项饰'],
  ['玉佩吊坠', 'jade pendant necklace', ['#7fae8e', '#1f4636'], '项饰'],
  ['锁骨链', 'delicate collarbone chain', ['#d8d8dc', '#c9a45c'], '项饰'],
  ['金丝眼镜', 'gold-rimmed glasses', ['#c9a45c', '#23232a'], '眼镜'],
  ['黑框眼镜', 'black frame glasses', ['#23232a', '#7a7f8a'], '眼镜'],
  ['飞行员墨镜', 'aviator sunglasses', ['#23232a', '#22355c'], '眼镜'],
  ['圆框复古墨镜', 'round vintage sunglasses', ['#3d2a1e', '#c9a45c'], '眼镜'],
  ['贝雷帽', 'beret', ['#5e1f2a', '#23232a'], '帽子'],
  ['宽檐礼帽', 'wide-brim hat', ['#e8e4da', '#7a5a3a'], '帽子'],
  ['鸭舌帽', 'baseball cap', ['#22355c', '#e8e4da'], '帽子'],
  ['斗笠', 'bamboo conical hat', ['#c9a45c', '#7a5a3a'], '帽子'],
  ['金发簪', 'gold hairpin', ['#c9a45c', '#a51f2d'], '发饰'],
  ['步摇', 'buyao dangling hair ornament', ['#c9a45c', '#7fae8e'], '发饰'],
  ['蝴蝶结发夹', 'bow hair clip', ['#f2a7bb', '#e8e4da'], '发饰'],
  ['珍珠发箍', 'pearl headband', ['#f2ead8', '#d9a7a0'], '发饰'],
  ['丝巾', 'silk scarf', ['#a51f2d', '#e8e4da'], '围巾'],
  ['羊毛围巾', 'wool scarf', ['#7a7f8a', '#22355c'], '围巾'],
  ['蕾丝手套', 'lace gloves', ['#e8e4da', '#d9a7a0'], '手套'],
  ['皮手套', 'leather gloves', ['#3d2a1e', '#23232a'], '手套'],
  ['宽腰带', 'wide waist belt', ['#23232a', '#c9a45c'], '腰饰'],
  ['玉带', 'jade belt', ['#7fae8e', '#c9a45c'], '腰饰'],
  ['佩剑', 'sword worn at the waist', ['#7a7f8a', '#3d2a1e'], '武器'],
  ['折扇', 'folding fan', ['#e8e4da', '#a51f2d'], '手持'],
  ['油纸伞', 'oil-paper umbrella', ['#d9a7a0', '#7a5a3a'], '手持'],
  ['头戴耳机', 'over-ear headphones', ['#23232a', '#a51f2d'], '数码'],
  ['半脸面具', 'half-face masquerade mask', ['#23232a', '#c9a45c'], '面具'],
  ['狐狸面具', 'fox mask', ['#e8e4da', '#a51f2d'], '面具'],
  ['腕表', 'luxury wristwatch', ['#c9a45c', '#23232a'], '腕饰'],
  ['玉镯', 'jade bangle bracelet', ['#7fae8e', '#e8e4da'], '腕饰'],
];

const accessoryAssets: Asset[] = ACCESSORIES.map(([name, en, colors, tag], i): Asset => ({
  id: `accessory-${i}`, category: '配饰', name,
  tags: ['配饰', tag, name],
  promptZh: `配饰：${name}，材质与光泽真实、与整体造型协调、不抢主体`,
  promptEn: `accessory: ${en}, realistic material and sheen, harmonious with the outfit, not overpowering the subject`,
  colors,
  apply: patch(c => setExtra(c, 'accessory', name)),
}));

/* ============================ 画风 ============================ */
// [画风, 英文提示词, 色卡, 标签]
const ART_STYLES: [string, string, string[], string][] = [
  ['写实摄影', 'photorealistic portrait photography, 85mm lens, natural skin texture', ['#f0d2b8', '#7a7f8a'], '摄影'],
  ['电影胶片', 'cinematic film still, anamorphic lens, teal and orange grade, film grain', ['#22355c', '#d9a441'], '电影'],
  ['日系动漫', 'japanese anime style, clean line art, cel shading', ['#f2a7bb', '#7fa8b8'], '动漫'],
  ['国风水墨', 'chinese ink wash painting style, flowing brush strokes, negative space', ['#23232a', '#e8e4da'], '国风'],
  ['3D渲染', 'high-quality 3D render, octane render, subsurface scattering', ['#7fa8b8', '#3d2a4a'], '三维'],
  ['油画', 'classical oil painting, visible brushstrokes, chiaroscuro lighting', ['#7a5a3a', '#5e1f2a'], '绘画'],
  ['赛博霓虹', 'cyberpunk neon style, holographic glow, rain-soaked streets', ['#c2185b', '#22355c'], '科幻'],
  ['复古港风', 'retro hong kong film style, warm tungsten light, 1990s nostalgia', ['#a51f2d', '#d9a441'], '复古'],
  ['韩系清新', 'korean fresh aesthetic, soft pastel tones, airy light', ['#f2d7c4', '#d9a7a0'], '清新'],
  ['暗黑哥特', 'dark gothic style, moody shadows, ornate details', ['#23232a', '#5e1f2a'], '暗黑'],
  ['水彩', 'delicate watercolor painting, soft color bleeding, paper texture', ['#7fa8b8', '#f2a7bb'], '绘画'],
  ['像素', 'pixel art style, retro 16-bit game sprite aesthetic', ['#1f4636', '#d9a441'], '复古'],
  ['国潮插画', 'modern chinese guochao illustration, bold colors, flat design', ['#a51f2d', '#1f4636'], '国风'],
  ['厚涂原画', 'painterly concept art, thick paint strokes, dramatic lighting', ['#4a5a74', '#c9a45c'], '原画'],
  ['黑白纪实', 'black and white documentary photography, high contrast', ['#23232a', '#e8e4da'], '摄影'],
  ['梦幻柔焦', 'dreamy soft-focus portrait, glowing highlights, ethereal haze', ['#f2d7c4', '#c9b8d9'], '梦幻'],
];

const styleAssets: Asset[] = ART_STYLES.map(([name, en, colors, tag], i): Asset => ({
  id: `style-${i}`, category: '画风', name,
  tags: ['画风', tag, name],
  promptZh: `画风：${name}，全片风格统一、光影与色彩体系一致`,
  promptEn: `art style: ${en}, consistent style, lighting and color palette across all shots`,
  colors,
  apply: patch(c => setExtra(c, 'style', name)),
}));

/* ============================ 角色卡 ============================ */
/** 程序化角色卡种子：题材 × 气质整套搭配，apply 一次写入全部图层（保留当前 id/姓名）。 */
interface CardSeed {
  name: string; persona: string; en: string; tags: string[]; colors: string[];
  body: [string, string, string, string, string, string, string, string, string];
  hair: [string, string, string];
  makeup: [string, number, string, string];
  costume: [string, string, string, string];
  expression: [string, number];
  voice: [string, number, number, string, string];
  action: [string, string, string];
  personaLayer: [string, string, string, string];
  style: string; accessory: string;
}

const CARD_SEEDS: CardSeed[] = [
  { name: '都市女总裁', persona: '雷厉风行的集团女总裁，谈判桌上寸步不让', en: 'powerful female CEO, commanding presence in the boardroom', tags: ['现代', '职场', '霸气'], colors: ['#23232a', '#c9a45c', '#a51f2d'],
    body: ['女', '35岁魅力', '菱形脸', '细长眼', '冷白皮', '高挑', '纤细', '下颌线分明', '霸气'], hair: ['大波浪', '深棕', '长发'],
    makeup: ['欧美立体', 65, '枫叶红', '英气剑眉'], costume: ['职业套裙', '粗花呢', '玄黑', '现代'], expression: ['冷漠', 60],
    voice: ['低沉御姐音', 0.85, 0.92, '标准普通话', '威严'], action: ['抱臂而立', '指尖轻叩', '挑眉'],
    personaLayer: ['冷静果决', '言简意赅', '这个方案，重做。', '从实习生一路拼到总裁，董事会里没人敢轻视她。'], style: '写实摄影', accessory: '腕表' },
  { name: '校园学霸少女', persona: '年级第一的学霸少女，笑起来有虎牙', en: 'top student schoolgirl, bright smile with a small fang', tags: ['现代', '校园', '甜美'], colors: ['#22355c', '#f2a7bb', '#e8e4da'],
    body: ['女', '18岁少女感', '圆脸', '圆眼', '自然白', '娇小', '纤细', '虎牙', '甜美'], hair: ['高马尾', '乌黑', '超长'],
    makeup: ['日系透明感', 35, '蜜桃', '平眉'], costume: ['校服', '棉麻', '藏青', '现代'], expression: ['微笑', 60],
    voice: ['清亮少女音', 1.08, 1.05, '标准普通话', '兴奋'], action: ['挺拔站姿', '手势丰富', '比心'],
    personaLayer: ['活泼开朗', '软糯撒娇', '这题我会！', '靠奖学金读完高中，梦想是考上医学院。'], style: '韩系清新', accessory: '蝴蝶结发夹' },
  { name: '江湖侠客', persona: '仗剑天涯的江湖侠客，快意恩仇', en: 'wandering swordsman hero of the jianghu', tags: ['古装', '江湖', '英气'], colors: ['#1f4636', '#e8e4da', '#3d2a1e'],
    body: ['男', '28岁成熟', '长脸', '丹凤眼', '小麦色', '高挑', '健美', '下颌线分明', '英气'], hair: ['高马尾', '乌黑', '超长'],
    makeup: ['男士修容', 20, '无', '英气剑眉'], costume: ['侠客装', '棉麻', '墨绿', '古代'], expression: ['坚毅', 65],
    voice: ['清澈少年音', 0.95, 1.0, '标准普通话', '平静'], action: ['潇洒迈步', '手势克制', '抱拳行礼'],
    personaLayer: ['热血正义', '江湖气', '剑在人在。', '师门被灭后浪迹江湖，寻找仇家也寻找自己。'], style: '国风水墨', accessory: '佩剑' },
  { name: '宫廷贵妃', persona: '宠冠六宫的贵妃，妩媚中藏着锋芒', en: 'imperial noble consort, alluring with hidden sharpness', tags: ['古装', '宫廷', '妩媚'], colors: ['#a51f2d', '#c9a45c', '#5e1f2a'],
    body: ['女', '28岁成熟', '鹅蛋脸', '桃花眼', '冷白皮', '高挑', '丰腴', '眼下泪痣', '妩媚'], hair: ['盘发', '乌黑', '中长'],
    makeup: ['花钿妆', 60, '正红', '弯月眉'], costume: ['宫装', '刺绣锦缎', '正红', '古代'], expression: ['魅惑', 60],
    voice: ['低沉御姐音', 0.88, 0.88, '标准普通话', '克制隐忍'], action: ['端庄坐姿', '手势克制', '回眸'],
    personaLayer: ['腹黑深沉', '文绉绉', '本宫乏了。', '选秀入宫十年，从答应爬到贵妃，每一步都踩着算计。'], style: '电影胶片', accessory: '步摇' },
  { name: '民国军阀', persona: '雄踞一方的军阀，笑里藏刀', en: 'Republican-era warlord, smiling with hidden menace', tags: ['民国', '军阀', '霸气'], colors: ['#23232a', '#7a5a3a', '#c9a45c'],
    body: ['男', '45岁沉稳', '方脸', '深邃眼窝', '小麦色', '高挑', '魁梧', '下颌线分明', '霸气'], hair: ['背头', '乌黑', '短发'],
    makeup: ['男士修容', 25, '无', '英气剑眉'], costume: ['军阀装', '羊毛', '玄黑', '民国'], expression: ['得意', 60],
    voice: ['沧桑大叔音', 0.8, 0.88, '东北腔', '威严'], action: ['背手而立', '指尖轻叩', '轻笑摇头'],
    personaLayer: ['腹黑深沉', '毒舌犀利', '在我地盘上，听我的。', '土匪出身，靠枪杆子打下三省地盘。'], style: '复古港风', accessory: '皮手套' },
  { name: '赛博黑客少女', persona: '霓虹都市里的顶级黑客，昼伏夜出', en: 'elite hacker girl in a neon cyberpunk city', tags: ['科幻', '赛博', '神秘'], colors: ['#c2185b', '#22355c', '#23232a'],
    body: ['女', '22岁青年', '瓜子脸', '细长眼', '冷白皮', '标准', '纤细', '眉间痣', '神秘'], hair: ['狼尾', '雾蓝', '中长'],
    makeup: ['烟熏', 65, '浆果色', '平眉'], costume: ['赛博装', '机能面料', '玄黑', '未来科幻'], expression: ['冷漠', 60],
    voice: ['慵懒猫系音', 1.0, 0.9, '台湾腔', '疲惫'], action: ['慵懒倚靠', '手势克制', '推眼镜'],
    personaLayer: ['沉稳内敛', '言简意赅', '防火墙？不存在的。', '十四岁攻破银行系统被招安，如今替地下组织卖命。'], style: '赛博霓虹', accessory: '头戴耳机' },
  { name: '精灵公主', persona: '森林王国的精灵公主，清冷出尘', en: 'elven princess of the forest kingdom, ethereal and aloof', tags: ['幻想', '精灵', '清冷'], colors: ['#7fae8e', '#e8e4da', '#c9a45c'],
    body: ['女', '22岁青年', '心形脸', '杏眼', '冷白皮', '高挑', '纤细', '酒窝', '清冷'], hair: ['长直发', '银白', '超长'],
    makeup: ['韩式水光', 40, '蜜桃', '平眉'], costume: ['精灵长裙', '薄纱', '月白', '未来科幻'], expression: ['中性', 30],
    voice: ['空灵仙女音', 1.12, 0.88, '标准普通话', '平静'], action: ['挺拔站姿', '手势克制', '回眸'],
    personaLayer: ['温柔体贴', '温声细语', '森林会指引我们。', '被预言选中的继承人，却向往人间烟火。'], style: '梦幻柔焦', accessory: '珍珠发箍' },
  { name: '魔法学院少女', persona: '魔法学院的新生，阳光又冒失', en: 'sunny clumsy freshman at a magic academy', tags: ['幻想', '魔法', '阳光'], colors: ['#22355c', '#d9a441', '#5e1f2a'],
    body: ['女', '18岁少女感', '圆脸', '圆眼', '自然白', '娇小', '匀称', '雀斑', '阳光'], hair: ['双马尾', '栗色', '长发'],
    makeup: ['清透日常', 30, '蜜桃', '自然眉'], costume: ['魔法袍', '羊毛', '藏青', '未来科幻'], expression: ['大笑', 60],
    voice: ['甜美萝莉音', 1.22, 1.08, '标准普通话', '兴奋'], action: ['跃起腾空', '手势丰富', '比心'],
    personaLayer: ['活泼开朗', '软糯撒娇', '咒语是……哎呀忘了！', '全村第一个考上魔法学院的孩子，魔杖是祖传的。'], style: '日系动漫', accessory: '蝴蝶结发夹' },
  { name: '机甲驾驶员', persona: '王牌机甲驾驶员，战场上冷静得可怕', en: 'ace mecha pilot, terrifyingly calm in battle', tags: ['科幻', '机甲', '坚毅'], colors: ['#7a7f8a', '#a51f2d', '#23232a'],
    body: ['女', '28岁成熟', '菱形脸', '丹凤眼', '小麦色', '高挑', '健美', '下颌线分明', '英气'], hair: ['短发', '酒红', '短发'],
    makeup: ['男士修容', 20, '无', '英气剑眉'], costume: ['机甲战衣', '金属机能面料', '雾灰', '未来科幻'], expression: ['坚毅', 90],
    voice: ['知性女主播音', 0.95, 0.95, '标准普通话', '克制隐忍'], action: ['挺拔站姿', '握拳蓄势', '挑眉'],
    personaLayer: ['冷静果决', '言简意赅', '目标锁定，清除。', '十七岁上战场，座驾的涂装是阵亡队友的名字。'], style: '3D渲染', accessory: '头戴耳机' },
  { name: '宇航员', persona: '执行深空任务的宇航员，沉稳可靠', en: 'deep-space astronaut, steady and reliable', tags: ['科幻', '太空', '沉稳'], colors: ['#e8e4da', '#22355c', '#d9a441'],
    body: ['男', '35岁魅力', '方脸', '深邃眼窝', '自然白', '标准', '健美', '下颌线分明', '阳光'], hair: ['寸头', '乌黑', '短发'],
    makeup: ['男士修容', 15, '无', '英气剑眉'], costume: ['宇航服', '机能面料', '月白', '未来科幻'], expression: ['微笑', 30],
    voice: ['磁性男低音', 0.78, 0.9, '标准普通话', '平静'], action: ['挺拔站姿', '手势克制', '竖大拇指'],
    personaLayer: ['沉稳内敛', '言简意赅', '地面收到请回答。', '在空间站待了四百天，最想念的是女儿的笑声。'], style: '写实摄影', accessory: '腕表' },
  { name: '港风舞女', persona: '九十年代歌舞厅的头牌舞女，风情万种', en: '1990s Hong Kong dance-hall diva, full of charm', tags: ['年代', '港风', '魅惑'], colors: ['#a51f2d', '#23232a', '#d9a441'],
    body: ['女', '28岁成熟', '鹅蛋脸', '桃花眼', '暖黄皮', '高挑', '丰腴', '眼下泪痣', '妩媚'], hair: ['大波浪', '乌黑', '长发'],
    makeup: ['复古红唇', 80, '正红', '柳叶眉'], costume: ['连衣裙', '丝绸', '正红', '年代怀旧'], expression: ['魅惑', 90],
    voice: ['沙哑烟嗓', 0.9, 0.9, '粤语腔', '克制隐忍'], action: ['慵懒倚靠', '撩发', '回眸'],
    personaLayer: ['傲娇', '毒舌犀利', '靓仔，饮杯先啦。', '从庙街唱到大舞台，攒钱想开自己的茶餐厅。'], style: '复古港风', accessory: '珍珠耳环' },
  { name: '乡村教师', persona: '扎根大山的乡村教师，温柔坚定', en: 'rural schoolteacher devoted to mountain children', tags: ['现代', '乡村', '温柔'], colors: ['#e8e4da', '#7fae8e', '#d9a7a0'],
    body: ['女', '28岁成熟', '鹅蛋脸', '杏眼', '自然白', '标准', '匀称', '酒窝', '温柔'], hair: ['低马尾', '深棕', '长发'],
    makeup: ['素颜', 10, '裸粉', '自然眉'], costume: ['毛衣休闲', '针织', '月白', '现代'], expression: ['微笑', 60],
    voice: ['温柔治愈音', 0.95, 0.9, '标准普通话', '平静'], action: ['端庄坐姿', '翻书阅读', '轻笑摇头'],
    personaLayer: ['温柔体贴', '温声细语', '慢慢来，老师等你。', '放弃城市工作回乡支教，一待就是八年。'], style: '水彩', accessory: '丝巾' },
  { name: '电竞少年', persona: '天才电竞选手，赛场上意气风发', en: 'genius esports player, spirited on stage', tags: ['现代', '电竞', '阳光'], colors: ['#23232a', '#a51f2d', '#7fa8b8'],
    body: ['男', '22岁青年', '瓜子脸', '单眼皮', '冷白皮', '标准', '纤细', '虎牙', '阳光'], hair: ['狼尾', '奶茶棕', '中长'],
    makeup: ['素颜', 10, '无', '自然眉'], costume: ['卫衣街头', '棉麻', '玄黑', '现代'], expression: ['得意', 60],
    voice: ['清澈少年音', 1.05, 1.1, '标准普通话', '兴奋'], action: ['翘腿而坐', '手势丰富', '竖大拇指'],
    personaLayer: ['热血正义', '毒舌犀利', '这波操作，学着点。', '十六岁辍学打职业，冠军奖杯摆满出租屋。'], style: '赛博霓虹', accessory: '头戴耳机' },
  { name: '刑警队长', persona: '雷厉风行的刑警队长，眼里揉不得沙子', en: 'no-nonsense criminal police captain', tags: ['现代', '刑侦', '英气'], colors: ['#23232a', '#22355c', '#7a7f8a'],
    body: ['女', '35岁魅力', '菱形脸', '丹凤眼', '小麦色', '高挑', '健美', '下颌线分明', '英气'], hair: ['低马尾', '乌黑', '长发'],
    makeup: ['清透日常', 30, '豆沙', '英气剑眉'], costume: ['风衣', '棉麻', '雾灰', '现代'], expression: ['愤怒', 30],
    voice: ['知性女主播音', 0.93, 0.98, '京腔', '威严'], action: ['抱臂而立', '指尖轻叩', '挑眉'],
    personaLayer: ['冷静果决', '言简意赅', '带走，审。', '警校第一名毕业，十年破案率全市最高。'], style: '电影胶片', accessory: '腕表' },
  { name: '道士高人', persona: '云游四方的道士高人，仙风道骨', en: 'wandering taoist master with immortal bearing', tags: ['古装', '道士', '神秘'], colors: ['#7a7f8a', '#e8e4da', '#1f4636'],
    body: ['男', '45岁沉稳', '长脸', '细长眼', '自然白', '高挑', '纤细', '眉间痣', '神秘'], hair: ['盘发', '银白', '中长'],
    makeup: ['素颜', 10, '无', '自然眉'], costume: ['道袍', '棉麻', '雾灰', '古代'], expression: ['沉思', 60],
    voice: ['沧桑大叔音', 0.82, 0.85, '标准普通话', '平静'], action: ['盘腿打坐', '手势克制', '扶额'],
    personaLayer: ['沉稳内敛', '文绉绉', '天机不可泄露。', '在终南山修行三十年，下山只为渡一个有缘人。'], style: '国风水墨', accessory: '金发簪' },
  { name: '偶像歌手', persona: '舞台上光芒四射的偶像歌手', en: 'radiant idol singer on stage', tags: ['现代', '舞台', '甜美'], colors: ['#f2a7bb', '#c9a45c', '#e8e4da'],
    body: ['女', '22岁青年', '心形脸', '桃花眼', '冷白皮', '标准', '纤细', '酒窝', '甜美'], hair: ['羊毛卷', '奶茶棕', '中长'],
    makeup: ['韩式水光', 50, '玫红', '平眉'], costume: ['晚礼服', '薄纱', '藕粉', '现代'], expression: ['大笑', 60],
    voice: ['甜美萝莉音', 1.18, 1.05, '台湾腔', '撒娇'], action: ['起舞旋转', '比心', '回眸'],
    personaLayer: ['活泼开朗', '软糯撒娇', '大家好，我是你们的星星！', '练习生五年出道，舞台下却是个社恐。'], style: '韩系清新', accessory: '流苏耳坠' },
  { name: '冷面王爷', persona: '权倾朝野的冷面王爷，生人勿近', en: 'cold-faced prince wielding great power', tags: ['古装', '王爷', '冷艳'], colors: ['#23232a', '#c9a45c', '#22355c'],
    body: ['男', '28岁成熟', '长脸', '丹凤眼', '冷白皮', '高挑', '匀称', '下颌线分明', '冷艳'], hair: ['盘发', '乌黑', '长发'],
    makeup: ['男士修容', 20, '无', '英气剑眉'], costume: ['飞鱼服', '刺绣锦缎', '玄黑', '古代'], expression: ['冷漠', 90],
    voice: ['威严帝王音', 0.78, 0.85, '标准普通话', '威严'], action: ['背手而立', '手势克制', '挑眉'],
    personaLayer: ['腹黑深沉', '文绉绉', '拖下去。', '先帝幼子，韬光养晦多年，只等一个时机。'], style: '电影胶片', accessory: '玉佩吊坠' },
  { name: '末世拾荒者', persona: '末世废墟中的拾荒者，忧郁而坚韧', en: 'melancholic yet resilient scavenger in post-apocalyptic ruins', tags: ['科幻', '末世', '忧郁'], colors: ['#7a5a3a', '#5a6b3a', '#23232a'],
    body: ['女', '28岁成熟', '菱形脸', '下垂眼', '蜜糖色', '标准', '健美', '雀斑', '忧郁'], hair: ['编发', '深棕', '长发'],
    makeup: ['伤痕妆', 80, '无', '英气剑眉'], costume: ['机能服', '机能面料', '墨绿', '近未来'], expression: ['疲惫', 60],
    voice: ['沙哑烟嗓', 0.88, 0.88, '标准普通话', '疲惫'], action: ['迎风而立', '握拳蓄势', '回眸'],
    personaLayer: ['沉稳内敛', '言简意赅', '活下去，就够了。', '灾变后独自穿越废土，寻找传说中的净土。'], style: '厚涂原画', accessory: '皮手套' },
];

const cardAssets: Asset[] = [
  // 保留 PRESETS 三条角色卡（整套替换，保留当前 id/姓名）
  ...PRESETS.map((p, i): Asset => ({
    id: `card-preset-${i}`, category: '角色卡', name: `${p.name} · ${p.tags.join('/')}`, tags: [...p.tags],
    promptZh: `角色卡：${p.persona}`,
    promptEn: `character card: ${['cold glamorous female spy in 1930s Shanghai, skilled fighter', 'modern corporate CEO, calm and calculating negotiator', 'jianghu swordswoman, chivalrous and swift with a blade'][i] ?? p.persona}`,
    colors: ['#c9a45c', '#23232a', '#a51f2d'],
    apply: patch(c => {
      const keep = { id: c.id, name: c.name };
      Object.assign(c, JSON.parse(JSON.stringify(p)), keep);
      c.example = false;
    }),
  })),
  ...CARD_SEEDS.map((s, i): Asset => ({
    id: `card-seed-${i}`, category: '角色卡', name: `${s.name} · ${s.tags.join('/')}`,
    tags: ['角色卡', ...s.tags],
    promptZh: `角色卡：${s.persona}；${s.body[8]}气质，${s.hair[1]}${s.hair[0]}，${s.costume[2]}${s.costume[0]}，${s.style}画风`,
    promptEn: `character card: ${s.en}, ${ART_STYLES.find(([n]) => n === s.style)?.[1] ?? 'photorealistic'}, full character sheet`,
    colors: s.colors,
    apply: patch(c => {
      c.persona = s.persona; c.tags = [...new Set(s.tags)]; c.example = false; c.imageUrl = undefined;
      c.body = { gender: s.body[0], age: s.body[1], faceShape: s.body[2], eyes: s.body[3], skin: s.body[4], height: s.body[5], build: s.body[6], feature: s.body[7], temperament: s.body[8] };
      c.hair = { style: s.hair[0], color: s.hair[1], length: s.hair[2] };
      c.makeup = { style: s.makeup[0], intensity: s.makeup[1], lip: s.makeup[2], brow: s.makeup[3] };
      c.costume = { outfit: s.costume[0], material: s.costume[1], color: s.costume[2], era: s.costume[3] };
      c.expression = { base: s.expression[0], intensity: s.expression[1] };
      c.voice = { timbre: s.voice[0], pitch: s.voice[1], rate: s.voice[2], accent: s.voice[3], emotion: s.voice[4] };
      c.action = { posture: s.action[0], gesture: s.action[1], signature: s.action[2] };
      c.personaLayer = { personality: s.personaLayer[0], speech: s.personaLayer[1], catchphrase: s.personaLayer[2], background: s.personaLayer[3] };
      setExtra(c, 'style', s.style);
      setExtra(c, 'accessory', s.accessory);
    }),
  })),
];

/* ============================ 汇总导出 ============================ */

/* 真实素材图（AI 生成自有素材，切自 4 张素材表，存 public/assets/）：
   精选条目映射真实缩略图，其余条目保留色卡示意。 */
/* 真实图只映射名称完全相符的条目（颜色+款式都对上），其余回色卡示意，不冒充。 */
const REAL_EXACT: Record<string, string> = {
  '乌黑大波浪': '/assets/hair-waves.webp',
  '乌黑高马尾': '/assets/hair-ponytail.webp',
  '乌黑丸子头': '/assets/hair-lowbun.webp',
  '乌黑手推波纹': '/assets/hair-fingerwave.webp',
  '乌黑波波头': '/assets/hair-bob.webp',
  '乌黑编发': '/assets/hair-braids.webp',
  '银白短发': '/assets/hair-silver.webp',
  '乌黑盘发': '/assets/hair-updo.webp',
  '正红旗袍': '/assets/demo-costume-qipao-red.webp',
  '月白汉服': '/assets/demo-costume-hanfu-white.webp',
  '墨绿汉服': '/assets/demo-costume-hanfu-green.webp',
  '月白西装套装': '/assets/demo-costume-suit-white.webp',
  '玄黑机能服': '/assets/demo-costume-techwear.webp',
  '中性表情': '/assets/demo-expr-neutral.webp',
  '微笑表情': '/assets/demo-expr-smile.webp',
  '冷漠表情': '/assets/demo-expr-cold.webp',
  '悲伤表情': '/assets/demo-expr-tears.webp',
  '惊讶表情': '/assets/demo-expr-surprise.webp',
  '沉思表情': '/assets/demo-expr-gentle.webp',
  '烟熏': '/assets/face-smoky.webp',
  '复古红唇': '/assets/face-redlip.webp',
};
function realImage(a: Asset): string | undefined {
  if (a.category === '角色卡') return a.name.startsWith('林清遥') ? '/assets/threeview-hanfu.webp' : undefined;
  return REAL_EXACT[a.name];
}
/** 工作台/舞台参数选项的真实缩略图（layer -> field -> value -> 图片）。 */
export const OPTION_THUMBS: Record<string, Record<string, Record<string, string>>> = {
  hair: { style: { '大波浪':'/assets/hair-waves.webp','高马尾':'/assets/hair-ponytail.webp','丸子头':'/assets/hair-lowbun.webp',
    '手推波纹':'/assets/hair-fingerwave.webp','波波头':'/assets/hair-bob.webp','短发':'/assets/hair-bob.webp',
    '编发':'/assets/hair-braids.webp','双马尾':'/assets/hair-braids.webp','盘发':'/assets/hair-updo.webp' },
    color: { '银白':'/assets/hair-silver.webp' } },
  costume: { outfit: { '旗袍':'/assets/costume-qipao.webp','汉服':'/assets/costume-hanfu.webp','襦裙':'/assets/costume-hanfu.webp',
    '西装套装':'/assets/costume-suit.webp','职业套裙':'/assets/costume-suit.webp','机能服':'/assets/costume-techwear.webp',
    '赛博装':'/assets/costume-techwear.webp','晚礼服':'/assets/costume-gown.webp','卫衣街头':'/assets/costume-street.webp',
    '铠甲':'/assets/costume-armor.webp','连衣裙':'/assets/costume-lolita.webp','精灵长裙':'/assets/costume-lolita.webp' } },
  makeup: { style: { '烟熏':'/assets/face-smoky.webp','复古红唇':'/assets/face-redlip.webp' } },
  expression: { base: { '中性':'/assets/face-neutral.webp','微笑':'/assets/face-smile.webp','冷漠':'/assets/face-cold.webp',
    '愤怒':'/assets/face-anger.webp','悲伤':'/assets/face-tears.webp','惊讶':'/assets/face-surprise.webp' } },
};


/* ================= 参考素材库结构复刻（四库 + 定妆五库） =================
   分类体系参考 anhao/ai-pose-gallery-zh 公开 README 的组织方式自建；
   图片全部自生成，不复制其图片与数据。见 docs/reference-library-replication.md。 */

export interface LibraryDef {
  key: string; label: string; group: '四库' | '定妆五库' | '预设';
  categories: string[]; note: string;
}
export const LIBRARIES: LibraryDef[] = [
  { key: 'character', label: '角色卡', group: '四库', note: '3:2 设定卡：左正/侧/背三视图 + 右服装拆解/材质/5色卡',
    categories: ['纯欲辣妹','泳装度假','甜美少女','礼服派对','国风雅韵','都市职场','街头潮酷','甜美哥特','幻想立绘','法式复古','日韩日常','学院制服','运动休闲'] },
  { key: 'pose', label: '姿势', group: '四库', note: '4体系 · 26分类 · 5视角 · 白模+Depth 双图字段',
    categories: ['站姿','行走','奔跑','跳跃','坐姿','跪姿','躺卧','回眸','伸展','舞蹈','武术','持械','抱臂','托腮','挥手','指向','拥抱','倚靠','蹲姿','侧卧','上半身特写','手势','表情配合','双人互动','群像站位','动态抓拍'] },
  { key: 'costume', label: '服装', group: '四库', note: '9分类（8季节/风格 + 中国历代子库）· 86细节标签体系（单品+颜色+材质+风格）',
    categories: ['春季','夏季','秋季','冬季','内衣睡衣','性感穿搭','泳装度假','派对礼服','中国历代'] },
  { key: 'portrait', label: '人像', group: '四库', note: '2分区（正脸参考/造型氛围）· 4发长 · 51细分发型',
    categories: ['正脸参考','造型氛围'] },
  { key: 'makeup', label: '妆容', group: '定妆五库', note: '角匠独有', categories: ['妆容'] },
  { key: 'expression', label: '表情', group: '定妆五库', note: '角匠独有', categories: ['表情'] },
  { key: 'voice', label: '声音', group: '定妆五库', note: '角匠独有', categories: ['声音'] },
  { key: 'accessory', label: '配饰', group: '定妆五库', note: '角匠独有', categories: ['配饰'] },
  { key: 'body', label: '本体', group: '定妆五库', note: '角匠独有：脸型/眼睛/肤色/气质/特征', categories: ['本体脸型'] },
  { key: 'style', label: '画风预设', group: '预设', note: '合成台 12 画风预设组织', categories: ['画风'] },
];
export const POSE_SYSTEMS = ['全身单人·标准','全身单人·性感','上半身单人','双人'];
export const POSE_ANGLES = ['正面','斜前','侧面','背面','俯视'];
export const HAIR_LENGTHS = ['短发','中发','中长发','长发'];
/** 51 细分发型目录（按发长分组自建）。 */
export const HAIRSTYLE_CATALOG: Record<string, string[]> = {
  '短发': ['寸头','短碎发','波波头','耳下短发','侧分短发','背头','油头','狼尾短发','公主切短发','羊毛卷短发','手推波纹','银白短发'],
  '中发': ['锁骨发','中分中发','空气刘海中发','丸子头','低盘发','半扎发','编发中发','羊毛卷','内扣中发','外翻中发','双马尾中发','高马尾中发','公主切中发'],
  '中长发': ['大波浪中长','长直发中长','低马尾','盘发','编发','公主切','空气刘海长发','狼尾','双麻花辫','半披发','古风发髻','手推波纹长','羊毛卷长'],
  '长发': ['超长直发','大波浪长发','高马尾','双马尾','长编发','古风长发','银白长发','公主切长发','空气刘海超长','卷发长发','低马尾长发','披发','发簪盘发'],
};
/** 服装 86 细节标签体系（单品+颜色+材质+风格，中英组织方式自建）。 */
export const COSTUME_TAG_SYSTEM: string[] = [
  '上衣','外套','连衣裙','半裙','长裤','短裤','套装','礼服','旗袍','汉服','西装','风衣','卫衣','毛衣','衬衫','吊带','泳装','睡衣','铠甲','制服',
  '玄黑','正红','月白','藏青','墨绿','香槟金','雾灰','酒红','天青','藕粉','姜黄','靛蓝','奶白','炭灰','军绿','驼色','宝蓝','玫红','紫棠','焦糖',
  '丝绸','棉麻','羊毛','皮革','雪纺','刺绣锦缎','牛仔布','针织','缎面','薄纱','粗花呢','机能面料','金属面料','羽绒',
  '现代','民国','古代','江湖','宫廷','职场','校园','街头','运动','度假','派对','幻想','科幻','赛博','复古','国风','甜美','冷艳','英气','清冷',
  '修身','宽松','高腰','开衩','露肩','长袖','短袖','无袖','立领','盘扣','刺绣','印花',
];
export const COSTUME_ITEM_TAGS = COSTUME_TAG_SYSTEM.slice(0,20);
export const COSTUME_COLOR_TAGS = COSTUME_TAG_SYSTEM.slice(20,40);
export const COSTUME_MATERIAL_TAGS = COSTUME_TAG_SYSTEM.slice(40,54);
const EXTRA_ITEMS=['运动套装','晚礼服','襦裙','宫装','侠客装','精灵长裙','家居服','连衣裙','西装套装','卫衣街头','睡衣居家'];
const EXTRA_MATERIALS=['雪纺','刺绣锦缎','机能面料','缎面','薄纱','棉麻','丝绸'];
function costumeFields(a:Asset){
  const hay=`${a.name} ${a.tags.join(' ')} ${a.promptZh}`;
  const pick=(list:string[])=>[...new Set(list.filter(t=>a.tags.includes(t)||hay.includes(t)))];
  const items=a.items?.length?a.items:pick([...COSTUME_ITEM_TAGS,...EXTRA_ITEMS]);
  const colorNames=a.colorNames?.length?a.colorNames:pick(COSTUME_COLOR_TAGS);
  const materials=a.materials?.length?a.materials:pick([...COSTUME_MATERIAL_TAGS,...EXTRA_MATERIALS]);
  return {items:items.length?items:undefined,colorNames:colorNames.length?colorNames:undefined,materials:materials.length?materials:undefined};
}
export const STYLE_PRESETS_12 = ['无预设','写实人像写真','日韩杂志画报','复古胶片写真','2.5D游戏原画','日系二次元插画','新海诚动画电影','黑白漫画网点','3D次世代渲染','3D潮玩手办','赛博朋克霓虹','角色设定集白底'];

/** 第一批角色卡真实图（3:2 设定卡，自生成）。 */
const NEW_CARD_ASSETS: Asset[] = [
  { id: 'card-real-hanfu-white', category: '角色卡', name: '林清遥 · 国风雅韵/月白汉服',
    tags: ['角色卡','国风雅韵','汉服','月白','清冷','写实摄影'],
    promptZh: '角色卡：清冷仙侠大师姐，月白刺绣汉服，盘发银簪，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: ethereal xianxia heroine, moon-white embroidered hanfu, updo with silver hairpin, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#f2eee2','#cfd8dc','#e8e4da','#ffffff','#b8c4c8'], image: '/assets/card-hanfu-white.webp',
    apply: patch(c => { c.persona='仙侠宗门大师姐，清冷出尘，月白汉服'; c.tags=['古装','仙侠','清冷'];
      c.costume={outfit:'汉服',material:'雪纺',color:'月白',era:'古代'}; c.hair={style:'盘发',color:'乌黑',length:'长发'};
      c.makeup={style:'古风妆',intensity:45,lip:'豆沙',brow:'弯月眉'}; c.body.temperament='清冷'; c.voice={timbre:'空灵仙女音',pitch:1.12,rate:0.88,accent:'标准普通话',emotion:'平静'};
      c.imageUrl=undefined; c.accessory='发簪'; c.style='写实摄影'; }) },
  { id: 'card-real-suit-white', category: '角色卡', name: '都市女总裁 · 都市职场/奶白西装',
    tags: ['角色卡','都市职场','西装','奶白','霸气','写实摄影'],
    promptZh: '角色卡：都市女总裁，奶白西装套装，低盘发，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: female CEO, cream-white tailored suit, low bun, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#f5efe0','#e8e4da','#b8b0a0','#17171c','#d9bc7a'], image: '/assets/card-suit-white.webp',
    apply: patch(c => { c.persona='雷厉风行的集团女总裁，谈判桌上寸步不让'; c.tags=['现代','职场','霸气'];
      c.costume={outfit:'西装套装',material:'羊毛',color:'奶白',era:'现代'}; c.hair={style:'盘发',color:'乌黑',length:'中长'};
      c.makeup={style:'欧美立体',intensity:55,lip:'枫叶红',brow:'英气剑眉'}; c.body.temperament='霸气'; c.voice={timbre:'低沉御姐音',pitch:0.85,rate:0.92,accent:'标准普通话',emotion:'威严'};
      c.imageUrl=undefined; c.accessory='腕表'; c.style='写实摄影'; }) },
  { id: 'card-real-qipao-red', category: '角色卡', name: '沈曼殊 · 法式复古/正红旗袍',
    tags: ['角色卡','法式复古','旗袍','正红','冷艳','民国'],
    promptZh: '角色卡：民国上海滩女特工，正红刺绣旗袍，手推波纹，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: 1930s Shanghai female spy, vermilion embroidered qipao, finger-wave hair, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#b51f2d','#17171c','#f2eee2','#1f4d3a','#d9bc7a'], image: '/assets/card-qipao-red.webp',
    apply: patch(c => { c.persona='民国上海滩女特工，冷艳，能打'; c.tags=['民国','特工','冷艳'];
      c.costume={outfit:'旗袍',material:'丝绸',color:'正红',era:'民国'}; c.hair={style:'手推波纹',color:'乌黑',length:'中长'};
      c.makeup={style:'复古红唇',intensity:75,lip:'正红',brow:'柳叶眉'}; c.body.temperament='冷艳'; c.voice={timbre:'低沉御姐音',pitch:0.88,rate:0.88,accent:'上海腔',emotion:'克制隐忍'};
      c.imageUrl=undefined; c.accessory='珍珠耳环'; c.style='电影胶片'; }) },
  { id: 'card-real-gown-black', category: '角色卡', name: '晚宴女王 · 礼服派对/玄黑晚礼服',
    tags: ['角色卡','礼服派对','晚礼服','玄黑','贵气','写实摄影'],
    promptZh: '角色卡：晚宴女王，玄黑缎面晚礼服，低盘发，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: gala queen, black satin evening gown, low bun, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#17171c','#3c3f45','#23232a','#c8ccda','#d9bc7a'], image: '/assets/card-gown-black.webp',
    apply: patch(c => { c.persona='红毯晚宴的女王，贵气逼人'; c.tags=['现代','晚宴','贵气'];
      c.costume={outfit:'晚礼服',material:'缎面',color:'玄黑',era:'现代'}; c.hair={style:'盘发',color:'乌黑',length:'中长'};
      c.makeup={style:'精致舞台',intensity:70,lip:'正红',brow:'柳叶眉'}; c.body.temperament='贵气'; c.voice={timbre:'知性女主播音',pitch:0.95,rate:0.92,accent:'标准普通话',emotion:'威严'};
      c.imageUrl=undefined; c.accessory='流苏耳坠'; c.style='写实摄影'; }) },

  { id: 'card-real-street', category: '角色卡', name: '街头少女阿澈 · 街头潮酷/炭灰卫衣工装裤',
    tags: ['角色卡','街头潮酷','卫衣街头','炭灰','英气','写实摄影'],
    promptZh: '角色卡：街头潮酷少女，炭灰做旧连帽卫衣配灰色工装裤，低马尾，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: streetwear girl, washed charcoal hoodie with grey cargo pants, low ponytail, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#23232a','#e8e4da','#a89f92','#b8bcc4','#d8d8dc'], image: '/assets/card-street.webp',
    apply: patch(c => { c.persona='街头滑板少女，酷飒随性，炭灰卫衣工装裤'; c.tags=['现代','街头','英气'];
      c.costume={outfit:'卫衣街头',material:'棉麻',color:'炭灰',era:'现代'}; c.hair={style:'低马尾',color:'乌黑',length:'长发'};
      c.makeup={style:'清透日常',intensity:30,lip:'豆沙',brow:'自然眉'}; c.body.temperament='英气'; c.voice={timbre:'清亮少女音',pitch:1.05,rate:1.05,accent:'标准普通话',emotion:'兴奋'};
      c.imageUrl=undefined; c.accessory='耳机'; c.style='写实摄影'; }) },
  { id: 'card-real-gothic', category: '角色卡', name: '哥特少女小夜 · 甜美哥特/黑粉洛丽塔',
    tags: ['角色卡','甜美哥特','连衣裙','玄黑','甜美','写实摄影'],
    promptZh: '角色卡：甜美哥特少女，黑粉蕾丝洛丽塔裙配蝴蝶结头饰，乌黑大波浪，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: sweet gothic lolita girl, black and pink lace dress with bow headdress, long black waves, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#d9a7b8','#17171c','#f2eee2','#5e1f2a','#b8bcc4'], image: '/assets/card-gothic.webp',
    apply: patch(c => { c.persona='甜美哥特少女，黑粉洛丽塔，神秘又软萌'; c.tags=['幻想','哥特','甜美'];
      c.costume={outfit:'连衣裙',material:'薄纱',color:'玄黑',era:'现代'}; c.hair={style:'大波浪',color:'乌黑',length:'长发'};
      c.makeup={style:'精致舞台',intensity:55,lip:'玫红',brow:'柳叶眉'}; c.body.temperament='神秘'; c.voice={timbre:'慵懒猫系音',pitch:1.0,rate:0.88,accent:'标准普通话',emotion:'平静'};
      c.imageUrl=undefined; c.accessory='蝴蝶结发夹'; c.style='写实摄影'; }) },
  { id: 'card-real-fantasy-elf', category: '角色卡', name: '精灵剑姬 · 幻想立绘/白金精灵战裙',
    tags: ['角色卡','幻想立绘','精灵长裙','月白','清冷','写实摄影'],
    promptZh: '角色卡：精灵剑姬，白金刺绣精灵战裙配青色披风与长剑，乌黑长直发尖耳，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: elven swordswoman, white and gold embroidered battle gown with teal cape and longsword, long black hair and pointed ears, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#f2eee2','#14555c','#17171c','#c9a45c','#e8e4da'], image: '/assets/card-fantasy-elf.webp',
    apply: patch(c => { c.persona='精灵王国剑姬，清冷凌厉，白金战裙佩长剑'; c.tags=['幻想','精灵','清冷'];
      c.costume={outfit:'精灵长裙',material:'薄纱',color:'月白',era:'幻想'}; c.hair={style:'长直发',color:'乌黑',length:'超长'};
      c.makeup={style:'韩式水光',intensity:40,lip:'豆沙',brow:'弯月眉'}; c.body.temperament='清冷'; c.voice={timbre:'空灵仙女音',pitch:1.12,rate:0.88,accent:'标准普通话',emotion:'平静'};
      c.imageUrl=undefined; c.accessory='佩剑'; c.style='写实摄影'; }) },
  { id: 'card-real-academy', category: '角色卡', name: '学院少女林小满 · 学院制服/藏青校服',
    tags: ['角色卡','学院制服','校服','藏青','甜美','写实摄影'],
    promptZh: '角色卡：学院少女，藏青西装校服配格纹百褶裙红领结，乌黑长直发，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: academy schoolgirl, navy blazer uniform with plaid pleated skirt and red bow, long black straight hair, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#1c2a4a','#f2eee2','#3a4666','#7a1f2d','#17171c'], image: '/assets/card-academy.webp',
    apply: patch(c => { c.persona='学院少女，藏青校服格纹裙，清纯甜美'; c.tags=['现代','校园','甜美'];
      c.costume={outfit:'校服',material:'棉麻',color:'藏青',era:'现代'}; c.hair={style:'长直发',color:'乌黑',length:'长发'};
      c.makeup={style:'日系透明感',intensity:35,lip:'蜜桃',brow:'平眉'}; c.body.temperament='甜美'; c.voice={timbre:'甜美萝莉音',pitch:1.2,rate:1.05,accent:'标准普通话',emotion:'撒娇'};
      c.imageUrl=undefined; c.accessory='蝴蝶结发夹'; c.style='写实摄影'; }) },
];


/* ================= 第二批真实素材（7 张素材表切图，名称与图严格对应） ================= */
type CostumeTuple = [string,string,string,string,string,string,string,string,string];
const BATCH2_COSTUMES: CostumeTuple[] = [
  // id, 名称, 图, 分类, 款式, 材质, 颜色, 年代, 英文
  ['costume-spring-floral-wrap','春季碎花裹身长裙','/assets/costume-spring-floral-wrap-dress.webp','春季','连衣裙','雪纺','藕粉','现代','spring floral wrap maxi dress'],
  ['costume-spring-trench','春季驼色风衣阔腿裤套装','/assets/costume-spring-beige-trench.webp','春季','风衣','棉麻','驼色','现代','beige trench coat with wide-leg trousers'],
  ['costume-spring-pink-knit','春季粉色针织开衫套装','/assets/costume-spring-pink-knit-set.webp','春季','毛衣休闲','针织','藕粉','现代','pink knit cardigan lounge set'],
  ['costume-spring-shirt-jeans','春季白衬衫牛仔裤','/assets/costume-spring-white-shirt-jeans.webp','春季','牛仔套装','牛仔布','月白','现代','white shirt with blue jeans'],
  ['costume-spring-mint-blazer','春季薄荷绿西装套装','/assets/costume-spring-mint-blazer.webp','春季','西装套装','羊毛','墨绿','现代','mint green blazer suit'],
  ['costume-spring-cherry-hanfu','春季粉色樱花汉服','/assets/costume-spring-pink-cherry-hanfu.webp','春季','汉服','雪纺','藕粉','古代','pink cherry-blossom hanfu'],
  ['costume-spring-cardigan-skirt','春季米色针织开衫缎面长裙','/assets/costume-spring-beige-cardigan-skirt.webp','春季','毛衣休闲','针织','奶白','现代','beige cardigan with satin maxi skirt'],
  ['costume-spring-denim-dress','春季牛仔连衣裙','/assets/costume-spring-denim-dress.webp','春季','连衣裙','牛仔布','靛蓝','现代','belted denim dress'],
  ['costume-summer-floral-slip','夏季碎花吊带长裙','/assets/costume-summer-floral-slip-dress.webp','夏季','连衣裙','雪纺','藕粉','现代','summer floral slip maxi dress'],
  ['costume-summer-linen','夏季亚麻衬衫短裤套装','/assets/costume-summer-linen-shirt-shorts.webp','夏季','牛仔套装','棉麻','奶白','现代','linen shirt and shorts set'],
  ['costume-summer-crochet-beach','夏季白色钩针沙滩长裙','/assets/costume-summer-crochet-beach-dress.webp','夏季','连衣裙','棉麻','月白','现代','white crochet beach dress'],
  ['costume-summer-green-skirt','夏季白T绿碎花长裙','/assets/costume-summer-tee-green-floral-skirt.webp','夏季','连衣裙','棉麻','墨绿','现代','white tee with green floral maxi skirt'],
  ['costume-summer-floral-qipao','夏季牡丹印花短旗袍','/assets/costume-summer-floral-qipao.webp','夏季','旗袍','丝绸','月白','民国','peony-print short qipao'],
  ['costume-summer-tennis','夏季白色网球运动套装','/assets/costume-summer-tennis-set.webp','夏季','运动套装','机能面料','月白','现代','white tennis outfit set'],
  ['costume-summer-satin-slip','夏季象牙白缎面吊带裙','/assets/costume-summer-ivory-satin-slip.webp','夏季','晚礼服','缎面','奶白','现代','ivory satin slip dress'],
  ['costume-summer-crochet-resort','夏季钩针度假套装草帽','/assets/costume-summer-crochet-resort-set.webp','夏季','连衣裙','棉麻','奶白','现代','crochet resort set with straw hat'],
  ['costume-historic-han','汉制红白曲裾深衣','/assets/costume-historic-han-red-cream.webp','中国历代','汉服','刺绣锦缎','正红','古代','Han dynasty red and cream quju robe'],
  ['costume-historic-tang','唐制红金齐胸襦裙披帛','/assets/costume-historic-tang-red-gold.webp','中国历代','襦裙','刺绣锦缎','正红','古代','Tang dynasty red gold ruqun with shawl'],
  ['costume-historic-song','宋制天青褙子长裙','/assets/costume-historic-song-pale-blue.webp','中国历代','汉服','雪纺','天青','古代','Song dynasty pale blue beizi outfit'],
  ['costume-historic-ming','明制蓝织金袄裙马面裙','/assets/costume-historic-ming-mamian.webp','中国历代','汉服','刺绣锦缎','藏青','古代','Ming dynasty blue brocade top with mamian skirt'],
  ['costume-historic-qing','清制蓝绣花氅衣长裙','/assets/costume-historic-qing-blue-teal.webp','中国历代','宫装','刺绣锦缎','藏青','古代','Qing dynasty blue embroidered changyi gown'],
  ['costume-historic-republic','民国月白牡丹长旗袍','/assets/costume-historic-republic-floral-qipao.webp','中国历代','旗袍','丝绸','月白','民国','Republican-era moon-white peony long qipao'],
  ['costume-historic-dunhuang','敦煌飞天彩带舞裙','/assets/costume-historic-dunhuang-apsara.webp','中国历代','精灵长裙','薄纱','天青','古代','Dunhuang flying apsara ribbon dance dress'],
  ['costume-historic-wuxia','江湖侠客灰白劲装佩刀','/assets/costume-historic-wuxia-swordsman.webp','中国历代','侠客装','棉麻','雾灰','古代','wuxia swordsman grey-white outfit with saber'],
];
const batch2CostumeAssets: Asset[] = BATCH2_COSTUMES.map(([id,name,image,cat,outfit,material,color,era,en]): Asset => ({
  id, category:'服装', name, image, taxonomyCategory:cat, subcategory:cat, season:cat,
  tags:['服装',cat,outfit,material,color,'真实素材'],
  promptZh:`服装：${name}，${material}材质，${era}风格，隐形人台整套展示、面料纹理真实`,
  promptEn:`outfit: ${en}, ${MATERIAL_EN[material]||material}, invisible mannequin full set, realistic fabric texture`,
  colors:['#e8e4da','#c9a45c','#7a7f8a'],
  apply: patch(c => { c.costume={outfit,material,color,era}; }),
}));

type PoseTuple = [string,string,string,string,string,string,'posture'|'gesture'|'signature',string];
const BATCH2_POSES: PoseTuple[] = [
  ['pose-full-standing','全身站姿白模','/assets/pose-full-standing.webp','站姿','全身单人·标准','斜前','posture','挺拔站姿'],
  ['pose-full-walking','全身行走白模','/assets/pose-full-walking.webp','行走','全身单人·标准','斜前','posture','潇洒迈步'],
  ['pose-full-running','全身奔跑白模','/assets/pose-full-running.webp','奔跑','全身单人·标准','侧面','posture','奔跑追逐'],
  ['pose-full-jumping','全身跃起举臂白模','/assets/pose-full-jumping.webp','跳跃','全身单人·标准','正面','posture','跃起腾空'],
  ['pose-full-sitting','全身坐姿白模','/assets/pose-full-sitting.webp','坐姿','全身单人·标准','斜前','posture','端庄坐姿'],
  ['pose-full-kneeling','全身跪姿白模','/assets/pose-full-kneeling.webp','跪姿','全身单人·标准','斜前','posture','跪坐行礼'],
  ['pose-full-back','全身背面站姿白模','/assets/pose-full-back-standing.webp','站姿','全身单人·标准','背面','posture','侧身回望'],
  ['pose-full-dance','全身舞蹈白模','/assets/pose-full-dance.webp','舞蹈','全身单人·标准','正面','posture','起舞旋转'],
  ['pose-upper-crossed','上半身抱臂白模','/assets/pose-upper-crossed-arms.webp','抱臂','上半身单人','正面','posture','抱臂而立'],
  ['pose-upper-chin','上半身托腮沉思白模','/assets/pose-upper-chin-think.webp','托腮','上半身单人','正面','gesture','托腮'],
  ['pose-upper-waving','上半身挥手白模','/assets/pose-upper-waving.webp','挥手','上半身单人','正面','gesture','挥手'],
  ['pose-upper-pointing','上半身指向镜头白模','/assets/pose-upper-pointing.webp','指向','上半身单人','正面','gesture','手势丰富'],
  ['pose-upper-hips','上半身叉腰白模','/assets/pose-upper-hands-on-hips.webp','上半身特写','上半身单人','正面','posture','单手叉腰'],
  ['pose-upper-prayer','上半身双手合十白模','/assets/pose-upper-prayer-hands.webp','手势','上半身单人','正面','signature','抱拳行礼'],
  ['pose-upper-phone','上半身低头看手机白模','/assets/pose-upper-holding-phone.webp','手势','上半身单人','正面','gesture','举手机自拍'],
  ['pose-upper-chin-side','上半身侧托下巴审视白模','/assets/pose-upper-chin-think-side.webp','托腮','上半身单人','斜前','gesture','托下巴'],
];
const batch2PoseAssets: Asset[] = BATCH2_POSES.map(([id,name,image,cat,system,angle,field,value],i): Asset => ({
  id, category:'姿势动作', name, image, taxonomyCategory:cat, subcategory:cat, system, angle,
  poseNo:`B2-${String(i+1).padStart(2,'0')}`, groupId:`pose-${cat}`,
  depthImage:image.replace('.webp','-depth.webp'),
  tags:['姿势动作',cat,system,angle,'白模','深度图','真实素材'],
  promptZh:`姿势动作：${name}，${system}，${angle}视角，素体白模参考，肢体比例自然、重心稳定`,
  promptEn:`pose reference: ${name}, featureless white mannequin, ${angle} view, natural proportions, stable balance`,
  colors:['#e8e8ea','#b8bcc4','#23232a'],
  apply: patch(c => { c.action[field]=value; }),
}));

type PortraitTuple = [string,string,string,string,string,string];
const BATCH2_PORTRAITS: PortraitTuple[] = [
  ['portrait-long-straight','乌黑超长直发正脸','/assets/portrait-long-straight.webp','长发','长直发','乌黑'],
  ['portrait-long-waves','乌黑大波浪长发造型','/assets/portrait-long-waves.webp','长发','大波浪','乌黑'],
  ['portrait-long-high-pony','乌黑高马尾长发正脸','/assets/portrait-long-high-ponytail.webp','长发','高马尾','乌黑'],
  ['portrait-long-low-pony','乌黑侧低马尾长发','/assets/portrait-long-low-ponytail.webp','长发','低马尾','乌黑'],
  ['portrait-long-braids','乌黑双麻花辫正脸','/assets/portrait-long-twin-braids.webp','长发','编发','乌黑'],
  ['portrait-long-curls','乌黑半扎公主卷长发','/assets/portrait-long-princess-curls.webp','长发','大波浪','乌黑'],
  ['portrait-long-wet','乌黑湿发长发造型','/assets/portrait-long-wet-look.webp','长发','长直发','乌黑'],
  ['portrait-long-layered','乌黑空气刘海层次长发','/assets/portrait-long-layered-bangs.webp','长发','空气刘海长发','乌黑'],
  ['portrait-short-pixie','乌黑精灵短发正脸','/assets/portrait-short-pixie.webp','短发','短发','乌黑'],
  ['portrait-short-sleek-bob','乌黑顺直波波头正脸','/assets/portrait-short-sleek-bob.webp','短发','波波头','乌黑'],
  ['portrait-short-messy-bob','乌黑碎刘海蓬松短发','/assets/portrait-short-messy-bob.webp','短发','短发','乌黑'],
  ['portrait-short-ear','乌黑耳下顺直短发','/assets/portrait-short-ear-length.webp','短发','波波头','乌黑'],
  ['portrait-short-silver-pixie','银白精灵短发正脸','/assets/portrait-short-silver-pixie.webp','短发','短发','银白'],
  ['portrait-short-mushroom','乌黑齐刘海蘑菇头','/assets/portrait-short-mushroom-bob.webp','短发','波波头','乌黑'],
  ['portrait-short-curly','乌黑羊毛卷短发','/assets/portrait-short-curly-short.webp','短发','羊毛卷','乌黑'],
  ['portrait-short-slicked','乌黑湿感背头短发','/assets/portrait-short-slicked-back.webp','短发','背头','乌黑'],
];
const batch2PortraitAssets: Asset[] = BATCH2_PORTRAITS.map(([id,name,image,hairLength,style,color],i): Asset => ({
  id, category:'发型', name, image, taxonomyCategory:i%2?'造型氛围':'正脸参考',
  subcategory:hairLength, section:i%2?'造型氛围':'正脸参考', hairLength, hairstyle:style,
  featured:i%4===0, popular:i%3===0,
  tags:['人像',hairLength,style,color,'真实素材'],
  promptZh:`人像发型：${name}，${hairLength}，发丝根根分明、光泽自然，正脸参考`,
  promptEn:`portrait hairstyle reference: ${name}, individual strands, natural shine, front-facing reference`,
  colors:[color==='银白'?'#d8d8dc':'#1a1512','#c9a45c','#f0d2b8'],
  apply: patch(c => { c.hair={style,color,length:hairLength==='长发'?'长发':'短发'}; }),
}));
const BATCH2_ASSETS: Asset[] = [...batch2CostumeAssets, ...batch2PoseAssets, ...batch2PortraitAssets];

/* 追加批：秋季/冬季服装、中发人像、动态姿势（名称与图严格对应） */
const BATCH3_COSTUMES: CostumeTuple[] = [
  ['costume-autumn-camel-coat','秋季驼色长大衣套装','/assets/costume-autumn-camel-coat.webp','秋季','风衣','羊毛','驼色','现代','camel long wool coat outfit'],
  ['costume-autumn-plaid','秋季格纹西装百褶裙套装','/assets/costume-autumn-plaid-skirt-suit.webp','秋季','职业套裙','粗花呢','酒红','现代','plaid blazer and pleated skirt suit'],
  ['costume-autumn-cable-knit','秋季米色麻花毛衣牛仔裤','/assets/costume-autumn-cable-knit-jeans.webp','秋季','毛衣休闲','针织','奶白','现代','cream cable-knit sweater with jeans'],
  ['costume-autumn-leather','秋季黑色皮夹克套装','/assets/costume-autumn-leather-jacket.webp','秋季','皮夹克','皮革','玄黑','现代','black leather biker jacket outfit'],
  ['costume-autumn-wine-dress','秋季酒红裹身长裙','/assets/costume-autumn-wine-wrap-dress.webp','秋季','连衣裙','针织','酒红','现代','wine-red wrap maxi dress'],
  ['costume-autumn-tweed','秋季粗花呢西装套装','/assets/costume-autumn-tweed-suit.webp','秋季','西装套装','粗花呢','驼色','现代','brown tweed suit set'],
  ['costume-autumn-scarf','秋季格纹围巾开衫套装','/assets/costume-autumn-cardigan-scarf.webp','秋季','毛衣休闲','针织','驼色','现代','plaid scarf with cardigan outfit'],
  ['costume-autumn-leather-skirt','秋季针织上衣皮百褶裙长靴','/assets/costume-autumn-knit-leather-skirt.webp','秋季','毛衣休闲','皮革','驼色','现代','knit sweater with brown leather pleated skirt and boots'],
  ['costume-winter-puffer','冬季白色连帽羽绒服套装','/assets/costume-winter-white-puffer.webp','冬季','羽绒服','羽绒面料','月白','现代','white hooded puffer jacket set'],
  ['costume-winter-black-coat','冬季黑色系带羊毛大衣','/assets/costume-winter-black-wool-coat.webp','冬季','风衣','羊毛','玄黑','现代','black belted wool coat'],
  ['costume-winter-parka','冬季毛领派克大衣','/assets/costume-winter-fur-parka.webp','冬季','羽绒服','棉麻','驼色','现代','fur-hood parka coat'],
  ['costume-winter-red-knit','冬季正红针织套装长靴','/assets/costume-winter-red-knit-set.webp','冬季','毛衣休闲','针织','正红','现代','red knit sweater and skirt set with boots'],
  ['costume-winter-ski','冬季红白蓝滑雪服','/assets/costume-winter-ski-suit.webp','冬季','运动套装','机能面料','正红','现代','red white blue ski suit'],
  ['costume-winter-camel-scarf','冬季驼色大衣格纹围巾','/assets/costume-winter-camel-coat-scarf.webp','冬季','风衣','羊毛','驼色','现代','camel coat with plaid scarf'],
  ['costume-winter-vest','冬季黑色长款羽绒马甲','/assets/costume-winter-black-puffer-vest.webp','冬季','羽绒服','羽绒面料','玄黑','现代','black long puffer vest outfit'],
  ['costume-winter-cream-coat','冬季奶白系带长大衣','/assets/costume-winter-cream-wrap-coat.webp','冬季','风衣','羊毛','奶白','现代','cream belted wrap coat'],
];
const BATCH3_POSES: PoseTuple[] = [
  ['pose-dynamic-kick','动态高抬腿踢击白模','/assets/pose-dynamic-high-kick.webp','武术','全身单人·标准','侧面','posture','跃起腾空'],
  ['pose-dynamic-sword','动态持剑弓步白模','/assets/pose-dynamic-sword.webp','持械','全身单人·标准','斜前','signature','拔剑出鞘'],
  ['pose-dynamic-stretch','动态坐地侧拉伸白模','/assets/pose-dynamic-stretch.webp','伸展','全身单人·标准','侧面','posture','盘腿打坐'],
  ['pose-dynamic-crouch','动态蹲姿白模','/assets/pose-dynamic-crouch.webp','蹲姿','全身单人·标准','斜前','posture','端庄坐姿'],
  ['pose-dynamic-lean','动态倚墙站姿白模','/assets/pose-dynamic-leaning-wall.webp','倚靠','全身单人·标准','斜前','posture','慵懒倚靠'],
  ['pose-dynamic-dance','动态长裙旋转舞白模','/assets/pose-dynamic-skirt-dance.webp','舞蹈','全身单人·标准','斜前','posture','起舞旋转'],
  ['pose-dynamic-archery','动态拉弓射箭白模','/assets/pose-dynamic-archery.webp','持械','全身单人·标准','正面','signature','拔剑出鞘'],
  ['pose-dynamic-ballet','动态芭蕾抬腿白模','/assets/pose-dynamic-ballet.webp','舞蹈','全身单人·标准','侧面','posture','芭蕾踮脚'],
];
const BATCH3_PORTRAITS: PortraitTuple[] = [
  ['portrait-mid-straight','乌黑中分锁骨直发','/assets/portrait-mid-straight.webp','中发','长直发','乌黑'],
  ['portrait-mid-waves','乌黑锁骨大波浪中发','/assets/portrait-mid-waves.webp','中发','大波浪','乌黑'],
  ['portrait-mid-low-pony','乌黑低马尾中发','/assets/portrait-mid-low-ponytail.webp','中发','低马尾','乌黑'],
  ['portrait-mid-half-up','乌黑半扎发中发','/assets/portrait-mid-half-up.webp','中发','丸子头','乌黑'],
  ['portrait-mid-curly','乌黑羊毛卷中发','/assets/portrait-mid-curly.webp','中发','羊毛卷','乌黑'],
  ['portrait-mid-side-part','乌黑侧分内扣中发','/assets/portrait-mid-side-part.webp','中发','长直发','乌黑'],
  ['portrait-mid-braid','乌黑侧麻花辫中发','/assets/portrait-mid-side-braid.webp','中发','编发','乌黑'],
  ['portrait-mid-bangs','乌黑空气刘海中发','/assets/portrait-mid-bangs.webp','中发','空气刘海长发','乌黑'],
];

const batch3Assets: Asset[] = [
  ...BATCH3_COSTUMES.map(([id,name,image,cat,outfit,material,color,era,en]): Asset => ({
    id, category:'服装', name, image, taxonomyCategory:cat, subcategory:cat, season:cat,
    tags:['服装',cat,outfit,material,color,'真实素材'],
    promptZh:`服装：${name}，${material}材质，${era}风格，隐形人台整套展示、面料纹理真实`,
    promptEn:`outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors:['#e8e4da','#c9a45c','#7a7f8a'],
    apply: patch(c => { c.costume={outfit,material,color,era}; }),
  })),
  ...BATCH3_POSES.map(([id,name,image,cat,system,angle,field,value],i): Asset => ({
    id, category:'姿势动作', name, image, taxonomyCategory:cat, subcategory:cat, system, angle,
    poseNo:`B3-${String(i+1).padStart(2,'0')}`, groupId:`pose-${cat}`,
    depthImage:image.replace('.webp','-depth.webp'),
    tags:['姿势动作',cat,system,angle,'白模','深度图','真实素材'],
    promptZh:`姿势动作：${name}，${system}，${angle}视角，素体白模参考，肢体比例自然、重心稳定`,
    promptEn:`pose reference: ${name}, featureless white mannequin, ${angle} view`,
    colors:['#e8e8ea','#b8bcc4','#23232a'],
    apply: patch(c => { c.action[field]=value; }),
  })),
  ...BATCH3_PORTRAITS.map(([id,name,image,hairLength,style,color],i): Asset => ({
    id, category:'发型', name, image, taxonomyCategory:i%2?'造型氛围':'正脸参考',
    subcategory:hairLength, section:i%2?'造型氛围':'正脸参考', hairLength, hairstyle:style,
    featured:i%4===0, popular:i%3===0,
    tags:['人像',hairLength,style,color,'真实素材'],
    promptZh:`人像发型：${name}，${hairLength}，发丝根根分明、光泽自然，正脸参考`,
    promptEn:`portrait hairstyle reference: ${name}, individual strands, natural shine`,
    colors:['#1a1512','#c9a45c','#f0d2b8'],
    apply: patch(c => { c.hair={style,color,length:'中长'}; }),
  })),
];


const LIBRARY_OF: Record<AssetCategory, [string, string]> = {
  '角色卡': ['character','角色卡'], '姿势动作': ['pose','姿势'], '服装': ['costume','服装'],
  '发型': ['portrait','人像'], '妆容': ['makeup','妆容'], '表情': ['expression','表情'],
  '声音': ['voice','声音'], '配饰': ['accessory','配饰'], '本体脸型': ['body','本体'], '画风': ['style','画风预设'],
};
function characterCategory(a: Asset): string {
  const t = a.name + a.tags.join(' ');
  if (/泳装|度假/.test(t)) return '泳装度假';
  if (/礼服|晚宴|偶像/.test(t)) return '礼服派对';
  if (/汉服|古装|江湖|宫廷|贵妃|王爷|道士|侠|仙|国风/.test(t)) return '国风雅韵';
  if (/总裁|职场|刑警|教师|宇航/.test(t)) return '都市职场';
  if (/街头|电竞|赛博|黑客/.test(t)) return '街头潮酷';
  if (/哥特|暗黑|末世/.test(t)) return '甜美哥特';
  if (/精灵|魔法|机甲|幻想/.test(t)) return '幻想立绘';
  if (/民国|旗袍|港风|复古|军阀|舞女/.test(t)) return '法式复古';
  if (/校园|学霸|少女/.test(t)) return '学院制服';
  if (/运动/.test(t)) return '运动休闲';
  if (/甜美|萝莉/.test(t)) return '甜美少女';
  if (/日韩|韩系/.test(t)) return '日韩日常';
  return '都市职场';
}
function poseCategory(a: Asset): string {
  const t = a.name + a.tags.join(' ');
  const map: [RegExp, string][] = [
    [/回眸|回望/, '回眸'], [/奔跑|追逐/, '奔跑'], [/跃起|跳/, '跳跃'], [/跪/, '跪姿'],
    [/躺|侧卧/, '躺卧'], [/蹲/, '蹲姿'], [/舞蹈|起舞|芭蕾|探戈|水袖/, '舞蹈'],
    [/剑|拳|闪避|抱拳/, '武术'], [/抱臂/, '抱臂'], [/托腮|托下巴/, '托腮'],
    [/挥手/, '挥手'], [/指向|竖.*拇指/, '指向'], [/倚靠|倚墙/, '倚靠'],
    [/伸懒腰|伸展/, '伸展'], [/迈步|行走|踱步|前行/, '行走'], [/坐|沙发|盘腿/, '坐姿'],
    [/抱|拥/, '拥抱'], [/特写/, '上半身特写'], [/挑眉|扶额|轻笑/, '表情配合'],
    [/手势|撩发|推眼镜|比心|摊手|抵唇|叩|端杯|翻书|自拍|看表/, '手势'],
  ];
  for (const [re, cat] of map) if (re.test(t)) return cat;
  return '站姿';
}
function costumeCategory(a: Asset): string {
  const t = a.name + a.tags.join(' ');
  if (/汉服|襦裙|宫装|侠客|道袍|飞鱼|铠甲|古装|旗袍|中山装|长衫|军阀/.test(t)) return '中国历代';
  if (/泳装/.test(t)) return '泳装度假';
  if (/睡衣/.test(t)) return '内衣睡衣';
  if (/晚礼服|连衣裙/.test(t)) return '派对礼服';
  if (/羽绒|毛衣/.test(t)) return '冬季';
  if (/风衣|西装|职业/.test(t)) return '秋季';
  if (/卫衣|牛仔|校服|运动/.test(t)) return '春季';
  return '夏季';
}
function enrichAsset(a: Asset, idx: number): Asset {
  const [library, libraryLabel] = LIBRARY_OF[a.category];
  const base: Asset = { ...a, tags: [...new Set(a.tags)], library, libraryLabel, palette: a.colors, thumb: a.image,
    source: 'self-generated', searchText: `${a.name} ${a.tags.join(' ')} ${a.promptZh} ${a.promptEn}`.toLowerCase(),
    angle: '正面', groupId: a.id, nsfw: false };
  if (library === 'character') {
    const cat = a.tags.find(t => LIBRARIES[0].categories.includes(t)) || characterCategory(a);
    return { ...base, taxonomyCategory: cat, subcategory: a.tags.find(t=>t!==cat&&t!=='角色卡'&&t!=='真实素材') || a.style || '写实摄影',
      style: a.tags.includes('电影胶片') ? '电影胶片' : '写实摄影',
      gender: /总裁|侠客|军阀|王爷|道士|电竞|宇航/.test(a.name) && !/女/.test(a.name) ? '男' : '女',
      outfitSummary: a.promptZh, breakdown: '三视图 + 隐形人台服装拆解 + 材质特写 + 5色卡',
      nsfw: cat === '纯欲辣妹' || cat === '泳装度假' };
  }
  if (library === 'pose') {
    const cat = a.taxonomyCategory || poseCategory(a);
    const upper = /托腮|手势|挑眉|扶额|比心|推眼镜|撩发|抵唇|特写/.test(a.name);
    return { ...base, taxonomyCategory: cat, subcategory: a.system || (upper ? '上半身单人' : '全身单人·标准'),
      system: a.system || (upper ? '上半身单人' : '全身单人·标准'),
      poseNo: a.poseNo || `P${String(idx + 1).padStart(3, '0')}`, angle: a.angle || '正面',
      groupId: a.groupId || `pose-${cat}`, depthImage: a.depthImage };
  }
  if (library === 'costume') {
    const cat = a.taxonomyCategory || costumeCategory(a);
    const cf = costumeFields(a);
    return { ...base, taxonomyCategory: cat, subcategory: cf.items?.[0] || '整套穿搭', season: cat, ...cf,
      nsfw: a.nsfw ?? (cat === '内衣睡衣' || cat === '性感穿搭' || cat === '泳装度假') };
  }
  if (library === 'portrait') {
    const lenTag = a.tags.find(t => ['超长','长发','中长','短发'].includes(t)) || '长发';
    const hairLength = a.hairLength || (lenTag === '超长' ? '长发' : lenTag === '中长' ? '中长发' : lenTag);
    const style = a.hairstyle || a.tags[1] || a.name;
    const section = a.section || (idx % 2 ? '造型氛围' : '正脸参考');
    return { ...base, taxonomyCategory: a.taxonomyCategory || section,
      subcategory: hairLength, section,
      hairLength, hairstyle: style, featured: a.featured ?? idx % 7 === 0, popular: a.popular ?? idx % 5 === 0 };
  }
  return { ...base, taxonomyCategory: a.category, subcategory: a.tags[1] || a.category };
}

/** 当前服装的真实图（颜色+款式完全相符才返回，不冒充）。 */
export function costumeRealImage(costume: { outfit: string; color: string }): string | undefined {
  const key = `${costume.color}${costume.outfit}`;
  const map: Record<string, string> = {
    '月白汉服': '/assets/demo-costume-hanfu-white.webp',
    '墨绿汉服': '/assets/demo-costume-hanfu-green.webp',
    '正红旗袍': '/assets/demo-costume-qipao-red.webp',
    '奶白西装套装': '/assets/demo-costume-suit-white.webp',
    '月白西装套装': '/assets/demo-costume-suit-white.webp',
    '玄黑晚礼服': '/assets/demo-costume-gown-black.webp',
    '炭灰机能服': '/assets/demo-costume-techwear.webp',
    '雾灰机能服': '/assets/demo-costume-techwear.webp',
    '玄黑机能服': '/assets/demo-costume-techwear.webp',
  };
  return map[key];
}

/* ================= 追加批：妆容/配饰/礼服/中长发人像（4 表切图） ================= */
type MakeupTuple = [string,string,string,string,number,string,string,string];
const BATCH4_MAKEUP: MakeupTuple[] = [
  ['makeup-real-bare','素颜裸妆','/assets/makeup-bare.webp','素颜',10,'裸粉','自然眉','bare no-makeup look'],
  ['makeup-real-fresh','清透日常粉嫩妆','/assets/makeup-fresh-pink.webp','清透日常',30,'蜜桃','自然眉','fresh pink daily makeup'],
  ['makeup-real-smoky','烟熏妆','/assets/makeup-smoky.webp','烟熏',65,'奶茶','平眉','smoky eye makeup'],
  ['makeup-real-redlip','复古红唇妆','/assets/makeup-vintage-redlip.webp','复古红唇',75,'正红','柳叶眉','vintage red-lip makeup'],
  ['makeup-real-japanese','日系透明感妆','/assets/makeup-japanese-sheer.webp','日系透明感',35,'蜜桃','平眉','japanese sheer translucent makeup'],
  ['makeup-real-huadian','花钿古风妆','/assets/makeup-huadian.webp','花钿妆',55,'正红','弯月眉','huadian classical chinese makeup'],
  ['makeup-real-stage','精致舞台金闪妆','/assets/makeup-stage-gold.webp','精致舞台',70,'玫红','柳叶眉','glamorous stage makeup with gold glitter'],
  ['makeup-real-korean','韩式水光妆','/assets/makeup-korean-dewy.webp','韩式水光',40,'蜜桃','平眉','korean dewy glass-skin makeup'],
];
type AccessoryTuple = [string,string,string,string,string,string];
const BATCH4_ACCESSORIES: AccessoryTuple[] = [
  ['accessory-real-pearl-earrings','珍珠耳环','/assets/accessory-pearl-earrings.webp','耳饰','珍珠耳环','pearl drop earrings'],
  ['accessory-real-jade-hairpin','玉簪','/assets/accessory-jade-hairpin.webp','发饰','发簪','jade peony hairpin'],
  ['accessory-real-pearl-necklace','珍珠项链','/assets/accessory-pearl-necklace.webp','项饰','项链','gold pearl pendant necklace'],
  ['accessory-real-silk-scarf','印花丝巾','/assets/accessory-silk-scarf.webp','围巾','丝巾','floral silk scarf'],
  ['accessory-real-beret','黑色贝雷帽','/assets/accessory-beret.webp','帽子','贝雷帽','black wool beret'],
  ['accessory-real-sunglasses','玳瑁墨镜','/assets/accessory-sunglasses.webp','眼镜','墨镜','tortoiseshell sunglasses'],
  ['accessory-real-handbag','焦糖手提包','/assets/accessory-handbag.webp','手持','手提包','caramel leather handbag'],
  ['accessory-real-bracelet','银链手链','/assets/accessory-silver-bracelet.webp','腕饰','手链','silver chain bracelet'],
];
const BATCH4_GOWNS: CostumeTuple[] = [
  ['costume-gown-red-strapless','正红抹胸开衩晚礼服','/assets/costume-gown-red-strapless.webp','派对礼服','晚礼服','缎面','正红','现代','red strapless satin evening gown with slit'],
  ['costume-gown-black-mermaid','玄黑鱼尾晚礼服','/assets/costume-gown-black-mermaid.webp','派对礼服','晚礼服','缎面','玄黑','现代','black mermaid evening gown'],
  ['costume-gown-champagne-sequin','香槟金亮片吊带晚礼服','/assets/costume-gown-champagne-sequin.webp','派对礼服','晚礼服','薄纱','香槟金','现代','champagne sequin slip gown'],
  ['costume-gown-blue-tulle','天青薄纱蓬裙礼服','/assets/costume-gown-blue-tulle.webp','派对礼服','晚礼服','薄纱','天青','现代','sky blue tulle ball gown'],
  ['costume-gown-white-lace','月白蕾丝长袖婚纱礼服','/assets/costume-gown-white-lace.webp','派对礼服','晚礼服','薄纱','月白','现代','white lace long-sleeve wedding gown'],
  ['costume-gown-pink-tulle','藕粉薄纱蓬裙礼服','/assets/costume-gown-pink-tulle.webp','派对礼服','晚礼服','薄纱','藕粉','现代','pink tulle ball gown'],
  ['costume-gown-green-velvet','墨绿丝绒长袖晚礼服','/assets/costume-gown-green-velvet.webp','派对礼服','晚礼服','缎面','墨绿','现代','emerald velvet long-sleeve gown'],
  ['costume-gown-gold-short','香槟金亮片短礼服','/assets/costume-gown-gold-short.webp','派对礼服','晚礼服','薄纱','香槟金','现代','gold sequin short party dress'],
];
const BATCH4_PORTRAITS: PortraitTuple[] = [
  ['portrait-midlong-waves','乌黑大波浪中长发','/assets/portrait-midlong-waves.webp','中长发','大波浪','乌黑'],
  ['portrait-midlong-high-pony','乌黑高马尾中长发','/assets/portrait-midlong-high-ponytail.webp','中长发','高马尾','乌黑'],
  ['portrait-midlong-half-up','乌黑半扎卷发中长发','/assets/portrait-midlong-half-up-curls.webp','中长发','大波浪','乌黑'],
  ['portrait-midlong-side-braid','乌黑侧麻花辫中长发','/assets/portrait-midlong-side-braid.webp','中长发','编发','乌黑'],
  ['portrait-midlong-layered','乌黑层次长直中长发','/assets/portrait-midlong-layered.webp','中长发','长直发','乌黑'],
  ['portrait-midlong-fingerwave','乌黑手推波纹中长发','/assets/portrait-midlong-fingerwave.webp','中长发','手推波纹','乌黑'],
  ['portrait-midlong-twin-tails','乌黑双马尾中长发','/assets/portrait-midlong-twin-tails.webp','中长发','双马尾','乌黑'],
  ['portrait-midlong-low-bun','乌黑低盘发中长发','/assets/portrait-midlong-low-bun.webp','中长发','盘发','乌黑'],
];
const batch4Assets: Asset[] = [
  ...BATCH4_MAKEUP.map(([id,name,image,style,intensity,lip,brow,en]): Asset => ({
    id, category:'妆容', name, image, tags:['妆容',style,lip,brow,'真实素材'],
    promptZh:`妆容：${name}，强度${intensity}%，${lip}色唇妆，${brow}，底妆服帖不假面`,
    promptEn:`makeup: ${en}, intensity ${intensity}%, seamless base`,
    colors:['#e88a7a','#f0d2b8','#b01e28'],
    apply: patch(c => { c.makeup={style,intensity,lip,brow}; }),
  })),
  ...BATCH4_ACCESSORIES.map(([id,name,image,tag,value,en]): Asset => ({
    id, category:'配饰', name, image, tags:['配饰',tag,name,'真实素材'],
    promptZh:`配饰：${name}，材质与光泽真实、与整体造型协调、不抢主体`,
    promptEn:`accessory: ${en}, realistic material and sheen`,
    colors:['#c9a45c','#e8e4da','#23232a'],
    apply: patch(c => setExtra(c,'accessory',value)),
  })),
  ...BATCH4_GOWNS.map(([id,name,image,cat,outfit,material,color,era,en]): Asset => ({
    id, category:'服装', name, image, taxonomyCategory:cat, subcategory:cat, season:cat,
    tags:['服装',cat,outfit,material,color,'真实素材'],
    promptZh:`服装：${name}，${material}材质，隐形人台整套展示、面料纹理真实`,
    promptEn:`outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors:['#e8e4da','#c9a45c','#7a7f8a'],
    apply: patch(c => { c.costume={outfit,material,color,era}; }),
  })),
  ...BATCH4_PORTRAITS.map(([id,name,image,hairLength,style,color],i): Asset => ({
    id, category:'发型', name, image, taxonomyCategory:i%2?'造型氛围':'正脸参考',
    subcategory:hairLength, section:i%2?'造型氛围':'正脸参考', hairLength, hairstyle:style,
    featured:i%4===0, popular:i%3===0,
    tags:['人像',hairLength,style,color,'真实素材'],
    promptZh:`人像发型：${name}，${hairLength}，发丝根根分明、光泽自然，正脸参考`,
    promptEn:`portrait hairstyle reference: ${name}, individual strands, natural shine`,
    colors:['#1a1512','#c9a45c','#f0d2b8'],
    apply: patch(c => { c.hair={style,color,length:'中长'}; }),
  })),
];

/* ================= 新批：甜美少女/日韩日常/运动休闲角色卡 + 家居服装8 ================= */
const BATCH5_CARDS: Asset[] = [
  { id: 'card-real-sweet-pink', category: '角色卡', name: '甜美少女苏桃桃 · 甜美少女/藕粉连衣裙',
    tags: ['角色卡','甜美少女','连衣裙','藕粉','甜美','写实摄影'],
    promptZh: '角色卡：甜美少女，藕粉泡泡袖蛋糕连衣裙配奶白针织开衫与蝴蝶结发夹，乌黑长卷发，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: sweet girl, pink puff-sleeve tiered dress with cream cardigan and bow hairclip, long black waves, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#f0c4ce','#f5efe0','#e8a7b8','#ffffff','#d9a7a0'], image: '/assets/card-sweet-pink.webp',
    apply: patch(c => { c.persona='甜美少女，藕粉蛋糕裙配奶白开衫，软糯治愈'; c.tags=['现代','甜美','清新'];
      c.body={gender:'女',age:'22岁青年',faceShape:'心形脸',eyes:'圆眼',skin:'冷白皮',height:'标准',build:'纤细',feature:'酒窝',temperament:'甜美'};
      c.costume={outfit:'连衣裙',material:'雪纺',color:'藕粉',era:'现代'}; c.hair={style:'大波浪',color:'乌黑',length:'长发'};
      c.makeup={style:'日系透明感',intensity:35,lip:'蜜桃',brow:'平眉'}; c.expression={base:'微笑',intensity:55};
      c.voice={timbre:'清亮少女音',pitch:1.08,rate:1.02,accent:'标准普通话',emotion:'兴奋'};
      c.action={posture:'挺拔站姿',gesture:'手势丰富',signature:'回眸'};
      c.personaLayer={personality:'活泼开朗',speech:'软糯撒娇',catchphrase:'今天也要甜甜的哦。',background:'甜品店店员，笑起来有酒窝，是街坊的开心果。'};
      c.imageUrl=undefined; c.accessory='蝴蝶结发夹'; c.style='写实摄影'; }) },
  { id: 'card-real-korean-daily', category: '角色卡', name: '日韩日常韩素希 · 日韩日常/奶白针织牛仔裤',
    tags: ['角色卡','日韩日常','毛衣休闲','奶白','清冷','写实摄影'],
    promptZh: '角色卡：日韩日常女生，奶白针织开衫配白吊带与浅蓝阔腿牛仔裤，乌黑长直发，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: Korean daily look girl, cream knit cardigan with white tank and light-blue wide-leg jeans, long black straight hair, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#f5efe0','#a8c4dc','#ffffff','#17171c','#e8e4da'], image: '/assets/card-korean-daily.webp',
    apply: patch(c => { c.persona='日韩日常清冷女生，奶白针织配浅蓝牛仔裤，松弛高级'; c.tags=['现代','日韩','清冷'];
      c.body={gender:'女',age:'25岁青年',faceShape:'鹅蛋脸',eyes:'杏眼',skin:'冷白皮',height:'标准',build:'纤细',feature:'下颌线分明',temperament:'清冷'};
      c.costume={outfit:'毛衣休闲',material:'针织',color:'奶白',era:'现代'}; c.hair={style:'长直发',color:'乌黑',length:'长发'};
      c.makeup={style:'韩式水光',intensity:40,lip:'蜜桃',brow:'平眉'}; c.expression={base:'中性',intensity:40};
      c.voice={timbre:'温柔治愈音',pitch:0.98,rate:0.94,accent:'标准普通话',emotion:'平静'};
      c.action={posture:'挺拔站姿',gesture:'手势克制',signature:'撩发'};
      c.personaLayer={personality:'沉稳内敛',speech:'轻声细语',catchphrase:'慢慢来，比较快。',background:'首尔留学回来的插画师，喜欢咖啡馆和胶片相机。'};
      c.imageUrl=undefined; c.accessory='项链'; c.style='韩系清新'; }) },
  { id: 'card-real-sport-yoga', category: '角色卡', name: '运动少女江一诺 · 运动休闲/玄黑瑜伽套装',
    tags: ['角色卡','运动休闲','运动套装','玄黑','英气','写实摄影'],
    promptZh: '角色卡：运动少女，浅灰短款拉链外套配玄黑运动内衣与瑜伽裤，乌黑高马尾，正/侧/背三视图+服装拆解+5色卡',
    promptEn: 'character card: sporty girl, light-grey cropped zip jacket with black sports bra and leggings, high ponytail, front/side/back views with outfit breakdown and 5-color palette',
    colors: ['#17171c','#e8e8ea','#b8bcc4','#8a9a8a','#ffffff'], image: '/assets/card-sport-yoga.webp',
    apply: patch(c => { c.persona='运动少女，瑜伽套装高马尾，自律阳光'; c.tags=['现代','运动','英气'];
      c.body={gender:'女',age:'24岁青年',faceShape:'鹅蛋脸',eyes:'杏眼',skin:'自然白',height:'高挑',build:'健美',feature:'下颌线分明',temperament:'阳光'};
      c.costume={outfit:'运动套装',material:'机能面料',color:'玄黑',era:'现代'}; c.hair={style:'高马尾',color:'乌黑',length:'长发'};
      c.makeup={style:'素颜',intensity:15,lip:'裸粉',brow:'自然眉'}; c.expression={base:'微笑',intensity:45};
      c.voice={timbre:'清亮少女音',pitch:1.02,rate:1.05,accent:'标准普通话',emotion:'兴奋'};
      c.action={posture:'挺拔站姿',gesture:'手势丰富',signature:'握拳蓄势'};
      c.personaLayer={personality:'活泼开朗',speech:'直爽利落',catchphrase:'动起来，别躺平。',background:'健身教练兼马拉松跑者，清晨五点准时开练。'};
      c.imageUrl=undefined; c.accessory='腕表'; c.style='写实摄影'; }) },
];
const BATCH5_HOME: CostumeTuple[] = [
  ['costume-home-pink-satin','藕粉缎面睡衣套装','/assets/costume-home-pink-satin-pajama.webp','内衣睡衣','睡衣居家','缎面','藕粉','现代','pink satin pajama set'],
  ['costume-home-floral-nightdress','月白碎花长睡裙','/assets/costume-home-floral-nightdress.webp','内衣睡衣','睡衣居家','棉麻','月白','现代','white floral long nightdress'],
  ['costume-home-oat-knit','燕麦针织家居套装','/assets/costume-home-oat-knit-set.webp','内衣睡衣','睡衣居家','针织','奶白','现代','oat knit lounge set'],
  ['costume-home-lavender-robe','雾紫睡袍家居套装','/assets/costume-home-lavender-robe.webp','内衣睡衣','睡衣居家','棉麻','雾紫','现代','lavender robe lounge set'],
  ['costume-home-tee-stripe','白T灰条纹家居裤','/assets/costume-home-tee-stripe-pants.webp','内衣睡衣','睡衣居家','棉麻','月白','现代','white tee with grey striped lounge pants'],
  ['costume-home-pink-fleece','藕粉摇粒绒家居套装','/assets/costume-home-pink-fleece-set.webp','内衣睡衣','睡衣居家','针织','藕粉','现代','pink fleece lounge set'],
  ['costume-home-linen','奶白亚麻家居套装','/assets/costume-home-linen-set.webp','内衣睡衣','睡衣居家','棉麻','奶白','现代','cream linen lounge set'],
  ['costume-home-burgundy-robe','酒红丝绒睡袍长裙','/assets/costume-home-burgundy-velvet-robe.webp','内衣睡衣','睡衣居家','缎面','酒红','现代','burgundy velvet robe dress'],
];
const batch5Assets: Asset[] = [
  ...BATCH5_CARDS,
  ...BATCH5_HOME.map(([id,name,image,cat,outfit,material,color,era,en]): Asset => ({
    id, category:'服装', name, image, taxonomyCategory:cat, subcategory:'家居服', season:cat, nsfw:false,
    tags:['服装',cat,'家居服',outfit,material,color,'真实素材'],
    promptZh:`服装：${name}，${material}材质，家居日常整套展示、面料垂感真实`,
    promptEn:`outfit: ${en}, homewear full set, realistic fabric drape`,
    colors:['#e8e4da','#c9a45c','#7a7f8a'],
    apply: patch(c => { c.costume={outfit,material,color,era}; }),
  })),
];

/* ================= 追加四表：坐姿/表情/泳装度假/脸型 + 扩容二期 ================= */
const BATCH6_POSES: PoseTuple[] = [
  ['pose-sit-chair','椅上端坐白模','/assets/pose-sit-chair.webp','坐姿','全身单人·标准','斜前','posture','端庄坐姿'],
  ['pose-sit-crosslegged','盘腿打坐白模','/assets/pose-sit-crosslegged.webp','坐姿','全身单人·标准','正面','posture','盘腿打坐'],
  ['pose-sit-side','侧坐撑地白模','/assets/pose-sit-side.webp','坐姿','全身单人·标准','斜前','posture','慵懒倚靠'],
  ['pose-kneel-seiza','正跪坐白模','/assets/pose-kneel-seiza.webp','跪姿','全身单人·标准','正面','posture','跪坐行礼'],
  ['pose-crouch-low','低蹲垂手白模','/assets/pose-crouch-low.webp','蹲姿','全身单人·标准','斜前','posture','端庄坐姿'],
  ['pose-lie-side','侧卧枕臂白模','/assets/pose-lie-side.webp','侧卧','全身单人·标准','侧面','posture','沙发瘫坐'],
  ['pose-sit-lean','斜倚撑地坐白模','/assets/pose-sit-lean.webp','倚靠','全身单人·标准','斜前','posture','慵懒倚靠'],
  ['pose-sit-hug-knees','抱膝而坐白模','/assets/pose-sit-hug-knees.webp','坐姿','全身单人·标准','正面','posture','抱臂而立'],
];
type ExprTuple = [string,string,string,string,number,string];
const BATCH6_EXPRS: ExprTuple[] = [
  ['expr-soft-smile','含笑表情','/assets/expr-soft-smile.webp','微笑',45,'soft gentle smile'],
  ['expr-laugh','大笑表情','/assets/expr-laugh.webp','大笑',85,'big joyful laugh'],
  ['expr-pout-sad','委屈噘嘴表情','/assets/expr-pout-sad.webp','悲伤',60,'pouting sad expression'],
  ['expr-crying','落泪哭泣表情','/assets/expr-crying.webp','悲伤',90,'crying with tears'],
  ['expr-angry','愤怒瞪视表情','/assets/expr-angry.webp','愤怒',80,'angry glare'],
  ['expr-shocked','惊讶张口表情','/assets/expr-shocked.webp','惊讶',85,'shocked open-mouth expression'],
  ['expr-shy','害羞托腮表情','/assets/expr-shy.webp','害羞',55,'shy blushing expression'],
  ['expr-bittersweet','苦笑表情','/assets/expr-bittersweet.webp','苦笑',50,'bittersweet smile'],
];
const BATCH6_RESORT: CostumeTuple[] = [
  ['costume-resort-swimsuit','宝蓝连体泳装白纱罩衫','/assets/costume-resort-swimsuit-cover.webp','泳装度假','泳装','机能面料','宝蓝','现代','blue one-piece swimsuit with white cover-up'],
  ['costume-resort-floral-maxi','天青碎花度假长裙','/assets/costume-resort-floral-maxi.webp','泳装度假','连衣裙','雪纺','天青','现代','blue floral resort maxi dress'],
  ['costume-resort-leaf-linen','月白叶纹亚麻度假套装','/assets/costume-resort-leaf-linen.webp','泳装度假','牛仔套装','棉麻','月白','现代','white leaf-print linen resort set'],
  ['costume-resort-white-eyelet','月白镂空刺绣度假长裙','/assets/costume-resort-white-eyelet.webp','泳装度假','连衣裙','棉麻','月白','现代','white eyelet resort dress with straw hat'],
  ['costume-resort-tropical','热带印花扭结长裙','/assets/costume-resort-tropical-wrap.webp','泳装度假','连衣裙','雪纺','墨绿','现代','tropical print twist maxi dress'],
  ['costume-resort-crochet','月白钩针度假阔腿套装','/assets/costume-resort-crochet-white.webp','泳装度假','牛仔套装','针织','月白','现代','white crochet resort wide-leg set'],
  ['costume-resort-sailor','藏青条纹海军领连衣裙','/assets/costume-resort-sailor-stripe.webp','泳装度假','连衣裙','棉麻','藏青','现代','navy striped sailor-collar dress'],
  ['costume-resort-blush','藕粉雪纺度假长裙','/assets/costume-resort-blush-chiffon.webp','泳装度假','连衣裙','雪纺','藕粉','现代','blush chiffon resort maxi dress'],
];
type FaceTuple = [string,string,string,string,string];
const BATCH6_FACES: FaceTuple[] = [
  ['face-oval','鹅蛋脸正脸参考','/assets/face-oval.webp','鹅蛋脸','oval face'],
  ['face-round','圆脸正脸参考','/assets/face-round.webp','圆脸','round face'],
  ['face-square','方脸正脸参考','/assets/face-square.webp','方脸','square face'],
  ['face-long','长脸正脸参考','/assets/face-long.webp','长脸','long face'],
  ['face-diamond','菱形脸正脸参考','/assets/face-diamond.webp','菱形脸','diamond face'],
  ['face-heart','心形脸正脸参考','/assets/face-heart.webp','心形脸','heart-shaped face'],
  ['face-pear','梨形脸正脸参考','/assets/face-pear.webp','梨形脸','pear-shaped face'],
  ['face-almond','瓜子脸正脸参考','/assets/face-almond.webp','瓜子脸','almond pointed-chin face'],
];
const batch6Assets: Asset[] = [
  ...BATCH6_POSES.map(([id,name,image,cat,system,angle,field,value],i): Asset => ({
    id, category:'姿势动作', name, image, taxonomyCategory:cat, subcategory:cat, system, angle,
    poseNo:`B6-${String(i+1).padStart(2,'0')}`, groupId:`pose-${cat}`,
    depthImage:image.replace('.webp','-depth.webp'),
    tags:['姿势动作',cat,system,angle,'白模','深度图','真实素材'],
    promptZh:`姿势动作：${name}，${system}，${angle}视角，素体白模参考，肢体比例自然、重心稳定`,
    promptEn:`pose reference: ${name}, featureless white mannequin, ${angle} view`,
    colors:['#e8e8ea','#b8bcc4','#23232a'],
    apply: patch(c => { c.action[field]=value; }),
  })),
  ...BATCH6_EXPRS.map(([id,name,image,base,intensity,en]): Asset => ({
    id, category:'表情', name, image, tags:['表情',base,'真实素材'],
    promptZh:`表情：${name}，强度${intensity}%，五官肌肉走向真实、眼神到位`,
    promptEn:`expression: ${en}, intensity ${intensity}%, realistic facial muscles`,
    colors:['#e88a7a','#f0d2b8','#b01e28'],
    apply: patch(c => { c.expression={base,intensity}; }),
  })),
  ...BATCH6_RESORT.map(([id,name,image,cat,outfit,material,color,era,en]): Asset => ({
    id, category:'服装', name, image, taxonomyCategory:cat, subcategory:cat, season:cat,
    tags:['服装',cat,outfit,material,color,'真实素材'],
    promptZh:`服装：${name}，${material}材质，度假整套展示、面料垂感真实`,
    promptEn:`outfit: ${en}, resort full set, realistic fabric drape`,
    colors:['#e8e4da','#7fb3c8','#c9a45c'],
    apply: patch(c => { c.costume={outfit,material,color,era}; }),
  })),
  ...BATCH6_FACES.map(([id,name,image,faceShape,en]): Asset => ({
    id, category:'本体脸型', name, image, tags:['本体','脸型',faceShape,'真实素材'],
    promptZh:`脸型：${faceShape}，正脸参考，轮廓清晰、比例协调、素颜真实皮肤`,
    promptEn:`face shape reference: ${en}, front view, clean contour, bare realistic skin`,
    colors:['#f0d2b8','#c9a45c','#e88a7a'],
    apply: patch(c => { c.body.faceShape=faceShape; }),
  })),
];

/* ================= 第七批：角色卡16/服装16/姿势16/人像16（8 表切图，逐格看图核对） =================
   角色卡补纯欲辣妹/泳装度假（此前真实图 0）及各分类第二张；服装补性感穿搭（此前 0）+中国历代续；
   姿势补回眸/躺卧/双人/群像/动态抓拍/表情配合等此前 0 真实图分类，白模穿纯白连体运动服，深度图由白模图派生；
   人像补发色系与造型氛围。A2 表 5 格为正/侧或正/背两视图（服装人物对位），如实标注于批次记录。 */
type Card7 = { id: string; name: string; cat: string; persona: string; outfit: string; material: string;
  color: string; era: string; hair: [string, string, string]; makeup: [string, number, string, string];
  temp: string; voice: string; accessory: string; style: string; colors: string[]; en: string };
const BATCH7_CARDS: Card7[] = [
  { id:'card-spicy-wine-slip', name:'夜色玫瑰 · 纯欲辣妹/酒红吊带开衩裙', cat:'纯欲辣妹', persona:'夜色玫瑰，酒红吊带开衩长裙，妩媚危险', outfit:'晚礼服', material:'缎面', color:'酒红', era:'现代', hair:['大波浪','乌黑','长发'], makeup:['精致舞台',70,'浆果色','柳叶眉'], temp:'妩媚', voice:'低沉御姐音', accessory:'流苏耳坠', style:'写实摄影', colors:['#6e1423','#17171c','#e8c8b8','#b51f2d','#d9bc7a'], en:'glamorous woman in wine-red satin slip dress with slit' },
  { id:'card-spicy-black-dress', name:'黑天鹅 · 纯欲辣妹/玄黑修身包臀裙', cat:'纯欲辣妹', persona:'黑天鹅，玄黑修身包臀裙，冷艳克制', outfit:'晚礼服', material:'缎面', color:'玄黑', era:'现代', hair:['长直发','乌黑','长发'], makeup:['欧美立体',60,'正红','英气剑眉'], temp:'冷艳', voice:'冷冽女王音', accessory:'珍珠耳环', style:'写实摄影', colors:['#17171c','#3c3f45','#f2eee2','#b51f2d','#c8ccda'], en:'glamorous woman in black bodycon midi dress with pearl earrings' },
  { id:'card-swim-blue', name:'海岛少女蓝汐 · 泳装度假/宝蓝连体泳装', cat:'泳装度假', persona:'海岛少女，宝蓝连体泳装配白纱罩衫与草帽，阳光明媚', outfit:'泳装', material:'机能面料', color:'宝蓝', era:'现代', hair:['大波浪','深棕','长发'], makeup:['素颜',20,'裸粉','自然眉'], temp:'阳光', voice:'清亮少女音', accessory:'草帽', style:'写实摄影', colors:['#1d4e9e','#ffffff','#7fb3c8','#f2d7a0','#17171c'], en:'resort girl in royal-blue one-piece swimsuit with white cover-up and straw hat' },
  { id:'card-swim-floral', name:'碎花度假少女 · 泳装度假/碎花泳装白衬衫', cat:'泳装度假', persona:'碎花度假少女，碎花泳装外搭白衬衫牛仔短裤，松弛甜美', outfit:'泳装', material:'机能面料', color:'藕粉', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'甜美', voice:'清亮少女音', accessory:'墨镜', style:'写实摄影', colors:['#f0c4ce','#ffffff','#7a9cc4','#e88a7a','#f2d7a0'], en:'resort girl in floral swimsuit with open white shirt and denim shorts' },
  { id:'card-hanfu-green', name:'青冥剑客 · 国风雅韵/墨绿汉服', cat:'国风雅韵', persona:'青冥剑客，墨绿刺绣汉服佩剑，英气清冷', outfit:'汉服', material:'刺绣锦缎', color:'墨绿', era:'古代', hair:['高马尾','乌黑','长发'], makeup:['古风妆',45,'豆沙','英气剑眉'], temp:'英气', voice:'清亮少女音', accessory:'佩剑', style:'写实摄影', colors:['#14402e','#1f5c40','#d9bc7a','#f2eee2','#17171c'], en:'female swordswoman in dark-green embroidered hanfu with sword' },
  { id:'card-ruqun-pink', name:'长安小娘子 · 国风雅韵/藕粉齐胸襦裙', cat:'国风雅韵', persona:'长安小娘子，藕粉齐胸襦裙披帛双环髻，甜美灵动', outfit:'襦裙', material:'雪纺', color:'藕粉', era:'古代', hair:['盘发','乌黑','长发'], makeup:['花钿妆',55,'正红','弯月眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'步摇', style:'写实摄影', colors:['#f0c4ce','#e8a7b8','#f5efe0','#b51f2d','#d9bc7a'], en:'Tang dynasty girl in pink qixiong ruqun with sheer shawl' },
  { id:'card-lawyer-navy', name:'金牌律师程谨言 · 都市职场/藏青西装', cat:'都市职场', persona:'金牌律师，藏青西装裤套装，冷静锋利', outfit:'西装套装', material:'羊毛', color:'藏青', era:'现代', hair:['盘发','乌黑','中长'], makeup:['欧美立体',50,'枫叶红','英气剑眉'], temp:'霸气', voice:'低沉御姐音', accessory:'腕表', style:'写实摄影', colors:['#1c2a4a','#ffffff','#17171c','#8a93a8','#d9bc7a'], en:'female lawyer in navy tailored pantsuit holding folder' },
  { id:'card-reporter-grey', name:'前线记者苏麦 · 都市职场/雾灰风衣', cat:'都市职场', persona:'前线记者，雾灰风衣挂记者证持麦克风，干练敏锐', outfit:'现代风衣', material:'棉麻', color:'雾灰', era:'现代', hair:['长直发','乌黑','中长'], makeup:['清透日常',35,'豆沙','自然眉'], temp:'英气', voice:'温柔治愈音', accessory:'记者证', style:'写实摄影', colors:['#8a8f98','#e8e4da','#17171c','#b51f2d','#5a5e66'], en:'female reporter in grey trench coat with press badge and microphone' },
  { id:'card-academy-british', name:'英伦学姐 · 学院制服/格纹校服', cat:'学院制服', persona:'英伦学姐，藏青西装外套配格纹百褶裙，优雅自律', outfit:'校服', material:'羊毛', color:'藏青', era:'校园', hair:['长直发','深棕','长发'], makeup:['清透日常',35,'豆沙','平眉'], temp:'清冷', voice:'温柔治愈音', accessory:'领结', style:'写实摄影', colors:['#1c2a4a','#7a2a3a','#f5efe0','#17171c','#d9bc7a'], en:'British academy uniform girl, plaid pleated skirt and navy blazer' },
  { id:'card-street-skate', name:'滑板少女阿野 · 街头潮酷/牛仔外套', cat:'街头潮酷', persona:'滑板少女，宽松牛仔外套工装裤抱滑板，野性自由', outfit:'牛仔套装', material:'牛仔布', color:'靛蓝', era:'现代', hair:['高马尾','乌黑','长发'], makeup:['素颜',20,'裸粉','自然眉'], temp:'阳光', voice:'元气少年音', accessory:'滑板', style:'写实摄影', colors:['#3a5a8c','#ffffff','#5a5e66','#17171c','#e88a7a'], en:'skater girl in oversized denim jacket and cargo pants holding skateboard' },
  { id:'card-gothic-maid', name:'黑白洛丽塔莉莉丝 · 甜美哥特/黑白蕾丝裙', cat:'甜美哥特', persona:'黑白洛丽塔，双马尾蝴蝶结，甜酷反差', outfit:'连衣裙', material:'薄纱', color:'玄黑', era:'幻想', hair:['双马尾','乌黑','长发'], makeup:['精致舞台',65,'玫红','平眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'蝴蝶结发夹', style:'写实摄影', colors:['#17171c','#ffffff','#f0c4ce','#3c3f45','#b51f2d'], en:'sweet gothic lolita black and white lace dress, twin tails with bows' },
  { id:'card-gothic-wine', name:'血族伯爵夫人 · 甜美哥特/酒红哥特蓬裙', cat:'甜美哥特', persona:'血族伯爵夫人，酒红哥特蓬裙黑蕾丝，神秘高贵', outfit:'连衣裙', material:'薄纱', color:'酒红', era:'幻想', hair:['大波浪','乌黑','长发'], makeup:['烟熏',75,'浆果色','柳叶眉'], temp:'神秘', voice:'冷冽女王音', accessory:'十字架项链', style:'写实摄影', colors:['#6e1423','#17171c','#3c0f1a','#d9bc7a','#e8c8b8'], en:'wine-red gothic lolita bell dress with black lace' },
  { id:'card-knight-silver', name:'银发女骑士艾琳 · 幻想立绘/白金铠甲', cat:'幻想立绘', persona:'银发女骑士，白金铠甲蓝披风持长剑，圣洁坚毅', outfit:'铠甲', material:'金属机能面料', color:'月白', era:'幻想', hair:['长直发','银白','超长'], makeup:['清透日常',30,'裸粉','英气剑眉'], temp:'英气', voice:'冷冽女王音', accessory:'长剑', style:'2.5D游戏原画', colors:['#e8e8ea','#d9bc7a','#2a4a8c','#c8ccda','#17171c'], en:'female knight with long silver hair, white-gold armor and blue cape' },
  { id:'card-witch-purple', name:'紫棠女巫薇拉 · 幻想立绘/紫棠长裙', cat:'幻想立绘', persona:'紫棠女巫，丝绒长裙宽檐帽持水晶法杖，神秘优雅', outfit:'魔法袍', material:'缎面', color:'紫棠', era:'幻想', hair:['大波浪','乌黑','长发'], makeup:['烟熏',70,'梅子色','柳叶眉'], temp:'神秘', voice:'沙哑烟嗓', accessory:'水晶法杖', style:'2.5D游戏原画', colors:['#3d1a4a','#5e2a7a','#17171c','#d9bc7a','#c8a8e8'], en:'elegant witch in deep-purple velvet gown with wide-brim hat and crystal staff' },
  { id:'card-gala-champagne', name:'香槟名媛 · 礼服派对/香槟金鱼尾裙', cat:'礼服派对', persona:'香槟名媛，亮片鱼尾裙钻石耳坠，贵气闪耀', outfit:'晚礼服', material:'薄纱', color:'香槟金', era:'现代', hair:['盘发','深棕','中长'], makeup:['精致舞台',70,'正红','柳叶眉'], temp:'贵气', voice:'低沉御姐音', accessory:'钻石耳坠', style:'写实摄影', colors:['#d9bc7a','#f5e6c4','#17171c','#e8c8b8','#ffffff'], en:'socialite in champagne-gold sequin mermaid gown' },
  { id:'card-french-polka', name:'巴黎少女可可 · 法式复古/波点茶歇裙', cat:'法式复古', persona:'巴黎少女，正红波点茶歇裙草编帽，浪漫俏皮', outfit:'连衣裙', material:'雪纺', color:'正红', era:'年代怀旧', hair:['波波头','深棕','中长'], makeup:['复古红唇',65,'正红','柳叶眉'], temp:'甜美', voice:'温柔治愈音', accessory:'草帽', style:'电影胶片', colors:['#b51f2d','#ffffff','#f2d7a0','#17171c','#e88a7a'], en:'French retro girl in red polka-dot tea dress with straw boater hat' },
];
const BATCH7_COSTUMES: CostumeTuple[] = [
  ['costume-sexy-black-slip','玄黑缎面吊带开衩长裙','/assets/costume-sexy-black-slip.webp','性感穿搭','晚礼服','缎面','玄黑','现代','black satin slip maxi dress with thigh slit'],
  ['costume-sexy-wine-wrap','酒红丝绒裹身长裙','/assets/costume-sexy-wine-wrap.webp','性感穿搭','晚礼服','缎面','酒红','现代','wine-red velvet wrap maxi dress'],
  ['costume-sexy-red-lace','正红蕾丝鱼尾长裙','/assets/costume-sexy-red-lace.webp','性感穿搭','晚礼服','薄纱','正红','现代','red lace mermaid evening gown'],
  ['costume-sexy-navy-offshoulder','藏青露肩针织长裙','/assets/costume-sexy-navy-offshoulder.webp','性感穿搭','连衣裙','针织','藏青','现代','navy off-shoulder knit maxi dress'],
  ['costume-sexy-green-satin','墨绿缎面吊带长裙','/assets/costume-sexy-green-satin.webp','性感穿搭','晚礼服','缎面','墨绿','现代','emerald satin cowl-neck slip gown'],
  ['costume-sexy-pink-tulle','藕粉薄纱露肩长裙','/assets/costume-sexy-pink-tulle.webp','性感穿搭','晚礼服','薄纱','藕粉','现代','blush pink tulle off-shoulder gown'],
  ['costume-sexy-black-leather','玄黑皮质束腰短裙套装','/assets/costume-sexy-black-leather.webp','性感穿搭','连衣裙','皮革','玄黑','现代','black leather corset top with pleated mini skirt set'],
  ['costume-sexy-purple-velvet','紫棠丝绒开衩长裙','/assets/costume-sexy-purple-velvet.webp','性感穿搭','晚礼服','缎面','紫棠','现代','deep purple velvet gown with slit'],
  ['costume-historic-shang','商代玄色祭祀袍','/assets/costume-historic-shang.webp','中国历代','宫装','刺绣锦缎','炭灰','古代','Shang dynasty dark ceremonial robe with bronze patterns'],
  ['costume-historic-zhou','周代深衣曲裾','/assets/costume-historic-zhou.webp','中国历代','汉服','棉麻','炭灰','古代','Zhou dynasty shenyi robe with red trim'],
  ['costume-historic-qin','秦代玄黑曲裾袍','/assets/costume-historic-qin.webp','中国历代','汉服','棉麻','玄黑','古代','Qin dynasty black quju robe with red sash'],
  ['costume-historic-weijin','魏晋飘逸大袖衫襦裙','/assets/costume-historic-weijin.webp','中国历代','襦裙','雪纺','天青','古代','Wei-Jin flowing wide-sleeve robe over ruqun'],
  ['costume-historic-sui','隋代窄袖襦裙','/assets/costume-historic-sui.webp','中国历代','襦裙','雪纺','天青','古代','Sui dynasty narrow-sleeve ru top with high-waist skirt'],
  ['costume-historic-yuan','元代质孙袍','/assets/costume-historic-yuan.webp','中国历代','宫装','刺绣锦缎','宝蓝','古代','Yuan dynasty jisun robe blue brocade gold clouds'],
  ['costume-historic-feiyu','明代飞鱼服','/assets/costume-historic-feiyu.webp','中国历代','飞鱼服','刺绣锦缎','藏青','古代','Ming dynasty feiyu robe with flying-fish embroidery'],
  ['costume-historic-qizhuang','清代旗装马蹄袖','/assets/costume-historic-qizhuang.webp','中国历代','宫装','刺绣锦缎','墨绿','古代','Qing dynasty qizhuang robe with horseshoe cuffs'],
];
const BATCH7_POSES: PoseTuple[] = [
  ['pose-lookback','回眸站姿白模','/assets/pose-lookback.webp','回眸','全身单人·标准','斜前','signature','回眸'],
  ['pose-lie-flat','仰躺舒展白模','/assets/pose-lie-flat.webp','躺卧','全身单人·标准','俯视','posture','慵懒倚靠'],
  ['pose-hug-duo','双人拥抱白模','/assets/pose-hug-duo.webp','双人互动','双人','正面','gesture','手势丰富'],
  ['pose-group-trio','三人群像站位白模','/assets/pose-group-trio.webp','群像站位','双人','正面','posture','挺拔站姿'],
  ['pose-dynamic-turn','动态转身白模','/assets/pose-dynamic-turn.webp','动态抓拍','全身单人·标准','斜前','signature','转身甩衣'],
  ['pose-walk-lookback','行走回眸白模','/assets/pose-walk-lookback.webp','行走','全身单人·标准','背面','signature','回眸'],
  ['pose-stretch-up','双臂上举伸展白模','/assets/pose-stretch-up.webp','伸展','全身单人·标准','正面','gesture','手势丰富'],
  ['pose-martial-salute','武术冲拳白模','/assets/pose-martial-salute.webp','武术','全身单人·标准','正面','signature','抱拳行礼'],
  ['pose-upper-brow','挑眉表情配合白模','/assets/pose-upper-brow.webp','表情配合','上半身单人','正面','signature','挑眉'],
  ['pose-upper-heart','比心手势白模','/assets/pose-upper-heart.webp','手势','上半身单人','正面','gesture','比心'],
  ['pose-upper-hairflip','撩发上半身白模','/assets/pose-upper-hairflip.webp','上半身特写','上半身单人','斜前','gesture','撩发'],
  ['pose-upper-forehead','扶额上半身白模','/assets/pose-upper-forehead.webp','上半身特写','上半身单人','正面','signature','扶额'],
  ['pose-upper-glasses','推眼镜上半身白模','/assets/pose-upper-glasses.webp','手势','上半身单人','正面','gesture','推眼镜'],
  ['pose-upper-lip','抵唇思考白模','/assets/pose-upper-lip.webp','托腮','上半身单人','正面','gesture','托腮'],
  ['pose-upper-facecup','双手托脸白模','/assets/pose-upper-facecup.webp','手势','上半身单人','正面','gesture','托腮'],
  ['pose-upper-salute','敬礼上半身白模','/assets/pose-upper-salute.webp','手势','上半身单人','斜前','gesture','手势丰富'],
];
type Portrait7 = [string, string, string, string, string, string, string];
const BATCH7_PORTRAITS: Portrait7[] = [
  ['portrait-color-brown-waves','深棕大波浪长发','/assets/portrait-color-brown-waves.webp','长发','大波浪','深棕','正脸参考'],
  ['portrait-color-chestnut-bob','栗色锁骨发','/assets/portrait-color-chestnut-bob.webp','中发','长直发','栗色','正脸参考'],
  ['portrait-color-wine-curls','酒红长卷发','/assets/portrait-color-wine-curls.webp','长发','大波浪','酒红','正脸参考'],
  ['portrait-color-gold-waves','金色大波浪长发','/assets/portrait-color-gold-waves.webp','长发','大波浪','金色','正脸参考'],
  ['portrait-color-blue-straight','雾蓝长直发','/assets/portrait-color-blue-straight.webp','长发','长直发','雾蓝','正脸参考'],
  ['portrait-color-milktea-curly','奶茶棕羊毛卷中发','/assets/portrait-color-milktea-curly.webp','中发','羊毛卷','奶茶棕','正脸参考'],
  ['portrait-color-pink-twintails','樱花粉双马尾','/assets/portrait-color-pink-twintails.webp','长发','双马尾','樱粉','正脸参考'],
  ['portrait-color-green-straight','墨绿长直发','/assets/portrait-color-green-straight.webp','长发','长直发','墨绿挑染','正脸参考'],
  ['portrait-style-gufeng-bun','古风发髻步摇造型','/assets/portrait-style-gufeng-bun.webp','长发','盘发','乌黑','造型氛围'],
  ['portrait-style-wet-slick','湿发背头造型','/assets/portrait-style-wet-slick.webp','中长发','背头','乌黑','造型氛围'],
  ['portrait-style-hime','公主切长发造型','/assets/portrait-style-hime.webp','长发','公主切','乌黑','造型氛围'],
  ['portrait-style-wolfcut','狼尾短发造型','/assets/portrait-style-wolfcut.webp','短发','狼尾','乌黑','造型氛围'],
  ['portrait-style-wool-long','羊毛卷长发造型','/assets/portrait-style-wool-long.webp','长发','羊毛卷','乌黑','造型氛围'],
  ['portrait-style-braid-bun','编发盘发造型','/assets/portrait-style-braid-bun.webp','长发','编发','乌黑','造型氛围'],
  ['portrait-style-bangs-xlong','空气刘海超长发造型','/assets/portrait-style-bangs-xlong.webp','长发','空气刘海长发','乌黑','造型氛围'],
  ['portrait-style-silver-long','银白长发造型','/assets/portrait-style-silver-long.webp','长发','长直发','银白','造型氛围'],
];
const batch7Assets: Asset[] = [
  ...BATCH7_CARDS.map((x): Asset => ({
    id: x.id, category: '角色卡', name: x.name, image: `/assets/${x.id}.webp`,
    tags: ['角色卡', x.cat, x.outfit, x.color, x.temp, x.style, '真实素材'],
    promptZh: `角色卡：${x.persona}，正/侧/背三视图+服装拆解+5色卡`,
    promptEn: `character card: ${x.en}, front/side/back views with outfit breakdown and 5-color palette`,
    colors: x.colors,
    apply: patch(c => { c.persona = x.persona; c.tags = [x.cat, x.temp, x.era];
      c.costume = { outfit: x.outfit, material: x.material, color: x.color, era: x.era };
      c.hair = { style: x.hair[0], color: x.hair[1], length: x.hair[2] };
      c.makeup = { style: x.makeup[0], intensity: x.makeup[1], lip: x.makeup[2], brow: x.makeup[3] };
      c.body.temperament = x.temp;
      c.voice = { timbre: x.voice, pitch: 0.95, rate: 0.95, accent: '标准普通话', emotion: '平静' };
      c.imageUrl = undefined; c.accessory = x.accessory; c.style = x.style; }),
  })),
  ...BATCH7_COSTUMES.map(([id, name, image, cat, outfit, material, color, era, en]): Asset => ({
    id, category: '服装', name, image, taxonomyCategory: cat, subcategory: cat, season: cat,
    tags: ['服装', cat, outfit, material, color, '真实素材'],
    promptZh: `服装：${name}，${material}材质，隐形人台整套展示、面料纹理真实`,
    promptEn: `outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors: ['#e8e4da', '#c9a45c', '#7a7f8a'],
    apply: patch(c => { c.costume = { outfit, material, color, era }; }),
  })),
  ...BATCH7_POSES.map(([id, name, image, cat, system, angle, field, value], i): Asset => ({
    id, category: '姿势动作', name, image, taxonomyCategory: cat, subcategory: cat, system, angle,
    poseNo: `B7-${String(i + 1).padStart(2, '0')}`, groupId: `pose-${cat}`,
    depthImage: image.replace('.webp', '-depth.webp'),
    tags: ['姿势动作', cat, system, angle, '白模', '深度图', '真实素材'],
    promptZh: `姿势动作：${name}，${system}，${angle}视角，素体白模（纯白连体运动服）参考，肢体比例自然、重心稳定`,
    promptEn: `pose reference: ${name}, white mannequin in plain white bodysuit, ${angle} view`,
    colors: ['#e8e8ea', '#b8bcc4', '#23232a'],
    apply: patch(c => { c.action[field] = value; }),
  })),
  ...BATCH7_PORTRAITS.map(([id, name, image, hairLength, style, color, section], i): Asset => ({
    id, category: '发型', name, image, taxonomyCategory: section, subcategory: hairLength,
    section, hairLength, hairstyle: style, featured: i % 4 === 0, popular: i % 3 === 0,
    tags: ['人像', hairLength, style, color, '真实素材'],
    promptZh: `人像发型：${name}，${hairLength}，发丝根根分明、光泽自然，${section}`,
    promptEn: `portrait hairstyle reference: ${name}, individual strands, natural shine`,
    colors: ['#1a1512', '#c9a45c', '#f0d2b8'],
    apply: patch(c => { c.hair = { style, color, length: hairLength === '中长发' ? '中长' : hairLength === '中发' ? '中长' : hairLength }; }),
  })),
];

/* 扩容二期：组合条目继续扩（结构化，无图标注色卡示意） */
function expansion2Assets(): Asset[] {
  const out: Asset[] = [];
  const cats = LIBRARIES[0].categories;
  const outfits: [string,string,string][] = [
    ['连衣裙','雪纺','现代'],['西装套装','羊毛','现代'],['汉服','雪纺','古代'],['旗袍','丝绸','民国'],
    ['卫衣街头','棉麻','现代'],['晚礼服','缎面','现代'],['运动套装','机能面料','现代'],['校服','棉麻','现代'],
    ['毛衣休闲','针织','现代'],['风衣','棉麻','现代'],['襦裙','刺绣锦缎','古代'],['机能服','机能面料','近未来'],
  ];
  const colors = COSTUME_COLORS.map(([n]) => n);
  const temps = TEMPERAMENTS.map(([n]) => n);
  cats.forEach((cat, ci) => {
    for (let i = 0; i < 10; i++) {
      const [outfit, material, era] = outfits[(ci * 3 + i) % outfits.length];
      const color = colors[(ci * 5 + i * 3) % colors.length];
      const temp = temps[(ci + i * 2) % temps.length];
      const name = `${cat}参考${String(i+1).padStart(2,'0')} · ${color}${outfit}`;
      out.push({ id:`exp2-card-${ci}-${i}`, category:'角色卡', name,
        tags:['角色卡',cat,outfit,color,temp], taxonomyCategory:cat, subcategory:cat,
        style:'写实摄影', gender:'女', outfitSummary:`${temp}气质，${color}${material}${outfit}`,
        breakdown:'三视图 + 隐形人台服装拆解 + 材质特写 + 5色卡',
        promptZh:`角色卡：${cat}造型，${temp}气质，${color}${material}${outfit}，正/侧/背三视图+服装拆解+5色卡`,
        promptEn:`character card: ${cat} look, ${color} ${outfit}, front/side/back views with outfit breakdown`,
        colors:['#e8e4da','#c9a45c','#23232a','#b51f2d','#7fb3c8'],
        apply: patch(c => { c.persona=`${cat}造型，${temp}气质，${color}${outfit}`; c.tags=[cat,temp,era];
          c.body.temperament=temp; c.costume={outfit,material,color,era};
          c.makeup={style:'清透日常',intensity:40,lip:'蜜桃',brow:'自然眉'};
          c.voice={timbre:'温柔治愈音',pitch:0.98,rate:0.95,accent:'标准普通话',emotion:'平静'}; c.imageUrl=undefined; }) });
    }
  });
  const seasons = ['春季','夏季','秋季','冬季','派对礼服','中国历代','泳装度假','内衣睡衣','性感穿搭'];
  seasons.forEach((cat, ci) => {
    for (let i = 0; i < 14; i++) {
      const [outfit, material, era] = outfits[(ci * 2 + i) % outfits.length];
      const color = colors[(ci * 7 + i * 4) % colors.length];
      out.push({ id:`exp2-costume-${ci}-${i}`, category:'服装',
        name:`${cat} · ${color}${material}${outfit}款${i+1}`,
        tags:['服装',cat,outfit,material,color], taxonomyCategory:cat, subcategory:cat, season:cat,
        promptZh:`服装：${cat}，${color}${material}${outfit}，整套展示、面料纹理真实`,
        promptEn:`outfit: ${cat}, ${color} ${material} ${outfit}, full set`,
        colors:['#e8e4da','#c9a45c','#7a7f8a'],
        apply: patch(c => { c.costume={outfit,material,color,era: cat==='中国历代'?'古代':era}; }) });
    }
  });
  LIBRARIES[1].categories.forEach((cat, ci) => {
    POSE_ANGLES.forEach((angle, ai) => {
      const [field, value] = POSE_APPLY[cat] || ['posture','挺拔站姿'];
      out.push({ id:`exp2-pose-${ci}-${ai}`, category:'姿势动作',
        name:`${cat}姿势 · ${angle}视角`, tags:['姿势动作',cat,angle,'白模'],
        taxonomyCategory:cat, subcategory:cat, system: ai===4?'上半身单人':'全身单人·标准',
        poseNo:`E2-${ci}-${ai}`, groupId:`pose-${cat}`, angle,
        promptZh:`姿势动作：${cat}，${angle}视角，素体白模参考，肢体比例自然`,
        promptEn:`pose reference: ${cat}, ${angle} view, featureless white mannequin`,
        colors:['#e8e8ea','#b8bcc4','#23232a'],
        apply: patch(c => { c.action[field]=value; }) });
    });
  });
  Object.entries(HAIRSTYLE_CATALOG).forEach(([len, styles], li) => {
    styles.forEach((style, si) => {
      ['乌黑','深棕'].forEach((color, ki) => {
        out.push({ id:`exp2-portrait-${li}-${si}-${ki}`, category:'发型',
          name:`${color}${style}${ki?'造型氛围':'正脸参考'}`,
          tags:['人像',len,style,color], taxonomyCategory: ki?'造型氛围':'正脸参考',
          subcategory:len, section: ki?'造型氛围':'正脸参考', hairLength:len, hairstyle:style,
          featured:(si+ki)%5===0, popular:(si+ki)%4===0,
          promptZh:`人像发型：${color}${style}，${len}，发丝根根分明、光泽自然`,
          promptEn:`portrait hairstyle reference: ${color} ${style}, ${len}`,
          colors:['#1a1512','#c9a45c','#f0d2b8'],
          apply: patch(c => { c.hair={style: parseHair(style).style, color, length: len==='中长发'?'中长':len}; }) });
      });
    });
  });
  return out;
}

/* ================= 扩容集成：docs/expansion 四库 964 条 =================
   结构化条目无图，明确标注色卡示意；apply 按字段推导写入角色参数。 */
interface ExpansionItem {
  id: string; library: string; category: string; name: string;
  tags: string[]; palette: string[]; promptZh: string; promptEn: string;
  image: string | null; thumb: string | null; source: string; nsfw: boolean; searchText: string;
  gender?: string; style?: string; hairstyle?: string; outfitSummary?: string;
  season?: string; items?: string[]; colors?: string[]; materials?: string[];
  system?: string; poseNo?: string; groupId?: string; angle?: string; depthImage?: string | null;
  section?: string; hairLength?: string; featured?: boolean; popular?: boolean;
}
const HAIR_COLOR_WORDS = ['乌黑','深棕','栗色','酒红','银白','金色','雾蓝','奶茶棕','樱花粉','墨绿','奶茶','樱粉','亚麻灰'];
function parseHair(text: string, fallbackLength = '长发'): { style: string; color: string; length: string } {
  const color = HAIR_COLOR_WORDS.find(w => text.includes(w)) || '乌黑';
  const style = HAIR_STYLES.map(([s]) => s).find(s => text.includes(s))
    || (text.includes('马尾') ? '高马尾' : text.includes('盘发') || text.includes('发髻') ? '盘发'
      : text.includes('辫') ? '编发' : text.includes('卷') ? '大波浪' : text.includes('短发') ? '短发' : '长直发');
  const length = HAIR_STYLES.find(([s]) => s === style)?.[2] || fallbackLength;
  return { style, color, length };
}
function guessOutfit(text: string): string {
  return OUTFITS.map(([o]) => o).find(o => text.includes(o))
    || (/裙/.test(text) ? '连衣裙' : /西装|套装/.test(text) ? '西装套装' : /卫衣/.test(text) ? '卫衣街头'
      : /泳/.test(text) ? '泳装' : /睡衣|家居/.test(text) ? '睡衣居家' : /礼服/.test(text) ? '晚礼服' : '连衣裙');
}
const POSE_APPLY: Record<string, ['posture'|'gesture'|'signature', string]> = {
  '站姿':['posture','挺拔站姿'],'行走':['posture','潇洒迈步'],'奔跑':['posture','奔跑追逐'],'跳跃':['posture','跃起腾空'],
  '坐姿':['posture','端庄坐姿'],'跪姿':['posture','跪坐行礼'],'躺卧':['posture','沙发瘫坐'],'回眸':['signature','回眸'],
  '伸展':['gesture','伸懒腰'],'舞蹈':['posture','起舞旋转'],'武术':['signature','抱拳行礼'],'持械':['signature','拔剑出鞘'],
  '抱臂':['posture','抱臂而立'],'托腮':['gesture','托腮'],'挥手':['gesture','手势丰富'],'指向':['gesture','手势丰富'],
  '拥抱':['gesture','手势丰富'],'倚靠':['posture','慵懒倚靠'],'蹲姿':['posture','端庄坐姿'],'侧卧':['posture','沙发瘫坐'],
  '上半身特写':['posture','挺拔站姿'],'手势':['gesture','手势丰富'],'表情配合':['signature','挑眉'],
  '双人互动':['posture','挺拔站姿'],'群像站位':['posture','挺拔站姿'],'动态抓拍':['posture','潇洒迈步'],
};
function expansionAssets(): Asset[] {
  const chars = (expansionCharacters as ExpansionItem[]).map((x): Asset => ({
    id: x.id, category: '角色卡', name: x.name, tags: x.tags, promptZh: x.promptZh, promptEn: x.promptEn,
    colors: x.palette, image: x.image || undefined, taxonomyCategory: x.category, subcategory: x.category,
    style: x.style, gender: x.gender === 'male' ? '男' : '女', outfitSummary: x.outfitSummary,
    breakdown: '三视图 + 隐形人台服装拆解 + 材质特写 + 5色卡',
    nsfw: x.nsfw || x.category === '纯欲辣妹' || x.category === '泳装度假',
    apply: patch(c => {
      c.persona = x.outfitSummary || x.promptZh;
      c.tags = [...new Set([...c.tags, ...x.tags])].slice(0, 6); c.example = false; c.imageUrl = undefined;
      c.voice = x.gender === 'male'
        ? { timbre:'磁性男低音', pitch:0.78, rate:0.9, accent:'标准普通话', emotion:'平静' }
        : /甜美|学院|日韩/.test(x.category)
          ? { timbre:'清亮少女音', pitch:1.08, rate:1.02, accent:'标准普通话', emotion:'兴奋' }
          : /礼服|都市|法式/.test(x.category)
            ? { timbre:'低沉御姐音', pitch:0.86, rate:0.9, accent:'标准普通话', emotion:'威严' }
            : { timbre:'温柔治愈音', pitch:0.95, rate:0.9, accent:'标准普通话', emotion:'平静' };
      c.body.gender = x.gender === 'male' ? '男' : '女';
      c.hair = parseHair(x.hairstyle || x.name);
      const outfit = guessOutfit(`${x.outfitSummary || ''} ${x.tags.join(' ')}`);
      const color = COSTUME_COLORS.map(([n]) => n).find(n => (x.outfitSummary || '').includes(n)) || '月白';
      c.costume = { outfit, material: '丝绸', color,
        era: /国风|汉服|古/.test(x.category + (x.outfitSummary || '')) ? '古代' : '现代' };
      if (x.style) setExtra(c, 'style', x.style);
    }),
  }));
  const costumes = (expansionCostumes as ExpansionItem[]).map((x): Asset => {
    const cat = x.category === '睡衣家居' ? '内衣睡衣' : x.category;
    return {
      id: x.id, category: '服装', name: x.name, tags: x.tags, promptZh: x.promptZh, promptEn: x.promptEn,
      colors: x.palette, image: x.image || undefined, taxonomyCategory: cat, subcategory: x.category, season: cat,
      items: x.items, colorNames: x.colors, materials: x.materials,
      nsfw: x.nsfw || cat === '内衣睡衣' || cat === '性感穿搭' || cat === '泳装度假',
      apply: patch(c => {
        c.costume = { outfit: guessOutfit(`${x.name} ${(x.items || []).join(' ')}`),
          material: (x.materials || [])[0] || '棉麻', color: (x.colors || [])[0] || '月白',
          era: x.category === '中国历代' ? '古代' : '现代' };
      }),
    };
  });
  const poses = (expansionPoses as ExpansionItem[]).map((x): Asset => {
    const [field, value] = POSE_APPLY[x.category] || ['posture', '挺拔站姿'];
    return {
      id: x.id, category: '姿势动作', name: x.name, tags: x.tags, promptZh: x.promptZh, promptEn: x.promptEn,
      colors: x.palette, image: x.image || undefined, taxonomyCategory: x.category, subcategory: x.category,
      system: x.system, poseNo: x.poseNo, groupId: x.groupId, angle: x.angle,
      depthImage: x.depthImage || undefined, nsfw: x.nsfw,
      apply: patch(c => { c.action[field] = value; }),
    };
  });
  const portraits = (expansionPortraits as ExpansionItem[]).map((x): Asset => ({
    id: x.id, category: '发型', name: x.name, tags: x.tags, promptZh: x.promptZh, promptEn: x.promptEn,
    colors: x.palette, image: x.image || undefined,
    taxonomyCategory: x.section, subcategory: x.hairLength, section: x.section,
    hairLength: x.hairLength, hairstyle: x.hairstyle, featured: x.featured, popular: x.popular, nsfw: x.nsfw,
    apply: patch(c => {
      const h = parseHair(`${x.hairstyle || ''} ${x.name}`, x.hairLength === '中长发' ? '中长' : x.hairLength);
      c.hair = { ...h, length: x.hairLength === '中长发' ? '中长' : (x.hairLength || h.length) };
    }),
  }));
  return [...chars, ...costumes, ...poses, ...portraits];
}

/* ================= 第八批：角色卡16/服装16/妆容8/配饰8/表情8/本体8（8 表切图，逐格看图核对） =================
   补此前真实图最薄的妆容/配饰/表情（各 8）与本体参考；角色卡补甜美/日韩/运动/礼服/职业/幻想第二张；
   服装新开职业制服与年代怀旧两类。角色卡严格三视图 10/16，6 张含 3/4 回眸（草莓/祖母绿/银灰/飞行员/精灵/赛博），如实标注于批次记录。 */
const BATCH8_CARDS: Card7[] = [
  { id:'card-sweet-strawberry', name:'草莓奶油 · 甜美少女/粉色蛋糕裙', cat:'甜美少女', persona:'草莓奶油，粉色蛋糕裙双马尾，甜度拉满', outfit:'连衣裙', material:'薄纱', color:'藕粉', era:'现代', hair:['双马尾','深棕','长发'], makeup:['清透日常',45,'蜜桃','平眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'蝴蝶结发夹', style:'写实摄影', colors:['#f0c4ce','#ffffff','#e88a7a','#f5efe0','#b51f2d'], en:'sweet girl in pink strawberry cream cake dress, twin tails' },
  { id:'card-sweet-mint', name:'薄荷清风 · 甜美少女/薄荷碎花裙', cat:'甜美少女', persona:'薄荷清风，薄荷碎花连衣裙半扎发，清新治愈', outfit:'连衣裙', material:'雪纺', color:'薄荷绿', era:'现代', hair:['半扎发','乌黑','长发'], makeup:['清透日常',30,'蜜桃','自然眉'], temp:'温柔', voice:'温柔治愈音', accessory:'珍珠发夹', style:'写实摄影', colors:['#a8d8c8','#ffffff','#f0c4ce','#5a8a7a','#f5efe0'], en:'fresh girl in mint floral chiffon dress, half-up hair' },
  { id:'card-korean-trench', name:'首尔通勤 · 日韩日常/米色长风衣', cat:'日韩日常', persona:'首尔通勤，米色长风衣锁骨发，松弛高级', outfit:'现代风衣', material:'棉麻', color:'米白', era:'现代', hair:['长直发','深棕','中长'], makeup:['韩式水光',40,'蜜桃','平眉'], temp:'清冷', voice:'温柔治愈音', accessory:'链条包', style:'写实摄影', colors:['#d9c8a8','#f5efe0','#17171c','#8a7a5a','#ffffff'], en:'Korean daily look, beige long trench coat, collarbone hair' },
  { id:'card-japanese-mori', name:'森系少女 · 日韩日常/棉麻米白长裙', cat:'日韩日常', persona:'森系少女，棉麻米白长裙编发，自然文艺', outfit:'连衣裙', material:'棉麻', color:'米白', era:'现代', hair:['编发','深棕','长发'], makeup:['素颜',20,'裸粉','自然眉'], temp:'温柔', voice:'温柔治愈音', accessory:'编织包', style:'写实摄影', colors:['#f5efe0','#d9c8a8','#a8b89a','#8a7a5a','#ffffff'], en:'mori girl in ivory linen maxi dress, braided hair' },
  { id:'card-sport-tennis', name:'网球少女 · 运动休闲/白色网球裙', cat:'运动休闲', persona:'网球少女，白色网球裙高马尾，活力四射', outfit:'运动套装', material:'机能面料', color:'月白', era:'现代', hair:['高马尾','乌黑','长发'], makeup:['素颜',25,'裸粉','自然眉'], temp:'阳光', voice:'清亮少女音', accessory:'遮阳帽', style:'写实摄影', colors:['#ffffff','#a8d8c8','#17171c','#e88a7a','#f5efe0'], en:'tennis girl in white tennis skirt set, high ponytail' },
  { id:'card-sport-hoodie', name:'街头运动 · 运动休闲/雾灰卫衣', cat:'运动休闲', persona:'街头运动，雾灰卫衣束脚裤丸子头，松弛酷感', outfit:'运动套装', material:'针织', color:'雾灰', era:'现代', hair:['丸子头','乌黑','中长'], makeup:['素颜',20,'裸粉','平眉'], temp:'阳光', voice:'元气少年音', accessory:'棒球帽', style:'写实摄影', colors:['#8a8f98','#ffffff','#17171c','#5a5e66','#e8e4da'], en:'street sport girl in grey hoodie and joggers, top bun' },
  { id:'card-gala-emerald', name:'祖母绿名媛 · 礼服派对/丝绒晚礼服', cat:'礼服派对', persona:'祖母绿名媛，丝绒晚礼服盘发，贵气逼人', outfit:'晚礼服', material:'缎面', color:'墨绿', era:'现代', hair:['盘发','乌黑','中长'], makeup:['精致舞台',70,'正红','柳叶眉'], temp:'贵气', voice:'低沉御姐音', accessory:'钻石耳坠', style:'写实摄影', colors:['#14402e','#1f5c40','#d9bc7a','#17171c','#e8c8b8'], en:'socialite in emerald velvet evening gown, updo' },
  { id:'card-gala-silver', name:'银河礼服 · 礼服派对/银灰亮片裙', cat:'礼服派对', persona:'银河礼服，银灰亮片吊带裙波浪长发，闪耀全场', outfit:'晚礼服', material:'薄纱', color:'银灰', era:'现代', hair:['大波浪','深棕','长发'], makeup:['精致舞台',65,'玫红','柳叶眉'], temp:'冷艳', voice:'低沉御姐音', accessory:'流苏耳坠', style:'写实摄影', colors:['#c8ccda','#e8e8ea','#17171c','#8a93a8','#ffffff'], en:'woman in silver sequin slip gown, wavy long hair' },
  { id:'card-qipao-green', name:'墨绿旗袍 · 国风雅韵/刺绣旗袍', cat:'国风雅韵', persona:'墨绿旗袍，刺绣修身低盘发，东方韵味', outfit:'旗袍', material:'刺绣锦缎', color:'墨绿', era:'年代怀旧', hair:['盘发','乌黑','中长'], makeup:['复古红唇',60,'正红','柳叶眉'], temp:'妩媚', voice:'温柔治愈音', accessory:'玉簪', style:'写实摄影', colors:['#14402e','#d9bc7a','#17171c','#f2eee2','#6e1423'], en:'woman in dark-green embroidered qipao, low bun' },
  { id:'card-doctor-white', name:'白衣医生 · 都市职场/白大褂', cat:'都市职场', persona:'白衣医生，白大褂藏青针织低马尾，专业温和', outfit:'职业制服', material:'棉麻', color:'月白', era:'现代', hair:['低马尾','乌黑','中长'], makeup:['清透日常',30,'豆沙','自然眉'], temp:'温柔', voice:'温柔治愈音', accessory:'听诊器', style:'写实摄影', colors:['#ffffff','#1c2a4a','#8a93a8','#e8e4da','#17171c'], en:'female doctor in white coat over navy knit, low ponytail' },
  { id:'card-pilot-uniform', name:'女飞行员 · 都市职场/藏青制服', cat:'都市职场', persona:'女飞行员，藏青制服金肩章盘发，英姿飒爽', outfit:'职业制服', material:'羊毛', color:'藏青', era:'现代', hair:['盘发','乌黑','中长'], makeup:['清透日常',40,'豆沙','英气剑眉'], temp:'英气', voice:'清亮少女音', accessory:'飞行员墨镜', style:'写实摄影', colors:['#1c2a4a','#d9bc7a','#ffffff','#17171c','#8a93a8'], en:'female pilot in navy uniform with gold epaulettes' },
  { id:'card-street-cargo', name:'工装酷girl · 街头潮酷/军绿马甲', cat:'街头潮酷', persona:'工装酷girl，军绿马甲阔腿裤狼尾短发，野性利落', outfit:'工装套装', material:'机能面料', color:'军绿', era:'现代', hair:['狼尾','乌黑','短发'], makeup:['素颜',25,'裸粉','英气剑眉'], temp:'英气', voice:'元气少年音', accessory:'工装包', style:'写实摄影', colors:['#4a5a3a','#17171c','#8a8f98','#d9c8a8','#ffffff'], en:'street girl in olive cargo vest and wide pants, wolf cut' },
  { id:'card-street-denim', name:'牛仔工装 · 街头潮酷/连体工装裤', cat:'街头潮酷', persona:'牛仔工装，连体工装裤羊毛卷，复古随性', outfit:'牛仔套装', material:'牛仔布', color:'靛蓝', era:'现代', hair:['羊毛卷','深棕','中长'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'阳光', voice:'清亮少女音', accessory:'金色耳环', style:'写实摄影', colors:['#3a5a8c','#ffffff','#d9bc7a','#17171c','#e8e4da'], en:'girl in denim boiler suit, wool curls' },
  { id:'card-elf-queen', name:'精灵女王 · 幻想立绘/月白金纹长裙', cat:'幻想立绘', persona:'精灵女王，月白金纹长裙银白长发尖耳，圣洁高贵', outfit:'魔法袍', material:'薄纱', color:'月白', era:'幻想', hair:['长直发','银白','超长'], makeup:['清透日常',40,'裸粉','柳叶眉'], temp:'清冷', voice:'冷冽女王音', accessory:'精灵头冠', style:'2.5D游戏原画', colors:['#f2eee2','#d9bc7a','#a8d8c8','#ffffff','#8a7a5a'], en:'elf queen in ivory gold-trim gown, silver hair, pointed ears' },
  { id:'card-cyber-girl', name:'赛博少女 · 幻想立绘/机能短夹克', cat:'幻想立绘', persona:'赛博少女，黑银机能夹克发光线条雾蓝长发，未来酷感', outfit:'机能套装', material:'金属机能面料', color:'玄黑', era:'幻想', hair:['长直发','雾蓝','长发'], makeup:['烟熏',60,'玫红','英气剑眉'], temp:'冷艳', voice:'沙哑烟嗓', accessory:'发光耳机', style:'2.5D游戏原画', colors:['#17171c','#7fb3c8','#c8ccda','#3a5a8c','#ffffff'], en:'cyberpunk girl in black-silver techwear jacket with glowing lines, mist-blue hair' },
  { id:'card-academy-sailor', name:'水手服少女 · 学院制服/藏青水手服', cat:'学院制服', persona:'水手服少女，藏青水手服黑长直，青春清爽', outfit:'校服', material:'棉麻', color:'藏青', era:'校园', hair:['长直发','乌黑','长发'], makeup:['日系透明感',30,'蜜桃','平眉'], temp:'清纯', voice:'清亮少女音', accessory:'领巾', style:'写实摄影', colors:['#1c2a4a','#ffffff','#b51f2d','#17171c','#f5efe0'], en:'academy girl in navy sailor uniform, long black hair' },
];
const BATCH8_COSTUMES: CostumeTuple[] = [
  ['costume-uniform-doctor','女医生白大褂套装','/assets/costume-uniform-doctor.webp','职业制服','职业制服','棉麻','月白','现代','female doctor white coat set'],
  ['costume-uniform-pilot','藏青飞行员制服','/assets/costume-uniform-pilot.webp','职业制服','职业制服','羊毛','藏青','现代','navy pilot uniform with gold epaulettes'],
  ['costume-uniform-chef','白色厨师服套装','/assets/costume-uniform-chef.webp','职业制服','职业制服','棉麻','月白','现代','white chef uniform with red neckerchief'],
  ['costume-uniform-nurse','浅蓝护士服套装','/assets/costume-uniform-nurse.webp','职业制服','职业制服','棉麻','天青','现代','light blue nurse uniform set'],
  ['costume-uniform-police','藏青警服套装','/assets/costume-uniform-police.webp','职业制服','职业制服','羊毛','藏青','现代','navy police uniform set'],
  ['costume-uniform-flightattendant','酒红空乘制服','/assets/costume-uniform-flightattendant.webp','职业制服','职业制服','缎面','酒红','现代','wine-red flight attendant uniform with scarf'],
  ['costume-uniform-barista','咖色围裙咖啡师套装','/assets/costume-uniform-barista.webp','职业制服','职业制服','棉麻','咖色','现代','barista set with brown apron'],
  ['costume-uniform-firefighter','橙黑消防战斗服','/assets/costume-uniform-firefighter.webp','职业制服','职业制服','机能面料','橙黑','现代','orange-black firefighter turnout gear'],
  ['costume-retro-minguo-student','民国蓝衫黑裙学生装','/assets/costume-retro-minguo-student.webp','年代怀旧','校服','棉麻','藏青','年代怀旧','Republic-era blue top black skirt student outfit'],
  ['costume-retro-hongkong','港风红波点衬衫套装','/assets/costume-retro-hongkong.webp','年代怀旧','衬衫套装','雪纺','正红','年代怀旧','Hong Kong retro red polka-dot shirt with high-waist jeans'],
  ['costume-retro-80s','80年代垫肩西装套装','/assets/costume-retro-80s.webp','年代怀旧','西装套装','羊毛','墨绿','年代怀旧','80s power-shoulder blazer suit'],
  ['costume-retro-y2k','千禧工装裤套装','/assets/costume-retro-y2k.webp','年代怀旧','工装套装','牛仔布','雾灰','年代怀旧','Y2K low-rise cargo pants set'],
  ['costume-retro-50s','50年代收腰蓬蓬裙','/assets/costume-retro-50s.webp','年代怀旧','连衣裙','棉麻','藕粉','年代怀旧','50s fit-and-flare dress'],
  ['costume-retro-70s','70年代喇叭裤花衬衫套装','/assets/costume-retro-70s.webp','年代怀旧','衬衫套装','雪纺','咖色','年代怀旧','70s flare pants with floral shirt'],
  ['costume-retro-qipao-shanghai','老上海墨绿旗袍披肩','/assets/costume-retro-qipao-shanghai.webp','年代怀旧','旗袍','刺绣锦缎','墨绿','年代怀旧','old Shanghai green qipao with shawl'],
  ['costume-retro-denim90','90年代牛仔背带裤套装','/assets/costume-retro-denim90.webp','年代怀旧','牛仔套装','牛仔布','靛蓝','年代怀旧','90s denim overalls with white tee'],
];
const BATCH8_MAKEUP: MakeupTuple[] = [
  ['makeup-real-peach-blush','蜜桃腮红妆','/assets/makeup-peach-blush.webp','蜜桃腮红',45,'蜜桃','平眉','peach blush makeup'],
  ['makeup-real-cold-glam','冷艳红唇妆','/assets/makeup-cold-glam.webp','冷艳红唇',70,'正红','柳叶眉','cold glam red-lip makeup'],
  ['makeup-real-fox-eye','狐系上挑眼妆','/assets/makeup-fox-eye.webp','狐系眼妆',60,'豆沙','柳叶眉','fox-eye lifted liner makeup'],
  ['makeup-real-puppy-eye','犬系下垂眼妆','/assets/makeup-puppy-eye.webp','犬系眼妆',50,'蜜桃','平眉','puppy downturned eye makeup'],
  ['makeup-real-gufeng-dai','古风黛眉点唇妆','/assets/makeup-gufeng-dai.webp','古风妆',55,'正红','弯月眉','classical dai-brow dotted-lip makeup'],
  ['makeup-real-freckle','雀斑晒伤妆','/assets/makeup-freckle-sun.webp','雀斑晒伤',40,'蜜桃','自然眉','freckle sun-kissed makeup'],
  ['makeup-real-metallic','金属珠光眼妆','/assets/makeup-metallic-eye.webp','金属珠光',65,'玫红','柳叶眉','metallic shimmer eye makeup'],
  ['makeup-real-ballet','芭蕾粉嫩妆','/assets/makeup-ballet-pink.webp','芭蕾粉嫩',45,'蜜桃','平眉','ballet pink makeup'],
];
const BATCH8_ACCESSORIES: AccessoryTuple[] = [
  ['accessory-real-gold-hoops','金色大圆耳环','/assets/accessory-gold-hoops.webp','耳饰','金色耳环','gold hoop earrings'],
  ['accessory-real-jade-bangle','翡翠手镯','/assets/accessory-jade-bangle.webp','腕饰','翡翠手镯','jade bangle bracelet'],
  ['accessory-real-pearl-hairclip','珍珠发夹','/assets/accessory-pearl-hairclip.webp','发饰','珍珠发夹','pearl hair clip'],
  ['accessory-real-silk-bow','丝绸蝴蝶结发饰','/assets/accessory-silk-bow.webp','发饰','蝴蝶结发夹','silk bow hair accessory'],
  ['accessory-real-cat-eye','猫眼墨镜','/assets/accessory-cat-eye-sunglasses.webp','眼镜','墨镜','cat-eye sunglasses'],
  ['accessory-real-chain-bag','菱格链条包','/assets/accessory-chain-bag.webp','手持','链条包','quilted chain bag'],
  ['accessory-real-silver-chain','银色锁骨链','/assets/accessory-silver-choker.webp','项饰','锁骨链','silver pendant necklace'],
  ['accessory-real-straw-hat','编织草帽','/assets/accessory-straw-hat.webp','帽子','草帽','woven straw hat'],
];
const BATCH8_EXPRS: ExprTuple[] = [
  ['expr-wink','眨眼俏皮表情','/assets/expr-wink.webp','俏皮',60,'playful wink'],
  ['expr-pout','嘟嘴撒娇表情','/assets/expr-pout.webp','撒娇',55,'pouting cute expression'],
  ['expr-cold-stare','冷眼凝视表情','/assets/expr-cold-stare.webp','冷漠',70,'cold piercing stare'],
  ['expr-gentle-gaze','温柔注视表情','/assets/expr-gentle-gaze.webp','温柔',45,'gentle warm gaze'],
  ['expr-surprise-joy','惊喜雀跃表情','/assets/expr-surprise-joy.webp','惊喜',80,'surprised joyful expression'],
  ['expr-thinking','沉思托腮表情','/assets/expr-thinking.webp','沉思',50,'thinking chin-on-hand expression'],
  ['expr-determined','坚毅抿唇表情','/assets/expr-determined.webp','坚毅',65,'determined pressed-lip expression'],
  ['expr-sleepy','困倦打哈欠表情','/assets/expr-sleepy.webp','困倦',60,'sleepy yawning expression'],
];
type BodyTuple = [string,string,string,string,string,string];
const BATCH8_BODY: BodyTuple[] = [
  ['body-jawline','下颌线侧脸参考','/assets/body-jawline.webp','下颌线分明','sharp defined jawline side profile','feature'],
  ['body-neck-shoulder','天鹅颈肩线参考','/assets/body-neck-shoulder.webp','天鹅颈','swan neck and shoulder line','feature'],
  ['body-collarbone','锁骨参考','/assets/body-collarbone.webp','锁骨分明','defined collarbones','feature'],
  ['body-hand','手部特写参考','/assets/body-hand.webp','纤细手指','slender elegant hands','feature'],
  ['body-eye-closeup','杏眼特写参考','/assets/body-eye-closeup.webp','杏眼','almond eyes close-up','eyes'],
  ['body-lip-closeup','唇形特写参考','/assets/body-lip-closeup.webp','饱满唇形','full lips close-up','feature'],
  ['body-profile-side','标准侧脸轮廓参考','/assets/body-profile-side.webp','侧脸轮廓立体','standard side profile contour','faceShape'],
  ['body-back-line','背部线条参考','/assets/body-back-line.webp','背部线条优美','elegant back line in evening gown','feature'],
];
const batch8Assets: Asset[] = [
  ...BATCH8_CARDS.map((x): Asset => ({
    id: x.id, category: '角色卡', name: x.name, image: `/assets/${x.id}.webp`,
    tags: ['角色卡', x.cat, x.outfit, x.color, x.temp, x.style, '真实素材'],
    promptZh: `角色卡：${x.persona}，正/侧/背三视图+服装拆解+5色卡`,
    promptEn: `character card: ${x.en}, front/side/back views with outfit breakdown and 5-color palette`,
    colors: x.colors,
    apply: patch(c => { c.persona = x.persona; c.tags = [x.cat, x.temp, x.era];
      c.costume = { outfit: x.outfit, material: x.material, color: x.color, era: x.era };
      c.hair = { style: x.hair[0], color: x.hair[1], length: x.hair[2] };
      c.makeup = { style: x.makeup[0], intensity: x.makeup[1], lip: x.makeup[2], brow: x.makeup[3] };
      c.body.temperament = x.temp;
      c.voice = { timbre: x.voice, pitch: 0.95, rate: 0.95, accent: '标准普通话', emotion: '平静' };
      c.imageUrl = undefined; c.accessory = x.accessory; c.style = x.style; }),
  })),
  ...BATCH8_COSTUMES.map(([id, name, image, cat, outfit, material, color, era, en]): Asset => ({
    id, category: '服装', name, image, taxonomyCategory: cat, subcategory: cat, season: cat,
    tags: ['服装', cat, outfit, material, color, '真实素材'],
    promptZh: `服装：${name}，${material}材质，隐形人台整套展示、面料纹理真实`,
    promptEn: `outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors: ['#e8e4da', '#c9a45c', '#7a7f8a'],
    apply: patch(c => { c.costume = { outfit, material, color, era }; }),
  })),
  ...BATCH8_MAKEUP.map(([id,name,image,style,intensity,lip,brow,en]): Asset => ({
    id, category:'妆容', name, image, tags:['妆容',style,lip,brow,'真实素材'],
    promptZh:`妆容：${name}，强度${intensity}%，${lip}色唇妆，${brow}，底妆服帖不假面`,
    promptEn:`makeup: ${en}, intensity ${intensity}%, seamless base`,
    colors:['#e88a7a','#f0d2b8','#b01e28'],
    apply: patch(c => { c.makeup={style,intensity,lip,brow}; }),
  })),
  ...BATCH8_ACCESSORIES.map(([id,name,image,tag,value,en]): Asset => ({
    id, category:'配饰', name, image, tags:['配饰',tag,name,'真实素材'],
    promptZh:`配饰：${name}，材质与光泽真实、与整体造型协调、不抢主体`,
    promptEn:`accessory: ${en}, realistic material and sheen`,
    colors:['#c9a45c','#e8e4da','#23232a'],
    apply: patch(c => setExtra(c,'accessory',value)),
  })),
  ...BATCH8_EXPRS.map(([id,name,image,base,intensity,en]): Asset => ({
    id, category:'表情', name, image, tags:['表情',base,'真实素材'],
    promptZh:`表情：${name}，强度${intensity}%，五官肌肉走向真实、眼神到位`,
    promptEn:`expression: ${en}, intensity ${intensity}%, realistic facial muscles`,
    colors:['#e88a7a','#f0d2b8','#b01e28'],
    apply: patch(c => { c.expression={base,intensity}; }),
  })),
  ...BATCH8_BODY.map(([id,name,image,value,en,field]): Asset => ({
    id, category:'本体脸型', name, image, tags:['本体','参考',value,'真实素材'],
    promptZh:`本体参考：${name}，${value}，质感真实、跨镜头保持一致`,
    promptEn:`body reference: ${en}, realistic texture, consistent across shots`,
    colors:['#f0d2b8','#c9a45c','#e88a7a'],
    apply: patch(c => { (c.body as unknown as Record<string,string>)[field] = value; }),
  })),
];

/* 第九批：角色卡16/服装16/妆容8/配饰8/表情8/本体8（8表切图逐格核对；角色卡严格三视图7/16） */
/* ================= 第九批A：角色卡16（2 表切图，逐格看图核对） =================
   民族风情4（藏袍/苗银/傣族/蒙古袍）+冬日雪景4+职场进阶4（法官/建筑师/主厨/记者新款）+幻想进阶4（人鱼/天使/吸血鬼/蒸汽朋克）。
   角色卡严格三视图 7/16（民族4+法官/建筑师/主厨），其余 9 张含 3/4 视角，如实标注于 manifest-cards.json。 */
const BATCH9_CARDS: Card7[] = [
  { id:'card-ethnic-tibetan', name:'高原藏袍 · 民族风情/酒红藏袍', cat:'民族风情', persona:'高原藏袍，酒红藏袍彩条邦典，珊瑚绿松石双辫', outfit:'民族服饰', material:'羊毛', color:'酒红', era:'民族', hair:['双辫','乌黑','长发'], makeup:['清透日常',35,'豆沙','自然眉'], temp:'英气', voice:'清亮少女音', accessory:'珊瑚项链', style:'写实摄影', colors:['#6e1423','#1a9a8c','#c93a2e','#e8a33d','#17171c'], en:'Tibetan woman in burgundy chuba robe with striped apron, coral turquoise jewelry, twin braids' },
  { id:'card-ethnic-miao', name:'苗银盛装 · 民族风情/银冠苗装', cat:'民族风情', persona:'苗银盛装，靛蓝刺绣苗装大型银冠，银光熠熠', outfit:'民族服饰', material:'刺绣锦缎', color:'靛蓝', era:'民族', hair:['盘发','乌黑','中长'], makeup:['清透日常',40,'正红','自然眉'], temp:'贵气', voice:'清亮少女音', accessory:'苗银头冠', style:'写实摄影', colors:['#1c2a4a','#c8ccda','#d94f8c','#1a7a8c','#c95a2e'], en:'Miao woman in indigo embroidered dress with elaborate silver headdress and neck rings' },
  { id:'card-ethnic-dai', name:'傣家水乡 · 民族风情/墨绿筒裙', cat:'民族风情', persona:'傣家水乡，墨绿单肩金绣筒裙高髻簪花，婀娜温婉', outfit:'民族服饰', material:'缎面', color:'墨绿', era:'民族', hair:['高髻','乌黑','中长'], makeup:['清透日常',35,'蜜桃','柳叶眉'], temp:'温柔', voice:'温柔治愈音', accessory:'鸡蛋花发饰', style:'写实摄影', colors:['#0e5c3a','#14402e','#d9bc7a','#ffffff','#e8d8c0'], en:'Dai woman in emerald one-shoulder gold-embroidered top and long tube skirt, flower hair bun' },
  { id:'card-ethnic-mongolian', name:'草原蒙古袍 · 民族风情/宝蓝蒙古袍', cat:'民族风情', persona:'草原蒙古袍，宝蓝蒙古袍橙金滚边珠串头饰，大气明艳', outfit:'民族服饰', material:'缎面', color:'宝蓝', era:'民族', hair:['编发','乌黑','长发'], makeup:['清透日常',40,'正红','自然眉'], temp:'英气', voice:'清亮少女音', accessory:'珠串头饰', style:'写实摄影', colors:['#1a4a9c','#e8821e','#f0d8b8','#1a9a8c','#8c4a2e'], en:'Mongolian woman in royal blue deel robe with orange-gold trim, beaded headdress and boots' },
  { id:'card-winter-snow-cape', name:'雪夜斗篷 · 冬日雪景/毛边斗篷红裙', cat:'冬日雪景', persona:'雪夜斗篷，奶白毛边斗篷红裙提灯笼，暖意融融', outfit:'连衣裙', material:'羊毛', color:'奶白', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',40,'蜜桃','平眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'耳罩', style:'写实摄影', colors:['#f5efe0','#b51f2d','#ffffff','#d9bc7a','#8a5a3a'], en:'winter girl in cream fur-trim hooded cape over red dress, earmuffs, holding lantern' },
  { id:'card-winter-ski', name:'雪场飞驰 · 冬日雪景/珊瑚红滑雪服', cat:'冬日雪景', persona:'雪场飞驰，珊瑚红白滑雪服雪镜高马尾，活力满格', outfit:'运动套装', material:'机能面料', color:'珊瑚红', era:'现代', hair:['高马尾','深棕','长发'], makeup:['素颜',25,'裸粉','自然眉'], temp:'阳光', voice:'元气少年音', accessory:'滑雪镜', style:'写实摄影', colors:['#e8503a','#ffffff','#c8ccda','#17171c','#f0b8a8'], en:'ski girl in coral-red white ski suit, goggles on forehead, high ponytail' },
  { id:'card-winter-fur-coat', name:'冬日大衣 · 冬日雪景/驼色毛绒大衣', cat:'冬日雪景', persona:'冬日大衣，驼色长毛绒大衣格纹围巾贝雷帽，温柔高级', outfit:'现代风衣', material:'羊毛', color:'驼色', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',40,'豆沙','平眉'], temp:'温柔', voice:'温柔治愈音', accessory:'贝雷帽', style:'写实摄影', colors:['#b07a4a','#6e4a2e','#f5efe0','#8c3a2e','#17171c'], en:'woman in camel faux-fur long coat, plaid scarf and beret, winter street style' },
  { id:'card-winter-ice-skate', name:'冰上精灵 · 冬日雪景/冰蓝滑冰裙', cat:'冬日雪景', persona:'冰上精灵，冰蓝滑冰裙白毛披肩盘发，轻盈梦幻', outfit:'连衣裙', material:'薄纱', color:'冰蓝', era:'现代', hair:['盘发','乌黑','中长'], makeup:['精致舞台',55,'蜜桃','柳叶眉'], temp:'清纯', voice:'清亮少女音', accessory:'雪花发饰', style:'写实摄影', colors:['#8ec8e8','#c8e4f5','#ffffff','#c8ccda','#e8d8c8'], en:'figure skater girl in ice-blue skating dress with white fur shrug and skates' },
  { id:'card-judge-robe', name:'法槌威严 · 都市职场/黑色法官袍', cat:'都市职场', persona:'法槌威严，黑法官袍白领巾持法槌，庄重肃穆', outfit:'职业制服', material:'羊毛', color:'玄黑', era:'现代', hair:['低盘发','深棕','中长'], makeup:['清透日常',30,'豆沙','英气剑眉'], temp:'英气', voice:'低沉御姐音', accessory:'法槌', style:'写实摄影', colors:['#17171c','#f5efe0','#ffffff','#3a3a42','#b06a3a'], en:'female judge in black judicial robe with white jabot, holding gavel, low bun' },
  { id:'card-architect-suit', name:'蓝图建筑师 · 都市职场/炭灰西装', cat:'都市职场', persona:'蓝图建筑师，炭灰西装抱图纸卷眼镜波波头，干练理性', outfit:'西装套装', material:'羊毛', color:'炭灰', era:'现代', hair:['波波头','乌黑','中长'], makeup:['清透日常',35,'豆沙','平眉'], temp:'清冷', voice:'温柔治愈音', accessory:'图纸卷', style:'写实摄影', colors:['#3a3e46','#8a8f98','#ffffff','#6a6e78','#17171c'], en:'female architect in charcoal suit holding blueprint roll, glasses, sleek bob' },
  { id:'card-chef-white', name:'主厨白衣 · 都市职场/白色厨师服', cat:'都市职场', persona:'主厨白衣，白厨师服高帽黑领巾格纹裤，自信利落', outfit:'职业制服', material:'棉麻', color:'月白', era:'现代', hair:['低马尾','深棕','中长'], makeup:['素颜',20,'裸粉','自然眉'], temp:'阳光', voice:'清亮少女音', accessory:'厨师帽', style:'写实摄影', colors:['#ffffff','#17171c','#8a8f98','#c8ccda','#3a3a42'], en:'female head chef in white double-breasted jacket, tall chef hat, checkered pants' },
  { id:'card-reporter-field', name:'现场记者 · 都市职场/军绿采访马甲', cat:'都市职场', persona:'现场记者，军绿采访马甲话筒相机鸭舌帽，敏捷专业', outfit:'工装套装', material:'机能面料', color:'军绿', era:'现代', hair:['高马尾','深棕','长发'], makeup:['清透日常',30,'豆沙','自然眉'], temp:'英气', voice:'清亮少女音', accessory:'话筒', style:'写实摄影', colors:['#5a6238','#ffffff','#2e2a26','#6e4a3a','#17171c'], en:'female field reporter in olive utility vest, press badge, microphone and camera, cap ponytail' },
  { id:'card-fantasy-mermaid', name:'人鱼公主 · 幻想立绘/蓝绿鱼尾', cat:'幻想立绘', persona:'人鱼公主，蓝绿渐变鱼尾贝壳上衣水蓝长发，梦幻灵动', outfit:'连衣裙', material:'薄纱', color:'蓝绿', era:'幻想', hair:['长直发','水蓝','超长'], makeup:['清透日常',45,'蜜桃','柳叶眉'], temp:'清纯', voice:'甜美萝莉音', accessory:'海星发饰', style:'2.5D游戏原画', colors:['#0e7a8c','#2ee8c8','#a8e8e0','#e8f0f5','#f08c4a'], en:'mermaid princess with iridescent teal tail, shell top, aqua long hair, starfish pins' },
  { id:'card-fantasy-angel', name:'圣光天使 · 幻想立绘/白翼金环', cat:'幻想立绘', persona:'圣光天使，白金边长裙大白翼金光环，圣洁柔光', outfit:'魔法袍', material:'薄纱', color:'月白', era:'幻想', hair:['大波浪','金色','超长'], makeup:['清透日常',40,'裸粉','柳叶眉'], temp:'温柔', voice:'温柔治愈音', accessory:'金色光环', style:'2.5D游戏原画', colors:['#ffffff','#f5e8c0','#e8c85a','#d9bc7a','#e8d8b8'], en:'angel girl in white gold-trim gown, large white feather wings, golden halo, blonde waves' },
  { id:'card-fantasy-vampire', name:'吸血鬼贵妇 · 幻想立绘/黑红维多利亚裙', cat:'幻想立绘', persona:'吸血鬼贵妇，黑红蕾丝长裙高领斗篷，冷艳危险', outfit:'晚礼服', material:'蕾丝', color:'黑红', era:'幻想', hair:['大波浪','乌黑','超长'], makeup:['精致舞台',70,'正红','柳叶眉'], temp:'冷艳', voice:'冷冽女王音', accessory:'红宝石项链', style:'2.5D游戏原画', colors:['#17171c','#8c1420','#6e0e18','#d9bc7a','#2e1a22'], en:'vampire noblewoman in black-red Victorian lace gown with high-collar cape, ruby necklace' },
  { id:'card-fantasy-steampunk', name:'蒸汽朋克 · 幻想立绘/皮束腰齿轮裙', cat:'幻想立绘', persona:'蒸汽朋克，棕皮束腰黄铜护目镜齿轮怀表裙，复古冒险', outfit:'工装套装', material:'皮革', color:'咖色', era:'幻想', hair:['双辫','栗色','长发'], makeup:['清透日常',40,'豆沙','自然眉'], temp:'阳光', voice:'元气少年音', accessory:'黄铜护目镜', style:'2.5D游戏原画', colors:['#7a4a2e','#f0e4d0','#4a2e1e','#c9a45c','#6a5a2e'], en:'steampunk girl in brown leather corset, brass goggles, gear layered skirt, pocket watch' },
];
/* ================= 第九批B：服装16（2 表切图，逐格看图核对，16/16 对位） ================= */
/* 新开民族服饰与运动户外两类；隐形人台整套展示、浅底、无人物。 */
const BATCH9_COSTUMES: CostumeTuple[] = [
  ['costume-ethnic-tibetan','酒红藏袍彩条围裙套装','/assets/costume-ethnic-tibetan.webp','民族服饰','民族袍服','羊毛','酒红','民族服饰','Tibetan burgundy chuba robe with striped apron and turquoise-coral necklace'],
  ['costume-ethnic-miao','苗族银冠盛装','/assets/costume-ethnic-miao.webp','民族服饰','民族盛装','刺绣锦缎','靛蓝','民族服饰','Miao festival costume with silver horn headdress and silver neck rings'],
  ['costume-ethnic-dai','傣族粉衫花筒裙套装','/assets/costume-ethnic-dai.webp','民族服饰','筒裙套装','缎面','藕粉','民族服饰','Dai fitted pink top with silver belt and teal floral tube skirt'],
  ['costume-ethnic-mongolian','宝蓝蒙古袍金纹套装','/assets/costume-ethnic-mongolian.webp','民族服饰','民族袍服','缎面','宝蓝','民族服饰','Mongolian royal-blue deel robe with orange-gold trim and cloud embroidery'],
  ['costume-ethnic-uyghur','维吾尔艾德莱斯长裙','/assets/costume-ethnic-uyghur.webp','民族服饰','连衣裙','缎面','彩虹','民族服饰','Uyghur rainbow ikat atlas silk long dress with embroidered doppa cap'],
  ['costume-ethnic-korean','朝鲜族粉绿韩服','/assets/costume-ethnic-korean.webp','民族服饰','韩服','雪纺','藕粉','民族服饰','Korean hanbok, pink jeogori jacket and mint-green chima skirt'],
  ['costume-ethnic-yi','彝族黑红刺绣盛装','/assets/costume-ethnic-yi.webp','民族服饰','民族盛装','刺绣锦缎','玄黑','民族服饰','Yi black-red embroidered costume with silver ornaments and pleated skirt'],
  ['costume-ethnic-bai','白族刺绣马甲蓝裙套装','/assets/costume-ethnic-bai.webp','民族服饰','民族套装','棉麻','宝蓝','民族服饰','Bai white top with embroidered vest, blue skirt and crescent headdress'],
  ['costume-sport-ski','珊瑚粉拼白滑雪服套装','/assets/costume-sport-ski.webp','运动户外','滑雪服','机能面料','珊瑚粉','现代','coral-pink and white color-block ski jacket and pants set'],
  ['costume-sport-yoga','鼠尾草绿瑜伽套装','/assets/costume-sport-yoga.webp','运动户外','瑜伽套装','针织','鼠尾草绿','现代','sage-green ribbed yoga bra top and high-waist leggings set'],
  ['costume-sport-cycling','藏青荧光骑行服套装','/assets/costume-sport-cycling.webp','运动户外','骑行服','机能面料','藏青','现代','navy and neon-yellow cycling jersey with black padded shorts'],
  ['costume-sport-mountaineering','亮橙登山冲锋衣套装','/assets/costume-sport-mountaineering.webp','运动户外','冲锋衣套装','机能面料','亮橙','现代','bright orange hooded hardshell jacket with grey trekking pants'],
  ['costume-sport-tennis','白色网球裙套装','/assets/costume-sport-tennis.webp','运动户外','网球套装','机能面料','月白','现代','white sleeveless polo top with pleated tennis skirt, navy trim'],
  ['costume-sport-golf','薰衣草紫高尔夫套装','/assets/costume-sport-golf.webp','运动户外','高尔夫套装','棉麻','薰衣草紫','现代','lavender golf polo with white pleated skort and visor'],
  ['costume-sport-diving','黑青潜水服','/assets/costume-sport-diving.webp','运动户外','潜水服','机能面料','玄黑','现代','black and teal full-body long-sleeve diving wetsuit'],
  ['costume-sport-equestrian','藏青马术服套装','/assets/costume-sport-equestrian.webp','运动户外','马术服','羊毛','藏青','现代','navy equestrian riding jacket, beige breeches and tall black boots'],
];
/* ================= 第九批 C：妆容8/配饰8（2 表 4x2 切图，逐格看图核对，16/16 符合） =================
   存量已有 accessory-beret / accessory-pearl-necklace / accessory-silk-scarf / makeup-freckle-sun，
   本批对应新款以颜色/双层/花卉/-2 区分命名，不覆盖存量。 */
const BATCH9_MAKEUP: MakeupTuple[] = [
  ['makeup-real-bridal','新娘妆','/assets/makeup-bridal.webp','新娘妆',55,'蜜桃','自然眉','bridal makeup with veil'],
  ['makeup-real-cut-crease','欧美截断式眼妆','/assets/makeup-cut-crease.webp','截断式眼妆',75,'豆沙','柳叶眉','western cut-crease eye makeup'],
  ['makeup-real-japanese-blush','日系腮红妆','/assets/makeup-japanese-blush.webp','日系腮红',50,'蜜桃','平眉','japanese high blush makeup'],
  ['makeup-real-korean-aegyo','韩式卧蚕妆','/assets/makeup-korean-aegyo.webp','韩式卧蚕',45,'蜜桃','平眉','korean aegyo-sal makeup'],
  ['makeup-real-hongkong-redlip','港风大波浪红唇妆','/assets/makeup-hongkong-redlip.webp','港风红唇',65,'正红','柳叶眉','hong kong retro waves red-lip makeup'],
  ['makeup-real-mori-bare','森系裸妆','/assets/makeup-mori-bare.webp','森系裸妆',20,'裸粉','自然眉','mori forest bare makeup'],
  ['makeup-real-stage-glitter','舞台闪粉妆','/assets/makeup-stage-glitter.webp','舞台闪粉',80,'玫红','柳叶眉','stage glitter makeup'],
  ['makeup-real-freckle-2','晒伤雀斑妆·新款','/assets/makeup-freckle-sun-2.webp','雀斑晒伤',45,'蜜桃','自然眉','freckle sunburn makeup, new style'],
];
const BATCH9_ACCESSORIES: AccessoryTuple[] = [
  ['accessory-real-beret-red','酒红贝雷帽','/assets/accessory-beret-red.webp','帽子','贝雷帽','burgundy wool beret'],
  ['accessory-real-gold-wire-glasses','金丝圆框眼镜','/assets/accessory-gold-wire-glasses.webp','眼镜','金丝眼镜','gold wire-frame round glasses'],
  ['accessory-real-pearl-necklace-2','双层珍珠项链','/assets/accessory-pearl-necklace-2.webp','项饰','珍珠项链','double-strand pearl necklace with pendant'],
  ['accessory-real-silk-scarf-2','花卉丝巾','/assets/accessory-silk-scarf-2.webp','颈饰','丝巾','floral silk scarf'],
  ['accessory-real-belt','黑皮金扣腰带','/assets/accessory-belt.webp','腰饰','腰带','black leather belt with gold buckle'],
  ['accessory-real-gloves','白缎长手套','/assets/accessory-gloves.webp','手饰','手套','white satin long gloves'],
  ['accessory-real-hairpin-gold','金色发簪·红宝石步摇','/assets/accessory-hairpin-gold.webp','发饰','发簪','gold hairpin with ruby and pearl tassels'],
  ['accessory-real-ear-cuff','银色耳骨夹','/assets/accessory-ear-cuff.webp','耳饰','耳骨夹','silver jeweled ear cuffs'],
];
/* ================= 第九批 D：表情8/本体8（2 表切图，逐格看图核对） =================
   表情补大笑/哭泣/生气/害羞脸红/惊讶张嘴/鄙夷/陶醉闭眼/挑眉坏笑（与既有 expr-laugh/crying/angry/shy/shocked 不重名）；
   本体补鹅蛋/方/圆/瓜子脸型、桃花眼/丹凤眼、酒窝/美人痣。方脸下颌偏柔、酒窝偏浅、美人痣唇边两颗，如实标注于 manifest。 */
const BATCH9_EXPRS: ExprTuple[] = [
  ['expr-big-laugh','开怀大笑表情','/assets/expr-big-laugh.webp','大笑',85,'big joyful laughter, mouth wide open'],
  ['expr-sobbing','泪流满面哭泣表情','/assets/expr-sobbing.webp','哭泣',80,'sobbing with tears streaming down'],
  ['expr-furious','怒目而视生气表情','/assets/expr-furious.webp','生气',80,'furious anger, deeply furrowed brows'],
  ['expr-blushing','害羞脸红表情','/assets/expr-blushing.webp','害羞',70,'shy blushing cheeks, eyes looking down'],
  ['expr-gasping','惊讶张嘴表情','/assets/expr-gasping.webp','惊讶',85,'gasping in shock, mouth wide open'],
  ['expr-contempt','鄙夷冷笑表情','/assets/expr-contempt.webp','鄙夷',70,'contemptuous sneer, looking down her nose'],
  ['expr-bliss-closed','陶醉闭眼表情','/assets/expr-bliss-closed.webp','陶醉',65,'blissful ecstasy with eyes gently closed'],
  ['expr-smirk-brow','挑眉坏笑表情','/assets/expr-smirk-brow.webp','坏笑',65,'mischievous smirk with one eyebrow raised'],
];
const BATCH9_BODY: BodyTuple[] = [
  ['body-face-oval','鹅蛋脸正脸参考','/assets/body-face-oval.webp','鹅蛋脸','oval egg-shaped face front portrait','faceShape'],
  ['body-face-square','方脸正脸参考','/assets/body-face-square.webp','方脸','square face with angular jaw front portrait','faceShape'],
  ['body-face-round','圆脸正脸参考','/assets/body-face-round.webp','圆脸','round face with full cheeks front portrait','faceShape'],
  ['body-face-heart','瓜子脸正脸参考','/assets/body-face-heart.webp','瓜子脸','heart-shaped face with pointed chin front portrait','faceShape'],
  ['body-peach-eyes','桃花眼特写参考','/assets/body-peach-eyes.webp','桃花眼','peach-blossom eyes close-up, soft and alluring','eyes'],
  ['body-phoenix-eyes','丹凤眼特写参考','/assets/body-phoenix-eyes.webp','丹凤眼','phoenix eyes close-up with upturned corners','eyes'],
  ['body-dimple','酒窝特写参考','/assets/body-dimple.webp','酒窝','smiling dimples lower-face close-up','feature'],
  ['body-beauty-mole','美人痣特写参考','/assets/body-beauty-mole.webp','唇边痣','beauty mole beside the lips close-up','feature'],
];
const batch9Assets: Asset[] = [
  ...BATCH9_CARDS.map((x): Asset => ({
    id: x.id, category: '角色卡', name: x.name, image: `/assets/${x.id}.webp`,
    tags: ['角色卡', x.cat, x.outfit, x.color, x.temp, x.style, '真实素材'],
    promptZh: `角色卡：${x.persona}，正/侧/背三视图+服装拆解+5色卡`,
    promptEn: `character card: ${x.en}, front/side/back views with outfit breakdown and 5-color palette`,
    colors: x.colors,
    apply: patch(c => { c.persona = x.persona; c.tags = [x.cat, x.temp, x.era];
      c.costume = { outfit: x.outfit, material: x.material, color: x.color, era: x.era };
      c.hair = { style: x.hair[0], color: x.hair[1], length: x.hair[2] };
      c.makeup = { style: x.makeup[0], intensity: x.makeup[1], lip: x.makeup[2], brow: x.makeup[3] };
      c.body.temperament = x.temp;
      c.voice = { timbre: x.voice, pitch: 0.95, rate: 0.95, accent: '标准普通话', emotion: '平静' };
      c.imageUrl = undefined; c.accessory = x.accessory; c.style = x.style; }),
  })),
  ...BATCH9_COSTUMES.map(([id, name, image, cat, outfit, material, color, era, en]): Asset => ({
    id, category: '服装', name, image, taxonomyCategory: cat, subcategory: cat, season: cat,
    tags: ['服装', cat, outfit, material, color, '真实素材'],
    promptZh: `服装：${name}，${material}材质，隐形人台整套展示、面料纹理真实`,
    promptEn: `outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors: ['#e8e4da', '#c9a45c', '#7a7f8a'],
    apply: patch(c => { c.costume = { outfit, material, color, era }; }),
  })),
  ...BATCH9_MAKEUP.map(([id,name,image,style,intensity,lip,brow,en]): Asset => ({
    id, category:'妆容', name, image, tags:['妆容',style,lip,brow,'真实素材'],
    promptZh:`妆容：${name}，强度${intensity}%，${lip}色唇妆，${brow}，底妆服帖不假面`,
    promptEn:`makeup: ${en}, intensity ${intensity}%, seamless base`,
    colors:['#e88a7a','#f0d2b8','#b01e28'],
    apply: patch(c => { c.makeup={style,intensity,lip,brow}; }),
  })),
  ...BATCH9_ACCESSORIES.map(([id,name,image,tag,value,en]): Asset => ({
    id, category:'配饰', name, image, tags:['配饰',tag,name,'真实素材'],
    promptZh:`配饰：${name}，材质与光泽真实、与整体造型协调、不抢主体`,
    promptEn:`accessory: ${en}, realistic material and sheen`,
    colors:['#c9a45c','#e8e4da','#23232a'],
    apply: patch(c => setExtra(c,'accessory',value)),
  })),
  ...BATCH9_EXPRS.map(([id,name,image,base,intensity,en]): Asset => ({
    id, category:'表情', name, image, tags:['表情',base,'真实素材'],
    promptZh:`表情：${name}，强度${intensity}%，五官肌肉走向真实、眼神到位`,
    promptEn:`expression: ${en}, intensity ${intensity}%, realistic facial muscles`,
    colors:['#e88a7a','#f0d2b8','#b01e28'],
    apply: patch(c => { c.expression={base,intensity}; }),
  })),
  ...BATCH9_BODY.map(([id,name,image,value,en,field]): Asset => ({
    id, category:'本体脸型', name, image, tags:['本体','参考',value,'真实素材'],
    promptZh:`本体参考：${name}，${value}，质感真实、跨镜头保持一致`,
    promptEn:`body reference: ${en}, realistic texture, consistent across shots`,
    colors:['#f0d2b8','#c9a45c','#e88a7a'],
    apply: patch(c => { (c.body as unknown as Record<string,string>)[field] = value; }),
  })),
];


/* ================= 第十批：姿势32白模+深度派生/角色卡16/服装16（8表切图逐格核对） =================
   姿势优先补用户截图整屏色卡的基础姿势（站/坐/行走/舞蹈/武术等），名称与存量色卡条目同名同分类，
   去重合并后色卡直接变真图；深度图由白模图程序化派生。姿势对位：A 13对位3基本对位（侧身回望回望感弱/
   疾步近慢跑/迎风无衣发元素），B 14对位2基本对位（回眸一笑无面部/出拳蓄势近出拳瞬间）。
   角色卡服装对位16/16，严格三视图5/16，其余11张2-3人像+拆解。服装16/16对位（轻婚纱实际近踝长已改名）。 */
const BATCH10_POSES_A: PoseTuple[] = [
  ['pose-stand-hand-hip', '单手叉腰', '/assets/pose-stand-hand-hip.webp', '站姿', '全身单人·标准', '正面', 'gesture', '单手叉腰'],
  ['pose-stand-hands-back', '背手而立', '/assets/pose-stand-hands-back.webp', '站姿', '全身单人·标准', '正面', 'posture', '背手而立'],
  ['pose-stand-side-lookback', '侧身回望', '/assets/pose-stand-side-lookback.webp', '回眸', '全身单人·标准', '斜后', 'signature', '侧身回望'],
  ['pose-sit-elegant', '端庄坐姿', '/assets/pose-sit-elegant.webp', '坐姿', '全身单人·标准', '斜前', 'posture', '端庄坐姿'],
  ['pose-sit-crossed-legs', '翘腿而坐', '/assets/pose-sit-crossed-legs.webp', '坐姿', '全身单人·标准', '正面', 'posture', '翘腿而坐'],
  ['pose-sit-lotus', '盘腿打坐', '/assets/pose-sit-lotus.webp', '坐姿', '全身单人·标准', '正面', 'posture', '盘腿打坐'],
  ['pose-sit-chin-rest', '托腮而坐', '/assets/pose-sit-chin-rest.webp', '托腮', '全身单人·标准', '正面', 'signature', '托腮而坐'],
  ['pose-sit-sofa-slouch', '沙发瘫坐', '/assets/pose-sit-sofa-slouch.webp', '坐姿', '全身单人·标准', '斜前', 'posture', '沙发瘫坐'],
  ['pose-walk-stride', '潇洒迈步', '/assets/pose-walk-stride.webp', '行走', '全身单人·标准', '斜前', 'posture', '潇洒迈步'],
  ['pose-walk-brisk', '疾步前行', '/assets/pose-walk-brisk.webp', '行走', '全身单人·标准', '侧面', 'posture', '疾步前行'],
  ['pose-walk-pacing', '缓步踱步', '/assets/pose-walk-pacing.webp', '行走', '全身单人·标准', '侧面', 'posture', '缓步踱步'],
  ['pose-stand-upright', '挺拔站姿', '/assets/pose-stand-upright.webp', '站姿', '全身单人·标准', '正面', 'posture', '挺拔站姿'],
  ['pose-stand-arms-crossed', '抱臂而立', '/assets/pose-stand-arms-crossed.webp', '抱臂', '全身单人·标准', '正面', 'gesture', '抱臂而立'],
  ['pose-stand-lean-wall', '慵懒倚靠', '/assets/pose-stand-lean-wall.webp', '倚靠', '全身单人·标准', '斜前', 'posture', '慵懒倚靠'],
  ['pose-run-sprint', '奔跑追逐', '/assets/pose-run-sprint.webp', '奔跑', '全身单人·标准', '侧面', 'posture', '奔跑追逐'],
  ['pose-stand-wind', '迎风而立', '/assets/pose-stand-wind.webp', '站姿', '全身单人·标准', '斜前', 'signature', '迎风而立'],
];
const BATCH10_POSES_B: PoseTuple[] = [
  ['pose-lookback-smile', '回眸一笑', '/assets/pose-lookback-smile.webp', '回眸', '全身单人·标准', '背面', 'signature', '回眸'],
  ['pose-spin-turn', '转身甩衣', '/assets/pose-spin-turn.webp', '站姿', '全身单人·标准', '斜前', 'signature', '转身甩衣'],
  ['pose-kneel-bow', '跪坐行礼', '/assets/pose-kneel-bow.webp', '跪姿', '全身单人·标准', '侧面', 'posture', '跪坐行礼'],
  ['pose-leap-air', '跃起腾空', '/assets/pose-leap-air.webp', '跳跃', '全身单人·标准', '正面', 'posture', '跃起腾空'],
  ['pose-draw-sword', '拔剑出鞘', '/assets/pose-draw-sword.webp', '武术', '全身单人·标准', '正面', 'signature', '拔剑出鞘'],
  ['pose-hold-sword', '持剑而立', '/assets/pose-hold-sword.webp', '武术', '全身单人·标准', '斜前', 'signature', '持剑而立'],
  ['pose-fist-charge', '出拳蓄势', '/assets/pose-fist-charge.webp', '武术', '全身单人·标准', '正面', 'signature', '出拳蓄势'],
  ['pose-dodge-side', '侧身闪避', '/assets/pose-dodge-side.webp', '武术', '全身单人·标准', '斜前', 'posture', '侧身闪避'],
  ['pose-martial-bow', '抱拳行礼', '/assets/pose-martial-bow.webp', '武术', '全身单人·标准', '正面', 'signature', '抱拳行礼'],
  ['pose-dance-spin', '起舞旋转', '/assets/pose-dance-spin.webp', '舞蹈', '全身单人·标准', '侧面', 'posture', '起舞旋转'],
  ['pose-dance-sleeves', '水袖轻扬', '/assets/pose-dance-sleeves.webp', '舞蹈', '全身单人·标准', '正面', 'gesture', '水袖轻扬'],
  ['pose-ballet-pointe', '芭蕾踮脚', '/assets/pose-ballet-pointe.webp', '舞蹈', '全身单人·标准', '侧面', 'posture', '芭蕾踮脚'],
  ['pose-tango-duo', '探戈贴身', '/assets/pose-tango-duo.webp', '舞蹈', '双人', '侧面', 'posture', '探戈贴身'],
  ['pose-stretch-morning', '伸懒腰', '/assets/pose-stretch-morning.webp', '伸展', '全身单人·标准', '侧面', 'gesture', '伸懒腰'],
  ['pose-umbrella-stand', '撑伞而立', '/assets/pose-umbrella-stand.webp', '站姿', '全身单人·标准', '正面', 'posture', '撑伞而立'],
  ['pose-check-watch', '低头看表', '/assets/pose-check-watch.webp', '手势', '全身单人·标准', '正面', 'gesture', '低头看表'],
];
const BATCH10_CARDS: Card7[] = [
  { id:'card-sweet-cream', name:'奶油少女 · 甜美少女/奶油黄针织裙', cat:'甜美少女', persona:'奶油少女，奶油黄针织裙贝雷帽，软糯甜美', outfit:'连衣裙', material:'针织', color:'奶油黄', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'贝雷帽', style:'写实摄影', colors:['#f7ecc8','#f3e2ae','#ffffff','#d9bc7a','#b08d57'], en:'cream-yellow knit dress girl with beret, white socks and loafers' },
  { id:'card-japanese-kimono', name:'京都和服少女 · 日韩日常/樱粉振袖和服', cat:'日韩日常', persona:'京都和服少女，樱粉振袖大蝴蝶结腰封，温婉典雅', outfit:'民族服饰', material:'丝绸', color:'樱粉', era:'民族', hair:['盘发','乌黑','中长'], makeup:['清透日常',40,'蜜桃','柳叶眉'], temp:'温柔', voice:'温柔治愈音', accessory:'花簪', style:'写实摄影', colors:['#f6c6d4','#e88bb0','#a4133c','#d9bc7a','#ffffff'], en:'pink furisode kimono girl with large obi bow and floral hair ornament' },
  { id:'card-korean-hanbok', name:'首尔韩服少女 · 日韩日常/现代改良韩服', cat:'日韩日常', persona:'首尔韩服少女，薄荷短上衣粉色长裙，清新端庄', outfit:'民族服饰', material:'纱质', color:'薄荷粉', era:'民族', hair:['半扎发','乌黑','长发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'温柔', voice:'温柔治愈音', accessory:'珍珠发饰', style:'写实摄影', colors:['#bfe8d8','#f6cdd8','#ffffff','#e88bb0','#d9bc7a'], en:'modern hanbok girl, mint jeogori top and blush pink flowing chima skirt' },
  { id:'card-street-hiphop', name:'嘻哈少女 · 街头潮酷/淡紫宽松卫衣棒球帽', cat:'街头潮酷', persona:'嘻哈少女，淡紫宽松卫衣军绿工装裤反戴棒球帽，酷飒随性', outfit:'卫衣套装', material:'棉质', color:'淡紫', era:'现代', hair:['直发','乌黑','长发'], makeup:['清透日常',40,'豆沙','自然眉'], temp:'英气', voice:'清亮少女音', accessory:'棒球帽', style:'写实摄影', colors:['#b8a9d9','#4a5230','#17171c','#ffffff','#8a8f98'], en:'hip-hop girl in lavender oversized hoodie, olive cargo pants and backwards cap' },
  { id:'card-sport-basketball', name:'篮球少女 · 运动休闲/红白篮球服', cat:'运动休闲', persona:'篮球少女，红白篮球服抱篮球高马尾，活力元气', outfit:'运动套装', material:'速干面料', color:'红白', era:'现代', hair:['高马尾','乌黑','长发'], makeup:['清透日常',30,'蜜桃','自然眉'], temp:'元气', voice:'清亮少女音', accessory:'篮球', style:'写实摄影', colors:['#c8102e','#ffffff','#e8821e','#17171c','#f6cdd8'], en:'basketball girl in red-white jersey holding an orange basketball, high ponytail' },
  { id:'card-gala-ruby', name:'红宝石名媛 · 礼服派对/酒红丝绒鱼尾裙', cat:'礼服派对', persona:'红宝石名媛，酒红丝绒鱼尾拖尾裙，贵气妩媚', outfit:'礼服', material:'丝绒', color:'酒红', era:'现代', hair:['盘发','乌黑','中长'], makeup:['精致晚宴',70,'正红','柳叶眉'], temp:'贵气', voice:'御姐音', accessory:'钻石耳环', style:'写实摄影', colors:['#6e0e1e','#8c1428','#d9bc7a','#17171c','#f5efe0'], en:'ruby-red velvet mermaid gown socialite with train and diamond earrings' },
  { id:'card-french-trench', name:'巴黎风衣女郎 · 法式复古/驼色风衣红唇', cat:'法式复古', persona:'巴黎风衣女郎，驼色风衣条纹衫黑贝雷帽红唇，法式优雅', outfit:'风衣', material:'棉质', color:'驼色', era:'现代', hair:['大波浪','深棕','长发'], makeup:['法式复古',60,'正红','自然眉'], temp:'优雅', voice:'御姐音', accessory:'贝雷帽', style:'写实摄影', colors:['#c8a06a','#17171c','#ffffff','#b51f2d','#8a5a3a'], en:'Parisian girl in camel trench coat, striped top, black beret and red lips' },
  { id:'card-gothic-cross', name:'暗黑修女 · 甜美哥特/黑白蕾丝修女裙', cat:'甜美哥特', persona:'暗黑修女，黑白蕾丝修女裙黑头纱，神秘甜美', outfit:'连衣裙', material:'蕾丝', color:'黑白', era:'复古', hair:['大波浪','乌黑','长发'], makeup:['甜美哥特',65,'正红','平眉'], temp:'神秘', voice:'温柔治愈音', accessory:'蕾丝头纱', style:'写实摄影', colors:['#17171c','#ffffff','#3a3a42','#d9bc7a','#6e1423'], en:'dark gothic nun-inspired black-white lace dress with black veil headpiece' },
  { id:'card-fantasy-dragon', name:'龙骑士少女 · 幻想立绘/黑金龙纹铠甲', cat:'幻想立绘', persona:'龙骑士少女，黑金龙鳞铠甲龙纹斗篷，英气逼人', outfit:'铠甲', material:'金属', color:'黑金', era:'幻想', hair:['直发','乌黑','长发'], makeup:['精致晚宴',55,'豆沙','剑眉'], temp:'英气', voice:'御姐音', accessory:'龙纹斗篷', style:'写实摄影', colors:['#17171c','#2a2a30','#c9a227','#8a6d1f','#4a4238'], en:'dragon rider girl in black-gold dragon-scale armor with dragon cape' },
  { id:'card-cyber-mecha', name:'机甲少女 · 街头潮酷/银白机能机甲装', cat:'街头潮酷', persona:'机甲少女，银白机能机甲青色光效，未来感十足', outfit:'机甲装', material:'金属', color:'银白', era:'未来', hair:['短发','银白','短发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'英气', voice:'清亮少女音', accessory:'机甲臂甲', style:'写实摄影', colors:['#e8ecf2','#b8c0cc','#17171c','#22c3e6','#5a6270'], en:'mecha girl in silver-white tech armor suit with cyan glowing accents' },
  { id:'card-office-ceo', name:'女总裁 · 都市职场/玄黑西装红底高跟', cat:'都市职场', persona:'女总裁，玄黑修身西装红底高跟，气场全开', outfit:'西装套装', material:'西装面料', color:'玄黑', era:'现代', hair:['直发','乌黑','长发'], makeup:['精致晚宴',55,'正红','自然眉'], temp:'贵气', voice:'御姐音', accessory:'红底高跟鞋', style:'写实摄影', colors:['#17171c','#ffffff','#c8102e','#3a3a42','#d9bc7a'], en:'female CEO in black tailored suit and red-soled black high heels' },
  { id:'card-hanfu-wedding', name:'凤冠霞帔 · 国风雅韵/正红婚服凤冠', cat:'国风雅韵', persona:'凤冠霞帔，正红金绣婚服凤冠珠帘，雍容华贵', outfit:'汉服', material:'刺绣锦缎', color:'正红', era:'古代', hair:['盘发','乌黑','中长'], makeup:['国风雅韵',65,'正红','柳叶眉'], temp:'贵气', voice:'温柔治愈音', accessory:'凤冠', style:'写实摄影', colors:['#b51f2d','#8c1428','#d9bc7a','#e8c87a','#f5efe0'], en:'traditional Chinese bride in red gold-embroidered wedding hanfu with phoenix crown' },
  { id:'card-qipao-blackgold', name:'黑金旗袍 · 法式复古/玄黑金绣旗袍', cat:'法式复古', persona:'黑金旗袍，玄黑金绣高开衩旗袍，东方韵味', outfit:'旗袍', material:'缎面', color:'玄黑', era:'复古', hair:['盘发','乌黑','中长'], makeup:['法式复古',60,'正红','柳叶眉'], temp:'优雅', voice:'御姐音', accessory:'金簪', style:'写实摄影', colors:['#17171c','#2a2a30','#c9a227','#e8c87a','#f5efe0'], en:'black qipao cheongsam with gold floral embroidery and gold hairpin' },
  { id:'card-swim-white', name:'白纱海岛 · 泳装度假/月白连体泳装纱裙', cat:'泳装度假', persona:'白纱海岛，月白连体泳装透纱裙草帽，清新度假感', outfit:'泳装', material:'纱质', color:'月白', era:'现代', hair:['大波浪','乌黑','长发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'清新', voice:'温柔治愈音', accessory:'草帽', style:'写实摄影', colors:['#ffffff','#f5efe0','#e8d8b8','#bfe3f2','#d9bc7a'], en:'white one-piece swimsuit girl with sheer skirt cover-up and straw sun hat' },
  { id:'card-spicy-purple', name:'紫魅佳人 · 纯欲辣妹/紫棠缎面吊带裙', cat:'纯欲辣妹', persona:'紫魅佳人，紫棠缎面吊带开衩裙，魅惑优雅', outfit:'吊带裙', material:'缎面', color:'紫棠', era:'现代', hair:['大波浪','深棕','长发'], makeup:['精致晚宴',70,'豆沙','柳叶眉'], temp:'妩媚', voice:'御姐音', accessory:'金耳环', style:'写实摄影', colors:['#4a145e','#6d28a8','#b388d9','#d9bc7a','#f5efe0'], en:'purple satin slip dress glamorous woman with wavy hair and gold earrings' },
  { id:'card-academy-music', name:'音乐学姐 · 学院制服/藏青校服抱小提琴', cat:'学院制服', persona:'音乐学姐，藏青校服格裙抱小提琴，文艺清新', outfit:'学院制服', material:'西装面料', color:'藏青', era:'现代', hair:['直发','乌黑','长发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'清新', voice:'清亮少女音', accessory:'小提琴', style:'写实摄影', colors:['#1c2a4a','#ffffff','#8c1d2f','#5a6a84','#17171c'], en:'academy girl in navy uniform and plaid skirt holding a violin' },
];
/* ================= 第十批：服装16（婚纱礼服8/舞台演出8，2 表 4x2 切图，逐格看图核对，16/16 对位） =================
   存量无 wedding/stage 前缀重名。偏差：costume-wedding-short 实际为近踝长缎面 A 字裙+腰间大蝴蝶结
   （非茶长短款），名称按实际改为「大蝴蝶结缎面轻婚纱」。全部自生成，隐形人台、浅色背景、无人物无文字。 */
const BATCH10_COSTUMES: CostumeTuple[] = [
  ['costume-wedding-princess','公主蓬裙婚纱','/assets/costume-wedding-princess.webp','婚纱礼服','婚纱','网纱','月白','现代','princess ball-gown wedding dress with beaded bodice, voluminous tulle skirt and long train'],
  ['costume-wedding-mermaid','鱼尾蕾丝婚纱','/assets/costume-wedding-mermaid.webp','婚纱礼服','婚纱','蕾丝','象牙白','现代','mermaid lace wedding dress with floral lace train'],
  ['costume-wedding-satin','缎面极简婚纱','/assets/costume-wedding-satin.webp','婚纱礼服','婚纱','缎面','月白','现代','minimal satin A-line wedding dress, plain smooth ivory satin'],
  ['costume-wedding-chinese','中式秀禾服','/assets/costume-wedding-chinese.webp','婚纱礼服','秀禾服','刺绣锦缎','正红','现代','red-gold embroidered Chinese xiuhe wedding outfit with dragon-phoenix motifs'],
  ['costume-wedding-short','大蝴蝶结缎面轻婚纱','/assets/costume-wedding-short.webp','婚纱礼服','轻婚纱','缎面','月白','现代','satin A-line light wedding dress with oversized bow at the waist, near-ankle length'],
  ['costume-wedding-veil-set','头纱手套婚纱套装','/assets/costume-wedding-veil-set.webp','婚纱礼服','婚纱套装','网纱','月白','现代','wedding dress set with long cathedral veil and white satin gloves'],
  ['costume-wedding-champagne','香槟金敬酒服','/assets/costume-wedding-champagne.webp','婚纱礼服','敬酒服','亮片','香槟金','现代','champagne-gold sequin toast dress with slit skirt for wedding banquet'],
  ['costume-wedding-bridesmaid','藕粉伴娘裙','/assets/costume-wedding-bridesmaid.webp','婚纱礼服','伴娘裙','雪纺','藕粉','现代','blush pink chiffon bridesmaid dress with tie straps'],
  ['costume-stage-ballet-tutu','芭蕾Tutu裙','/assets/costume-stage-ballet-tutu.webp','舞台演出','芭蕾裙','网纱','月白','现代','white ballet tutu with embellished bodice and pink pointe shoes'],
  ['costume-stage-peking-opera','京剧花旦行头','/assets/costume-stage-peking-opera.webp','舞台演出','戏曲行头','刺绣锦缎','粉蓝','现代','Peking opera huadan costume with water sleeves and pom-pom headdress'],
  ['costume-stage-dunhuang','敦煌飞天舞裙','/assets/costume-stage-dunhuang.webp','舞台演出','舞裙','雪纺','青绿','现代','Dunhuang flying-apsaras dance costume with teal and orange flowing ribbons'],
  ['costume-stage-latin','拉丁舞流苏裙','/assets/costume-stage-latin.webp','舞台演出','舞裙','流苏','正红','现代','red Latin dance fringe dress'],
  ['costume-stage-idol','偶像打歌服','/assets/costume-stage-idol.webp','舞台演出','打歌服','亮片','银白','现代','K-pop idol stage outfit with silver sequin jacket, pleated skirt and chunky boots'],
  ['costume-stage-magician','魔术师燕尾服','/assets/costume-stage-magician.webp','舞台演出','燕尾服','羊毛','玄黑','现代','magician black tailcoat suit with top hat, red bow tie and white gloves'],
  ['costume-stage-flamenco','弗拉明戈舞裙','/assets/costume-stage-flamenco.webp','舞台演出','舞裙','雪纺','正红','现代','red flamenco polka-dot ruffled dance dress with black ruffles'],
  ['costume-stage-cheongsam-show','金绣旗袍秀场款','/assets/costume-stage-cheongsam-show.webp','舞台演出','旗袍','刺绣锦缎','翡翠绿','现代','emerald-green gold-embroidered runway qipao gown with high slit'],
];
const batch10Assets: Asset[] = [
  ...[...BATCH10_POSES_A, ...BATCH10_POSES_B].map(([id, name, image, cat, system, angle, field, value], i): Asset => ({
    id, category: '姿势动作', name, image, taxonomyCategory: cat, subcategory: cat, system, angle,
    poseNo: `B10-${String(i + 1).padStart(2, '0')}`, groupId: `pose-${cat}`,
    depthImage: image.replace('.webp', '-depth.webp'),
    tags: ['姿势动作', cat, system, angle, '白模', '深度图', '真实素材'],
    promptZh: `姿势动作：${name}，${system}，${angle}视角，素体白模（纯白连体运动服）参考，肢体比例自然、重心稳定`,
    promptEn: `pose reference: ${name}, white mannequin in plain white bodysuit, ${angle} view`,
    colors: ['#e8e8ea', '#b8bcc4', '#23232a'],
    apply: patch(c => { c.action[field] = value; }),
  })),
  ...BATCH10_CARDS.map((x): Asset => ({
    id: x.id, category: '角色卡', name: x.name, image: `/assets/${x.id}.webp`,
    tags: ['角色卡', x.cat, x.outfit, x.color, x.temp, x.style, '真实素材'],
    promptZh: `角色卡：${x.persona}，正/侧/背三视图+服装拆解+5色卡`,
    promptEn: `character card: ${x.en}, front/side/back views with outfit breakdown and 5-color palette`,
    colors: x.colors,
    apply: patch(c => { c.persona = x.persona; c.tags = [x.cat, x.temp, x.era];
      c.costume = { outfit: x.outfit, material: x.material, color: x.color, era: x.era };
      c.hair = { style: x.hair[0], color: x.hair[1], length: x.hair[2] };
      c.makeup = { style: x.makeup[0], intensity: x.makeup[1], lip: x.makeup[2], brow: x.makeup[3] };
      c.body.temperament = x.temp;
      c.voice = { timbre: x.voice, pitch: 0.95, rate: 0.95, accent: '标准普通话', emotion: '平静' };
      c.imageUrl = undefined; c.accessory = x.accessory; c.style = x.style; }),
  })),
  ...BATCH10_COSTUMES.map(([id, name, image, cat, outfit, material, color, era, en]): Asset => ({
    id, category: '服装', name, image, taxonomyCategory: cat, subcategory: cat, season: cat,
    tags: ['服装', cat, outfit, material, color, '真实素材'],
    promptZh: `服装：${name}，${material}材质，隐形人台整套展示、面料纹理真实`,
    promptEn: `outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors: ['#e8e4da', '#c9a45c', '#7a7f8a'],
    apply: patch(c => { c.costume = { outfit, material, color, era }; }),
  })),
];

const BATCH11_POSES_A: PoseTuple[] = [
  ['pose-b11-hug-front', '拥抱姿势 · 正面视角', '/assets/pose-b11-hug-front.webp', '拥抱', '双人互动', '正面', 'gesture', '相拥'],
  ['pose-b11-hug-34', '拥抱姿势 · 斜前视角', '/assets/pose-b11-hug-34.webp', '拥抱', '双人互动', '斜前', 'gesture', '相拥'],
  ['pose-b11-hug-side', '拥抱姿势 · 侧面视角', '/assets/pose-b11-hug-side.webp', '拥抱', '双人互动', '侧面', 'gesture', '相拥'],
  ['pose-b11-hug-back', '拥抱姿势 · 背面视角', '/assets/pose-b11-hug-back.webp', '拥抱', '双人互动', '背面', 'gesture', '相拥'],
  ['pose-b11-wave-front', '挥手姿势 · 正面视角', '/assets/pose-b11-wave-front.webp', '挥手', '全身单人·标准', '正面', 'gesture', '挥手'],
  ['pose-b11-wave-34', '挥手姿势 · 斜前视角', '/assets/pose-b11-wave-34.webp', '挥手', '全身单人·标准', '斜前', 'gesture', '挥手'],
  ['pose-b11-point-front', '指向姿势 · 正面视角', '/assets/pose-b11-point-front.webp', '指向', '全身单人·标准', '正面', 'gesture', '指向镜头'],
  ['pose-b11-point-34', '指向姿势 · 斜前视角', '/assets/pose-b11-point-34.webp', '指向', '全身单人·标准', '斜前', 'gesture', '指向侧前方'],
  ['pose-b11-expr-front', '表情配合姿势 · 正面视角', '/assets/pose-b11-expr-front.webp', '表情配合', '全身单人·标准', '正面', 'gesture', '双手捧脸'],
  ['pose-b11-expr-34', '表情配合姿势 · 斜前视角', '/assets/pose-b11-expr-34.webp', '表情配合', '全身单人·标准', '斜前', 'gesture', '扶额叉腰'],
  ['pose-b11-sidelie-front', '侧卧姿势 · 正面视角', '/assets/pose-b11-sidelie-front.webp', '侧卧', '全身单人·标准', '正面', 'posture', '侧卧支头'],
  ['pose-b11-sidelie-side', '侧卧姿势 · 侧面视角', '/assets/pose-b11-sidelie-side.webp', '侧卧', '全身单人·标准', '侧面', 'posture', '侧卧蜷身'],
  ['pose-b11-lie-front', '躺卧姿势 · 正面视角', '/assets/pose-b11-lie-front.webp', '躺卧', '全身单人·标准', '正面', 'posture', '仰躺展臂'],
  ['pose-b11-lie-top', '躺卧姿势 · 俯视视角', '/assets/pose-b11-lie-top.webp', '躺卧', '全身单人·标准', '俯视', 'posture', '仰躺俯视'],
  ['pose-b11-duo-front', '双人互动姿势 · 正面视角', '/assets/pose-b11-duo-front.webp', '双人互动', '双人互动', '正面', 'gesture', '击掌'],
  ['pose-b11-duo-34', '双人互动姿势 · 斜前视角', '/assets/pose-b11-duo-34.webp', '双人互动', '双人互动', '斜前', 'gesture', '背靠背抱臂'],
];
const BATCH11_POSES_B: PoseTuple[] = [
  ['pose-b11-group-front', '群像站位姿势 · 正面视角', '/assets/pose-b11-group-front.webp', '群像站位', '群像站位', '正面', 'posture', '三角站位'],
  ['pose-b11-group-34', '群像站位姿势 · 斜前视角', '/assets/pose-b11-group-34.webp', '群像站位', '群像站位', '斜前', 'posture', '一字排开'],
  ['pose-b11-dynamic-front', '动态抓拍姿势 · 正面视角', '/assets/pose-b11-dynamic-front.webp', '动态抓拍', '全身单人·标准', '正面', 'posture', '腾空跳跃'],
  ['pose-b11-dynamic-side', '动态抓拍姿势 · 侧面视角', '/assets/pose-b11-dynamic-side.webp', '动态抓拍', '全身单人·标准', '侧面', 'signature', '转身甩臂'],
  ['pose-b11-hug-top', '拥抱姿势 · 俯视视角', '/assets/pose-b11-hug-top.webp', '拥抱', '双人互动', '俯视', 'posture', '相拥'],
  ['pose-b11-wave-side', '挥手姿势 · 侧面视角', '/assets/pose-b11-wave-side.webp', '挥手', '全身单人·标准', '侧面', 'gesture', '挥手告别'],
  ['pose-b11-wave-back', '挥手姿势 · 背面视角', '/assets/pose-b11-wave-back.webp', '挥手', '全身单人·标准', '背面', 'gesture', '背面挥手'],
  ['pose-b11-point-side', '指向姿势 · 侧面视角', '/assets/pose-b11-point-side.webp', '指向', '全身单人·标准', '侧面', 'gesture', '指向远方'],
  ['pose-b11-point-top', '指向姿势 · 俯视视角', '/assets/pose-b11-point-top.webp', '指向', '全身单人·标准', '俯视', 'gesture', '指向地面'],
  ['pose-b11-sidelie-34', '侧卧姿势 · 斜前视角', '/assets/pose-b11-sidelie-34.webp', '侧卧', '全身单人·标准', '斜前', 'posture', '侧卧屈膝'],
  ['pose-b11-lie-side', '躺卧姿势 · 侧面视角', '/assets/pose-b11-lie-side.webp', '躺卧', '全身单人·标准', '侧面', 'posture', '仰躺'],
  ['pose-b11-duo-side', '双人互动姿势 · 侧面视角', '/assets/pose-b11-duo-side.webp', '双人互动', '双人互动', '侧面', 'gesture', '握手'],
  ['pose-b11-duo-back', '双人互动姿势 · 背面视角', '/assets/pose-b11-duo-back.webp', '双人互动', '双人互动', '背面', 'posture', '并肩搭肩'],
  ['pose-b11-group-side', '群像站位姿势 · 侧面视角', '/assets/pose-b11-group-side.webp', '群像站位', '群像站位', '侧面', 'posture', '纵队站位'],
  ['pose-b11-dynamic-34', '动态抓拍姿势 · 斜前视角', '/assets/pose-b11-dynamic-34.webp', '动态抓拍', '全身单人·标准', '斜前', 'signature', '滑步抓拍'],
  ['pose-b11-expr-side', '表情配合姿势 · 侧面视角', '/assets/pose-b11-expr-side.webp', '表情配合', '全身单人·标准', '侧面', 'signature', '仰头大笑'],
];
const BATCH11_STYLES: [string,string,string,string][] = [
  ['style-b11-photo', '写实摄影', '/assets/style-b11-photo.webp', 'photorealistic studio portrait photography'],
  ['style-b11-film', '电影胶片', '/assets/style-b11-film.webp', 'cinematic film still, anamorphic, teal-orange grade, film grain'],
  ['style-b11-anime', '日系动漫', '/assets/style-b11-anime.webp', 'Japanese anime illustration, clean cel shading'],
  ['style-b11-ink', '国风水墨', '/assets/style-b11-ink.webp', 'Chinese ink wash painting, xuan paper texture, negative space'],
  ['style-b11-3d', '3D渲染', '/assets/style-b11-3d.webp', 'polished 3D render, Pixar-like subsurface scattering'],
  ['style-b11-oil', '油画', '/assets/style-b11-oil.webp', 'classical oil painting, visible impasto brushstrokes'],
  ['style-b11-cyber', '赛博霓虹', '/assets/style-b11-cyber.webp', 'cyberpunk neon lighting, magenta and cyan rim light'],
  ['style-b11-hkretro', '复古港风', '/assets/style-b11-hkretro.webp', '1990s Hong Kong film aesthetic, warm tungsten, soft grain'],
  ['style-b11-korean', '韩系清新', '/assets/style-b11-korean.webp', 'Korean fresh beauty editorial, bright airy pastel'],
  ['style-b11-gothic', '暗黑哥特', '/assets/style-b11-gothic.webp', 'dark gothic portrait, chiaroscuro, deep shadows'],
  ['style-b11-watercolor', '水彩', '/assets/style-b11-watercolor.webp', 'delicate watercolor painting, bleeding pigments on paper'],
  ['style-b11-pixel', '像素', '/assets/style-b11-pixel.webp', 'pixel art portrait, 16-bit retro game sprite style'],
  ['style-b11-guochao', '国潮插画', '/assets/style-b11-guochao.webp', 'modern Chinese guochao illustration, flat colors with traditional motifs'],
  ['style-b11-thickpaint', '厚涂原画', '/assets/style-b11-thickpaint.webp', 'thick-paint digital concept art, painterly strokes'],
  ['style-b11-bwdoc', '黑白纪实', '/assets/style-b11-bwdoc.webp', 'black and white documentary photography, high contrast'],
  ['style-b11-dreamy', '梦幻柔焦', '/assets/style-b11-dreamy.webp', 'dreamy soft-focus portrait, glowing highlights, pastel haze'],
];
const BATCH11_CARDS: Card7[] = [
  { id:'card-b11-spicy-denim', name:'牛仔辣妹 · 纯欲辣妹/短款牛仔外套高腰裤', cat:'纯欲辣妹', persona:'牛仔辣妹，短款牛仔外套白短上衣高腰牛仔裤，甜辣随性', outfit:'牛仔套装', material:'牛仔布', color:'牛仔蓝', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',40,'蜜桃','自然眉'], temp:'甜辣', voice:'清亮少女音', accessory:'白运动鞋', style:'写实摄影', colors:['#3a6ea5','#8fb4d9','#ffffff','#e8e8e6','#5a84ad'], en:'cropped denim jacket, white crop top, high-waist jeans, wavy hair' },
  { id:'card-b11-spicy-blackdress', name:'小黑裙佳人 · 纯欲辣妹/修身小黑裙', cat:'纯欲辣妹', persona:'小黑裙佳人，修身吊带小黑裙绑带高跟红唇，魅惑优雅', outfit:'吊带裙', material:'缎面', color:'玄黑', era:'现代', hair:['直发','乌黑','长发'], makeup:['精致晚宴',65,'正红','柳叶眉'], temp:'妩媚', voice:'御姐音', accessory:'绑带高跟鞋', style:'写实摄影', colors:['#17171c','#2a2a30','#0d0d10','#d9bfa5','#c8102e'], en:'fitted little black dress, strappy heels, red lips' },
  { id:'card-b11-swim-floral', name:'碎花海岛 · 泳装度假/碎花连体泳装罩衫', cat:'泳装度假', persona:'碎花海岛，碎花连体泳装透纱罩衫草帽，明媚度假感', outfit:'泳装', material:'纱质', color:'碎花粉', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'清新', voice:'温柔治愈音', accessory:'草帽', style:'写实摄影', colors:['#e88bb0','#e8703a','#8fae94','#7aa7c7','#ffffff'], en:'floral one-piece swimsuit with sheer cover-up, sun hat' },
  { id:'card-b11-swim-striped', name:'条纹航海 · 泳装度假/海军条纹泳装短裤', cat:'泳装度假', persona:'条纹航海，海军条纹上衣白短裤红领巾，元气海岛风', outfit:'泳装', material:'棉质', color:'海军蓝白', era:'现代', hair:['高马尾','深棕','长发'], makeup:['清透日常',30,'蜜桃','自然眉'], temp:'元气', voice:'清亮少女音', accessory:'红领巾', style:'写实摄影', colors:['#1c2a4a','#c8102e','#ffffff','#b8c8d8','#f5efe0'], en:'navy striped swimsuit top with white shorts, sailor scarf' },
  { id:'card-b11-french-beret', name:'贝雷帽画家 · 法式复古/条纹衫背带裤', cat:'法式复古', persona:'贝雷帽画家，红贝雷帽条纹衫牛仔背带裤持调色盘，文艺法式', outfit:'背带裤', material:'牛仔布', color:'红蓝', era:'复古', hair:['大波浪','深棕','长发'], makeup:['法式复古',45,'豆沙','自然眉'], temp:'文艺', voice:'温柔治愈音', accessory:'红贝雷帽', style:'写实摄影', colors:['#c8102e','#1c2a4a','#ffffff','#3a6ea5','#d9a86a'], en:'striped breton top, overalls, red beret, holding palette' },
  { id:'card-b11-french-polka', name:'波点裙女郎 · 法式复古/红白波点茶歇裙', cat:'法式复古', persona:'波点裙女郎，红白波点茶歇裙白高跟复古卷发，明艳复古', outfit:'连衣裙', material:'棉质', color:'正红波点', era:'复古', hair:['大波浪','深棕','中长'], makeup:['法式复古',60,'正红','柳叶眉'], temp:'优雅', voice:'御姐音', accessory:'白高跟鞋', style:'写实摄影', colors:['#c8102e','#ffffff','#8c1428','#e88a94','#f5efe0'], en:'red polka-dot tea dress, white heels, retro waves' },
  { id:'card-b11-gothic-lolita', name:'哥特洛丽塔 · 甜美哥特/黑紫蕾丝蓬蓬裙', cat:'甜美哥特', persona:'哥特洛丽塔，黑紫蕾丝蓬蓬裙双马尾十字架项链，暗黑甜美', outfit:'洛丽塔裙', material:'蕾丝', color:'黑紫', era:'复古', hair:['双马尾','乌黑','长发'], makeup:['甜美哥特',60,'豆沙','平眉'], temp:'神秘', voice:'甜美萝莉音', accessory:'十字架项链', style:'写实摄影', colors:['#17171c','#4a145e','#8a5ab8','#2a2a30','#c0c4cc'], en:'black-purple lace lolita dress, twin tails, cross necklace' },
  { id:'card-b11-gothic-maid', name:'暗黑女仆 · 甜美哥特/黑白女仆装', cat:'甜美哥特', persona:'暗黑女仆，黑白女仆装蕾丝头饰白围裙，甜美克制', outfit:'女仆装', material:'棉质', color:'黑白', era:'复古', hair:['直发','乌黑','长发'], makeup:['甜美哥特',50,'蜜桃','平眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'蕾丝头饰', style:'写实摄影', colors:['#17171c','#ffffff','#e8e8e6','#9aa0a8','#0d0d10'], en:'black-white maid outfit with lace headband, modest length' },
  { id:'card-b11-academy-tennis', name:'网球学姐 · 学院制服/白网球裙', cat:'学院制服', persona:'网球学姐，白网球裙藏青滚边持球拍高马尾，清爽元气', outfit:'运动裙', material:'速干面料', color:'月白', era:'现代', hair:['高马尾','深棕','长发'], makeup:['清透日常',30,'蜜桃','自然眉'], temp:'元气', voice:'清亮少女音', accessory:'网球拍', style:'写实摄影', colors:['#ffffff','#1c2a4a','#16233e','#c8ccd2','#b8c8d8'], en:'white tennis dress with navy trim, holding racket, ponytail' },
  { id:'card-b11-academy-art', name:'美术生 · 学院制服/校服围裙画板', cat:'学院制服', persona:'美术生，藏青校服格裙颜料围裙抱画板，文艺清新', outfit:'学院制服', material:'西装面料', color:'藏青', era:'现代', hair:['低马尾','乌黑','长发'], makeup:['清透日常',30,'蜜桃','平眉'], temp:'文艺', voice:'清亮少女音', accessory:'画板', style:'写实摄影', colors:['#1c2a4a','#e8ddc8','#d9c8a8','#7aa7c7','#b5503a'], en:'school uniform with paint apron, holding sketchbook' },
  { id:'card-b11-sweet-strawberry', name:'草莓少女 · 甜美少女/粉色草莓印花裙', cat:'甜美少女', persona:'草莓少女，粉色草莓印花泡泡袖裙双麻花辫，软糯甜美', outfit:'连衣裙', material:'棉质', color:'草莓粉', era:'现代', hair:['双麻花辫','乌黑','长发'], makeup:['清透日常',35,'蜜桃','平眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'粉色蝴蝶结', style:'写实摄影', colors:['#f6c6d4','#ee8aa5','#d93a4a','#ffffff','#7ab648'], en:'pink strawberry-print dress, twin braids' },
  { id:'card-b11-sweet-sailor', name:'海军领少女 · 甜美少女/海军领水手服', cat:'甜美少女', persona:'水手服少女，藏青水手服红领巾百褶裙，清纯学院感', outfit:'水手服', material:'西装面料', color:'藏青', era:'现代', hair:['直发','乌黑','长发'], makeup:['清透日常',30,'蜜桃','平眉'], temp:'清新', voice:'清亮少女音', accessory:'红领巾', style:'写实摄影', colors:['#1c2a4a','#16233e','#c8102e','#ffffff','#e8e8e6'], en:'navy sailor uniform with red scarf, pleated skirt' },
  { id:'card-b11-hanfu-green', name:'青衫剑客 · 国风雅韵/青色劲装佩剑', cat:'国风雅韵', persona:'青衫剑客，青色交领长衫束腰佩剑高马尾，英气江湖', outfit:'汉服', material:'棉麻', color:'青色', era:'古代', hair:['高马尾','乌黑','长发'], makeup:['国风雅韵',45,'豆沙','剑眉'], temp:'英气', voice:'御姐音', accessory:'佩剑', style:'写实摄影', colors:['#2e7a78','#1f5a58','#f5efe0','#2a2a30','#c9a227'], en:'teal martial hanfu with sword, high ponytail (adult woman)' },
  { id:'card-b11-hanfu-plain', name:'素衣琴师 · 国风雅韵/月白交领长衫抱琴', cat:'国风雅韵', persona:'素衣琴师，月白交领长衫抱古琴银簪，清雅出尘', outfit:'汉服', material:'纱质', color:'月白', era:'古代', hair:['盘发','乌黑','中长'], makeup:['国风雅韵',40,'蜜桃','柳叶眉'], temp:'温柔', voice:'温柔治愈音', accessory:'古琴', style:'写实摄影', colors:['#f5f2ea','#e8e2d4','#b8c0cc','#8a6a4a','#ffffff'], en:'plain moon-white cross-collar robe holding guqin' },
  { id:'card-b11-office-doctor', name:'女医生 · 都市职场/白大褂听诊器', cat:'都市职场', persona:'女医生，白大褂浅蓝手术服听诊器盘发，干练专业', outfit:'白大褂', material:'棉质', color:'月白浅蓝', era:'现代', hair:['盘发','乌黑','中长'], makeup:['清透日常',30,'蜜桃','自然眉'], temp:'干练', voice:'温柔治愈音', accessory:'听诊器', style:'写实摄影', colors:['#ffffff','#8fb8dd','#6a9fd0','#e8e8e6','#2a2a30'], en:'white doctor coat with stethoscope, neat bun' },
  { id:'card-b11-street-skate', name:'滑板少女 · 街头潮酷/oversize卫衣滑板', cat:'街头潮酷', persona:'滑板少女，米色oversize卫衣军绿工装短裤持滑板，酷飒随性', outfit:'卫衣套装', material:'棉质', color:'米色军绿', era:'现代', hair:['直发','乌黑','长发'], makeup:['清透日常',35,'豆沙','自然眉'], temp:'英气', voice:'清亮少女音', accessory:'滑板', style:'写实摄影', colors:['#e8ddc8','#5a6248','#454e38','#e8e8e6','#17171c'], en:'oversized hoodie, cargo shorts, holding skateboard, cap' },
];
const batch11Assets: Asset[] = [
  ...[...BATCH11_POSES_A, ...BATCH11_POSES_B].map(([id, name, image, cat, system, angle, field, value], i): Asset => ({
    id, category: '姿势动作', name, image, taxonomyCategory: cat, subcategory: cat, system, angle,
    poseNo: `B11-${String(i + 1).padStart(2, '0')}`, groupId: `pose-${cat}`,
    depthImage: image.replace('.webp', '-depth.webp'),
    tags: ['姿势动作', cat, system, angle, '白模', '深度图', '真实素材'],
    promptZh: `姿势动作：${name}，${system}，${angle}视角，素体白模（纯白连体运动服）参考，肢体比例自然、重心稳定`,
    promptEn: `pose reference: ${name}, white mannequin in plain white bodysuit, ${angle} view`,
    colors: ['#e8e8ea', '#b8bcc4', '#23232a'],
    apply: patch(c => { c.action[field] = value; }),
  })),
  ...BATCH11_STYLES.map(([id, name, image, en]): Asset => ({
    id, category: '画风', name, image, taxonomyCategory: '画风', subcategory: '画风',
    tags: ['画风', name, '真实素材'],
    promptZh: `画风：${name}，全片风格统一、光影与色彩体系一致`,
    promptEn: `art style: ${en}, consistent style, lighting and color palette across all shots`,
    colors: ['#e8e4da', '#7a7f8a', '#23232a'],
    apply: patch(c => setExtra(c, 'style', name)),
  })),
  ...BATCH11_CARDS.map((x): Asset => ({
    id: x.id, category: '角色卡', name: x.name, image: `/assets/${x.id}.webp`,
    tags: ['角色卡', x.cat, x.outfit, x.color, x.temp, x.style, '真实素材'],
    promptZh: `角色卡：${x.persona}，正/侧/背三视图+服装拆解+5色卡`,
    promptEn: `character card: ${x.en}, front/side/back views with outfit breakdown and 5-color palette`,
    colors: x.colors,
    apply: patch(c => { c.persona = x.persona; c.tags = [x.cat, x.temp, x.era];
      c.costume = { outfit: x.outfit, material: x.material, color: x.color, era: x.era };
      c.hair = { style: x.hair[0], color: x.hair[1], length: x.hair[2] };
      c.makeup = { style: x.makeup[0], intensity: x.makeup[1], lip: x.makeup[2], brow: x.makeup[3] };
      c.body.temperament = x.temp;
      c.voice = { timbre: x.voice, pitch: 0.95, rate: 0.95, accent: '标准普通话', emotion: '平静' };
      c.imageUrl = undefined; c.accessory = x.accessory; c.style = x.style; }),
  })),
];

/* ================= 第十二批：服装32（中国历代/夏季/春季/秋季各8）+ 人像发型32（51细分补真图） =================
   8 表 4x2 切图逐格看图核对。服装与 expansion/costumes.json 存量同名同分类合并（色卡最多四类），
   人像与 exp2-portrait 存量同名同分区合并（精确发型名此前无真图的 32 个细分，正脸16+造型16）。
   全部自生成，不复制、不复用冒充；偏差见批次 manifest。 */
const BATCH12_COSTUMES: CostumeTuple[] = [
  ['costume-b12-historic-han-black','玄黑棉麻汉制曲裾·01','/assets/costume-b12-historic-han-black.webp','中国历代','汉服','棉麻','玄黑','古代','black cotton-linen Han dynasty quju wrap robe with wide sleeves and waist sash'],
  ['costume-b12-historic-tang-white','月白雪纺唐制齐胸襦裙·01','/assets/costume-b12-historic-tang-white.webp','中国历代','襦裙','雪纺','月白','古代','moon-white chiffon Tang dynasty ruqun with sheer pibo shawl'],
  ['costume-b12-historic-song-navy','藏青羊毛宋制褙子套装·01','/assets/costume-b12-historic-song-navy.webp','中国历代','汉服','羊毛','藏青','古代','navy Song dynasty beizi long jacket over long skirt'],
  ['costume-b12-historic-qipao-silver','银灰缎面民国旗袍·01','/assets/costume-b12-historic-qipao-silver.webp','中国历代','旗袍','缎面','银灰','民国','silver-grey satin Republican-era long qipao'],
  ['costume-b12-historic-han-green','墨绿丝绸汉制曲裾·02','/assets/costume-b12-historic-han-green.webp','中国历代','汉服','丝绸','墨绿','古代','dark green silk Han dynasty quju wrap robe'],
  ['costume-b12-historic-tang-pink','藕粉棉麻唐制齐胸襦裙·02','/assets/costume-b12-historic-tang-pink.webp','中国历代','襦裙','棉麻','藕粉','古代','lotus pink Tang dynasty ruqun with sheer shawl'],
  ['costume-b12-historic-ming-red','正红羊毛明制马面裙套装·02','/assets/costume-b12-historic-ming-red.webp','中国历代','汉服','羊毛','正红','古代','true red Ming dynasty mamian pleated skirt outfit with gold trim'],
  ['costume-b12-historic-qipao-blue','雾蓝丝绸民国旗袍·06','/assets/costume-b12-historic-qipao-blue.webp','中国历代','旗袍','丝绸','雾蓝','民国','misty blue silk Republican-era long qipao'],
  ['costume-b12-summer-slip-red','正红棉麻吊带长裙·01','/assets/costume-b12-summer-slip-red.webp','夏季','连衣裙','棉麻','正红','现代','true red cotton-linen spaghetti-strap maxi sundress'],
  ['costume-b12-summer-shirt-blue','雾蓝雪纺亚麻衬衫套装·01','/assets/costume-b12-summer-shirt-blue.webp','夏季','衬衫套装','雪纺','雾蓝','现代','misty blue linen summer shirt and shorts set'],
  ['costume-b12-summer-resort-green','墨绿雪纺海岛度假裙·02','/assets/costume-b12-summer-resort-green.webp','夏季','连衣裙','雪纺','墨绿','现代','dark green chiffon island resort maxi dress'],
  ['costume-b12-summer-dress-ginger','姜黄针织雪纺连衣裙·02','/assets/costume-b12-summer-dress-ginger.webp','夏季','连衣裙','雪纺','姜黄','现代','ginger-yellow chiffon dress with knit bodice'],
  ['costume-b12-summer-slip-camel','驼色丝绸吊带长裙·02','/assets/costume-b12-summer-slip-camel.webp','夏季','连衣裙','丝绸','驼色','现代','camel silk slip maxi dress'],
  ['costume-b12-summer-shirt-grey','银灰棉麻亚麻衬衫套装·02','/assets/costume-b12-summer-shirt-grey.webp','夏季','衬衫套装','棉麻','银灰','现代','silver-grey linen shirt and wide trousers set'],
  ['costume-b12-summer-tee-denim','月白雪纺白T牛仔裙·03','/assets/costume-b12-summer-tee-denim.webp','夏季','牛仔套装','牛仔布','月白','现代','white T-shirt with blue denim midi skirt'],
  ['costume-b12-summer-dress-navy','藏青棉麻雪纺连衣裙·05','/assets/costume-b12-summer-dress-navy.webp','夏季','连衣裙','棉麻','藏青','现代','navy summer maxi dress'],
  ['costume-b12-spring-floral-white','月白丝绸碎花连衣裙·01','/assets/costume-b12-spring-floral-white.webp','春季','连衣裙','丝绸','月白','现代','moon-white silk floral spring dress'],
  ['costume-b12-spring-trench-navy','藏青棉麻薄风衣套装·01','/assets/costume-b12-spring-trench-navy.webp','春季','风衣','棉麻','藏青','现代','navy lightweight trench coat outfit'],
  ['costume-b12-spring-cardigan-camel','驼色雪纺针织开衫裙·01','/assets/costume-b12-spring-cardigan-camel.webp','春季','毛衣休闲','针织','驼色','现代','camel knit cardigan dress set'],
  ['costume-b12-spring-shirt-grey','银灰羊毛衬衫半裙·01','/assets/costume-b12-spring-shirt-grey.webp','春季','职业套裙','羊毛','银灰','现代','silver-grey shirt and midi skirt set'],
  ['costume-b12-spring-floral-pink','藕粉缎面碎花连衣裙·02','/assets/costume-b12-spring-floral-pink.webp','春季','连衣裙','缎面','藕粉','现代','lotus pink satin floral spring dress'],
  ['costume-b12-spring-trench-ginger','姜黄丝绸薄风衣套装·02','/assets/costume-b12-spring-trench-ginger.webp','春季','风衣','丝绸','姜黄','现代','ginger-yellow lightweight trench coat outfit'],
  ['costume-b12-spring-cardigan-red','正红棉麻针织开衫裙·02','/assets/costume-b12-spring-cardigan-red.webp','春季','毛衣休闲','针织','正红','现代','true red knit cardigan dress set'],
  ['costume-b12-spring-shirt-blue','雾蓝雪纺衬衫半裙·02','/assets/costume-b12-spring-shirt-blue.webp','春季','连衣裙','雪纺','雾蓝','现代','misty blue chiffon shirt and flowing skirt set'],
  ['costume-b12-autumn-plaid-pink','藕粉羊毛格纹西装裙·01','/assets/costume-b12-autumn-plaid-pink.webp','秋季','职业套裙','羊毛','藕粉','现代','lotus pink wool plaid blazer skirt suit'],
  ['costume-b12-autumn-knit-ginger','姜黄针织针织毛衣裙·01','/assets/costume-b12-autumn-knit-ginger.webp','秋季','毛衣休闲','针织','姜黄','现代','ginger-yellow knit sweater dress'],
  ['costume-b12-autumn-leather-red','正红缎面皮夹克套装·01','/assets/costume-b12-autumn-leather-red.webp','秋季','皮夹克','皮革','正红','现代','true red leather biker jacket outfit with black trousers'],
  ['costume-b12-autumn-corduroy-blue','雾蓝丝绸灯芯绒长裙·01','/assets/costume-b12-autumn-corduroy-blue.webp','秋季','连衣裙','灯芯绒','雾蓝','现代','misty blue corduroy maxi skirt with cream knit top'],
  ['costume-b12-autumn-plaid-white','月白雪纺格纹西装裙·02','/assets/costume-b12-autumn-plaid-white.webp','秋季','职业套裙','雪纺','月白','现代','moon-white plaid blazer skirt suit'],
  ['costume-b12-autumn-knit-navy','藏青羊毛针织毛衣裙·02','/assets/costume-b12-autumn-knit-navy.webp','秋季','毛衣休闲','羊毛','藏青','现代','navy wool knit sweater dress'],
  ['costume-b12-autumn-leather-camel','驼色针织皮夹克套装·02','/assets/costume-b12-autumn-leather-camel.webp','秋季','皮夹克','皮革','驼色','现代','camel leather jacket with knit top outfit'],
  ['costume-b12-autumn-corduroy-grey','银灰缎面灯芯绒长裙·02','/assets/costume-b12-autumn-corduroy-grey.webp','秋季','连衣裙','灯芯绒','银灰','现代','silver-grey corduroy maxi skirt with grey top'],
];
type Portrait12Tuple = [string,string,string,string,string,string,string,string,string,string];
const BATCH12_PORTRAITS: Portrait12Tuple[] = [
  ['portrait-b12-short-buzz','乌黑寸头正脸参考','/assets/portrait-b12-short-buzz.webp','短发','寸头','正脸参考','乌黑','寸头','短发','jet black buzz cut'],
  ['portrait-b12-short-crop','乌黑短碎发正脸参考','/assets/portrait-b12-short-crop.webp','短发','短碎发','正脸参考','乌黑','短发','短发','jet black short textured crop'],
  ['portrait-b12-short-ear','乌黑耳下短发正脸参考','/assets/portrait-b12-short-ear.webp','短发','耳下短发','正脸参考','乌黑','波波头','短发','jet black ear-length sleek short hair'],
  ['portrait-b12-short-sidepart','乌黑侧分短发正脸参考','/assets/portrait-b12-short-sidepart.webp','短发','侧分短发','正脸参考','乌黑','短发','短发','jet black side-part short hair'],
  ['portrait-b12-short-oil','乌黑油头正脸参考','/assets/portrait-b12-short-oil.webp','短发','油头','正脸参考','乌黑','背头','短发','jet black slicked-back oil-head pompadour'],
  ['portrait-b12-short-wolf','乌黑狼尾短发正脸参考','/assets/portrait-b12-short-wolf.webp','短发','狼尾短发','正脸参考','乌黑','狼尾','中长','jet black wolf-cut short hair with mullet tail'],
  ['portrait-b12-short-hime','乌黑公主切短发正脸参考','/assets/portrait-b12-short-hime.webp','短发','公主切短发','正脸参考','乌黑','公主切','中长','jet black hime-cut short hair'],
  ['portrait-b12-short-wool','乌黑羊毛卷短发正脸参考','/assets/portrait-b12-short-wool.webp','短发','羊毛卷短发','正脸参考','乌黑','羊毛卷','短发','jet black tight wool curls short hair'],
  ['portrait-b12-mid-collarbone','深棕锁骨发造型氛围','/assets/portrait-b12-mid-collarbone.webp','中发','锁骨发','造型氛围','深棕','长直发','中长','dark brown collarbone-length straight hair'],
  ['portrait-b12-mid-centerpart','深棕中分中发造型氛围','/assets/portrait-b12-mid-centerpart.webp','中发','中分中发','造型氛围','深棕','长直发','中长','dark brown center-part medium hair'],
  ['portrait-b12-mid-airbangs','深棕空气刘海中发造型氛围','/assets/portrait-b12-mid-airbangs.webp','中发','空气刘海中发','造型氛围','深棕','空气刘海长发','中长','dark brown medium hair with airy bangs'],
  ['portrait-b12-mid-lowbun','深棕低盘发造型氛围','/assets/portrait-b12-mid-lowbun.webp','中发','低盘发','造型氛围','深棕','盘发','中长','dark brown low bun updo'],
  ['portrait-b12-mid-halfup','深棕半扎发造型氛围','/assets/portrait-b12-mid-halfup.webp','中发','半扎发','造型氛围','深棕','丸子头','中长','dark brown half-up half-down medium hair'],
  ['portrait-b12-mid-braid','深棕编发中发造型氛围','/assets/portrait-b12-mid-braid.webp','中发','编发中发','造型氛围','深棕','编发','中长','dark brown braided medium hair'],
  ['portrait-b12-mid-inward','深棕内扣中发造型氛围','/assets/portrait-b12-mid-inward.webp','中发','内扣中发','造型氛围','深棕','波波头','中长','dark brown medium hair with inward-curled ends'],
  ['portrait-b12-mid-outward','深棕外翻中发造型氛围','/assets/portrait-b12-mid-outward.webp','中发','外翻中发','造型氛围','深棕','波波头','中长','dark brown medium hair with outward-flipped ends'],
  ['portrait-b12-midlong-waves','乌黑大波浪中长正脸参考','/assets/portrait-b12-midlong-waves.webp','中长发','大波浪中长','正脸参考','乌黑','大波浪','长发','jet black medium-long big waves'],
  ['portrait-b12-midlong-straight','乌黑长直发中长正脸参考','/assets/portrait-b12-midlong-straight.webp','中长发','长直发中长','正脸参考','乌黑','长直发','长发','jet black medium-long straight hair'],
  ['portrait-b12-midlong-twinbraids','乌黑双麻花辫正脸参考','/assets/portrait-b12-midlong-twinbraids.webp','中长发','双麻花辫','正脸参考','乌黑','编发','长发','jet black twin braids'],
  ['portrait-b12-midlong-halfdrape','乌黑半披发正脸参考','/assets/portrait-b12-midlong-halfdrape.webp','中长发','半披发','正脸参考','乌黑','长直发','长发','jet black half-draped long hair'],
  ['portrait-b12-midlong-gufengbun','乌黑古风发髻正脸参考','/assets/portrait-b12-midlong-gufengbun.webp','中长发','古风发髻','正脸参考','乌黑','盘发','中长','jet black classical Chinese updo bun with hairpin'],
  ['portrait-b12-midlong-fingerwave','乌黑手推波纹长正脸参考','/assets/portrait-b12-midlong-fingerwave.webp','中长发','手推波纹长','正脸参考','乌黑','手推波纹','长发','jet black long finger-wave hairstyle'],
  ['portrait-b12-midlong-woollong','乌黑羊毛卷长正脸参考','/assets/portrait-b12-midlong-woollong.webp','中长发','羊毛卷长','正脸参考','乌黑','羊毛卷','长发','jet black long tight wool curls'],
  ['portrait-b12-midlong-xlong','乌黑超长直发正脸参考','/assets/portrait-b12-midlong-xlong.webp','长发','超长直发','正脸参考','乌黑','长直发','超长','jet black extra-long straight hair'],
  ['portrait-b12-long-waves','深棕大波浪长发造型氛围','/assets/portrait-b12-long-waves.webp','长发','大波浪长发','造型氛围','深棕','大波浪','长发','dark brown long big waves'],
  ['portrait-b12-long-braid','深棕长编发造型氛围','/assets/portrait-b12-long-braid.webp','长发','长编发','造型氛围','深棕','编发','长发','dark brown one long braid'],
  ['portrait-b12-long-gufeng','深棕古风长发造型氛围','/assets/portrait-b12-long-gufeng.webp','长发','古风长发','造型氛围','深棕','长直发','长发','dark brown classical Chinese long flowing hair with jade hairpin'],
  ['portrait-b12-long-hime','深棕公主切长发造型氛围','/assets/portrait-b12-long-hime.webp','长发','公主切长发','造型氛围','深棕','公主切','长发','dark brown long hime cut'],
  ['portrait-b12-long-airxlong','深棕空气刘海超长造型氛围','/assets/portrait-b12-long-airxlong.webp','长发','空气刘海超长','造型氛围','深棕','空气刘海长发','超长','dark brown extra-long hair with airy bangs'],
  ['portrait-b12-long-curls','深棕卷发长发造型氛围','/assets/portrait-b12-long-curls.webp','长发','卷发长发','造型氛围','深棕','大波浪','长发','dark brown long spiral curls'],
  ['portrait-b12-long-lowpony','深棕低马尾长发造型氛围','/assets/portrait-b12-long-lowpony.webp','长发','低马尾长发','造型氛围','深棕','低马尾','长发','dark brown long low ponytail'],
  ['portrait-b12-long-hairpinbun','深棕发簪盘发造型氛围','/assets/portrait-b12-long-hairpinbun.webp','长发','发簪盘发','造型氛围','深棕','盘发','长发','dark brown elegant updo bun with hair stick'],
];
const batch12Assets: Asset[] = [
  ...BATCH12_COSTUMES.map(([id, name, image, cat, outfit, material, color, era, en]): Asset => ({
    id, category: '服装', name, image, taxonomyCategory: cat, subcategory: cat, season: cat,
    tags: ['服装', cat, outfit, material, color, '真实素材'],
    promptZh: `服装：${name}，${material}材质，${era}风格，隐形人台整套展示、面料纹理真实`,
    promptEn: `outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors: ['#e8e4da', '#c9a45c', '#7a7f8a'],
    apply: patch(c => { c.costume = { outfit, material, color, era }; }),
  })),
  ...BATCH12_PORTRAITS.map(([id, name, image, hairLength, hairstyle, section, color, applyStyle, applyLength, en], i): Asset => ({
    id, category: '发型', name, image, taxonomyCategory: section, subcategory: hairLength,
    section, hairLength, hairstyle, featured: i % 4 === 0, popular: i % 3 === 0,
    tags: ['人像', hairLength, hairstyle, color, '真实素材'],
    promptZh: `人像发型：${color}${hairstyle}，${hairLength}，${section}，发丝根根分明、光泽自然`,
    promptEn: `portrait hairstyle reference: ${en}, individual strands, natural shine`,
    colors: [color === '深棕' ? '#3d2a1e' : '#1a1512', '#c9a45c', '#f0d2b8'],
    apply: patch(c => { c.hair = { style: applyStyle, color, length: applyLength }; }),
  })),
];

/* ================= 第十三批：姿势32白模+深度派生（手势/抱臂/托腮/站姿各8）+ 角色卡32（色卡前八分类各4） =================
   8 表切图逐格看图核对。姿势与存量色卡同名同分类合并（手势色卡26/抱臂16/托腮16/站姿15），深度图由白模程序化派生；
   角色卡与存量同基名合并（国风雅韵/都市职场/幻想立绘/法式复古/街头潮酷/礼服派对/甜美哥特/学院制服，色卡31-35），
   取 card-seed/preset 存量名优先、exp-character 存量名补足。全部自生成，不复制、不复用冒充；偏差见批次 manifest。 */
const BATCH13_POSES: PoseTuple[] = [
  ['pose-b13-gesture-front','手势姿势 · 正面视角','/assets/pose-b13-gesture-front.webp','手势','全身单人·标准','正面','gesture','手势丰富'],
  ['pose-b13-gesture-34','手势姿势 · 斜前视角','/assets/pose-b13-gesture-34.webp','手势','全身单人·标准','斜前','gesture','手势丰富'],
  ['pose-b13-gesture-side','手势姿势 · 侧面视角','/assets/pose-b13-gesture-side.webp','手势','全身单人·标准','侧面','gesture','手势丰富'],
  ['pose-b13-gesture-back','手势姿势 · 背面视角','/assets/pose-b13-gesture-back.webp','手势','全身单人·标准','背面','gesture','手势丰富'],
  ['pose-b13-gesture-top','手势姿势 · 俯视视角','/assets/pose-b13-gesture-top.webp','手势','上半身单人','俯视','gesture','手势丰富'],
  ['pose-b13-gesture-tap','指尖轻叩','/assets/pose-b13-gesture-tap.webp','手势','全身单人·标准','正面','gesture','指尖轻叩'],
  ['pose-b13-gesture-shrug','摊手无奈','/assets/pose-b13-gesture-shrug.webp','手势','全身单人·标准','正面','gesture','摊手'],
  ['pose-b13-gesture-tea','端杯品茗','/assets/pose-b13-gesture-tea.webp','手势','全身单人·标准','正面','gesture','端杯品茗'],
  ['pose-b13-arms-front','抱臂姿势 · 正面视角','/assets/pose-b13-arms-front.webp','抱臂','全身单人·标准','正面','posture','抱臂而立'],
  ['pose-b13-arms-34','抱臂姿势 · 斜前视角','/assets/pose-b13-arms-34.webp','抱臂','全身单人·标准','斜前','posture','抱臂而立'],
  ['pose-b13-arms-side','抱臂姿势 · 侧面视角','/assets/pose-b13-arms-side.webp','抱臂','全身单人·标准','侧面','posture','抱臂而立'],
  ['pose-b13-arms-back','抱臂姿势 · 背面视角','/assets/pose-b13-arms-back.webp','抱臂','全身单人·标准','背面','posture','抱臂而立'],
  ['pose-b13-arms-top','抱臂姿势 · 俯视视角','/assets/pose-b13-arms-top.webp','抱臂','上半身单人','俯视','posture','抱臂而立'],
  ['pose-b13-arms-defiant','双手抱臂挑衅','/assets/pose-b13-arms-defiant.webp','抱臂','全身单人·标准','正面','gesture','双手抱臂'],
  ['pose-b13-arms-front06','抱臂·正面·06','/assets/pose-b13-arms-front06.webp','抱臂','上半身单人','正面','posture','抱臂而立'],
  ['pose-b13-arms-34-07','抱臂·斜前·07','/assets/pose-b13-arms-34-07.webp','抱臂','上半身单人','斜前','posture','抱臂而立'],
  ['pose-b13-chin-front','托腮姿势 · 正面视角','/assets/pose-b13-chin-front.webp','托腮','全身单人·标准','正面','gesture','托腮'],
  ['pose-b13-chin-34','托腮姿势 · 斜前视角','/assets/pose-b13-chin-34.webp','托腮','全身单人·标准','斜前','gesture','托腮'],
  ['pose-b13-chin-side','托腮姿势 · 侧面视角','/assets/pose-b13-chin-side.webp','托腮','全身单人·标准','侧面','gesture','托腮'],
  ['pose-b13-chin-back','托腮姿势 · 背面视角','/assets/pose-b13-chin-back.webp','托腮','全身单人·标准','背面','gesture','托腮'],
  ['pose-b13-chin-top','托腮姿势 · 俯视视角','/assets/pose-b13-chin-top.webp','托腮','上半身单人','俯视','gesture','托腮'],
  ['pose-b13-chin-scrutinize','托下巴审视','/assets/pose-b13-chin-scrutinize.webp','托腮','全身单人·标准','正面','gesture','托下巴'],
  ['pose-b13-chin-front06','托腮·正面·06','/assets/pose-b13-chin-front06.webp','托腮','上半身单人','正面','gesture','托腮'],
  ['pose-b13-chin-34-07','托腮·斜前·07','/assets/pose-b13-chin-34-07.webp','托腮','上半身单人','斜前','gesture','托腮'],
  ['pose-b13-stand-front','站姿姿势 · 正面视角','/assets/pose-b13-stand-front.webp','站姿','全身单人·标准','正面','posture','挺拔站姿'],
  ['pose-b13-stand-34','站姿姿势 · 斜前视角','/assets/pose-b13-stand-34.webp','站姿','全身单人·标准','斜前','posture','挺拔站姿'],
  ['pose-b13-stand-side','站姿姿势 · 侧面视角','/assets/pose-b13-stand-side.webp','站姿','全身单人·标准','侧面','posture','挺拔站姿'],
  ['pose-b13-stand-back','站姿姿势 · 背面视角','/assets/pose-b13-stand-back.webp','站姿','全身单人·标准','背面','posture','挺拔站姿'],
  ['pose-b13-stand-top','站姿姿势 · 俯视视角','/assets/pose-b13-stand-top.webp','站姿','上半身单人','俯视','posture','挺拔站姿'],
  ['pose-b13-stand-front06','站姿·正面·06','/assets/pose-b13-stand-front06.webp','站姿','全身单人·标准','正面','posture','挺拔站姿'],
  ['pose-b13-stand-34-07','站姿·斜前·07','/assets/pose-b13-stand-34-07.webp','站姿','全身单人·标准','斜前','posture','挺拔站姿'],
  ['pose-b13-stand-side08','站姿·侧面·08','/assets/pose-b13-stand-side08.webp','站姿','全身单人·标准','侧面','posture','挺拔站姿'],
];
const BATCH13_CARDS: Card7[] = [
  { id:'card-b13-suqingluan', name:'苏青鸾 · 古装/江湖/女侠', cat:'国风雅韵', persona:'苏青鸾，江湖女侠，墨绿交领劲装高马尾佩剑，快意恩仇', outfit:'古装劲装', material:'棉麻', color:'墨绿', era:'古代', hair:['高马尾','深棕','超长'], makeup:['清透日常',40,'豆沙','英气剑眉'], temp:'英气', voice:'御姐音', accessory:'佩剑', style:'国风水墨', colors:['#1f4636','#2e5a44','#e8e4da','#3d2a1e','#8a6d3b'], en:'jianghu swordswoman in dark green martial hanfu, high ponytail, sheathed sword' },
  { id:'card-b13-jianghu-swordsman', name:'江湖侠客 · 古装/江湖/英气', cat:'国风雅韵', persona:'江湖侠客，墨绿侠客装乌黑高马尾佩剑，仗剑天涯', outfit:'侠客装', material:'棉麻', color:'墨绿', era:'古代', hair:['高马尾','乌黑','超长'], makeup:['男士修容',20,'无','英气剑眉'], temp:'英气', voice:'清澈少年音', accessory:'佩剑', style:'国风水墨', colors:['#1f4636','#24382e','#17171c','#8a6d3b','#7a7f8a'], en:'wandering swordsman in dark green robe, black high ponytail, sword at waist' },
  { id:'card-b13-imperial-consort', name:'宫廷贵妃 · 古装/宫廷/妩媚', cat:'国风雅韵', persona:'宫廷贵妃，正红金绣宫装盘发金步摇，妩媚藏锋', outfit:'宫装', material:'刺绣锦缎', color:'正红', era:'古代', hair:['盘发','乌黑','中长'], makeup:['花钿妆',60,'正红','弯月眉'], temp:'妩媚', voice:'御姐音', accessory:'步摇', style:'电影胶片', colors:['#a51f2d','#c8102e','#c9a45c','#f5efe0','#5e1f2a'], en:'imperial noble consort in red gold-embroidered palace gown, updo with gold hairpins' },
  { id:'card-b13-taoist-master', name:'道士高人 · 古装/道士/神秘', cat:'国风雅韵', persona:'道士高人，雾灰道袍银白发髻持拂尘，仙风道骨', outfit:'道袍', material:'棉麻', color:'雾灰', era:'古代', hair:['盘发','银白','中长'], makeup:['素颜',10,'无','自然眉'], temp:'神秘', voice:'沧桑大叔音', accessory:'拂尘', style:'国风水墨', colors:['#9aa0a8','#c8ccd2','#e8e4da','#2a2a30','#8a5a3a'], en:'taoist master in mist-grey robe, silver-white topknot, holding horsetail whisk' },
  { id:'card-b13-lu-zeming', name:'陆则明 · 现代/总裁/腹黑', cat:'都市职场', persona:'陆则明，藏青三件套西装侧分油头，沉稳腹黑的集团总裁', outfit:'西装套装', material:'羊毛', color:'藏青', era:'现代', hair:['侧分油头','乌黑','短发'], makeup:['男士修容',20,'无','英气剑眉'], temp:'霸气', voice:'磁性男低音', accessory:'腕表', style:'写实摄影', colors:['#1c2a4a','#16233e','#ffffff','#17171c','#b8bcc4'], en:'corporate CEO man in navy three-piece suit, slicked side-part hair' },
  { id:'card-b13-astronaut', name:'宇航员 · 科幻/太空/沉稳', cat:'都市职场', persona:'宇航员，月白宇航服背包系统乌黑寸头，沉稳可靠', outfit:'宇航服', material:'机能面料', color:'月白', era:'未来科幻', hair:['寸头','乌黑','短发'], makeup:['男士修容',15,'无','英气剑眉'], temp:'阳光', voice:'磁性男低音', accessory:'头盔', style:'写实摄影', colors:['#ffffff','#c8ccd2','#7a7f8a','#2a2a30','#c8102e'], en:'astronaut man in white spacesuit with backpack unit and helmet in breakdown' },
  { id:'card-b13-rural-teacher', name:'乡村教师 · 现代/乡村/温柔', cat:'都市职场', persona:'乡村教师，月白针织毛衣配长裙深棕低马尾抱书，温柔坚定', outfit:'毛衣休闲', material:'针织', color:'月白', era:'现代', hair:['低马尾','深棕','长发'], makeup:['素颜',10,'裸粉','自然眉'], temp:'温柔', voice:'温柔治愈音', accessory:'书本', style:'水彩', colors:['#f5efe0','#e8ddc8','#d9c8a8','#3d2a1e','#7fae8e'], en:'rural schoolteacher woman in cream knit sweater and long skirt, low ponytail, holding book' },
  { id:'card-b13-police-captain', name:'刑警队长 · 现代/刑侦/英气', cat:'都市职场', persona:'刑警队长，雾灰风衣乌黑低马尾持文件夹，雷厉风行', outfit:'风衣', material:'棉麻', color:'雾灰', era:'现代', hair:['低马尾','乌黑','长发'], makeup:['清透日常',30,'豆沙','英气剑眉'], temp:'英气', voice:'御姐音', accessory:'文件夹', style:'电影胶片', colors:['#9aa0a8','#c8ccd2','#17171c','#2a2a30','#e8e4da'], en:'criminal police captain woman in grey trench coat, low ponytail, holding folder' },
  { id:'card-b13-elf-princess', name:'精灵公主 · 幻想/精灵/清冷', cat:'幻想立绘', persona:'精灵公主，月白精灵长裙银白超长直发尖耳，清冷出尘', outfit:'精灵长裙', material:'薄纱', color:'月白', era:'幻想', hair:['长直发','银白','超长'], makeup:['韩式水光',40,'蜜桃','平眉'], temp:'清冷', voice:'温柔治愈音', accessory:'珍珠发箍', style:'梦幻柔焦', colors:['#f5f2ea','#e8e2d4','#c9a45c','#d9d9d9','#ffffff'], en:'elven princess, silver-white extra-long straight hair, pointed ears, moon-white elf gown' },
  { id:'card-b13-magic-student', name:'魔法学院少女 · 幻想/魔法/阳光', cat:'幻想立绘', persona:'魔法学院少女，藏青魔法袍栗色双马尾持魔杖，阳光冒失', outfit:'魔法袍', material:'羊毛', color:'藏青', era:'幻想', hair:['双马尾','栗色','长发'], makeup:['清透日常',30,'蜜桃','自然眉'], temp:'阳光', voice:'甜美萝莉音', accessory:'魔杖', style:'日系动漫', colors:['#1c2a4a','#16233e','#c9a45c','#ffffff','#6b4226'], en:'magic academy young woman in navy robe, chestnut twin tails, holding wand' },
  { id:'card-b13-mecha-pilot', name:'机甲驾驶员 · 科幻/机甲/坚毅', cat:'幻想立绘', persona:'机甲驾驶员，雾灰机甲战衣酒红短发，冷静坚毅', outfit:'机甲战衣', material:'金属机能面料', color:'雾灰', era:'未来科幻', hair:['短发','酒红','短发'], makeup:['清透日常',25,'豆沙','英气剑眉'], temp:'英气', voice:'御姐音', accessory:'头戴耳机', style:'3D渲染', colors:['#9aa0a8','#5a6270','#17171c','#6e1423','#c8102e'], en:'mecha pilot woman in grey futuristic pilot suit, wine-red short hair' },
  { id:'card-b13-fantasy-01', name:'窗边英气·幻想立绘01 · 幻想立绘/幻想长袍', cat:'幻想立绘', persona:'窗边英气，青金幻想长袍古风发髻，英气逼人', outfit:'幻想长袍', material:'刺绣锦缎', color:'青绿', era:'幻想', hair:['盘发','乌黑','中长'], makeup:['国风雅韵',45,'豆沙','柳叶眉'], temp:'英气', voice:'御姐音', accessory:'金簪', style:'写实摄影', colors:['#1f6f6b','#2e8a84','#c9a45c','#f5efe0','#1c2a4a'], en:'fantasy heroine in teal gold-embroidered long robe, classical updo bun' },
  { id:'card-b13-warlord', name:'民国军阀 · 民国/军阀/霸气', cat:'法式复古', persona:'民国军阀，玄黑军阀装乌黑背头长靴，笑里藏刀', outfit:'军阀装', material:'羊毛', color:'玄黑', era:'民国', hair:['背头','乌黑','短发'], makeup:['男士修容',25,'无','英气剑眉'], temp:'霸气', voice:'沧桑大叔音', accessory:'皮手套', style:'复古港风', colors:['#17171c','#2a2a30','#3a2e22','#8a6d3b','#b8bcc4'], en:'Republican-era warlord man in black military uniform and boots, slicked-back hair' },
  { id:'card-b13-hk-singer', name:'港风舞女 · 年代/港风/魅惑', cat:'法式复古', persona:'港风舞女，正红连衣裙乌黑大波浪红唇，风情万种', outfit:'连衣裙', material:'丝绸', color:'正红', era:'年代怀旧', hair:['大波浪','乌黑','长发'], makeup:['复古红唇',80,'正红','柳叶眉'], temp:'妩媚', voice:'御姐音', accessory:'珍珠耳环', style:'复古港风', colors:['#c8102e','#a51f2d','#6e1423','#f2c9c9','#17171c'], en:'1990s Hong Kong dance-hall singer in red dress, black big waves, red lipstick' },
  { id:'card-b13-french-01', name:'舞台梦幻·法式复古01 · 法式复古/复古茶歇裙', cat:'法式复古', persona:'舞台梦幻，藕粉碎花复古茶歇裙空气刘海长发，梦幻甜美', outfit:'复古茶歇裙', material:'雪纺', color:'藕粉', era:'复古', hair:['空气刘海长发','乌黑','长发'], makeup:['法式复古',45,'蜜桃','自然眉'], temp:'梦幻', voice:'温柔治愈音', accessory:'珍珠耳环', style:'写实摄影', colors:['#f6cdd8','#ee9db4','#f5efe0','#d9a7b8','#ffffff'], en:'woman in blush-pink floral French retro tea dress, long hair with airy bangs' },
  { id:'card-b13-french-02', name:'黄昏清冷·法式复古02 · 法式复古/复古茶歇裙', cat:'法式复古', persona:'黄昏清冷，鼠尾草绿复古茶歇裙法式卷发，清冷优雅', outfit:'复古茶歇裙', material:'棉质', color:'鼠尾草绿', era:'复古', hair:['大波浪','深棕','中长'], makeup:['法式复古',50,'豆沙','自然眉'], temp:'清冷', voice:'温柔治愈音', accessory:'腕表', style:'写实摄影', colors:['#8fae94','#6d8a72','#ffffff','#d9c8a8','#3d2a1e'], en:'woman in sage-green French retro tea dress with white collar, French wavy hair' },
  { id:'card-b13-cyber-hacker', name:'赛博黑客少女 · 科幻/赛博/神秘', cat:'街头潮酷', persona:'赛博黑客少女，玄黑赛博机能装雾蓝狼尾挂耳机，神秘酷飒', outfit:'赛博装', material:'机能面料', color:'玄黑', era:'未来科幻', hair:['狼尾','雾蓝','中长'], makeup:['烟熏',65,'浆果色','平眉'], temp:'神秘', voice:'清亮少女音', accessory:'头戴耳机', style:'赛博霓虹', colors:['#8fb4d9','#17171c','#2a2a30','#b8bcc4','#d6e4f0'], en:'cyber hacker young woman, mist-blue wolf cut, black techwear, headphones' },
  { id:'card-b13-esports', name:'电竞少年 · 现代/电竞/阳光', cat:'街头潮酷', persona:'电竞少年，玄黑卫衣工装裤奶茶棕狼尾戴耳机，意气风发', outfit:'卫衣街头', material:'棉麻', color:'玄黑', era:'现代', hair:['狼尾','奶茶棕','中长'], makeup:['素颜',10,'无','自然眉'], temp:'阳光', voice:'清澈少年音', accessory:'头戴耳机', style:'赛博霓虹', colors:['#b08d57','#17171c','#2a2a30','#9aa0a8','#e8e4da'], en:'esports young man in black hoodie and cargo pants, milk-tea brown wolf cut, gaming headphones' },
  { id:'card-b13-street-01', name:'海边沉静·街头潮酷01 · 街头潮酷/机能夹克套装', cat:'街头潮酷', persona:'海边沉静，军绿机能夹克套装法式卷发，沉静酷飒', outfit:'机能夹克套装', material:'机能面料', color:'军绿', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',35,'豆沙','自然眉'], temp:'沉静', voice:'御姐音', accessory:'斜挎包', style:'写实摄影', colors:['#5a6248','#454e38','#17171c','#d9d2c0','#b8b0a0'], en:'woman in olive techwear jacket set, French wavy hair' },
  { id:'card-b13-street-02', name:'舞台娇俏·街头潮酷02 · 街头潮酷/机能夹克套装', cat:'街头潮酷', persona:'舞台娇俏，黑粉机能夹克套装低盘发，娇俏甜酷', outfit:'机能夹克套装', material:'机能面料', color:'黑粉', era:'现代', hair:['低盘发','乌黑','中长'], makeup:['清透日常',40,'蜜桃','平眉'], temp:'娇俏', voice:'清亮少女音', accessory:'斜挎包', style:'写实摄影', colors:['#17171c','#f28bb4','#f6c6d4','#e8e4da','#2a2a30'], en:'woman in black-pink techwear jacket set, low bun' },
  { id:'card-b13-idol-singer', name:'偶像歌手 · 现代/舞台/甜美', cat:'礼服派对', persona:'偶像歌手，藕粉薄纱晚礼服奶茶棕羊毛卷持麦克风，光芒四射', outfit:'晚礼服', material:'薄纱', color:'藕粉', era:'现代', hair:['羊毛卷','奶茶棕','中长'], makeup:['韩式水光',50,'玫红','平眉'], temp:'甜美', voice:'甜美萝莉音', accessory:'麦克风', style:'韩系清新', colors:['#f6cdd8','#ee9db4','#f5e6da','#ffffff','#b08d57'], en:'idol singer in blush-pink tulle evening gown, milk-tea wool curls, holding microphone' },
  { id:'card-b13-gala-01', name:'夜色飒爽·礼服派对01 · 礼服派对/晚礼服', cat:'礼服派对', persona:'夜色飒爽，藏青缎面开衩晚礼服低盘发，飒爽贵气', outfit:'晚礼服', material:'缎面', color:'藏青', era:'现代', hair:['低盘发','乌黑','中长'], makeup:['精致晚宴',60,'豆沙','柳叶眉'], temp:'飒爽', voice:'御姐音', accessory:'手拿包', style:'写实摄影', colors:['#1c2a4a','#16233e','#b8c8d8','#e8e8e6','#d9c8a8'], en:'woman in navy satin evening gown with slit, low bun' },
  { id:'card-b13-gala-02', name:'海边慵懒·礼服派对02 · 礼服派对/晚礼服', cat:'礼服派对', persona:'海边慵懒，香槟金亮片晚礼服乌黑长直发，慵懒闪耀', outfit:'晚礼服', material:'亮片', color:'香槟金', era:'现代', hair:['长直发','乌黑','长发'], makeup:['精致晚宴',55,'蜜桃','自然眉'], temp:'慵懒', voice:'御姐音', accessory:'金耳环', style:'写实摄影', colors:['#d9bc7a','#c9a45c','#f5efe0','#e8ddc8','#8a6d3b'], en:'woman in champagne-gold sequin evening gown, long straight black hair' },
  { id:'card-b13-gala-03', name:'舞台灵动·礼服派对03 · 礼服派对/晚礼服', cat:'礼服派对', persona:'舞台灵动，酒红丝绒晚礼服银白短发，灵动贵气', outfit:'晚礼服', material:'丝绒', color:'酒红', era:'现代', hair:['短发','银白','短发'], makeup:['精致晚宴',60,'正红','柳叶眉'], temp:'灵动', voice:'御姐音', accessory:'手拿包', style:'写实摄影', colors:['#6e1423','#4a0e18','#d9a7b8','#17171c','#f5efe0'], en:'woman in burgundy velvet evening gown, silver-white short hair' },
  { id:'card-b13-scavenger', name:'末世拾荒者 · 科幻/末世/忧郁', cat:'甜美哥特', persona:'末世拾荒者，墨绿机能服战术背心深棕编发背包，忧郁坚韧', outfit:'机能服', material:'机能面料', color:'墨绿', era:'近未来', hair:['编发','深棕','长发'], makeup:['清透日常',20,'裸粉','英气剑眉'], temp:'忧郁', voice:'御姐音', accessory:'背包', style:'厚涂原画', colors:['#5a6248','#6d7a52','#17171c','#6b4a2f','#7a6a52'], en:'post-apocalyptic scavenger woman in olive techwear with vest and backpack, long braid' },
  { id:'card-b13-gothic-01', name:'街角娇俏·甜美哥特01 · 甜美哥特/哥特洛丽塔裙', cat:'甜美哥特', persona:'街角娇俏，黑白哥特洛丽塔裙银白短发蕾丝头饰，娇俏甜美', outfit:'哥特洛丽塔裙', material:'蕾丝', color:'黑白', era:'复古', hair:['短发','银白','短发'], makeup:['甜美哥特',50,'蜜桃','平眉'], temp:'娇俏', voice:'甜美萝莉音', accessory:'蕾丝头饰', style:'写实摄影', colors:['#ffffff','#f0ead8','#17171c','#b8bcc4','#0d0d10'], en:'woman in black-white gothic lolita dress, silver-white short hair, lace headdress' },
  { id:'card-b13-gothic-02', name:'晨光英气·甜美哥特02 · 甜美哥特/哥特洛丽塔裙', cat:'甜美哥特', persona:'晨光英气，黑红哥特洛丽塔裙齐肩短发，英气神秘', outfit:'哥特洛丽塔裙', material:'蕾丝', color:'黑红', era:'复古', hair:['短发','乌黑','短发'], makeup:['甜美哥特',55,'豆沙','平眉'], temp:'英气', voice:'清亮少女音', accessory:'蝴蝶结发饰', style:'写实摄影', colors:['#17171c','#c8102e','#6e1423','#e8ddc8','#2a2a30'], en:'woman in black-red gothic lolita dress, shoulder-length black hair' },
  { id:'card-b13-gothic-03', name:'夜色梦幻·甜美哥特03 · 甜美哥特/哥特洛丽塔裙', cat:'甜美哥特', persona:'夜色梦幻，黑紫哥特洛丽塔裙乌黑大波浪，梦幻神秘', outfit:'哥特洛丽塔裙', material:'蕾丝', color:'黑紫', era:'复古', hair:['大波浪','乌黑','长发'], makeup:['甜美哥特',60,'豆沙','平眉'], temp:'梦幻', voice:'温柔治愈音', accessory:'紫色蝴蝶结', style:'写实摄影', colors:['#17171c','#4a145e','#8a5ab8','#b388d9','#0d0d10'], en:'woman in black-purple gothic lolita dress, black big waves' },
  { id:'card-b13-top-student', name:'校园学霸少女 · 现代/校园/甜美', cat:'学院制服', persona:'校园学霸少女，藏青校服格裙乌黑高马尾抱书，甜美明亮', outfit:'校服', material:'棉麻', color:'藏青', era:'现代', hair:['高马尾','乌黑','超长'], makeup:['日系透明感',35,'蜜桃','平眉'], temp:'甜美', voice:'清亮少女音', accessory:'书本', style:'韩系清新', colors:['#1c2a4a','#ffffff','#c8102e','#2a3448','#17171c'], en:'academy young woman in navy uniform and plaid skirt, high ponytail, holding books' },
  { id:'card-b13-academy-01', name:'午后明媚·学院制服01 · 学院制服/学院制服套装', cat:'学院制服', persona:'午后明媚，酒红西装学院制服大波浪卷发，明媚文艺', outfit:'学院制服套装', material:'西装面料', color:'酒红', era:'现代', hair:['大波浪','深棕','长发'], makeup:['清透日常',35,'蜜桃','自然眉'], temp:'明媚', voice:'清亮少女音', accessory:'单肩包', style:'写实摄影', colors:['#6e1423','#ffffff','#5a6270','#3a4250','#17171c'], en:'woman in burgundy academy blazer uniform, big wavy hair' },
  { id:'card-b13-academy-02', name:'雨后温柔·学院制服02 · 学院制服/学院制服套装', cat:'学院制服', persona:'雨后温柔，奶白针织开衫学院制服低盘发发簪，温柔清新', outfit:'学院制服套装', material:'针织', color:'奶白', era:'现代', hair:['低盘发','乌黑','中长'], makeup:['清透日常',30,'蜜桃','平眉'], temp:'温柔', voice:'温柔治愈音', accessory:'金发簪', style:'写实摄影', colors:['#f5efe0','#ffffff','#1c2a4a','#d9c8a8','#17171c'], en:'woman in cream cardigan academy uniform, low bun with hairpin' },
  { id:'card-b13-academy-03', name:'街角飒爽·学院制服03 · 学院制服/学院制服套装', cat:'学院制服', persona:'街角飒爽，银灰西装学院制服双麻花辫，飒爽清新', outfit:'学院制服套装', material:'西装面料', color:'银灰', era:'现代', hair:['双麻花辫','乌黑','长发'], makeup:['清透日常',30,'蜜桃','平眉'], temp:'飒爽', voice:'清亮少女音', accessory:'领结', style:'写实摄影', colors:['#9aa0a8','#ffffff','#2a3448','#5a6270','#17171c'], en:'woman in grey academy blazer uniform, twin braids' },
];
const batch13Assets: Asset[] = [
  ...BATCH13_POSES.map(([id, name, image, cat, system, angle, field, value], i): Asset => ({
    id, category: '姿势动作', name, image, taxonomyCategory: cat, subcategory: cat, system, angle,
    poseNo: `B13-${String(i + 1).padStart(2, '0')}`, groupId: `pose-${cat}`,
    depthImage: image.replace('.webp', '-depth.webp'),
    tags: ['姿势动作', cat, system, angle, '白模', '深度图', '真实素材'],
    promptZh: `姿势动作：${name}，${system}，${angle}视角，素体白模（纯白连体运动服）参考，肢体比例自然、重心稳定`,
    promptEn: `pose reference: ${name}, white mannequin in plain white bodysuit, ${angle} view`,
    colors: ['#e8e8ea', '#b8bcc4', '#23232a'],
    apply: patch(c => { c.action[field] = value; }),
  })),
  ...BATCH13_CARDS.map((x): Asset => ({
    id: x.id, category: '角色卡', name: x.name, image: `/assets/${x.id}.webp`,
    tags: ['角色卡', x.cat, x.outfit, x.color, x.temp, x.style, '真实素材'],
    promptZh: `角色卡：${x.persona}，正/侧/背三视图+服装拆解+5色卡`,
    promptEn: `character card: ${x.en}, front/side/back views with outfit breakdown and 5-color palette`,
    colors: x.colors,
    apply: patch(c => { c.persona = x.persona; c.tags = [x.cat, x.temp, x.era];
      c.body.gender = /江湖侠客|道士高人|陆则明|宇航员|民国军阀|电竞少年/.test(x.name) ? '男' : '女';
      c.costume = { outfit: x.outfit, material: x.material, color: x.color, era: x.era };
      c.hair = { style: x.hair[0], color: x.hair[1], length: x.hair[2] };
      c.makeup = { style: x.makeup[0], intensity: x.makeup[1], lip: x.makeup[2], brow: x.makeup[3] };
      c.body.temperament = x.temp;
      c.voice = { timbre: x.voice, pitch: 0.95, rate: 0.95, accent: '标准普通话', emotion: '平静' };
      c.imageUrl = undefined; c.accessory = x.accessory; c.style = x.style; }),
  })),
];

/* ================= 第十四批：服装32（冬季/内衣睡衣安全款/泳装安全款/派对礼服各8）+ 人像32（造型氛围16深棕+正脸参考16乌黑） =================
   8 表 4x2 切图逐格看图核对。服装与 expansion/costumes.json 存量同名同分类合并（色卡54/49/49/54），
   睡衣为长袖长裤/长裙/浴袍家居安全款、泳装为连体泳装/罩衫/沙滩长裙/冲浪服安全款，内衣睡衣/泳装度假分类 nsfw 照旧（安全模式隐藏）；
   人像与 exp2-portrait 存量同名同分区合并，补发色/发长变体。全部自生成，不复制、不复用冒充；偏差见批次 manifest。 */
const BATCH14_COSTUMES: CostumeTuple[] = [
  ['costume-b14-winter-coat-navy','藏青羊毛羊毛大衣套装·01','/assets/costume-b14-winter-coat-navy.webp','冬季','羊毛大衣套装','羊毛','藏青','现代','navy long wool overcoat outfit with cream turtleneck'],
  ['costume-b14-winter-puffer-camel','驼色针织羽绒服套装·01','/assets/costume-b14-winter-puffer-camel.webp','冬季','羽绒服套装','针织','驼色','现代','camel puffer down jacket outfit with knit scarf'],
  ['costume-b14-winter-sweaterdress-grey','银灰缎面高领毛衣裙·01','/assets/costume-b14-winter-sweaterdress-grey.webp','冬季','高领毛衣裙','针织','银灰','现代','silver-grey turtleneck knit sweater midi dress'],
  ['costume-b14-winter-cape-green','墨绿丝绸呢子斗篷装·01','/assets/costume-b14-winter-cape-green.webp','冬季','呢子斗篷装','羊毛呢','墨绿','现代','dark emerald wool cape coat over long skirt'],
  ['costume-b14-winter-ski-pink','藕粉棉麻滑雪服套装·01','/assets/costume-b14-winter-ski-pink.webp','冬季','滑雪服套装','机能面料','藕粉','现代','blush pink ski suit set with padded jacket and pants'],
  ['costume-b14-winter-coat-ginger','姜黄雪纺羊毛大衣套装·02','/assets/costume-b14-winter-coat-ginger.webp','冬季','羊毛大衣套装','羊毛','姜黄','现代','ginger-yellow belted long wool overcoat outfit'],
  ['costume-b14-winter-puffer-red','正红羊毛羽绒服套装·02','/assets/costume-b14-winter-puffer-red.webp','冬季','羽绒服套装','羽绒','正红','现代','true red puffer down jacket with fur-trim hood'],
  ['costume-b14-winter-sweaterdress-blue','雾蓝针织高领毛衣裙·02','/assets/costume-b14-winter-sweaterdress-blue.webp','冬季','高领毛衣裙','针织','雾蓝','现代','misty blue turtleneck knit sweater midi dress'],
  ['costume-b14-home-pajama-blue','雾蓝针织丝绸睡衣套装·01','/assets/costume-b14-home-pajama-blue.webp','内衣睡衣','丝绸睡衣套装','丝绸','雾蓝','现代','misty blue satin long-sleeve pajama set with long pants, modest homewear'],
  ['costume-b14-home-lounge-black','玄黑缎面棉质家居服·01','/assets/costume-b14-home-lounge-black.webp','内衣睡衣','棉质家居服','棉质','玄黑','现代','black cotton long-sleeve lounge set with long pants, modest homewear'],
  ['costume-b14-home-knitdress-white','月白丝绸针织居家裙·01','/assets/costume-b14-home-knitdress-white.webp','内衣睡衣','针织居家裙','针织','月白','现代','moon-white ankle-length long knit home dress, modest homewear'],
  ['costume-b14-home-robe-navy','藏青棉麻浴袍套装·01','/assets/costume-b14-home-robe-navy.webp','内衣睡衣','浴袍套装','棉麻','藏青','现代','navy long bathrobe over matching pajamas, modest homewear'],
  ['costume-b14-home-plaid-camel','驼色雪纺格纹睡衣·01','/assets/costume-b14-home-plaid-camel.webp','内衣睡衣','格纹睡衣','法兰绒','驼色','现代','camel plaid flannel long-sleeve pajama set, modest homewear'],
  ['costume-b14-home-pajama-grey','银灰羊毛丝绸睡衣套装·02','/assets/costume-b14-home-pajama-grey.webp','内衣睡衣','丝绸睡衣套装','丝绸','银灰','现代','silver-grey satin long-sleeve pajama set with long pants, modest homewear'],
  ['costume-b14-home-lounge-green','墨绿针织棉质家居服·02','/assets/costume-b14-home-lounge-green.webp','内衣睡衣','棉质家居服','棉质','墨绿','现代','dark emerald cotton long-sleeve lounge set, modest homewear'],
  ['costume-b14-home-knitdress-pink','藕粉缎面针织居家裙·02','/assets/costume-b14-home-knitdress-pink.webp','内衣睡衣','针织居家裙','针织','藕粉','现代','blush pink ankle-length long knit home dress, modest homewear'],
  ['costume-b14-swim-onepiece-pink','藕粉缎面连体泳装·01','/assets/costume-b14-swim-onepiece-pink.webp','泳装度假','连体泳装','机能面料','藕粉','现代','blush pink modest high-neck one-piece swimsuit with wrap swim skirt'],
  ['costume-b14-swim-cover-ginger','姜黄丝绸度假罩衫套装·01','/assets/costume-b14-swim-cover-ginger.webp','泳装度假','度假罩衫套装','丝绸','姜黄','现代','ginger-yellow long resort cover-up kaftan dress, modest'],
  ['costume-b14-swim-beachdress-red','正红棉麻沙滩长裙·01','/assets/costume-b14-swim-beachdress-red.webp','泳装度假','沙滩长裙','棉麻','正红','现代','true red cotton beach maxi dress with short sleeves, modest'],
  ['costume-b14-swim-surf-blue','雾蓝雪纺冲浪服套装·01','/assets/costume-b14-swim-surf-blue.webp','泳装度假','冲浪服套装','机能面料','雾蓝','现代','misty blue long-sleeve rash-guard surf set with full leggings, modest'],
  ['costume-b14-swim-pool-black','玄黑羊毛泳池派对装·01','/assets/costume-b14-swim-pool-black.webp','泳装度假','泳池派对装','雪纺','玄黑','现代','black long poolside kaftan cover-up dress with gold trim, modest'],
  ['costume-b14-swim-onepiece-white','月白针织连体泳装·02','/assets/costume-b14-swim-onepiece-white.webp','泳装度假','连体泳装','机能面料','月白','现代','moon-white modest one-piece swimsuit with swim skirt and short sleeves'],
  ['costume-b14-swim-cover-navy','藏青缎面度假罩衫套装·02','/assets/costume-b14-swim-cover-navy.webp','泳装度假','度假罩衫套装','雪纺','藏青','现代','navy long resort cover-up kaftan dress, modest'],
  ['costume-b14-swim-beachdress-camel','驼色丝绸沙滩长裙·02','/assets/costume-b14-swim-beachdress-camel.webp','泳装度假','沙滩长裙','丝绸','驼色','现代','camel silk beach maxi dress with short sleeves, modest'],
  ['costume-b14-gown-mermaid-camel','驼色丝绸鱼尾晚礼服·01','/assets/costume-b14-gown-mermaid-camel.webp','派对礼服','鱼尾晚礼服','丝绸','驼色','现代','camel silk mermaid evening gown'],
  ['costume-b14-gown-ball-grey','银灰棉麻蓬蓬公主裙·01','/assets/costume-b14-gown-ball-grey.webp','派对礼服','蓬蓬公主裙','薄纱','银灰','现代','silver-grey princess ball gown with full tulle skirt'],
  ['costume-b14-gown-sequin-green','墨绿雪纺亮片礼服·01','/assets/costume-b14-gown-sequin-green.webp','派对礼服','亮片礼服','亮片','墨绿','现代','emerald green sequin evening gown'],
  ['costume-b14-gown-qipao-pink','藕粉羊毛旗袍礼服·01','/assets/costume-b14-gown-qipao-pink.webp','派对礼服','旗袍礼服','缎面','藕粉','现代','blush pink long qipao evening gown with mandarin collar'],
  ['costume-b14-gown-offshoulder-ginger','姜黄针织一字肩礼服·01','/assets/costume-b14-gown-offshoulder-ginger.webp','派对礼服','一字肩礼服','缎面','姜黄','现代','ginger-yellow off-shoulder evening gown with long sleeves'],
  ['costume-b14-gown-mermaid-red','正红缎面鱼尾晚礼服·02','/assets/costume-b14-gown-mermaid-red.webp','派对礼服','鱼尾晚礼服','缎面','正红','现代','true red satin mermaid evening gown'],
  ['costume-b14-gown-ball-blue','雾蓝丝绸蓬蓬公主裙·02','/assets/costume-b14-gown-ball-blue.webp','派对礼服','蓬蓬公主裙','缎面','雾蓝','现代','misty blue silk princess ball gown with full skirt'],
  ['costume-b14-gown-sequin-black','玄黑棉麻亮片礼服·02','/assets/costume-b14-gown-sequin-black.webp','派对礼服','亮片礼服','亮片','玄黑','现代','black sequin evening gown with sheer long sleeves'],
];
const BATCH14_PORTRAITS: Portrait12Tuple[] = [
  ['portrait-b14-mood-buzz','深棕寸头造型氛围','/assets/portrait-b14-mood-buzz.webp','短发','寸头','造型氛围','深棕','寸头','短发','dark brown buzz cut, atmospheric three-quarter portrait'],
  ['portrait-b14-mood-crop','深棕短碎发造型氛围','/assets/portrait-b14-mood-crop.webp','短发','短碎发','造型氛围','深棕','短发','短发','dark brown short textured crop, atmospheric portrait'],
  ['portrait-b14-mood-bob','深棕波波头造型氛围','/assets/portrait-b14-mood-bob.webp','短发','波波头','造型氛围','深棕','波波头','短发','dark brown chin-length bob, atmospheric portrait'],
  ['portrait-b14-mood-ear','深棕耳下短发造型氛围','/assets/portrait-b14-mood-ear.webp','短发','耳下短发','造型氛围','深棕','波波头','短发','dark brown sleek ear-length short hair, atmospheric portrait'],
  ['portrait-b14-mood-sidepart','深棕侧分短发造型氛围','/assets/portrait-b14-mood-sidepart.webp','短发','侧分短发','造型氛围','深棕','短发','短发','dark brown side-part short hair, atmospheric portrait'],
  ['portrait-b14-mood-slickback','深棕背头造型氛围','/assets/portrait-b14-mood-slickback.webp','短发','背头','造型氛围','深棕','背头','短发','dark brown slicked-back hair, atmospheric portrait'],
  ['portrait-b14-mood-oil','深棕油头造型氛围','/assets/portrait-b14-mood-oil.webp','短发','油头','造型氛围','深棕','背头','短发','dark brown glossy pompadour, atmospheric portrait'],
  ['portrait-b14-mood-wolf','深棕狼尾短发造型氛围','/assets/portrait-b14-mood-wolf.webp','短发','狼尾短发','造型氛围','深棕','狼尾','中长','dark brown wolf-cut short hair, atmospheric portrait'],
  ['portrait-b14-mood-bun','深棕丸子头造型氛围','/assets/portrait-b14-mood-bun.webp','中发','丸子头','造型氛围','深棕','丸子头','中长','dark brown medium top bun, atmospheric portrait'],
  ['portrait-b14-mood-wool','深棕羊毛卷造型氛围','/assets/portrait-b14-mood-wool.webp','中发','羊毛卷','造型氛围','深棕','羊毛卷','中长','dark brown medium tight wool curls, atmospheric portrait'],
  ['portrait-b14-mood-twintails-mid','深棕双马尾中发造型氛围','/assets/portrait-b14-mood-twintails-mid.webp','中发','双马尾中发','造型氛围','深棕','双马尾','中长','dark brown medium twin tails, atmospheric portrait'],
  ['portrait-b14-mood-highpony-mid','深棕高马尾中发造型氛围','/assets/portrait-b14-mood-highpony-mid.webp','中发','高马尾中发','造型氛围','深棕','高马尾','中长','dark brown medium high ponytail, atmospheric portrait'],
  ['portrait-b14-mood-hime-mid','深棕公主切中发造型氛围','/assets/portrait-b14-mood-hime-mid.webp','中发','公主切中发','造型氛围','深棕','公主切','中长','dark brown medium hime cut, atmospheric portrait'],
  ['portrait-b14-mood-waves-midlong','深棕大波浪中长造型氛围','/assets/portrait-b14-mood-waves-midlong.webp','中长发','大波浪中长','造型氛围','深棕','大波浪','长发','dark brown medium-long big waves, atmospheric portrait'],
  ['portrait-b14-mood-straight-midlong','深棕长直发中长造型氛围','/assets/portrait-b14-mood-straight-midlong.webp','中长发','长直发中长','造型氛围','深棕','长直发','长发','dark brown medium-long straight hair, atmospheric portrait'],
  ['portrait-b14-mood-lowpony','深棕低马尾造型氛围','/assets/portrait-b14-mood-lowpony.webp','中长发','低马尾','造型氛围','深棕','低马尾','长发','dark brown low ponytail, atmospheric portrait'],
  ['portrait-b14-front-bob','乌黑波波头正脸参考','/assets/portrait-b14-front-bob.webp','短发','波波头','正脸参考','乌黑','波波头','短发','jet black chin-length bob, front-facing reference'],
  ['portrait-b14-front-slickback','乌黑背头正脸参考','/assets/portrait-b14-front-slickback.webp','短发','背头','正脸参考','乌黑','背头','短发','jet black slicked-back hair, front-facing reference'],
  ['portrait-b14-front-fingerwave','乌黑手推波纹正脸参考','/assets/portrait-b14-front-fingerwave.webp','短发','手推波纹','正脸参考','乌黑','手推波纹','短发','jet black vintage finger waves, front-facing reference'],
  ['portrait-b14-front-collarbone','乌黑锁骨发正脸参考','/assets/portrait-b14-front-collarbone.webp','中发','锁骨发','正脸参考','乌黑','长直发','中长','jet black collarbone-length straight hair, front-facing reference'],
  ['portrait-b14-front-centerpart','乌黑中分中发正脸参考','/assets/portrait-b14-front-centerpart.webp','中发','中分中发','正脸参考','乌黑','长直发','中长','jet black center-part medium hair, front-facing reference'],
  ['portrait-b14-front-airbangs','乌黑空气刘海中发正脸参考','/assets/portrait-b14-front-airbangs.webp','中发','空气刘海中发','正脸参考','乌黑','空气刘海长发','中长','jet black medium hair with airy bangs, front-facing reference'],
  ['portrait-b14-front-bun','乌黑丸子头正脸参考','/assets/portrait-b14-front-bun.webp','中发','丸子头','正脸参考','乌黑','丸子头','中长','jet black medium top bun, front-facing reference'],
  ['portrait-b14-front-lowbun','乌黑低盘发正脸参考','/assets/portrait-b14-front-lowbun.webp','中发','低盘发','正脸参考','乌黑','盘发','中长','jet black low bun updo, front-facing reference'],
  ['portrait-b14-front-lowpony','乌黑低马尾正脸参考','/assets/portrait-b14-front-lowpony.webp','中长发','低马尾','正脸参考','乌黑','低马尾','长发','jet black low ponytail over shoulder, front-facing reference'],
  ['portrait-b14-front-updo','乌黑盘发正脸参考','/assets/portrait-b14-front-updo.webp','中长发','盘发','正脸参考','乌黑','盘发','中长','jet black elegant updo with hairpin, front-facing reference'],
  ['portrait-b14-front-braid','乌黑编发正脸参考','/assets/portrait-b14-front-braid.webp','中长发','编发','正脸参考','乌黑','编发','长发','jet black one long side braid, front-facing reference'],
  ['portrait-b14-front-hime','乌黑公主切正脸参考','/assets/portrait-b14-front-hime.webp','中长发','公主切','正脸参考','乌黑','公主切','长发','jet black hime cut, front-facing reference'],
  ['portrait-b14-front-waves-long','乌黑大波浪长发正脸参考','/assets/portrait-b14-front-waves-long.webp','长发','大波浪长发','正脸参考','乌黑','大波浪','长发','jet black long big waves, front-facing reference'],
  ['portrait-b14-front-highpony','乌黑高马尾正脸参考','/assets/portrait-b14-front-highpony.webp','长发','高马尾','正脸参考','乌黑','高马尾','长发','jet black long high ponytail, front-facing reference'],
  ['portrait-b14-front-twintails','乌黑双马尾正脸参考','/assets/portrait-b14-front-twintails.webp','长发','双马尾','正脸参考','乌黑','双马尾','长发','jet black long twin tails, front-facing reference'],
  ['portrait-b14-front-longbraid','乌黑长编发正脸参考','/assets/portrait-b14-front-longbraid.webp','长发','长编发','正脸参考','乌黑','编发','长发','jet black one very long braid, front-facing reference'],
];
const batch14Assets: Asset[] = [
  ...BATCH14_COSTUMES.map(([id, name, image, cat, outfit, material, color, era, en]): Asset => ({
    id, category: '服装', name, image, taxonomyCategory: cat, subcategory: cat, season: cat,
    tags: ['服装', cat, outfit, material, color, '真实素材'],
    promptZh: `服装：${name}，${material}材质，${era}风格，隐形人台整套展示、面料纹理真实`,
    promptEn: `outfit: ${en}, invisible mannequin full set, realistic fabric texture`,
    colors: ['#e8e4da', '#c9a45c', '#7a7f8a'],
    apply: patch(c => { c.costume = { outfit, material, color, era }; }),
  })),
  ...BATCH14_PORTRAITS.map(([id, name, image, hairLength, hairstyle, section, color, applyStyle, applyLength, en], i): Asset => ({
    id, category: '发型', name, image, taxonomyCategory: section, subcategory: hairLength,
    section, hairLength, hairstyle, featured: i % 4 === 0, popular: i % 3 === 0,
    tags: ['人像', hairLength, hairstyle, color, '真实素材'],
    promptZh: `人像发型：${color}${hairstyle}，${hairLength}，${section}，发丝根根分明、光泽自然`,
    promptEn: `portrait hairstyle reference: ${en}, individual strands, natural shine`,
    colors: [color === '深棕' ? '#3d2a1e' : '#1a1512', '#c9a45c', '#f0d2b8'],
    apply: patch(c => { c.hair = { style: applyStyle, color, length: applyLength }; }),
  })),
];

/* ================= 第十五批：姿势32白模+深度派生（行走/奔跑/跳跃/坐姿/跪姿/舞蹈/武术/持械各4视角）+ 妆容16 + 表情16 =================
   8 表 4x2 切图逐格看图核对。姿势与 exp2 存量色卡同名同分类合并（8 分类色卡各15），深度图由白模程序化派生；
   妆容与存量色卡同名合并（色卡40，补12风格基准+4唇色变体），表情与存量色卡同名合并（色卡44，补10中强度+6轻/强强度）。
   全部自生成，不复制、不复用冒充；偏差见批次 manifest。 */
const BATCH15_POSES: PoseTuple[] = [
  ['pose-b15-walk-front','行走姿势 · 正面视角','/assets/pose-b15-walk-front.webp','行走','全身单人·标准','正面','posture','潇洒迈步'],
  ['pose-b15-walk-34','行走姿势 · 斜前视角','/assets/pose-b15-walk-34.webp','行走','全身单人·标准','斜前','posture','潇洒迈步'],
  ['pose-b15-walk-side','行走姿势 · 侧面视角','/assets/pose-b15-walk-side.webp','行走','全身单人·标准','侧面','posture','潇洒迈步'],
  ['pose-b15-walk-back','行走姿势 · 背面视角','/assets/pose-b15-walk-back.webp','行走','全身单人·标准','背面','posture','潇洒迈步'],
  ['pose-b15-run-front','奔跑姿势 · 正面视角','/assets/pose-b15-run-front.webp','奔跑','全身单人·标准','正面','posture','奔跑追逐'],
  ['pose-b15-run-34','奔跑姿势 · 斜前视角','/assets/pose-b15-run-34.webp','奔跑','全身单人·标准','斜前','posture','奔跑追逐'],
  ['pose-b15-run-side','奔跑姿势 · 侧面视角','/assets/pose-b15-run-side.webp','奔跑','全身单人·标准','侧面','posture','奔跑追逐'],
  ['pose-b15-run-back','奔跑姿势 · 背面视角','/assets/pose-b15-run-back.webp','奔跑','全身单人·标准','背面','posture','奔跑追逐'],
  ['pose-b15-jump-front','跳跃姿势 · 正面视角','/assets/pose-b15-jump-front.webp','跳跃','全身单人·标准','正面','posture','跃起腾空'],
  ['pose-b15-jump-34','跳跃姿势 · 斜前视角','/assets/pose-b15-jump-34.webp','跳跃','全身单人·标准','斜前','posture','跃起腾空'],
  ['pose-b15-jump-side','跳跃姿势 · 侧面视角','/assets/pose-b15-jump-side.webp','跳跃','全身单人·标准','侧面','posture','跃起腾空'],
  ['pose-b15-jump-back','跳跃姿势 · 背面视角','/assets/pose-b15-jump-back.webp','跳跃','全身单人·标准','背面','posture','跃起腾空'],
  ['pose-b15-sit-front','坐姿姿势 · 正面视角','/assets/pose-b15-sit-front.webp','坐姿','全身单人·标准','正面','posture','端庄坐姿'],
  ['pose-b15-sit-34','坐姿姿势 · 斜前视角','/assets/pose-b15-sit-34.webp','坐姿','全身单人·标准','斜前','posture','端庄坐姿'],
  ['pose-b15-sit-side','坐姿姿势 · 侧面视角','/assets/pose-b15-sit-side.webp','坐姿','全身单人·标准','侧面','posture','端庄坐姿'],
  ['pose-b15-sit-back','坐姿姿势 · 背面视角','/assets/pose-b15-sit-back.webp','坐姿','全身单人·标准','背面','posture','端庄坐姿'],
  ['pose-b15-kneel-front','跪姿姿势 · 正面视角','/assets/pose-b15-kneel-front.webp','跪姿','全身单人·标准','正面','posture','跪坐行礼'],
  ['pose-b15-kneel-34','跪姿姿势 · 斜前视角','/assets/pose-b15-kneel-34.webp','跪姿','全身单人·标准','斜前','posture','跪坐行礼'],
  ['pose-b15-kneel-side','跪姿姿势 · 侧面视角','/assets/pose-b15-kneel-side.webp','跪姿','全身单人·标准','侧面','posture','跪坐行礼'],
  ['pose-b15-kneel-back','跪姿姿势 · 背面视角','/assets/pose-b15-kneel-back.webp','跪姿','全身单人·标准','背面','posture','跪坐行礼'],
  ['pose-b15-dance-front','舞蹈姿势 · 正面视角','/assets/pose-b15-dance-front.webp','舞蹈','全身单人·标准','正面','posture','起舞旋转'],
  ['pose-b15-dance-34','舞蹈姿势 · 斜前视角','/assets/pose-b15-dance-34.webp','舞蹈','全身单人·标准','斜前','posture','起舞旋转'],
  ['pose-b15-dance-side','舞蹈姿势 · 侧面视角','/assets/pose-b15-dance-side.webp','舞蹈','全身单人·标准','侧面','posture','起舞旋转'],
  ['pose-b15-dance-back','舞蹈姿势 · 背面视角','/assets/pose-b15-dance-back.webp','舞蹈','全身单人·标准','背面','posture','起舞旋转'],
  ['pose-b15-martial-front','武术姿势 · 正面视角','/assets/pose-b15-martial-front.webp','武术','全身单人·标准','正面','gesture','握拳蓄势'],
  ['pose-b15-martial-34','武术姿势 · 斜前视角','/assets/pose-b15-martial-34.webp','武术','全身单人·标准','斜前','gesture','握拳蓄势'],
  ['pose-b15-martial-side','武术姿势 · 侧面视角','/assets/pose-b15-martial-side.webp','武术','全身单人·标准','侧面','gesture','握拳蓄势'],
  ['pose-b15-martial-back','武术姿势 · 背面视角','/assets/pose-b15-martial-back.webp','武术','全身单人·标准','背面','gesture','握拳蓄势'],
  ['pose-b15-weapon-front','持械姿势 · 正面视角','/assets/pose-b15-weapon-front.webp','持械','全身单人·标准','正面','posture','持剑而立'],
  ['pose-b15-weapon-34','持械姿势 · 斜前视角','/assets/pose-b15-weapon-34.webp','持械','全身单人·标准','斜前','posture','持剑而立'],
  ['pose-b15-weapon-side','持械姿势 · 侧面视角','/assets/pose-b15-weapon-side.webp','持械','全身单人·标准','侧面','posture','持剑而立'],
  ['pose-b15-weapon-back','持械姿势 · 背面视角','/assets/pose-b15-weapon-back.webp','持械','全身单人·标准','背面','posture','持剑而立'],
];
const BATCH15_MAKEUP: MakeupTuple[] = [
  ['makeup-b15-bare','素颜','/assets/makeup-b15-bare.webp','素颜',10,'裸粉','自然眉','bare no-makeup look, natural skin'],
  ['makeup-b15-fresh','清透日常','/assets/makeup-b15-fresh.webp','清透日常',30,'豆沙','自然眉','fresh daily makeup, mauve lips'],
  ['makeup-b15-stage','精致舞台','/assets/makeup-b15-stage.webp','精致舞台',70,'正红','柳叶眉','glamorous stage makeup, red lips'],
  ['makeup-b15-gufeng','古风妆','/assets/makeup-b15-gufeng.webp','古风妆',45,'豆沙','弯月眉','classical Chinese makeup, updo with hairpin'],
  ['makeup-b15-huadian','花钿妆','/assets/makeup-b15-huadian.webp','花钿妆',55,'正红','弯月眉','huadian forehead-flower makeup, red lips'],
  ['makeup-b15-western','欧美立体','/assets/makeup-b15-western.webp','欧美立体',65,'奶茶','英气剑眉','western sculpted contour makeup, nude lips'],
  ['makeup-b15-japanese','日系透明感','/assets/makeup-b15-japanese.webp','日系透明感',35,'蜜桃','平眉','japanese sheer translucent makeup, peach lips'],
  ['makeup-b15-korean','韩式水光','/assets/makeup-b15-korean.webp','韩式水光',40,'蜜桃','平眉','korean dewy glass-skin makeup, glossy peach lips'],
  ['makeup-b15-sfx','特效妆','/assets/makeup-b15-sfx.webp','特效妆',85,'浆果色','英气剑眉','special-effects makeup, cracked porcelain cheek, berry lips'],
  ['makeup-b15-mens','男士修容','/assets/makeup-b15-mens.webp','男士修容',20,'无','英气剑眉','mens grooming and contouring makeup'],
  ['makeup-b15-opera','戏曲妆','/assets/makeup-b15-opera.webp','戏曲妆',90,'正红','柳叶眉','chinese opera stage makeup, pink-red eye shading'],
  ['makeup-b15-scar','伤痕妆','/assets/makeup-b15-scar.webp','伤痕妆',80,'无','英气剑眉','wound and scar makeup, cheek scar and bruise'],
  ['makeup-b15-vintage-maple','复古红唇 · 枫叶红唇','/assets/makeup-b15-vintage-maple.webp','复古红唇',83,'枫叶红','柳叶眉','vintage makeup, maple-red lips, finger waves'],
  ['makeup-b15-smoky-milktea','烟熏 · 奶茶唇','/assets/makeup-b15-smoky-milktea.webp','烟熏',73,'奶茶','平眉','smoky eye makeup, milk-tea nude lips'],
  ['makeup-b15-fresh-peach','清透日常 · 蜜桃唇','/assets/makeup-b15-fresh-peach.webp','清透日常',38,'蜜桃','自然眉','fresh daily makeup, peach lips'],
  ['makeup-b15-stage-rose','精致舞台 · 玫红唇','/assets/makeup-b15-stage-rose.webp','精致舞台',78,'玫红','柳叶眉','glamorous stage makeup, rose magenta lips, glitter eyeshadow'],
];
const BATCH15_EXPRS: ExprTuple[] = [
  ['expr-b15-angry','愤怒表情','/assets/expr-b15-angry.webp','愤怒',60,'angry expression, furrowed brows, glare'],
  ['expr-b15-alluring','魅惑表情','/assets/expr-b15-alluring.webp','魅惑',60,'alluring seductive gaze, half-lidded eyes'],
  ['expr-b15-determined','坚毅表情','/assets/expr-b15-determined.webp','坚毅',60,'determined resolute expression, firm jaw'],
  ['expr-b15-aggrieved','委屈表情','/assets/expr-b15-aggrieved.webp','委屈',60,'aggrieved pouting expression, watery eyes'],
  ['expr-b15-shy','害羞表情','/assets/expr-b15-shy.webp','害羞',60,'shy blushing expression, flushed cheeks'],
  ['expr-b15-smug','得意表情','/assets/expr-b15-smug.webp','得意',60,'smug triumphant grin, chin raised'],
  ['expr-b15-weary','疲惫表情','/assets/expr-b15-weary.webp','疲惫',60,'exhausted weary expression, heavy eyelids'],
  ['expr-b15-pain','痛苦表情','/assets/expr-b15-pain.webp','痛苦',60,'pain and anguish expression, grimace'],
  ['expr-b15-fear','恐惧表情','/assets/expr-b15-fear.webp','恐惧',60,'fearful expression, wide trembling eyes'],
  ['expr-b15-disgust','厌恶表情','/assets/expr-b15-disgust.webp','厌恶',60,'disgust expression, wrinkled nose'],
  ['expr-b15-neutral-light','中性 · 轻强度','/assets/expr-b15-neutral-light.webp','中性',30,'subtle neutral expression, calm face'],
  ['expr-b15-smile-strong','微笑 · 强强度','/assets/expr-b15-smile-strong.webp','微笑',90,'intense beaming smile showing teeth'],
  ['expr-b15-laugh-light','大笑 · 轻强度','/assets/expr-b15-laugh-light.webp','大笑',30,'subtle light laughter, gentle chuckle'],
  ['expr-b15-sad-strong','悲伤 · 强强度','/assets/expr-b15-sad-strong.webp','悲伤',90,'intense sadness, tears rolling down'],
  ['expr-b15-surprise-light','惊讶 · 轻强度','/assets/expr-b15-surprise-light.webp','惊讶',30,'subtle light surprise, slightly raised brows'],
  ['expr-b15-cold-strong','冷漠 · 强强度','/assets/expr-b15-cold-strong.webp','冷漠',90,'intense cold indifference, icy blank stare'],
];
const batch15Assets: Asset[] = [
  ...BATCH15_POSES.map(([id, name, image, cat, system, angle, field, value], i): Asset => ({
    id, category: '姿势动作', name, image, taxonomyCategory: cat, subcategory: cat, system, angle,
    poseNo: `B15-${String(i + 1).padStart(2, '0')}`, groupId: `pose-${cat}`,
    depthImage: image.replace('.webp', '-depth.webp'),
    tags: ['姿势动作', cat, system, angle, '白模', '深度图', '真实素材'],
    promptZh: `姿势动作：${name}，${system}，${angle}视角，素体白模（纯白连体运动服）参考，肢体比例自然、重心稳定`,
    promptEn: `pose reference: ${name}, white mannequin in plain white bodysuit, ${angle} view`,
    colors: ['#e8e8ea', '#b8bcc4', '#23232a'],
    apply: patch(c => { c.action[field] = value; }),
  })),
  ...BATCH15_MAKEUP.map(([id, name, image, style, intensity, lip, brow, en]): Asset => ({
    id, category: '妆容', name, image, tags: ['妆容', style, lip, brow, '真实素材'],
    promptZh: `妆容：${name}，强度${intensity}%，${lip === '无' ? '无唇妆' : `${lip}色唇妆`}，${brow}，底妆服帖不假面`,
    promptEn: `makeup: ${en}, intensity ${intensity}%, seamless base`,
    colors: ['#e88a7a', '#f0d2b8', '#b01e28'],
    apply: patch(c => { c.makeup = { style, intensity, lip, brow }; }),
  })),
  ...BATCH15_EXPRS.map(([id, name, image, base, intensity, en]): Asset => ({
    id, category: '表情', name, image, tags: ['表情', base, '真实素材'],
    promptZh: `表情：${name}，强度${intensity}%，五官肌肉走向真实、眼神到位`,
    promptEn: `expression: ${en}, intensity ${intensity}%, realistic facial muscles`,
    colors: ['#e88a7a', '#f0d2b8', '#b01e28'],
    apply: patch(c => { c.expression = { base, intensity }; }),
  })),
];

/* ================= 第16批：64张真实图同名合并存量色卡（8表切图逐格核对） ================= */
const batch16Assets: Asset[] = [
  { id:'portrait-b16-01', category:'发型', name:'深棕公主切短发造型氛围', image:'/assets/portrait-b16-01.webp', tags:['人像', '短发', '公主切短发', '深棕', '真实素材'], promptZh:'人像发型：深棕公主切短发，短发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 公主切短发, 短发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'短发', section:'造型氛围', hairLength:'短发', hairstyle:'公主切短发', apply: patch(c => { c.hair = { style:'公主切短发', color:'深棕', length:'短发' }; }) },
  { id:'portrait-b16-02', category:'发型', name:'深棕羊毛卷短发造型氛围', image:'/assets/portrait-b16-02.webp', tags:['人像', '短发', '羊毛卷短发', '深棕', '真实素材'], promptZh:'人像发型：深棕羊毛卷短发，短发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 羊毛卷短发, 短发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'短发', section:'造型氛围', hairLength:'短发', hairstyle:'羊毛卷短发', apply: patch(c => { c.hair = { style:'羊毛卷短发', color:'深棕', length:'短发' }; }) },
  { id:'portrait-b16-03', category:'发型', name:'深棕手推波纹造型氛围', image:'/assets/portrait-b16-03.webp', tags:['人像', '短发', '手推波纹', '深棕', '真实素材'], promptZh:'人像发型：深棕手推波纹，短发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 手推波纹, 短发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'短发', section:'造型氛围', hairLength:'短发', hairstyle:'手推波纹', apply: patch(c => { c.hair = { style:'手推波纹', color:'深棕', length:'短发' }; }) },
  { id:'portrait-b16-04', category:'发型', name:'乌黑银白短发正脸参考', image:'/assets/portrait-b16-04.webp', tags:['人像', '短发', '银白短发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑银白短发，短发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 银白短发, 短发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'短发', section:'正脸参考', hairLength:'短发', hairstyle:'银白短发', apply: patch(c => { c.hair = { style:'银白短发', color:'乌黑', length:'短发' }; }) },
  { id:'portrait-b16-05', category:'发型', name:'深棕银白短发造型氛围', image:'/assets/portrait-b16-05.webp', tags:['人像', '短发', '银白短发', '深棕', '真实素材'], promptZh:'人像发型：深棕银白短发，短发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 银白短发, 短发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'短发', section:'造型氛围', hairLength:'短发', hairstyle:'银白短发', apply: patch(c => { c.hair = { style:'银白短发', color:'深棕', length:'短发' }; }) },
  { id:'portrait-b16-06', category:'发型', name:'乌黑半扎发正脸参考', image:'/assets/portrait-b16-06.webp', tags:['人像', '中发', '半扎发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑半扎发，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 半扎发, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'半扎发', apply: patch(c => { c.hair = { style:'半扎发', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-07', category:'发型', name:'乌黑编发中发正脸参考', image:'/assets/portrait-b16-07.webp', tags:['人像', '中发', '编发中发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑编发中发，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 编发中发, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'编发中发', apply: patch(c => { c.hair = { style:'编发中发', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-08', category:'发型', name:'乌黑羊毛卷正脸参考', image:'/assets/portrait-b16-08.webp', tags:['人像', '中发', '羊毛卷', '乌黑', '真实素材'], promptZh:'人像发型：乌黑羊毛卷，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 羊毛卷, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'羊毛卷', apply: patch(c => { c.hair = { style:'羊毛卷', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-09', category:'发型', name:'乌黑内扣中发正脸参考', image:'/assets/portrait-b16-09.webp', tags:['人像', '中发', '内扣中发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑内扣中发，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 内扣中发, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'内扣中发', apply: patch(c => { c.hair = { style:'内扣中发', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-10', category:'发型', name:'乌黑外翻中发正脸参考', image:'/assets/portrait-b16-10.webp', tags:['人像', '中发', '外翻中发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑外翻中发，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 外翻中发, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'外翻中发', apply: patch(c => { c.hair = { style:'外翻中发', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-11', category:'发型', name:'乌黑双马尾中发正脸参考', image:'/assets/portrait-b16-11.webp', tags:['人像', '中发', '双马尾中发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑双马尾中发，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 双马尾中发, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'双马尾中发', apply: patch(c => { c.hair = { style:'双马尾中发', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-12', category:'发型', name:'乌黑高马尾中发正脸参考', image:'/assets/portrait-b16-12.webp', tags:['人像', '中发', '高马尾中发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑高马尾中发，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 高马尾中发, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'高马尾中发', apply: patch(c => { c.hair = { style:'高马尾中发', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-13', category:'发型', name:'乌黑公主切中发正脸参考', image:'/assets/portrait-b16-13.webp', tags:['人像', '中发', '公主切中发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑公主切中发，中发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 公主切中发, 中发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中发', section:'正脸参考', hairLength:'中发', hairstyle:'公主切中发', apply: patch(c => { c.hair = { style:'公主切中发', color:'乌黑', length:'中长' }; }) },
  { id:'portrait-b16-14', category:'发型', name:'深棕盘发造型氛围', image:'/assets/portrait-b16-14.webp', tags:['人像', '中长发', '盘发', '深棕', '真实素材'], promptZh:'人像发型：深棕盘发，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 盘发, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'盘发', apply: patch(c => { c.hair = { style:'盘发', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-15', category:'发型', name:'深棕编发造型氛围', image:'/assets/portrait-b16-15.webp', tags:['人像', '中长发', '编发', '深棕', '真实素材'], promptZh:'人像发型：深棕编发，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 编发, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'编发', apply: patch(c => { c.hair = { style:'编发', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-16', category:'发型', name:'深棕公主切造型氛围', image:'/assets/portrait-b16-16.webp', tags:['人像', '中长发', '公主切', '深棕', '真实素材'], promptZh:'人像发型：深棕公主切，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 公主切, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'公主切', apply: patch(c => { c.hair = { style:'公主切', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-17', category:'发型', name:'乌黑空气刘海长发正脸参考', image:'/assets/portrait-b16-17.webp', tags:['人像', '中长发', '空气刘海长发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑空气刘海长发，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 空气刘海长发, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'空气刘海长发', apply: patch(c => { c.hair = { style:'空气刘海长发', color:'乌黑', length:'长发' }; }) },
  { id:'portrait-b16-18', category:'发型', name:'深棕空气刘海长发造型氛围', image:'/assets/portrait-b16-18.webp', tags:['人像', '中长发', '空气刘海长发', '深棕', '真实素材'], promptZh:'人像发型：深棕空气刘海长发，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 空气刘海长发, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'空气刘海长发', apply: patch(c => { c.hair = { style:'空气刘海长发', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-19', category:'发型', name:'乌黑狼尾正脸参考', image:'/assets/portrait-b16-19.webp', tags:['人像', '中长发', '狼尾', '乌黑', '真实素材'], promptZh:'人像发型：乌黑狼尾，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 狼尾, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'狼尾', apply: patch(c => { c.hair = { style:'狼尾', color:'乌黑', length:'长发' }; }) },
  { id:'portrait-b16-20', category:'发型', name:'深棕狼尾造型氛围', image:'/assets/portrait-b16-20.webp', tags:['人像', '中长发', '狼尾', '深棕', '真实素材'], promptZh:'人像发型：深棕狼尾，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 狼尾, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'狼尾', apply: patch(c => { c.hair = { style:'狼尾', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-21', category:'发型', name:'深棕双麻花辫造型氛围', image:'/assets/portrait-b16-21.webp', tags:['人像', '中长发', '双麻花辫', '深棕', '真实素材'], promptZh:'人像发型：深棕双麻花辫，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 双麻花辫, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'双麻花辫', apply: patch(c => { c.hair = { style:'双麻花辫', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-22', category:'发型', name:'深棕半披发造型氛围', image:'/assets/portrait-b16-22.webp', tags:['人像', '中长发', '半披发', '深棕', '真实素材'], promptZh:'人像发型：深棕半披发，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 半披发, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'半披发', apply: patch(c => { c.hair = { style:'半披发', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-23', category:'发型', name:'深棕古风发髻造型氛围', image:'/assets/portrait-b16-23.webp', tags:['人像', '中长发', '古风发髻', '深棕', '真实素材'], promptZh:'人像发型：深棕古风发髻，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 古风发髻, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'古风发髻', apply: patch(c => { c.hair = { style:'古风发髻', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-24', category:'发型', name:'深棕手推波纹长造型氛围', image:'/assets/portrait-b16-24.webp', tags:['人像', '中长发', '手推波纹长', '深棕', '真实素材'], promptZh:'人像发型：深棕手推波纹长，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 手推波纹长, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'手推波纹长', apply: patch(c => { c.hair = { style:'手推波纹长', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-25', category:'发型', name:'深棕羊毛卷长造型氛围', image:'/assets/portrait-b16-25.webp', tags:['人像', '中长发', '羊毛卷长', '深棕', '真实素材'], promptZh:'人像发型：深棕羊毛卷长，中长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 羊毛卷长, 中长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'羊毛卷长', apply: patch(c => { c.hair = { style:'羊毛卷长', color:'深棕', length:'长发' }; }) },
  { id:'portrait-b16-26', category:'发型', name:'深棕超长直发造型氛围', image:'/assets/portrait-b16-26.webp', tags:['人像', '长发', '超长直发', '深棕', '真实素材'], promptZh:'人像发型：深棕超长直发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 超长直发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'超长直发', apply: patch(c => { c.hair = { style:'超长直发', color:'深棕', length:'超长' }; }) },
  { id:'portrait-b16-27', category:'发型', name:'深棕高马尾造型氛围', image:'/assets/portrait-b16-27.webp', tags:['人像', '长发', '高马尾', '深棕', '真实素材'], promptZh:'人像发型：深棕高马尾，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 高马尾, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'高马尾', apply: patch(c => { c.hair = { style:'高马尾', color:'深棕', length:'超长' }; }) },
  { id:'portrait-b16-28', category:'发型', name:'深棕双马尾造型氛围', image:'/assets/portrait-b16-28.webp', tags:['人像', '长发', '双马尾', '深棕', '真实素材'], promptZh:'人像发型：深棕双马尾，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 双马尾, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'双马尾', apply: patch(c => { c.hair = { style:'双马尾', color:'深棕', length:'超长' }; }) },
  { id:'portrait-b16-29', category:'发型', name:'乌黑古风长发正脸参考', image:'/assets/portrait-b16-29.webp', tags:['人像', '长发', '古风长发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑古风长发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 古风长发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'古风长发', apply: patch(c => { c.hair = { style:'古风长发', color:'乌黑', length:'超长' }; }) },
  { id:'portrait-b16-30', category:'发型', name:'乌黑银白长发正脸参考', image:'/assets/portrait-b16-30.webp', tags:['人像', '长发', '银白长发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑银白长发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 银白长发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'银白长发', apply: patch(c => { c.hair = { style:'银白长发', color:'乌黑', length:'超长' }; }) },
  { id:'portrait-b16-31', category:'发型', name:'深棕银白长发造型氛围', image:'/assets/portrait-b16-31.webp', tags:['人像', '长发', '银白长发', '深棕', '真实素材'], promptZh:'人像发型：深棕银白长发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 银白长发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'银白长发', apply: patch(c => { c.hair = { style:'银白长发', color:'深棕', length:'超长' }; }) },
  { id:'portrait-b16-32', category:'发型', name:'乌黑公主切长发正脸参考', image:'/assets/portrait-b16-32.webp', tags:['人像', '长发', '公主切长发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑公主切长发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 公主切长发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'公主切长发', apply: patch(c => { c.hair = { style:'公主切长发', color:'乌黑', length:'超长' }; }) },
  { id:'costume-b16-33', category:'服装', name:'春季 · 玄黑雪纺连衣裙款1', image:'/assets/costume-b16-33.webp', tags:['服装', '春季', '连衣裙', '雪纺', '玄黑', '真实素材'], promptZh:'服装：春季，玄黑雪纺连衣裙，整套展示、面料纹理真实', promptEn:'outfit: 春季, 玄黑 雪纺 连衣裙, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'连衣裙', material:'雪纺', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-34', category:'服装', name:'春季 · 墨绿羊毛西装套装款2', image:'/assets/costume-b16-34.webp', tags:['服装', '春季', '西装套装', '羊毛', '墨绿', '真实素材'], promptZh:'服装：春季，墨绿羊毛西装套装，整套展示、面料纹理真实', promptEn:'outfit: 春季, 墨绿 羊毛 西装套装, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'羊毛', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b16-35', category:'服装', name:'春季 · 天青雪纺汉服款3', image:'/assets/costume-b16-35.webp', tags:['服装', '春季', '汉服', '雪纺', '天青', '真实素材'], promptZh:'服装：春季，天青雪纺汉服，整套展示、面料纹理真实', promptEn:'outfit: 春季, 天青 雪纺 汉服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'汉服', material:'雪纺', color:'天青', era:'现代' }; }) },
  { id:'costume-b16-36', category:'服装', name:'春季 · 玄黑丝绸旗袍款4', image:'/assets/costume-b16-36.webp', tags:['服装', '春季', '旗袍', '丝绸', '玄黑', '真实素材'], promptZh:'服装：春季，玄黑丝绸旗袍，整套展示、面料纹理真实', promptEn:'outfit: 春季, 玄黑 丝绸 旗袍, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'旗袍', material:'丝绸', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-37', category:'服装', name:'春季 · 墨绿棉麻卫衣街头款5', image:'/assets/costume-b16-37.webp', tags:['服装', '春季', '卫衣街头', '棉麻', '墨绿', '真实素材'], promptZh:'服装：春季，墨绿棉麻卫衣街头，整套展示、面料纹理真实', promptEn:'outfit: 春季, 墨绿 棉麻 卫衣街头, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'卫衣', material:'棉麻', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b16-38', category:'服装', name:'春季 · 天青缎面晚礼服款6', image:'/assets/costume-b16-38.webp', tags:['服装', '春季', '晚礼服', '缎面', '天青', '真实素材'], promptZh:'服装：春季，天青缎面晚礼服，整套展示、面料纹理真实', promptEn:'outfit: 春季, 天青 缎面 晚礼服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'礼服', material:'缎面', color:'天青', era:'现代' }; }) },
  { id:'costume-b16-39', category:'服装', name:'春季 · 玄黑机能面料运动套装款7', image:'/assets/costume-b16-39.webp', tags:['服装', '春季', '运动套装', '机能面料', '玄黑', '真实素材'], promptZh:'服装：春季，玄黑机能面料运动套装，整套展示、面料纹理真实', promptEn:'outfit: 春季, 玄黑 机能面料 运动套装, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'机能面料', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-40', category:'服装', name:'春季 · 墨绿棉麻校服款8', image:'/assets/costume-b16-40.webp', tags:['服装', '春季', '校服', '棉麻', '墨绿', '真实素材'], promptZh:'服装：春季，墨绿棉麻校服，整套展示、面料纹理真实', promptEn:'outfit: 春季, 墨绿 棉麻 校服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b16-41', category:'服装', name:'春季 · 天青针织毛衣休闲款9', image:'/assets/costume-b16-41.webp', tags:['服装', '春季', '毛衣休闲', '针织', '天青', '真实素材'], promptZh:'服装：春季，天青针织毛衣休闲，整套展示、面料纹理真实', promptEn:'outfit: 春季, 天青 针织 毛衣休闲, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'毛衣', material:'针织', color:'天青', era:'现代' }; }) },
  { id:'costume-b16-42', category:'服装', name:'春季 · 玄黑棉麻风衣款10', image:'/assets/costume-b16-42.webp', tags:['服装', '春季', '风衣', '棉麻', '玄黑', '真实素材'], promptZh:'服装：春季，玄黑棉麻风衣，整套展示、面料纹理真实', promptEn:'outfit: 春季, 玄黑 棉麻 风衣, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'风衣', material:'棉麻', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-43', category:'服装', name:'春季 · 墨绿刺绣锦缎襦裙款11', image:'/assets/costume-b16-43.webp', tags:['服装', '春季', '襦裙', '刺绣锦缎', '墨绿', '真实素材'], promptZh:'服装：春季，墨绿刺绣锦缎襦裙，整套展示、面料纹理真实', promptEn:'outfit: 春季, 墨绿 刺绣锦缎 襦裙, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'襦裙', material:'刺绣锦缎', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b16-44', category:'服装', name:'春季 · 天青机能面料机能服款12', image:'/assets/costume-b16-44.webp', tags:['服装', '春季', '机能服', '机能面料', '天青', '真实素材'], promptZh:'服装：春季，天青机能面料机能服，整套展示、面料纹理真实', promptEn:'outfit: 春季, 天青 机能面料 机能服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'机能面料', color:'天青', era:'现代' }; }) },
  { id:'costume-b16-45', category:'服装', name:'春季 · 玄黑雪纺连衣裙款13', image:'/assets/costume-b16-45.webp', tags:['服装', '春季', '连衣裙', '雪纺', '玄黑', '真实素材'], promptZh:'服装：春季，玄黑雪纺连衣裙，整套展示、面料纹理真实', promptEn:'outfit: 春季, 玄黑 雪纺 连衣裙, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'连衣裙', material:'雪纺', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-46', category:'服装', name:'春季 · 墨绿羊毛西装套装款14', image:'/assets/costume-b16-46.webp', tags:['服装', '春季', '西装套装', '羊毛', '墨绿', '真实素材'], promptZh:'服装：春季，墨绿羊毛西装套装，整套展示、面料纹理真实', promptEn:'outfit: 春季, 墨绿 羊毛 西装套装, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'羊毛', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b16-47', category:'服装', name:'香槟金皮夹克', image:'/assets/costume-b16-47.webp', tags:['服装', '现代', '皮夹克', '牛仔布', '香槟金', '真实素材'], promptZh:'服装：香槟金牛仔布皮夹克，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: champagne gold denim leather jacket outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'牛仔布', color:'香槟金', era:'现代' }; }) },
  { id:'costume-b16-48', category:'服装', name:'天青校服', image:'/assets/costume-b16-48.webp', tags:['服装', '现代', '校服', '棉麻', '天青', '真实素材'], promptZh:'服装：天青棉麻校服，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: celadon blue cotton-linen school uniform, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'天青', era:'现代' }; }) },
  { id:'costume-b16-49', category:'服装', name:'藕粉校服', image:'/assets/costume-b16-49.webp', tags:['服装', '现代', '校服', '棉麻', '藕粉', '真实素材'], promptZh:'服装：藕粉棉麻校服，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: lotus pink cotton-linen school uniform, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'藕粉', era:'现代' }; }) },
  { id:'costume-b16-50', category:'服装', name:'姜黄校服', image:'/assets/costume-b16-50.webp', tags:['服装', '现代', '校服', '针织', '姜黄', '真实素材'], promptZh:'服装：姜黄针织校服，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: turmeric yellow knitwear school uniform, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'针织', color:'姜黄', era:'现代' }; }) },
  { id:'costume-b16-51', category:'服装', name:'靛蓝校服', image:'/assets/costume-b16-51.webp', tags:['服装', '现代', '校服', '棉麻', '靛蓝', '真实素材'], promptZh:'服装：靛蓝棉麻校服，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: indigo cotton-linen school uniform, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b16-52', category:'服装', name:'玄黑校服', image:'/assets/costume-b16-52.webp', tags:['服装', '现代', '校服', '棉麻', '玄黑', '真实素材'], promptZh:'服装：玄黑棉麻校服，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mystic black cotton-linen school uniform, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-53', category:'服装', name:'靛蓝卫衣街头', image:'/assets/costume-b16-53.webp', tags:['服装', '现代', '卫衣街头', '棉麻', '靛蓝', '真实素材'], promptZh:'服装：靛蓝棉麻卫衣街头，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: indigo cotton-linen streetwear hoodie outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'卫衣', material:'棉麻', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b16-54', category:'服装', name:'玄黑卫衣街头', image:'/assets/costume-b16-54.webp', tags:['服装', '现代', '卫衣街头', '棉麻', '玄黑', '真实素材'], promptZh:'服装：玄黑棉麻卫衣街头，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mystic black cotton-linen streetwear hoodie outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'卫衣', material:'棉麻', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-55', category:'服装', name:'正红卫衣街头', image:'/assets/costume-b16-55.webp', tags:['服装', '现代', '卫衣街头', '牛仔布', '正红', '真实素材'], promptZh:'服装：正红牛仔布卫衣街头，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: vermilion red denim streetwear hoodie outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'卫衣', material:'牛仔布', color:'正红', era:'现代' }; }) },
  { id:'costume-b16-56', category:'服装', name:'月白卫衣街头', image:'/assets/costume-b16-56.webp', tags:['服装', '现代', '卫衣街头', '棉麻', '月白', '真实素材'], promptZh:'服装：月白棉麻卫衣街头，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: moon white cotton-linen streetwear hoodie outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'卫衣', material:'棉麻', color:'月白', era:'现代' }; }) },
  { id:'costume-b16-57', category:'服装', name:'藏青卫衣街头', image:'/assets/costume-b16-57.webp', tags:['服装', '现代', '卫衣街头', '棉麻', '藏青', '真实素材'], promptZh:'服装：藏青棉麻卫衣街头，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: navy blue cotton-linen streetwear hoodie outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'卫衣', material:'棉麻', color:'藏青', era:'现代' }; }) },
  { id:'costume-b16-58', category:'服装', name:'墨绿运动套装', image:'/assets/costume-b16-58.webp', tags:['服装', '现代', '运动套装', '机能面料', '墨绿', '真实素材'], promptZh:'服装：墨绿机能面料运动套装，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: deep ink green technical fabric athletic tracksuit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'机能面料', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b16-59', category:'服装', name:'香槟金运动套装', image:'/assets/costume-b16-59.webp', tags:['服装', '现代', '运动套装', '机能面料', '香槟金', '真实素材'], promptZh:'服装：香槟金机能面料运动套装，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: champagne gold technical fabric athletic tracksuit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'机能面料', color:'香槟金', era:'现代' }; }) },
  { id:'costume-b16-60', category:'服装', name:'雾灰运动套装', image:'/assets/costume-b16-60.webp', tags:['服装', '现代', '运动套装', '棉麻', '雾灰', '真实素材'], promptZh:'服装：雾灰棉麻运动套装，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mist grey cotton-linen athletic tracksuit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'棉麻', color:'雾灰', era:'现代' }; }) },
  { id:'costume-b16-61', category:'服装', name:'酒红运动套装', image:'/assets/costume-b16-61.webp', tags:['服装', '现代', '运动套装', '机能面料', '酒红', '真实素材'], promptZh:'服装：酒红机能面料运动套装，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: wine red technical fabric athletic tracksuit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'机能面料', color:'酒红', era:'现代' }; }) },
  { id:'costume-b16-62', category:'服装', name:'天青运动套装', image:'/assets/costume-b16-62.webp', tags:['服装', '现代', '运动套装', '机能面料', '天青', '真实素材'], promptZh:'服装：天青机能面料运动套装，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: celadon blue technical fabric athletic tracksuit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'机能面料', color:'天青', era:'现代' }; }) },
  { id:'costume-b16-63', category:'服装', name:'玄黑牛仔套装', image:'/assets/costume-b16-63.webp', tags:['服装', '现代', '牛仔套装', '牛仔布', '玄黑', '真实素材'], promptZh:'服装：玄黑牛仔布牛仔套装，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mystic black denim denim set, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'牛仔布', color:'玄黑', era:'现代' }; }) },
  { id:'costume-b16-64', category:'服装', name:'正红牛仔套装', image:'/assets/costume-b16-64.webp', tags:['服装', '现代', '牛仔套装', '牛仔布', '正红', '真实素材'], promptZh:'服装：正红牛仔布牛仔套装，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: vermilion red denim denim set, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'春季', subcategory:'春季', season:'春季', apply: patch(c => { c.costume = { outfit:'套装', material:'牛仔布', color:'正红', era:'现代' }; }) },
];

/* ================= 第17批：64张真实图同名合并存量色卡（8表切图逐格核对） ================= */
const batch17Assets: Asset[] = [
  { id:'portrait-b17-01', category:'发型', name:'乌黑空气刘海超长正脸参考', image:'/assets/portrait-b17-01.webp', tags:['人像', '长发', '空气刘海超长', '乌黑', '真实素材'], promptZh:'人像发型：乌黑空气刘海超长，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 空气刘海超长, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'空气刘海超长', apply: patch(c => { c.hair = { style:'空气刘海超长', color:'乌黑', length:'超长' }; }) },
  { id:'portrait-b17-02', category:'发型', name:'乌黑卷发长发正脸参考', image:'/assets/portrait-b17-02.webp', tags:['人像', '长发', '卷发长发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑卷发长发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 卷发长发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'卷发长发', apply: patch(c => { c.hair = { style:'卷发长发', color:'乌黑', length:'超长' }; }) },
  { id:'portrait-b17-03', category:'发型', name:'乌黑低马尾长发正脸参考', image:'/assets/portrait-b17-03.webp', tags:['人像', '长发', '低马尾长发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑低马尾长发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 低马尾长发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'低马尾长发', apply: patch(c => { c.hair = { style:'低马尾长发', color:'乌黑', length:'超长' }; }) },
  { id:'portrait-b17-04', category:'发型', name:'乌黑披发正脸参考', image:'/assets/portrait-b17-04.webp', tags:['人像', '长发', '披发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑披发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 披发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'披发', apply: patch(c => { c.hair = { style:'披发', color:'乌黑', length:'超长' }; }) },
  { id:'portrait-b17-05', category:'发型', name:'深棕披发造型氛围', image:'/assets/portrait-b17-05.webp', tags:['人像', '长发', '披发', '深棕', '真实素材'], promptZh:'人像发型：深棕披发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 深棕 披发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'披发', apply: patch(c => { c.hair = { style:'披发', color:'深棕', length:'超长' }; }) },
  { id:'portrait-b17-06', category:'发型', name:'乌黑发簪盘发正脸参考', image:'/assets/portrait-b17-06.webp', tags:['人像', '长发', '发簪盘发', '乌黑', '真实素材'], promptZh:'人像发型：乌黑发簪盘发，长发，发丝根根分明、光泽自然', promptEn:'portrait hairstyle reference: 乌黑 发簪盘发, 长发', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'发簪盘发', apply: patch(c => { c.hair = { style:'发簪盘发', color:'乌黑', length:'超长' }; }) },
  { id:'portrait-b17-07', category:'发型', name:'乌黑长直发', image:'/assets/portrait-b17-07.webp', tags:['发型', '长直发', '乌黑', '超长', '清纯', '真实素材'], promptZh:'发型：乌黑长直发（超长），发丝根根分明、光泽自然，清纯感', promptEn:'hairstyle: jet black long straight hair, extra long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'长直发', apply: patch(c => { c.hair = { style:'长直发', color:'清纯', length:'超长' }; }) },
  { id:'portrait-b17-08', category:'发型', name:'深棕长直发', image:'/assets/portrait-b17-08.webp', tags:['发型', '长直发', '深棕', '超长', '清纯', '真实素材'], promptZh:'发型：深棕长直发（超长），发丝根根分明、光泽自然，清纯感', promptEn:'hairstyle: dark brown long straight hair, extra long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'长直发', apply: patch(c => { c.hair = { style:'长直发', color:'清纯', length:'超长' }; }) },
  { id:'portrait-b17-09', category:'发型', name:'栗色长直发', image:'/assets/portrait-b17-09.webp', tags:['发型', '长直发', '栗色', '超长', '清纯', '真实素材'], promptZh:'发型：栗色长直发（超长），发丝根根分明、光泽自然，清纯感', promptEn:'hairstyle: chestnut brown long straight hair, extra long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'长直发', apply: patch(c => { c.hair = { style:'长直发', color:'清纯', length:'超长' }; }) },
  { id:'portrait-b17-10', category:'发型', name:'酒红长直发', image:'/assets/portrait-b17-10.webp', tags:['发型', '长直发', '酒红', '超长', '清纯', '真实素材'], promptZh:'发型：酒红长直发（超长），发丝根根分明、光泽自然，清纯感', promptEn:'hairstyle: wine red long straight hair, extra long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'长直发', apply: patch(c => { c.hair = { style:'长直发', color:'清纯', length:'超长' }; }) },
  { id:'portrait-b17-11', category:'发型', name:'酒红大波浪', image:'/assets/portrait-b17-11.webp', tags:['发型', '大波浪', '酒红', '长发', '御姐', '真实素材'], promptZh:'发型：酒红大波浪（长发），发丝根根分明、光泽自然，御姐感', promptEn:'hairstyle: wine red big voluminous waves, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'大波浪', apply: patch(c => { c.hair = { style:'大波浪', color:'御姐', length:'超长' }; }) },
  { id:'portrait-b17-12', category:'发型', name:'银白大波浪', image:'/assets/portrait-b17-12.webp', tags:['发型', '大波浪', '银白', '长发', '御姐', '真实素材'], promptZh:'发型：银白大波浪（长发），发丝根根分明、光泽自然，御姐感', promptEn:'hairstyle: silver white big voluminous waves, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'大波浪', apply: patch(c => { c.hair = { style:'大波浪', color:'御姐', length:'超长' }; }) },
  { id:'portrait-b17-13', category:'发型', name:'金色大波浪', image:'/assets/portrait-b17-13.webp', tags:['发型', '大波浪', '金色', '长发', '御姐', '真实素材'], promptZh:'发型：金色大波浪（长发），发丝根根分明、光泽自然，御姐感', promptEn:'hairstyle: golden blonde big voluminous waves, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'大波浪', apply: patch(c => { c.hair = { style:'大波浪', color:'御姐', length:'超长' }; }) },
  { id:'portrait-b17-14', category:'发型', name:'雾蓝大波浪', image:'/assets/portrait-b17-14.webp', tags:['发型', '大波浪', '雾蓝', '长发', '御姐', '真实素材'], promptZh:'发型：雾蓝大波浪（长发），发丝根根分明、光泽自然，御姐感', promptEn:'hairstyle: misty blue big voluminous waves, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'大波浪', apply: patch(c => { c.hair = { style:'大波浪', color:'御姐', length:'超长' }; }) },
  { id:'portrait-b17-15', category:'发型', name:'雾蓝羊毛卷', image:'/assets/portrait-b17-15.webp', tags:['发型', '羊毛卷', '雾蓝', '中长', '复古', '真实素材'], promptZh:'发型：雾蓝羊毛卷（中长），发丝根根分明、光泽自然，复古感', promptEn:'hairstyle: misty blue tight wool curls, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'羊毛卷', apply: patch(c => { c.hair = { style:'羊毛卷', color:'复古', length:'长发' }; }) },
  { id:'portrait-b17-16', category:'发型', name:'奶茶棕羊毛卷', image:'/assets/portrait-b17-16.webp', tags:['发型', '羊毛卷', '奶茶棕', '中长', '复古', '真实素材'], promptZh:'发型：奶茶棕羊毛卷（中长），发丝根根分明、光泽自然，复古感', promptEn:'hairstyle: milk-tea brown tight wool curls, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'羊毛卷', apply: patch(c => { c.hair = { style:'羊毛卷', color:'复古', length:'长发' }; }) },
  { id:'portrait-b17-17', category:'发型', name:'樱花粉羊毛卷', image:'/assets/portrait-b17-17.webp', tags:['发型', '羊毛卷', '樱花粉', '中长', '复古', '真实素材'], promptZh:'发型：樱花粉羊毛卷（中长），发丝根根分明、光泽自然，复古感', promptEn:'hairstyle: sakura pink tight wool curls, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'羊毛卷', apply: patch(c => { c.hair = { style:'羊毛卷', color:'复古', length:'长发' }; }) },
  { id:'portrait-b17-18', category:'发型', name:'墨绿羊毛卷', image:'/assets/portrait-b17-18.webp', tags:['发型', '羊毛卷', '墨绿', '中长', '复古', '真实素材'], promptZh:'发型：墨绿羊毛卷（中长），发丝根根分明、光泽自然，复古感', promptEn:'hairstyle: dark green tight wool curls, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'羊毛卷', apply: patch(c => { c.hair = { style:'羊毛卷', color:'复古', length:'长发' }; }) },
  { id:'portrait-b17-19', category:'发型', name:'墨绿高马尾', image:'/assets/portrait-b17-19.webp', tags:['发型', '高马尾', '墨绿', '超长', '英气', '真实素材'], promptZh:'发型：墨绿高马尾（超长），发丝根根分明、光泽自然，英气感', promptEn:'hairstyle: dark green high ponytail, extra long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'高马尾', apply: patch(c => { c.hair = { style:'高马尾', color:'英气', length:'超长' }; }) },
  { id:'portrait-b17-20', category:'发型', name:'深棕高马尾', image:'/assets/portrait-b17-20.webp', tags:['发型', '高马尾', '深棕', '超长', '英气', '真实素材'], promptZh:'发型：深棕高马尾（超长），发丝根根分明、光泽自然，英气感', promptEn:'hairstyle: dark brown high ponytail, extra long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'高马尾', apply: patch(c => { c.hair = { style:'高马尾', color:'英气', length:'超长' }; }) },
  { id:'portrait-b17-21', category:'发型', name:'栗色高马尾', image:'/assets/portrait-b17-21.webp', tags:['发型', '高马尾', '栗色', '超长', '英气', '真实素材'], promptZh:'发型：栗色高马尾（超长），发丝根根分明、光泽自然，英气感', promptEn:'hairstyle: chestnut brown high ponytail, extra long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'高马尾', apply: patch(c => { c.hair = { style:'高马尾', color:'英气', length:'超长' }; }) },
  { id:'portrait-b17-22', category:'发型', name:'栗色低马尾', image:'/assets/portrait-b17-22.webp', tags:['发型', '低马尾', '栗色', '长发', '温柔', '真实素材'], promptZh:'发型：栗色低马尾（长发），发丝根根分明、光泽自然，温柔感', promptEn:'hairstyle: chestnut brown low ponytail, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'低马尾', apply: patch(c => { c.hair = { style:'低马尾', color:'温柔', length:'超长' }; }) },
  { id:'portrait-b17-23', category:'发型', name:'酒红低马尾', image:'/assets/portrait-b17-23.webp', tags:['发型', '低马尾', '酒红', '长发', '温柔', '真实素材'], promptZh:'发型：酒红低马尾（长发），发丝根根分明、光泽自然，温柔感', promptEn:'hairstyle: wine red low ponytail, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'低马尾', apply: patch(c => { c.hair = { style:'低马尾', color:'温柔', length:'超长' }; }) },
  { id:'portrait-b17-24', category:'发型', name:'银白低马尾', image:'/assets/portrait-b17-24.webp', tags:['发型', '低马尾', '银白', '长发', '温柔', '真实素材'], promptZh:'发型：银白低马尾（长发），发丝根根分明、光泽自然，温柔感', promptEn:'hairstyle: silver white low ponytail, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'长发', section:'造型氛围', hairLength:'长发', hairstyle:'低马尾', apply: patch(c => { c.hair = { style:'低马尾', color:'温柔', length:'超长' }; }) },
  { id:'portrait-b17-25', category:'发型', name:'金色低马尾', image:'/assets/portrait-b17-25.webp', tags:['发型', '低马尾', '金色', '长发', '温柔', '真实素材'], promptZh:'发型：金色低马尾（长发），发丝根根分明、光泽自然，温柔感', promptEn:'hairstyle: golden blonde low ponytail, long, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'长发', section:'正脸参考', hairLength:'长发', hairstyle:'低马尾', apply: patch(c => { c.hair = { style:'低马尾', color:'温柔', length:'超长' }; }) },
  { id:'portrait-b17-26', category:'发型', name:'金色丸子头', image:'/assets/portrait-b17-26.webp', tags:['发型', '丸子头', '金色', '中长', '元气', '真实素材'], promptZh:'发型：金色丸子头（中长），发丝根根分明、光泽自然，元气感', promptEn:'hairstyle: golden blonde top bun, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'丸子头', apply: patch(c => { c.hair = { style:'丸子头', color:'元气', length:'长发' }; }) },
  { id:'portrait-b17-27', category:'发型', name:'雾蓝丸子头', image:'/assets/portrait-b17-27.webp', tags:['发型', '丸子头', '雾蓝', '中长', '元气', '真实素材'], promptZh:'发型：雾蓝丸子头（中长），发丝根根分明、光泽自然，元气感', promptEn:'hairstyle: misty blue top bun, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'丸子头', apply: patch(c => { c.hair = { style:'丸子头', color:'元气', length:'长发' }; }) },
  { id:'portrait-b17-28', category:'发型', name:'奶茶棕丸子头', image:'/assets/portrait-b17-28.webp', tags:['发型', '丸子头', '奶茶棕', '中长', '元气', '真实素材'], promptZh:'发型：奶茶棕丸子头（中长），发丝根根分明、光泽自然，元气感', promptEn:'hairstyle: milk-tea brown top bun, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'丸子头', apply: patch(c => { c.hair = { style:'丸子头', color:'元气', length:'长发' }; }) },
  { id:'portrait-b17-29', category:'发型', name:'樱花粉丸子头', image:'/assets/portrait-b17-29.webp', tags:['发型', '丸子头', '樱花粉', '中长', '元气', '真实素材'], promptZh:'发型：樱花粉丸子头（中长），发丝根根分明、光泽自然，元气感', promptEn:'hairstyle: sakura pink top bun, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'丸子头', apply: patch(c => { c.hair = { style:'丸子头', color:'元气', length:'长发' }; }) },
  { id:'portrait-b17-30', category:'发型', name:'樱花粉盘发', image:'/assets/portrait-b17-30.webp', tags:['发型', '盘发', '樱花粉', '中长', '端庄', '真实素材'], promptZh:'发型：樱花粉盘发（中长），发丝根根分明、光泽自然，端庄感', promptEn:'hairstyle: sakura pink elegant updo, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'造型氛围', subcategory:'中长发', section:'造型氛围', hairLength:'中长发', hairstyle:'盘发', apply: patch(c => { c.hair = { style:'盘发', color:'端庄', length:'长发' }; }) },
  { id:'portrait-b17-31', category:'发型', name:'墨绿盘发', image:'/assets/portrait-b17-31.webp', tags:['发型', '盘发', '墨绿', '中长', '端庄', '真实素材'], promptZh:'发型：墨绿盘发（中长），发丝根根分明、光泽自然，端庄感', promptEn:'hairstyle: dark green elegant updo, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'盘发', apply: patch(c => { c.hair = { style:'盘发', color:'端庄', length:'长发' }; }) },
  { id:'portrait-b17-32', category:'发型', name:'深棕盘发', image:'/assets/portrait-b17-32.webp', tags:['发型', '盘发', '深棕', '中长', '端庄', '真实素材'], promptZh:'发型：深棕盘发（中长），发丝根根分明、光泽自然，端庄感', promptEn:'hairstyle: dark brown elegant updo, medium length, individual strands, natural shine', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'正脸参考', subcategory:'中长发', section:'正脸参考', hairLength:'中长发', hairstyle:'盘发', apply: patch(c => { c.hair = { style:'盘发', color:'端庄', length:'长发' }; }) },
  { id:'costume-b17-33', category:'服装', name:'夏季 · 酒红雪纺汉服款1', image:'/assets/costume-b17-33.webp', tags:['服装', '夏季', '汉服', '雪纺', '酒红', '真实素材'], promptZh:'服装：夏季，酒红雪纺汉服，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 酒红 雪纺 汉服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'汉服', material:'雪纺', color:'酒红', era:'现代' }; }) },
  { id:'costume-b17-34', category:'服装', name:'夏季 · 靛蓝丝绸旗袍款2', image:'/assets/costume-b17-34.webp', tags:['服装', '夏季', '旗袍', '丝绸', '靛蓝', '真实素材'], promptZh:'服装：夏季，靛蓝丝绸旗袍，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 靛蓝 丝绸 旗袍, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'旗袍', material:'丝绸', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b17-35', category:'服装', name:'夏季 · 藏青棉麻卫衣街头款3', image:'/assets/costume-b17-35.webp', tags:['服装', '夏季', '卫衣街头', '棉麻', '藏青', '真实素材'], promptZh:'服装：夏季，藏青棉麻卫衣街头，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 藏青 棉麻 卫衣街头, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'卫衣', material:'棉麻', color:'藏青', era:'现代' }; }) },
  { id:'costume-b17-36', category:'服装', name:'夏季 · 酒红缎面晚礼服款4', image:'/assets/costume-b17-36.webp', tags:['服装', '夏季', '晚礼服', '缎面', '酒红', '真实素材'], promptZh:'服装：夏季，酒红缎面晚礼服，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 酒红 缎面 晚礼服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'礼服', material:'缎面', color:'酒红', era:'现代' }; }) },
  { id:'costume-b17-37', category:'服装', name:'夏季 · 靛蓝机能面料运动套装款5', image:'/assets/costume-b17-37.webp', tags:['服装', '夏季', '运动套装', '机能面料', '靛蓝', '真实素材'], promptZh:'服装：夏季，靛蓝机能面料运动套装，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 靛蓝 机能面料 运动套装, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'套装', material:'机能面料', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b17-38', category:'服装', name:'夏季 · 藏青棉麻校服款6', image:'/assets/costume-b17-38.webp', tags:['服装', '夏季', '校服', '棉麻', '藏青', '真实素材'], promptZh:'服装：夏季，藏青棉麻校服，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 藏青 棉麻 校服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'藏青', era:'现代' }; }) },
  { id:'costume-b17-39', category:'服装', name:'夏季 · 酒红针织毛衣休闲款7', image:'/assets/costume-b17-39.webp', tags:['服装', '夏季', '毛衣休闲', '针织', '酒红', '真实素材'], promptZh:'服装：夏季，酒红针织毛衣休闲，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 酒红 针织 毛衣休闲, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'毛衣', material:'针织', color:'酒红', era:'现代' }; }) },
  { id:'costume-b17-40', category:'服装', name:'夏季 · 靛蓝棉麻风衣款8', image:'/assets/costume-b17-40.webp', tags:['服装', '夏季', '风衣', '棉麻', '靛蓝', '真实素材'], promptZh:'服装：夏季，靛蓝棉麻风衣，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 靛蓝 棉麻 风衣, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'风衣', material:'棉麻', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b17-41', category:'服装', name:'夏季 · 藏青刺绣锦缎襦裙款9', image:'/assets/costume-b17-41.webp', tags:['服装', '夏季', '襦裙', '刺绣锦缎', '藏青', '真实素材'], promptZh:'服装：夏季，藏青刺绣锦缎襦裙，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 藏青 刺绣锦缎 襦裙, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'襦裙', material:'刺绣锦缎', color:'藏青', era:'现代' }; }) },
  { id:'costume-b17-42', category:'服装', name:'夏季 · 酒红机能面料机能服款10', image:'/assets/costume-b17-42.webp', tags:['服装', '夏季', '机能服', '机能面料', '酒红', '真实素材'], promptZh:'服装：夏季，酒红机能面料机能服，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 酒红 机能面料 机能服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'机能面料', color:'酒红', era:'现代' }; }) },
  { id:'costume-b17-43', category:'服装', name:'夏季 · 靛蓝雪纺连衣裙款11', image:'/assets/costume-b17-43.webp', tags:['服装', '夏季', '连衣裙', '雪纺', '靛蓝', '真实素材'], promptZh:'服装：夏季，靛蓝雪纺连衣裙，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 靛蓝 雪纺 连衣裙, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'连衣裙', material:'雪纺', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b17-44', category:'服装', name:'夏季 · 藏青羊毛西装套装款12', image:'/assets/costume-b17-44.webp', tags:['服装', '夏季', '西装套装', '羊毛', '藏青', '真实素材'], promptZh:'服装：夏季，藏青羊毛西装套装，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 藏青 羊毛 西装套装, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'套装', material:'羊毛', color:'藏青', era:'现代' }; }) },
  { id:'costume-b17-45', category:'服装', name:'夏季 · 酒红雪纺汉服款13', image:'/assets/costume-b17-45.webp', tags:['服装', '夏季', '汉服', '雪纺', '酒红', '真实素材'], promptZh:'服装：夏季，酒红雪纺汉服，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 酒红 雪纺 汉服, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'汉服', material:'雪纺', color:'酒红', era:'现代' }; }) },
  { id:'costume-b17-46', category:'服装', name:'夏季 · 靛蓝丝绸旗袍款14', image:'/assets/costume-b17-46.webp', tags:['服装', '夏季', '旗袍', '丝绸', '靛蓝', '真实素材'], promptZh:'服装：夏季，靛蓝丝绸旗袍，整套展示、面料纹理真实', promptEn:'outfit: 夏季, 靛蓝 丝绸 旗袍, full set', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'旗袍', material:'丝绸', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b17-47', category:'服装', name:'藏青皮夹克', image:'/assets/costume-b17-47.webp', tags:['服装', '现代', '皮夹克', '皮革', '藏青', '真实素材'], promptZh:'服装：藏青皮革皮夹克，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: navy blue leather leather jacket outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'皮革', color:'藏青', era:'现代' }; }) },
  { id:'costume-b17-48', category:'服装', name:'墨绿皮夹克', image:'/assets/costume-b17-48.webp', tags:['服装', '现代', '皮夹克', '皮革', '墨绿', '真实素材'], promptZh:'服装：墨绿皮革皮夹克，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: deep ink green leather leather jacket outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'皮革', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b17-49', category:'服装', name:'雾灰皮夹克', image:'/assets/costume-b17-49.webp', tags:['服装', '现代', '皮夹克', '皮革', '雾灰', '真实素材'], promptZh:'服装：雾灰皮革皮夹克，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mist grey leather leather jacket outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'皮革', color:'雾灰', era:'现代' }; }) },
  { id:'costume-b17-50', category:'服装', name:'酒红皮夹克', image:'/assets/costume-b17-50.webp', tags:['服装', '现代', '皮夹克', '皮革', '酒红', '真实素材'], promptZh:'服装：酒红皮革皮夹克，现代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: wine red leather leather jacket outfit, modern style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'皮革', color:'酒红', era:'现代' }; }) },
  { id:'costume-b17-51', category:'服装', name:'姜黄机能服', image:'/assets/costume-b17-51.webp', tags:['服装', '近未来', '机能服', '机能面料', '姜黄', '真实素材'], promptZh:'服装：姜黄机能面料机能服，近未来风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: turmeric yellow technical fabric techwear outfit, near-future style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'机能面料', color:'姜黄', era:'现代' }; }) },
  { id:'costume-b17-52', category:'服装', name:'靛蓝机能服', image:'/assets/costume-b17-52.webp', tags:['服装', '近未来', '机能服', '机能面料', '靛蓝', '真实素材'], promptZh:'服装：靛蓝机能面料机能服，近未来风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: indigo technical fabric techwear outfit, near-future style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'机能面料', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b17-53', category:'服装', name:'正红机能服', image:'/assets/costume-b17-53.webp', tags:['服装', '近未来', '机能服', '机能面料', '正红', '真实素材'], promptZh:'服装：正红机能面料机能服，近未来风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: vermilion red technical fabric techwear outfit, near-future style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'机能面料', color:'正红', era:'现代' }; }) },
  { id:'costume-b17-54', category:'服装', name:'月白机能服', image:'/assets/costume-b17-54.webp', tags:['服装', '近未来', '机能服', '机能面料', '月白', '真实素材'], promptZh:'服装：月白机能面料机能服，近未来风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: moon white technical fabric techwear outfit, near-future style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'机能面料', color:'月白', era:'现代' }; }) },
  { id:'costume-b17-55', category:'服装', name:'藏青机甲战衣', image:'/assets/costume-b17-55.webp', tags:['服装', '未来科幻', '机甲战衣', '金属机能面料', '藏青', '真实素材'], promptZh:'服装：藏青金属机能面料机甲战衣，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: navy blue metallic techwear fabric mecha combat suit, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'金属机能面料', color:'藏青', era:'现代' }; }) },
  { id:'costume-b17-56', category:'服装', name:'墨绿机甲战衣', image:'/assets/costume-b17-56.webp', tags:['服装', '未来科幻', '机甲战衣', '金属机能面料', '墨绿', '真实素材'], promptZh:'服装：墨绿金属机能面料机甲战衣，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: deep ink green metallic techwear fabric mecha combat suit, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'金属机能面料', color:'墨绿', era:'现代' }; }) },
  { id:'costume-b17-57', category:'服装', name:'香槟金机甲战衣', image:'/assets/costume-b17-57.webp', tags:['服装', '未来科幻', '机甲战衣', '机能面料', '香槟金', '真实素材'], promptZh:'服装：香槟金机能面料机甲战衣，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: champagne gold technical fabric mecha combat suit, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'机能面料', color:'香槟金', era:'现代' }; }) },
  { id:'costume-b17-58', category:'服装', name:'雾灰机甲战衣', image:'/assets/costume-b17-58.webp', tags:['服装', '未来科幻', '机甲战衣', '金属机能面料', '雾灰', '真实素材'], promptZh:'服装：雾灰金属机能面料机甲战衣，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mist grey metallic techwear fabric mecha combat suit, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'金属机能面料', color:'雾灰', era:'现代' }; }) },
  { id:'costume-b17-59', category:'服装', name:'酒红机甲战衣', image:'/assets/costume-b17-59.webp', tags:['服装', '未来科幻', '机甲战衣', '金属机能面料', '酒红', '真实素材'], promptZh:'服装：酒红金属机能面料机甲战衣，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: wine red metallic techwear fabric mecha combat suit, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'金属机能面料', color:'酒红', era:'现代' }; }) },
  { id:'costume-b17-60', category:'服装', name:'天青精灵长裙', image:'/assets/costume-b17-60.webp', tags:['服装', '未来科幻', '精灵长裙', '薄纱', '天青', '真实素材'], promptZh:'服装：天青薄纱精灵长裙，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: celadon blue tulle elven flowing gown, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'精灵长裙', material:'薄纱', color:'天青', era:'现代' }; }) },
  { id:'costume-b17-61', category:'服装', name:'藕粉精灵长裙', image:'/assets/costume-b17-61.webp', tags:['服装', '未来科幻', '精灵长裙', '薄纱', '藕粉', '真实素材'], promptZh:'服装：藕粉薄纱精灵长裙，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: lotus pink tulle elven flowing gown, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'精灵长裙', material:'薄纱', color:'藕粉', era:'现代' }; }) },
  { id:'costume-b17-62', category:'服装', name:'姜黄精灵长裙', image:'/assets/costume-b17-62.webp', tags:['服装', '未来科幻', '精灵长裙', '雪纺', '姜黄', '真实素材'], promptZh:'服装：姜黄雪纺精灵长裙，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: turmeric yellow chiffon elven flowing gown, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'精灵长裙', material:'雪纺', color:'姜黄', era:'现代' }; }) },
  { id:'costume-b17-63', category:'服装', name:'靛蓝精灵长裙', image:'/assets/costume-b17-63.webp', tags:['服装', '未来科幻', '精灵长裙', '薄纱', '靛蓝', '真实素材'], promptZh:'服装：靛蓝薄纱精灵长裙，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: indigo tulle elven flowing gown, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'精灵长裙', material:'薄纱', color:'靛蓝', era:'现代' }; }) },
  { id:'costume-b17-64', category:'服装', name:'玄黑精灵长裙', image:'/assets/costume-b17-64.webp', tags:['服装', '未来科幻', '精灵长裙', '薄纱', '玄黑', '真实素材'], promptZh:'服装：玄黑薄纱精灵长裙，未来科幻风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mystic black tulle elven flowing gown, futuristic sci-fi style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'夏季', subcategory:'夏季', season:'夏季', apply: patch(c => { c.costume = { outfit:'精灵长裙', material:'薄纱', color:'玄黑', era:'现代' }; }) },
];

/* ================= 第18批：64张真实图同名合并存量色卡（8表切图逐格核对） ================= */
const batch18Assets: Asset[] = [
  { id:'body-b18-01', category:'本体脸型', name:'脸型 · 鹅蛋脸', image:'/assets/body-b18-01.webp', tags:['本体', '脸型', '鹅蛋脸', '真实素材'], promptZh:'脸型：鹅蛋脸，轮廓清晰、比例协调', promptEn:'face shape: oval face, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '鹅蛋脸'; }) },
  { id:'body-b18-02', category:'本体脸型', name:'脸型 · 瓜子脸', image:'/assets/body-b18-02.webp', tags:['本体', '脸型', '瓜子脸', '真实素材'], promptZh:'脸型：瓜子脸，轮廓清晰、比例协调', promptEn:'face shape: heart-shaped face with pointed chin, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '瓜子脸'; }) },
  { id:'body-b18-03', category:'本体脸型', name:'脸型 · 圆脸', image:'/assets/body-b18-03.webp', tags:['本体', '脸型', '圆脸', '真实素材'], promptZh:'脸型：圆脸，轮廓清晰、比例协调', promptEn:'face shape: round face, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '圆脸'; }) },
  { id:'body-b18-04', category:'本体脸型', name:'脸型 · 方脸', image:'/assets/body-b18-04.webp', tags:['本体', '脸型', '方脸', '真实素材'], promptZh:'脸型：方脸，轮廓清晰、比例协调', promptEn:'face shape: square jaw face, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '方脸'; }) },
  { id:'body-b18-05', category:'本体脸型', name:'脸型 · 长脸', image:'/assets/body-b18-05.webp', tags:['本体', '脸型', '长脸', '真实素材'], promptZh:'脸型：长脸，轮廓清晰、比例协调', promptEn:'face shape: long face, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '长脸'; }) },
  { id:'body-b18-06', category:'本体脸型', name:'脸型 · 菱形脸', image:'/assets/body-b18-06.webp', tags:['本体', '脸型', '菱形脸', '真实素材'], promptZh:'脸型：菱形脸，轮廓清晰、比例协调', promptEn:'face shape: diamond face with prominent cheekbones, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '菱形脸'; }) },
  { id:'body-b18-07', category:'本体脸型', name:'脸型 · 心形脸', image:'/assets/body-b18-07.webp', tags:['本体', '脸型', '心形脸', '真实素材'], promptZh:'脸型：心形脸，轮廓清晰、比例协调', promptEn:'face shape: heart-shaped face, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '心形脸'; }) },
  { id:'body-b18-08', category:'本体脸型', name:'脸型 · 梨形脸', image:'/assets/body-b18-08.webp', tags:['本体', '脸型', '梨形脸', '真实素材'], promptZh:'脸型：梨形脸，轮廓清晰、比例协调', promptEn:'face shape: pear-shaped face, clean contour, balanced proportions', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.faceShape = '梨形脸'; }) },
  { id:'body-b18-09', category:'本体脸型', name:'眼睛 · 杏眼', image:'/assets/body-b18-09.webp', tags:['本体', '眼睛', '杏眼', '真实素材'], promptZh:'眼睛：杏眼，眼神有戏、睫毛分明', promptEn:'eyes: almond eyes, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '杏眼'; }) },
  { id:'body-b18-10', category:'本体脸型', name:'眼睛 · 丹凤眼', image:'/assets/body-b18-10.webp', tags:['本体', '眼睛', '丹凤眼', '真实素材'], promptZh:'眼睛：丹凤眼，眼神有戏、睫毛分明', promptEn:'eyes: phoenix eyes with upturned corners, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '丹凤眼'; }) },
  { id:'body-b18-11', category:'本体脸型', name:'眼睛 · 桃花眼', image:'/assets/body-b18-11.webp', tags:['本体', '眼睛', '桃花眼', '真实素材'], promptZh:'眼睛：桃花眼，眼神有戏、睫毛分明', promptEn:'eyes: peach-blossom eyes, soft and alluring, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '桃花眼'; }) },
  { id:'body-b18-12', category:'本体脸型', name:'眼睛 · 深邃眼窝', image:'/assets/body-b18-12.webp', tags:['本体', '眼睛', '深邃眼窝', '真实素材'], promptZh:'眼睛：深邃眼窝，眼神有戏、睫毛分明', promptEn:'eyes: deep-set eyes, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '深邃眼窝'; }) },
  { id:'body-b18-13', category:'本体脸型', name:'眼睛 · 单眼皮', image:'/assets/body-b18-13.webp', tags:['本体', '眼睛', '单眼皮', '真实素材'], promptZh:'眼睛：单眼皮，眼神有戏、睫毛分明', promptEn:'eyes: monolid eyes, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '单眼皮'; }) },
  { id:'body-b18-14', category:'本体脸型', name:'眼睛 · 下垂眼', image:'/assets/body-b18-14.webp', tags:['本体', '眼睛', '下垂眼', '真实素材'], promptZh:'眼睛：下垂眼，眼神有戏、睫毛分明', promptEn:'eyes: downturned puppy eyes, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '下垂眼'; }) },
  { id:'body-b18-15', category:'本体脸型', name:'眼睛 · 圆眼', image:'/assets/body-b18-15.webp', tags:['本体', '眼睛', '圆眼', '真实素材'], promptZh:'眼睛：圆眼，眼神有戏、睫毛分明', promptEn:'eyes: round bright eyes, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '圆眼'; }) },
  { id:'body-b18-16', category:'本体脸型', name:'眼睛 · 细长眼', image:'/assets/body-b18-16.webp', tags:['本体', '眼睛', '细长眼', '真实素材'], promptZh:'眼睛：细长眼，眼神有戏、睫毛分明', promptEn:'eyes: narrow elongated eyes, expressive gaze, defined lashes', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.eyes = '细长眼'; }) },
  { id:'body-b18-17', category:'本体脸型', name:'肤色 · 冷白皮', image:'/assets/body-b18-17.webp', tags:['本体', '肤色', '冷白皮', '真实素材'], promptZh:'肤色：冷白皮，皮肤质感真实、毛孔细腻', promptEn:'skin tone: cool porcelain fair skin, realistic skin texture, fine pores', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.skin = '冷白皮'; }) },
  { id:'body-b18-18', category:'本体脸型', name:'肤色 · 自然白', image:'/assets/body-b18-18.webp', tags:['本体', '肤色', '自然白', '真实素材'], promptZh:'肤色：自然白，皮肤质感真实、毛孔细腻', promptEn:'skin tone: natural fair skin, realistic skin texture, fine pores', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.skin = '自然白'; }) },
  { id:'body-b18-19', category:'本体脸型', name:'肤色 · 暖黄皮', image:'/assets/body-b18-19.webp', tags:['本体', '肤色', '暖黄皮', '真实素材'], promptZh:'肤色：暖黄皮，皮肤质感真实、毛孔细腻', promptEn:'skin tone: warm ivory skin, realistic skin texture, fine pores', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.skin = '暖黄皮'; }) },
  { id:'body-b18-20', category:'本体脸型', name:'肤色 · 小麦色', image:'/assets/body-b18-20.webp', tags:['本体', '肤色', '小麦色', '真实素材'], promptZh:'肤色：小麦色，皮肤质感真实、毛孔细腻', promptEn:'skin tone: wheat tan skin, realistic skin texture, fine pores', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.skin = '小麦色'; }) },
  { id:'body-b18-21', category:'本体脸型', name:'肤色 · 蜜糖色', image:'/assets/body-b18-21.webp', tags:['本体', '肤色', '蜜糖色', '真实素材'], promptZh:'肤色：蜜糖色，皮肤质感真实、毛孔细腻', promptEn:'skin tone: honey tan skin, realistic skin texture, fine pores', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.skin = '蜜糖色'; }) },
  { id:'body-b18-22', category:'本体脸型', name:'肤色 · 古铜色', image:'/assets/body-b18-22.webp', tags:['本体', '肤色', '古铜色', '真实素材'], promptZh:'肤色：古铜色，皮肤质感真实、毛孔细腻', promptEn:'skin tone: bronze skin, realistic skin texture, fine pores', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.skin = '古铜色'; }) },
  { id:'body-b18-23', category:'本体脸型', name:'气质 · 冷艳', image:'/assets/body-b18-23.webp', tags:['本体', '气质', '冷艳', '真实素材'], promptZh:'整体气质：冷艳，气场与眼神统一', promptEn:'overall temperament: cold and glamorous aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '冷艳'; }) },
  { id:'body-b18-24', category:'本体脸型', name:'气质 · 温柔', image:'/assets/body-b18-24.webp', tags:['本体', '气质', '温柔', '真实素材'], promptZh:'整体气质：温柔，气场与眼神统一', promptEn:'overall temperament: gentle and warm aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '温柔'; }) },
  { id:'body-b18-25', category:'本体脸型', name:'气质 · 英气', image:'/assets/body-b18-25.webp', tags:['本体', '气质', '英气', '真实素材'], promptZh:'整体气质：英气，气场与眼神统一', promptEn:'overall temperament: heroic and sharp aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '英气'; }) },
  { id:'body-b18-26', category:'本体脸型', name:'气质 · 甜美', image:'/assets/body-b18-26.webp', tags:['本体', '气质', '甜美', '真实素材'], promptZh:'整体气质：甜美，气场与眼神统一', promptEn:'overall temperament: sweet and youthful aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '甜美'; }) },
  { id:'body-b18-27', category:'本体脸型', name:'气质 · 霸气', image:'/assets/body-b18-27.webp', tags:['本体', '气质', '霸气', '真实素材'], promptZh:'整体气质：霸气，气场与眼神统一', promptEn:'overall temperament: commanding dominant aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '霸气'; }) },
  { id:'body-b18-28', category:'本体脸型', name:'气质 · 忧郁', image:'/assets/body-b18-28.webp', tags:['本体', '气质', '忧郁', '真实素材'], promptZh:'整体气质：忧郁，气场与眼神统一', promptEn:'overall temperament: melancholic aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '忧郁'; }) },
  { id:'body-b18-29', category:'本体脸型', name:'气质 · 阳光', image:'/assets/body-b18-29.webp', tags:['本体', '气质', '阳光', '真实素材'], promptZh:'整体气质：阳光，气场与眼神统一', promptEn:'overall temperament: sunny cheerful aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '阳光'; }) },
  { id:'body-b18-30', category:'本体脸型', name:'气质 · 神秘', image:'/assets/body-b18-30.webp', tags:['本体', '气质', '神秘', '真实素材'], promptZh:'整体气质：神秘，气场与眼神统一', promptEn:'overall temperament: mysterious aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '神秘'; }) },
  { id:'body-b18-31', category:'本体脸型', name:'气质 · 清冷', image:'/assets/body-b18-31.webp', tags:['本体', '气质', '清冷', '真实素材'], promptZh:'整体气质：清冷，气场与眼神统一', promptEn:'overall temperament: aloof and ethereal aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '清冷'; }) },
  { id:'body-b18-32', category:'本体脸型', name:'气质 · 妩媚', image:'/assets/body-b18-32.webp', tags:['本体', '气质', '妩媚', '真实素材'], promptZh:'整体气质：妩媚，气场与眼神统一', promptEn:'overall temperament: seductive charming aura, consistent aura and gaze', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.body.temperament = '妩媚'; }) },
  { id:'accessory-b18-33', category:'配饰', name:'流苏耳坠', image:'/assets/accessory-b18-33.webp', tags:['配饰', '耳饰', '流苏耳坠', '真实素材'], promptZh:'配饰：流苏耳坠，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: tassel drop earrings, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '流苏耳坠')) },
  { id:'accessory-b18-34', category:'配饰', name:'银质耳钉', image:'/assets/accessory-b18-34.webp', tags:['配饰', '耳饰', '银质耳钉', '真实素材'], promptZh:'配饰：银质耳钉，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: silver stud earrings, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '银质耳钉')) },
  { id:'accessory-b18-35', category:'配饰', name:'金项链', image:'/assets/accessory-b18-35.webp', tags:['配饰', '项饰', '金项链', '真实素材'], promptZh:'配饰：金项链，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: gold necklace, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '金项链')) },
  { id:'accessory-b18-36', category:'配饰', name:'玉佩吊坠', image:'/assets/accessory-b18-36.webp', tags:['配饰', '项饰', '玉佩吊坠', '真实素材'], promptZh:'配饰：玉佩吊坠，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: jade pendant necklace, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '玉佩吊坠')) },
  { id:'accessory-b18-37', category:'配饰', name:'锁骨链', image:'/assets/accessory-b18-37.webp', tags:['配饰', '项饰', '锁骨链', '真实素材'], promptZh:'配饰：锁骨链，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: delicate collarbone chain, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '锁骨链')) },
  { id:'accessory-b18-38', category:'配饰', name:'金丝眼镜', image:'/assets/accessory-b18-38.webp', tags:['配饰', '眼镜', '金丝眼镜', '真实素材'], promptZh:'配饰：金丝眼镜，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: gold-rimmed glasses, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '金丝眼镜')) },
  { id:'accessory-b18-39', category:'配饰', name:'黑框眼镜', image:'/assets/accessory-b18-39.webp', tags:['配饰', '眼镜', '黑框眼镜', '真实素材'], promptZh:'配饰：黑框眼镜，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: black frame glasses, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '黑框眼镜')) },
  { id:'accessory-b18-40', category:'配饰', name:'飞行员墨镜', image:'/assets/accessory-b18-40.webp', tags:['配饰', '眼镜', '飞行员墨镜', '真实素材'], promptZh:'配饰：飞行员墨镜，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: aviator sunglasses, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '飞行员墨镜')) },
  { id:'accessory-b18-41', category:'配饰', name:'圆框复古墨镜', image:'/assets/accessory-b18-41.webp', tags:['配饰', '眼镜', '圆框复古墨镜', '真实素材'], promptZh:'配饰：圆框复古墨镜，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: round vintage sunglasses, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '圆框复古墨镜')) },
  { id:'accessory-b18-42', category:'配饰', name:'贝雷帽', image:'/assets/accessory-b18-42.webp', tags:['配饰', '帽子', '贝雷帽', '真实素材'], promptZh:'配饰：贝雷帽，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: beret, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '贝雷帽')) },
  { id:'accessory-b18-43', category:'配饰', name:'宽檐礼帽', image:'/assets/accessory-b18-43.webp', tags:['配饰', '帽子', '宽檐礼帽', '真实素材'], promptZh:'配饰：宽檐礼帽，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: wide-brim hat, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '宽檐礼帽')) },
  { id:'accessory-b18-44', category:'配饰', name:'鸭舌帽', image:'/assets/accessory-b18-44.webp', tags:['配饰', '帽子', '鸭舌帽', '真实素材'], promptZh:'配饰：鸭舌帽，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: baseball cap, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '鸭舌帽')) },
  { id:'accessory-b18-45', category:'配饰', name:'斗笠', image:'/assets/accessory-b18-45.webp', tags:['配饰', '帽子', '斗笠', '真实素材'], promptZh:'配饰：斗笠，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: bamboo conical hat, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '斗笠')) },
  { id:'accessory-b18-46', category:'配饰', name:'金发簪', image:'/assets/accessory-b18-46.webp', tags:['配饰', '发饰', '金发簪', '真实素材'], promptZh:'配饰：金发簪，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: gold hairpin, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '金发簪')) },
  { id:'accessory-b18-47', category:'配饰', name:'步摇', image:'/assets/accessory-b18-47.webp', tags:['配饰', '发饰', '步摇', '真实素材'], promptZh:'配饰：步摇，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: buyao dangling hair ornament, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '步摇')) },
  { id:'accessory-b18-48', category:'配饰', name:'蝴蝶结发夹', image:'/assets/accessory-b18-48.webp', tags:['配饰', '发饰', '蝴蝶结发夹', '真实素材'], promptZh:'配饰：蝴蝶结发夹，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: bow hair clip, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '蝴蝶结发夹')) },
  { id:'accessory-b18-49', category:'配饰', name:'珍珠发箍', image:'/assets/accessory-b18-49.webp', tags:['配饰', '发饰', '珍珠发箍', '真实素材'], promptZh:'配饰：珍珠发箍，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: pearl headband, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '珍珠发箍')) },
  { id:'accessory-b18-50', category:'配饰', name:'丝巾', image:'/assets/accessory-b18-50.webp', tags:['配饰', '围巾', '丝巾', '真实素材'], promptZh:'配饰：丝巾，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: silk scarf, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '丝巾')) },
  { id:'accessory-b18-51', category:'配饰', name:'羊毛围巾', image:'/assets/accessory-b18-51.webp', tags:['配饰', '围巾', '羊毛围巾', '真实素材'], promptZh:'配饰：羊毛围巾，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: wool scarf, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '羊毛围巾')) },
  { id:'accessory-b18-52', category:'配饰', name:'蕾丝手套', image:'/assets/accessory-b18-52.webp', tags:['配饰', '手套', '蕾丝手套', '真实素材'], promptZh:'配饰：蕾丝手套，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: lace gloves, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '蕾丝手套')) },
  { id:'accessory-b18-53', category:'配饰', name:'皮手套', image:'/assets/accessory-b18-53.webp', tags:['配饰', '手套', '皮手套', '真实素材'], promptZh:'配饰：皮手套，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: leather gloves, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '皮手套')) },
  { id:'accessory-b18-54', category:'配饰', name:'宽腰带', image:'/assets/accessory-b18-54.webp', tags:['配饰', '腰饰', '宽腰带', '真实素材'], promptZh:'配饰：宽腰带，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: wide waist belt, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '宽腰带')) },
  { id:'accessory-b18-55', category:'配饰', name:'玉带', image:'/assets/accessory-b18-55.webp', tags:['配饰', '腰饰', '玉带', '真实素材'], promptZh:'配饰：玉带，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: jade belt, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '玉带')) },
  { id:'accessory-b18-56', category:'配饰', name:'佩剑', image:'/assets/accessory-b18-56.webp', tags:['配饰', '武器', '佩剑', '真实素材'], promptZh:'配饰：佩剑，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: sword worn at the waist, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '佩剑')) },
  { id:'accessory-b18-57', category:'配饰', name:'折扇', image:'/assets/accessory-b18-57.webp', tags:['配饰', '手持', '折扇', '真实素材'], promptZh:'配饰：折扇，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: folding fan, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '折扇')) },
  { id:'accessory-b18-58', category:'配饰', name:'油纸伞', image:'/assets/accessory-b18-58.webp', tags:['配饰', '手持', '油纸伞', '真实素材'], promptZh:'配饰：油纸伞，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: oil-paper umbrella, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '油纸伞')) },
  { id:'accessory-b18-59', category:'配饰', name:'头戴耳机', image:'/assets/accessory-b18-59.webp', tags:['配饰', '数码', '头戴耳机', '真实素材'], promptZh:'配饰：头戴耳机，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: over-ear headphones, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '头戴耳机')) },
  { id:'accessory-b18-60', category:'配饰', name:'半脸面具', image:'/assets/accessory-b18-60.webp', tags:['配饰', '面具', '半脸面具', '真实素材'], promptZh:'配饰：半脸面具，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: half-face masquerade mask, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '半脸面具')) },
  { id:'accessory-b18-61', category:'配饰', name:'狐狸面具', image:'/assets/accessory-b18-61.webp', tags:['配饰', '面具', '狐狸面具', '真实素材'], promptZh:'配饰：狐狸面具，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: fox mask, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '狐狸面具')) },
  { id:'accessory-b18-62', category:'配饰', name:'腕表', image:'/assets/accessory-b18-62.webp', tags:['配饰', '腕饰', '腕表', '真实素材'], promptZh:'配饰：腕表，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: luxury wristwatch, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '腕表')) },
  { id:'accessory-b18-63', category:'配饰', name:'玉镯', image:'/assets/accessory-b18-63.webp', tags:['配饰', '腕饰', '玉镯', '真实素材'], promptZh:'配饰：玉镯，材质与光泽真实、与整体造型协调、不抢主体', promptEn:'accessory: jade bangle bracelet, realistic material and sheen, harmonious with the outfit, not overpowering the subject', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => setExtra(c, 'accessory', '玉镯')) },
  { id:'makeup-b18-64', category:'妆容', name:'素颜 · 无唇', image:'/assets/makeup-b18-64.webp', tags:['妆容', '素颜', '无', '自然眉', '真实素材'], promptZh:'妆容：素颜，强度18%，无唇妆，自然眉，底妆服帖不假面', promptEn:'makeup: bare no-makeup look, intensity 18%, no lipstick, natural lips lips, natural brows, seamless base', colors:['#e8e4da','#c9a45c','#7a7f8a'], apply: patch(c => { c.makeup = { style:'素颜 · 无唇', intensity:50, lip:'豆沙', brow:'自然眉' }; }) },
];

/* ================= 第19批：64张真实图同名合并存量色卡（8表切图逐格核对） ================= */
const batch19Assets: Asset[] = [
  { id:'pose-b19-01', category:'姿势动作', name:'行走姿势 · 俯视视角', image:'/assets/pose-b19-01.webp', tags:['姿势动作', '行走', '俯视', '白模', '真实素材'], promptZh:'姿势动作：行走，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 行走, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'行走', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-01', groupId:'pose-行走', depthImage:'/assets/pose-b19-01-depth.webp', apply: patch(c => { c.action.posture = '潇洒迈步'; }) },
  { id:'pose-b19-02', category:'姿势动作', name:'奔跑姿势 · 俯视视角', image:'/assets/pose-b19-02.webp', tags:['姿势动作', '奔跑', '俯视', '白模', '真实素材'], promptZh:'姿势动作：奔跑，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 奔跑, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'奔跑', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-02', groupId:'pose-奔跑', depthImage:'/assets/pose-b19-02-depth.webp', apply: patch(c => { c.action.posture = '奔跑追逐'; }) },
  { id:'pose-b19-03', category:'姿势动作', name:'跳跃姿势 · 俯视视角', image:'/assets/pose-b19-03.webp', tags:['姿势动作', '跳跃', '俯视', '白模', '真实素材'], promptZh:'姿势动作：跳跃，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 跳跃, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'跳跃', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-03', groupId:'pose-跳跃', depthImage:'/assets/pose-b19-03-depth.webp', apply: patch(c => { c.action.posture = '跃起腾空'; }) },
  { id:'pose-b19-04', category:'姿势动作', name:'坐姿姿势 · 俯视视角', image:'/assets/pose-b19-04.webp', tags:['姿势动作', '坐姿', '俯视', '白模', '真实素材'], promptZh:'姿势动作：坐姿，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 坐姿, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'坐姿', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-04', groupId:'pose-坐姿', depthImage:'/assets/pose-b19-04-depth.webp', apply: patch(c => { c.action.posture = '端庄坐姿'; }) },
  { id:'pose-b19-05', category:'姿势动作', name:'跪姿姿势 · 俯视视角', image:'/assets/pose-b19-05.webp', tags:['姿势动作', '跪姿', '俯视', '白模', '真实素材'], promptZh:'姿势动作：跪姿，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 跪姿, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'跪姿', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-05', groupId:'pose-跪姿', depthImage:'/assets/pose-b19-05-depth.webp', apply: patch(c => { c.action.posture = '跪坐行礼'; }) },
  { id:'pose-b19-06', category:'姿势动作', name:'躺卧姿势 · 斜前视角', image:'/assets/pose-b19-06.webp', tags:['姿势动作', '躺卧', '斜前', '白模', '真实素材'], promptZh:'姿势动作：躺卧，斜前视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 躺卧, 斜前 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'躺卧', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'斜前', poseNo:'B19-06', groupId:'pose-躺卧', depthImage:'/assets/pose-b19-06-depth.webp', apply: patch(c => { c.action.posture = '侧卧'; }) },
  { id:'pose-b19-07', category:'姿势动作', name:'躺卧姿势 · 背面视角', image:'/assets/pose-b19-07.webp', tags:['姿势动作', '躺卧', '背面', '白模', '真实素材'], promptZh:'姿势动作：躺卧，背面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 躺卧, 背面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'躺卧', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'背面', poseNo:'B19-07', groupId:'pose-躺卧', depthImage:'/assets/pose-b19-07-depth.webp', apply: patch(c => { c.action.posture = '侧卧'; }) },
  { id:'pose-b19-08', category:'姿势动作', name:'回眸姿势 · 正面视角', image:'/assets/pose-b19-08.webp', tags:['姿势动作', '回眸', '正面', '白模', '真实素材'], promptZh:'姿势动作：回眸，正面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 回眸, 正面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'回眸', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'正面', poseNo:'B19-08', groupId:'pose-回眸', depthImage:'/assets/pose-b19-08-depth.webp', apply: patch(c => { c.action.posture = '侧身回望'; }) },
  { id:'pose-b19-09', category:'姿势动作', name:'回眸姿势 · 斜前视角', image:'/assets/pose-b19-09.webp', tags:['姿势动作', '回眸', '斜前', '白模', '真实素材'], promptZh:'姿势动作：回眸，斜前视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 回眸, 斜前 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'回眸', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'斜前', poseNo:'B19-09', groupId:'pose-回眸', depthImage:'/assets/pose-b19-09-depth.webp', apply: patch(c => { c.action.posture = '侧身回望'; }) },
  { id:'pose-b19-10', category:'姿势动作', name:'回眸姿势 · 侧面视角', image:'/assets/pose-b19-10.webp', tags:['姿势动作', '回眸', '侧面', '白模', '真实素材'], promptZh:'姿势动作：回眸，侧面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 回眸, 侧面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'回眸', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'侧面', poseNo:'B19-10', groupId:'pose-回眸', depthImage:'/assets/pose-b19-10-depth.webp', apply: patch(c => { c.action.posture = '侧身回望'; }) },
  { id:'pose-b19-11', category:'姿势动作', name:'回眸姿势 · 背面视角', image:'/assets/pose-b19-11.webp', tags:['姿势动作', '回眸', '背面', '白模', '真实素材'], promptZh:'姿势动作：回眸，背面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 回眸, 背面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'回眸', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'背面', poseNo:'B19-11', groupId:'pose-回眸', depthImage:'/assets/pose-b19-11-depth.webp', apply: patch(c => { c.action.posture = '侧身回望'; }) },
  { id:'pose-b19-12', category:'姿势动作', name:'回眸姿势 · 俯视视角', image:'/assets/pose-b19-12.webp', tags:['姿势动作', '回眸', '俯视', '白模', '真实素材'], promptZh:'姿势动作：回眸，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 回眸, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'回眸', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-12', groupId:'pose-回眸', depthImage:'/assets/pose-b19-12-depth.webp', apply: patch(c => { c.action.posture = '侧身回望'; }) },
  { id:'pose-b19-13', category:'姿势动作', name:'伸展姿势 · 正面视角', image:'/assets/pose-b19-13.webp', tags:['姿势动作', '伸展', '正面', '白模', '真实素材'], promptZh:'姿势动作：伸展，正面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 伸展, 正面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'伸展', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'正面', poseNo:'B19-13', groupId:'pose-伸展', depthImage:'/assets/pose-b19-13-depth.webp', apply: patch(c => { c.action.posture = '伸展舒展'; }) },
  { id:'pose-b19-14', category:'姿势动作', name:'伸展姿势 · 斜前视角', image:'/assets/pose-b19-14.webp', tags:['姿势动作', '伸展', '斜前', '白模', '真实素材'], promptZh:'姿势动作：伸展，斜前视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 伸展, 斜前 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'伸展', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'斜前', poseNo:'B19-14', groupId:'pose-伸展', depthImage:'/assets/pose-b19-14-depth.webp', apply: patch(c => { c.action.posture = '伸展舒展'; }) },
  { id:'pose-b19-15', category:'姿势动作', name:'伸展姿势 · 侧面视角', image:'/assets/pose-b19-15.webp', tags:['姿势动作', '伸展', '侧面', '白模', '真实素材'], promptZh:'姿势动作：伸展，侧面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 伸展, 侧面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'伸展', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'侧面', poseNo:'B19-15', groupId:'pose-伸展', depthImage:'/assets/pose-b19-15-depth.webp', apply: patch(c => { c.action.posture = '伸展舒展'; }) },
  { id:'pose-b19-16', category:'姿势动作', name:'伸展姿势 · 背面视角', image:'/assets/pose-b19-16.webp', tags:['姿势动作', '伸展', '背面', '白模', '真实素材'], promptZh:'姿势动作：伸展，背面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 伸展, 背面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'伸展', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'背面', poseNo:'B19-16', groupId:'pose-伸展', depthImage:'/assets/pose-b19-16-depth.webp', apply: patch(c => { c.action.posture = '伸展舒展'; }) },
  { id:'pose-b19-17', category:'姿势动作', name:'伸展姿势 · 俯视视角', image:'/assets/pose-b19-17.webp', tags:['姿势动作', '伸展', '俯视', '白模', '真实素材'], promptZh:'姿势动作：伸展，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 伸展, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'伸展', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-17', groupId:'pose-伸展', depthImage:'/assets/pose-b19-17-depth.webp', apply: patch(c => { c.action.posture = '伸展舒展'; }) },
  { id:'pose-b19-18', category:'姿势动作', name:'舞蹈姿势 · 俯视视角', image:'/assets/pose-b19-18.webp', tags:['姿势动作', '舞蹈', '俯视', '白模', '真实素材'], promptZh:'姿势动作：舞蹈，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 舞蹈, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'舞蹈', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-18', groupId:'pose-舞蹈', depthImage:'/assets/pose-b19-18-depth.webp', apply: patch(c => { c.action.posture = '起舞旋转'; }) },
  { id:'pose-b19-19', category:'姿势动作', name:'武术姿势 · 俯视视角', image:'/assets/pose-b19-19.webp', tags:['姿势动作', '武术', '俯视', '白模', '真实素材'], promptZh:'姿势动作：武术，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 武术, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'武术', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-19', groupId:'pose-武术', depthImage:'/assets/pose-b19-19-depth.webp', apply: patch(c => { c.action.posture = '握拳蓄势'; }) },
  { id:'pose-b19-20', category:'姿势动作', name:'持械姿势 · 俯视视角', image:'/assets/pose-b19-20.webp', tags:['姿势动作', '持械', '俯视', '白模', '真实素材'], promptZh:'姿势动作：持械，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 持械, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'持械', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-20', groupId:'pose-持械', depthImage:'/assets/pose-b19-20-depth.webp', apply: patch(c => { c.action.posture = '持剑而立'; }) },
  { id:'pose-b19-21', category:'姿势动作', name:'挥手姿势 · 俯视视角', image:'/assets/pose-b19-21.webp', tags:['姿势动作', '挥手', '俯视', '白模', '真实素材'], promptZh:'姿势动作：挥手，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 挥手, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'挥手', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-21', groupId:'pose-挥手', depthImage:'/assets/pose-b19-21-depth.webp', apply: patch(c => { c.action.posture = '挥手'; }) },
  { id:'pose-b19-22', category:'姿势动作', name:'指向姿势 · 背面视角', image:'/assets/pose-b19-22.webp', tags:['姿势动作', '指向', '背面', '白模', '真实素材'], promptZh:'姿势动作：指向，背面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 指向, 背面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'指向', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'背面', poseNo:'B19-22', groupId:'pose-指向', depthImage:'/assets/pose-b19-22-depth.webp', apply: patch(c => { c.action.posture = '手势丰富'; }) },
  { id:'pose-b19-23', category:'姿势动作', name:'倚靠姿势 · 正面视角', image:'/assets/pose-b19-23.webp', tags:['姿势动作', '倚靠', '正面', '白模', '真实素材'], promptZh:'姿势动作：倚靠，正面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 倚靠, 正面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'倚靠', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'正面', poseNo:'B19-23', groupId:'pose-倚靠', depthImage:'/assets/pose-b19-23-depth.webp', apply: patch(c => { c.action.posture = '慵懒倚靠'; }) },
  { id:'pose-b19-24', category:'姿势动作', name:'倚靠姿势 · 斜前视角', image:'/assets/pose-b19-24.webp', tags:['姿势动作', '倚靠', '斜前', '白模', '真实素材'], promptZh:'姿势动作：倚靠，斜前视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 倚靠, 斜前 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'倚靠', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'斜前', poseNo:'B19-24', groupId:'pose-倚靠', depthImage:'/assets/pose-b19-24-depth.webp', apply: patch(c => { c.action.posture = '慵懒倚靠'; }) },
  { id:'pose-b19-25', category:'姿势动作', name:'倚靠姿势 · 侧面视角', image:'/assets/pose-b19-25.webp', tags:['姿势动作', '倚靠', '侧面', '白模', '真实素材'], promptZh:'姿势动作：倚靠，侧面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 倚靠, 侧面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'倚靠', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'侧面', poseNo:'B19-25', groupId:'pose-倚靠', depthImage:'/assets/pose-b19-25-depth.webp', apply: patch(c => { c.action.posture = '慵懒倚靠'; }) },
  { id:'pose-b19-26', category:'姿势动作', name:'倚靠姿势 · 背面视角', image:'/assets/pose-b19-26.webp', tags:['姿势动作', '倚靠', '背面', '白模', '真实素材'], promptZh:'姿势动作：倚靠，背面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 倚靠, 背面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'倚靠', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'背面', poseNo:'B19-26', groupId:'pose-倚靠', depthImage:'/assets/pose-b19-26-depth.webp', apply: patch(c => { c.action.posture = '慵懒倚靠'; }) },
  { id:'pose-b19-27', category:'姿势动作', name:'倚靠姿势 · 俯视视角', image:'/assets/pose-b19-27.webp', tags:['姿势动作', '倚靠', '俯视', '白模', '真实素材'], promptZh:'姿势动作：倚靠，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 倚靠, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'倚靠', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-27', groupId:'pose-倚靠', depthImage:'/assets/pose-b19-27-depth.webp', apply: patch(c => { c.action.posture = '慵懒倚靠'; }) },
  { id:'pose-b19-28', category:'姿势动作', name:'蹲姿姿势 · 正面视角', image:'/assets/pose-b19-28.webp', tags:['姿势动作', '蹲姿', '正面', '白模', '真实素材'], promptZh:'姿势动作：蹲姿，正面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 蹲姿, 正面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'蹲姿', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'正面', poseNo:'B19-28', groupId:'pose-蹲姿', depthImage:'/assets/pose-b19-28-depth.webp', apply: patch(c => { c.action.posture = '蹲姿'; }) },
  { id:'pose-b19-29', category:'姿势动作', name:'蹲姿姿势 · 斜前视角', image:'/assets/pose-b19-29.webp', tags:['姿势动作', '蹲姿', '斜前', '白模', '真实素材'], promptZh:'姿势动作：蹲姿，斜前视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 蹲姿, 斜前 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'蹲姿', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'斜前', poseNo:'B19-29', groupId:'pose-蹲姿', depthImage:'/assets/pose-b19-29-depth.webp', apply: patch(c => { c.action.posture = '蹲姿'; }) },
  { id:'pose-b19-30', category:'姿势动作', name:'蹲姿姿势 · 侧面视角', image:'/assets/pose-b19-30.webp', tags:['姿势动作', '蹲姿', '侧面', '白模', '真实素材'], promptZh:'姿势动作：蹲姿，侧面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 蹲姿, 侧面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'蹲姿', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'侧面', poseNo:'B19-30', groupId:'pose-蹲姿', depthImage:'/assets/pose-b19-30-depth.webp', apply: patch(c => { c.action.posture = '蹲姿'; }) },
  { id:'pose-b19-31', category:'姿势动作', name:'蹲姿姿势 · 背面视角', image:'/assets/pose-b19-31.webp', tags:['姿势动作', '蹲姿', '背面', '白模', '真实素材'], promptZh:'姿势动作：蹲姿，背面视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 蹲姿, 背面 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'蹲姿', subcategory:'全身单人·标准', system:'全身单人·标准', angle:'背面', poseNo:'B19-31', groupId:'pose-蹲姿', depthImage:'/assets/pose-b19-31-depth.webp', apply: patch(c => { c.action.posture = '蹲姿'; }) },
  { id:'pose-b19-32', category:'姿势动作', name:'蹲姿姿势 · 俯视视角', image:'/assets/pose-b19-32.webp', tags:['姿势动作', '蹲姿', '俯视', '白模', '真实素材'], promptZh:'姿势动作：蹲姿，俯视视角，素体白模参考，肢体比例自然', promptEn:'pose reference: 蹲姿, 俯视 view, featureless white mannequin', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'蹲姿', subcategory:'上半身单人', system:'上半身单人', angle:'俯视', poseNo:'B19-32', groupId:'pose-蹲姿', depthImage:'/assets/pose-b19-32-depth.webp', apply: patch(c => { c.action.posture = '蹲姿'; }) },
  { id:'costume-b19-33', category:'服装', name:'姜黄旗袍', image:'/assets/costume-b19-33.webp', tags:['服装', '民国', '旗袍', '丝绸', '姜黄', '真实素材'], promptZh:'服装：姜黄丝绸旗袍，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: turmeric yellow silk qipao cheongsam, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'旗袍', material:'丝绸', color:'姜黄', era:'民国' }; }) },
  { id:'costume-b19-34', category:'服装', name:'靛蓝旗袍', image:'/assets/costume-b19-34.webp', tags:['服装', '民国', '旗袍', '丝绸', '靛蓝', '真实素材'], promptZh:'服装：靛蓝丝绸旗袍，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: indigo silk qipao cheongsam, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'旗袍', material:'丝绸', color:'靛蓝', era:'民国' }; }) },
  { id:'costume-b19-35', category:'服装', name:'玄黑旗袍', image:'/assets/costume-b19-35.webp', tags:['服装', '民国', '旗袍', '刺绣锦缎', '玄黑', '真实素材'], promptZh:'服装：玄黑刺绣锦缎旗袍，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mystic black embroidered brocade qipao cheongsam, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'旗袍', material:'刺绣锦缎', color:'玄黑', era:'民国' }; }) },
  { id:'costume-b19-36', category:'服装', name:'月白旗袍', image:'/assets/costume-b19-36.webp', tags:['服装', '民国', '旗袍', '丝绸', '月白', '真实素材'], promptZh:'服装：月白丝绸旗袍，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: moon white silk qipao cheongsam, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'旗袍', material:'丝绸', color:'月白', era:'民国' }; }) },
  { id:'costume-b19-37', category:'服装', name:'藏青中山装', image:'/assets/costume-b19-37.webp', tags:['服装', '民国', '中山装', '羊毛', '藏青', '真实素材'], promptZh:'服装：藏青羊毛中山装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: navy blue wool zhongshan suit, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'藏青', era:'民国' }; }) },
  { id:'costume-b19-38', category:'服装', name:'墨绿中山装', image:'/assets/costume-b19-38.webp', tags:['服装', '民国', '中山装', '羊毛', '墨绿', '真实素材'], promptZh:'服装：墨绿羊毛中山装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: deep ink green wool zhongshan suit, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'墨绿', era:'民国' }; }) },
  { id:'costume-b19-39', category:'服装', name:'香槟金中山装', image:'/assets/costume-b19-39.webp', tags:['服装', '民国', '中山装', '棉麻', '香槟金', '真实素材'], promptZh:'服装：香槟金棉麻中山装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: champagne gold cotton-linen zhongshan suit, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'香槟金', era:'民国' }; }) },
  { id:'costume-b19-40', category:'服装', name:'雾灰中山装', image:'/assets/costume-b19-40.webp', tags:['服装', '民国', '中山装', '羊毛', '雾灰', '真实素材'], promptZh:'服装：雾灰羊毛中山装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mist grey wool zhongshan suit, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'雾灰', era:'民国' }; }) },
  { id:'costume-b19-41', category:'服装', name:'酒红中山装', image:'/assets/costume-b19-41.webp', tags:['服装', '民国', '中山装', '羊毛', '酒红', '真实素材'], promptZh:'服装：酒红羊毛中山装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: wine red wool zhongshan suit, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'酒红', era:'民国' }; }) },
  { id:'costume-b19-42', category:'服装', name:'天青长衫', image:'/assets/costume-b19-42.webp', tags:['服装', '民国', '长衫', '棉麻', '天青', '真实素材'], promptZh:'服装：天青棉麻长衫，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: celadon blue cotton-linen long changshan robe, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'天青', era:'民国' }; }) },
  { id:'costume-b19-43', category:'服装', name:'藕粉长衫', image:'/assets/costume-b19-43.webp', tags:['服装', '民国', '长衫', '棉麻', '藕粉', '真实素材'], promptZh:'服装：藕粉棉麻长衫，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: lotus pink cotton-linen long changshan robe, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'藕粉', era:'民国' }; }) },
  { id:'costume-b19-44', category:'服装', name:'姜黄长衫', image:'/assets/costume-b19-44.webp', tags:['服装', '民国', '长衫', '丝绸', '姜黄', '真实素材'], promptZh:'服装：姜黄丝绸长衫，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: turmeric yellow silk long changshan robe, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'丝绸', color:'姜黄', era:'民国' }; }) },
  { id:'costume-b19-45', category:'服装', name:'靛蓝长衫', image:'/assets/costume-b19-45.webp', tags:['服装', '民国', '长衫', '棉麻', '靛蓝', '真实素材'], promptZh:'服装：靛蓝棉麻长衫，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: indigo cotton-linen long changshan robe, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'靛蓝', era:'民国' }; }) },
  { id:'costume-b19-46', category:'服装', name:'玄黑长衫', image:'/assets/costume-b19-46.webp', tags:['服装', '民国', '长衫', '棉麻', '玄黑', '真实素材'], promptZh:'服装：玄黑棉麻长衫，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mystic black cotton-linen long changshan robe, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'玄黑', era:'民国' }; }) },
  { id:'costume-b19-47', category:'服装', name:'正红军阀装', image:'/assets/costume-b19-47.webp', tags:['服装', '民国', '军阀装', '羊毛', '正红', '真实素材'], promptZh:'服装：正红羊毛军阀装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: vermilion red wool warlord-era military uniform, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'正红', era:'民国' }; }) },
  { id:'costume-b19-48', category:'服装', name:'月白军阀装', image:'/assets/costume-b19-48.webp', tags:['服装', '民国', '军阀装', '羊毛', '月白', '真实素材'], promptZh:'服装：月白羊毛军阀装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: moon white wool warlord-era military uniform, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'月白', era:'民国' }; }) },
  { id:'costume-b19-49', category:'服装', name:'藏青军阀装', image:'/assets/costume-b19-49.webp', tags:['服装', '民国', '军阀装', '皮革', '藏青', '真实素材'], promptZh:'服装：藏青皮革军阀装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: navy blue leather warlord-era military uniform, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'皮革', color:'藏青', era:'民国' }; }) },
  { id:'costume-b19-50', category:'服装', name:'墨绿军阀装', image:'/assets/costume-b19-50.webp', tags:['服装', '民国', '军阀装', '羊毛', '墨绿', '真实素材'], promptZh:'服装：墨绿羊毛军阀装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: deep ink green wool warlord-era military uniform, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'墨绿', era:'民国' }; }) },
  { id:'costume-b19-51', category:'服装', name:'香槟金军阀装', image:'/assets/costume-b19-51.webp', tags:['服装', '民国', '军阀装', '羊毛', '香槟金', '真实素材'], promptZh:'服装：香槟金羊毛军阀装，民国风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: champagne gold wool warlord-era military uniform, Republican-era China (1910s-1940s) style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'羊毛', color:'香槟金', era:'民国' }; }) },
  { id:'costume-b19-52', category:'服装', name:'雾灰汉服', image:'/assets/costume-b19-52.webp', tags:['服装', '古代', '汉服', '刺绣锦缎', '雾灰', '真实素材'], promptZh:'服装：雾灰刺绣锦缎汉服，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mist grey embroidered brocade hanfu robe, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'汉服', material:'刺绣锦缎', color:'雾灰', era:'古代' }; }) },
  { id:'costume-b19-53', category:'服装', name:'酒红汉服', image:'/assets/costume-b19-53.webp', tags:['服装', '古代', '汉服', '刺绣锦缎', '酒红', '真实素材'], promptZh:'服装：酒红刺绣锦缎汉服，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: wine red embroidered brocade hanfu robe, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'汉服', material:'刺绣锦缎', color:'酒红', era:'古代' }; }) },
  { id:'costume-b19-54', category:'服装', name:'天青汉服', image:'/assets/costume-b19-54.webp', tags:['服装', '古代', '汉服', '雪纺', '天青', '真实素材'], promptZh:'服装：天青雪纺汉服，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: celadon blue chiffon hanfu robe, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'汉服', material:'雪纺', color:'天青', era:'古代' }; }) },
  { id:'costume-b19-55', category:'服装', name:'藕粉汉服', image:'/assets/costume-b19-55.webp', tags:['服装', '古代', '汉服', '刺绣锦缎', '藕粉', '真实素材'], promptZh:'服装：藕粉刺绣锦缎汉服，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: lotus pink embroidered brocade hanfu robe, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'汉服', material:'刺绣锦缎', color:'藕粉', era:'古代' }; }) },
  { id:'costume-b19-56', category:'服装', name:'姜黄汉服', image:'/assets/costume-b19-56.webp', tags:['服装', '古代', '汉服', '刺绣锦缎', '姜黄', '真实素材'], promptZh:'服装：姜黄刺绣锦缎汉服，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: turmeric yellow embroidered brocade hanfu robe, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'汉服', material:'刺绣锦缎', color:'姜黄', era:'古代' }; }) },
  { id:'costume-b19-57', category:'服装', name:'靛蓝古装劲装', image:'/assets/costume-b19-57.webp', tags:['服装', '古代', '古装劲装', '棉麻', '靛蓝', '真实素材'], promptZh:'服装：靛蓝棉麻古装劲装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: indigo cotton-linen ancient martial-arts outfit, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'靛蓝', era:'古代' }; }) },
  { id:'costume-b19-58', category:'服装', name:'玄黑古装劲装', image:'/assets/costume-b19-58.webp', tags:['服装', '古代', '古装劲装', '棉麻', '玄黑', '真实素材'], promptZh:'服装：玄黑棉麻古装劲装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mystic black cotton-linen ancient martial-arts outfit, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'玄黑', era:'古代' }; }) },
  { id:'costume-b19-59', category:'服装', name:'正红古装劲装', image:'/assets/costume-b19-59.webp', tags:['服装', '古代', '古装劲装', '皮革', '正红', '真实素材'], promptZh:'服装：正红皮革古装劲装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: vermilion red leather ancient martial-arts outfit, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'皮革', color:'正红', era:'古代' }; }) },
  { id:'costume-b19-60', category:'服装', name:'月白古装劲装', image:'/assets/costume-b19-60.webp', tags:['服装', '古代', '古装劲装', '棉麻', '月白', '真实素材'], promptZh:'服装：月白棉麻古装劲装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: moon white cotton-linen ancient martial-arts outfit, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'月白', era:'古代' }; }) },
  { id:'costume-b19-61', category:'服装', name:'藏青古装劲装', image:'/assets/costume-b19-61.webp', tags:['服装', '古代', '古装劲装', '棉麻', '藏青', '真实素材'], promptZh:'服装：藏青棉麻古装劲装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: navy blue cotton-linen ancient martial-arts outfit, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'整套穿搭', material:'棉麻', color:'藏青', era:'古代' }; }) },
  { id:'costume-b19-62', category:'服装', name:'墨绿宫装', image:'/assets/costume-b19-62.webp', tags:['服装', '古代', '宫装', '刺绣锦缎', '墨绿', '真实素材'], promptZh:'服装：墨绿刺绣锦缎宫装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: deep ink green embroidered brocade imperial palace gown, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'宫装', material:'刺绣锦缎', color:'墨绿', era:'古代' }; }) },
  { id:'costume-b19-63', category:'服装', name:'香槟金宫装', image:'/assets/costume-b19-63.webp', tags:['服装', '古代', '宫装', '刺绣锦缎', '香槟金', '真实素材'], promptZh:'服装：香槟金刺绣锦缎宫装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: champagne gold embroidered brocade imperial palace gown, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'宫装', material:'刺绣锦缎', color:'香槟金', era:'古代' }; }) },
  { id:'costume-b19-64', category:'服装', name:'雾灰宫装', image:'/assets/costume-b19-64.webp', tags:['服装', '古代', '宫装', '丝绸', '雾灰', '真实素材'], promptZh:'服装：雾灰丝绸宫装，古代风格，剪裁合体、面料纹理真实、褶皱自然', promptEn:'outfit: mist grey silk imperial palace gown, ancient Chinese style, tailored fit, realistic fabric texture and folds', colors:['#e8e4da','#c9a45c','#7a7f8a'], taxonomyCategory:'中国历代', subcategory:'中国历代', season:'中国历代', apply: patch(c => { c.costume = { outfit:'宫装', material:'丝绸', color:'雾灰', era:'古代' }; }) },
];

export const SEED_ASSETS: Asset[] = (() => {
  const all = [
  ...NEW_CARD_ASSETS,
  ...BATCH2_ASSETS,
  ...batch3Assets,
  ...batch4Assets,
  ...batch5Assets,
  ...batch6Assets,
  ...batch7Assets,
  ...batch8Assets,
  ...batch9Assets,
  ...batch10Assets,
  ...batch11Assets,
  ...batch12Assets,
  ...batch13Assets,
  ...batch14Assets,
  ...batch15Assets,
  ...batch16Assets,
  ...batch17Assets,
  ...batch18Assets,
  ...batch19Assets,
  ...expansion2Assets(),
  ...cardAssets,
  ...bodyAssets,
  ...hairAssets,
  ...makeupAssets,
  ...costumeAssets,
  ...poseAssets,
  ...expressionAssets,
  ...voiceAssets,
  ...accessoryAssets,
  ...styleAssets,
  ...expansionAssets(),
].map((a, i) => enrichAsset({ ...a, image: a.image || realImage(a) }, i));
  // 去重：同库+同名+同分类合并，真实图优先（先出现的真实图保留，后到重复丢弃；
  // 若先到无图后到有图则替换）。角色卡另按基名去重（真实卡与色卡同名合并）。
  const byKey = new Map<string, number>();
  const out: Asset[] = [];
  for (const a of all) {
    const key = a.category === '角色卡'
      ? `character|${a.name.split(' · ')[0].trim()}`
      : `${a.library}|${a.name.trim()}|${a.taxonomyCategory || a.category}`;
    const prev = byKey.get(key);
    if (prev === undefined) { byKey.set(key, out.length); out.push(a); }
    else if (!out[prev].image && a.image) out[prev] = a;
  }
  return out;
})();
