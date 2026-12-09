import {sightRadius} from './sim/behavior'
import {parentIds} from './sim/world'
import {Brain} from './Brain'
import {useState} from 'react'
import {Activity,BrainCircuit,Dna,Eye,GitFork,History,LocateFixed} from 'lucide-react'
import {distance,inputs,layers,outputs,parameterCount,traitNames} from './sim/genetics'
import type {Creature} from './sim/world'
import {creatureColor,type Registry} from './types'
export const tabs=[['Overview',Activity],['Brain',BrainCircuit],['Genetics',Dna],['Ancestry',GitFork],['Vision',Eye],['History',History]] as const
export type Tab=typeof tabs[number][0]
export function Read({label,value}:{label:string;value:string|number}){return <div className="read"><span>{label}</span><strong>{value}</strong></div>}
function Meter({label,n,color}:{label:string;n:number;color:string}){return <div className="meter"><Read label={label} value={Math.round(n)+'%'}/><div><i style={{width:Math.max(0,n)+'%',background:color}}/></div></div>}
export function Inspector({c,tick,tab,setTab,registry,select,tracking,setTracking,setVision,setTrail,reference,compare}:{c?:Creature;tick:number;tab:Tab;setTab:(t:Tab)=>void;registry:Registry[];select:(id:number)=>void;tracking:boolean;setTracking:(v:boolean)=>void;setVision:(v:boolean)=>void;setTrail:(v:boolean)=>void;reference?:Creature;compare:(id:number)=>void}){
  const [zoom,setZoom]=useState(1)
  const records=new Map(registry.map(r=>[r.id,r]))
  const parents=c?parentIds(c):[]
  const ancestors:Registry[][]=[]
  const descendants:Registry[][]=[]
  if(c&&tab==='Ancestry'){
    const seen=new Set([c.id])
    let pending=parents
    while(pending.length){
      const level:Registry[]=[]
      for(const id of pending){
        const record=records.get(id)
        if(record&&!seen.has(id)){seen.add(id);level.push(record)}
      }
      if(level.length)ancestors.push(level)
      pending=level.flatMap(parentIds)
    }
    let ids=new Set([c.id])
    const downstream=new Set(ids)
    while(ids.size){
      const level=registry.filter(r=>!downstream.has(r.id)&&parentIds(r).some(id=>ids.has(id)))
      if(level.length)descendants.push(level)
      ids=new Set(level.map(r=>r.id))
      for(const id of ids)downstream.add(id)
    }
  }
  const activeActions=c?outputs.filter((_,i)=>Math.abs(c.brain[3][i])>.38):[]
  return <aside className="inspector panel">
    <div className="pane-heading"><span><ScanMark/> CREATURE INSPECTOR</span><span className="tag">#{String(c?.id??0).padStart(4,'0')}</span></div>
    {c?<><div className="specimen">
      <div className="avatar" style={{color:creatureColor(c.predator)}}><svg viewBox="0 0 80 70" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1"><circle cx="40" cy="35" r="28" strokeDasharray="2 4" opacity=".5"/><path d="M40 3v12m0 40v12M8 35h12m40 0h12M24 22l-8-8m40 8 8-8M24 47l-8 8m40-8 8 8" opacity=".65"/><ellipse cx="40" cy="36" rx="13" ry="22" fill="currentColor" opacity=".21"/><ellipse cx="40" cy="36" rx="11" ry="19"/><path d="M30 30l-9 9m8-3-10 9m11-4-6 11m26-22 9 9m-8-3 10 9m-11-4 6 11M40 30v22"/><circle cx="36" cy="25" r="2" fill="currentColor"/><circle cx="44" cy="25" r="2" fill="currentColor"/></g></svg></div>
      <div><h2><button className="specimen-name" title="Open ancestry" onClick={()=>{setTab('Ancestry');setVision(false);setTrail(false)}}>{c.name}</button></h2><small>Generation {c.generation+1} <b>·</b> {c.predator?'Predator':'Forager'}</small><div className={'status '+(c.dead===undefined?'':'dead')}><i/>{c.dead===undefined?'ALIVE':'DECEASED'}</div></div>
    </div>
    <div className="tabs">{tabs.map(([name,Icon])=><button key={name} className={tab===name?'active':''} onClick={()=>{setTab(name);setVision(name==='Vision');setTrail(name==='History')}}><Icon size={13}/>{name}</button>)}</div>
    <div className="inspector-content">
      {tab==='Overview'&&<><div className="section-label">VITAL SIGNS</div><Meter label="Health" n={c.health} color="#61e6a5"/><Meter label="Energy" n={c.energy} color="#62cbd7"/><Meter label="Hunger" n={100-c.energy} color="#e3af72"/>
      <div className="section-label bordered">LIFETIME RECORD</div><Read label="Age" value={(c.dead??tick)-c.born+' ticks'}/><Read label="Offspring" value={c.offspring}/><Read label="Distance traveled" value={Math.round(c.traveled)+' units'}/><Read label="Energy consumed" value={c.eaten.toFixed(1)}/><Read label="Genetic cluster" value={'C'+String(c.cluster+1).padStart(2,'0')}/><Read label="Active outputs" value={activeActions.join(', ')||'Low activation'}/>{c.death&&<Read label="Cause of death" value={c.death}/>}</>}
      {tab==='Brain'&&<Brain key={c.id} creature={c}/>}
      {tab==='Genetics'&&<><div className="section-label">INHERITED TRAITS</div>{traitNames.map((name,i)=><Meter key={name} label={name} n={c.dna.traits[i]*100} color="#61e6a5"/>)}<Read label="Network parameters" value={parameterCount}/><Read label="Mutated values at birth" value={c.mutations}/><Read label="Cluster" value={c.cluster+1}/>{c.parent&&<button className="wide" onClick={()=>compare(c.parent!)}>{reference?.id===c.parent?'Refresh parent comparison':'Compare with parent'}</button>}{reference&&reference.id===c.parent&&<><Read label="Genetic distance" value={distance(c.dna,reference.dna).toFixed(5)}/>{traitNames.map((name,i)=><Read key={name} label={name+' change'} value={(c.dna.traits[i]-reference.dna.traits[i]).toFixed(4)}/>)}</>}</>}
      {tab==='Ancestry'&&<><div className="tree-control"><button onClick={()=>setZoom(Math.max(.6,zoom-.2))}>−</button><span>{Math.round(zoom*100)}%</span><button onClick={()=>setZoom(Math.min(2,zoom+.2))}>+</button></div><div className="family" style={{zoom}}>
        {ancestors.slice().reverse().map((level,i)=><div className="branch" key={'a'+i}>{level.map(r=><button title={'Parents: '+(parentIds(r).map(id=>records.get(id)?.name??'#'+id).join(', ')||'Founder')} key={r.id} onClick={()=>select(r.id)}>{r.name} · G{r.generation+1}</button>)}</div>)}
        <button className="active">{c.name} · G{c.generation+1}</button>
        {descendants.map((level,i)=><div className="branch" key={i}>{level.map(r=><button key={r.id} onClick={()=>select(r.id)}>{r.name} · G{r.generation+1}</button>)}</div>)}
      </div>{parents.length>0&&<><details open><summary>Parents</summary>{parents.map(id=><button key={id} disabled={!records.has(id)} onClick={()=>select(id)}>{records.get(id)?.name??'#'+id}</button>)}</details><details open><summary>Siblings and half-siblings</summary>{registry.filter(r=>r.id!==c.id&&parentIds(r).some(id=>parents.includes(id))).map(r=><button key={r.id} onClick={()=>select(r.id)}>{r.name}</button>)}</details></>}</>}
      {tab==='Vision'&&<><div className="section-label">SENSORY FIELD</div><Read label="Maximum sight range" value={Math.round(sightRadius(c.dna.traits[2]))+' units'}/><Read label="Rear blind angle" value="129° beyond 15 units"/><Read label="Blocked terrain rays" value={c.rays.filter(r=>r.blocked).length}/><div className="section-label bordered">CURRENT DETECTIONS</div>{c.seen.length?c.seen.map(p=><Read key={p.kind} label={p.kind} value={Math.round(Math.hypot(p.x-c.x,p.y-c.y))+' units'}/>):<p>No current detections.</p>}{inputs.map((name,i)=><Read key={name} label={name} value={c.brain[0][i].toFixed(2)}/>)}</>}
      {tab==='History'&&<><div className="section-label">ENERGY HISTORY</div><svg className="energy-chart" viewBox="0 0 240 75"><polyline fill="none" stroke="#66e8ad" strokeWidth="2" points={c.energyLog.map((n,i)=>[i*240/Math.max(1,c.energyLog.length-1),75-n*.72].join(',')).join(' ')}/></svg><div className="section-label bordered">LIFETIME EVENTS</div>{c.events.slice().reverse().map((e,i)=><p className="event" key={i}>{e}</p>)}</>}
    </div><button className={'track '+(tracking?'active':'')} onClick={()=>setTracking(!tracking)}><LocateFixed size={14}/>{tracking?'Tracking creature':'Track creature'}</button>
    </>:<div className="empty">Select a creature in the habitat or lineage registry.</div>}
  </aside>
}
function ScanMark(){return <LocateFixed size={14}/>}
