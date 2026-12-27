# AI演员定妆工作室 — 产品规格与数据设计（MVP）

> 独立新产品规格。定位：专业级 AI 角色生成器。用户一句话描述人设，本地规则引擎（无 LLM 依赖）自动配齐全套定妆，用户逐层微调，最终导出可复用的「角色包」。
>
> 全套定妆共 **七层**：①本体 ②发型 ③妆容 ④服装 ⑤表演（表情 + 动作）⑥声音 ⑦人格。
> 本文档只定义数据模型、规则引擎、预置角色与提示词编译，不含 UI 与生成服务实现。

---

## 1. Character 数据模型

### 1.1 设计原则

1. **参数化优先**：每一层都是结构化字段（枚举 / 滑杆 / 短文本 / 标签数组），不是一段自由文本。提示词由字段确定性编译（见第 4 节），同一角色每次编译结果一致。
2. **本体可锁定**：本体层是角色身份锚点，锁定后下游（发型/妆容/服装/表演/声音/人格）可任意换装微调，本体不漂移（见 1.6）。
3. **草稿与成品分离**：编辑态用 `CharacterDraft`（深层可选），完整度达到门槛后才可导出为 `Character` 成品包。
4. **滑杆统一 0–100 整数**，编译时按区间映射为形容词（见 4.1），避免把裸数字塞给生成模型。
5. **时代标签贯穿各层**：发型、妆容、服装都带 `eraTag`，层间匹配检查以此为核心（见 1.5）。

### 1.2 基础类型与枚举

```ts
/** 滑杆：0–100 整数。UI 渲染为 slider，编译时映射为程度形容词 */
export type Slider = number;

/** 十六进制颜色，如 "#8B1E2D" */
export type HexColor = string;

/** 时代标签：层间匹配检查的核心字段 */
export type EraTag = 'ancient' | 'republican' | 'modern' | 'future' | 'timeless';
// ancient=古代/古装  republican=民国  modern=现代  future=未来/科幻  timeless=无时代特征

export type Genre =
  | 'republican'   // 民国
  | 'ancient'      // 古装（历史/古偶）
  | 'wuxia'        // 江湖武侠
  | 'palace'       // 宫廷
  | 'urban'        // 现代都市
  | 'workplace'    // 职场
  | 'campus'       // 校园
  | 'sciFi'        // 科幻
  | 'crime'        // 悬疑刑侦
  | 'fantasy';     // 西幻/奇幻

export type GenderPresentation = 'female' | 'male' | 'androgynous';
export type AgeGroup = 'youth' | 'youngAdult' | 'mature' | 'elder';
// youth=18–24  youngAdult=25–39  mature=40–59  elder=60+（由 apparentAge 派生，不单独编辑）
```

### 1.3 七层字段定义

#### 层 1：本体 BodyLayer（身份锚点，可锁定）

| 字段 | 类型 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| `genderPresentation` | `GenderPresentation` | female / male / androgynous | 性别呈现 |
| `apparentAge` | `number` | 18–70 整数 | 视觉年龄（MVP 只做成年角色） |
| `heightCm` | `number` | 145–200 | 身高 |
| `skinTone` | 枚举 | porcelain 白皙 / fair 自然白 / warmBeige 暖米 / tan 小麦 / deep 深肤 | 肤色 |
| `faceShape` | 枚举 | oval 鹅蛋 / round 圆润 / square 方正 / heart 心形 / diamond 菱形 / long 长形 | 脸型 |
| `eyeShape` | 枚举 | almond 杏眼 / phoenix 凤眼 / round 圆眼 / narrow 细长 / deepSet 深邃 / droopy 下垂眼 | 眼型 |
| `eyeColor` | 枚举 | black / darkBrown / brown / amber / grey / blue / green | 瞳色 |
| `browShape` | 枚举 | willow 柳叶 / sword 剑眉 / flat 平眉 / arched 弯眉 / thick 浓眉 | 眉形（本体骨相，妆容层只改浓淡） |
| `noseShape` | 枚举 | straight 高挺直鼻 / soft 柔和 / upturned 微翘 / aquiline 鹰钩 | 鼻型 |
| `lipShape` | 枚举 | full 饱满 / thin 薄唇 / cupid 唇峰明显 / natural 自然 | 唇形 |
| `jawline` | 枚举 | soft 柔和 / defined 清晰 / sharp 锋利 | 下颌线 |
| `bodyType` | 枚举 | slim 纤细 / balanced 匀称 / athletic 运动 / curvy 丰腴 / sturdy 壮实 | 体型 |
| `build` | `Slider` | 0 纤弱 – 100 强壮 | 体格强度 |
| `shoulderWidth` | `Slider` | 0 窄肩 – 100 宽肩 | 肩宽 |
| `distinctiveFeatures` | `string[]` | 0–4 条短语 | 辨识特征，如「左眼下泪痣」「右眉尾小疤」；一致性锚点来源 |

#### 层 2：发型 HairLayer

| 字段 | 类型 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| `style` | 枚举 | longStraight 长直 / longWavy 大波浪 / bob 齐肩短发 / pixie 精灵短发 / ponytail 高马尾 / lowPonytail 低马尾 / bun 盘发 / halfUp 半扎发 / ancientUpdo 古装发髻 / topknot 束发 / slickedBack 背头 / undercut 铲青 / buzz 寸头 / curly 卷发 / braided 编发 | 发型 |
| `length` | 枚举 | bald / veryShort / short / medium / long / waistLength 及腰 | 长度 |
| `color` | 枚举 | black / darkBrown / brown / chestnut 栗色 / blonde / platinum 铂金 / greyWhite 灰白 / red / blue / pink / gradient 渐变 | 发色 |
| `texture` | 枚举 | straight / wavy / curly / coarse 粗硬 / silky 柔顺 | 发质 |
| `parting` | 枚举 | center 中分 / side 侧分 / none 无分缝 | 分缝 |
| `bangs` | 枚举 | none / air 空气刘海 / straight 齐刘海 / curtain 八字刘海 / sideSwept 斜刘海 | 刘海 |
| `volume` | `Slider` | 0 贴头皮 – 100 蓬松 | 蓬松度 |
| `neatness` | `Slider` | 0 凌乱随性 – 100 一丝不苟 | 整洁度 |
| `accessories` | `string[]` | 0–4 条 | 发饰，如「玉簪」「珍珠发夹」 |
| `eraTag` | `EraTag` | 见 1.2 | 由 style 自动推导，可手动覆盖 |

#### 层 3：妆容 MakeupLayer

| 字段 | 类型 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| `style` | 枚举 | none 素颜 / natural 伪素颜 / office 通勤妆 / glamorous 明艳妆 / smoky 烟熏妆 / retro 复古妆 / ancientStyle 古风妆 / stage 舞台妆 / cyber 赛博妆 / wounded 战损妆 | 妆容风格 |
| `intensity` | `Slider` | 0 无妆感 – 100 浓妆 | 妆感强度 |
| `baseFinish` | 枚举 | matte 哑光 / dewy 水光 / satin 缎面 | 底妆质感 |
| `eyeshadowColor` | `string` | 颜色词或 HexColor | 眼影色 |
| `eyeliner` | 枚举 | none / subtle 内眼线 / winged 上挑 / dramatic 夸张 | 眼线 |
| `blush` | 枚举 | none / soft 淡淡 / peach 蜜桃 / rose 玫瑰 / sunburn 晒伤感 | 腮红 |
| `lipColor` | `string` | 颜色词或 HexColor | 唇色 |
| `lipFinish` | 枚举 | matte / glossy 镜面 / satin / stained 咬唇 | 唇妆质感 |
| `browIntensity` | `Slider` | 0 淡眉 – 100 浓眉 | 眉毛浓淡（形状在本体层） |
| `contour` | `Slider` | 0 无修容 – 100 立体修容 | 修容强度 |
| `specialMarks` | `string[]` | 0–4 条 | 特殊妆效，如「额间花钿」「眼下亮片」 |
| `eraTag` | `EraTag` | 见 1.2 | 由 style 推导 |

#### 层 4：服装 CostumeLayer

| 字段 | 类型 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| `archetype` | `string` | 短语 | 服装原型，如「改良旗袍」「三件套西装」「束袖劲装」 |
| `eraTag` | `EraTag` | 见 1.2 | 时代标签 |
| `silhouette` | 枚举 | fitted 修身 / tailored 剪裁合体 / flowing 飘逸 / oversized 宽松 / structured 硬朗廓形 | 廓形 |
| `primaryColor` | `HexColor` | — | 主色 |
| `secondaryColor` | `HexColor` | — | 辅色 |
| `accentColor` | `HexColor` | — | 点缀色 |
| `fabric` | `string` | 短语 | 面料，如「真丝缎面」「粗花呢」「哑光皮革」 |
| `pattern` | 枚举 | solid 纯色 / stripe 条纹 / plaid 格纹 / floral 花卉 / embroidery 刺绣 / geometric 几何 / none | 纹样 |
| `formality` | `Slider` | 0 日常休闲 – 100 盛装礼服 | 正式度 |
| `wearCondition` | 枚举 | pristine 崭新 / livedIn 有生活感 / worn 磨损 / battleDamaged 战损 | 新旧状态 |
| `accessories` | `string[]` | 0–6 条 | 配饰，如「珍珠耳钉」「机械腕表」 |
| `footwear` | `string` | 短语 | 鞋履 |
| `signatureProp` | `string?` | 短语 | 标志性道具，如「折扇」「长剑」「钢笔」 |

