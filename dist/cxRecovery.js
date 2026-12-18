import * as T from './three.js'
import {studio,technician,hand} from './cxTech.js'
import {RoundedBoxGeometry} from './rounded.js'

// A fixed two-port docking station and a pallet truck share one timeline.
// The receiver is exchanged only while the inlets are raised and isolated.
const V=(...p)=>new T.Vector3(...p),up=V(0,1,0)
const navy=0x223e55,ink=0x172d40,trim=0x395365,steel=0x9aadb9,silver=0xc7d3d9,
      black=0x182732,amber=0xf5a32b,boot=0x704832,teal=0x008782
const {sin,cos,PI:pi}=Math
const ramp=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const phases=[
 [1.4,'Isolating the full recovery tote'],
 [5.7,'Moving the full tote out on a pallet jack'],
 [10.4,'Bringing an empty tote to the skid'],
 [11.6,'Connecting the drain hoses'],
 [14.1,'Rinse water picks up residual cleaner'],
 [18,'Draining the reservoir and both pod drains']
]
export const rinsePhase=t=>phases.findIndex(([end])=>t%18<end)
export const rinseCue=t=>phases[rinsePhase(t)][1]
export const draining=t=>t>=14.1&&t<17.8
export const rinseFlow=t=>t>=11.6&&t<14.1
export const transfer=t=>ramp(t,14.1,17.8)
export const undocked=t=>ramp(t,.18,.93)-ramp(t,10.62,11.43)

// Solve a knee between a planted foot and the pelvis. On the return half
// of the stride the heel lifts, clears the floor and settles under load.
function walkingLeg(ctx,body,sign){
 const {sub,box,oval,loft,drum}=ctx
 const z=.123*sign
 const foot=sub(body),thigh=sub(body),calf=sub(body)
 box(foot,.04,.034,0,.303,.06,.131,black,.019)
 box(foot,.048,.085,0,.281,.085,.13,boot,.033)
 box(foot,-.009,.134,0,.16,.126,.131,boot,.032)
 for(let j=0;j<4;j++)box(foot,.064+.01*j,.158-.009*j,0,.012,.012,.092,black)
 loft(thigh,[[-.044,.074,.079],[0,.096,.086],[.15,.101,.092],[.34,.123,.099],[.445,.103,.093]],navy,16)
 box(thigh,.002,.216,sign*.094,.15,.166,.029,trim,.012)
 box(thigh,.002,.267,sign*.107,.146,.044,.024,navy,.009)
 loft(calf,[[-.014,.081,.073],[.051,.091,.082],[.25,.092,.084],[.381,.092,.082]],navy,16)
 drum(calf,0,.108,0,.094,.03,silver,16)
 oval(calf,0,.384,0,.097,.094,.087,navy)
 box(calf,.075,.377,0,.05,.142,.129,trim,.02)
 const ankle=V(),knee=V(),hip=V(),d=V()
 function bone(mesh,a,b,len){
  d.subVectors(b,a)
  mesh.position.copy(a);mesh.scale.y=d.length()/len
  mesh.quaternion.setFromUnitVectors(up,d.normalize())
 }
 return (stride,gait,bob)=>{
   const p=(stride+(sign>0?.5:0))%1
   const dx=p<.5?.27-1.08*p:-.27+.54*ramp(p,.5,1)
   const rise=p<.5?0:.118*sin(2*pi*(p-.5))**2
   foot.position.set(gait*dx+(1-gait)*sign*.067,gait*rise-bob,z)
   ankle.copy(foot.position);ankle.y+=.152
   hip.set(-.015,.898,z)
   d.subVectors(hip,ankle)
   const k=Math.sqrt(Math.max(.001,.397**2-d.lengthSq()/4))
   d.normalize()
   knee.lerpVectors(ankle,hip,.5);knee.x+=d.y*k;knee.y-=d.x*k
   bone(thigh,knee,hip,.397);bone(calf,ankle,knee,.384)
 }
}

function operator(parent){
 const ctx=studio(),{group,sub}=ctx
 parent.add(group)
 const pose=technician(ctx,[0,0,0],true)
 const legs=[-1,1].map(i=>walkingLeg(ctx,group,i))
 const far=hand(ctx,group,0,0,0,-1),near=hand(ctx,group,0,0,0,1)
 const farWrist=V(),nearWrist=V()
 return (t,x,y,distance,gait,rollingOut)=>{
   const stride=distance/1.08
   const turn=rollingOut?ramp(t,.28,1.34):0
   const yaw=-2.63*turn
   const wave=sin(2*pi*stride),bob=-.034*gait*wave*wave
   group.position.set(-1.935,bob,.037*gait*wave)
   group.rotation.y=yaw
   for(const leg of legs)leg(stride,gait,bob)
   const aim=(mesh,z)=>{
     mesh.position.set(x,y,z).sub(group.position).applyAxisAngle(up,-yaw)
     mesh.rotation.y=-yaw
   }
   aim(far,-.166+.323*turn);aim(near,.166)
   const free=ramp(turn,0,.53)
   near.position.lerp(nearWrist.set(.057+.196*wave*gait,.846+.04*wave*wave*gait,.276),free)
   near.rotation.y*=(1-free);near.rotation.z=-1.33*free
   farWrist.set(-.055,0,0).applyQuaternion(far.quaternion).add(far.position)
   nearWrist.set(-.055,0,0).applyQuaternion(near.quaternion).add(near.position)
   pose(farWrist,nearWrist,.14-.10*gait+.021*wave,-.44*turn)
 }
}

