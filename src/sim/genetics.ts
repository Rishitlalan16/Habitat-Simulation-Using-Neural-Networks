export const layers = [32,24,16,8]
export const parameterCount = 1328
export const inputs = ['Food ahead','Food side','Food proximity','Creature ahead','Creature side','Creature proximity','Predator ahead','Predator side','Predator proximity','Obstacle ahead','Obstacle side','Obstacle proximity','Energy','Hunger','Health','Age','Temperature','Daylight','Rain','Season','Grass','Forest','Desert','Water','Mountain','Heading X','Heading Y','Crowding','Body size','Speed','Water proximity','Tick phase']
export const outputs = ['Thrust','Turn','Intensity','Eat','Attack','Reproduce','Rest','Brace']
export const traitNames = ['Speed','Size','Vision','Metabolism','Insulation'] as const
export class Random {
  constructor(public state: number) { this.state = state >>> 0 }
  next() {
    let n = this.state = (this.state + 0x6D2B79F5) >>> 0
    n = Math.imul(n ^ (n >>> 15), n | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}
export const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo,n))
export interface Genome { weights: Float32Array; traits: number[] }
export function genome(rng: Random): Genome {
  return {weights: Float32Array.from({length: parameterCount}, () => (rng.next()*2-1)*.7), traits: traitNames.map(() => rng.next())}
}
export function forward(weights: Float32Array, sensors: Float32Array, activations: Float32Array[] = layers.slice(1).map(size => new Float32Array(size)), silent?:{layer:number;index:number}) {
  let current = sensors, p = 0
  let layer=1
  for (const next of activations) {
    for (let j = 0; j < next.length; j++) {
      let value = weights[p++]
      for (const input of current) value += input * weights[p++]
      next[j] = silent?.layer===layer&&silent.index===j?0:Math.tanh(value)
    }
    current = next
    layer++
  }
  return [sensors, ...activations]
}
export function inherit(parent: Genome, rng: Random, rate: number, strength: number, other?: Genome) {
  let changes = 0
  const mutate = (value: number, lo: number, hi: number) => {
    if (rng.next() >= rate) return value
    const result = clamp(value + (rng.next()*2-1)*strength, lo, hi)
    if (result !== value) changes++
    return result
  }
  const weights = parent.weights.map((v,i) => mutate(other && rng.next()<.5 ? other.weights[i] : v,-3,3))
  const traits = parent.traits.map((v,i) => mutate(other && rng.next()<.5 ? other.traits[i] : v,0,1))
  return {genome:{weights,traits},changes}
}
export function distance(a: Genome,b: Genome) {
  let weights = 0, traits = 0
  for(let i=0;i<a.weights.length;i++) weights += (a.weights[i]-b.weights[i])**2
  for(let i=0;i<a.traits.length;i++) traits += (a.traits[i]-b.traits[i])**2
  return .7*Math.sqrt(weights/a.weights.length)/6 + .3*Math.sqrt(traits/a.traits.length)
}
