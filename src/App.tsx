import { useEffect, useMemo, useRef, useState } from 'react';
import type { Character, LayerKey, Settings } from './types';
import { OPTIONS, LAYER_LABELS, FIELD_LABELS, PRESETS } from './data';
import { parsePersonaLocal, completeness, qualityChecks, compilePrompts, uid } from './engine';
import { SEED_ASSETS, ASSET_CATEGORIES, type Asset, type AssetCategory } from './assets';
import Avatar from './Avatar';

type View = 'library' | 'studio' | 'assets' | 'settings';
const LS_C = 'actor-studio-characters-v1';
const LS_S = 'actor-studio-settings-v1';
const LS_A = 'actor-studio-my-assets-v1';

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}

export default function App() {
  const [view, setView] = useState<View>('library');
  const [chars, setChars] = useState<Character[]>(() => load(LS_C, PRESETS));
  const [settings, setSettings] = useState<Settings>(() => load(LS_S, { baseUrl:'https://api.openai.com/v1', apiKey:'', model:'gpt-4o-mini', imageModel:'gpt-image-1' }));
  const [myAssets, setMyAssets] = useState<{id:string;name:string;tags:string[];snapshot:Character}[]>(() => load(LS_A, []));
  const [currentId, setCurrentId] = useState<string>(chars[0]?.id || '');
  const [personaInput, setPersonaInput] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [previewExpr, setPreviewExpr] = useState('');
  const [line, setLine] = useState('好戏，才刚开始。');
  const [assetCat, setAssetCat] = useState<AssetCategory|'全部'|'我的资产'>('全部');
  const [assetQ, setAssetQ] = useState('');
  const [showExport, setShowExport] = useState(false);
  const svgWrap = useRef<HTMLDivElement>(null);

  const current = chars.find(c => c.id === currentId) || chars[0];
  useEffect(() => { localStorage.setItem(LS_C, JSON.stringify(chars)); }, [chars]);
  useEffect(() => { localStorage.setItem(LS_S, JSON.stringify(settings)); }, [settings]);
  useEffect(() => { localStorage.setItem(LS_A, JSON.stringify(myAssets)); }, [myAssets]);

  function update(fn: (c: Character) => Character) {
    if (!current) return;
    setChars(cs => cs.map(c => c.id === current.id ? { ...fn(JSON.parse(JSON.stringify(c))), updatedAt: Date.now(), version: c.version + 1 } : c));
  }
  function setField(layer: LayerKey, field: string, value: string | number) {
    if (layer === 'body' && current?.lockedBody) { setNotice('本体已锁定：先解锁才能改本体，妆发服装可自由换。'); return; }
    update(c => { (c[layer] as Record<string,unknown>)[field] = value; return c; });
  }

  async function createFromPersona() {
    const input = personaInput.trim();
    if (!input) { setNotice('先输入一句话人设，如：民国上海滩女特工，冷艳，能打'); return; }
    let c: Character;
    if (settings.apiKey) {
      setBusy('Agent 正在配齐全套…');
      try {
        const res = await fetch(`${settings.baseUrl.replace(/\/$/,'')}/chat/completions`, {
          method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${settings.apiKey}`},
          body: JSON.stringify({ model: settings.model, messages:[
            {role:'system',content:'你是专业造型团队。根据一句话人设，只输出JSON，字段：name,tags(array),body{gender,age,faceShape,eyes,skin,height,build,feature,temperament},hair{style,color,length},makeup{style,intensity,lip,brow},costume{outfit,material,color,era},expression{base,intensity},voice{timbre,pitch,rate,accent,emotion},action{posture,gesture,signature},personaLayer{personality,speech,catchphrase,background}。值用中文短词。'},
            {role:'user',content:input}], response_format:{type:'json_object'} }),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(text);
        const parsed = JSON.parse(JSON.parse(text).choices[0].message.content);
        c = { ...parsePersonaLocal(input), ...parsed, id: uid(), persona: input, example:false,
          body:{...parsePersonaLocal(input).body,...parsed.body}, hair:{...parsePersonaLocal(input).hair,...parsed.hair},
          makeup:{...parsePersonaLocal(input).makeup,...parsed.makeup}, costume:{...parsePersonaLocal(input).costume,...parsed.costume},
          expression:{...parsePersonaLocal(input).expression,...parsed.expression}, voice:{...parsePersonaLocal(input).voice,...parsed.voice},
          action:{...parsePersonaLocal(input).action,...parsed.action}, personaLayer:{...parsePersonaLocal(input).personaLayer,...parsed.personaLayer} };
        setNotice('大模型已配齐全套，可逐项微调。');
      } catch (e) {
        c = parsePersonaLocal(input);
        setNotice(`大模型调用失败，已用本地规则配齐。错误原文：${String(e).slice(0,300)}`);
      } finally { setBusy(''); }
    } else {
      c = parsePersonaLocal(input);
      setNotice('本地智能配齐（规则引擎）。在设置里填 API Key 后由大模型生成。');
    }
    setChars(cs => [c, ...cs]); setCurrentId(c.id); setPreviewExpr(''); setView('studio');
  }

  async function generateImage() {
    if (!current) return;
    if (!settings.apiKey) { setNotice('示意预览中。填图片模型 Key 后生成真人定妆照（设置页）。'); return; }
    if (!confirm(`将生成 1 张定妆照（模型 ${settings.imageModel}），按供应商单价计费。继续？`)) return;
    setBusy('正在生成定妆照（1张）…');
    try {
      const p = compilePrompts(current).image;
      const res = await fetch(`${settings.baseUrl.replace(/\/$/,'')}/images/generations`, {
        method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${settings.apiKey}`},
        body: JSON.stringify({ model: settings.imageModel, prompt: p, n: 1, size: '1024x1024' }),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(text);
      const d = JSON.parse(text).data?.[0];
      const url = d?.url || (d?.b64_json ? `data:image/png;base64,${d.b64_json}` : '');
      if (!url) throw new Error(text.slice(0,300));
      update(c => { c.imageUrl = url; return c; });
      setNotice('定妆照已生成。');
    } catch (e) { setNotice(`生成失败，错误原文：${String(e).slice(0,400)}`); }
    finally { setBusy(''); }
  }

  function speak() {
    if (!current) return;
    const u = new SpeechSynthesisUtterance(line || current.personaLayer.catchphrase);
    u.lang = 'zh-CN'; u.pitch = Math.max(0, Math.min(2, current.voice.pitch)); u.rate = Math.max(0.5, Math.min(2, current.voice.rate));
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    setNotice(`正在试听：${current.voice.timbre}（浏览器语音合成，音调${current.voice.pitch}/语速${current.voice.rate}）`);
  }

  function exportJSON() {
    if (!current) return;
    const pack = { spec:'actor-pack/1.0', exportedAt:new Date().toISOString(), character: current, prompts: compilePrompts(current),
      recipe:{ body:current.body, hair:current.hair, makeup:current.makeup, costume:current.costume, expression:current.expression, voice:current.voice, action:current.action } };
    download(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}), `${current.name}-角色包.json`);
  }
  function exportCard() {
    if (!current) return;
    const svg = svgWrap.current?.querySelector('svg');
    const canvas = document.createElement('canvas'); canvas.width=900; canvas.height=1200;
    const ctx = canvas.getContext('2d')!; 
    ctx.fillStyle='#17141f'; ctx.fillRect(0,0,900,1200);
    ctx.fillStyle='#c9a45c'; ctx.font='bold 44px sans-serif'; ctx.fillText(`${current.name} · 定妆卡`,48,72);
    ctx.fillStyle='#e8e4da'; ctx.font='24px sans-serif'; ctx.fillText(current.persona.slice(0,34),48,112);
    const drawInfo = () => {
      ctx.font='22px sans-serif'; ctx.fillStyle='#b8b2c4';
      const lines=[`本体：${current.body.gender} ${current.body.age} ${current.body.faceShape} ${current.body.temperament}`,
        `发型：${current.hair.color}${current.hair.style}　妆容：${current.makeup.style} ${current.makeup.lip}唇`,
        `服装：${current.costume.color}${current.costume.material}${current.costume.outfit}（${current.costume.era}）`,
        `表情：${current.expression.base}　声音：${current.voice.timbre} ${current.voice.accent}`,
        `动作：${current.action.posture} / ${current.action.signature}`,
        `人格：${current.personaLayer.personality}「${current.personaLayer.catchphrase}」`,
        `色卡：${current.costume.color} · ${current.hair.color} · ${current.makeup.lip}`];
      lines.forEach((l,i)=>ctx.fillText(l,48,820+i*40));
      canvas.toBlob(b=>b&&download(b,`${current.name}-定妆卡.png`));
    };
    if (svg) {
      const img = new Image();
      img.onload = () => { ctx.drawImage(img,250,140,400,480); drawInfo(); };
      img.onerror = drawInfo;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    } else drawInfo();
  }
  function download(blob: Blob, name: string) {
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }

  const allAssets: Asset[] = useMemo(() => [
    ...myAssets.map(m => ({ id:m.id, category:'角色卡' as AssetCategory, name:`我的资产 · ${m.name}`, tags:m.tags, mine:true,
      promptZh:`我的角色资产：${m.name}`, promptEn:`my actor asset: ${m.name}`, colors:['#c9a45c','#23232a'],
      apply:(c:Character)=>{ const keep={id:c.id,name:c.name}; return {...JSON.parse(JSON.stringify(m.snapshot)),...keep,example:false}; } })),
    ...SEED_ASSETS,
  ], [myAssets]);
  const filteredAssets = allAssets.filter(a =>
    (assetCat==='全部' || (assetCat==='我的资产' ? a.mine : a.category===assetCat)) &&
    (!assetQ || (a.name+a.tags.join(' ')+a.promptZh).includes(assetQ)));

  const checks = current ? qualityChecks(current) : [];
  const prompts = current ? compilePrompts(current) : {image:'',video:'',voice:''};

  return (
    <div className="app">
      <header>
        <div className="brand"><span className="logo">角</span><div><h1>角匠 · AI演员定妆工作室</h1><p>全套定妆：本体 / 发型 / 妆容 / 服装 / 表情 / 声音 / 动作 / 人格</p></div></div>
        <nav>
          {([['library','角色库'],['studio','定妆工作室'],['assets','参考资产库'],['settings','设置']] as [View,string][]).map(([v,l]) =>
            <button key={v} className={view===v?'nav on':'nav'} onClick={()=>setView(v)}>{l}</button>)}
        </nav>
      </header>
      {notice && <div className="notice">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
      {busy && <div className="notice busy">{busy}</div>}

      {view==='library' && (
        <main>
          <section className="create">
            <h2>一句话，Agent 配齐全套</h2>
            <div className="create-row">
              <input value={personaInput} onChange={e=>setPersonaInput(e.target.value)}
                onKeyDown={e=>e.key==='Enter'&&createFromPersona()}
                placeholder="如：民国上海滩女特工，冷艳，能打 / 赛博都市女黑客，神秘 / 江湖少年侠客，热血" />
              <button className="primary" onClick={createFromPersona}>配齐全套定妆</button>
            </div>
            <p className="hint">{settings.apiKey ? `已配置大模型 ${settings.model}，将由 Agent 解析配齐。` : '当前为本地智能配齐（规则引擎），设置里填 API Key 后由大模型生成。'}</p>
          </section>
          <section className="grid">
            {chars.map(c => (
              <article key={c.id} className="card" onClick={()=>{setCurrentId(c.id);setPreviewExpr('');setView('studio');}}>
                <div className="card-img">{c.imageUrl ? <img src={c.imageUrl} alt={c.name}/> : <Avatar c={c} size={190}/>}</div>
                <div className="card-body">
                  <h3>{c.name} {c.example && <span className="badge">示例</span>} {c.lockedBody && <span className="badge gold">本体已锁</span>}</h3>
                  <p>{c.persona}</p>
                  <div className="tags">{c.tags.map(t=><span key={t}>{t}</span>)}</div>
                  <div className="score"><span>完整度 {completeness(c)}%</span><div className="bar"><i style={{width:completeness(c)+'%'}}/></div><span>v{c.version}</span></div>
                </div>
              </article>
            ))}
          </section>
        </main>
      )}

      {view==='studio' && current && (
        <main className="studio">
          <aside className="preview">
            <div className="preview-head">
              <input className="name" value={current.name} onChange={e=>update(c=>{c.name=e.target.value;return c;})} />
              <span className="badge">{current.example?'示例角色':'我的角色'}</span>
            </div>
            <p className="persona">{current.persona}</p>
            <div className="stage" ref={svgWrap}>
              {current.imageUrl ? <img className="photo" src={current.imageUrl} alt={current.name}/> : <Avatar c={current} expression={previewExpr||undefined} size={300}/>}
            </div>
            <p className="hint">{current.imageUrl ? 'AI 生成定妆照' : '示意预览（参数化插画，随发型/服装/表情实时变化）。填图片模型 Key 后生成真人定妆照。'}</p>
            <div className="expr-row">
              {OPTIONS.expression.base.map(e =>
                <button key={e} className={(previewExpr||current.expression.base)===e?'chip on':'chip'}
                  onClick={()=>{setPreviewExpr(e); setField('expression','base',e);}}>{e}</button>)}
            </div>
            <div className="recipe">
              <h4>角色配方</h4>
              <div className="slots">
                <span>本体 {current.body.temperament}{current.body.gender}</span><span>发型 {current.hair.color}{current.hair.style}</span>
                <span>妆容 {current.makeup.style}</span><span>服装 {current.costume.color}{current.costume.outfit}</span>
                <span>表情 {current.expression.base}</span><span>声音 {current.voice.timbre}</span><span>动作 {current.action.signature}</span>
              </div>
              <button className="ghost" onClick={()=>setView('assets')}>去资产库换配方槽位 →</button>
            </div>
            <div className="actions">
              <button className="primary" onClick={generateImage}>生成定妆照（1张）</button>
              <button onClick={()=>update(c=>{c.lockedBody=!c.lockedBody;return c;})}>{current.lockedBody?'解锁本体':'锁定本体'}</button>
              <button onClick={()=>{const c=JSON.parse(JSON.stringify(current));c.id=uid();c.name+=' 副本';c.example=false;setChars(cs=>[c,...cs]);setCurrentId(c.id);}}>复制</button>
              <button className="danger" onClick={()=>{if(confirm('删除该角色？')){const rest=chars.filter(c=>c.id!==current.id);setChars(rest);setCurrentId(rest[0]?.id||'');setView('library');}}}>删除</button>
            </div>
            <div className="actions">
              <button className="primary" onClick={()=>setShowExport(true)}>导出角色包</button>
              <button onClick={()=>{setMyAssets(a=>[{id:uid(),name:current.name,tags:current.tags,snapshot:JSON.parse(JSON.stringify(current))},...a]);setNotice('已存入我的资产库，可在参考资产库复用。');}}>存入我的资产</button>
            </div>
            <p className="hint">已自动保存到本地浏览器 · v{current.version} · {new Date(current.updatedAt).toLocaleString()}</p>
          </aside>

          <section className="panels">
            {(Object.keys(LAYER_LABELS) as LayerKey[]).map(layer => (
              <div key={layer} className="panel">
                <h3>{LAYER_LABELS[layer]}{layer==='body'&&current.lockedBody&&<span className="badge gold">已锁定</span>}</h3>
                {Object.entries(OPTIONS[layer]||{}).map(([field,opts]) => (
                  <div key={field} className="field">
                    <label>{FIELD_LABELS[field]||field}</label>
                    <div className="chips">{opts.map(o =>
                      <button key={o} className={(current[layer] as Record<string,unknown>)[field]===o?'chip on':'chip'}
                        onClick={()=>setField(layer,field,o)}>{o}</button>)}</div>
                  </div>
                ))}
                {layer==='makeup' && <Slider label="妆容强度" value={current.makeup.intensity} min={0} max={100} onChange={v=>setField('makeup','intensity',v)}/>}
                {layer==='expression' && <Slider label="表情强度" value={current.expression.intensity} min={0} max={100} onChange={v=>setField('expression','intensity',v)}/>}
                {layer==='voice' && <>
                  <Slider label="音调" value={current.voice.pitch} min={0.5} max={1.6} step={0.01} onChange={v=>setField('voice','pitch',v)}/>
                  <Slider label="语速" value={current.voice.rate} min={0.6} max={1.5} step={0.01} onChange={v=>setField('voice','rate',v)}/>
                  <div className="speak"><input value={line} onChange={e=>setLine(e.target.value)} placeholder="输入台词试听"/>
                    <button className="primary" onClick={speak}>▶ 台词试听</button></div>
                  <p className="hint">浏览器语音合成真实发声；填语音模型 Key 后可换克隆音色（后续）。</p>
                </>}
                {layer==='personaLayer' && <>
                  <div className="field"><label>口头禅</label><input className="text" value={current.personaLayer.catchphrase}
                    onChange={e=>setField('personaLayer','catchphrase',e.target.value)}/></div>
                  <div className="field"><label>背景故事</label><textarea className="text" rows={3} value={current.personaLayer.background}
                    onChange={e=>setField('personaLayer','background',e.target.value)}/></div>
                </>}
              </div>
            ))}
            <div className="panel checks">
              <h3>质检 · 完整度 {completeness(current)}%</h3>
              {checks.map((ch,i)=><p key={i} className={ch.ok?'ok':'warn'}>{ch.ok?'✓':'⚠'} {ch.text}{ch.fix&&<span> — {ch.fix}</span>}</p>)}
            </div>
            <div className="panel">
              <h3>提示词编译（分层确定性）</h3>
              {([['生图提示词',prompts.image],['视频提示词',prompts.video],['配音参数',prompts.voice]] as [string,string][]).map(([l,t])=>(
                <div key={l} className="prompt"><div><b>{l}</b><button className="ghost" onClick={()=>{navigator.clipboard.writeText(t);setNotice(l+'已复制');}}>复制</button></div><p>{t}</p></div>
              ))}
            </div>
          </section>
        </main>
      )}

      {view==='assets' && (
        <main>
          <section className="create">
            <h2>参考资产库</h2>
            <p className="hint">角色卡 / 姿势 / 服装 / 发型人像 / 表情 / 妆容 分类沉淀，点「加入配方」即替换当前角色对应槽位。种子资产为自生成分类条目（示意色卡+标签+双语提示词），不含第三方图片。当前角色：<b>{current?.name}</b></p>
            <div className="create-row">
              <input value={assetQ} onChange={e=>setAssetQ(e.target.value)} placeholder="搜索资产：旗袍 / 民国 / 回眸 / 烟熏…"/>
            </div>
            <div className="chips big">
              {(['全部','我的资产',...ASSET_CATEGORIES] as const).map(cat =>
                <button key={cat} className={assetCat===cat?'chip on':'chip'} onClick={()=>setAssetCat(cat)}>
                  {cat} {cat==='全部'?allAssets.length:cat==='我的资产'?myAssets.length:allAssets.filter(a=>a.category===cat).length}
                </button>)}
            </div>
          </section>
          <section className="asset-grid">
            {filteredAssets.map(a => (
              <article key={a.id} className="asset">
                <div className="swatches">{a.colors.map((col,i)=><i key={i} style={{background:col}}/>)}</div>
                <span className="badge">{a.mine?'我的资产':a.category}</span>
                <h3>{a.name}</h3>
                <div className="tags">{a.tags.map(t=><span key={t}>{t}</span>)}</div>
                <p className="prompt-zh">{a.promptZh}</p>
                <button className="primary" onClick={()=>{
                  if(!current) return;
                  if(a.category==='服装'||a.category==='发型人像'||a.category==='妆容'||a.category==='表情'||a.category==='姿势'||a.category==='角色卡'){
                    setChars(cs=>cs.map(c=>c.id===current.id?{...a.apply(c),updatedAt:Date.now(),version:c.version+1}:c));
                    setNotice(`已加入配方：${a.name} → ${current.name}，去定妆工作室看预览。`);
                  }
                }}>加入当前角色配方</button>
              </article>
            ))}
            {filteredAssets.length===0 && <p className="hint">没有匹配资产，换个关键词。</p>}
          </section>
        </main>
      )}

      {view==='settings' && (
        <main className="settings">
          <h2>模型设置</h2>
          <p className="hint">Key 只存本地浏览器，不上传服务器。填了 Key：一句话由大模型配齐、定妆照真实生成；不填：本地规则配齐 + 示意预览。</p>
          {([['baseUrl','Base URL（OpenAI 兼容）'],['apiKey','API Key'],['model','文本模型'],['imageModel','图片模型']] as [keyof Settings,string][]).map(([k,l])=>(
            <label key={k} className="set-field">{l}
              <input type={k==='apiKey'?'password':'text'} value={settings[k]}
                onChange={e=>setSettings(s=>({...s,[k]:e.target.value}))}/></label>
          ))}
          <p className="hint">数据存储：角色与资产保存在本地浏览器（localStorage），刷新不丢；换设备不互通（后续接云端）。</p>
        </main>
      )}

      {showExport && current && (
        <div className="modal" onClick={()=>setShowExport(false)}>
          <div className="modal-box" onClick={e=>e.stopPropagation()}>
            <h3>导出角色包 · {current.name}</h3>
            <p>含全套参数、角色配方与生图/视频/配音提示词。定妆卡为三视图示意+服装拆解+色卡版式合成图。</p>
            <div className="actions">
              <button className="primary" onClick={exportJSON}>下载 JSON 角色包</button>
              <button className="primary" onClick={exportCard}>下载定妆卡 PNG</button>
              <button onClick={()=>setShowExport(false)}>关闭</button>
            </div>
          </div>
        </div>
      )}
      <footer>角匠 AI演员定妆工作室 · MVP 内部体验版 · 参考资产分类法借鉴开源参考库思路，资产为自生成种子数据</footer>
    </div>
  );
}

function Slider({label,value,min,max,step=1,onChange}:{label:string;value:number;min:number;max:number;step?:number;onChange:(v:number)=>void}) {
  return <div className="field slider"><label>{label} <b>{value}</b></label>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>;
}
