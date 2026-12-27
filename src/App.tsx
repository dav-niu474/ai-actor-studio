import { useEffect, useMemo, useRef, useState } from 'react';
import type { Character, LayerKey, Settings } from './types';
import { OPTIONS, FIELD_LABELS, PRESETS } from './data';
import { parsePersonaLocal, completeness, qualityChecks, compilePrompts, uid } from './engine';
import { SEED_ASSETS, ASSET_CATEGORIES, type Asset, type AssetCategory } from './assets';
import Figure, { type FigureView } from './Figure';

type View = 'workbench' | 'stage' | 'library' | 'assets' | 'settings';
const LS_C = 'actor-studio-characters-v1';
const LS_S = 'actor-studio-settings-v1';
const LS_A = 'actor-studio-my-assets-v1';

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}

const PARAM_TABS: { key: string; label: string; layer?: LayerKey; fields: string[]; assetCat?: AssetCategory }[] = [
  { key: 'body', label: '本体', layer: 'body', fields: ['gender','age','faceShape','eyes','skin','height','build','feature','temperament'], assetCat: '本体脸型' },
  { key: 'hair', label: '发型', layer: 'hair', fields: ['style','color','length'], assetCat: '发型' },
  { key: 'makeup', label: '妆容', layer: 'makeup', fields: ['style','lip','brow'], assetCat: '妆容' },
  { key: 'costume', label: '服装', layer: 'costume', fields: ['outfit','color','material','era'], assetCat: '服装' },
  { key: 'expression', label: '表情', layer: 'expression', fields: ['base'], assetCat: '表情' },
  { key: 'action', label: '动作', layer: 'action', fields: ['posture','gesture','signature'], assetCat: '姿势动作' },
  { key: 'voice', label: '声音', layer: 'voice', fields: ['timbre','accent','emotion'], assetCat: '声音' },
  { key: 'style', label: '画风配饰', fields: [], assetCat: '画风' },
];
const STYLES = ['写实摄影','电影胶片','日系动漫','国风水墨','3D渲染','油画','赛博霓虹','复古港风','韩系清新','暗黑哥特','水彩','像素'];
const ACCESSORIES = ['无','珍珠耳环','金耳环','项链','眼镜','墨镜','礼帽','棒球帽','发簪','步摇','围巾','手套','佩剑','折扇','耳机','面具','腰带'];