#### 层 5：表演 PerformanceLayer（表情 + 动作）

| 字段 | 类型 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| `baselineExpression` | 枚举 | calm 平静 / gentle 温和 / stern 冷峻 / cheerful 明朗 / melancholic 忧郁 / confident 自信 / mysterious 神秘 / playful 俏皮 | 基线表情（无台词时的默认脸） |
| `expressionSet` | `Expression[]` | 见下，3–8 个 | 表情库：该角色可用的表情清单 |
| `gazeStyle` | 枚举 | direct 直视 / soft 柔和注视 / sharp 锐利 / averted 回避 / playful 灵动 | 眼神风格 |
| `posture` | 枚举 | upright 挺拔 / relaxed 松弛 / elegant 优雅 / imposing 威严 / slouched 佝偻随意 | 姿态 |
| `gestureStyle` | 枚举 | restrained 克制 / expressive 丰富 / elegant 优雅 / decisive 干脆 / nervous 紧张小动作 | 手势风格 |
| `movementTempo` | `Slider` | 0 缓慢 – 100 疾风骤雨 | 动作节奏 |
| `energy` | `Slider` | 0 内敛 – 100 外放 | 能量外放度 |
| `microExpression` | `Slider` | 0 面无表情 – 100 微表情丰富 | 微表情幅度 |
| `signatureAction` | `string` | 短语 | 标志性动作，如「指尖轻叩桌面」「转身时衣袂翻飞」 |
| `actionRepertoire` | `string[]` | 3–8 条 | 动作库：可直接用于视频提示词的动作短语 |

```ts
export type Expression =
  | 'neutral' | 'smile' | 'laugh' | 'anger' | 'sorrow' | 'surprise'
  | 'contempt' | 'tenderness' | 'determination' | 'fear' | 'shyness' | 'cunning';
```

#### 层 6：声音 VoiceLayer

| 字段 | 类型 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| `language` | 枚举 | zh 普通话 / zhDialect 方言（备注）/ en 英语 / ja 日语 | 语言 |
| `accent` | `string` | 短语 | 口音，如「标准普通话」「带一点吴语腔」 |
| `voiceType` | 枚举 | youthfulYoung 青年音 / mature 成熟音 / magnetic 磁性低音 / bright 清亮 / soft 柔和 / husky 沙哑 / authoritative 威严 / sweet 甜美 | 声线类型 |
| `pitch` | `Slider` | 0 低沉 – 100 高亢 | 音高 |
| `speed` | `Slider` | 0 缓慢 – 100 语速快 | 语速 |
| `resonance` | `Slider` | 0 轻薄 – 100 胸腔共鸣强 | 共鸣 |
| `breathiness` | `Slider` | 0 干净 – 100 气声明显 | 气声 |
| `timbreTags` | `string[]` | 2–5 个 | 音色标签，如「清冷」「颗粒感」 |
| `emotionBaseline` | 枚举 | calm / warm / cold / passionate / melancholic / playful | 情绪基线 |
| `deliveryStyle` | `string` | 短语 | 台词风格，如「短句、停顿多、句尾下沉」 |
| `sampleLine` | `string` | 一句台词 | 试听台词，导出角色包时随包附带 |

#### 层 7：人格 PersonalityLayer

| 字段 | 类型 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| `archetype` | `string` | 短语 | 人格原型，如「外冷内热的守护者」 |
| `coreTraits` | `string[]` | 3–6 个 | 核心特质词 |
| `warmth` | `Slider` | 0 冷漠疏离 – 100 热情亲和 | 亲和度 |
| `dominance` | `Slider` | 0 顺从 – 100 强势主导 | 主导性 |
| `rationality` | `Slider` | 0 感性冲动 – 100 理性克制 | 理性度 |
| `openness` | `Slider` | 0 保守内敛 – 100 开放好奇 | 开放度 |
| `riskAppetite` | `Slider` | 0 谨慎 – 100 冒险 | 风险偏好 |
| `values` | `string[]` | 2–4 条 | 价值观，如「忠诚」「自由」 |
| `motivation` | `string` | 一句话 | 核心动机 |
| `flaw` | `string` | 一句话 | 人格缺陷（让角色立体） |
| `speechStyle` | `string` | 短语 | 说话方式，如「惜字如金」「爱用反问」 |
| `relationshipStance` | `string` | 短语 | 待人姿态，如「对下属严厉、对家人柔软」 |
| `backstoryHook` | `string` | 一句话 | 背景钩子（不展开全传，只留钩子） |

### 1.4 Character 完整类型

```ts
export interface BodyLayer {
  genderPresentation: GenderPresentation;
  apparentAge: number;            // 18–70
  heightCm: number;               // 145–200
  skinTone: 'porcelain' | 'fair' | 'warmBeige' | 'tan' | 'deep';
  faceShape: 'oval' | 'round' | 'square' | 'heart' | 'diamond' | 'long';
  eyeShape: 'almond' | 'phoenix' | 'round' | 'narrow' | 'deepSet' | 'droopy';
  eyeColor: 'black' | 'darkBrown' | 'brown' | 'amber' | 'grey' | 'blue' | 'green';
  browShape: 'willow' | 'sword' | 'flat' | 'arched' | 'thick';
  noseShape: 'straight' | 'soft' | 'upturned' | 'aquiline';
  lipShape: 'full' | 'thin' | 'cupid' | 'natural';
  jawline: 'soft' | 'defined' | 'sharp';
  bodyType: 'slim' | 'balanced' | 'athletic' | 'curvy' | 'sturdy';
  build: Slider;
  shoulderWidth: Slider;
  distinctiveFeatures: string[];  // 0–4
}

export interface HairLayer {
  style: 'longStraight' | 'longWavy' | 'bob' | 'pixie' | 'ponytail' | 'lowPonytail'
       | 'bun' | 'halfUp' | 'ancientUpdo' | 'topknot' | 'slickedBack' | 'undercut'
       | 'buzz' | 'curly' | 'braided';
  length: 'bald' | 'veryShort' | 'short' | 'medium' | 'long' | 'waistLength';
  color: 'black' | 'darkBrown' | 'brown' | 'chestnut' | 'blonde' | 'platinum'
       | 'greyWhite' | 'red' | 'blue' | 'pink' | 'gradient';
  texture: 'straight' | 'wavy' | 'curly' | 'coarse' | 'silky';
  parting: 'center' | 'side' | 'none';
  bangs: 'none' | 'air' | 'straight' | 'curtain' | 'sideSwept';
  volume: Slider;
  neatness: Slider;
  accessories: string[];          // 0–4
  eraTag: EraTag;
}

export interface MakeupLayer {
  style: 'none' | 'natural' | 'office' | 'glamorous' | 'smoky' | 'retro'
       | 'ancientStyle' | 'stage' | 'cyber' | 'wounded';
  intensity: Slider;
  baseFinish: 'matte' | 'dewy' | 'satin';
  eyeshadowColor: string;
  eyeliner: 'none' | 'subtle' | 'winged' | 'dramatic';
  blush: 'none' | 'soft' | 'peach' | 'rose' | 'sunburn';
  lipColor: string;
  lipFinish: 'matte' | 'glossy' | 'satin' | 'stained';
  browIntensity: Slider;
  contour: Slider;
  specialMarks: string[];         // 0–4
  eraTag: EraTag;
}

export interface CostumeLayer {
  archetype: string;
  eraTag: EraTag;
  silhouette: 'fitted' | 'tailored' | 'flowing' | 'oversized' | 'structured';
  primaryColor: HexColor;
  secondaryColor: HexColor;
  accentColor: HexColor;
  fabric: string;
  pattern: 'solid' | 'stripe' | 'plaid' | 'floral' | 'embroidery' | 'geometric' | 'none';
  formality: Slider;
  wearCondition: 'pristine' | 'livedIn' | 'worn' | 'battleDamaged';
  accessories: string[];          // 0–6
  footwear: string;
  signatureProp?: string;
}

export interface PerformanceLayer {
  baselineExpression: 'calm' | 'gentle' | 'stern' | 'cheerful'
                    | 'melancholic' | 'confident' | 'mysterious' | 'playful';
  expressionSet: Expression[];    // 3–8
  gazeStyle: 'direct' | 'soft' | 'sharp' | 'averted' | 'playful';
  posture: 'upright' | 'relaxed' | 'elegant' | 'imposing' | 'slouched';
  gestureStyle: 'restrained' | 'expressive' | 'elegant' | 'decisive' | 'nervous';
  movementTempo: Slider;
  energy: Slider;
  microExpression: Slider;
  signatureAction: string;
  actionRepertoire: string[];     // 3–8
}

export interface VoiceLayer {
  language: 'zh' | 'zhDialect' | 'en' | 'ja';
  accent: string;
  voiceType: 'youthfulYoung' | 'mature' | 'magnetic' | 'bright'
           | 'soft' | 'husky' | 'authoritative' | 'sweet';
  pitch: Slider;
  speed: Slider;
  resonance: Slider;
  breathiness: Slider;
  timbreTags: string[];           // 2–5
  emotionBaseline: 'calm' | 'warm' | 'cold' | 'passionate' | 'melancholic' | 'playful';
  deliveryStyle: string;
  sampleLine: string;
}

export interface PersonalityLayer {
  archetype: string;
  coreTraits: string[];           // 3–6
  warmth: Slider;
  dominance: Slider;
  rationality: Slider;
  openness: Slider;
  riskAppetite: Slider;
  values: string[];               // 2–4
  motivation: string;
  flaw: string;
  speechStyle: string;
  relationshipStance: string;
  backstoryHook: string;
}

export interface BodyLock {
  locked: boolean;
  lockedAt?: string;              // ISO 时间
  lockVersion: number;            // 每次重新锁定 +1，初始 0
  snapshot?: BodyLayer;           // 锁定时的本体快照（深拷贝）
  snapshotHash?: string;          // 快照的规范化 JSON 哈希，用于漂移检测
}

export interface Character {
  id: string;
  schemaVersion: 1;
  name: string;
  tagline: string;                // 一句话人设，如「白天是歌女，夜里是情报员」
  genre: Genre;
  occupation: string;
  temperamentTags: string[];      // 气质标签，如 ['冷艳', '果决']
  sourcePrompt?: string;          // 用户原始一句话输入（规则引擎配齐时记录）
  layers: {
    body: BodyLayer;
    hair: HairLayer;
    makeup: MakeupLayer;
    costume: CostumeLayer;
    performance: PerformanceLayer;
    voice: VoiceLayer;
    personality: PersonalityLayer;
  };
  anchors: string[];              // 3–5 个一致性锚点词，跨层提炼，生成时必带
  taboos: string[];               // 禁忌清单，如「不要现代配饰」
  lock: BodyLock;
  assets: {                       // 生成产物（MVP 可为空，导出时随包）
    sheetImageUrl?: string;       // 定妆设定图
    portraitUrl?: string;         // 头像特写
    voiceSampleUrl?: string;      // 试听音频
    motionPreviewUrl?: string;    // 动作预览视频
  };
  meta: {
    createdAt: string;
    updatedAt: string;
    version: number;              // 每次保存 +1
    completeness: number;         // 0–100，缓存的完整度评分（见 1.5）
    touchedFields: string[];      // 用户/引擎显式设定过的字段路径，如 'layers.hair.style'
  };
}

/** 编辑态草稿：所有字段可选，完整度按 touchedFields 与非空值计算 */
export type DeepPartial<T> = T extends object
  ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T;
export type CharacterDraft = DeepPartial<Character>;
```

