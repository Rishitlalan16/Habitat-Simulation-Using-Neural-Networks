import {canSee,matingEnergy,matureAge,maxPairOffspring,sightRadius,steer} from './behavior'
import {clamp,distance,forward,genome,inherit,Random,type Genome} from './genetics'
import {at,climate,cols,height,habitatWeight,Spatial,terrain,tile,width} from './environment'
export interface Point {x:number;y:number}
export interface Food extends Point {amount:number}
export interface Creature extends Point {
  id:number; name:string; heading:number; born:number; generation:number; parent:number|null; secondParent?:number; root:number; lineage?:string; lastMated?:number;
  dna:Genome; predator:boolean; energy:number; health:number; offspring:number; eaten:number; traveled:number; mutations:number; cluster:number;
  brain:Float32Array[]; trail:Point[]; energyLog:number[]; events:string[]; seen:(Point & {kind:string})[]; rays:(Point & {blocked:boolean})[];
  decision?:DecisionFrame; activities?:ActivityFrame[];
  dead?:number; death?:string
}
export interface ActivityFrame {kind:'Ate food'|'Mated'|'Attacked'; decision:DecisionFrame; brain:Float32Array[]}
export interface DecisionFrame {
  tick:number; moved:number; turned:number; meal:number; attacked:boolean; offspring:boolean; resting:boolean; braced:boolean; matedWith?:string; litter?:number; steering?:string;
}
export interface Settings {mutation:number; strength:number; cost:number; limit:number; regen:number; temperature:number; drought:boolean}
export interface Sample {tick:number; population:number; predators:number; prey:number; food:number; births:number; deaths:number; energy:number; lifespan:number; success:number; diversity:number; extinctions:number; generation:number}
const foodLimit=1400
export const defaults: Settings = {mutation:.035,strength:.16,cost:33,limit:350,regen:1.4,temperature:0,drought:false}
function founderLine(index:number){
  let label=''
  for(let n=index+1;n>0;n=Math.floor((n-1)/26)){
    label=String.fromCharCode(65+(n-1)%26)+label
  }
  return label
}
const lineageCode=(id:number)=>'X'+id.toString(36).toUpperCase()
const pairKey=(a:number,b:number)=>a<b?a+':'+b:b+':'+a
export const parentIds=(c:Pick<Creature,'parent'|'secondParent'>)=>[c.parent,c.secondParent].filter((id):id is number=>id!==null&&id!==undefined)
export class World {
  tick=0; nextId=1; births=0; deaths=0; lifespan=0; extinctions=0
  map=terrain(); alive:Creature[]=[]; archive=new Map<number,Creature>(); food:Food[]=[]; stats:Sample[]=[]; clusters:Genome[]=[]
  pairs=new Map<string,number>(); nameGroups=new Map<string,{count:number;first:number}>()
  rng:Random; environmentRng:Random; settings={...defaults}
  constructor(public seed:number, population?:number) {
    this.rng=new Random(seed)
    this.environmentRng=new Random(seed ^ 0x91e10da5)
    for(let i=0;i<560;i++) this.addFood()
    const creatures=population===undefined?35+Math.floor(this.rng.next()*31):population-Math.floor(population/11)
    const predators=Math.floor(population===undefined?creatures/10:population/11)
    for(let i=0;i<creatures;i++)this.spawn(undefined,undefined,false,undefined,undefined,undefined,undefined,founderLine(i))
    for(let i=0;i<predators;i++){
      const predator=this.spawn(undefined,undefined,true)
      if(predator&&predators>1)predator.name='Predator '+(i+1)
    }
    this.sample()
  }
  static restore(snapshot: World) {
    const world=new World(snapshot.seed,0)
    const {rng,environmentRng,...state}=snapshot
    Object.assign(world,state)
    if(world.map.length===2400){
      const expanded=terrain()
      for(let row=0;row<40;row++)expanded.set(world.map.subarray(row*60,(row+1)*60),row*cols)
      world.map=expanded
    }
    world.rng.state=rng.state
    world.environmentRng.state=environmentRng.state
    return world
  }
  randomPoint(random=this.rng) {
    for(let i=0;i<500;i++) {
      const x=random.next()*width,y=random.next()*height
      if(at(this.map,x,y)<3&&random.next()*11<=habitatWeight(this.map,x,y)) return {x,y}
    }
    const land=this.map.findIndex(biome=>biome<3)
    return land>=0?{x:(land%cols+.5)*tile,y:(Math.floor(land/cols)+.5)*tile}:{x:width/2,y:height/2}
  }
  addFood(x?:number,y?:number) {
    const point=x===undefined || y===undefined ? this.randomPoint(this.environmentRng) : {x,y}
    if(this.food.length<foodLimit && at(this.map,point.x,point.y)<3) this.food.push({...point,amount:12+this.environmentRng.next()*13})
  }
  placeFood(x:number,y:number){
    if(!Number.isFinite(x)||!Number.isFinite(y)||at(this.map,x,y)>=3)return {added:0,relocated:0}
    const points:Point[]=[{x,y}]
    for(let i=0;i<100&&points.length<20;i++){
      const angle=this.rng.next()*Math.PI*2,radius=35*Math.sqrt(this.rng.next())
      const point={x:x+Math.cos(angle)*radius,y:y+Math.sin(angle)*radius}
      if(at(this.map,point.x,point.y)<3)points.push(point)
    }
    const relocated=Math.max(0,this.food.length+points.length-foodLimit)
    if(relocated){
      const farthest=this.food.map((f,i)=>({i,distance:(f.x-x)**2+(f.y-y)**2}))
        .sort((a,b)=>b.distance-a.distance).slice(0,relocated)
      const remove=new Set(farthest.map(item=>item.i))
      this.food=this.food.filter((_,i)=>!remove.has(i))
    }
    for(const point of points)this.addFood(point.x,point.y)
    return {added:points.length,relocated}
  }
  spawn(x?:number,y?:number,predator=false,parent?:Creature,saved?:Genome,mate?:Creature,birthEnergy?:number,founderLine?:string) {
    if(this.alive.length>=this.settings.limit) return
    const pos=x===undefined||y===undefined ? this.randomPoint() : {x,y}
    if(at(this.map,pos.x,pos.y)>=4) return
    const inherited=parent ? inherit(parent.dna,this.rng,this.settings.mutation,this.settings.strength,mate?.dna) : undefined
    const dna=saved ?? inherited?.genome ?? genome(this.rng)
    let cluster=0, best=Infinity
    this.clusters.forEach((reference,i)=>{const d=distance(reference,dna); if(d<best){best=d;cluster=i}})
    if(best>.118 && this.clusters.length<12){cluster=this.clusters.length;this.clusters.push(dna)}
    const id=this.nextId++
    const generation=parent?Math.max(parent.generation,mate?.generation??0)+1:0
    const lineage=founderLine??parent?.lineage
    const base=lineage&&generation<5?lineage+(generation+1):lineageCode(id)
    let name=predator?'Predator':base
    if(parent&&lineage&&generation<5&&!predator){
      const group=this.nameGroups.get(base)
      if(group){
        if(group.count===1){const first=this.get(group.first);if(first)first.name=base+'-1'}
        name=base+'-'+(++group.count)
      }else this.nameGroups.set(base,{count:1,first:id})
    }
    const c:Creature={...pos,id,name,lineage,heading:this.rng.next()*Math.PI*2,born:this.tick,generation,parent:parent?.id??null,secondParent:mate?.id,root:parent?.root??id,dna,predator,energy:birthEnergy??(60+this.rng.next()*37),health:100,offspring:0,eaten:0,traveled:0,mutations:inherited?.changes??0,cluster,brain:forward(dna.weights,new Float32Array(32)),trail:[],energyLog:[],events:['Born at tick '+this.tick],seen:[],rays:[]}
    this.alive.push(c)
    if(parent){parent.offspring++;this.births++}
    if(mate)mate.offspring++
    return c
  }
  event(c:Creature,message:string) {c.events.push(this.tick+' · '+message);if(c.events.length>28)c.events.shift()}
  kill(c:Creature,reason:string) {
    if(c.dead!==undefined)return
    c.dead=this.tick;c.death=reason;this.deaths++;this.lifespan+=this.tick-c.born
    this.event(c,reason);this.archive.set(c.id,c)
    if(this.archive.size>3500){
      const protectedIds=new Set<number>()
      for(const live of this.alive){
        if(live.dead!==undefined)continue
        const pending=parentIds(live)
        while(pending.length){
          const ancestor=pending.pop()!
          if(protectedIds.has(ancestor))continue
          protectedIds.add(ancestor)
          const record=this.get(ancestor)
          if(record)pending.push(...parentIds(record))
        }
      }
      const oldest=[...this.archive.values()].find(record=>!protectedIds.has(record.id)&&record.generation>0)
        ?? [...this.archive.values()].find(record=>!protectedIds.has(record.id))
        ?? this.archive.values().next().value!
      this.archive.delete(oldest.id)
    }
  }
  get(id:number){return this.alive.find(c=>c.id===id)??this.archive.get(id)}
  eligible(a:Creature,b:Creature,minEnergy:number){
    return a!==b&&!a.predator&&!b.predator&&a.dead===undefined&&b.dead===undefined
      && this.tick-a.born>=matureAge&&this.tick-b.born>=matureAge
      && a.energy>=minEnergy&&b.energy>=minEnergy
      && this.tick-(a.lastMated??-160)>=160&&this.tick-(b.lastMated??-160)>=160
      && (this.pairs.get(pairKey(a.id,b.id))??0)<maxPairOffspring
  }
  mate(a:Creature,b:Creature,daylight:number){
    const threshold=matingEnergy(this.settings.cost)
    if(!this.eligible(a,b,threshold)||Math.hypot(a.x-b.x,a.y-b.y)>14)return
    if(!canSee(this.map,a,b,sightRadius(a.dna.traits[2],daylight))||!canSee(this.map,b,a,sightRadius(b.dna.traits[2],daylight)))return
    const key=pairKey(a.id,b.id),previous=this.pairs.get(key)??0
    const extra=Math.min(a.energy,b.energy)-threshold
    const count=Math.min(1+Math.floor(extra/3),maxPairOffspring-previous,this.settings.limit-this.alive.length)
    if(count<1)return
    const parents=[a,b].sort((one,two)=>(one.lineage??'Z').localeCompare(two.lineage??'Z')||one.id-two.id)
    const [first,second]=parents,cost=this.settings.cost
    const litters:Creature[]=[]
    for(let i=0;i<count;i++){
      const child=this.spawn(first.x,first.y,false,first,undefined,second,cost*1.7/count)
      if(child)litters.push(child)
    }
    if(!litters.length)return
    this.pairs.set(key,previous+litters.length)
    for(const [parent,partner] of [[a,b],[b,a]]){
      parent.energy-=cost;parent.lastMated=this.tick
      if(parent.decision){
        parent.decision.offspring=true
        parent.decision.matedWith=partner.name
        parent.decision.litter=litters.length
      }
      this.event(parent,'Mated with '+partner.name+' · '+litters.length+' offspring')
    }
  }
  recordActivity(c:Creature){
    const d=c.decision
    if(d?.tick!==this.tick||!(d.meal||d.attacked||d.matedWith))return
    const brain=c.brain.map(layer=>layer.slice()),decision={...d},activities=c.activities??=[]
    if(d.meal)activities.push({kind:'Ate food',brain,decision})
    if(d.matedWith)activities.push({kind:'Mated',brain,decision})
    if(d.attacked)activities.push({kind:'Attacked',brain,decision})
    const kept:ActivityFrame[]=[]
    const counts=new Map<ActivityFrame['kind'],number>()
    for(const event of activities.slice().reverse()){
      const count=counts.get(event.kind)??0
      if(count<12){kept.push(event);counts.set(event.kind,count+1)}
    }
    c.activities=kept.reverse()
  }
  step() {
    this.tick++
    const weather=climate(this.tick,this.settings.temperature,this.settings.drought)
    const foodGrid=new Spatial<Food>(), creatureGrid=new Spatial<Creature>()
    for(const f of this.food)foodGrid.add(f)
    for(const c of this.alive)creatureGrid.add(c)
    const initial=this.alive.length
    const matingTargets=new Map<number,Creature>()
    for(let i=0;i<initial;i++){
      const c=this.alive[i]
      if(c.dead!==undefined)continue
      const [speed,size,vision,metabolism,insulation]=c.dna.traits
      const radius=sightRadius(vision,weather.daylight), age=this.tick-c.born
      const sensors=c.brain[0];sensors.fill(0);c.seen=[];c.rays=[]
      const nearest=<T extends Point>(items:T[], filter:(item:T)=>boolean) => {
        let best:T|undefined, min=radius
        for(const item of items){const d=Math.hypot(item.x-c.x,item.y-c.y);if(d<min && filter(item)){min=d;best=item}}
        return best
      }
      const sense=(p:Point|undefined,k:number,kind:string) => {
        if(!p)return
        const angle=Math.atan2(p.y-c.y,p.x-c.x)-c.heading
        sensors[k]=Math.cos(angle);sensors[k+1]=Math.sin(angle);sensors[k+2]=1-Math.hypot(p.x-c.x,p.y-c.y)/radius
        c.seen.push({x:p.x,y:p.y,kind})
      }
      const visible=(p:Point)=>canSee(this.map,c,p,radius)
      const neighbors=creatureGrid.near(c.x,c.y,radius).filter(o=>o!==c&&o.dead===undefined&&visible(o))
      const f=nearest(foodGrid.near(c.x,c.y,radius),item=>item.amount>0&&visible(item))
      const target=nearest(neighbors,o=>!c.predator||!o.predator)
      const threat=nearest(neighbors,o=>o.predator)
      const partner=!c.predator?nearest(neighbors,o=>this.eligible(c,o,matingEnergy(this.settings.cost)-5)
        &&canSee(this.map,o,c,sightRadius(o.dna.traits[2],weather.daylight))):undefined
      if(partner)matingTargets.set(c.id,partner)
      sense(f,0,'Food');sense(target,3,'Creature');sense(threat,6,'Predator')
      const obstacles:Point[]=[],water:Point[]=[]
      for(let ray=-3;ray<=3;ray++){
        const a=c.heading+ray*.61
        let end={x:c.x,y:c.y,blocked:false}
        for(let d=8;d<=radius;d+=8){
          const p={x:c.x+Math.cos(a)*d,y:c.y+Math.sin(a)*d}
          const t=at(this.map,p.x,p.y);end={...p,blocked:t>=4}
          if(t===3)water.push(p)
          if(t>=4){obstacles.push(p);break}
        }
        c.rays.push(end)
      }
      sense(nearest(obstacles,()=>true),9,'Obstacle')
      const biome=at(this.map,c.x,c.y),temp=weather.temp+(biome===2?9:biome===3?-6:biome===1?-3:0)
      sensors.set([c.energy/100,1-c.energy/100,c.health/100,clamp(age/3200),clamp((temp-22)/40,-1,1),weather.daylight,weather.rain,weather.season],12)
      if(biome<5)sensors[20+biome]=1
      const pond=nearest(water,()=>true)
      sensors.set([Math.cos(c.heading),Math.sin(c.heading),clamp(neighbors.length/12),size,speed,pond?1-Math.hypot(pond.x-c.x,pond.y-c.y)/radius:0,Math.sin(this.tick/32)],25)
      const actions=forward(c.dna.weights,sensors,c.brain.slice(1))[3]
      const decision:DecisionFrame={tick:this.tick,moved:0,turned:actions[1]*.36,meal:0,attacked:false,offspring:false,resting:actions[6]>.48,braced:actions[7]>.25}
      c.decision=decision
      const danger=!c.predator&&threat&&Math.hypot(threat.x-c.x,threat.y-c.y)<radius*.58
      const foodGoal=f&&c.energy<98?f:undefined
      const hunting=c.predator&&target&&actions[4]>.14?target:undefined
      const goal=danger?threat:hunting??(partner&&c.energy>=matingEnergy(this.settings.cost)?partner:foodGoal??partner)
      const steering=goal?steer(c,goal,Boolean(danger)):0
      if(goal){
        decision.steering=danger?'Avoiding a visible predator':hunting?'Pursuing visible prey':goal===partner?'Approaching a mutually visible mate':'Approaching visible food'
        decision.turned=steering+decision.turned*.40
        decision.resting=false
      }
      c.heading=(c.heading+decision.turned)%(2*Math.PI)
      const waiting=goal&&goal===partner&&Math.hypot(c.x-goal.x,c.y-goal.y)<11
      const thrust=goal?Math.max(danger?.75:.48,actions[0]):actions[0]
      const intensity=goal?Math.max(.52,.5+.5*actions[2]):.5+.5*actions[2]
      const speedActual=decision.resting||waiting?0:thrust*(.55+speed*2.9)*intensity*(biome===3?.47:1)
      const x=clamp(c.x+Math.cos(c.heading)*speedActual,0,width-.01),y=clamp(c.y+Math.sin(c.heading)*speedActual,0,height-.01)
      if(at(this.map,x,y)<4&&at(this.map,(c.x+x)/2,(c.y+y)/2)<4){decision.moved=Math.hypot(x-c.x,y-c.y);c.traveled+=decision.moved;c.x=x;c.y=y}
      c.energy-=energyCost(metabolism,vision,speedActual,decision.resting,biome===3)
      c.health-=Math.max(0,Math.abs(temp-23)-(10+insulation*17))*.039
      if(f&& f.amount>0 && actions[3]>.05 && Math.hypot(f.x-c.x,f.y-c.y)<10+size*4){
        const eaten=Math.min(f.amount,c.predator?2:8);f.amount-=eaten;decision.meal=eaten;c.eaten+=eaten;c.energy=clamp(c.energy+eaten,0,100)
      }
      if(c.predator&&target&&!target.predator&&actions[4]>.14&&Math.hypot(target.x-c.x,target.y-c.y)<12+size*5){
        decision.attacked=true
        target.health-=(2+size*7)*(target.brain[3][7]>.25?.55:1);c.energy-=.21
        if(target.health<=0){this.kill(target,'Predation');c.energy=clamp(c.energy+49,0,100);c.eaten+=49}
      }
      if(c.energy>55)c.health=Math.min(100,c.health+.10)
      if(c.energy<=0||c.health<=0||age>2200+size*1100)this.kill(c,c.energy<=0?'Starvation':c.health<=0?'Thermal stress':'Maximum lifespan')
      if(this.tick%10===0){
        c.trail.push({x:c.x,y:c.y});c.energyLog.push(c.energy)
        if(c.trail.length>90)c.trail.shift()
        if(c.energyLog.length>90)c.energyLog.shift()
      }
    }
    for(let i=0;i<initial;i++){
      const c=this.alive[i],partner=matingTargets.get(c.id)
      if(partner&&matingTargets.get(partner.id)===c&&c.id<partner.id)this.mate(c,partner,weather.daylight)
    }
    for(let i=0;i<initial;i++)this.recordActivity(this.alive[i])
    this.alive=this.alive.filter(c=>c.dead===undefined)
    if(initial&&!this.alive.length)this.extinctions++
    this.food=this.food.filter(f=>f.amount>0)
    const regen=this.settings.regen*(this.settings.drought?.07:1)*(.64+weather.rain)*(.8+weather.season*.2)
    for(let n=regen;n>0;n--)if(this.environmentRng.next()<n)this.addFood()
    if(this.tick%20===0)this.sample()
  }
  sample() {
    const population=this.alive.length,predators=this.alive.filter(c=>c.predator).length
    let diversity=0
    for(let i=1;i<population;i++)diversity+=distance(this.alive[i-1].dna,this.alive[i].dna)
    this.stats.push({tick:this.tick,population,predators,prey:population-predators,food:this.food.length,births:this.births,deaths:this.deaths,energy:this.alive.reduce((s,c)=>s+c.energy,0)/(population||1),lifespan:this.lifespan/(this.deaths||1),success:this.births/Math.max(1,this.nextId-1),diversity:diversity/Math.max(1,population-1),extinctions:this.extinctions,generation:this.alive.reduce((m,c)=>Math.max(m,c.generation),0)})
    if(this.stats.length>480)this.stats.shift()
  }
  paint(x:number,y:number,type:number,brush=1) {
    for(let dy=-brush;dy<=brush;dy++)for(let dx=-brush;dx<=brush;dx++){
      const a=Math.floor(x/tile)+dx,b=Math.floor(y/tile)+dy
      if(a>=0&&a<cols&&b>=0&&b<height/tile)this.map[b*cols+a]=type
    }
  }
}
export const energyCost=(metabolism:number,vision:number,speed:number,rest:boolean,water:boolean)=>(.021+metabolism*.022)*(rest?.63:1)+vision*.011+Math.abs(speed)*.023+(water?.055:0)

