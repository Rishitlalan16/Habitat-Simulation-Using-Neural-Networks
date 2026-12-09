import type {climate} from './sim/environment'
import type {Creature,Food,Settings,Sample} from './sim/world'
export type Registry=Pick<Creature,'id'|'name'|'born'|'dead'|'parent'|'secondParent'|'root'|'generation'|'offspring'|'cluster'|'predator'>&{traits:number[]}
export type Marker=Pick<Creature,'id'|'name'|'x'|'y'|'heading'|'cluster'|'predator'|'generation'>&{size:number}
export interface Snapshot {
  tick:number;seed:number;settings:Settings;map:Uint8Array;weather:ReturnType<typeof climate>;
  creatures:Marker[];food:Food[];selected?:Creature;stats:Sample[];registry?:Registry[]
}
export const colors=['#6cffb2','#62e9ed','#e2e89a','#ac98f0','#84d4ff','#faad73','#c7f07a','#f0a5d2','#91ecd4','#e9d896','#a3afff','#69cb96']

export const creatureColor=(predator:boolean)=>predator?'#ff454d':'#46a9ff'