export default function App() {
  const [view, setView] = useState<View>('workbench');
  const [chars, setChars] = useState<Character[]>(() => load(LS_C, PRESETS));
  const [settings, setSettings] = useState<Settings>(() => load(LS_S, { baseUrl:'https://api.openai.com/v1', apiKey:'', model:'gpt-4o-mini', imageModel:'gpt-image-1' }));
  const [myAssets, setMyAssets] = useState<{id:string;name:string;tags:string[];snapshot:Character}[]>(() => load(LS_A, []));
  const [currentId, setCurrentId] = useState<string>(() => load<Character[]>(LS_C, PRESETS)[0]?.id || '');
  const [tab, setTab] = useState('body');
  const [personaInput, setPersonaInput] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [generated, setGenerated] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [line, setLine] = useState('好戏，才刚开始。');
  const [assetCat, setAssetCat] = useState<AssetCategory|'全部'|'我的资产'>('全部');
  const [assetQ, setAssetQ] = useState('');
  const [showExport, setShowExport] = useState(false);
  const [angle, setAngle] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [light, setLight] = useState<'warm'|'cool'|'neon'|'dark'>('warm');
  const [stageTab, setStageTab] = useState('costume');
  const drag = useRef<{x:number;v:number;on:boolean;last:number}>({x:0,v:0,on:false,last:0});
  const stageRef = useRef<HTMLDivElement>(null);
  const triRef = useRef<HTMLDivElement>(null);

  const current = chars.find(c => c.id === currentId) || chars[0];
  useEffect(() => { localStorage.setItem(LS_C, JSON.stringify(chars)); }, [chars]);
  useEffect(() => { localStorage.setItem(LS_S, JSON.stringify(settings)); }, [settings]);
  useEffect(() => { localStorage.setItem(LS_A, JSON.stringify(myAssets)); }, [myAssets]);
  useEffect(() => { window.scrollTo({top:0}); }, [view]);

  // 舞台自动旋转 + 惯性
  useEffect(() => {
    if (view !== 'stage') return;
    let raf = 0; let prev = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(50, t - prev); prev = t;
      if (!drag.current.on) {
        if (Math.abs(drag.current.v) > 0.02) {
          setAngle(a => a + drag.current.v * dt * 0.06);
          drag.current.v *= Math.pow(0.94, dt / 16);
        } else if (autoRotate) setAngle(a => a + dt * 0.045);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [view, autoRotate]);

  useEffect(() => {
    if (view !== 'stage') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setAngle(a => a - 15);
      if (e.key === 'ArrowRight') setAngle(a => a + 15);
      if (e.key === ' ') { e.preventDefault(); setAutoRotate(v => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);

  function update(fn: (c: Character) => Character) {
    if (!current) return;
    setChars(cs => cs.map(c => c.id === current.id ? { ...fn(JSON.parse(JSON.stringify(c))), updatedAt: Date.now(), version: c.version + 1 } : c));
  }
  function setField(layer: LayerKey, field: string, value: string | number) {
    update(c => { (c[layer] as Record<string,unknown>)[field] = value; return c; });
  }
  function applyAsset(a: Asset) {
    if (!current) return;
    setChars(cs => cs.map(c => c.id === current.id ? { ...a.apply(c), updatedAt: Date.now(), version: c.version + 1 } : c));
    setNotice(`已应用参考：${a.name}`);
  }

  async function createFromPersona() {
    const input = personaInput.trim();
    if (!input) { setNotice('先输入一句话人设，如：民国上海滩女特工，冷艳，能打'); return; }
    let c: Character;
    if (settings.apiKey) {
      setBusy('Agent 正在配齐参考参数…');
      try {
        const res = await fetch(`${settings.baseUrl.replace(/\/$/,'')}/chat/completions`, {
          method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${settings.apiKey}`},
          body: JSON.stringify({ model: settings.model, messages:[
            {role:'system',content:'你是专业造型团队。根据一句话人设，只输出JSON，字段：name,tags(array),style,accessory,body{gender,age,faceShape,eyes,skin,height,build,feature,temperament},hair{style,color,length},makeup{style,intensity,lip,brow},costume{outfit,material,color,era},expression{base,intensity},voice{timbre,pitch,rate,accent,emotion},action{posture,gesture,signature},personaLayer{personality,speech,catchphrase,background}。值用中文短词。'},
            {role:'user',content:input}], response_format:{type:'json_object'} }),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(text);
        const parsed = JSON.parse(JSON.parse(text).choices[0].message.content);
        const base = parsePersonaLocal(input);
        c = { ...base, ...parsed, id: uid(), persona: input, example:false,
          body:{...base.body,...parsed.body}, hair:{...base.hair,...parsed.hair},
          makeup:{...base.makeup,...parsed.makeup}, costume:{...base.costume,...parsed.costume},
          expression:{...base.expression,...parsed.expression}, voice:{...base.voice,...parsed.voice},
          action:{...base.action,...parsed.action}, personaLayer:{...base.personaLayer,...parsed.personaLayer} };
        setNotice('大模型已配齐参数，三视图已更新。');
      } catch (e) {
        c = parsePersonaLocal(input);
        setNotice(`大模型调用失败，已用本地规则配齐。错误原文：${String(e).slice(0,300)}`);
      } finally { setBusy(''); }
    } else {
      c = parsePersonaLocal(input);
      setNotice('本地智能配齐（规则引擎）。设置里填 API Key 后由大模型生成。');
    }
    setChars(cs => [c, ...cs]); setCurrentId(c.id); setGenerated(false); setView('workbench');
  }

  function generateCharacter() {
    setGenerating(true); setGenerated(false);
    setTimeout(() => { setGenerating(false); setGenerated(true);
      setNotice(`角色「${current?.name}」已生成：三视图定妆 + 角色档案完成，满意就进入 360° 舞台。`); }, 900);
  }

  async function generateImage() {
    if (!current) return;
    if (!settings.apiKey) { setNotice('当前为示意预览。设置里填图片模型 Key 后生成真人三视图定妆图。'); return; }
    if (!confirm(`将生成 1 张三视图定妆图（模型 ${settings.imageModel}），按供应商单价计费。继续？`)) return;
    setBusy('正在生成三视图定妆图（1张）…');
    try {
      const res = await fetch(`${settings.baseUrl.replace(/\/$/,'')}/images/generations`, {
        method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${settings.apiKey}`},
        body: JSON.stringify({ model: settings.imageModel, prompt: compilePrompts(current).image, n: 1, size: '1536x1024' }),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(text);
      const d = JSON.parse(text).data?.[0];
      const url = d?.url || (d?.b64_json ? `data:image/png;base64,${d.b64_json}` : '');
      if (!url) throw new Error(text.slice(0,300));
      update(c => { c.imageUrl = url; return c; });
      setNotice('三视图定妆图已生成。');
    } catch (e) { setNotice(`生成失败，错误原文：${String(e).slice(0,400)}`); }
    finally { setBusy(''); }
  }

  function speak() {
    if (!current) return;
    const u = new SpeechSynthesisUtterance(line || current.personaLayer.catchphrase);
    u.lang = 'zh-CN'; u.pitch = Math.max(0, Math.min(2, current.voice.pitch)); u.rate = Math.max(0.5, Math.min(2, current.voice.rate));
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    setNotice(`正在试听：${current.voice.timbre}（浏览器语音合成）`);
  }

  function download(blob: Blob, name: string) {
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  function exportJSON() {
    if (!current) return;
    const pack = { spec:'actor-pack/2.0', exportedAt:new Date().toISOString(), character: current, prompts: compilePrompts(current),
      recipe:{ body:current.body, hair:current.hair, makeup:current.makeup, costume:current.costume, expression:current.expression,
        voice:current.voice, action:current.action, style:current.style, accessory:current.accessory } };
    download(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}), `${current.name}-角色包.json`);
  }
  function exportCard() {
    if (!current) return;
    const svgs = triRef.current?.querySelectorAll('svg');
    const canvas = document.createElement('canvas'); canvas.width=1500; canvas.height=900;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle='#0b0c12'; ctx.fillRect(0,0,1500,900);
    ctx.fillStyle='#f2ead8'; ctx.font='bold 46px sans-serif'; ctx.fillText(`${current.name} · 三视图定妆卡`,56,78);
    ctx.fillStyle='#9aa0b4'; ctx.font='24px sans-serif'; ctx.fillText(current.persona.slice(0,40),56,120);
    const drawInfo = () => {
      ctx.font='23px sans-serif'; ctx.fillStyle='#c8ccda';
      const lines=[`本体 ${current.body.gender} ${current.body.age} ${current.body.faceShape} ${current.body.temperament}　发型 ${current.hair.color}${current.hair.style}　妆容 ${current.makeup.style}`,
        `服装 ${current.costume.color}${current.costume.material}${current.costume.outfit}（${current.costume.era}）　表情 ${current.expression.base}　动作 ${current.action.signature}`,
        `声音 ${current.voice.timbre} ${current.voice.accent}　画风 ${current.style||'写实摄影'}　配饰 ${current.accessory||'无'}`];
      lines.forEach((l,i)=>ctx.fillText(l,56,800+i*36));
      canvas.toBlob(b=>b&&download(b,`${current.name}-三视图定妆卡.png`));
    };
    if (svgs && svgs.length) {
      let done = 0;
      svgs.forEach((svg,i) => {
        const img = new Image();
        img.onload = () => { ctx.drawImage(img, 120+i*440, 150, 340, 600); if (++done===svgs.length) drawInfo(); };
        img.onerror = () => { if (++done===svgs.length) drawInfo(); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      });
    } else drawInfo();
  }

  const allAssets: Asset[] = useMemo(() => [
    ...myAssets.map(m => ({ id:m.id, category:'角色卡' as AssetCategory, name:`我的资产 · ${m.name}`, tags:m.tags, mine:true,
      promptZh:`我的角色资产：${m.name}`, promptEn:`my actor asset: ${m.name}`, colors:['#8b7cf6','#23232a'],
      apply:(c:Character)=>{ const keep={id:c.id,name:c.name}; return {...JSON.parse(JSON.stringify(m.snapshot)),...keep,example:false}; } })),
    ...SEED_ASSETS,
  ], [myAssets]);
  const filteredAssets = allAssets.filter(a =>
    (assetCat==='全部' || (assetCat==='我的资产' ? a.mine : a.category===assetCat)) &&
    (!assetQ || (a.name+a.tags.join(' ')+a.promptZh).toLowerCase().includes(assetQ.toLowerCase())));

  const checks = current ? qualityChecks(current) : [];
  const prompts = current ? compilePrompts(current) : {image:'',video:'',voice:''};
  const activeTab = PARAM_TABS.find(t => t.key === tab) || PARAM_TABS[0];
  const tabAssets = activeTab.assetCat ? allAssets.filter(a => a.category === activeTab.assetCat) : [];

  // 360 角度 -> 视角
  const norm = ((angle % 360) + 360) % 360;
  const stageView: FigureView = norm < 28 || norm >= 332 ? 'front'
    : norm < 68 || norm >= 292 ? 'three-quarter'
    : norm < 112 || norm >= 248 ? 'side' : 'back';
  const flip = norm > 180 ? -1 : 1;
  const squash = 0.72 + 0.28 * Math.abs(Math.cos(norm * Math.PI / 180));

  const chipRow = (layer: LayerKey, field: string) => (
    <div className="field" key={field}>
      <label>{FIELD_LABELS[field] || field}</label>
      <div className="chips">{(OPTIONS[layer]?.[field] || []).map(o =>
        <button key={o} className={(current[layer] as Record<string,unknown>)[field]===o?'chip on':'chip'}
          onClick={()=>setField(layer,field,o)}>{o}</button>)}</div>
    </div>
  );

  if (!current) return <div className="app"><p style={{padding:40}}>暂无角色，请刷新。</p></div>;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><span className="logo">角</span>
          <div><h1>角匠</h1><p>AI 演员 · 三视图定妆 × 360° 舞台</p></div></div>
        <nav>
          {([['workbench','三视图工作台'],['stage','360° 舞台'],['assets',`参考素材库 ${allAssets.length}`],['library','我的角色'],['settings','设置']] as [View,string][]).map(([v,l]) =>
            <button key={v} className={view===v?'nav on':'nav'} onClick={()=>setView(v)}>{l}</button>)}
        </nav>
      </header>
      {notice && <div className="notice">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
      {busy && <div className="notice busy">{busy}</div>}

      {view==='workbench' && (
        <main className="workbench">
          <aside className="params">
            <div className="persona-box">
              <label>一句话快速配齐（可选）</label>
              <div className="persona-row">
                <input value={personaInput} onChange={e=>setPersonaInput(e.target.value)}
                  onKeyDown={e=>e.key==='Enter'&&createFromPersona()}
                  placeholder="民国上海滩女特工，冷艳，能打" />
                <button className="primary" onClick={createFromPersona}>配齐</button>
              </div>
              <p className="hint">{settings.apiKey ? `大模型 ${settings.model} 解析` : '本地规则配齐 · 设置填 Key 后大模型生成'}</p>
            </div>
            <div className="param-tabs">
              {PARAM_TABS.map(t =>
                <button key={t.key} className={tab===t.key?'ptab on':'ptab'} onClick={()=>setTab(t.key)}>{t.label}</button>)}
            </div>
            <div className="param-body" key={tab}>
              {activeTab.layer && activeTab.fields.map(f => chipRow(activeTab.layer!, f))}
              {tab==='makeup' && <Slider label="妆容强度" value={current.makeup.intensity} min={0} max={100} onChange={v=>setField('makeup','intensity',v)}/>}
              {tab==='expression' && <Slider label="表情强度" value={current.expression.intensity} min={0} max={100} onChange={v=>setField('expression','intensity',v)}/>}
              {tab==='voice' && <>
                <Slider label="音调" value={current.voice.pitch} min={0.5} max={1.6} step={0.01} onChange={v=>setField('voice','pitch',v)}/>
                <Slider label="语速" value={current.voice.rate} min={0.6} max={1.5} step={0.01} onChange={v=>setField('voice','rate',v)}/>
                <div className="speak"><input value={line} onChange={e=>setLine(e.target.value)} placeholder="输入台词试听"/>
                  <button className="primary" onClick={speak}>▶ 试听</button></div>
              </>}
              {tab==='style' && <>
                <div className="field"><label>画风</label><div className="chips">{STYLES.map(s =>
                  <button key={s} className={(current.style||'写实摄影')===s?'chip on':'chip'}
                    onClick={()=>update(c=>{c.style=s;return c;})}>{s}</button>)}</div></div>
                <div className="field"><label>配饰</label><div className="chips">{ACCESSORIES.map(s =>
                  <button key={s} className={(current.accessory||'无')===s?'chip on':'chip'}
                    onClick={()=>update(c=>{c.accessory=s;return c;})}>{s}</button>)}</div></div>
              </>}
              {tabAssets.length > 0 && <>
                <div className="asset-strip-head"><span>参考素材 · {activeTab.assetCat}（{tabAssets.length}）</span>
                  <button className="ghost" onClick={()=>{setAssetCat(activeTab.assetCat!);setView('assets');}}>全部 →</button></div>
                <div className="asset-strip">
                  {tabAssets.slice(0, 40).map(a => (
                    <button key={a.id} className="asset-mini" title={a.promptZh} onClick={()=>applyAsset(a)}>
                      <span className="swatches">{a.colors.slice(0,3).map((col,i)=><i key={i} style={{background:col}}/>)}</span>
                      <span>{a.name}</span>
                    </button>))}
                </div>
              </>}
            </div>
          </aside>

          <section className="tri-stage">
            <div className="tri-head">
              <div>
                <input className="name" value={current.name} onChange={e=>update(c=>{c.name=e.target.value;return c;})} />
                <p className="persona">{current.persona} · 完整度 {completeness(current)}% · v{current.version}{current.example?' · 示例':''}</p>
              </div>
              <div className="tri-actions">
                <button onClick={generateImage}>生成真人三视图图</button>
                <button onClick={()=>setShowExport(true)}>导出角色包</button>
              </div>
            </div>
            {current.imageUrl
              ? <div className="tri-photo"><img src={current.imageUrl} alt={`${current.name}三视图定妆图`}/><p className="hint">AI 生成三视图定妆图</p></div>
              : <div className={`tri-view ${generating?'generating':''}`} ref={triRef}>
                  {(['front','side','back'] as FigureView[]).map((v,i) => (
                    <figure key={v} className="tri-cell" style={{animationDelay:`${i*0.12}s`}}>
                      <div className="tri-figure"><Figure c={current} view={v} height={520}/></div>
                      <figcaption>{v==='front'?'正面 FRONT':v==='side'?'侧面 SIDE':'背面 BACK'}</figcaption>
                    </figure>))}
                  {generating && <div className="scanline"/>}
                </div>}
            <p className="hint center">{current.imageUrl ? '' : '示意预览：参数化人物随参考参数实时变化。设置填图片模型 Key 后可生成真人三视图。'}</p>
            <div className="recipe-line">
              {current.body.temperament}{current.body.gender} · {current.hair.color}{current.hair.style} · {current.makeup.style} · {current.costume.color}{current.costume.outfit} · {current.expression.base} · {current.action.signature} · {current.voice.timbre} · {current.style||'写实摄影'}
            </div>
            <div className="cta-row">
              <button className="cta" onClick={generateCharacter} disabled={generating}>
                {generating ? '生成中…' : generated ? '重新生成角色' : '生成角色'}</button>
              <button className={`cta stage-cta ${generated?'ready':''}`} onClick={()=>{setView('stage');setAutoRotate(true);}}>
                进入 360° 舞台 →</button>
            </div>
            {generated && <div className="dossier">
              <h3>角色档案 · {current.name}</h3>
              <p>{current.personaLayer.background}</p>
              <p>性格 {current.personaLayer.personality} · 说话 {current.personaLayer.speech} · 口头禅「{current.personaLayer.catchphrase}」</p>
              <div className="checks">{checks.map((ch,i)=>
                <span key={i} className={ch.ok?'ok':'warn'}>{ch.ok?'✓':'⚠'} {ch.text}{ch.fix?`（${ch.fix}）`:''}</span>)}</div>
              <details><summary>提示词编译（生图 / 视频 / 配音）</summary>
                {([['生图',prompts.image],['视频',prompts.video],['配音',prompts.voice]] as [string,string][]).map(([l,t])=>(
                  <p key={l} className="prompt"><b>{l}</b> {t}
                    <button className="ghost" onClick={()=>{navigator.clipboard.writeText(t);setNotice(l+'提示词已复制');}}>复制</button></p>))}
              </details>
            </div>}
          </section>
        </main>
      )}

      {view==='stage' && (
        <main className={`stage-page light-${light}`} ref={stageRef}>
          <div className="stage-top">
            <button className="ghost light" onClick={()=>setView('workbench')}>← 回三视图工作台</button>
            <div className="stage-title"><b>{current.name}</b><span>{Math.round(norm)}° · {stageView==='front'?'正面':stageView==='side'?'侧面':stageView==='back'?'背面':'斜侧'}</span></div>
            <div className="stage-tools">
              <button className={autoRotate?'tool on':'tool'} onClick={()=>setAutoRotate(v=>!v)}>{autoRotate?'⏸ 暂停旋转':'▶ 自动旋转'}</button>
              {([['warm','暖光'],['cool','冷光'],['neon','霓虹'],['dark','暗场']] as const).map(([k,l]) =>
                <button key={k} className={light===k?'tool on':'tool'} onClick={()=>setLight(k)}>{l}</button>)}
              <button className="tool" onClick={()=>stageRef.current?.requestFullscreen?.()}>⛶ 全屏展示</button>
              <button className="tool" onClick={()=>setShowExport(true)}>导出</button>
            </div>
          </div>

          <div className="stage-floor"
            onPointerDown={e=>{drag.current={x:e.clientX,v:0,on:true,last:performance.now()};(e.target as HTMLElement).setPointerCapture?.(e.pointerId);}}
            onPointerMove={e=>{ if(!drag.current.on) return;
              const now=performance.now(); const dx=e.clientX-drag.current.x;
              drag.current.v = dx/Math.max(1,now-drag.current.last)*16;
              drag.current.x=e.clientX; drag.current.last=now;
              setAngle(a=>a+dx*0.45); }}
            onPointerUp={()=>{drag.current.on=false;}}
            onPointerCancel={()=>{drag.current.on=false;}}>
            <div className="spotlight"/>
            <div className="ring ring1"/><div className="ring ring2"/>
            <div className="dial" style={{transform:`rotate(${-angle}deg)`}}>
              {Array.from({length:24}).map((_,i)=><i key={i} style={{transform:`rotate(${i*15}deg) translateY(-248px)`}} className={i%6===0?'major':''}/>)}
            </div>
            <div className="stage-figure" style={{transform:`scaleX(${flip*squash})`}}>
              <Figure c={current} view={stageView} height={560}/>
            </div>
            <div className="stage-reflection" style={{transform:`scaleX(${flip*squash}) scaleY(-1)`}}>
              <Figure c={current} view={stageView} height={560}/>
            </div>
            <p className="drag-hint">← 拖拽旋转 360° · 方向键微调 · 空格自动旋转 →</p>
            <p className="stage-note">示意舞台：多视角参数化人物模拟旋转{settings.apiKey?'，可回工作台生成真人三视图图':''}</p>
          </div>

          <div className="stage-panel">
            <div className="param-tabs">
              {PARAM_TABS.filter(t=>['costume','makeup','hair','expression','action'].includes(t.key)).map(t =>
                <button key={t.key} className={stageTab===t.key?'ptab on':'ptab'} onClick={()=>setStageTab(t.key)}>{t.label}</button>)}
              <button className="ptab" onClick={speak}>▶ 声音试听</button>
            </div>
            <div className="stage-chips" key={stageTab}>
              {(() => { const t = PARAM_TABS.find(x=>x.key===stageTab)!;
                return t.layer ? t.fields.map(f => chipRow(t.layer!, f)) : null; })()}
            </div>
          </div>
        </main>
      )}

      {view==='assets' && (
        <main className="page">
          <h2>参考素材库 <span className="count">{allAssets.length} 条</span></h2>
          <p className="hint">本体脸型 / 发型 / 妆容 / 服装 / 姿势动作 / 表情 / 声音 / 配饰 / 画风 / 角色卡，点选直接应用到当前角色「{current.name}」的三视图参数。种子资产为自生成结构化条目（标签+双语提示词+色卡），不含第三方图片。</p>
          <div className="persona-row search">
            <input value={assetQ} onChange={e=>setAssetQ(e.target.value)} placeholder="搜索素材：旗袍 / 民国 / 回眸 / 烟熏 / 佩剑 / 赛博…"/>
          </div>
          <div className="chips big">
            {(['全部','我的资产',...ASSET_CATEGORIES] as const).map(cat =>
              <button key={cat} className={assetCat===cat?'chip on':'chip'} onClick={()=>setAssetCat(cat)}>
                {cat} {cat==='全部'?allAssets.length:cat==='我的资产'?myAssets.length:allAssets.filter(a=>a.category===cat).length}
              </button>)}
          </div>
          <section className="asset-grid">
            {filteredAssets.slice(0, 240).map(a => (
              <article key={a.id} className="asset">
                <div className="swatches big">{a.colors.map((col,i)=><i key={i} style={{background:col}}/>)}</div>
                <span className="badge">{a.mine?'我的资产':a.category}</span>
                <h3>{a.name}</h3>
                <div className="tags">{a.tags.slice(0,5).map(t=><span key={t}>{t}</span>)}</div>
                <p className="prompt-zh">{a.promptZh}</p>
                <button className="primary" onClick={()=>{applyAsset(a); setView('workbench');}}>应用到三视图</button>
              </article>))}
          </section>
          {filteredAssets.length > 240 && <p className="hint">已显示前 240 条，共 {filteredAssets.length} 条，用搜索/分类缩小范围。</p>}
          {filteredAssets.length===0 && <p className="hint">没有匹配素材，换个关键词。</p>}
        </main>
      )}

      {view==='library' && (
        <main className="page">
          <h2>我的角色</h2>
          <section className="grid">
            {chars.map(c => (
              <article key={c.id} className="card" onClick={()=>{setCurrentId(c.id);setGenerated(false);setView('workbench');}}>
                <div className="card-img">{c.imageUrl ? <img src={c.imageUrl} alt={c.name}/> : <Figure c={c} view="front" height={240}/>}</div>
                <div className="card-body">
                  <h3>{c.name} {c.example && <span className="badge">示例</span>}</h3>
                  <p>{c.persona}</p>
                  <div className="tags">{c.tags.map(t=><span key={t}>{t}</span>)}</div>
                  <p className="hint">完整度 {completeness(c)}% · v{c.version}</p>
                  <div className="card-actions" onClick={e=>e.stopPropagation()}>
                    <button onClick={()=>{setCurrentId(c.id);setView('stage');setAutoRotate(true);}}>360° 舞台</button>
                    <button onClick={()=>{const n=JSON.parse(JSON.stringify(c));n.id=uid();n.name+=' 副本';n.example=false;setChars(cs=>[n,...cs]);}}>复制</button>
                    <button onClick={()=>{setMyAssets(a=>[{id:uid(),name:c.name,tags:c.tags,snapshot:JSON.parse(JSON.stringify(c))},...a]);setNotice('已存入我的资产。');}}>存资产</button>
                    {!c.example && <button className="danger" onClick={()=>{if(confirm('删除该角色？'))setChars(cs=>cs.filter(x=>x.id!==c.id));}}>删除</button>}
                  </div>
                </div>
              </article>))}
          </section>
        </main>
      )}

      {view==='settings' && (
        <main className="page settings">
          <h2>模型设置</h2>
          <p className="hint">Key 只存本地浏览器，不上传服务器。填了 Key：一句话大模型配齐、真人三视图图生成；不填：本地规则 + 示意预览。</p>
          {([['baseUrl','Base URL（OpenAI 兼容）'],['apiKey','API Key'],['model','文本模型'],['imageModel','图片模型']] as [keyof Settings,string][]).map(([k,l])=>(
            <label key={k} className="set-field">{l}
              <input type={k==='apiKey'?'password':'text'} value={settings[k]}
                onChange={e=>setSettings(s=>({...s,[k]:e.target.value}))}/></label>
          ))}
          <p className="hint">角色与资产保存在本地浏览器（localStorage），刷新不丢；换设备不互通。</p>
        </main>
      )}

      {showExport && (
        <div className="modal" onClick={()=>setShowExport(false)}>
          <div className="modal-box" onClick={e=>e.stopPropagation()}>
            <h3>导出角色包 · {current.name}</h3>
            <p>JSON 含全套参考参数、角色配方与生图/视频/配音提示词；定妆卡为正/侧/背三视图合成图。</p>
            <div className="cta-row">
              <button className="primary" onClick={exportJSON}>下载 JSON 角色包</button>
              <button className="primary" onClick={exportCard}>下载三视图定妆卡 PNG</button>
              <button onClick={()=>setShowExport(false)}>关闭</button>
            </div>
          </div>
        </div>
      )}
      <footer>角匠 · 三视图设计工作台 × 360° 旋转舞台 · 参考素材为自生成结构化种子库</footer>
    </div>
  );
}

function Slider({label,value,min,max,step=1,onChange}:{label:string;value:number;min:number;max:number;step?:number;onChange:(v:number)=>void}) {
  return <div className="field slider"><label>{label} <b>{value}</b></label>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>;
}
