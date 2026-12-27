import type { Character } from './types';
import { PRESETS } from './data';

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
      c.persona = s.persona; c.tags = [...s.tags]; c.example = false;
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
const REAL_RULES: [AssetCategory, string[], string][] = [
  ['发型', ['大波浪'], '/assets/hair-waves.webp'],
  ['发型', ['高马尾'], '/assets/hair-ponytail.webp'],
  ['发型', ['丸子头'], '/assets/hair-lowbun.webp'],
  ['发型', ['手推波纹'], '/assets/hair-fingerwave.webp'],
  ['发型', ['波波头', '短发'], '/assets/hair-bob.webp'],
  ['发型', ['编发', '双马尾'], '/assets/hair-braids.webp'],
  ['发型', ['银白'], '/assets/hair-silver.webp'],
  ['发型', ['盘发'], '/assets/hair-updo.webp'],
  ['服装', ['旗袍'], '/assets/costume-qipao.webp'],
  ['服装', ['汉服', '襦裙', '宫装'], '/assets/costume-hanfu.webp'],
  ['服装', ['西装套装', '职业套裙'], '/assets/costume-suit.webp'],
  ['服装', ['机能服', '赛博装', '机甲战衣'], '/assets/costume-techwear.webp'],
  ['服装', ['晚礼服'], '/assets/costume-gown.webp'],
  ['服装', ['卫衣街头', '牛仔套装'], '/assets/costume-street.webp'],
  ['服装', ['铠甲', '飞鱼服'], '/assets/costume-armor.webp'],
  ['服装', ['连衣裙', '精灵长裙'], '/assets/costume-lolita.webp'],
  ['表情', ['中性'], '/assets/face-neutral.webp'],
  ['表情', ['微笑'], '/assets/face-smile.webp'],
  ['表情', ['冷漠'], '/assets/face-cold.webp'],
  ['表情', ['愤怒'], '/assets/face-anger.webp'],
  ['表情', ['悲伤', '委屈'], '/assets/face-tears.webp'],
  ['表情', ['惊讶', '恐惧'], '/assets/face-surprise.webp'],
  ['妆容', ['烟熏'], '/assets/face-smoky.webp'],
  ['妆容', ['复古红唇'], '/assets/face-redlip.webp'],
  ['角色卡', ['汉服', '古装', '江湖', '仙侠'], '/assets/threeview-hanfu.webp'],
];
function realImage(a: Asset): string | undefined {
  const hay = a.name + ' ' + a.tags.join(' ');
  for (const [cat, keys, img] of REAL_RULES)
    if (a.category === cat && keys.some(k => hay.includes(k))) return img;
  return undefined;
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

export const SEED_ASSETS: Asset[] = [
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
].map(a => ({ ...a, image: realImage(a) }));
