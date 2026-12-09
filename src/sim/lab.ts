import {width,height,tile} from './environment'
import {World,type Creature} from './world'
import {forward} from './genetics'
export type Subject=Pick<Creature,'name'|'dna'|'predator'>
export const presets=['Food scarcity','Predator invasion','Extreme climate','Geographic isolation','High mutation','Resource abundance']
export function experiment(seed:number,a:Subject,b:Subject|undefined,preset:string,trials:number,ticks:number) {
  const results=[]
  for(let trial=0;trial<trials;trial++)for(const [group,subject] of [['A',a],['B',b]] as const){
    const world=new World(seed+trial,0)
    if(preset===presets[0]){world.settings.regen=.22;world.food.length=65}
    if(preset===presets[1])for(let i=0;i<12;i++)world.spawn(undefined,undefined,true)
    if(preset===presets[2])world.settings.temperature=24
    if(preset===presets[3])for(let y=0;y<height;y+=tile)world.paint(width/2,y,5,0)
    if(preset===presets[4])world.settings.mutation=.22
    if(preset===presets[5])world.settings.regen=5
    for(let i=0;i<24;i++) {
      const point=world.randomPoint()
      const control=world.spawn(point.x,point.y,a.predator)
      if(control&&subject){control.dna=subject.dna;control.brain=forward(subject.dna.weights,new Float32Array(32))}
    }
    const founders=world.alive.slice(-24)
    const founderIds=new Set(founders.map(c=>c.id))
    for(let i=0;i<ticks;i++)world.step()
    results.push({trial:trial+1,seed:seed+trial,group,genome:subject?.name??'Random controls',preset,ticks,
      survivors:founders.filter(c=>c.dead===undefined).length,births:[...world.archive.values(),...world.alive].filter(c=>c.generation>0&&founderIds.has(c.root)).length,
      lifespan:founders.reduce((s,c)=>s+(c.dead??ticks),0)/founders.length,
      descendants:world.alive.filter(c=>c.generation>0&&founderIds.has(c.root)).length})
  }
  return results
}