### 1.5 完整度评分算法

**目标**：给用户一个可信的「这个角色配齐了没有」信号，并作为导出/锁定门槛。评分只看「字段是否被显式设定且有效」，不评判审美。

**层权重**（合计 100）：

| 层 | 权重 | 理由 |
|---|---|---|
| 本体 | 20 | 身份锚点，缺了无法生成 |
| 发型 | 10 | |
| 妆容 | 10 | |
| 服装 | 15 | 定妆视觉主体 |
| 表演 | 15 | 决定视频可用性 |
| 声音 | 15 | 决定配音可用性 |
| 人格 | 15 | 决定台词/剧情可用性 |

**单层得分** = 该层「已填字段数 / 该层应填字段数」× 层权重。

字段「已填」判定：
- 枚举/数字/字符串：值非空且在 `meta.touchedFields` 中（区分「引擎/用户显式设定」与「UI 默认值占位」；滑杆默认值 50 若未被触碰不算已填）。
- 数组：达到最小条数（见各层表注，如 `expressionSet ≥ 3`、`coreTraits ≥ 3`、`timbreTags ≥ 2`）；`distinctiveFeatures`、`accessories`、`specialMarks` 为加分项不计入应填数。
- 可选字段（`signatureProp`）不计入应填数。

**加分与扣分**（在层分之上，封顶 100、下限 0）：
- `anchors` 达到 3–5 个：+3；`taboos` 非空：+2；`tagline` 非空：+2；`sampleLine` 非空：+3（已计入声音层时不重复——实现时 sampleLine 只算加分不算应填）。
- 每条 `error` 级匹配冲突（见 1.6）：−5；每条 `warn` 级：−2。冲突扣分上限 −15。

```ts
const LAYER_WEIGHTS = {
  body: 20, hair: 10, makeup: 10, costume: 15,
  performance: 15, voice: 15, personality: 15,
} as const;

// 每层应填字段清单（与 1.3 表格一一对应，数组字段附最小条数）
const REQUIRED: Record<keyof typeof LAYER_WEIGHTS, { field: string; minItems?: number }[]> = {
  body: ['genderPresentation','apparentAge','heightCm','skinTone','faceShape','eyeShape',
         'eyeColor','browShape','noseShape','lipShape','jawline','bodyType','build','shoulderWidth']
         .map(field => ({ field })),
  hair: ['style','length','color','texture','parting','bangs','volume','neatness','eraTag']
         .map(field => ({ field })),
  makeup: ['style','intensity','baseFinish','eyeshadowColor','eyeliner','blush',
           'lipColor','lipFinish','browIntensity','contour','eraTag'].map(field => ({ field })),
  costume: ['archetype','eraTag','silhouette','primaryColor','secondaryColor','accentColor',
            'fabric','pattern','formality','wearCondition','footwear'].map(field => ({ field })),
  performance: [{field:'baselineExpression'},{field:'expressionSet',minItems:3},
                {field:'gazeStyle'},{field:'posture'},{field:'gestureStyle'},
                {field:'movementTempo'},{field:'energy'},{field:'microExpression'},
                {field:'signatureAction'},{field:'actionRepertoire',minItems:3}],
  voice: [{field:'language'},{field:'accent'},{field:'voiceType'},{field:'pitch'},
          {field:'speed'},{field:'resonance'},{field:'breathiness'},
          {field:'timbreTags',minItems:2},{field:'emotionBaseline'},{field:'deliveryStyle'}],
  personality: [{field:'archetype'},{field:'coreTraits',minItems:3},{field:'warmth'},
                {field:'dominance'},{field:'rationality'},{field:'openness'},
                {field:'riskAppetite'},{field:'values',minItems:2},{field:'motivation'},
                {field:'flaw'},{field:'speechStyle'},{field:'relationshipStance'},
                {field:'backstoryHook'}],
};

export function completenessScore(draft: CharacterDraft): number {
  const touched = new Set(draft.meta?.touchedFields ?? []);
  let score = 0;
  for (const [layer, weight] of Object.entries(LAYER_WEIGHTS)) {
    const reqs = REQUIRED[layer as keyof typeof LAYER_WEIGHTS];
    const layerObj = (draft.layers as any)?.[layer] ?? {};
    let filled = 0;
    for (const { field, minItems } of reqs) {
      const v = layerObj[field];
      const isTouched = touched.has(`layers.${layer}.${field}`);
      const ok = minItems
        ? Array.isArray(v) && v.length >= minItems
        : isTouched && v !== undefined && v !== '' && v !== null;
      if (ok) filled++;
    }
    score += (filled / reqs.length) * weight;
  }
  // 加分
  if ((draft.anchors?.length ?? 0) >= 3) score += 3;
  if ((draft.taboos?.length ?? 0) > 0) score += 2;
  if (draft.tagline) score += 2;
  if (draft.layers?.voice?.sampleLine) score += 3;
  // 冲突扣分（checkMatches 见 1.6）
  const issues = checkMatches(draft);
  const penalty = Math.min(15,
    issues.filter(i => i.severity === 'error').length * 5 +
    issues.filter(i => i.severity === 'warn').length * 2);
  return Math.max(0, Math.min(100, Math.round(score - penalty)));
}
```

**门槛定义**：

| 分数 | 状态 | 允许操作 |
|---|---|---|
| < 40 | 草稿 | 仅编辑 |
| 40–69 | 可预览 | 可生成预览图/试听（提示未配齐项） |
| 70–89 | 可用 | 可导出角色包（标注未满项） |
| ≥ 90 且本体层满分、无 error 冲突 | 定妆完成 | 可锁定本体、可导出「正式角色包」 |

### 1.6 层间匹配检查规则

每条规则输出 `{ id, severity: 'error'|'warn'|'info', layers: string[], message, suggestion }`。`error` 阻断锁定与正式导出；`warn` 只提示并扣分；`info` 为风格建议。规则引擎配齐后自动跑一遍，`warn` 以下可自动修复的直接修复并记录。

