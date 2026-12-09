import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Activity,ArrowDownToLine,Box,ChevronDown,CloudRain,Crosshair,Dna,Droplets,FlaskConical,Focus,GitFork,Globe2,Leaf,Map as MapIcon,Mountain,MousePointer2,Pause,Play,Plus,RotateCcw,Save,Settings2,SkipForward,Sun,Thermometer,Trash2,Waves,Zap} from 'lucide-react'
import {WorldCanvas} from './WorldCanvas'
import {Inspector,Read,type Tab} from './Inspector'
import {Analytics} from './Analytics'
import {biomes,width,height} from './sim/environment'
import {distance,parameterCount,traitNames} from './sim/genetics'
import {presets,experiment,type Subject} from './sim/lab'
import type {Creature,Settings} from './sim/world'
import {csv,download,loadWorld,saveWorld} from './storage'
import type {Registry,Snapshot} from './types'
import './style.css'
const tools = [['Inspect',MousePointer2],['Spawn creature',Plus],['Predator',Focus],['Add food',Leaf],['Remove food',Trash2],['Paint terrain',MapIcon],['Obstacle',Box],['Isolate region',Crosshair],['Remove creature',Trash2],['Disaster',Zap]] as const
const settings: [keyof Settings,string,number,number,number][]=[['temperature','Temperature offset',-35,35,1],['regen','Food regeneration',0,8,.1],['mutation','Mutation probability',0,1,.005],['strength','Mutation strength',0,1,.01],['cost','Reproduction cost',10,85,1],['limit','Population limit',20,1000,5]]
type Results=ReturnType<typeof experiment>
const genomeData=(c:Creature)=>({id:c.id,name:c.name,generation:c.generation,predator:c.predator,traits:c.dna.traits,weights:Array.from(c.dna.weights)})
function Lab({s,registry,send,results,busy,setBusy,reference}:{s:Snapshot;registry:Registry[];send:(m:object)=>void;results:Results;busy:boolean;setBusy:(v:boolean)=>void;reference?:Creature}){
  const [b,setB]=useState(0),[preset,setPreset]=useState(presets[0]),[trials,setTrials]=useState(3),[ticks,setTicks]=useState(600)
  const a=s.selected
  const [imported,setImported]=useState<Subject>(),[importError,setImportError]=useState('')
  async function importGenome(file:File){
    try{
      const data=JSON.parse(await file.text())
      if(typeof data.name!=='string'||typeof data.predator!=='boolean'||!Array.isArray(data.weights)||data.weights.length!==parameterCount||!data.weights.every((n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=3)||!Array.isArray(data.traits)||data.traits.length!==traitNames.length||!data.traits.every((n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1))throw new Error('Invalid genome')
      setImported({name:data.name.slice(0,80),predator:data.predator,dna:{weights:Float32Array.from(data.weights),traits:data.traits}})
      setB(-1);setImportError('')
    }catch{setImportError('Choose a valid MY WORLD genome JSON file.')}
  }
  return <section className="standalone panel">
    <div className="pane-heading"><span><FlaskConical size={16}/> EVOLUTION LAB</span></div><div className="lab-body"><h2>Controlled trials</h2><p>Run paired ecosystems with matching seeds to compare survival and reproduction across repeated trials.</p>
    <div className="lab-form"><label>Genome A<select value={a?.id??0} onChange={e=>send({type:'select',id:+e.target.value})}>{registry.map(r=><option key={r.id} value={r.id}>{r.name} · G{r.generation+1}</option>)}</select></label><label>Genome B<select value={b} onChange={e=>{setB(+e.target.value);send({type:'compare',id:+e.target.value})}}><option value={0}>Random controls</option>{imported&&<option value={-1}>{imported.name} · Imported</option>}{registry.map(r=><option key={r.id} value={r.id}>{r.name} · G{r.generation+1}</option>)}</select></label><label>Environment<select value={preset} onChange={e=>setPreset(e.target.value)}>{presets.map(p=><option key={p}>{p}</option>)}</select></label><label>Replicates<input type="number" min="1" max="8" value={trials} onChange={e=>setTrials(+e.target.value)}/></label><label>Ticks per trial<input type="number" min="100" max="2000" step="100" value={ticks} onChange={e=>setTicks(+e.target.value)}/></label></div>
    <div className="actions"><button className="primary" disabled={!a||busy} onClick={()=>{setBusy(true);send({type:'lab',seed:s.seed,a:a?.id,b,imported:b===-1?imported:undefined,preset,trials:Math.min(8,Math.max(1,trials)),ticks:Math.min(2000,Math.max(100,ticks))})}}><Play size={15}/>{busy?'Running trials…':'Run trials'}</button><button disabled={!a} onClick={()=>a&&download('genome-'+a.id+'.json',JSON.stringify(genomeData(a)))}>Genome JSON</button><button disabled={!a} onClick={()=>a&&download('genome-'+a.id+'.csv',csv([...a.dna.traits.map((value,index)=>({kind:'trait',index,value})),...Array.from(a.dna.weights,(value,index)=>({kind:'network',index,value}))]),'text/csv')}>Genome CSV</button></div>
    <label className="import-field">Import genome JSON <input type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];if(file)void importGenome(file)}}/></label>{importError&&<p role="alert">{importError}</p>}
    {a&&reference?.id===b&&<div className="lab-compare"><Read label="Genetic distance" value={distance(a.dna,reference.dna).toFixed(5)}/><Read label="Generation difference" value={a.generation-reference.generation}/><Read label="Mean absolute network parameter difference" value={(a.dna.weights.reduce((sum,x,i)=>sum+Math.abs(x-reference.dna.weights[i]),0)/a.dna.weights.length).toFixed(5)}/>{traitNames.map((t,i)=><Read key={t} label={t+' difference'} value={(a.dna.traits[i]-reference.dna.traits[i]).toFixed(4)}/>)}</div>}
    {!!results.length&&<><div className="actions"><button onClick={()=>download('trial-results.json',JSON.stringify(results,null,2))}>Results JSON</button><button onClick={()=>download('trial-results.csv',csv(results),'text/csv')}>Results CSV</button></div><table><thead><tr>{['Trial','Group','Genome','Survivors','Births','Observed lifespan','Descendants'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{results.map(r=><tr key={r.trial+r.group}><td>{r.trial}</td><td>{r.group}</td><td>{r.genome}</td><td>{r.survivors}</td><td>{r.births}</td><td>{r.lifespan.toFixed(1)}</td><td>{r.descendants}</td></tr>)}</tbody></table></>}
  </div></section>
}
function App(){
  const worker=useRef<Worker|null>(null), [state,setState]=useState<Snapshot>(),[registry,setRegistry]=useState<Registry[]>([])
  const [running,setRunning]=useState(true),[speed,setSpeed]=useState(1),[seed,setSeed]=useState(42097),[tool,setTool]=useState<string>('Inspect'),[biome,setBiome]=useState(0)
  const [view,setView]=useState('Ecosystem'),[tab,setTab]=useState<Tab>('Overview'),[vision,setVision]=useState(false),[trail,setTrail]=useState(false),[tracking,setTracking]=useState(false)
  const [reference,setReference]=useState<Creature>(),[toast,setToast]=useState(''),[query,setQuery]=useState(''),[results,setResults]=useState<Results>([]),[busy,setBusy]=useState(false)
  useEffect(()=>{
    const w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});worker.current=w
    const lab=new Worker(new URL('./lab.worker.ts',import.meta.url),{type:'module'})
    lab.onmessage=({data})=>{setResults(data);setBusy(false)}
    lab.onerror=()=>{setToast('Trial worker error');setBusy(false)}
    w.onmessage=({data:m})=>{
      if(m.type==='state'){setState(previous=>({...m,stats:m.stats??previous?.stats??[]}));if(m.registry)setRegistry(m.registry)}
      if(m.type==='notice')setToast(m.message)
      if(m.type==='reference')setReference(m.creature)
      if(m.type==='save')void saveWorld(m.world).then(()=>setToast('Simulation saved locally')).catch(()=>setToast('Local save failed'))
      if(m.type==='lab-input')lab.postMessage(m.request)
      if(m.type==='error'){setToast(m.message);setBusy(false)}
    }
    w.onerror=()=>{setToast('Simulation worker error');setBusy(false)}
    return()=>{w.terminate();lab.terminate()}
  },[])
  useEffect(()=>{if(toast){const timeout=setTimeout(()=>setToast(''),3200);return()=>clearTimeout(timeout)}},[toast])
  const send=(m:object)=>worker.current?.postMessage(m)
  const select=(id:number)=>send({type:'select',id})
  const config=(value:Partial<Settings>)=>send({type:'settings',value})
  if(!state)return <div className="loading">{toast||'Initializing ecosystem…'}</div>
  const weather=state.weather,sample=state.stats.at(-1),pop=state.creatures.length,generation=state.creatures.reduce((n,c)=>Math.max(n,c.generation),0)
  return <>
    <header className="topbar"><div className="brand"><div className="logo"><Globe2 size={23}/></div><div><h1>MY WORLD<span>.</span></h1><small>ARTIFICIAL LIFE OBSERVATORY</small></div></div>
    <nav>{([['Ecosystem',Globe2],['Lineage',GitFork],['Evolution Lab',FlaskConical]] as const).map(([name,Icon])=><button key={name} className={view===name?'active':''} onClick={()=>setView(name)}><Icon size={15}/>{name}</button>)}</nav><div className="header-right"><span className="online"><i/> SIMULATION ONLINE</span><button title="Save simulation" onClick={()=>send({type:'save'})}><Save size={16}/></button><button title="Load simulation" onClick={()=>void loadWorld().then(world=>{if(world){setSeed((world as {seed:number}).seed);send({type:'load',world});setToast('Simulation loaded')}else setToast('No saved simulation')}).catch(error=>setToast(error instanceof Error?error.message:'Local load failed'))}><ArrowDownToLine size={17}/></button></div></header>
    <main>
      <div className="command"><div><div className="eyebrow"><span/> WORLD OBSERVATORY</div><h2>{view==='Ecosystem'?'Ecosystem':view==='Lineage'?'Lineage registry':'Evolution laboratory'}</h2></div><div className="transport">
        <button className="primary" onClick={()=>{setRunning(!running);send({type:'play',value:!running})}}>{running?<Pause size={15}/>:<Play size={15}/>} {running?'Pause':'Play'}</button>
        <button title="Single step" onClick={()=>{setRunning(false);send({type:'step'})}}><SkipForward size={16}/></button>
        <button title="Restart with selected seed" onClick={()=>{send({type:'restart',seed});setReference(undefined);setToast('World restarted')}}><RotateCcw size={16}/></button>
        <span className="divider"/><label className="speed"><span>SPEED</span><select aria-label="Simulation speed" value={speed} onChange={e=>{setSpeed(+e.target.value);send({type:'speed',value:+e.target.value})}}>{[1,2,5,10,50,0].map(x=><option key={x} value={x}>{x?x+'×':'MAX'}</option>)}</select></label>
      </div></div>
      <div className="kpis">
        {([[Activity,'Population',pop,'#6ee8ac'],[Dna,'Generation','G'+(generation+1),'#74ccdc'],[Leaf,'Food sources',state.food.length,'#bedb78'],[Thermometer,'Temperature',weather.temp.toFixed(1)+' °C','#e6ae75'],[weather.rain>.4?CloudRain:Sun,'Weather',weather.rain>.4?'Rain':weather.daylight<.45?'Night':'Clear','#79cfda'],[Waves,'Season',weather.season>.55?'Summer':weather.season<-.55?'Winter':Math.cos(state.tick/1600)>0?'Spring':'Autumn','#a5b8cd']] as const).map(([Icon,label,value,color])=><div className="kpi" key={label}><div className="kpi-icon" style={{color}}><Icon size={17}/></div><div><span>{label}</span><strong>{value}</strong></div></div>)}
      </div>
      {view==='Ecosystem'&&<div className="workspace">
        <aside className="god panel"><div className="pane-heading"><span><Zap size={15}/> GOD MODE</span></div><div className="toolgroup"><div className="section-label">WORLD TOOLS</div>
          {tools.map(([name,Icon])=><button key={name} className={tool===name?'active':''} onClick={()=>setTool(name)}><Icon size={15}/>{name}</button>)}
          {tool==='Paint terrain'&&<label className="terrain-field">Terrain<select value={biome} onChange={e=>setBiome(+e.target.value)}>{biomes.slice(0,5).map((b,i)=><option value={i} key={b}>{b}</option>)}</select></label>}
        </div><div className="god-lower"><button className={state.settings.drought?'active':''} onClick={()=>config({drought:!state.settings.drought})}><Droplets size={15}/> Drought <i className={'switch '+(state.settings.drought?'on':'')}/></button>
        <details><summary><Settings2 size={15}/> Parameters <ChevronDown size={12}/></summary><div className="sliders">{settings.map(([key,label,min,max,step])=><label key={key}>{label}<output>{state.settings[key]}</output><input type="range" min={min} max={max} step={step} value={Number(state.settings[key])} onChange={e=>config({[key]:+e.target.value})}/></label>)}<label>Seed<input type="number" value={seed} onChange={e=>setSeed(+e.target.value)}/></label><button onClick={()=>send({type:'resetTerrain'})}>Reset environment</button></div></details></div></aside>
        <section className="habitat panel"><div className="pane-heading"><span><MapIcon size={15}/> HABITAT MAP</span><span className="tag">{width} × {height}</span></div><WorldCanvas state={state} tool={tool} vision={vision} trail={trail} tracking={tracking} onSelect={id=>{select(id);setTab('Brain');setVision(false);setTrail(false)}} onAction={(x,y,id)=>send({type:'action',x,y,id,tool,biome})}/><div className="map-footer"><span><MousePointer2 size={12}/> {tool==='Inspect'?'Click to inspect · Drag to pan · Scroll to zoom':'Click habitat to apply '+tool.toLowerCase()}</span><span>TICK {String(state.tick).padStart(6,'0')}</span></div></section>
        <Inspector c={state.selected} tick={state.tick} tab={tab} setTab={setTab} registry={registry} select={select} tracking={tracking} setTracking={setTracking} setVision={setVision} setTrail={setTrail} reference={reference} compare={id=>send({type:'compare',id})}/>
      </div>}
      {view==='Lineage'&&<div className="lineage-layout"><section className="standalone panel"><div className="pane-heading"><span><GitFork size={16}/> RETAINED SPECIMENS</span><span className="tag">{registry.length} RECORDS</span></div><div className="lab-body"><input placeholder="Search name, ID or generation" value={query} onChange={e=>setQuery(e.target.value)}/><div className="registry-list">{registry.filter(r=>(r.name+' '+r.id+' G'+(r.generation+1)).toLowerCase().includes(query.toLowerCase())).slice().reverse().map(r=><button key={r.id} className={r.id===state.selected?.id?'active':''} onClick={()=>{select(r.id);setTab('Ancestry')}}><strong>{r.name}</strong><span>G{r.generation+1}</span><span>{r.dead===undefined?'Alive':'Deceased'}</span></button>)}</div></div></section><Inspector c={state.selected} tick={state.tick} tab={tab} setTab={setTab} registry={registry} select={select} tracking={tracking} setTracking={setTracking} setVision={setVision} setTrail={setTrail} reference={reference} compare={id=>send({type:'compare',id})}/></div>}
      {view==='Evolution Lab'&&<Lab s={state} registry={registry} send={send} results={results} busy={busy} setBusy={setBusy} reference={reference}/>}
      <Analytics s={state} registry={registry} select={id=>{select(id);setView('Lineage');setTab('Overview')}}/>
      <footer><span><i/> LOCAL SIMULATION · SEED {state.seed} · {sample?.population??pop} SAMPLED</span><div><button onClick={()=>download('my-world-telemetry.json',JSON.stringify({seed:state.seed,settings:state.settings,samples:state.stats,registry},null,2))}>Export JSON</button><button onClick={()=>download('my-world-telemetry.csv',csv(state.stats),'text/csv')}>Export CSV</button></div></footer>
    </main>{toast&&<div className="toast" role="status">{toast}</div>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
