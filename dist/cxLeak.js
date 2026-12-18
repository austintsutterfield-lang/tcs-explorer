import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// Detail of a bolted, gasketed joint. The bead and the time to pool
// are exaggerated so the leak is visible from the full assembly view.
const pi=Math.PI, smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)
export function leakRisk(s){
 const group=new T.Group(), materials=new Map()
 const steel=0xb1c5cf, rim=0xd6e3e9, dark=0x243c50, slate=0x4e687b
 const pipeY=.54, floor=-1.18, gap=.034, flange=.736
 function add(g,c,x,y,z){
  if(typeof c==='number'){
   if(!materials.has(c))materials.set(c,new T.MeshPhongMaterial({
    color:c,shininess:48,specular:c===steel||c===rim?0x7d8d99:0x33424e
   }))
   c=materials.get(c)
  }
  const m=new T.Mesh(g,c)
  m.position.set(x,y,z)
  group.add(m)
  return m
 }
 function box(x,y,z,a,b,c,color,r=.008){
  return add(new RoundedBoxGeometry(a,b,c,1,r),color,x,y,z)
 }
 function cylinder(x,y,z,r,len,color,n=20){
  return add(new T.CylinderGeometry(r,r,len,n),color,x,y,z)
 }
 // Revolve a machined section about the center of the run, closing the
 // inside wall as well as the bevel at the cut end.
 function turn(sign,profile,c,x=0,y=pipeY,z=0,n=64){
  const pts=profile.map(([u,r])=>new T.Vector2(r,u))
  const m=add(new T.LatheGeometry(pts,n),c,x,y,z)
  m.rotation.z=-sign*pi/2
  return m
 }
 function band(x,r,len,c,y=pipeY,z=0,n=64){
  const m=cylinder(x,y,z,r,len,c,n)
  m.rotation.z=-pi/2
  return m
 }
 box(0,floor-.075,0,4.13,.11,1.78,0x6d8799,.034)
 box(0,floor-.032,0,4.16,.064,1.81,0xc1d2dc,.021)
 band(0,.496,2*gap+.01,0x142831)
 for(const d of [-1,1]){
  const x=d*1.55
  // Feet, anchor bolts and rubber-lined pipe clamps
  box(x,floor+.008,0,.494,.016,1.042,0x879ead)
  box(x,floor+.055,0,.45,.094,1.01,slate,.018)
  box(x,-.49,0,.196,1.17,.19,dark)
  box(x,-.532,.096,.122,.99,.009,0x395469)
  box(x,-.005,0,.294,.135,.374,slate,.014)
  for(const end of [-1,1]){
   cylinder(x,floor+.111,end*.361,.091,.02,steel)
   cylinder(x,floor+.153,end*.361,.069,.073,dark,6)
   cylinder(x,floor+.196,end*.361,.04,.022,steel)
  }
  turn(d,[[2.142,.394],[2.09,.39],[1.787,.39],[1.382,.39],[.23,.39]],0x475e71)
  turn(d,[[.23,.435],[2.13,.435],[2.15,.428],[2.15,.4],[2.142,.394]],steel)
  for(const l of [1.899,1.942])turn(d,[[l-.009,.435],[l-.007,.438],[l+.007,.438],[l+.009,.435]],rim)
  turn(d,[[1.022,.435],[1.023,.439],[1.128,.439],[1.129,.435]],0x01837f)
  for(const [r,w,color] of [[.46,.206,dark],[.493,.17,slate],[.494,.111,steel]]){
   turn(d,[[1.55-w/2,.435],[1.55-w/2,r],[1.55+w/2,r],[1.55+w/2,.435]],color)
  }
  for(const f of [-1,1]){
   box(x,pipeY,f*.535,.176,.089,.18,slate)
   cylinder(x,pipeY+.069,f*.558,.049,.064,dark,6)
  }
  // Weld neck, raised face, chamfered flange and machined shoulders
  turn(d,[[.216,.508],[.302,.508],[.315,.502],[.432,.443],[.538,.435]],steel)
  turn(d,[[.47,.434],[.479,.442],[.5,.444],[.51,.435]],rim)
  band(d*(gap+.014),.517,.028,slate)
  turn(d,[[.054,.489],[.054,.718],[.07,flange],[.219,flange],[.237,.717],[.237,.496]],steel)
  band(d*.095,.737,.012,rim)
  for(let k=0;k<8;k++){
   const a=(k+.5)*pi/4,y=pipeY+.62*Math.cos(a),z=.62*Math.sin(a)
   if(d>0)band(0,.045,.78,slate,y,z,18)
   band(d*.248,.097,.023,slate,y,z,24)
   band(d*.262,.094,.012,rim,y,z,24)
   turn(d,[[.267,.046],[.267,.08],[.275,.085],[.351,.085],[.359,.075],[.359,.042]],dark,0,y,z,6)
   for(let i=0;i<3;i++)band(d*(.365+.011*i),.047,.005,0x869eae,y,z,16)
  }
 }
 const view=[.365,.315,1]
 const labels=[['Bolted flange',.2,.99,.57],['Gasket',0,.43,.50]]
 const focusBox=[[-2.15,floor-.14,-.91],[2.15,pipeY+flange,.91]]
 if(!s.fault)return {group,view,labels,focusBox,update(){}}
 const wet=new T.MeshPhongMaterial({color:0x089bd3,shininess:38,specular:0xcfeeff})
 const highlight=new T.MeshBasicMaterial({color:0xd7fbff})
 const bottom=pipeY-flange
 const track=new T.CatmullRomCurve3(Array.from({length:15},(_,i)=>{
  const angle=1.23-.084*i
  return new T.Vector3(0,pipeY-(flange-.006)*Math.cos(angle),(flange-.006)*Math.sin(angle))
 }))
 const run=add(new T.TubeGeometry(track,36,.033,10),wet,0,0,0)
 const film=add(new T.SphereGeometry(1,18,12),wet,0,bottom+.061,.052)
 const bead=new T.Group()
 bead.position.set(0,bottom,.052)
 group.add(bead)
 const body=new T.Mesh(new T.SphereGeometry(1,24,18),wet)
 const shine=new T.Mesh(new T.SphereGeometry(1,12,8),highlight)
 shine.position.set(-.32,.39,.84);shine.scale.set(.149,.27,.084);shine.rotation.z=-.4
 bead.add(body,shine)
 // Feathered outline and specular lip on a growing, shallow puddle.
 const outline=a=>1+.065*Math.sin(5*a)+.085*Math.cos(3*a+.35)+.03*Math.cos(9*a+.5)
 const edge=new T.SphereGeometry(1,72,14),pos=edge.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),a=Math.atan2(x,z)
  const r=outline(a)
  pos.setXYZ(i,x*r,pos.getY(i),z*r)
 }
 edge.computeVertexNormals()
 const ring=new T.CatmullRomCurve3(Array.from({length:72},(_,i)=>{
  const a=2*pi*i/72
  const r=.976*outline(a)
  return new T.Vector3(.76*r*Math.sin(a),.005,.548*r*Math.cos(a))
 }),true)
 const lip=add(new T.TubeGeometry(ring,96,.011,7,true),0x027ead,0,floor+.001,.052)
 const glint=add(new T.TubeGeometry(new T.CatmullRomCurve3(
  [0,.025,.05,.075,.1].map(k=>{
   const p=ring.getPoint(.837+k)
   return new T.Vector3(p.x*.86,.017,p.z*.86)
  })
 ),18,.0095,7),highlight,0,floor+.001,.052)
 const pool=add(edge,wet,0,floor+.001,.052)
 const ripple=add(new T.TorusGeometry(1,.027,7,45),highlight,0,floor+.026,.052)
 ripple.rotation.x=pi/2
 const crown=add(new T.SphereGeometry(1,18,12),wet,0,floor+.01,.052)
 labels.push(['Leak',0,bottom-.08,.052])
 function update(t){
  const period=1.16,release=.73,fall=.39,impact=release+fall
  const u=t%period,fill=smooth(u,0,release),flight=Math.max(0,(u-release)/fall)
  const stretch=smooth(u,.54,release)*(1-smooth(u,release,.87))
  const r=.077*Math.sqrt(fill)*(1-.12*stretch)
  const h=.081*fill*(1+.55*stretch)
  bead.visible=u>.01&&u<impact
  bead.scale.set(r,h,r)
  bead.position.y=bottom-.115*fill-(bottom-floor-.115-.04)*flight*flight
  run.geometry.setDrawRange(0,Math.floor(36*smooth(t,0,.3))*60)
  const seep=smooth(t,.16,.48)
  film.visible=seep>0
  film.scale.set(.045*seep,.078+.05*stretch,.062*seep)
  const elapsed=Math.max(0,t-impact),phase=elapsed%period
  const size=Math.sqrt(1-Math.exp(-elapsed*.53))
  pool.visible=lip.visible=glint.visible=elapsed>0
  lip.scale.setScalar(size)
  glint.scale.setScalar(size)
  pool.scale.set(.76*size,.025*size,.548*size)
  const wave=.478*size*smooth(phase,0,.57)
  ripple.visible=elapsed>0&&phase>.035&&phase<.57
  ripple.position.y=floor+.001+.025*size*Math.sqrt(1-.63*smooth(phase,0,.57)**2)
  ripple.scale.set(wave,wave*.916,wave*(1-smooth(phase,.3,.57)))
  const splash=Math.max(0,1-phase/.198)
  crown.visible=elapsed>0&&splash>0
  crown.scale.set(.117*splash,.116*splash,.117*splash)
 }
 update(0)
 return {group,view,labels,focusBox,update}
}
