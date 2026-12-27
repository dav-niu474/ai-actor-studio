import type { Character } from './types';

export const OPTIONS: Record<string, Record<string, string[]>> = {
  body: {
    gender: ['女','男'], age: ['16岁少年感','18岁少女感','22岁青年','28岁成熟','35岁魅力','45岁沉稳','60岁长者'],
    faceShape: ['鹅蛋脸','瓜子脸','圆脸','方脸','长脸','菱形脸'],
    eyes: ['杏眼','丹凤眼','桃花眼','深邃眼窝','单眼皮','下垂眼','圆眼','狭长眼','异色瞳'],
    skin: ['冷白皮','自然白','暖黄皮','小麦色','蜜糖色','古铜色'],
    height: ['娇小','标准','高挑','超模比例'],
    build: ['纤细','匀称','健美','魁梧','丰腴'],
    feature: ['无','眼下泪痣','酒窝','虎牙','眉间痣','下颌线分明','雀斑','唇边痣','疤痕','梨涡'],
    temperament: ['冷艳','温柔','英气','甜美','霸气','忧郁','阳光','神秘','清冷','妩媚','少年感','贵气'],
  },
  hair: {
    style: ['长直发','大波浪','羊毛卷','高马尾','低马尾','丸子头','盘发','手推波纹','短发','波波头','寸头','侧分油头','背头','双马尾','编发','公主切','空气刘海长发','狼尾'],
    color: ['乌黑','深棕','栗色','酒红','银白','金色','雾蓝','樱粉','雾紫','墨绿挑染','奶茶棕','亚麻灰'],
    length: ['超长','长发','中长','短发','齐耳'],
  },
  makeup: {
    style: ['素颜','清透日常','精致舞台','复古红唇','烟熏','古风妆','花钿妆','特效妆','男士修容','欧美立体','日系透明感','韩式水光','戏曲妆','伤痕妆'],
    lip: ['裸粉','豆沙','正红','枫叶红','浆果色','奶茶色','梅子色','无'],
    brow: ['自然眉','柳叶眉','英气剑眉','平眉','弯月眉','野生眉','细弯眉'],
  },
  costume: {
    outfit: ['旗袍','中山装','长衫','军阀装','西装套装','职业套裙','现代风衣','连衣裙','皮夹克','校服','晚礼服','毛衣休闲','卫衣街头','运动套装','泳装','牛仔套装','羽绒服','汉服','襦裙','宫装','古装劲装','侠客装','道袍','飞鱼服','铠甲','机能服','机甲战衣','精灵长裙','魔法袍','赛博装'],
    material: ['丝绸','棉麻','羊毛','皮革','雪纺','金属机能面料','刺绣锦缎','牛仔布','针织','缎面','薄纱','粗呢'],
    color: ['玄黑','正红','月白','藏青','墨绿','香槟金','雾灰','酒红','天青','藕粉','焦糖','奶白','炭灰','军绿','驼色','宝蓝','玫红','紫棠'],
    era: ['民国','古代','现代','未来科幻','近未来','年代怀旧','幻想','江湖','都市','校园'],
  },
  expression: { base: ['中性','微笑','大笑','愤怒','悲伤','惊讶','冷漠','魅惑','坚毅','委屈','害羞','得意','疲惫','恐惧','厌恶','沉思'] },
  voice: {
    timbre: ['清亮少女音','低沉御姐音','温柔治愈音','磁性男低音','清澈少年音','沙哑烟嗓','甜美萝莉音','成熟大叔音','空灵仙气音','元气少年音','冷冽女王音'],
    accent: ['标准普通话','上海腔','京腔','粤语腔','东北腔','台湾腔','四川腔','港普'],
    emotion: ['平静','威严','撒娇','疲惫','兴奋','克制隐忍'],
  },
  action: {
    posture: ['挺拔站姿','慵懒倚靠','抱臂而立','端庄坐姿','潇洒迈步','叉腰而立','负手而立','侧身回望','盘腿而坐','倚墙而立'],
    gesture: ['手势克制','手势丰富','指尖轻叩','撩发','推眼镜','握拳','托腮','比心','挥手','抱剑'],
    signature: ['回眸','挑眉','轻笑摇头','抱拳行礼','转身甩衣','扶额','眨眼','歪头','拔剑','翩然起舞'],
  },
  personaLayer: {
    personality: ['冷静果决','温柔体贴','活泼开朗','腹黑深沉','热血正义','傲娇','沉稳内敛'],
    speech: ['言简意赅','温声细语','毒舌犀利','文绉绉','江湖气','软糯撒娇'],
  },
};

export const LAYER_LABELS: Record<string,string> = {
  body:'本体', hair:'发型', makeup:'妆容', costume:'服装',
  expression:'表情', voice:'声音', action:'动作', personaLayer:'人格',
};
export const FIELD_LABELS: Record<string,string> = {
  gender:'性别', age:'年龄感', faceShape:'脸型', eyes:'眼睛', skin:'肤色', height:'身高感',
  build:'体型', feature:'标志特征', temperament:'气质', style:'款式', color:'颜色', length:'长度',
  intensity:'强度', lip:'唇色', brow:'眉形', outfit:'整套造型', material:'材质', era:'年代',
  base:'基准表情', timbre:'音色', pitch:'音调', rate:'语速', accent:'口音', emotion:'情绪语调',
  posture:'站姿', gesture:'手势', signature:'标志动作', personality:'性格', speech:'说话风格',
  catchphrase:'口头禅', background:'背景故事',
};

