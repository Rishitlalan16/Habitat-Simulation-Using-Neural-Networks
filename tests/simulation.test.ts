import test from 'node:test'
import assert from 'node:assert/strict'
import {distance,forward,genome,inherit,parameterCount,Random} from '../src/sim/genetics'
import {energyCost,World} from '../src/sim/world'
import {experiment,presets} from '../src/sim/lab'

test('forward propagates a hand-calculated signal through every layer',()=>{
  const weights=new Float32Array(parameterCount), sensors=new Float32Array(32)
  weights[0]=.25;weights[1]=.5;weights[24*33+1]=1;weights[24*33+16*25+1]=-1
  sensors[0]=.5
  const values=forward(weights,sensors)
  assert.deepEqual(values.map(layer=>layer.length),[32,24,16,8])
  assert.ok(Math.abs(values[3][0]+Math.tanh(Math.tanh(Math.tanh(.5))))<1e-7)
  assert.equal(values[3][1],0)
})
test('zero mutation copies parameters exactly without sharing mutable arrays',()=>{
  const rng=new Random(9), parent=genome(rng), child=inherit(parent,rng,0,1)
  assert.deepEqual(child.genome,parent)
  assert.notEqual(child.genome.weights,parent.weights)
  assert.equal(child.changes,0)
  assert.equal(distance(parent,child.genome),0)
})
test('mutation is bounded and changes both traits and network values',()=>{
  const rng=new Random(11), parent=genome(rng), child=inherit(parent,rng,1,10)
  assert.ok(child.changes>1300)
  assert.ok(child.genome.weights.every(w=>w>=-3&&w<=3))
  assert.ok(child.genome.traits.every(w=>w>=0&&w<=1))
  assert.ok(distance(parent,child.genome)>0)
})
test('a resting stationary creature loses the exact metabolic and sensing cost',()=>{
  const world=new World(2,0), c=world.spawn()!
  world.settings.regen=0
  world.food=[]
  c.dna.weights.fill(0)
  c.dna.weights[24*33+16*25+6*17]=2
  const initial=c.energy
  world.step()
  assert.equal(c.energy,initial-energyCost(c.dna.traits[3],c.dna.traits[2],0,true,false))
})
test('mating needs 90% energy on both parents and spends energy on real offspring',()=>{
  const world=new World(2,0)
  world.map.fill(0);world.food=[];world.settings.regen=0;world.settings.mutation=0
  const a=world.spawn(200,200)!,b=world.spawn(209,200)!
  a.dna.weights.fill(-.2);b.dna.weights.fill(.2)
  a.energy=91;b.energy=89;world.tick=120
  world.mate(a,b,1)
  assert.equal(world.births,0)
  b.energy=90
  world.mate(a,b,1)
  const child=world.alive[2]
  assert.equal(world.births,1)
  assert.equal(child.parent,a.id)
  assert.equal(child.secondParent,b.id)
  assert.equal(child.generation,1)
  assert.ok(child.dna.weights.some(w=>w<0)&&child.dna.weights.some(w=>w>0))
  assert.equal(a.energy,91-world.settings.cost)
  assert.equal(b.energy,90-world.settings.cost)
  assert.equal(child.energy,world.settings.cost*1.7)
})
test('same seed yields the same trajectories and telemetry',()=>{
  const a=new World(42097),b=new World(42097)
  for(let i=0;i<145;i++){a.step();b.step()}
  assert.deepEqual(a,b)
  assert.notDeepEqual(new World(1).alive[0].dna,new World(2).alive[0].dna)
})
test('paired trials yield identical metrics for identical genomes',()=>{
  const subject=new World(8).alive[1]
  const [a,b]=experiment(8,subject,subject,presets[0],1,145)
  assert.deepEqual({...a,group:'B'},b)
})
test('a structured-cloned save restores lineage data and both random streams',()=>{
  const original=new World(42097)
  original.kill(original.alive[0],'Test fixture')
  for(let i=0;i<35;i++)original.step()
  const restored=World.restore(structuredClone(original))
  assert.equal(restored.get(1)?.death,'Test fixture')
  for(let i=0;i<90;i++){original.step();restored.step()}
  assert.deepEqual(restored,original)
})

