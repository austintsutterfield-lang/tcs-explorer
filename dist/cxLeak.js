import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// Possible leaks after tie-in. The shop spool, field branch and
// CDU riser use enlarged weld crowns and drops for visibility.
const pi=Math.PI, smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)
export function leakRisk(s){
 const group=new T.Group(), materials=new Map()
 const steel=0xb1c5cf, rim=0xd6e3e9, dark=0x243c50, slate=0x4e687b
 const field=s.step===2, riser=s.step===12, pipeY=.54, floor=-1.18
 const runR=.435, stemR=.336, stemY=pipeY+.845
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
 // Shape a circumferential butt weld with connected scallops. Both edges
 // meet the pipe wall, while the raised crown reflects light as it turns.
 function weld(r,branch){
  const g=new T.BufferGeometry(),xyz=[],rgb=[],faces=[]
  const count=branch?34:42,n=count*8
  const shade=new T.Color(0x728893),shine=new T.Color(0xcbd2d4),base=new T.Color(steel)
  const profile=[-1.36,-1.18,-1,-.88,-.74,-.57,-.36,-.19,0,.19,.36,.57,.74,.88,1,1.18,1.36]
  const stride=profile.length
  for(let i=0;i<n;i++){
   const a=2*pi*i/n
   for(const [j,u] of profile.entries()){
    const ripple=.5+.5*Math.cos(a*count+4.25*u*u+.34*Math.sin(3*a))
    const crown=Math.pow(Math.max(0,1-u*u),.68)
    const radial=r+.0018+crown*(.016+.008*ripple)
    const x=.067*u*(1+.03*Math.sin(a*count)+.027*Math.cos(a*7))
    xyz.push(x,-radial*Math.cos(a),radial*Math.sin(a))
    const c=shade.clone().lerp(shine,.11+.67*ripple*crown)
    if(Math.abs(u)>1)c.lerp(base,Math.abs(u)>1.2?.93:.37)
    rgb.push(c.r,c.g,c.b)
    if(j){
     const p=i*stride+j,q=(i+1)%n*stride+j
     faces.push(p-1,p,q-1,p,q,q-1)
    }
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  const m=add(g,new T.MeshPhongMaterial({vertexColors:true,shininess:43,specular:0x41464b}),0,branch?stemY:pipeY,0)
  if(branch)m.rotation.z=pi/2
  return m
 }
 function cduRoof(){
  // A close view of the secondary supply and return above CDU A.
  const center=.886
  box(center,floor-.074,-.25,4.31,.148,2.53,0xd2dce2,.04)
  box(center,floor-.195,-.25,4.27,.094,2.49,slate)
  box(center,floor-.55,-.25,4.23,.63,2.45,0xe6ecee,.021)
  box(center,floor-.586,.979,3.25,.538,.038,dark)
  for(let i=0;i<6;i++)box(center,floor-.382-.082*i,1.012,3.10,.039,.046,steel)
  for(const x of [0,2*center]){
   const color=x===0?0x247eae:0xd16a41
   const collar=(y,r,h,c)=>add(new T.CylinderGeometry(r,r,h,52,1,y>0),c,x,y,-.49)
   const spool=[[floor,.296],[1.36,.296],[1.37,.285],[1.37,.26],[1.36,.25],[floor,.25]]
   const outer=new T.LatheGeometry(spool.map(([h,r])=>new T.Vector2(r,h)),72)
   add(outer,steel,x,0,-.49)
   for(const [y,r,h,c] of [[floor+.066,.407,.12,slate],[floor+.136,.357,.068,rim],
     [floor+.23,.298,.066,color],[-.512,.316,.111,slate],[-.425,.398,.109,steel],
     [-.342,.45,.063,dark],[-.253,.45,.125,rim],[-.166,.406,.068,slate],
     [-.08,.31,.117,steel],[1.04,.298,.164,color],[1.24,.299,.028,rim]]){
    collar(y,r,h,c)
   }
   for(let i=0;i<8;i++){
    const a=(i+.5)*pi/4
    cylinder(x+.369*Math.sin(a),-.178,-.49+.369*Math.cos(a),.036,.285,dark,6)
   }
   weld(.296,true).position.set(x,.514,-.49)
  }
  box(-.005,floor-.546,1.021,1.18,.355,.08,0x173449,.022)
  if(typeof document!=='undefined'){
   const cv=document.createElement('canvas')
   cv.width=512;cv.height=128
   const ctx=cv.getContext('2d')
   ctx.fillStyle='#173449';ctx.fillRect(0,0,512,128)
   ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 92px Arial,sans-serif';ctx.fillText('CDU-A',256,68)
   const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
   add(new T.PlaneGeometry(1.12,.28),new T.MeshBasicMaterial({map}),-.005,floor-.546,1.063)
  }
  return {view:[.245,.445,1],labels:[['Supply weld',0,.514,-.171],['Return',2*center,1.047,-.205]],
    focusBox:[[-1.27,floor-.88,-1.52],[3.05,1.37,1.07]]}
 }
 function spool(){
  box(0,floor-.075,0,4.13,.11,1.78,0x6d8799,.034)
  box(0,floor-.032,0,4.16,.064,1.81,0xc1d2dc,.021)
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
   turn(d,[[2.142,.394],[2.09,.39],[1.787,.39],[1.382,.39],[0,.39]],0x475e71)
   turn(d,[[0,.435],[2.13,.435],[2.15,.428],[2.15,.4],[2.142,.394]],steel)
   for(const l of [1.899,1.942])turn(d,[[l-.009,.435],[l-.007,.438],[l+.007,.438],[l+.009,.435]],rim)
   turn(d,[[1.022,.435],[1.023,.439],[1.128,.439],[1.129,.435]],0x01837f)
   for(const [r,w,color] of [[.46,.206,dark],[.493,.17,slate],[.494,.111,steel]]){
    turn(d,[[1.55-w/2,.435],[1.55-w/2,r],[1.55+w/2,r],[1.55+w/2,.435]],color)
   }
   for(const f of [-1,1]){
    box(x,pipeY,f*.535,.176,.089,.18,slate)
    cylinder(x,pipeY+.069,f*.558,.049,.064,dark,6)
   }
  }
  if(field){
   // Branch neck with a gently flared saddle. The circumferential joint is
   // above the tee, clear of the intersection with the header.
   const profile=[[.20,.395],[.30,.385],[.376,.365],[.426,.352],[.466,.341],[.53,stemR],[1.462,stemR],[1.472,.33],[1.472,.30],[1.462,.295],[.236,.295]]
   const lathe=(p,c)=>add(new T.LatheGeometry(p.map(([h,r])=>new T.Vector2(r,h)),80),c,0,pipeY,0)
   lathe(profile,steel)
   lathe([[1.18,.336],[1.181,.34],[1.269,.34],[1.27,.336]],0x247eae)
   lathe([[1.358,.336],[1.36,.34],[1.377,.34],[1.38,.336]],rim)
  }
  weld(field?stemR:runR,field)
  const view=field?[-.425,.325,1]:[.365,.315,1]
  const labels=field?[['Branch pipe',.06,stemY+.37,.32],['Field weld',0,stemY,.355]]:
   [['Stainless pipe',-.71,.7,.387],['Shop weld',0,.665,.434]]
  const focusBox=[[-2.15,floor-.14,-.91],[2.15,pipeY+(field?1.48:.51),.91]]
  return {view,labels,focusBox}
 }
 const {view,labels,focusBox}=riser?cduRoof():spool()
 if(!s.fault)return {group,view,labels,focusBox,update(){}}
 const wet=new T.MeshPhongMaterial({color:0x089bd3,shininess:38,specular:0xcfeeff})
 const highlight=new T.MeshBasicMaterial({color:0xd7fbff})
 const bottom=riser?-.373:pipeY-runR-(field?0:.023)
 const dropZ=riser?-.026:.052
 const points=[]
 if(riser){
  // Keep the wet streak connected from the weld over the collar's lip.
  for(const [y,z] of [[.514,-.172],[.448,-.188],[.394,-.192],[.03,-.192],[-.013,-.173],
    [-.114,-.173],[-.131,-.091],[-.178,-.079],[-.201,-.038],[-.283,-.035],[-.367,dropZ]]){
   points.push(new T.Vector3(0,y,z))
  }
 }else{
  if(field){
   // Liquid follows the branch down to the shoulder and around the run.
   for(const [y,z] of [[.845,.357],[.804,.349],[.776,.337],[.574,.336],[.467,.34],[.389,.357],[.291,.38],[.228,.383]]){
    points.push(new T.Vector3(0,pipeY+y,z))
   }
  }
  const start=field?2.08:1.445,radial=field?runR+.005:runR+.024
  for(let i=0;i<=20;i++){
   const angle=start-(start-.098)*i/20
   points.push(new T.Vector3(0,pipeY-radial*Math.cos(angle),radial*Math.sin(angle)))
  }
 }
 const track=new T.CatmullRomCurve3(points)
 const origin=points[0]
 const hole=add(new T.SphereGeometry(.033,18,12),dark,...origin)
 hole.scale.set(.68,1.27,.63)
 hole.rotation.z=-.42
 const run=add(new T.TubeGeometry(track,60,.021,10),wet,0,0,0)
 const film=add(new T.SphereGeometry(1,18,12),wet,0,bottom+.005,dropZ)
 const bead=new T.Group()
 bead.position.set(0,bottom,dropZ)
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
 const poolZ=riser?.266:dropZ
 const lip=add(new T.TubeGeometry(ring,96,.011,7,true),0x027ead,0,floor+.001,poolZ)
 const glint=add(new T.TubeGeometry(new T.CatmullRomCurve3(
  [0,.025,.05,.075,.1].map(k=>{
   const p=ring.getPoint(.837+k)
   return new T.Vector3(p.x*.86,.017,p.z*.86)
  })
 ),18,.0095,7),highlight,0,floor+.001,poolZ)
 const pool=add(edge,wet,0,floor+.001,poolZ)
 const ripple=add(new T.TorusGeometry(1,.027,7,45),highlight,0,floor+.026,poolZ)
 ripple.rotation.x=pi/2
 const crown=add(new T.SphereGeometry(1,18,12),wet,0,floor+.01,poolZ)
 labels.push(['Coolant leak',0,bottom-.08,dropZ])
 function update(t){
  const period=6.8/6,release=.72,fall=.39,impact=release+fall
  const u=t%period,fill=smooth(u,t<period?(field?.405:.27):0,release),flight=Math.max(0,(u-release)/fall)
  const stretch=smooth(u,.54,release)*(1-smooth(u,release,.87))
  const r=.077*Math.sqrt(fill)*(1-.12*stretch)
  const h=.081*fill*(1+.55*stretch)
  bead.visible=fill>0&&u<impact
  bead.scale.set(r,h,r)
  bead.position.z=dropZ+(poolZ-dropZ)*flight
  bead.position.y=bottom-.115*fill-(bottom-floor-.115-.04)*flight*flight
  run.geometry.setDrawRange(0,Math.floor(60*smooth(t,0,field?.46:.32))*60)
  const seep=smooth(t,field?.38:.22,.53)
  film.visible=seep>0
  film.scale.set(.045*seep,.078+.05*stretch,.062*seep)
  const elapsed=Math.max(0,t-impact),phase=elapsed%period
  const size=Math.sqrt(1-Math.exp(-elapsed*.53))
  pool.visible=lip.visible=glint.visible=elapsed>0
  const depth=riser?.55:1
  lip.scale.set(size,size,size*depth)
  glint.scale.copy(lip.scale)
  pool.scale.set(.76*size,.025*size,.548*size*depth)
  const wave=.478*size*smooth(phase,0,.57)
  ripple.visible=elapsed>0&&phase>.035&&phase<.57
  ripple.position.y=floor+.001+.025*size*Math.sqrt(1-.63*smooth(phase,0,.57)**2)
  ripple.scale.set(wave,wave*.916*depth,wave*(1-smooth(phase,.3,.57)))
  const splash=Math.max(0,1-phase/.198)
  crown.visible=elapsed>0&&splash>0
  crown.scale.set(.117*splash,.116*splash,.117*splash)
 }
 update(0)
 return {group,view,labels,focusBox,update}
}
