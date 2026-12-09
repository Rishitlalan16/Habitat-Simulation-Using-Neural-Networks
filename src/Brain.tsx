import {useEffect,useRef,useState} from 'react'
import {Expand,Pause,Play,X} from 'lucide-react'
import {connections,neuronName,neuronRole,offset,outputEffects,recordedAction,type Neuron} from './brainInspection'
import {layers,outputs} from './sim/genetics'
import type {ActivityFrame,Creature} from './sim/world'

const headings=['Inputs','Hidden 1','Hidden 2','Outputs']
const matches=(a:Neuron,b:Neuron)=>a.layer===b.layer&&a.index===b.index
const nodeKey=({layer,index}:Neuron)=>layer+':'+index
const number=(value:number)=>value.toFixed(4)
const layout=(layer:number,index:number,expanded:boolean)=>{
  const w=expanded?900:280,h=expanded?660:185
  return {x:23+layer*(w-46)/3,y:15+index*(h-30)/(layers[layer]-1)}
}
const edges=layers.flatMap((size,layer)=>{
  if(layer===0)return []
  return Array.from({length:size},(_,index)=>{
    const to={layer,index}
    return Array.from({length:layers[layer-1]},(_,i)=>({from:{layer:layer-1,index:i},to,offset:offset(layer,index)+i+1}))
  }).flat()
})

function Diagram({creature,expanded,selected,onSelect}:{creature:Creature;expanded:boolean;selected:Neuron;onSelect:(n:Neuron)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const w=expanded?900:280,h=expanded?660:185
  useEffect(()=>{
    const surface=canvas.current
    if(!surface)return
    const ctx=surface.getContext('2d')!
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h)
    for(const edge of edges){
      const from=layout(edge.from.layer,edge.from.index,expanded),to=layout(edge.to.layer,edge.to.index,expanded)
      const weight=creature.dna.weights[edge.offset]
      const active=matches(edge.from,selected)||matches(edge.to,selected)
      ctx.globalAlpha=expanded?(active?.7:.072):.23
      ctx.strokeStyle=weight>=0?'#54ebaf':'#ff997e';ctx.lineWidth=.3+Math.abs(weight)*(active?1.6:.65)
      ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke()
    }
    ctx.globalAlpha=1
  },[creature.dna.weights,expanded,selected,w,h])
  return <div className="brain-diagram">
    <div className="brain-labels">{headings.map((name,i)=><span key={name}>{name} {layers[i]}</span>)}</div>
    <div className={'brain-graph '+(expanded?'large':'')} style={{aspectRatio:w+'/'+h}}>
      <canvas ref={canvas} width={w*2} height={h*2} aria-hidden="true"/>
      <svg viewBox={'0 0 '+w+' '+h} preserveAspectRatio="none" aria-label="Neural activations">
        {creature.brain.map((layer,l)=>Array.from(layer,(activation,i)=>{
          const neuron={layer:l,index:i},pos=layout(l,i,expanded),focused=matches(neuron,selected),linked=expanded&&Math.abs(l-selected.layer)===1,r=expanded?4.3:1.7
          return <g key={nodeKey(neuron)} role={expanded?'button':undefined} tabIndex={expanded?0:undefined} aria-label={neuronName(neuron)+' '+number(activation)} aria-pressed={expanded?focused:undefined}
            onClick={expanded?()=>onSelect(neuron):undefined} onKeyDown={expanded?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(neuron)}}:undefined}>
            <title>{neuronName(neuron)} · {number(activation)}</title>
            {expanded&&<circle cx={pos.x} cy={pos.y} r={9} fill="transparent"/>}
            <circle cx={pos.x} cy={pos.y} r={r+Math.abs(activation)*(expanded?2.6:1.4)} opacity={focused?1:.35+Math.abs(activation)*.65}
              stroke={linked?'#7cbab866':undefined} strokeWidth={linked?1.3:undefined} fill={focused?'#fff1a5':activation>=0?'#78f4bb':'#ff9c85'}/>
          </g>
        }))}
      </svg>
    </div>
  </div>
}

function Details({creature,selected,onSelect}:{creature:Creature;selected:Neuron;onSelect:(n:Neuron)=>void}){
  const info=connections(creature,selected)
  const effects=outputEffects(creature,selected).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value))
  const sum=info.bias===undefined?undefined:info.incoming.reduce((total,c)=>total+c.contribution,info.bias)
  const linked=(label:string,list:typeof info.incoming)=><details open><summary>{label} ({list.length})</summary>
    <table className="brain-connections"><thead><tr><th>Neuron</th><th>Signal</th><th>Weight</th><th>Product</th></tr></thead>
      <tbody>{list.map(link=><tr key={nodeKey(link.neuron)}><td><button onClick={()=>onSelect(link.neuron)}>{neuronName(link.neuron)}</button></td><td>{number(link.signal)}</td><td>{number(link.weight)}</td><td>{number(link.contribution)}</td></tr>)}</tbody></table>
  </details>
  return <div className="neuron-details">
    <label className="neuron-picker">Neuron<select value={nodeKey(selected)} onChange={e=>{const [layer,index]=e.target.value.split(':').map(Number);onSelect({layer,index})}}>
      {layers.map((size,l)=><optgroup key={l} label={headings[l]}>{Array.from({length:size},(_,i)=><option key={i} value={nodeKey({layer:l,index:i})}>{neuronName({layer:l,index:i})}</option>)}</optgroup>)}
    </select></label>
    <h3>{neuronName(selected)}</h3>
    <p>{neuronRole(selected)}</p>
    <dl className="neuron-values"><div><dt>Activation</dt><dd>{number(info.activation)}</dd></div>{sum!==undefined&&<><div><dt>Bias</dt><dd>{number(info.bias!)}</dd></div><div><dt>Sum before tanh</dt><dd>{number(sum)}</dd></div></>}</dl>
    {selected.layer===3&&<p className="brain-outcome">{recordedAction(creature,selected.index)}</p>}
    <details><summary>Effect on this frame’s outputs</summary><p>These values show the original output minus the output when this neuron is set to zero. The replay uses the recorded inputs.</p>
      <ul className="brain-effects">{effects.map(effect=><li key={effect.index}><button onClick={()=>onSelect({layer:3,index:effect.index})}>{effect.name}</button><span>{number(effect.value)}</span></li>)}</ul>
    </details>
    {info.incoming.length>0&&linked('Incoming connections',info.incoming)}
    {info.outgoing.length>0&&linked('Outgoing connections',info.outgoing)}
  </div>
}

