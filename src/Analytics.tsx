import {useEffect,useRef,useState} from 'react'
import {Chart,registerables} from 'chart.js'
import {Activity,ChevronDown,ChevronUp} from 'lucide-react'
import type {Sample} from './sim/world'
import {traitNames} from './sim/genetics'
import {colors,type Registry,type Snapshot} from './types'
Chart.register(...registerables)
const metrics:Record<string,(keyof Sample)[]>={Population:['population','prey','predators'],'Births & deaths':['births','deaths'],Resources:['food','energy'],Evolution:['lifespan','success','diversity','generation','extinctions']}
const seriesColors=['#63e9ae','#6bc9dc','#f29b70','#b19be8','#e5ce78']
export function Analytics({s,registry,select}:{s:Snapshot;registry:Registry[];select:(id:number)=>void}){
  const [open,setOpen]=useState(true),[metric,setMetric]=useState('Population')
  const canvas=useRef<HTMLCanvasElement>(null),chart=useRef<Chart|null>(null)
  useEffect(()=>{
    if(!open||!canvas.current)return
    chart.current=new Chart(canvas.current,{type:'line',data:{labels:[],datasets:[]},options:{animation:false,responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},scales:{x:{grid:{color:'#23333b'},ticks:{color:'#7d9298',maxTicksLimit:8}},y:{grid:{color:'#23333b'},ticks:{color:'#7d9298',maxTicksLimit:4},beginAtZero:true}},plugins:{legend:{display:false}}}})
    return()=>{chart.current?.destroy();chart.current=null}
  },[open,metric])
  const live=registry.filter(r=>r.dead===undefined)
  const distributionRecords=metrics[metric]?null:registry
  useEffect(()=>{
    const graph=chart.current;if(!graph)return
    if(metrics[metric]){
      graph.data.labels=s.stats.map(r=>r.tick)
      graph.data.datasets=metrics[metric].map((k,i)=>({label:k,data:s.stats.map(r=>r[k]),borderColor:seriesColors[i],backgroundColor:seriesColors[i]+'16',fill:i===0,tension:.26,pointRadius:s.stats.length<3?3:0,borderWidth:1.5}))
    }else if(distributionRecords){
      const live=distributionRecords.filter(r=>r.dead===undefined)
      const bins=metric==='Generations'?Math.max(1,...live.map(r=>r.generation))+1:10
      graph.data.labels=Array.from({length:bins},(_,i)=>metric==='Generations'?'G'+i:(i*10)+'%')
      graph.data.datasets=(metric==='Generations'?['Generation']:[...traitNames]).map((label,j)=>{
        const values=Array(bins).fill(0)
        for(const r of live)values[metric==='Generations'?r.generation:Math.min(9,Math.floor(r.traits[j]*10))]++
        return {type:'bar',label,data:values,backgroundColor:seriesColors[j]+'99',borderWidth:0}
      })
    }
    graph.update('none')
  },[s.stats,distributionRecords,metric,open])
  const ranks=registry.slice().sort((a,b)=>(b.dead??s.tick)-b.born-((a.dead??s.tick)-a.born)).slice(0,3)
  const roots=new Map<number,number>()
  for(const r of registry)roots.set(r.root,(roots.get(r.root)??0)+1)
  const lineages=[...roots].sort((a,b)=>b[1]-a[1]).slice(0,3)
  const sample=s.stats.at(-1)
  return <section className="analytics panel">
    <button className="analytics-heading" onClick={()=>setOpen(!open)}><span><Activity size={16}/> EVOLUTION TELEMETRY</span><span className="analytics-meta"><i/> LIVE SAMPLING {open?<ChevronDown size={15}/>:<ChevronUp size={15}/>}</span></button>
    {open&&<><div className="analytics-grid"><div className="graph-pane"><div className="metric-tabs">{[...Object.keys(metrics),'Generations','Traits'].map(k=><button className={metric===k?'active':''} key={k} onClick={()=>setMetric(k)}>{k}</button>)}</div><div className="plot"><canvas ref={canvas}/></div><div className="chart-legend">{(metrics[metric]??(metric==='Generations'?['Generation']:[...traitNames])).map((k,i)=><span key={k}><i style={{background:seriesColors[i]}}/>{k}</span>)}</div></div>
    <div className="metric-summary"><div className="section-label">ECOSYSTEM TOTALS</div><div className="totals"><div><strong>{sample?.births??0}</strong><span>Births</span></div><div><strong>{sample?.deaths??0}</strong><span>Deaths</span></div><div><strong>{sample?.diversity.toFixed(3)??'0'}</strong><span>Diversity</span></div><div><strong>{sample?.extinctions??0}</strong><span>Extinctions</span></div></div></div>
    <div className="rank"><div className="section-label">SURVIVAL LEADERS</div>{ranks.map((r,i)=><button key={r.id} onClick={()=>select(r.id)}><span style={{color:colors[r.cluster]}}>0{i+1}</span> {r.name}<strong>{(r.dead??s.tick)-r.born} t</strong></button>)}<div className="section-label bordered">TOP LINEAGES</div>{lineages.map(([id,n])=><button key={id} disabled={!registry.some(r=>r.id===id)} onClick={()=>select(id)}>Founder #{id}<strong>{n}</strong></button>)}</div></div>
    <details className="clusters"><summary>Genetic clusters</summary><div>{colors.map((color,i)=>{const members=live.filter(r=>r.cluster===i);if(!members.length)return null;return <section key={i}><strong style={{color}}>C{String(i+1).padStart(2,'0')} · {members.length} alive</strong><small>{traitNames.map((n,j)=>n+' '+Math.round(members.reduce((sum,r)=>sum+r.traits[j],0)/members.length*100)+'%').join(' · ')}</small></section>})}</div></details></>}
  </section>
}
