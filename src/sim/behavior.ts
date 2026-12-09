import {at} from './environment'
import {clamp} from './genetics'
import type {Creature,Point} from './world'

export const sightRadius=(vision:number,daylight=1)=>(135+180*vision)*(.65+.35*daylight)
export const matingEnergy=(cost:number)=>Math.max(90,cost+12)
export const matureAge=120
export const maxPairOffspring=4

export function canSee(map:Uint8Array,observer:Point&{heading:number},target:Point,radius:number){
  const dx=target.x-observer.x,dy=target.y-observer.y,distance=Math.hypot(dx,dy)
  if(distance>radius)return false
  if(distance>15&&Math.cos(Math.atan2(dy,dx)-observer.heading)<-.43)return false
  const segments=Math.ceil(distance/8)
  for(let j=1;j<segments;j++){
    if(at(map,observer.x+dx*j/segments,observer.y+dy*j/segments)>=4)return false
  }
  return true
}

export function steer(c:Creature,target:Point,away=false){
  const angle=Math.atan2(target.y-c.y,target.x-c.x)+(away?Math.PI:0)-c.heading
  return clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-.45,.45)
}