test('new worlds spread a seeded population across the habitat and later generations use traceable codes',()=>{
  const world=new World(42097)
  const counts=(w:World)=>[w.alive.filter(c=>!c.predator).length,w.alive.filter(c=>c.predator).length]
  const [creatures,predators]=counts(world)
  assert.ok(creatures>=35&&creatures<=65)
  assert.equal(predators,Math.floor(creatures/10))
  assert.deepEqual(counts(new World(42097)),[creatures,predators])
  const seededCounts=[1,2,3,4,5].map(seed=>counts(new World(seed)))
  assert.ok(new Set(seededCounts.map(count=>count.join(','))).size>1)
  for(const [prey,hunters] of seededCounts)assert.equal(hunters,Math.floor(prey/10))
  assert.equal(new Set(world.alive.map(c=>c.name)).size,world.alive.length)
  assert.ok(Math.max(...world.alive.map(c=>c.x))-Math.min(...world.alive.map(c=>c.x))>800)
  const [a,b]=world.alive
  const child=world.spawn(a.x,a.y,false,a,undefined,b,25)!
  assert.equal(child.name,'A2')
  const sibling=world.spawn(a.x,a.y,false,a,undefined,b,25)!
  assert.equal(child.name,'A2-1')
  assert.equal(sibling.name,'A2-2')
  let ancestor=child
  for(let i=3;i<=6;i++){
    const next=world.spawn(a.x,a.y,false,ancestor,undefined,b,25)!
    assert.equal(next.parent,ancestor.id)
    assert.equal(next.secondParent,b.id)
    if(i<6)assert.equal(next.name,'A'+i)
    else assert.match(next.name,/^X[A-Z0-9]+$/)
    ancestor=next
  }
})
test('well-fed pairs can have four offspring in total but never a fifth',()=>{
  const world=new World(4,0)
  world.map.fill(0)
  const a=world.spawn(200,200)!,b=world.spawn(209,200)!
  a.energy=b.energy=100;world.tick=120
  world.mate(a,b,1)
  assert.equal(world.births,4)
  assert.equal(a.offspring,4)
  assert.equal(b.offspring,4)
  a.energy=b.energy=100;world.tick=400
  world.mate(a,b,1)
  assert.equal(world.births,4)
})
test('the live simulation records matching mated frames for both parents',()=>{
  const world=new World(4,0)
  world.map.fill(0);world.food=[];world.settings.regen=0
  const a=world.spawn(200,200)!,b=world.spawn(209,200)!
  a.heading=0;b.heading=Math.PI;a.energy=b.energy=96
  world.tick=120
  world.step()
  assert.equal(world.births,2)
  for(const parent of [a,b]){
    const event=parent.activities?.find(e=>e.kind==='Mated')
    assert.equal(event?.decision.tick,world.tick)
    assert.equal(event?.decision.litter,2)
    assert.deepEqual(event?.brain,parent.brain)
  }
})

test('manual food placement works at the resource cap and anchors food at the click',()=>{
  const world=new World(42097,0)
  world.map.fill(0)
  world.food=Array.from({length:1400},()=>({x:20,y:20,amount:15}))
  const result=world.placeFood(950,450)
  assert.deepEqual(result,{added:20,relocated:20})
  assert.equal(world.food.length,1400)
  assert.ok(world.food.some(f=>f.x===950&&f.y===450))
  assert.equal(world.food.filter(f=>Math.hypot(f.x-950,f.y-450)<=35).length,20)
})

test('manual food only uses land tiles, including near the map edge',()=>{
  const world=new World(42097,0)
  world.food=[]
  world.map.fill(3)
  assert.deepEqual(world.placeFood(20,20),{added:0,relocated:0})
  assert.equal(world.food.length,0)
  world.map[0]=0
  const result=world.placeFood(2,2)
  assert.ok(result.added>0)
  assert.ok(world.food.every(f=>f.x>=0&&f.x<16&&f.y>=0&&f.y<16))
})
