export function habitatCamera(viewWidth:number,viewHeight:number,worldWidth:number,worldHeight:number,zoom:number,x:number,y:number){
  const sx=(viewWidth/worldWidth)*zoom,sy=(viewHeight/worldHeight)*zoom
  const boundX=viewWidth*(zoom-1)/2,boundY=viewHeight*(zoom-1)/2
  const panX=Math.max(-boundX,Math.min(boundX,x)),panY=Math.max(-boundY,Math.min(boundY,y))
  return {sx,sy,x:panX-boundX,y:panY-boundY,panX,panY}
}