export function Brain({creature}:{creature:Creature}){
  const [frozen,setFrozen]=useState<Creature>()
  const [open,setOpen]=useState(false)
  const [history,setHistory]=useState(false)
  const [activity,setActivity]=useState<ActivityFrame>()
  const [activityFilter,setActivityFilter]=useState<string>('All')
  const historyFrames=creature.activities?.filter(event=>activityFilter==='All'||event.kind===activityFilter)??[]
  const [selected,setSelected]=useState<Neuron>({layer:3,index:3})
  const dialog=useRef<HTMLDialogElement>(null)
  const frame=activity?{...creature,brain:activity.brain,decision:activity.decision}:frozen??creature
  const toggle=()=>setFrozen(frozen?undefined:creature)
  const pause=<button type="button" aria-pressed={!!frozen} onClick={toggle}>{frozen?<Play size={14}/>:<Pause size={14}/>} {frozen?'Resume brain':'Pause brain'}</button>
  const state=activity?activity.kind+' replay':frozen?'Snapshot frozen':creature.dead!==undefined?'Last recorded frame':'Live brain'
  useEffect(()=>{if(open&&!dialog.current?.open)dialog.current?.showModal()},[open])
  return <>
    <Diagram creature={frame} expanded={false} selected={selected} onSelect={setSelected}/>
    <div className="brain-actions"><button type="button" className="primary" onClick={()=>setOpen(true)}><Expand size={14}/> Inspect</button>{pause}</div>
    <div className="readout">{state}{frame.decision?' · Tick '+frame.decision.tick:''}</div>
    {open&&<dialog className="brain-dialog" ref={dialog} aria-labelledby="brain-title" onClose={()=>setOpen(false)}>
      <header className="brain-dialog-header"><div><h2 id="brain-title">{creature.name} · Neural network</h2><span>{state}{frame.decision?' · Tick '+frame.decision.tick:''}</span></div>
        <div className="brain-actions">{activity?<button onClick={()=>{setActivity(undefined);setFrozen(undefined)}}>Return to live brain</button>:pause}<button aria-expanded={history} onClick={()=>setHistory(!history)}>View Previous Important Activity</button><button type="button" onClick={()=>dialog.current?.close()}><X size={16}/> Close</button></div>
      </header>
      {history&&<section className="activity-replay" aria-label="Previous important activity">
        <label className="neuron-picker">Activity type<select value={activityFilter} onChange={e=>setActivityFilter(e.target.value)}>{['All','Ate food','Mated','Attacked'].map(kind=><option key={kind}>{kind}</option>)}</select></label>
        {historyFrames.length?<div className="activity-list">{historyFrames.slice().reverse().map(event=><button key={event.kind+event.decision.tick} className={activity?.kind===event.kind&&activity.decision.tick===event.decision.tick?'active':''} onClick={()=>{setActivity(event);setSelected({layer:3,index:event.kind==='Ate food'?3:event.kind==='Mated'?5:4})}}>
          <strong>{event.kind}</strong><span>{event.kind==='Mated'?'With '+event.decision.matedWith+' · '+event.decision.litter+' offspring':event.kind==='Ate food'?event.decision.meal.toFixed(1)+' energy':'Struck prey'} · Tick {event.decision.tick}</span>
        </button>)}</div>:<p>No matching activity recorded for this creature yet.</p>}
      </section>}
      <div className="brain-workspace">
        <section className="brain-stage">
          <Diagram creature={frame} expanded selected={selected} onSelect={setSelected}/>
          <p>Click a neuron to highlight the neurons it connects to. Brighter nodes have stronger activations.</p>
          <div className="brain-results" aria-label="Recorded actions">{outputs.map((output,i)=><button key={output} className={selected.layer===3&&selected.index===i?'active':''} onClick={()=>setSelected({layer:3,index:i})}><strong>{output} {number(frame.brain[3][i])}</strong><small>{recordedAction(frame,i)}</small></button>)}</div>
        </section>
        <Details creature={frame} selected={selected} onSelect={setSelected}/>
      </div>
    </dialog>}
  </>
}