export function recovery(){
 const ctx=studio(),{group,add,sub,box,rod,drum,axle,sign}=ctx
 const load=sub(group)
 // The openings below the cage accept both forks. Wheel centres stay at
 // their rolling height while the forks and load rise together.
 for(const z of [-.627,0,.627])box(load,0,.065,z,1.51,.13,.154,navy,.012)
 box(load,0,.164,0,1.57,.073,1.49,trim,.018)
 const shell=add(load,new RoundedBoxGeometry(1.402,1.19,1.364,2,.075),
   new T.MeshPhongMaterial({color:0xd3e7eb,transparent:true,opacity:.22,depthWrite:false,shininess:28}),0,.797,0)
 shell.renderOrder=1
 const liquid=add(load,new RoundedBoxGeometry(1.37,1,1.33,2,.067),
   new T.MeshPhongMaterial({color:0xbc671f,shininess:22}),0,.797,0)
 const surface=box(load,0,1.284,0,1.31,.016,1.266,0xe9994a)
 for(const k of [1,-1]){
   for(const x of [-.712,-.36,0,.36,.712]){
     drum(load,x,.797,k*.702,.018,1.228,steel,10)
     rod(load,[k*.722,.181,x*.963],[k*.722,1.413,x*.963],.018,steel,.018,10)
   }
   for(const y of [.21,.59,.975,1.405]){
     rod(load,[-.745,y,k*.715],[.745,y,k*.715],.021,steel,.021,12)
     axle(load,k*.737,y,0,.021,1.44,steel,12)
   }
   box(load,0,.792,k*.727,1.183,.31,.034,ink)
   const tag=sign(load,0,.792,k*.747,1.116,.257,'RECOVERY','#152b39','#f5b336')
   if(tag&&k===-1)tag.rotation.y=pi
 }
 for(const [x,z] of [[0,-.38],[.314,.273]]){
   drum(load,x,1.415,z,.135,.062,navy)
   drum(load,x,1.459,z,.101,.039,amber)
   drum(load,x,1.481,z,.074,.018,ink)
 }
 // Pallet jack, split steel forks, load rollers and steering yoke.
 const frame=sub(group)
 for(const sign of [-1,1]){
   const z=.322*sign
   box(frame,-.151,.086,z,1.738,.076,.213,amber,.022)
   box(frame,-.872,.222,z,.273,.328,.115,amber,.026)
   box(frame,-.897,.296,z+.062*sign,.173,.061,.012,ink)
   for(const x of [.411,.522])axle(group,x,.05,z,.05,.173,black,16)
   axle(group,-1.073,.105,.106*sign,.105,.097,black)
   axle(group,-1.073,.105,.159*sign,.073,.012,steel)
   axle(group,-1.073,.105,.167*sign,.044,.01,ink)
 }
 box(frame,-.928,.291,0,.225,.187,.62,amber,.033)
 drum(group,-1.073,.203,0,.135,.125,ink)
 drum(group,-1.073,.311,0,.105,.154,amber)
 drum(group,-1.073,.404,0,.064,.117,silver)
 const handle=sub(group,-1.073,.342,0)
 drum(handle,0,.339,0,.033,.678,ink)
 drum(handle,0,.059,0,.055,.112,trim)
 for(const k of [-1,1]){
   rod(handle,[0,.62,0],[0,.759,k*.227],.025,black)
   rod(handle,[0,.759,k*.227],[0,.881,k*.227],.025,black)
 }
 axle(handle,0,.881,0,.026,.482,black)
 axle(handle,0,.84,0,.011,.181,amber)
 const walk=operator(group)
 // The aisle continues beyond the frame. Fade at its far end as well so
 // that a user orbiting or zooming out never sees the tote swap in place.
 const materials=new Map()
 group.traverse(m=>{
   if(m.isMesh)materials.set(m.material,{opacity:m.material.opacity,transparent:m.material.transparent})
 })
 function update(t){
   const out=t<5.7
   const u=out?(t-1.4)/4.23:(10.4-t)/4.63
   const amt=T.MathUtils.clamp(u,0,1)
   const gait=ramp(amt,0,.14)*(1-ramp(amt,.86,1))
   const easing=a=>a<.14?a*a/.28:a>.86?.86-(1-a)**2/.28:a-.07
   const d=6.48*easing(amt)/.86
   group.position.x=-2.67-d
   const fade=1-ramp(d,5.49,6.47)
   group.visible=fade>0
   for(const [material,base] of materials){
     const blend=base.transparent||fade<1
     if(material.transparent!==blend){material.transparent=blend;material.needsUpdate=true}
     material.opacity=fade*base.opacity
   }
   const height=1.084*(out?1:transfer(t))
   liquid.visible=surface.visible=height>.012
   liquid.scale.y=Math.max(.001,height);liquid.position.y=.207+height*.5
   surface.position.y=.207+height
   const lift=ramp(t,.94,1.38)-ramp(t,10.37,10.61)
   frame.position.y=load.position.y=.058*lift
   const angle=.304+.17*lift+.078*sin(2*pi*ramp(t,.45,1.36))
   handle.rotation.z=angle
   walk(t,-1.073-.881*sin(angle),.342+.881*cos(angle),out?d:6.48-d,gait,out)
 }
 return {group,update}
}
