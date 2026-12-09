import {forward,inputs,layers,outputs} from './sim/genetics'
import type {Creature} from './sim/world'

export interface Neuron {layer:number;index:number}

export function offset(layer:number,index:number){
  let start=0
  for(let l=1;l<layer;l++)start+=layers[l]*(layers[l-1]+1)
  return start+index*(layers[layer-1]+1)
}

export function neuronName({layer,index}:Neuron){
  if(layer===0)return inputs[index]
  if(layer===layers.length-1)return outputs[index]
  return 'Hidden layer '+layer+' · neuron '+(index+1)
}

export function connections(c:Creature,{layer,index}:Neuron){
  const activation=c.brain[layer][index]
  const incoming=layer===0?[]:Array.from(c.brain[layer-1],(signal,i)=>{
    const weight=c.dna.weights[offset(layer,index)+1+i]
    return {neuron:{layer:layer-1,index:i},weight,signal,contribution:signal*weight}
  })
  const outgoing=layer===layers.length-1?[]:Array.from(c.brain[layer+1],(_,i)=>{
    const weight=c.dna.weights[offset(layer+1,i)+1+index]
    return {neuron:{layer:layer+1,index:i},weight,signal:activation,contribution:activation*weight}
  })
  return {activation,bias:layer===0?undefined:c.dna.weights[offset(layer,index)],incoming,outgoing}
}

export function outputEffects(c:Creature,neuron:Neuron){
  const values=c.brain[0].slice()
  if(neuron.layer===0)values[neuron.index]=0
  const muted=forward(c.dna.weights,values,undefined,neuron).at(-1)!
  return outputs.map((name,index)=>({name,index,value:c.brain[3][index]-muted[index]}))
}

const outputRoles=[
  'Requests movement forward with a positive signal or backward with a negative signal.',
  'Changes heading. The direction follows the sign, and the signal is multiplied by 0.36 radians.',
  'Scales the thrust applied to movement.',
  'Requests a bite above +0.05. Food must be within reach.',
  'Requests an attack above +0.14. Only predators can attack reachable prey.',
  'An inherited reproductive signal. Mating follows the world rules for mutual sight, distance, energy and the pair’s offspring limit.',
  'Stops movement and reduces the basal energy cost above +0.48.',
  'Reduces damage from attacks while the brace signal exceeds +0.25.',
]
export function neuronRole(neuron:Neuron){
  const {layer,index}=neuron
  if(layer===3)return outputRoles[index]
  if(layer!==0)return 'Combines the incoming signals with a bias, then passes the result through tanh. Its role depends on which signals and weights are active in this frame.'
  if(index<12){
    const object=['food patch','creature','predator','obstacle'][Math.floor(index/3)]
    return [
      'Reports whether the detected '+object+' is ahead or behind the creature.',
      'Reports the side of the creature where it detected the '+object+'.',
      'Reports how close the detected '+object+' is. Larger values mean it was closer.',
    ][index%3]
  }
  const roles=[
    'Energy at the time of sensing, as a fraction of capacity.',
    'Hunger at the time of sensing. A high value means the creature had little energy before it acted.',
    'Health at the time of sensing, as a fraction of maximum health.',
    'Age divided by 3,200 ticks, capped at one.',
    'Local temperature relative to 22 °C, scaled by 40.',
    'Current level of daylight, which also affects sight range.',
    'Current rainfall intensity.',
    'Position in the seasonal cycle.',
    'One when the creature is on grassland.',
    'One when the creature is in a forest.',
    'One when the creature is in a desert.',
    'One when the creature is in water.',
    'One when the creature is on a mountain tile.',
    'Horizontal component of the creature’s heading.',
    'Vertical component of the creature’s heading.',
    'Number of nearby visible creatures divided by 12, capped at one.',
    'Inherited body size.',
    'Inherited movement speed.',
    'How close water is on the terrain sensor rays.',
    'A recurring signal based on the world tick.',
  ]
  return roles[index-12]
}

export function recordedAction(c:Creature,index:number){
  const d=c.decision
  if(!d)return 'No recorded action for this frame.'
  const moved=d.moved.toFixed(2)+' units'
  return [
    d.moved?'Moved '+moved+(d.steering?' · '+d.steering:''):'Stayed in place.',
    Math.abs(d.turned)>0.0001?'Turned '+(d.turned*180/Math.PI).toFixed(1)+'°':'Heading was unchanged.',
    d.moved?'The creature moved '+moved+' after applying thrust, intensity and terrain.':'The creature did not move.',
    d.meal?'Ate '+d.meal.toFixed(2)+' energy units of food.':c.brain[3][3]>.05?'Requested a bite, but no reachable food was consumed.':'The Eat signal did not reach the bite threshold.',
    d.attacked?'Attacked prey.':'No attack landed.',
    d.matedWith?'Mated with '+d.matedWith+' and produced '+d.litter+' offspring.':'No mating this tick.',
    d.resting?'Rested this tick.':d.steering?'Steering took priority over rest.':'Rest signal below its threshold.',
    d.braced?'Bracing in this frame.':'Brace signal below its threshold.',
  ][index]
}
