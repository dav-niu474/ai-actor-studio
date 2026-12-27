import type { Character } from './types';
import { PRESETS } from './data';

export function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function clone(c: Character): Character { return JSON.parse(JSON.stringify(c)); }

/** 本地规则引擎：一句话人设 -> 全套参数 */
export function parsePersonaLocal(input: string): Character {
  const s = input.trim();
  // 以最接近的预置为底，再按关键词覆盖
  let base = PRESETS[0];
  if (/总裁|老板|商|集团|职场|律师|医生|教授/.test(s)) base = PRESETS[1];
  if (/侠|江湖|古代|古装|宫|仙|剑|王爷|公主|将军/.test(s)) base = PRESETS[2];
  const c = clone(base);
  c.id = uid(); c.example = false; c.lockedBody = false; c.version = 1;
  c.createdAt = Date.now(); c.updatedAt = Date.now(); c.imageUrl = undefined;
  c.persona = s; c.style = c.style || '写实摄影'; c.accessory = c.accessory || '无';

  const male = /男|他|总裁|王爷|将军|少年|大叔|先生|侠客|公子/.test(s) && !/女/.test(s);
  const female = /女|她|少女|御姐|公主|小姐|歌女|特工/.test(s);
  if (male) { c.body.gender = '男'; }
  if (female) { c.body.gender = '女'; }

  // 题材
  if (/民国|上海滩|旗袍|军阀|歌女|特工/.test(s)) {
    c.costume = { outfit:'旗袍', material:'丝绸', color:'玄黑', era:'民国' };
    c.hair = { style:'大波浪', color:'乌黑', length:'长发' };
    c.makeup = { style:'复古红唇', intensity:75, lip:'正红', brow:'柳叶眉' };
    c.voice.accent = '上海腔';
  } else if (/古|侠|江湖|宫|仙|剑/.test(s)) {
    c.costume = { outfit: male ? '古装劲装' : '古装劲装', material:'棉麻', color:'墨绿', era:'古代' };
    c.hair = { style: male ? '盘发' : '高马尾', color:'深棕', length:'超长' };
    c.makeup = { style:'古风妆', intensity:45, lip:'豆沙', brow:'弯月眉' };
  } else if (/科幻|未来|赛博|机甲|星际|机器人/.test(s)) {
    c.costume = { outfit:'机能服', material:'金属机能面料', color:'雾灰', era:'未来科幻' };
    c.hair = { style:'短发', color:'银白', length:'短发' };
    c.makeup = { style:'烟熏', intensity:60, lip:'浆果色', brow:'平眉' };
  } else if (/校园|学生|校花|校草|青春/.test(s)) {
    c.costume = { outfit:'校服', material:'棉麻', color:'藏青', era:'现代' };
    c.hair = { style: male ? '短发' : '高马尾', color:'深棕', length: male ? '短发' : '长发' };
    c.makeup = { style:'素颜', intensity:10, lip:'裸粉', brow:'自然眉' };
    c.body.age = '18岁少女感';
  } else if (/总裁|职场|律师|精英|老板/.test(s)) {
    c.costume = { outfit: male ? '西装套装' : '西装套装', material:'羊毛', color:'藏青', era:'现代' };
    c.hair = { style: male ? '侧分油头' : '长直发', color:'乌黑', length: male ? '短发' : '长发' };
  }

  // 气质
  const temper: [RegExp,string][] = [[/冷艳|冷漠|高冷/,'冷艳'],[/温柔|治愈|贤惠/,'温柔'],[/英气|飒|能打|侠/,'英气'],
    [/甜|可爱|萝莉/,'甜美'],[/霸气|女王|帝王/,'霸气'],[/忧郁|文艺/,'忧郁'],[/阳光|开朗/,'阳光'],[/神秘/,'神秘']];
  for (const [re,t] of temper) if (re.test(s)) { c.body.temperament = t; break; }

  // 性格/声音
  if (/腹黑|深沉/.test(s)) { c.personaLayer.personality='腹黑深沉'; c.expression.base='中性'; }
  if (/活泼|开朗|热血/.test(s)) { c.personaLayer.personality='活泼开朗'; c.expression.base='微笑'; }
  if (/冷|果决|特工/.test(s)) { c.personaLayer.personality='冷静果决'; c.expression.base='冷漠'; }
  if (c.body.gender==='男') {
    c.voice.timbre = /少年|学生|青春/.test(s) ? '清澈少年音' : '磁性男低音';
    c.voice.pitch = 0.78; c.makeup.style='男士修容'; c.makeup.lip='无';
    if (c.hair.style==='大波浪'||c.hair.style==='高马尾') c.hair={style:'侧分油头',color:'乌黑',length:'短发'};
  } else {
    c.voice.timbre = /御姐|冷艳|女王|特工/.test(s) ? '低沉御姐音' : '清亮少女音';
    c.voice.pitch = c.voice.timbre==='低沉御姐音' ? 0.85 : 1.05;
  }
  if (/能打|武|剑|侠/.test(s)) { c.action.signature='抱拳行礼'; c.body.build='匀称'; }
  if (/年龄|大叔|成熟/.test(s)) c.body.age='35岁魅力';

  // 命名：从人设提取或生成
  const nameMatch = s.match(/^([\u4e00-\u9fa5]{2,3})[，,、\s]/);
  const femaleNames=['沈曼殊','苏青鸾','林晚晴','顾清寒','叶知秋','白若雪'];
  const maleNames=['陆则明','沈砚之','顾长风','萧景琰','江临渊','秦昭'];
  c.name = nameMatch && !/民国|现代|古代|江湖|校园/.test(nameMatch[1])
    ? nameMatch[1]
    : (c.body.gender==='男' ? maleNames : femaleNames)[Math.floor(Math.random()*6)];
  c.tags = [c.costume.era, c.body.temperament, c.personaLayer.personality].filter(Boolean);
  c.personaLayer.background = `由一句话人设「${s}」配齐：${c.body.temperament}的${c.body.gender==='男'?'他':'她'}，${c.personaLayer.personality}，一身${c.costume.color}${c.costume.outfit}，${c.voice.timbre}。`;
  c.personaLayer.catchphrase = c.personaLayer.catchphrase || '好戏，才刚开始。';
  return c;
}

