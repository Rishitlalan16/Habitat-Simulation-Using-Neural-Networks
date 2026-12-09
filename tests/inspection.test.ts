import test from 'node:test'
import assert from 'node:assert/strict'
import {habitatCamera} from '../src/habitatCamera'
import {connections,offset,outputEffects,recordedAction} from '../src/brainInspection'
import {at,width,height} from '../src/sim/environment'
import {World} from '../src/sim/world'

test('the whole map fits at minimum zoom and camera pan cannot expose space outside it',()=>{
  for(const [w,h] of [[900,425],[360,480],[1920,1080]]){
    const overview=habitatCamera(w,h,width,height,1,300,300)
    assert.equal(overview.x,0)
    assert.equal(overview.y,0)
    assert.equal(overview.sx*width,w)
    assert.equal(overview.sy*height,h)
    for(const pan of [-4000,4000]){
      const t=habitatCamera(w,h,width,height,2,pan,-pan)
      assert.ok(t.x<=0&&t.y<=0)
      assert.ok(t.x+width*t.sx>=w&&t.y+height*t.sy>=h)
    }
  }
})
test('the default seeded population favors riverbanks over mountain edges',()=>{
  const world=new World(42097,100)
  const near=(type:number)=>world.alive.filter(c=>Array.from({length:16},(_,i)=>i*Math.PI/8).some(angle=>
    [24,48,64].some(radius=>at(world.map,c.x+Math.cos(angle)*radius,c.y+Math.sin(angle)*radius)===type))).length
  assert.equal(world.alive.length,100)
  assert.ok(near(3)>near(4)*2)
  assert.ok(world.alive.every(c=>at(world.map,c.x,c.y)<3))
})
test('the inspector reports a real meal and traces hunger through weighted connections',()=>{
  const world=new World(2,0)
  world.food=[];world.settings.regen=0
  const c=world.spawn()!
  c.energy=40
  c.dna.weights.fill(0)
  c.dna.weights[offset(1,0)+1+13]=1
  c.dna.weights[offset(2,0)+1]=1
  c.dna.weights[offset(3,3)+1]=1
  world.addFood(c.x,c.y)
  world.step()
  const hunger=connections(c,{layer:0,index:13})
  const eat=connections(c,{layer:3,index:3})
  assert.ok(hunger.activation>.59&&hunger.activation<.61)
  assert.equal(hunger.outgoing[0].contribution,hunger.activation)
  assert.ok(Math.abs(Math.tanh(eat.incoming[0].contribution)-eat.activation)<1e-7)
  assert.equal(outputEffects(c,{layer:0,index:13})[3].value,eat.activation)
  assert.equal(c.decision?.tick,1)
  assert.match(recordedAction(c,3),/Ate 8\.00/)
  assert.equal(c.activities?.[0].kind,'Ate food')
  const saved=c.activities![0]
  c.brain[0][13]=0
  assert.equal(saved.brain[0][13],hunger.activation)
})
test('classic saves expand while preserving the original tiles and creature positions',()=>{
  const world=new World(2,0)
  world.map.fill(0)
  const c=world.spawn(56,40)!
  const saved=structuredClone(world)
  saved.map=new Uint8Array(2400)
  saved.map[60*2+2]=5
  const expanded=World.restore(saved)
  assert.equal(expanded.map.length,width*height/256)
  assert.deepEqual(expanded.get(c.id),c)
  assert.equal(at(expanded.map,40,40),5)
})
