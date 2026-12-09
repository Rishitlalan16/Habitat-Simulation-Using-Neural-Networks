import { climate, terrain } from './sim/environment'

import { World,type Sample } from './sim/world'
let world=new World(42097), running=true,speed=1,selected=1, credit=0, frame=0
let lastSample:Sample|undefined
const all=()=>[...world.archive.values(),...world.alive]
function snapshot(detail=true){
  const c=world.get(selected)
  const sample=world.stats.at(-1),statsChanged=sample!==lastSample
  lastSample=sample
  postMessage({type:'state',tick:world.tick,seed:world.seed,settings:world.settings,map:world.map,weather:climate(world.tick,world.settings.temperature,world.settings.drought),
    creatures:world.alive.map(({id,name,x,y,heading,cluster,predator,dna,generation})=>({id,name,x,y,heading,cluster,predator,size:dna.traits[1],generation})),
    food:world.food,selected:c,...(statsChanged?{stats:world.stats}:{}),...(detail?{registry:all().map(({id,name,born,dead,parent,secondParent,root,generation,offspring,cluster,dna,predator})=>({id,name,born,dead,parent,secondParent,root,generation,offspring,cluster,traits:dna.traits,predator}))}:{})})
}
setInterval(()=>{
  if(!running)return
  credit+=speed===0?120:speed*.4
  const start=performance.now()
  while(credit>=1&&performance.now()-start<23){world.step();credit--}
  credit=Math.min(credit,100)
  if(++frame%2===0)snapshot(frame%14===0)
},40)
onmessage=({data:m})=>{
  switch(m.type){
    case 'play': running=m.value;break
    case 'speed': speed=m.value;credit=0;break
    case 'step': running=false;world.step();break
    case 'select': selected=m.id;break
    case 'compare': postMessage({type:'reference',creature:world.get(m.id)});return
    case 'restart': world=new World(m.seed);selected=1;credit=0;break
    case 'settings': Object.assign(world.settings,m.value);break
    case 'resetTerrain': world.map=terrain();world.settings.drought=false;world.settings.temperature=0;break
    case 'save': postMessage({type:'save',world});return
    case 'load': {
      world=World.restore(m.world)
      selected=world.alive[0]?.id??world.archive.keys().next().value??1;credit=0;break
    }
    case 'lab': {
      const a=world.get(m.a), b=m.imported??world.get(m.b)
      if(a)postMessage({type:'lab-input',request:{...m,a,b}})
      else postMessage({type:'error',message:'The selected genome is outside the retained registry.'})
      return
    }
    case 'action': {
      const {x,y,tool,biome,id}=m
      if(tool==='Spawn creature'||tool==='Predator')world.spawn(x,y,tool==='Predator')
      if(tool==='Add food'){
        const {added,relocated}=world.placeFood(x,y)
        const message=added===0?'Food grows on land. Click grassland, forest, or desert.'
          :relocated?added+' food patches placed · '+relocated+' relocated from farther away'
          :added+' food patches added'
        postMessage({type:'notice',message})
      }
      if(tool==='Remove food')world.food=world.food.filter(f=>Math.hypot(f.x-x,f.y-y)>46)
      if(tool==='Paint terrain')world.paint(x,y,biome)
      if(tool==='Obstacle')world.paint(x,y,5)
      if(tool==='Isolate region')for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===4)world.paint(x+dx*16,y+dy*16,5,0)
      if(tool==='Remove creature'){const c=world.get(id);if(c)world.kill(c,'Removed by observer')}
      if(tool==='Disaster')for(const c of world.alive)if(Math.hypot(c.x-x,c.y-y)<115){c.health-=70;if(c.health<=0)world.kill(c,'Environmental disaster')}
      world.alive=world.alive.filter(c=>c.dead===undefined)
      break
    }
  }
  snapshot()
}
snapshot()