| # | 规则 | 触发条件 | 级别 | 提示 / 建议 |
|---|---|---|---|---|
| R1 | 古装配现代发型 | `costume.eraTag='ancient'` 且 `hair.eraTag='modern'`（如古装 + 空气刘海/铲青） | warn | 「古装造型配了现代发型」→ 建议改发髻/束发/半扎发 |
| R2 | 现代装配古装发髻 | `costume.eraTag='modern'` 且 `hair.style='ancientUpdo'` | warn | 除非是汉服日常/舞台设定，建议改盘发或半扎发 |
| R3 | 时代三层不一致 | hair/makeup/costume 三个 eraTag 两两不同且均非 timeless | error | 「发型/妆容/服装时代互相冲突」→ 以服装 eraTag 为准对齐另两层 |
| R4 | 民国妆发错位 | `genre='republican'` 且 `makeup.style='cyber'` 或 `hair.color ∈ {blue,pink,gradient}` | warn | 民国题材出现赛博妆/彩色发，建议复古妆 + 黑/深棕发 |
| R5 | 浓妆配素颜人设 | `makeup.intensity > 75` 且人格含「清纯/朴素」或 `genre='campus'` | warn | 校园/清纯人设浓妆违和，建议 intensity ≤ 40、伪素颜 |
| R6 | 年龄与职业不符 | `apparentAge < 25` 且职业含「总裁/董事长/教授/将军」；或 `apparentAge > 55` 且职业含「实习生/学生」 | warn | 视觉年龄与职业资历不匹配，建议调整年龄或职业 |
| R7 | 声线与年龄/性别不符 | `voiceType='sweet'` 且 `apparentAge > 45`；或 `pitch > 80` 且 `genderPresentation='male'` 且 `voiceType='magnetic'` | warn | 声线与本体形象矛盾，试听会出戏 |
| R8 | 表情与人格矛盾 | `baselineExpression='cheerful'` 且 `warmth < 25`；或 `baselineExpression='stern'` 且 `warmth > 80` 且含「甜美」 | info | 基线表情与人格亲和度反差大，确认是否为有意反差萌 |
| R9 | 服装正式度与场景职业矛盾 | `formality > 85` 且职业含「侠客/农民/工人」；或 `formality < 20` 且职业含「总裁/贵妃/皇帝」 | warn | 盛装/日常与身份不符 |
| R10 | 战损状态不一致 | `costume.wearCondition='battleDamaged'` 且 `makeup.style ∉ {wounded, natural, none}` 且 `hair.neatness > 80` | info | 衣服战损但妆发一丝不苟，建议妆容加战损、发型凌乱度下调 neatness |
| R11 | 瞳色发色与题材冲突 | `genre ∈ {ancient, palace, republican}` 且 `eyeColor ∈ {blue, green}` 且无「异域/混血」标签 | info | 古代/民国题材蓝绿瞳需有设定支撑，否则建议深棕/黑色 |
| R12 | 动作库与体型/年龄矛盾 | `actionRepertoire` 含「腾空/飞檐/后空翻」且 `build < 30` 且 `bodyType='slim'` 且职业非武者 | info | 高难动作与体格不匹配，视频生成易崩 |
| R13 | 道具与时代冲突 | `signatureProp` 含「手机/手枪/电脑」且 `costume.eraTag='ancient'`；或含「长剑/折扇」且 `genre='sciFi'` 且无「复古」标签 | warn | 道具穿越，建议换同题材道具 |
| R14 | 语速与人格矛盾 | `voice.speed > 85` 且人格含「沉稳/威严/惜字如金」；或 `speed < 20` 且含「活泼/话痨」 | info | 语速与人格标签矛盾 |

```ts
export interface MatchIssue {
  id: string;                       // 'R1' … 'R14'
  severity: 'error' | 'warn' | 'info';
  layers: string[];                 // 涉及层，如 ['hair', 'costume']
  message: string;
  suggestion: string;
}
export declare function checkMatches(draft: CharacterDraft): MatchIssue[];
```

### 1.7 锁定本体逻辑

**目的**：角色「定妆」后换装、换妆、换场景都不换脸。锁定的是本体层全部字段（含辨识特征）。

1. **锁定前置条件**：完整度 ≥ 90、本体层字段全满、无 `error` 级冲突。未满足时 UI 列出缺项，不允许强行锁定。
2. **锁定动作**：深拷贝当前 `layers.body` 写入 `lock.snapshot`，计算规范化 JSON（键排序后序列化）的哈希写入 `lock.snapshotHash`，`lockVersion + 1`，记录 `lockedAt`。
3. **锁定后可改**：发型、妆容、服装、表演、声音、人格全部可改；每次改动只让对应资产过期（如改服装 → `sheetImageUrl` 标记 stale 需重生成），本体资产（头像特写）不过期。
4. **锁定后不可改**：本体层字段在 UI 置灰；任何程序化写入（规则引擎重新配齐、导入角色包覆盖）必须先校验：若新 body 与 snapshot 哈希不一致，拒绝写入并提示「本体已锁定」。
5. **生成时注入**：所有生图/视频提示词编译时，本体段落只读 snapshot（而非当前编辑态 body），保证生成结果与锁定形象一致；`anchors` 中源自本体的锚点词（如泪痣）强制保留。
6. **解锁**：需二次确认；解锁后 `locked=false`，保留 snapshot 供对比；再次锁定生成新 `lockVersion`，旧版本资产全部标记 stale。解锁不删除历史，导出包中记录 `lockVersion` 以便追溯。
7. **漂移检测**：导入/同步角色包时比对 `snapshotHash`；哈希不一致但 `lockVersion` 相同视为数据损坏或篡改，拒绝导入并报错。

---

## 2. 本地规则引擎：一句话人设解析

### 2.1 处理流水线

```
输入一句话
  → ① 关键词扫描（最长匹配优先，词库见 2.2–2.5；支持否定词「不要/别/非」前缀翻转）
  → ② 结构化简报 ParsedBrief { genre, gender, age, occupation, temperamentTags, explicitHints, confidence }
  → ③ 分层配齐：按优先级叠加默认值
       显式命中（用户明说的） > 职业规则 > 气质规则 > 题材默认 > 性别/年龄默认 > 全局默认
  → ④ 层间匹配检查（1.6）→ 自动修复 warn 级可修复项 → 重新评分
  → ⑤ 生成 anchors（本体辨识特征 + 发型 + 服装原型提炼 3–5 个）与 tagline 草稿
  → 输出 CharacterDraft（全部字段写入 touchedFields）+ 解析报告（命中了什么、默认了什么）
```

设计要点：
- **纯本地、确定性**：同一输入永远同一输出；无网络、无 LLM。词库为静态表，可热更新。
- **置信度**：每类信息（题材/性别/年龄/职业/气质）单独计分。题材未命中时默认 `urban` 并在报告中标注「题材为默认推断」；性别未命中时默认 `female` 并标注。
- **冲突解决**：同类多命中取最长词、再取出现顺序靠前者；跨类冲突（如「古装女总裁」题材古装、职业总裁）保留两者并触发 R6/R9 类检查提示用户。
- **年龄解析**：正则提取「(\d{2})岁」；无数字时由年龄词映射（少女→20、青年→26、中年→42、老者→65 等），再无则按职业默认年龄。

```ts
export interface ParsedBrief {
  genre: Genre;
  gender: GenderPresentation;
  apparentAge: number;
  occupation: string;
  temperamentTags: string[];
  explicitHints: string[];        // 命中的原文词，如 ['旗袍', '冷艳']
  confidence: Record<'genre'|'gender'|'age'|'occupation'|'temperament', number>; // 0–1
  defaultsApplied: string[];      // 哪些是默认推断，供 UI 标注
}
export declare function parseBrief(input: string): ParsedBrief;
export declare function assembleCharacter(brief: ParsedBrief): CharacterDraft;
```

### 2.2 题材词库与默认配齐（10 类）

每类给出：触发词 → 七层默认值要点（未列字段走性别/年龄默认）。

