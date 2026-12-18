import * as T from './three.js'
import {coldPlate} from './coldplate.js'
import {bubbleMesh} from './cxAir.js'

// Same plate and flow direction as the Equipment cutaway. The gas slugs,
// copper temperature colors and travel times are enlarged teaching cues.
const V=(x,z)=>new T.Vector3(x,.454,z)
const ease=v=>T.MathUtils.smoothstep(v,0,1)
const mix=T.MathUtils.lerp
const seed=i=>((i+1)*.618033989)%1

// Follow the distributor and collector, rounding both turns before the fins.
// Inside each passage the centerline stays parallel to its two copper walls.
function trajectory(z,i){
 const path=new T.CurvePath()
 const line=(a,b)=>path.add(new T.LineCurve3(a,b))
 const turn=(a,b,c)=>path.add(new T.QuadraticBezierCurve3(a,b,c))
 const l=-1.16+.09*(seed(i)-.5),r=1.16+.09*(seed(i+2)-.5)
 line(V(-1.31,.656),V(l-.11,.656))
 turn(V(l-.11,.656),V(l,.656),V(l,.55))
 line(V(l,.55),V(l,z+.14))
 turn(V(l,z+.14),V(l,z),V(l+.14,z))
 line(V(l+.14,z),V(r-.14,z))
 turn(V(r-.14,z),V(r,z),V(r,z-.14))
 line(V(r,z-.14),V(r,-.55))
 turn(V(r,-.55),V(r,-.656),V(r+.11,-.656))
 line(V(r+.11,-.656),V(1.31,-.656))
 return path
}

export function airPlate({fault=true}={}){
 const {root:group,update:base,period}=coldPlate()
 const view=[-.13,.975,.424],fins=[],arrows=[],slugs=[]
 group.traverse(m=>{
  if(m.material?.map)m.material.map.colorSpace=T.SRGBColorSpace
  if(m.userData.marker&&m.userData.id!=='base')arrows.push(m)
  if(m.userData.id==='fins'&&Math.abs(m.position.z)<.38)
   fins.push({m,initial:m.material.color.clone()})
 })
 const labels=[['Coolant inlet',-1.16,.43,.656],[fault?'Air bubbles':'Clear channels',-.47,.45,-.09],
              [fault?'Warmer fins':'Copper fins',.47,.427,.18]]
 if(!fault)return {group,view,labels,update:t=>base(t/period)}

 const bead=bubbleMesh()
 for(let lane=0;lane<4;lane++){
  const z=(lane-1.5)*.18,path=trajectory(z,lane)
  const length=path.getLength()
  for(let n=0;n<11;n++){
   const i=n*4+lane,mesh=bead.clone()
   mesh.rotation.x=-Math.PI/2
   const r=.033+.032*seed(i+5)
   const offset=[.12,.42,.27,0][lane]+n*(.54+.086*Math.sin(4*lane))+.093*Math.sin(i*2.17)
   slugs.push({mesh,r,path,length,offset,stretch:1+.98*seed(i+15)})
   group.add(mesh)
  }
 }
 const hot=new T.Color(0xff2914)
 // A narrow temperature trace on each affected copper ridge grows from
 // inlet to outlet. The underlying coolant gradient remains independent.
 const heat=[]
 for(let k=-2;k<=2;k++){
  const g=new T.PlaneGeometry(1.856,.043,24,1)
  const p=g.attributes.position
  for(let j=0;j<p.count;j++){
   const width=.54+.46*Math.cos(1.57*p.getX(j))
   p.setY(j,p.getY(j)*width)
  }
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xff2e10,transparent:true,depthWrite:false}))
  m.rotation.x=-Math.PI/2
  m.position.set(0,.431,k*.18)
  group.add(m)
  heat.push(m)
 }
 function update(t){
  base(t/period)
  for(const {mesh,r,path,length,offset,stretch} of slugs){
   const u=(t-offset)*1.04/length
   mesh.visible=u>0&&u<1
   if(!mesh.visible)continue
   path.getPoint(u,mesh.position)
   const channel=ease((1.04-Math.abs(mesh.position.x))/.13)
   const size=r*ease(Math.min(u,1-u)*29)
   mesh.scale.set(size*mix(1,stretch,channel),size,.91*size)
  }
  // Keep the arrows in unaffected flow. A passing bubble temporarily
  // replaces the arrow at its own position, so the two do not overlap.
  for(const a of arrows){
   const {x,z}=a.position
   a.visible=!slugs.some(({mesh,r,stretch})=>mesh.visible&&Math.abs(z-mesh.position.z)<.097&&Math.abs(x-mesh.position.x)<r*stretch+.065)
  }
  // Loss of liquid contact leaves the central fins warmer while the
  // outboard channels continue to carry heat away normally.
  for(const {m,initial} of fins){
   const rise=ease((t-1.6+1.86*m.position.z)/2.5)
   m.material.color.copy(initial).lerp(hot,rise*.94)
  }
  for(const m of heat){
   const progress=ease((t-1+.8*m.position.z)/2.6)
   m.scale.x=progress
   m.position.x=.928*(progress-1)
   m.material.opacity=.85*ease(progress*3)
  }
 }
 update(0)
 return {group,view,labels,update}
}