export function completeness(c: Character): number {
  let total = 0, filled = 0;
  const layers = [c.body,c.hair,c.makeup,c.costume,c.expression,c.voice,c.action,c.personaLayer] as Record<string,unknown>[];
  for (const l of layers) for (const v of Object.values(l)) { total++; if (v !== '' && v !== undefined && v !== null && v !== '无') filled++; }
  if (c.name) filled++; total++;
  if (c.persona) filled++; total++;
  return Math.round((filled/total)*100);
}

/** 完整度缺失项清单（与 completeness 同口径：空/无 视为缺失）。 */
const FIELD_ZH: Record<string,string> = {
  gender:'性别',age:'年龄',faceShape:'脸型',eyes:'眼型',skin:'肤色',height:'身高',build:'体型',feature:'标志特征',temperament:'气质',
  style:'款式',color:'颜色',length:'长度',intensity:'强度',lip:'唇色',brow:'眉形',outfit:'服装款式',material:'材质',era:'年代风格',
  base:'基础表情',timbre:'音色',pitch:'音调',rate:'语速',accent:'口音',emotion:'情绪',posture:'体态',gesture:'手势',signature:'标志动作',
  personality:'性格',speech:'说话方式',catchphrase:'口头禅',background:'背景故事',
};
export function completenessMissing(c: Character): string[] {
  const layers: [string, Record<string, unknown>][] = [
    ['本体', c.body], ['发型', c.hair], ['妆容', c.makeup], ['服装', c.costume],
    ['表情', c.expression], ['声音', c.voice], ['动作', c.action], ['人格', c.personaLayer],
  ];
  const missing: string[] = [];
  for (const [label, layer] of layers)
    for (const [k, v] of Object.entries(layer))
      if (v === '' || v === undefined || v === null || v === '无') missing.push(`${label}·${FIELD_ZH[k] || k}`);
  if (!c.name) missing.push('姓名');
  if (!c.persona) missing.push('人设');
  return missing;
}