| 题材 | 触发词（示例） | 发型默认 | 妆容默认 | 服装默认 | 表演/声音/人格默认 |
|---|---|---|---|---|---|
| 民国 republican | 民国、旗袍、军阀、上海滩、租界、洋行、舞厅、特工（民国语境） | 手推波纹/盘发，黑发，珍珠发夹 | retro 复古妆，红唇，细眉，intensity 65 | 改良旗袍/长衫/中山装，eraTag=republican，formality 60 | 姿态优雅克制；声线成熟、语速中慢；人格含蓄隐忍 |
| 古装 ancient | 古装、古代、汉服、唐装、宋制、明制、书生、小姐 | ancientUpdo 发髻/束发，黑长发，玉簪 | ancientStyle 古风妆，咬唇，花钿可选，intensity 45 | 交领襦裙/直裰长衫，刺绣纹样，eraTag=ancient | 举止端方；语速慢、用词文雅；人格重礼守序 |
| 江湖 wuxia | 江湖、侠客、女侠、剑客、门派、武林、镖师、刺客 | 高马尾/束发，碎发垂落，neatness 45 | natural/wounded，intensity 30 | 束袖劲装，皮革腰封，长剑道具，wearCondition=livedIn | 动作 tempo 80、energy 75；声线清亮有力；人格快意恩仇 |
| 宫廷 palace | 宫廷、贵妃、皇后、皇帝、太子、王爷、后宫、朝堂 | 高髻/冠冕，金步摇，neatness 95 | glamorous/ancientStyle，intensity 75，唇色正红 | 华服礼服，刺绣，formality 95，配饰多 | 姿态 imposing/elegant，gesture 克制；声线威严、语速慢；dominance 85 |
| 现代都市 urban | 都市、现代、白领、咖啡馆、公寓、网红、主播 | 大波浪/齐肩短发，自然发色 | office/natural，intensity 45 | 通勤/休闲装，formality 45 | 表演自然；声线清亮；人格开放 |
| 职场 workplace | 职场、总裁、律师、医生、总监、创业、投行、秘书 | 背头/低马尾/盘发，neatness 90 | office，intensity 50，哑光底妆 | 西装套装/衬衫西裤，formality 80，腕表 | 姿态挺拔、gesture 干脆；语速中快、句尾下沉；rationality 80 |
| 校园 campus | 校园、学生、学霸、校花、校草、社团、学长、学姐 | 高马尾/清爽短发，空气刘海可选 | natural 伪素颜，intensity 25 | 校服/卫衣牛仔，formality 15 | energy 80、表情明朗；声线青年音、语速快；openness 85 |
| 科幻 sciFi | 科幻、机甲、星舰、未来、赛博、仿生人、宇航员、末日 | 铲青/银白短发/利落马尾，可彩色发 | cyber 或 none，intensity 40，眼线 winged | 机能服/制服，几何纹样，eraTag=future，金属配饰 | 动作精准克制；声线冷静、共鸣低；rationality 90 |
| 悬疑刑侦 crime | 刑警、侦探、法医、悬疑、凶案、卧底、检察官 | 利落短发/低马尾，neatness 70 | natural/none，intensity 20 | 风衣/夹克，wearCondition=livedIn，formality 40 | gaze sharp，微表情克制；声线低沉；人格敏锐多疑 |
| 西幻奇幻 fantasy | 精灵、骑士、魔法师、龙、王国、巫师、冒险者 | 长卷发/编发，可金/银发 | glamorous/natural，intensity 50 | 长袍/铠甲/斗篷，刺绣，eraTag=timeless | 姿态优雅；声线柔和带共鸣；人格理想主义 |

### 2.3 性别 / 年龄关键词映射

| 类别 | 关键词 | 映射 |
|---|---|---|
| 女性 | 女、她、姑娘、小姐、姐姐、妹妹、女王、女侠、贵妃、校花、学姐、女主 | gender=female；本体默认：脸型 oval、心形；肩宽 35；妆容按题材 |
| 男性 | 男、他、先生、少爷、哥哥、弟弟、总裁（无性别词时默认男）、侠客、校草、学长、男主 | gender=male；本体默认：下颌 defined/sharp，肩宽 70；妆容 style=none 或 natural、intensity ≤ 20（舞台/古装题材除外） |
| 中性 | 中性、雌雄莫辨、无性别、少年感（女） | gender=androgynous；脸型 oval、jawline defined，发型 bob/pixie |
| 年龄数字 | 「28岁」等 | apparentAge 直接取值（钳制 18–70） |
| 年龄词 | 少女/少年→20；青年→26；轻熟→32；中年→42；大叔→45；老者/老太太→65；奶奶/爷爷→68 | apparentAge；联动：年龄 ≥40 时发色可加 greyWhite 选项、妆容 intensity 上限下调、声线切 mature |
| 身高词 | 高挑→女 172/男 185；娇小→155；魁梧→男 188 且 build 85；纤细→build 25 | heightCm / build |

### 2.4 气质关键词 → 七层参数映射（节选核心表）

| 气质词 | 本体 | 发型/妆容 | 服装 | 表演 | 声音 | 人格滑杆 |
|---|---|---|---|---|---|---|
| 冷艳 / 高冷 | 凤眼、jawline sharp | 黑长直或盘发；妆 intensity 70、红唇、眼线 winged | 深色、修身、formality +15 | baseline stern，gaze sharp，gesture restrained，energy 35 | pitch 40，语速 40，emotion cold，timbre 含「清冷」 | warmth 25，dominance 70，rationality 75 |
| 温润 / 温柔 | 杏眼、jawline soft | 棕色长卷发/低马尾；伪素颜，腮红 soft | 浅色、flowing、针织/棉麻 | baseline gentle，gaze soft，energy 45 | pitch 55，breathiness 40，emotion warm | warmth 85，dominance 35 |
| 霸道 / 强势 | 深邃眼、剑眉 | 背头/大波浪，neatness 90；妆 intensity 65 | 深色西装/修身，formality 85 | posture imposing，gaze direct，gesture decisive | pitch 35，resonance 80，语速 45 | dominance 92，warmth 35，riskAppetite 70 |
| 活泼 / 元气 | 圆眼、圆脸倾向 | 高马尾、空气刘海；腮红 peach，唇色粉 | 亮色、oversized，formality 20 | baseline cheerful，energy 90，tempo 80，microExpression 85 | pitch 75，语速 75，emotion playful | warmth 85，openness 90 |
| 忧郁 / 清冷破碎 | 下垂眼、肤色 porcelain | 黑长直、碎发；妆 intensity 30、唇色淡 | 素色、宽松、wearCondition livedIn | baseline melancholic，gaze averted，energy 25 | pitch 45，breathiness 60，语速 35 | warmth 40，openness 35，rationality 60 |
| 狡黠 / 腹黑 | 凤眼、唇峰明显 | 侧分、neatness 80；眼线 winged | 深色点缀亮色配饰 | baseline mysterious，expressionSet 含 cunning，microExpression 70 | 语速 55，句尾上扬，timbre 含「带笑意」 | rationality 85，dominance 65，warmth 45 |
| 沉稳 / 可靠 | 方脸倾向、浓眉 | 短发/低马尾，neatness 85；妆 intensity 30 | 中性色、tailored，formality 65 | posture upright，gesture restrained，tempo 40 | pitch 40，resonance 70，语速 40 | rationality 85，riskAppetite 30，warmth 60 |
| 热血 / 少年气 | 圆眼、眉形 thick | 碎发短发/高马尾，neatness 40 | 运动/劲装，formality 25 | energy 95，tempo 85，baseline cheerful/confident | pitch 65，语速 80，emotion passionate | openness 85，riskAppetite 80 |
| 甜美 / 软萌 | 圆眼、心形脸 | 双马尾/卷发、齐刘海；腮红 rose，镜面唇 | 粉色系、flowing，formality 30 | baseline playful，gesture expressive | pitch 80，voiceType sweet，breathiness 50 | warmth 90，dominance 25 |
| 威严 / 帝王 | 深邃眼、剑眉、jawline sharp | 冠冕/背头，neatness 98 | 华服/深色正装，formality 98 | posture imposing，gesture restrained，tempo 30 | pitch 30，resonance 90，语速 35，voiceType authoritative | dominance 95，warmth 30，rationality 80 |

### 2.5 职业关键词 → 参数映射（节选）

| 职业词 | 默认年龄 | 服装原型 | 标志道具 | 表演/声音要点 | 人格要点 |
|---|---|---|---|---|---|
| 特工/间谍 | 28 | 贴身便于行动的装束（按题材） | 耳机/小刀/密信 | gaze sharp，动作 tempo 75，声线压低 | rationality 85，flaw「难以信任他人」 |
| 总裁/董事长 | 35 | 三件套西装 | 钢笔/腕表 | posture imposing，语速慢、短句 | dominance 90，motivation「守住家业」 |
| 女侠/剑客 | 24 | 束袖劲装 | 长剑 | tempo 85，signatureAction 含拔剑 | riskAppetite 75，values 含「侠义」 |
| 律师 | 32 | 西装套装 | 公文包/法典 | gesture decisive，语速中快、逻辑词多 | rationality 92 |
| 医生 | 34 | 白大褂/手术服 | 听诊器 | gesture restrained，声线平稳 | warmth 70，rationality 85 |
| 机甲驾驶员 | 26 | 机能驾驶服 | 头盔/神经接口 | 动作精准，声线冷静 | riskAppetite 80 |
| 学生/学霸 | 20 | 校服/卫衣 | 书包/眼镜 | energy 75 | openness 85 |
| 歌手/偶像 | 24 | 舞台装 | 麦克风/耳返 | energy 90，妆 intensity 80 | openness 90 |
| 贵妃/皇后 | 28 | 华服 | 金步摇/团扇 | posture elegant，语速慢 | dominance 80，flaw「多疑」 |
| 刑警/侦探 | 33 | 风衣夹克 | 证件/手电 | gaze sharp，微表情克制 | rationality 88，flaw「执念过深」 |

### 2.6 示例：一句话 → 完整配齐结果

