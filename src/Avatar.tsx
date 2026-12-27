import type { Character } from './types';

const SKIN: Record<string,string> = {'冷白皮':'#f6e3d3','自然白':'#f0d2b8','小麦色':'#d9a878','蜜糖色':'#c98d5a'};
const HAIR: Record<string,string> = {'乌黑':'#1c1a1e','深棕':'#3d2a1e','栗色':'#6b3f24','酒红':'#6e2230','银白':'#d8dbe2','金色':'#d9b45c','雾蓝':'#5a7ba6'};
const CLOTH: Record<string,string> = {'玄黑':'#23232a','正红':'#a51f2d','月白':'#e8e4da','藏青':'#22355c','墨绿':'#1f4636','香槟金':'#c9a45c','雾灰':'#7a7f8a','酒红':'#5e1f2a'};
const LIP: Record<string,string> = {'裸粉':'#d99a8c','豆沙':'#b96a63','正红':'#c0273a','枫叶红':'#b5502f','浆果色':'#7e2a4a','无':'#c08a74'};

export default function Avatar({ c, expression, size = 320 }: { c: Character; expression?: string; size?: number }) {
  const skin = SKIN[c.body.skin] || '#f0d2b8';
  const hair = HAIR[c.hair.color] || '#1c1a1e';
  const cloth = CLOTH[c.costume.color] || '#23232a';
  const lip = LIP[c.makeup.lip] || '#c08a74';
  const expr = expression || c.expression.base;
  const inten = c.expression.intensity / 100;
  const female = c.body.gender === '女';
  const longHair = ['长直发','大波浪','高马尾','双马尾','编发'].includes(c.hair.style);
  const bun = ['丸子头','盘发'].includes(c.hair.style);
  const blush = Math.min(0.55, c.makeup.intensity / 100 * 0.6);

  // 表情：眉毛角度、眼睛开合、嘴形
  const browY = expr==='愤怒' ? 6 : expr==='惊讶' ? -6 : expr==='悲伤'||expr==='委屈' ? -3 : 0;
  const browTilt = expr==='愤怒' ? 10 : expr==='悲伤'||expr==='委屈' ? -8 : expr==='魅惑' ? 4 : 0;
  const eyeH = expr==='大笑' ? 1.5 : expr==='惊讶' ? 7 : expr==='冷漠' ? 3 : 5;
  const mouth = (() => {
    const k = 4 + inten * 8;
    switch (expr) {
      case '微笑': return `M132 196 Q150 ${196+k} 168 196`;
      case '大笑': return `M128 192 Q150 ${192+k+10} 172 192 Q150 ${200+k} 128 192 Z`;
      case '愤怒': return `M134 202 Q150 ${202-k*0.5} 166 202`;
      case '悲伤': case '委屈': return `M134 204 Q150 ${204-k*0.7} 166 204`;
      case '惊讶': return '';
      case '魅惑': return `M134 198 Q152 ${198+k*0.7} 168 194`;
      case '坚毅': return `M134 200 L166 200`;
      default: return `M136 199 Q150 ${199+k*0.25} 164 199`;
    }
  })();

  return (
    <svg viewBox="0 0 300 360" width={size} height={size*1.2} role="img" aria-label={`${c.name}示意预览`}>
      <defs>
        <radialGradient id={`bg-${c.id}`} cx="50%" cy="35%" r="80%">
          <stop offset="0%" stopColor="#3a3348"/><stop offset="100%" stopColor="#17141f"/>
        </radialGradient>
        <linearGradient id={`cloth-${c.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={cloth}/><stop offset="100%" stopColor="#100f14"/>
        </linearGradient>
      </defs>
      <rect width="300" height="360" fill={`url(#bg-${c.id})`}/>
      <ellipse cx="150" cy="150" rx="105" ry="118" fill="#ffffff" opacity="0.05"/>
      {/* 后发 */}
      {longHair && <path d="M82 92 Q70 230 92 300 L208 300 Q230 230 218 92 Q150 40 82 92Z" fill={hair}/>}
      {c.hair.style==='高马尾' && <path d="M150 34 Q196 70 188 190 Q182 240 168 268 Q176 150 138 52Z" fill={hair}/>}
      {bun && <circle cx="150" cy="42" r="24" fill={hair}/>}
      {/* 身体/服装 */}
      <path d="M62 360 Q70 268 118 244 L182 244 Q230 268 238 360Z" fill={`url(#cloth-${c.id})`}/>
      {c.costume.outfit==='旗袍' && <path d="M128 244 L150 292 L172 244 L162 240 L150 268 L138 240Z" fill="#c9a45c" opacity="0.85"/>}
      {c.costume.outfit==='西装套装' && <>
        <path d="M122 244 L150 318 L178 244 L164 240 L150 276 L136 240Z" fill="#e8e4da"/>
        <path d="M146 262 L154 262 L152 312 L148 312Z" fill="#a51f2d"/>
      </>}
      {(c.costume.outfit==='汉服'||c.costume.outfit==='古装劲装') && <>
        <path d="M118 244 L186 330 L196 318 L132 238Z" fill="#ffffff" opacity="0.18"/>
        <rect x="96" y="316" width="108" height="12" rx="4" fill="#c9a45c" opacity="0.8"/>
      </>}
      {c.costume.outfit==='机能服' && <path d="M104 268 H196 M104 292 H196" stroke="#8fd8ff" strokeWidth="3" opacity="0.7"/>}
      {/* 脖子与脸 */}
      <rect x="134" y="208" width="32" height="44" rx="12" fill={skin}/>
      <ellipse cx="150" cy="146" rx={c.body.faceShape==='圆脸'?64:c.body.faceShape==='方脸'?60:56} ry={c.body.faceShape==='长脸'?78:70} fill={skin}/>
      {/* 腮红 */}
      {female && <><ellipse cx="112" cy="176" rx="15" ry="8" fill="#e88a7a" opacity={blush}/><ellipse cx="188" cy="176" rx="15" ry="8" fill="#e88a7a" opacity={blush}/></>}
      {/* 前发 */}
      {c.hair.style==='寸头'
        ? <path d="M94 138 Q96 72 150 70 Q204 72 206 138 Q198 88 150 86 Q102 88 94 138Z" fill={hair}/>
        : c.hair.style==='侧分油头'
        ? <path d="M92 140 Q88 66 152 62 Q212 66 208 138 Q204 92 158 88 Q104 92 92 140Z" fill={hair}/>
        : <path d="M90 150 Q84 62 150 58 Q216 62 210 150 Q206 96 172 86 Q150 104 122 88 Q96 100 90 150Z" fill={hair}/>}
      {c.hair.style==='双马尾' && <><path d="M88 96 Q56 170 66 252 Q84 260 92 240 Q86 160 98 108Z" fill={hair}/><path d="M212 96 Q244 170 234 252 Q216 260 208 240 Q214 160 202 108Z" fill={hair}/></>}
      {/* 眉眼 */}
      <g stroke="#2a211c" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d={`M106 ${128+browY} L134 ${128+browY-browTilt}`}/>
        <path d={`M166 ${128+browY-browTilt} L194 ${128+browY}`}/>
      </g>
      <ellipse cx="120" cy="148" rx="11" ry={eyeH} fill="#241d1a"/>
      <ellipse cx="180" cy="148" rx="11" ry={eyeH} fill="#241d1a"/>
      <circle cx="123" cy="145" r="2.4" fill="#fff"/><circle cx="183" cy="145" r="2.4" fill="#fff"/>
      {/* 鼻与嘴 */}
      <path d="M150 156 Q146 172 150 178 Q154 180 157 178" stroke="#c79a7d" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      {expr==='惊讶'
        ? <ellipse cx="150" cy="200" rx="9" ry={7+inten*6} fill={lip}/>
        : <path d={mouth} stroke={lip} strokeWidth={female?5:3.5} fill={expr==='大笑'?lip:'none'} strokeLinecap="round"/>}
      {/* 标志特征 */}
      {c.body.feature==='眼下泪痣' && <circle cx="166" cy="164" r="2.6" fill="#3a2a22"/>}
      {c.body.feature==='眉间痣' && <circle cx="150" cy="122" r="2.6" fill="#3a2a22"/>}
      {c.body.feature==='酒窝' && <><circle cx="118" cy="192" r="3" fill="#d9a583"/><circle cx="182" cy="192" r="3" fill="#d9a583"/></>}
      {c.body.feature==='雀斑' && <g fill="#c98d5a">{[118,130,170,182].map(x=><circle key={x} cx={x} cy="172" r="1.8"/>)}</g>}
      {/* 耳饰 */}
      {female && c.costume.era==='民国' && <><circle cx="93" cy="168" r="4" fill="#c9a45c"/><circle cx="207" cy="168" r="4" fill="#c9a45c"/></>}
    </svg>
  );
}
