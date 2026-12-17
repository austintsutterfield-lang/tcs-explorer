import * as T from './three.js'

// Enlarged position indicators are centered on the actual return-valve shafts.
// The actuator case stays fixed. The arrow, hub and manual flag turn together.
const pi=Math.PI
const teal=new T.Color(0x04ac93),blue=new T.Color(0x3778c0),amber=new T.Color(0xf89a32)
function ease(u){
 u=Math.min(1,Math.max(0,u))
 return u*u*(3-2*u)
}
export function valveMotion(group,s,ticks){
 if(!s.lineup)return
 const restore=s.lineup==='restore'
 const materials=new Map(),shapes=new Map()
 function hardware(parent,kind,color,x,y,z,...dims){
  const key=kind+':'+dims.join(',')
  if(!shapes.has(key)){
   const [a,b,c]=dims
   const shape=kind==='disk'?new T.CylinderGeometry(a,a,b,32).rotateX(pi/2):new T.BoxGeometry(a,b,c)
   shapes.set(key,shape)
  }
  if(!materials.has(color))materials.set(color,color.isMaterial?color:new T.MeshPhongMaterial({color,shininess:32}))
  const mesh=new T.Mesh(shapes.get(key),materials.get(color))
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
 }
 for(let i=0;i<8;i++){
  const dir=i<4?1:-1,x=.62+i%4*1.2+.266
  const dial=new T.Group(),needle=new T.Group()
  dial.name='EV-'+(i<4?'A':'B')+(i%4+1)
  dial.position.set(x,3.104,dir*(1.98+.347))
  if(dir<0)dial.rotation.y=pi
  group.add(dial)
  const enamel=new T.MeshBasicMaterial({color:restore?teal:amber})
  hardware(dial,'disk',0x263e51,0,0,.022,.207,.082)
  hardware(dial,'disk',0xb5c7d0,0,0,.058,.198,.03)
  hardware(dial,'disk',enamel,0,0,.074,.184,.015)
  hardware(dial,'disk',0x152e43,0,0,.084,.135,.012)
  for(let k=0;k<=4;k++){
   const a=k*pi/8
   const tick=hardware(dial,'box',0x132e41,.158*Math.cos(a),.158*Math.sin(a),.087,.034,k===0||k===4?.018:.01,.013)
   tick.rotation.z=a
  }
  dial.add(needle)
  needle.name='Position'
  // One end is longer so direction is unambiguous from across the pod.
  hardware(needle,'box',0x112c3c,0,.034,.107,.098,.462,.039)
  hardware(needle,'box',enamel,0,.034,.13,.08,.451,.017)
  hardware(needle,'box',0xffffff,0,.119,.146,.043,.219,.017)
  hardware(needle,'disk',0xf6fcff,0,0,.15,.051,.02)
  hardware(needle,'disk',0x223e54,0,0,.167,.024,.022)
  const start=restore?teal:amber,finish=restore?blue:teal
  const move=t=>{
   const f=ease((t-.28*i)/1.18)
   // Illustrated automatic positions vary among branches. These angles
   // convey modulation, with no implied field percentage or setpoint.
   needle.rotation.z=-pi/2*(restore?f*(.68+.06*(i%4)):1-f)
   enamel.color.copy(start).lerp(finish,f)
  }
  move(0)
  ticks.push(move)
 }
}