#### 示例 1
**输入**：「26岁科幻女机甲驾驶员，冷静果决，银白短发」
**解析**：genre=sciFi，gender=female，age=26，occupation=机甲驾驶员，气质=[冷静→沉稳规则，果决→dominance+]，显式发型=银白短发。

| 层 | 配齐结果 |
|---|---|
| 本体 | female，26岁，172cm，肤色 fair，脸型 oval，杏眼深棕，剑眉，鼻 straight，唇 natural，jawline defined，体型 athletic，build 65，肩宽 55，特征「左颧骨一道浅疤」 |
| 发型 | pixie 精灵短发，veryShort，platinum 铂金银白，直发，侧分，无刘海，volume 45，neatness 80，eraTag=future |
| 妆容 | cyber，intensity 35，哑光，眼影灰蓝，眼线 winged，腮红 none，唇色裸粉哑光，eraTag=future |
| 服装 | 机能驾驶服，eraTag=future，structured，深空灰+信号橙，哑光机能面料，geometric，formality 55，livedIn，配饰「神经接口颈环」，靴子，道具「驾驶头盔」 |
| 表演 | baseline calm，表情库[neutral, determination, anger, surprise]，gaze sharp，posture upright，gesture decisive，tempo 70，energy 55，micro 40，标志动作「抬手校准全息界面」，动作库[跃入驾驶舱，侧身翻滚，持枪警戒，抬头望向星舰] |
| 声音 | 普通话，voiceType bright，pitch 50，speed 55，resonance 45，breathiness 15，音色[清冷，干脆]，emotion calm，台词风格「短句、指令式」，试听「所有系统上线，跟我冲。」 |
| 人格 | 原型「把恐惧压进操作手册的人」，特质[冷静，果决，责任感强，嘴硬]，warmth 45，dominance 75，rationality 90，openness 55，risk 80，价值观[使命，战友]，动机「守住最后一条防线」，缺陷「不肯求援」，说话「指令式短句」，姿态「对战友护短、对上级顶撞」，钩子「三年前那次撤退她是唯一生还者」 |
| 锚点/禁忌 | anchors=[银白精灵短发，左颧骨浅疤，深空灰驾驶服，信号橙点缀]；taboos=[不要长发，不要裙装，不要粉色妆] |

#### 示例 2
**输入**：「温润如玉的校园男学霸，戴眼镜，笑起来很治愈」
**解析**：genre=campus，gender=male，age=默认20，occupation=学生，气质=[温润]，显式配饰=眼镜。

| 层 | 配齐结果 |
|---|---|
| 本体 | male，20岁，178cm，肤色 fair，脸型 oval，杏眼深棕，平眉，鼻 soft，唇 natural，jawline soft，体型 balanced，build 45，肩宽 55，特征「笑时左脸酒窝」 |
| 发型 | 清爽短发（curly 微卷），short，深棕，微卷，侧分，八字刘海，volume 55，neatness 65，eraTag=modern |
| 妆容 | none，intensity 5，水光底妆（仅提气色），唇色自然，eraTag=modern |
| 服装 | 白衬衫+针织开衫，eraTag=modern，oversized，米白+浅蓝，棉质，solid，formality 25，pristine，配饰「细框眼镜，帆布包」，白球鞋，道具「一本翻旧的笔记本」 |
| 表演 | baseline gentle，表情库[smile, laugh, shyness, surprise, tenderness]，gaze soft，posture relaxed，gesture expressive，tempo 55，energy 60，micro 75，标志动作「推眼镜后低头笑」，动作库[抱书小跑，回头挥手，趴桌写题，递出热饮] |
| 声音 | 普通话，voiceType youthfulYoung，pitch 55，speed 60，resonance 40，breathiness 35，音色[清润，带笑意]，emotion warm，台词风格「语速适中、句尾上扬」，试听「这道题我讲给你听，别急。」 |
| 人格 | 原型「人形暖手宝」，特质[温和，耐心，好奇心强，不擅拒绝]，warmth 90，dominance 35，rationality 70，openness 85，risk 35，价值观[善意，求知]，动机「想让身边的人都好过一点」，缺陷「把自己的事永远排最后」，说话「轻声细语、爱用『没关系』」，姿态「对谁都好、唯独对自己苛刻」，钩子「他休学过一年，没人知道为什么」 |
| 锚点/禁忌 | anchors=[细框眼镜，左脸酒窝，米白开衫，微卷深棕发]；taboos=[不要背头，不要深色正装] |

#### 示例 3
**输入**：「35岁职场女律师，强势干练，说话一针见血」
**解析**：genre=workplace，gender=female，age=35，occupation=律师，气质=[强势→霸道规则，干练→neatness+]。

| 层 | 配齐结果 |
|---|---|
| 本体 | female，35岁，168cm，肤色 fair，脸型 diamond，凤眼深棕，剑眉，鼻 straight，唇 thin，jawline sharp，体型 slim，build 50，肩宽 50，特征「右耳一颗小痣」 |
| 发型 | bob 齐肩短发，medium，darkBrown，直发，侧分，无刘海，volume 50，neatness 95，eraTag=modern |
| 妆容 | office，intensity 55，哑光，眼影大地色，眼线 subtle，腮红 soft，唇色豆沙红哑光，contour 60，eraTag=modern |
| 服装 | 藏青西装套装，eraTag=modern，tailored，藏青+白+金，精纺羊毛，solid，formality 85，pristine，配饰「珍珠耳钉，机械腕表」，尖头高跟鞋，道具「黑色公文包」 |
| 表演 | baseline confident，表情库[neutral, contempt, determination, smile, anger]，gaze direct，posture upright，gesture decisive，tempo 60，energy 65，micro 45，标志动作「合上文件夹，抬眼看人」，动作库[快步穿过走廊，敲桌强调，抱臂而立，转身离开] |
| 声音 | 普通话，voiceType mature，pitch 45，speed 65，resonance 65，breathiness 10，音色[清亮，有穿透力]，emotion calm，台词风格「短句、重音在关键词、停顿施压」，试听「证据呢？没有证据，就不要下结论。」 |
| 人格 | 原型「法庭上的猎手」，特质[强势，逻辑严密，护短，不服输]，warmth 40，dominance 88，rationality 92，openness 55，risk 60，价值观[公正，专业]，动机「让每一个委托人不被冤枉」，缺陷「赢了官司输了生活」，说话「一针见血、爱用反问」，姿态「对对手毫不留情、对助理严厉但护短」，钩子「她曾亲手把恩师送上被告席」 |
| 锚点/禁忌 | anchors=[齐肩侧分短发，藏青西装，珍珠耳钉，右耳小痣]；taboos=[不要波浪长发，不要甜美妆] |

---

## 3. 预置示例角色（可直接转代码常量）

三个预置角色：民国女特工 / 现代男总裁 / 古装女侠。字段与第 1 节类型一一对应，`touchedFields` 在常量中留空，导入/初始化时由工具函数按全部字段路径展开填充（预置角色视为全字段已设定）。