export interface Check { ok: boolean; text: string; fix?: string }
export function qualityChecks(c: Character): Check[] {
  const checks: Check[] = [];
  const modernHair = ['侧分油头','寸头','双马尾'].includes(c.hair.style);
  if ((c.costume.era==='古代'||c.costume.era==='民国') && modernHair)
    checks.push({ok:false,text:`${c.costume.era}造型配现代发型「${c.hair.style}」穿帮`,fix:'建议盘发/大波浪/高马尾'});
  else checks.push({ok:true,text:'发型与年代匹配'});
  if (c.costume.era==='未来科幻' && c.makeup.style==='古风妆')
    checks.push({ok:false,text:'科幻造型配古风妆不协调',fix:'建议烟熏/精致舞台妆'});
  else checks.push({ok:true,text:'妆容与题材匹配'});
  if (c.body.gender==='男' && ['旗袍','连衣裙','晚礼服'].includes(c.costume.outfit))
    checks.push({ok:false,text:`男性本体配「${c.costume.outfit}」`,fix:'确认是否为反串设定，否则换西装/劲装'});
  else checks.push({ok:true,text:'服装与本体匹配'});
  if (c.costume.outfit==='晚礼服' && c.action.signature==='抱拳行礼')
    checks.push({ok:false,text:'晚礼服配抱拳行礼动作冲突',fix:'建议回眸/轻笑摇头'});
  else checks.push({ok:true,text:'动作与服装不冲突'});
  if (c.voice.timbre.includes('少女') && c.body.age.includes('45'))
    checks.push({ok:false,text:'声音年龄感与本体年龄不一致',fix:'换低沉/温柔音色'});
  else checks.push({ok:true,text:'声音贴脸（年龄感一致）'});
  checks.push(c.lockedBody
    ? {ok:true,text:'本体已锁定，换装不换人'}
    : {ok:false,text:'本体未锁定',fix:'定妆满意后点「锁定本体」'});
  checks.push(completeness(c)>=90
    ? {ok:true,text:`全套完整度 ${completeness(c)}%`}
    : {ok:false,text:`完整度仅 ${completeness(c)}%，缺失：${completenessMissing(c).join('、') || '无'}`,fix:'补齐缺失字段'});
  return checks;
}

export function compilePrompts(c: Character) {
  const image = [
    `${c.body.age}${c.body.gender}性，${c.body.faceShape}，${c.body.eyes}，${c.body.skin}，${c.body.feature!=='无'?c.body.feature+'，':''}${c.body.temperament}气质`,
    `${c.hair.color}${c.hair.style}（${c.hair.length}）`,
    `${c.makeup.style}妆容强度${c.makeup.intensity}%，${c.makeup.brow}，${c.makeup.lip}唇色`,
    `身穿${c.costume.color}${c.costume.material}${c.costume.outfit}，${c.costume.era}风格`,
    `${c.expression.base}表情强度${c.expression.intensity}%`,
    `${c.action.posture}，${c.action.signature}`,
    `${c.accessory && c.accessory!=='无' ? '配饰：'+c.accessory+'，' : ''}画风：${c.style||'写实摄影'}`,
    '人物三视图设定图，正面/侧面/背面全身，纯色背景，影视级打光，高清细节',
  ].join('；');
  const video = `${c.name}（${c.body.temperament}，${c.hair.color}${c.hair.style}，${c.costume.color}${c.costume.outfit}）${c.action.posture}，${c.action.gesture}，${c.expression.base}表情，标志动作：${c.action.signature}。性格${c.personaLayer.personality}，说话${c.personaLayer.speech}。保持同一张脸、同一发型服装，电影感镜头。`;
  const voice = `音色：${c.voice.timbre}；音调 ${c.voice.pitch}；语速 ${c.voice.rate}；口音：${c.voice.accent}；情绪：${c.voice.emotion}；口头禅：「${c.personaLayer.catchphrase}」`;
  return { image, video, voice };
}
