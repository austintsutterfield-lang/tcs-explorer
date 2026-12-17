import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// The eight hose pairs start at the commissioning ferrules in model.js.
// Each row feeds one common pair of supported headers on a single skid.
export function loadbanks(s){
 const group=new T.Group(),labels=[],view=[1,1.85,0]
 const V=(...p)=>new T.Vector3(...p),Y=V(0,1,0),pi=Math.PI
 const navy=0x193546,ink=0x112a39,steel=0xacbdc5,bright=0xd6e2e8,paint=0xe5eef0,
   slate=0x455b6a,dark=0x344858,supply=0x2081bf,ret=0xd2673c
 const materials=new Map(),batches=new Map(),paths=[]
 function put(geometry,p,c,scale,rot){
  if(typeof c==='number'){
   if(!materials.has(c))materials.set(c,new T.MeshPhongMaterial({color:c,shininess:42,specular:0x41484e}))
   c=materials.get(c)
  }
  const m=new T.Mesh(geometry,c)
  m.position.set(...p)
  if(scale)m.scale.set(...scale)
  if(rot)m.rotation.set(...rot)
  if(!c.map&&scale){
   const key=c.id+'/'+geometry.id
   if(!batches.has(key))batches.set(key,[])
   batches.get(key).push(m)
  }else group.add(m)
  return m
 }
 const boxGeo=new T.BoxGeometry(),drums=new Map()
 function box(x,y,z,w,h,d,c,r=0){
  if(r)return put(new RoundedBoxGeometry(w,h,d,1,r),[x,y,z],c)
  return put(boxGeo,[x,y,z],c,[w,h,d])
 }
 function rod(x,y,z,r,l,c,ax,n=16){
  if(!drums.has(n))drums.set(n,new T.CylinderGeometry(1,1,1,n))
  return put(drums.get(n),[x,y,z],c,[r,l,r],ax===0?[0,0,pi/2]:ax===2?[pi/2,0,0]:null)
 }
 // Positive x faces the end of the pod. Both nameplates can be seen
 // from that aisle. The lid carries a second mark for the overhead view.
 function sign(p,text,w,h,rotation,bg='#133449',fg='#f4ffff'){
  if(typeof document==='undefined')return
  const cv=document.createElement('canvas')
  cv.width=768;cv.height=Math.round(768*h/w)
  const ctx=cv.getContext('2d')
  ctx.fillStyle=bg;ctx.fillRect(0,0,768,cv.height)
  ctx.font='bold '+Math.floor(cv.height*.76)+'px Arial, sans-serif'
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,384,cv.height*.53,710)
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
  put(new T.PlaneGeometry(w,h),p,new T.MeshBasicMaterial({map}),null,rotation)
 }
 function flow(path,r,phase=0){
  const len=path.getLength(),count=Math.max(1,Math.round(len/.78))
  paths.push({path,r,count,phase,cycles:Math.max(1,Math.round(11/len))})
 }
 const lamps=Array.from({length:8},()=>new T.MeshBasicMaterial({color:0x284756}))
 const off=new T.Color(0x294856),amber=new T.Color(0xff9a36),on=new T.Color(0x18d6b6)
 for(const d of [1,-1]){
  const row=d===1?'A':'B',cx=2.42,z=d*4.653
  labels.push(['Load bank '+row,1.42,1.452,z+d*.375])
  // Fork pockets, feet and the common base for the bank and manifolds.
  for(const x of [.29,1.75,3.09,4.55]){
   for(const dep of [3.20,5.12])box(x,.048,d*dep,.24,.096,.216,ink)
   box(x,.111,d*4.19,.136,.102,2.32,slate)
  }
  for(const dep of [3.085,3.93,5.261])box(cx,.135,d*dep,4.67,.113,.15,navy,.012)
  for(const x of [1.22,3.62])box(x,.148,d*3.512,.16,.088,.961,slate)
  for(const dep of [3.085,5.261])for(const x of [1.75,3.09]){
   box(x,.132,d*dep,.252,.122,.162,steel)
   box(x,.133,d*dep,.207,.078,.166,ink)
  }
  // A single enclosed resistive load bank, with a common control cabinet.
  box(cx,.779,z,4.52,1.207,1.23,navy,.052)
  box(cx,1.384,z,4.56,.073,1.254,steel,.027)
  box(cx,1.426,z,4.477,.032,1.162,paint,.014)
  box(cx,.232,z,4.592,.085,1.259,slate,.016)
  for(const face of [-1,1]){
   const p=z+face*.623
   for(const x of [.895,2.42,3.945]){
    box(x,.803,p,1.439,1.02,.044,paint,.023)
    box(x,1.13,p+face*.026,1.026,.215,.018,ink)
    for(let j=0;j<5;j++)box(x,1.052+j*.039,p+face*.039,.977,.016,.016,slate)
    box(x+.539,.758,p+face*.033,.052,.185,.026,slate)
    for(const h of [.507,1.091])box(x-.69,h,p+face*.027,.044,.126,.018,steel)
   }
   sign([cx,.732,p+face*.024],'BANK '+row,.90,.245,[0,face<0?pi:0,0])
   for(let i=0;i<8;i++)box(cx+face*(i-3.5)*.109,.487,p+face*.027,.084,.062,.015,lamps[i])
  }
  for(const side of [-1,1]){
   const x=cx+side*2.276
   box(x,.80,z,.061,1.016,1.125,dark,.024)
   box(x+side*.033,1.054,z,.029,.383,.985,ink)
   sign([x+side*.05,1.118,z],'BANK '+row,.911,.194,[0,side*pi/2,0])
   for(let i=0;i<8;i++)box(x+side*.051,.954,z-side*(i-3.5)*.109,.017,.092,.082,lamps[i])
   box(x+side*.04,.529,z+.142*side,.034,.335,.646,navy)
   for(let i=0;i<6;i++)box(x+side*.061,.404+i*.049,z+.142*side,.021,.02,.565,steel)
   rod(x+side*.069,.592,z-.35*side,.087,.069,0xe8af3f,0)
   rod(x+side*.115,.592,z-.35*side,.056,.066,0xba4136,0)
  }
  // A recessed load bar on the lid makes the ramp visible from either row.
  box(cx,1.449,z,2.217,.023,1.017,navy,.01)
  sign([cx+.56,1.464,z],row,.942,.887,[-pi/2,0,pi/2])
  for(let i=0;i<8;i++)box(cx+.046-i*.141,1.468,z,.11,.021,.794,lamps[i])
  for(const x of [.741,4.099]){
   box(x,1.448,z,.931,.024,.827,ink)
   for(let i=0;i<9;i++)box(x+(i-4)*.091,1.468,z,.038,.027,.726,slate)
  }
  for(const warm of [false,true]){
   const c=warm?ret:supply,y=warm?1.446:1.046,dep=warm?3.733:3.217,man=d*dep
   rod(cx,y,man,.112,4.55,c,0,28)
   // Both sets of headers collect at the centre. Keep the visible flow
   // marks on wetted sections between the outer takeoffs and each tee.
   for(const side of [-1,1]){
    const edge=cx+side*2.259
    rod(edge,y,man,.139,.057,steel,0,24)
    rod(edge+side*.036,y,man,.122,.026,slate,0,24)
    const p=V((side<0?.62:4.22)+(warm?.266:-.266),y,man),middle=V(cx,y,man)
    flow(new T.LineCurve3(warm?middle:p,warm?p:middle),.112,side*.13)
   }
   for(const x of [1.22,3.62]){
    box(x,(y+.064)/2,man,.069,y-.135,.084,slate)
    box(x,.201,man,.203,.054,.202,steel)
    rod(x,y,man,.129,.074,slate,0,24)
    rod(x,y,man,.134,.039,steel,0,24)
   }
   const lineEnd=4.114
   rod(cx,y,d*(dep+lineEnd)/2,.098,lineEnd-dep,c,2,24)
   for(const q of [dep+.136,3.989])rod(cx,y,d*q,.124,.054,steel,2,24)
   rod(cx,y,d*4.034,.153,.087,navy,2,24)
   if(warm)box(cx,y,d*4.17,.354,.314,.26,slate,.026)
   const branch=V(cx,y,man),unit=V(cx,y,4.041*d)
   flow(new T.LineCurve3(warm?unit:branch,warm?branch:unit),.098)
   for(let i=0;i<4;i++){
    const x=.62+i*1.2+(warm?.266:-.266),drop=1.98*d
    // Tangents are parallel to the two straight ferrules at each end.
    // The return bends above the lower supply header without crossing it.
    const socket=dep-.286
    const curve=new T.CubicBezierCurve3(V(x,2.468,drop),V(x,warm?1.670:1.578,drop),
      V(x,y,d*(warm?2.672:2.128)),V(x,y,d*socket))
    put(new T.TubeGeometry(curve,40,.057,14,false),[0,0,0],c)
    flow(warm?new T.CubicBezierCurve3(curve.v3,curve.v2,curve.v1,curve.v0):curve,.057,i/4)
    // Stainless cam-lock unions and ID bands on both ends.
    rod(x,2.553,drop,.068,.234,slate,1,16)
    rod(x,2.586,drop,.079,.116,steel,1,12)
    rod(x,2.497,drop,.074,.023,c,1)
    rod(x,2.45,drop,.066,.02,bright,1)
    rod(x,y,d*(dep-.173),.065,.273,c,2)
    rod(x,y,d*(dep-.116),.078,.058,slate,2)
    rod(x,y,d*(dep-.21),.083,.114,steel,2,12)
    rod(x,y,d*(dep-.268),.072,.025,ink,2)
   }
  }
 }
 for(const batch of batches.values()){
  const geo=batch[0].geometry,material=batch[0].material
  const meshes=new T.InstancedMesh(geo,material,batch.length)
  batch.forEach((m,i)=>{m.updateMatrix();meshes.setMatrixAt(i,m.matrix)})
  group.add(meshes)
 }
 const arrows=new T.InstancedMesh(new T.CylinderGeometry(.86,1.27,1,12),new T.MeshBasicMaterial({color:0xffffff}),paths.reduce((n,p)=>n+p.count,0))
 arrows.userData.ignoreFit=true;arrows.frustumCulled=false;group.add(arrows)
 const cursor=new T.Object3D(),point=V(),tangent=V()
 function update(t){
  const phase=t%12
  const load=T.MathUtils.smoothstep(phase,2,6)*(1-T.MathUtils.smoothstep(phase,9,12))
  for(const [i,m] of lamps.entries()){
   const v=T.MathUtils.smoothstep(load,i/8,(i+1)/8)
   m.color.copy(off).lerp(i<5?on:amber,v)
  }
  let k=0
  for(const {path,r,phase:shift,count,cycles} of paths)for(let j=0;j<count;j++){
   const u=(1+phase/12*cycles+shift+j/count)%1
   path.getPointAt(u,point);path.getTangentAt(u,tangent)
   cursor.position.copy(point)
   cursor.quaternion.setFromUnitVectors(Y,tangent)
   cursor.scale.set(r,r*1.58,r);cursor.updateMatrix()
   arrows.setMatrixAt(k++,cursor.matrix)
  }
  arrows.instanceMatrix.needsUpdate=true
 }
 update(0)
 return {group,labels,view,update}
}