```ts
export const PRESET_CHARACTERS: Character[] = [
  {
    id: 'preset-republican-agent',
    schemaVersion: 1,
    name: '沈曼青',
    tagline: '白天是百乐门歌女，夜里是情报员',
    genre: 'republican',
    occupation: '特工',
    temperamentTags: ['冷艳', '果决'],
    sourcePrompt: '28岁民国女特工，冷艳果决，旗袍红唇',
    layers: {
      body: {
        genderPresentation: 'female', apparentAge: 28, heightCm: 168,
        skinTone: 'porcelain', faceShape: 'oval', eyeShape: 'phoenix',
        eyeColor: 'darkBrown', browShape: 'willow', noseShape: 'straight',
        lipShape: 'full', jawline: 'defined', bodyType: 'curvy',
        build: 55, shoulderWidth: 42,
        distinctiveFeatures: ['左眼下泪痣'],
      },
      hair: {
        style: 'bun', length: 'long', color: 'black', texture: 'wavy',
        parting: 'side', bangs: 'none', volume: 60, neatness: 85,
        accessories: ['珍珠发簪'], eraTag: 'republican',
      },
      makeup: {
        style: 'retro', intensity: 70, baseFinish: 'satin',
        eyeshadowColor: '棕金', eyeliner: 'winged', blush: 'rose',
        lipColor: '#A31621', lipFinish: 'satin', browIntensity: 60,
        contour: 55, specialMarks: [], eraTag: 'republican',
      },
      costume: {
        archetype: '改良旗袍', eraTag: 'republican', silhouette: 'fitted',
        primaryColor: '#5E1224', secondaryColor: '#1A1A1A', accentColor: '#C9A227',
        fabric: '真丝缎面', pattern: 'embroidery', formality: 65,
        wearCondition: 'pristine',
        accessories: ['珍珠耳钉', '翡翠手镯', '手包'],
        footwear: '黑色细高跟鞋', signatureProp: '藏有密信的折扇',
      },
      performance: {
        baselineExpression: 'mysterious',
        expressionSet: ['neutral', 'smile', 'cunning', 'determination', 'sorrow'],
        gazeStyle: 'sharp', posture: 'elegant', gestureStyle: 'restrained',
        movementTempo: 55, energy: 45, microExpression: 65,
        signatureAction: '指尖轻叩桌面，抬眼看人',
        actionRepertoire: ['摇曳生姿地走过舞池', '侧身避开追踪', '从手包抽出密信', '回眸一笑转身离去'],
      },
      voice: {
        language: 'zh', accent: '带一点吴语腔的普通话', voiceType: 'mature',
        pitch: 42, speed: 42, resonance: 55, breathiness: 35,
        timbreTags: ['清冷', '带笑意', '颗粒感'],
        emotionBaseline: 'cold',
        deliveryStyle: '语速慢、停顿多、句尾下沉，笑里藏刀',
        sampleLine: '先生这杯酒，我可不敢随便喝。',
      },
      personality: {
        archetype: '把真心藏进旗袍盘扣里的人',
        coreTraits: ['冷艳', '果决', '隐忍', '重情'],
        warmth: 35, dominance: 72, rationality: 85, openness: 45, riskAppetite: 78,
        values: ['忠诚', '家国'],
        motivation: '把情报送出去，活着看到天亮',
        flaw: '谁都不信，包括想救她的人',
        speechStyle: '惜字如金，爱用反问',
        relationshipStance: '对敌人笑里藏刀，对同志以命相护',
        backstoryHook: '她的上线三年前失联，她至今在等一句暗号',
      },
    },
    anchors: ['左眼下泪痣', '酒红刺绣旗袍', '复古红唇', '珍珠发簪盘发'],
    taboos: ['不要现代配饰', '不要空气刘海', '不要甜美妆'],
    lock: { locked: false, lockVersion: 0 },
    assets: {},
    meta: {
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
      version: 1, completeness: 100, touchedFields: [],
    },
  },
  {
    id: 'preset-modern-ceo',
    schemaVersion: 1,
    name: '陆则明',
    tagline: '会议室里不讲情面，回家给女儿扎辫子',
    genre: 'workplace',
    occupation: '总裁',
    temperamentTags: ['霸道', '沉稳'],
    sourcePrompt: '38岁现代男总裁，霸道沉稳，西装革履',
    layers: {
      body: {
        genderPresentation: 'male', apparentAge: 38, heightCm: 186,
        skinTone: 'fair', faceShape: 'square', eyeShape: 'deepSet',
        eyeColor: 'darkBrown', browShape: 'sword', noseShape: 'straight',
        lipShape: 'thin', jawline: 'sharp', bodyType: 'athletic',
        build: 72, shoulderWidth: 78,
        distinctiveFeatures: ['右眉尾一道浅疤'],
      },
      hair: {
        style: 'slickedBack', length: 'short', color: 'black', texture: 'coarse',
        parting: 'side', bangs: 'none', volume: 40, neatness: 95,
        accessories: [], eraTag: 'modern',
      },
      makeup: {
        style: 'none', intensity: 8, baseFinish: 'matte',
        eyeshadowColor: '无', eyeliner: 'none', blush: 'none',
        lipColor: '自然唇色', lipFinish: 'matte', browIntensity: 70,
        contour: 20, specialMarks: [], eraTag: 'modern',
      },
      costume: {
        archetype: '三件套西装', eraTag: 'modern', silhouette: 'tailored',
        primaryColor: '#1F2A44', secondaryColor: '#F5F5F5', accentColor: '#8A6D3B',
        fabric: '精纺羊毛', pattern: 'solid', formality: 90,
        wearCondition: 'pristine',
        accessories: ['机械腕表', '袖扣', '领带夹'],
        footwear: '黑色牛津鞋', signatureProp: '一支用了十年的钢笔',
      },
      performance: {
        baselineExpression: 'stern',
        expressionSet: ['neutral', 'contempt', 'determination', 'tenderness', 'anger'],
        gazeStyle: 'direct', posture: 'imposing', gestureStyle: 'decisive',
        movementTempo: 42, energy: 50, microExpression: 38,
        signatureAction: '指尖轻敲桌面后抬眼',
        actionRepertoire: ['快步穿过办公区', '站在落地窗前俯瞰城市', '单手扣上西装纽扣', '俯身为女儿系鞋带'],
      },
      voice: {
        language: 'zh', accent: '标准普通话', voiceType: 'magnetic',
        pitch: 32, speed: 40, resonance: 85, breathiness: 8,
        timbreTags: ['低沉', '磁性', '不容置疑'],
        emotionBaseline: 'calm',
        deliveryStyle: '短句、语速慢、重音落在结论上',
        sampleLine: '方案重做，明早九点，我要看到结果。',
      },
      personality: {
        archetype: '外冷内热的守护者',
        coreTraits: ['强势', '沉稳', '护短', '自律'],
        warmth: 42, dominance: 92, rationality: 88, openness: 40, riskAppetite: 65,
        values: ['责任', '家人'],
        motivation: '守住父亲留下的公司，也守住女儿的童年',
        flaw: '什么都自己扛，从不说累',
        speechStyle: '惜字如金，只说结论',
        relationshipStance: '对下属严厉，对女儿毫无原则',
        backstoryHook: '他办公桌抽屉里锁着一封没寄出的信',
      },
    },
    anchors: ['右眉尾浅疤', '藏青三件套西装', '大背头', '机械腕表'],
    taboos: ['不要休闲装', '不要彩色发', '不要夸张表情'],
    lock: { locked: false, lockVersion: 0 },
    assets: {},
    meta: {
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
      version: 1, completeness: 100, touchedFields: [],
    },
  },
  {
    id: 'preset-wuxia-swordswoman',
    schemaVersion: 1,
    name: '苏晚晴',
    tagline: '剑比话快，心比剑软',
    genre: 'wuxia',
    occupation: '女侠',
    temperamentTags: ['热血', '飒爽'],
    sourcePrompt: '24岁古装女侠，热血飒爽，白衣长剑',
    layers: {
      body: {
        genderPresentation: 'female', apparentAge: 24, heightCm: 170,
        skinTone: 'fair', faceShape: 'oval', eyeShape: 'almond',
        eyeColor: 'black', browShape: 'sword', noseShape: 'straight',
        lipShape: 'natural', jawline: 'defined', bodyType: 'athletic',
        build: 62, shoulderWidth: 52,
        distinctiveFeatures: ['左手腕一道旧剑伤'],
      },
      hair: {
        style: 'ponytail', length: 'waistLength', color: 'black', texture: 'silky',
        parting: 'center', bangs: 'none', volume: 55, neatness: 48,
        accessories: ['红绳发带'], eraTag: 'ancient',
      },
      makeup: {
        style: 'natural', intensity: 28, baseFinish: 'matte',
        eyeshadowColor: '浅棕', eyeliner: 'subtle', blush: 'soft',
        lipColor: '#B5524C', lipFinish: 'stained', browIntensity: 65,
        contour: 25, specialMarks: [], eraTag: 'ancient',
      },
      costume: {
        archetype: '束袖劲装', eraTag: 'ancient', silhouette: 'fitted',
        primaryColor: '#F2EFE9', secondaryColor: '#3E5C50', accentColor: '#A31621',
        fabric: '棉麻混纺', pattern: 'embroidery', formality: 30,
        wearCondition: 'livedIn',
        accessories: ['皮革腰封', '护腕', '玉佩'],
        footwear: '黑色布靴', signatureProp: '三尺青锋长剑',
      },
      performance: {
        baselineExpression: 'confident',
        expressionSet: ['determination', 'smile', 'anger', 'surprise', 'tenderness'],
        gazeStyle: 'direct', posture: 'upright', gestureStyle: 'decisive',
        movementTempo: 85, energy: 82, microExpression: 55,
        signatureAction: '拇指推剑出鞘三寸，目光如电',
        actionRepertoire: ['飞身跃上屋檐', '拔剑横扫', '策马扬鞭', '抱拳行礼'],
      },
      voice: {
        language: 'zh', accent: '标准普通话', voiceType: 'bright',
        pitch: 58, speed: 62, resonance: 50, breathiness: 12,
        timbreTags: ['清亮', '有力', '少年气'],
        emotionBaseline: 'passionate',
        deliveryStyle: '语速偏快、字字铿锵，笑声爽朗',
        sampleLine: '路见不平，拔刀相助——这事我管定了！',
      },
      personality: {
        archetype: '快意恩仇的江湖客',
        coreTraits: ['热血', '飒爽', '重义', '嘴硬心软'],
        warmth: 68, dominance: 70, rationality: 55, openness: 78, riskAppetite: 85,
        values: ['侠义', '自由'],
        motivation: '走遍江湖，替师父完成未了的心愿',
        flaw: '冲动，见不得人受欺负就先动手',
        speechStyle: '直来直去，爱打抱不平',
        relationshipStance: '对弱者仗义，对恶人绝不手软',
        backstoryHook: '她腰间的玉佩是仇家留下的唯一线索',
      },
    },
    anchors: ['红绳高马尾', '白衣束袖劲装', '三尺长剑', '左手腕剑伤'],
    taboos: ['不要现代发型', '不要浓妆', '不要裙装拖地'],
    lock: { locked: false, lockVersion: 0 },
    assets: {},
    meta: {
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
      version: 1, completeness: 100, touchedFields: [],
    },
  },
];
```

