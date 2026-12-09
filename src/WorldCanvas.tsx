import {useEffect,useRef,useState} from 'react'
import {Crosshair,Expand,Minus,Plus} from 'lucide-react'
import {cols,height,tile,width} from './sim/environment'
import {Random} from './sim/genetics'
import {habitatCamera} from './habitatCamera'
import {creatureColor,type Marker,type Snapshot} from './types'
const shades=['#36583a','#254e3b','#655637','#174754','#525b51','#242727']
export function WorldCanvas({state,tool,vision,trail,tracking,onSelect,onAction}:{state:Snapshot;tool:string;vision:boolean;trail:boolean;tracking:boolean;onSelect:(id:number)=>void;onAction:(x:number,y:number,id?:number)=>void}){
  const ref=useRef<HTMLCanvasElement>(null),shell=useRef<HTMLDivElement>(null),latest=useRef(state), cam=useRef({zoom:1,x:0,y:0}), trackingRef=useRef(tracking)
  const positionsForPicking=useRef(new Map<number,Marker>())
  const scene=useRef({vision,trail,tracking})
  scene.current={vision,trail,tracking};latest.current=state;trackingRef.current=tracking
  const [zoomLabel,setZoomLabel]=useState(100)
  const transform=()=>{
    const c=ref.current!
    return habitatCamera(c.clientWidth,c.clientHeight,width,height,cam.current.zoom,cam.current.x,cam.current.y)
  }
  const zoom=(factor:number)=>{
    cam.current.zoom=Math.min(5,Math.max(1,cam.current.zoom*factor))
    const t=transform()
    cam.current.x=t.panX;cam.current.y=t.panY
    setZoomLabel(Math.round(cam.current.zoom*100))
  }
  useEffect(()=>{
    const canvas=ref.current!,ctx=canvas.getContext('2d')!,ground=document.createElement('canvas')
    ground.width=width;ground.height=height
    const g=ground.getContext('2d')!;let mapId='',frame=0,lastMap:Uint8Array|undefined
    const positions=positionsForPicking.current
    const draw=()=>{
      const s=latest.current,dpr=Math.min(devicePixelRatio,2),w=canvas.clientWidth,h=canvas.clientHeight
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
      const key=s.map===lastMap?mapId:s.map.join('');lastMap=s.map
      if(key!==mapId){
        mapId=key;const rng=new Random(731)
        s.map.forEach((type,i)=>{
          const x=i%cols*tile,y=Math.floor(i/cols)*tile
          g.fillStyle=shades[type];g.fillRect(x,y,tile,tile)
          for(let j=0;j<12;j++){
            const px=x+rng.next()*tile,py=y+rng.next()*tile
            if(type===1&&j<4){
              const r=2+rng.next()*5
              g.fillStyle='#10271f';g.beginPath();g.ellipse(px+2,py+2,r,r*.65,.2,0,Math.PI*2);g.fill()
              g.fillStyle=j%2?'#31523a':'#254834';g.beginPath();g.arc(px,py,r*.78,0,Math.PI*2);g.fill()
            }else if(type===4&&j<2){
              const r=4+rng.next()*8
              g.fillStyle='#353b34';g.beginPath();g.moveTo(px-r,py+r*.4);g.lineTo(px+1,py-r);g.lineTo(px+r,py+r*.4);g.fill()
              g.fillStyle='#686b59';g.beginPath();g.moveTo(px-r,py+r*.4);g.lineTo(px+1,py-r);g.lineTo(px,py);g.fill()
            }else {
              g.fillStyle=type===3?'#43878a30':j%2?'#bade8923':'#090e172b'
              g.fillRect(px,py,type===3?3+rng.next()*8:1+rng.next()*3,type===3?1:1+rng.next()*2)
            }
          }
          if(type===3){
            g.fillStyle='#9abb896e'
            if(i%cols>0&&s.map[i-1]!==3)g.fillRect(x,y,1.5,tile)
            if(i%cols<cols-1&&s.map[i+1]!==3)g.fillRect(x+tile-1.5,y,1.5,tile)
            if(i>=cols&&s.map[i-cols]!==3)g.fillRect(x,y,tile,1.5)
            if(i+cols<s.map.length&&s.map[i+cols]!==3)g.fillRect(x,y+tile-1.5,tile,1.5)
          }
        })
      }
      const ids=new Set(s.creatures.map(c=>c.id))
      for(const id of positions.keys())if(!ids.has(id))positions.delete(id)
      for(const c of s.creatures){
        const p=positions.get(c.id)
        positions.set(c.id,p?{...c,x:p.x+(c.x-p.x)*.23,y:p.y+(c.y-p.y)*.23}:c)
      }
      if(w<=0||h<=0){frame=requestAnimationFrame(draw);return}
      if(scene.current.tracking&&s.selected){
        const p=positions.get(s.selected.id)??s.selected,t=transform()
        cam.current.x+=((width/2-p.x)*t.sx-cam.current.x)*.12
        cam.current.y+=((height/2-p.y)*t.sy-cam.current.y)*.12
      }
      const t=transform()
      cam.current.x=t.panX;cam.current.y=t.panY
      ctx.setTransform(dpr,0,0,dpr,0,0)
      ctx.drawImage(ground,t.x,t.y,width*t.sx,height*t.sy)
      ctx.translate(t.x,t.y);ctx.scale(t.sx,t.sy)
      ctx.fillStyle='rgba(8,14,32,'+((1-s.weather.daylight)*.32)+')';ctx.fillRect(0,0,width,height)
      for(const f of s.food){
        ctx.fillStyle='#8ae94e';ctx.globalAlpha=Math.min(1,.58+f.amount/60)
        ctx.beginPath();ctx.ellipse(f.x,f.y,Math.max(1.3,1.15/t.sx),Math.max(1.3,1.15/t.sy),0,0,Math.PI*2);ctx.fill()
      }
      ctx.globalAlpha=1
      const active=s.selected
      if(active&&(scene.current.vision||scene.current.trail)){
        ctx.lineWidth=1.4;ctx.strokeStyle='#6beec097'
        if(scene.current.trail&&active.trail.length){ctx.beginPath();ctx.moveTo(active.trail[0].x,active.trail[0].y);for(const p of active.trail)ctx.lineTo(p.x,p.y);ctx.stroke()}
        if(scene.current.vision){
          for(const p of active.rays){ctx.strokeStyle=p.blocked?'#f39869aa':'#86f3d288';ctx.beginPath();ctx.moveTo(active.x,active.y);ctx.lineTo(p.x,p.y);ctx.stroke()}
          for(const p of active.seen){ctx.strokeStyle='#f4e0a5';ctx.strokeRect(p.x-4,p.y-4,8,8)}
        }
      }
      ctx.setTransform(dpr,0,0,dpr,0,0)
      for(const c of positions.values()){
        const selected=c.id===active?.id,r=(3.5+c.size*3.6)*Math.max(.66,Math.min(t.sx,t.sy))
        const cx=t.x+c.x*t.sx,cy=t.y+c.y*t.sy
        if(cx<-32||cy<-32||cx>w+32||cy>h+32)continue
        ctx.save();ctx.translate(cx,cy)
        if(selected){ctx.strokeStyle=creatureColor(c.predator);ctx.lineWidth=1;ctx.setLineDash([4,3]);ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2);ctx.stroke();ctx.setLineDash([])}
        ctx.rotate(Math.atan2(Math.sin(c.heading)*t.sy,Math.cos(c.heading)*t.sx))
        const color=creatureColor(c.predator)
        const gait=Math.sin(performance.now()/100+c.id)
        ctx.strokeStyle=color+'a0';ctx.lineWidth=1.4
        for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(0,side*2);ctx.lineTo(-r*.7+gait,side*r*.95);ctx.stroke()}
        ctx.fillStyle=c.predator?'#781921':'#17477d';ctx.beginPath();ctx.ellipse(-1,1,r+1,r*.69,0,0,Math.PI*2);ctx.fill()
        ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(0,0,r,r*.57,0,0,Math.PI*2);ctx.fill()
        ctx.fillStyle=c.predator?'#ff9b9e':'#abdfff';ctx.fillRect(r*.47,-2.3,1.9,1.4);ctx.fillRect(r*.47,.9,1.9,1.4)
        ctx.restore()
        if(selected||s.creatures.length<=24){
          const labelY=Math.max(16,cy-r-7)
          ctx.font='11px monospace';ctx.textAlign='center'
          const labelWidth=ctx.measureText(c.name).width+8
          ctx.fillStyle='#0b1713dd';ctx.fillRect(cx-labelWidth/2,labelY-11,labelWidth,15)
          ctx.fillStyle=creatureColor(c.predator);ctx.fillText(c.name,cx,labelY)
        }
      }
      if(s.weather.rain>.4){ctx.translate(t.x,t.y);ctx.scale(t.sx,t.sy);ctx.strokeStyle='#9adacd55';ctx.lineWidth=.7;ctx.beginPath();for(let i=0;i<115;i++){const x=(i*103+performance.now()*.047)%width,y=(i*73+performance.now()*.16)%height;ctx.moveTo(x,y);ctx.lineTo(x-3,y+8)}ctx.stroke()}
      frame=requestAnimationFrame(draw)
    }
    draw()
    const wheel=(e:WheelEvent)=>{e.preventDefault();zoom(e.deltaY<0?1.12:1/1.12)}
    canvas.addEventListener('wheel',wheel,{passive:false})
    return()=>{cancelAnimationFrame(frame);canvas.removeEventListener('wheel',wheel)}
  },[])
  const pointer=useRef<{x:number;y:number;sx:number;sy:number}|null>(null)
  return <div className="world" ref={shell}>
    <canvas ref={ref} onPointerDown={e=>{pointer.current={x:e.clientX,y:e.clientY,sx:cam.current.x,sy:cam.current.y};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const p=pointer.current;if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>4&&!trackingRef.current){cam.current.x=p.sx+e.clientX-p.x;cam.current.y=p.sy+e.clientY-p.y}}} onPointerCancel={()=>{pointer.current=null}} onPointerUp={e=>{
      const p=pointer.current;pointer.current=null
      if(!p||Math.hypot(e.clientX-p.x,e.clientY-p.y)>6)return
      const box=e.currentTarget.getBoundingClientRect(),t=transform()
      const x=(e.clientX-box.left-t.x)/t.sx,y=(e.clientY-box.top-t.y)/t.sy
      const nearest=latest.current.creatures.reduce<{id?:number;d:number}>((best,c)=>{const marker=positionsForPicking.current.get(c.id)??c;const d=Math.hypot((marker.x-x)*t.sx,(marker.y-y)*t.sy);return d<best.d?{id:c.id,d}:best},{d:15})
      if(tool==='Inspect'){if(nearest.id)onSelect(nearest.id)}
      else if(x>=0&&x<width&&y>=0&&y<height)onAction(x,y,nearest.id)
    }}/>
    <div className="map-top"><span><i/> LIVE HABITAT</span><span>WORLD 01 / SEED {state.seed}</span></div>
    <div className="map-key"><span><i style={{background:creatureColor(false)}}/> Creature</span><span><i style={{background:creatureColor(true)}}/> Predator</span><span><i/> Food</span></div>
    <div className="map-controls"><button title="Zoom in" onClick={()=>zoom(1.24)}><Plus size={16}/></button><span>{zoomLabel}%</span><button disabled={zoomLabel===100} title="Zoom out" onClick={()=>zoom(1/1.24)}><Minus size={16}/></button><button title="Recenter" onClick={()=>{cam.current={zoom:1,x:0,y:0};setZoomLabel(100)}}><Crosshair size={16}/></button><button title="Fullscreen" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void shell.current?.requestFullscreen()}}><Expand size={15}/></button></div>
  </div>
}
