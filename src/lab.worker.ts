import {experiment} from './sim/lab'
onmessage=({data:m})=>postMessage(experiment(m.seed,m.a,m.b,m.preset,m.trials,m.ticks))