---

## 4. 提示词编译规则

### 4.1 通用规则

1. **分层拼接、顺序固定**：本体 → 发型 → 妆容 → 服装 → 表演 →（声音/人格按类型取用）。顺序固定保证同一角色跨次生成描述一致。
2. **滑杆转形容词**：`0–20` 极弱 / `21–40` 偏弱 / `41–60` 适中（可省略不写）/ `61–80` 明显 / `81–100` 极强。适中档省略，避免提示词被无信息量词稀释。
3. **枚举转词表**：每个枚举值在中/英词表各有一条短语（如 `phoenix → 凤眼 / phoenix eyes`），编译器查表拼接，禁止把枚举键名直接输出。
4. **颜色**：Hex 转最近似颜色名（内置色名表，如 `#5E1224 → 酒红色 / deep burgundy`），不输出裸 Hex（部分模型不理解）。
5. **锚点必带**：`anchors` 全部出现在每类提示词的「一致性锚点」段；`taboos` 进入负面提示词。
6. **锁定优先**：本体段落取 `lock.snapshot ?? layers.body`（见 1.7）。
7. **空字段跳过**：草稿态编译时跳过未填字段，不输出占位符。

```ts
export interface CompiledPrompt {
  zh: string;
  en: string;
  negativeZh?: string;   // 仅生图
  negativeEn?: string;
}
export declare function compileImagePrompt(c: Character, variant: 'sheet' | 'portrait' | 'fullBody'): CompiledPrompt;
export declare function compileVideoPrompt(c: Character, action?: string): CompiledPrompt;
export declare function compileVoicePrompt(c: Character, line?: string): CompiledPrompt;
```

### 4.2 生图提示词模板

**变体**：`sheet` 定妆设定图（头像特写 + 正/侧/背全身，一张图定锚点）、`portrait` 头像特写、`fullBody` 全身站姿。

中文模板（sheet）：
```
角色定妆设定图，{genre词}题材。{本体段}。{发型段}。{妆容段}。{服装段}。
{表演段：基线表情+姿态}。一致性锚点：{anchors.join('、')}。
画面布局：左侧头像特写，右侧依次为正面、侧面、背面全身站姿，同一人物同一服装，
纯色浅灰背景，柔和影棚光，超清细节，{画风词：写实摄影/国风插画，按题材默认}。
```

英文模板（sheet）：
```
Character design sheet, {genre} genre. {body}. {hair}. {makeup}. {costume}.
{performance: baseline expression and posture}. Consistency anchors: {anchors}.
Layout: close-up portrait on the left, front / side / back full-body views on the right,
same character, same outfit, plain light-grey background, soft studio lighting,
ultra-detailed, {style: photorealistic / Chinese ink illustration by genre}.
```

各段拼接示例（以沈曼青为例）：
- 本体段（中）：「28岁女性，168cm，白皙肌肤，鹅蛋脸，凤眼深棕瞳，柳叶眉，高挺直鼻，饱满红唇，下颌线清晰，丰腴匀称体型，左眼下有一颗泪痣」
- 本体段（英）：「a 28-year-old woman, 168cm tall, porcelain skin, oval face, phoenix eyes with dark brown irises, willow brows, straight nose, full lips, defined jawline, curvy balanced figure, a small teardrop mole under her left eye」
- 发型段（中）：「黑色大波浪长发盘起，侧分，珍珠发簪，蓬松度明显，整洁利落」
- 妆容段（中）：「民国复古妆，妆感明显，缎面底妆，棕金眼影，上挑眼线，玫瑰腮红，正红色缎面唇」
- 服装段（中）：「酒红色真丝缎面改良旗袍，修身剪裁，金线刺绣，黑色点缀，珍珠耳钉与翡翠手镯，黑色细高跟鞋，手持藏有密信的折扇」
- 表演段（中）：「神情神秘，目光锐利，姿态优雅，手势克制」

负面提示词（中）：「{taboos.join('、')}，多余手指，面部崩坏，不同人物，服装不一致，低清晰度，水印」
负面提示词（英）：「{taboosEn}, extra fingers, distorted face, different person, inconsistent outfit, low resolution, watermark」

portrait 变体差异：布局段替换为「面部特写，肩部以上入画，眼神看向镜头」；fullBody 替换为「全身站姿，完整展示服装与鞋履」。

### 4.3 视频提示词模板

视频以定妆图为首帧参考，提示词只描述「动」：动作 + 表情变化 + 镜头。人格/声音不进画面提示词（声音走配音轨）。

中文模板：
```
以角色定妆图为首帧，保持人物外貌、发型、服装完全一致（锚点：{anchors}）。
动作：{action，默认取 signatureAction 或 actionRepertoire 指定条}，
动作节奏{tempo形容词}，能量{energy形容词}，手势{gestureStyle词}。
表情：由{baselineExpression词}转为{目标表情词}，眼神{gazeStyle词}，微表情{幅度形容词}。
镜头：{景别，默认中景}，{运镜，默认缓慢推进}，{genre词}氛围光影，24fps，画面稳定无闪烁。
```

英文模板：
```
Use the character sheet as the first frame; keep face, hairstyle and outfit identical
(anchors: {anchors}). Action: {action}, {tempo} pace, {energy} energy, {gesture} gestures.
Expression shifts from {baseline} to {target}, {gaze} gaze, {micro} micro-expressions.
Camera: {shot, default medium shot}, {movement, default slow push-in},
{genre} lighting mood, 24fps, stable, no flicker.
```

示例（苏晚晴，动作=拔剑横扫）：
- 中：「以角色定妆图为首帧，保持人物外貌、发型、服装完全一致（锚点：红绳高马尾、白衣束袖劲装、三尺长剑、左手腕剑伤）。动作：拔剑横扫，动作节奏极快，能量外放明显，手势干脆。表情：由自信转为凌厉坚定，眼神直视，微表情明显。镜头：中景，快速横移跟拍，江湖武侠氛围光影，24fps，画面稳定无闪烁。」
- 英：「Use the character sheet as the first frame; keep face, hairstyle and outfit identical (anchors: high ponytail with red cord, white fitted wuxia outfit, long sword, scar on left wrist). Action: draws sword in a sweeping slash, very fast pace, high energy, decisive gestures. Expression shifts from confident to determined, direct gaze, noticeable micro-expressions. Camera: medium shot, fast lateral tracking, wuxia lighting mood, 24fps, stable, no flicker.」

### 4.4 配音提示词模板

配音提示词 = 声线描述（给 TTS 的音色/情绪指令）+ 台词文本。两者分开输出，台词不混入描述段。

中文模板：
```
声线：{年龄性别词}{voiceType词}，{accent}，音高{pitch形容词}，语速{speed形容词}，
共鸣{resonance形容词}，气声{breathiness形容词}，音色{timbreTags.join('、')}。
情绪基线：{emotionBaseline词}。台词风格：{deliveryStyle}。人格底色：{archetype}，{speechStyle}。
台词：「{line，默认 sampleLine}」
```

英文模板：
```
Voice: {age/gender} {voiceType}, {accent}, {pitch} pitch, {speed} pace,
{resonance} resonance, {breathiness} breathiness, timbre: {timbreTags}.
Emotional baseline: {emotion}. Delivery: {deliveryStyle}.
Character core: {archetypeEn}, {speechStyleEn}.
Line: "{line}"
```

示例（陆则明）：
- 中：「声线：38岁男性磁性低音，标准普通话，音高偏低，语速偏慢，共鸣极强，气声极弱，音色低沉、磁性、不容置疑。情绪基线：平静。台词风格：短句、语速慢、重音落在结论上。人格底色：外冷内热的守护者，惜字如金，只说结论。台词：「方案重做，明早九点，我要看到结果。」」
- 英：「Voice: 38-year-old male, magnetic deep voice, standard Mandarin, low pitch, slow pace, very strong chest resonance, minimal breathiness, timbre: deep, magnetic, authoritative. Emotional baseline: calm. Delivery: short sentences, slow pace, stress on the conclusion. Character core: cold outside, warm inside; speaks only in conclusions. Line: "Redo the plan. I want results by nine tomorrow morning."」

### 4.5 角色包导出结构（附）

导出为单个 JSON（+ 资产文件引用），即 `Character` 本体加包头：

```ts
export interface CharacterPack {
  packVersion: 1;
  exportedAt: string;
  character: Character;                 // 含 lock 快照与完整度
  prompts: {                            // 预编译三类提示词，开箱即用
    imageSheet: CompiledPrompt;
    videoDefault: CompiledPrompt;       // 默认动作为 signatureAction
    voiceSample: CompiledPrompt;        // 台词为 sampleLine
  };
}
```

导入校验：`schemaVersion` 兼容检查 → `snapshotHash` 漂移检测（1.7）→ 完整度重算与包内值比对，不一致以重算为准并提示。