const now = Date.now();
export const PRESETS: Character[] = [
  {
    id:'preset-1', name:'沈曼殊', persona:'民国上海滩女特工，冷艳，能打', tags:['民国','特工','冷艳'], example:true,
    lockedBody:true, version:1, style:'电影胶片', accessory:'珍珠耳环', createdAt:now, updatedAt:now,
    body:{gender:'女',age:'28岁成熟',faceShape:'鹅蛋脸',eyes:'丹凤眼',skin:'冷白皮',height:'高挑',build:'纤细',feature:'眼下泪痣',temperament:'冷艳'},
    hair:{style:'大波浪',color:'乌黑',length:'长发'},
    makeup:{style:'复古红唇',intensity:75,lip:'正红',brow:'柳叶眉'},
    costume:{outfit:'旗袍',material:'丝绸',color:'玄黑',era:'民国'},
    expression:{base:'冷漠',intensity:60},
    voice:{timbre:'低沉御姐音',pitch:0.85,rate:0.92,accent:'上海腔',emotion:'克制隐忍'},
    action:{posture:'挺拔站姿',gesture:'手势克制',signature:'回眸'},
    personaLayer:{personality:'冷静果决',speech:'言简意赅',catchphrase:'事成之后，再谈感情。',background:'出身梨园，十七岁被招募，表面是百乐门头牌歌女，暗地里传递情报十年无一失手。'},
  },
  {
    id:'preset-2', name:'陆则明', persona:'现代集团总裁，沉稳腹黑，谈判桌上不露声色', tags:['现代','总裁','腹黑'], example:true,
    lockedBody:true, version:1, style:'写实摄影', accessory:'无', createdAt:now, updatedAt:now,
    body:{gender:'男',age:'35岁魅力',faceShape:'方脸',eyes:'深邃眼窝',skin:'自然白',height:'高挑',build:'健美',feature:'下颌线分明',temperament:'霸气'},
    hair:{style:'侧分油头',color:'乌黑',length:'短发'},
    makeup:{style:'男士修容',intensity:20,lip:'无',brow:'英气剑眉'},
    costume:{outfit:'西装套装',material:'羊毛',color:'藏青',era:'现代'},
    expression:{base:'中性',intensity:40},
    voice:{timbre:'磁性男低音',pitch:0.75,rate:0.88,accent:'标准普通话',emotion:'威严'},
    action:{posture:'抱臂而立',gesture:'指尖轻叩',signature:'挑眉'},
    personaLayer:{personality:'腹黑深沉',speech:'言简意赅',catchphrase:'说重点。',background:'白手起家，三十五岁掌控千亿集团，唯一的软肋是多年前走散的妹妹。'},
  },
  {
    id:'preset-3', name:'苏青鸾', persona:'江湖女侠，快意恩仇，剑法如风', tags:['古装','江湖','女侠'], example:true,
    lockedBody:true, version:1, style:'国风水墨', accessory:'佩剑', createdAt:now, updatedAt:now,
    body:{gender:'女',age:'22岁青年',faceShape:'瓜子脸',eyes:'杏眼',skin:'自然白',height:'标准',build:'匀称',feature:'酒窝',temperament:'英气'},
    hair:{style:'高马尾',color:'深棕',length:'超长'},
    makeup:{style:'清透日常',intensity:30,lip:'豆沙',brow:'英气剑眉'},
    costume:{outfit:'古装劲装',material:'棉麻',color:'墨绿',era:'古代'},
    expression:{base:'坚毅',intensity:65},
    voice:{timbre:'清亮少女音',pitch:1.05,rate:1.05,accent:'标准普通话',emotion:'兴奋'},
    action:{posture:'潇洒迈步',gesture:'手势丰富',signature:'抱拳行礼'},
    personaLayer:{personality:'热血正义',speech:'江湖气',catchphrase:'路见不平，拔剑相助！',background:'青城山下长大，师父临终托付她护送一封能掀翻武林的密信下山。'},
  },
  {
    id:'preset-4', name:'林清遥', persona:'仙侠宗门大师姐，清冷出尘，月白汉服', tags:['古装','仙侠','清冷'], example:true,
    lockedBody:true, version:1, style:'写实摄影', accessory:'发簪', createdAt:now, updatedAt:now,
    imageUrl:'/assets/threeview-hanfu.webp',
    body:{gender:'女',age:'22岁青年',faceShape:'鹅蛋脸',eyes:'杏眼',skin:'冷白皮',height:'高挑',build:'纤细',feature:'无',temperament:'清冷'},
    hair:{style:'盘发',color:'乌黑',length:'长发'},
    makeup:{style:'古风妆',intensity:45,lip:'豆沙',brow:'弯月眉'},
    costume:{outfit:'汉服',material:'雪纺',color:'月白',era:'古代'},
    expression:{base:'中性',intensity:35},
    voice:{timbre:'空灵仙气音',pitch:1.1,rate:0.9,accent:'标准普通话',emotion:'平静'},
    action:{posture:'挺拔站姿',gesture:'手势克制',signature:'回眸'},
    personaLayer:{personality:'沉稳内敛',speech:'文绉绉',catchphrase:'道心如水，不惹尘埃。',background:'青云宗大师姐，闭关十年出关，只为查清师门旧案。'},
  },
];
