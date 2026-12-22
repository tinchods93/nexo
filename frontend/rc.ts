// Dinámica en coordenadas del mundo, en píxeles y segundos. La carrocería
// orienta la tracción, pero la velocidad no cambia de dirección al instante.
type Point={x:number,y:number}
type Driver=Point & {dir:string,heading?:number,slip?:boolean,braking?:boolean}
type Keys=Record<string,boolean>
const dirs=['right','down','left','up']
const approach=(x:number,y:number,step:number)=>x+Math.max(-step,Math.min(step,y-x))
export const bearing=(dir:string)=>Math.max(0,dirs.indexOf(dir))*Math.PI/2
export function chassis(){
 let vx=0,vy=0,steer=0
 function reset(){vx=vy=steer=0}
 function drive(a:Driver,dt:number,k:Keys,wall:(x:number,y:number)=>Point|null,free:(x:number,y:number)=>boolean){
  const gas=Number(!!(k.w||k.arrowup))-Number(!!(k.s||k.arrowdown))
  const turn=Number(!!(k.d||k.arrowright))-Number(!!(k.a||k.arrowleft))
  const slide=!!k.shift
  let angle=a.heading??bearing(a.dir)
  const steps=Math.ceil(dt*120),h=dt/Math.max(1,steps)
  for(let i=0;i<steps;i++){
   const cos=Math.cos(angle),sin=Math.sin(angle)
   let forward=vx*cos+vy*sin,lateral=-vx*sin+vy*cos
   steer=approach(steer,turn,h*(turn?7:10))
   a.braking=slide||gas*forward<-4
   if(slide)forward=approach(forward,0,h*158)
   else if(a.braking)forward=approach(forward,0,h*620)
   else if(gas)forward=approach(forward,gas>0?313:-116,h*(gas>0?448:220))
   else forward=approach(forward,0,h*(48+Math.abs(forward)*.30))
   // Adherencia limitada: al cruzar el auto conserva inercia lateral.
   lateral=approach(lateral,0,h*(slide?130:760))
   lateral*=Math.exp(-(slide?1.4:6)*h)
   a.slip=Math.abs(lateral)>13||slide&&Math.abs(forward)>50
   vx=forward*cos-lateral*sin;vy=forward*sin+lateral*cos
   const yaw=steer*forward/(38+.255*Math.abs(forward))*(slide?1.42:1)
   angle+=yaw*h
   let x=a.x+h*vx,y=a.y+h*vy
   const n=wall(x,y)
   if(n){
    // Quitar la componente normal, conservar la tangente y rebotar suavemente.
    const hit=Math.max(0,vx*n.x+vy*n.y)
    vx=(vx-1.16*hit*n.x)*.96;vy=(vy-1.16*hit*n.y)*.96
    x=a.x+vx*h;y=a.y+vy*h
    if(wall(x,y))continue
   }
   if(free(x,y)){a.x=x;a.y=y}
   else{vx=vy=0;break}
  }
  a.heading=Math.atan2(Math.sin(angle),Math.cos(angle))
  a.dir=dirs[(Math.round(angle/(Math.PI/2))%4+4)%4]
 }
 function ahead(){return {x:vx*.32,y:vy*.32}}
 return {drive,reset,ahead}
}
