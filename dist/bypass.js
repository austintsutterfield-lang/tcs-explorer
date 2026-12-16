import * as T from './three.js'
import {kit} from './sections.js'

export const bypassPoints={
  inlet:[-1.32,-.395,.11], drive:[.53,1.126,.355], stem:[0,.559,.085],
  disc:[.045,-.598,.056], outlet:[1.328,-.395,.11]
}

const period=14,fullSpeed=.38
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
// Integrate a smooth stroke rather than multiplying elapsed time by the
// current speed. The arrows keep their position when demand reverses.
function integrated(t,a,b){
 const u=clamp((t-a)/(b-a))
 return (b-a)*u*u*u*(1-u*.5)+Math.max(0,t-b)
}
export function bypassCycle(t){
 const stroke=clamp((t-.166)/.257)-clamp((t-.66)/.24)
 const open=ease(stroke)
 const travel=fullSpeed*period*(integrated(t,.166,.423)-integrated(t,.66,.90))
 return {open,travel,stroke,reduced:t>=.166&&t<.66}
}
// Three complete passes in the automatic cycle. Manual and automatic
// operation both measure travel in metres along the external crossover.
const passesPerMetre=3/bypassCycle(1).travel

// The overview, switch and cutaway share the same shaft position. Integrate
// distance per frame so that a speed change never rephases moving arrows.
export function bypassDrive(){
 let stroke=0,velocity=0,cycle=0
 return {
   open:0,travel:0,rack:0,auto:false,reduced:false,
   automatic(on){
     if(on&&!this.auto){
       // Join the appropriate half of the cycle without snapping the disc.
       cycle=stroke===0?0:this.reduced?.166+.257*stroke:.66+.24*(1-stroke)
     }
     this.auto=on
   },
   tick(dt,low,run,instant){
     const before=this.open
     if(this.auto){
       if(run)cycle=(cycle+dt/period)%1
       const state=bypassCycle(cycle)
       stroke=state.stroke
       velocity=0
       this.reduced=state.reduced
     }else{
       this.reduced=low
       const target=Number(low)
       if(instant)stroke=target
       if(stroke!==target){
         velocity+=((low?1:-1)-velocity)*(1-Math.exp(-dt*24))
         stroke=clamp(stroke+velocity*dt/1.18)
       }
       if(stroke===target)velocity=0
     }
     this.open=ease(stroke)
     if(run){
       const fraction=(before+this.open)*.5
       this.travel+=dt*fullSpeed*fraction
       this.rack+=dt*(.36-.256*fraction)
     }
     return before!==this.open
   }
 }
}

