export const width = 1600, height = 960, tile = 16, cols = width/tile, rows = height/tile
export const biomes = ['Grassland','Forest','Desert','Water','Mountain','Barrier']
const riverCenter=(x:number)=>.55+.11*Math.sin(x*7.8+.2)+.047*Math.sin(x*16.1-1.1)
export const terrain = () => Uint8Array.from({length: cols*rows}, (_,i) => {
  const x = (i%cols+.5)/cols, y = (Math.floor(i/cols)+.5)/rows
  const wave = Math.sin(x*30+y*25)*.018 + Math.cos(x*68-y*43)*.008
  const lake = ((x-.69)/.12)**2+((y-riverCenter(.69))/.155)**2
  const bank=Math.abs(y-riverCenter(x))
  if (lake < .87+wave*7 || bank < .019+.009*(1+Math.sin(x*12))) return 3
  const ridge=((x-.20)/.27)**2+((y-.18)/.22)**2
  const peaks=((x-.85)/.14)**2+((y-.20)/.205)**2
  if (Math.min(ridge,peaks) < .77+wave*10) return 4
  if (x>.76&&y>.81&&bank>.15&&Math.sin(x*14+y*15)>.1) return 2
  if (bank<.09&&Math.sin(x*58+y*31)>.15 || Math.sin(x*21+y*4)+Math.cos(y*23-x*12)>.64) return 1
  return 0
})
export function habitatWeight(map:Uint8Array,x:number,y:number){
  let weight=1
  for(const [dx,dy] of [[-64,0],[64,0],[0,-64],[0,64],[-48,-48],[48,-48],[-48,48],[48,48]]){
    const biome=at(map,x+dx,y+dy)
    if(biome===3)weight+=2.2
    if(biome===4)weight-=.23
  }
  return Math.max(.14,weight)
}
export const at = (map: Uint8Array,x: number,y: number) => x<0||y<0||x>=width||y>=height ? 5 : map[Math.floor(y/tile)*cols+Math.floor(x/tile)]
export const climate = (tick: number, offset: number, drought: boolean) => {
  const season = Math.sin(tick/1600), daylight = .62 + .38*Math.cos(tick/135)
  const rain = drought ? 0 : (Math.sin(tick/227+1)+Math.cos(tick/83)) > 1.25 ? .65 : .12
  return {season,daylight,rain,temp:22+season*13+(daylight-.6)*10+offset}
}
export class Spatial<T extends {x:number;y:number}> {
  buckets = new Map<string,T[]>()
  add(item:T) {
    const key = Math.floor(item.x/48)+','+Math.floor(item.y/48)
    const bucket = this.buckets.get(key)
    if(bucket) bucket.push(item)
    else this.buckets.set(key,[item])
  }
  near(x:number,y:number,r:number) {
    const result:T[]=[]
    for(let a=Math.floor((x-r)/48);a<=Math.floor((x+r)/48);a++)
      for(let b=Math.floor((y-r)/48);b<=Math.floor((y+r)/48);b++) {
        const bucket=this.buckets.get(a+','+b)
        if(bucket) result.push(...bucket)
      }
    return result
  }
}