// A section through the crossover, looking across the axis of the pipe.
export function bypass(){
 const {root,mesh,block,shaft,drum,section,face}=kit()
 const pi=Math.PI,mid=-.418,bore=.463
 const blue=0x247eae,ink=0x182f41,gun=0x354d60,alloy=0x8196a7,steel=0xb6c9d4,
       bright=0xe1e9ed,navy=0x21628b,orange=0xdd903c,gold=0xf1b552,bronze=0xb97c36
 const discRoot=new T.Group()
 root.add(discRoot)
 function turn(m){
   // Children are modeled in assembly coordinates. The stem axis is global Y.
   discRoot.add(m)
   return m
 }
 function spool(id,a,b,r,inside,c,cut,liner=gun){
   const start=root.children.length,d=Math.min(.016,(b-a)*.185)
   section(id,[[r-d,a],[r,a+d],[r,b-d],[r-d,b]],r-inside,c,cut,1.476,liner,34)
   const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-pi/2)
   for(const m of root.children.slice(start)){
     m.position.applyQuaternion(q);m.position.y+=mid;m.quaternion.premultiply(q)
   }
 }
 // Pipe stubs, flange hubs, face seals and studs on the uncut half.
 for(const s of [-1,1]){
   const id=s<0?'inlet':'outlet'
   const wall=(a,b,r,c,cut,inner=bore)=>spool(id,s<0?-b:a,s<0?-a:b,r,inner,c,cut)
   const tint=s<0?0x247eae:0xd16a41
   wall(.483,1.734,.544,tint,steel)
   wall(.459,.746,.619,alloy,bright,.539)
   wall(.46,.53,.731,gun,alloy,.61)
   wall(.264,.464,.838,alloy,bright)
   wall(.239,.266,.737,ink,gun)
   for(let i=0;i<6;i++){
     const a=(i+.5)*pi/6,y=mid+.719*Math.cos(a),z=-.719*Math.sin(a)
     const bolt=(x,l,r,col,n=14)=>shaft('disc',[(x-l*.5)*s,y,z],[(x+l*.5)*s,y,z],r,col,n)
     bolt(.239,.48,.035,gun)
     bolt(.478,.034,.081,gun)
     bolt(.531,.084,.071,steel,6)
     bolt(.593,.041,.037,alloy)
   }
 }
 spool('disc',-.242,.242,.675,.512,navy,0x6d9fb4)
 spool('disc',-.24,.24,.524,bore,ink,0x324754,0x192c36)
 spool('disc',-.134,.134,.702,.669,navy,0x487e9b)
 // Dim stagnant fluid on the return side. Keep the pipe colors fixed.
 const fluid=[],supplyTint=new T.Color(blue)
 for(const s of [-1,1]){
   const id=s<0?'inlet':'outlet'
   const side=face(id,[[bore,s<0?-1.731:0],[bore,s<0?0:1.731]],s<0?0x316d8f:0x687f8d,-.165,.02).m
   side.rotation.z=-pi/2;side.position.y=mid
   fluid.push({color:side.material.color,idle:side.material.color.clone()})
 }
 // Valve neck, lower trunnion and stem bushings.
 drum('stem',mid-.691,.145,.132,navy)
 drum('stem',mid-.765,.135,.036,alloy)
 drum('stem',mid-.797,.066,.042,gun,6)
 drum('stem',.258,.138,.194,navy)
 drum('stem',.368,.175,.076,gun)
 drum('stem',.411,.137,.032,steel)
 drum('stem',.444,.114,.046,bronze,8)
 turn(drum('stem',-.134,.064,1.729,steel,28))
 turn(block('stem',[0,.545,.061],[.029,.152,.012],ink,.004))
 turn(drum('stem',.703,.115,.145,alloy,8))
 turn(drum('stem',.785,.161,.049,ink,24))
 // The plane of the disc starts perpendicular to flow, through the YZ plane.
 const blade=(x,r,t,c)=>turn(shaft('disc',[x-t/2,mid,0],[x+t/2,mid,0],r,c,64))
 blade(0,.462,.042,bright)
 for(const s of [-1,1]){
   blade(.024*s,.438,.013,alloy)
   blade(.032*s,.403,.011,steel)
   for(const y of [mid-.237,mid+.237]){
     turn(shaft('disc',[.068*s,y,0],[.102*s,y,0],.036,ink,6))
   }
 }
 turn(drum('disc',mid,.087,.854,gun,32))
 for(const y of [mid-.395,mid+.395])turn(drum('disc',y,.095,.051,alloy))
 // Electric quarter-turn actuator and position pointer.
 block('drive',[.13,.838,0],[1.175,.124,.694],ink,.049)
 block('drive',[.13,1.025,0],[1.142,.303,.676],gun,.061)
 block('drive',[.13,1.151,0],[1.20,.247,.718],orange,.065)
 block('drive',[.13,1.055,0],[1.198,.031,.717],0xd37022,.012)
 block('drive',[-.025,1.151,.358],[.457,.14,.015],ink,.014)
 const lamps=[],off=new T.Color(0x465a66),on=new T.Color(0x6ed7c7)
 for(let i=0;i<7;i++)lamps.push(block('drive',[-.201+i*.059,1.151,.37],[.044,.074,.013],0x465a66,.005))
 for(const s of [-1,1])for(const x of [-.37,.63]){
   drum('drive',1.275,.038,.021,gun,8,x,.258*s)
   block('drive',[x,1.288,.258*s],[.048,.006,.009],steel)
 }
 shaft('drive',[.656,.942,0],[.761,.942,0],.085,ink,8)
 shaft('drive',[.761,.942,0],[.86,.942,0],.067,alloy,8)
 drum('drive',1.286,.25,.032,gun,44)
 turn(drum('drive',1.324,.202,.053,ink,44))
 turn(block('drive',[0,1.356,0],[.045,.019,.359],gold,.008))
 turn(drum('drive',1.328,.028,.048,gold,10,0,.197))
 // Show the near-side stream through the widening gap. The path rises in
 // front of the leading rim, then settles back inside the discharge pipe.
 const arrow=new T.Shape([[-.05,.073],[.052,0],[-.05,-.073],[-.05,-.031],[-.007,0],[-.05,.031]].map(p=>new T.Vector2(...p)))
 const arrows=[],g=new T.ExtrudeGeometry(arrow,{depth:.008,bevelEnabled:false})
 for(const side of [-1,1])for(let i=0;i<8;i++){
   const m=mesh('disc',g,0xf1fcff,[0,0,0],0,true)
   const border=mesh('disc',g,0x175576,[0,0,0],0,true)
   m.material.side=T.DoubleSide
   arrows.push({m,border,y:side*.166,offset:(i+(side<0?.49:0))/8})
 }
 function update(t,selected,spread,drive){
   const {open,travel}=drive??bypassCycle(t)
   const angle=open*pi*.5,phase=travel*passesPerMetre
   discRoot.rotation.y=angle
   for(let i=0;i<lamps.length;i++)lamps[i].material.color.lerpColors(off,on,ease(open*lamps.length-i))
   const strength=ease((open-.08)/.69)
   for(const {color,idle} of fluid)color.lerpColors(idle,supplyTint,open)
   for(const {m,border,y,offset} of arrows){
     const u=(offset+phase)%1,x=(u-.5)*3.34
     const z=.078+(.072+.289*Math.cos(angle))*(1-ease((Math.abs(x)-.48)/.565))
     m.position.set(x,mid+y,z)
     m.visible=strength>.001
     m.scale.setScalar(Math.max(.0001,strength*ease(Math.min(u,1-u)*29)))
     border.position.set(x-.004,mid+y,z-.005)
     border.visible=m.visible; border.scale.setScalar(1.21*m.scale.x)
   }
 }
 update(0)
 return {root,span:4.02,yaw:-.381,el:.18,period,update}
}
