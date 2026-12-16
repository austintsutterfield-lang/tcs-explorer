import * as T from './three.js'
import {kit} from './sections.js'

const X=-.58,Y=.53,q=Math.SQRT1_2
// Axial distance down the basket, transverse offset, depth in the section.
const basket=(t,n=0,z=0)=>[X+q*(t+n),Y+q*(n-t),z]
const pipe=(x,y,z=0)=>[X+x,y,z]

export const filterPoints={
 inlet:pipe(-.233,1.39,-.05),
 seat:basket(0,-.489,.015),
 screen:basket(.936,.257,.222),
 debris:basket(1.489,-.092,.113),
 cap:basket(2.253,.054,.189),
 outlet:pipe(.235,-1.32,-.05)
}

export const filterGuide={
 summary:'White arrows trace warm return coolant through the Y-strainer. Liquid passes through the mesh toward the pumps. Larger particles stay inside the screen.',
 parts:{
  inlet:['Return inlet','Coolant enters from above and carries debris into the angled screen.'],
  seat:['Screen seat','The rim fits against this ledge so coolant cannot bypass the screen.'],
  screen:['Mesh screen','The openings let coolant through while catching particles too large to pass.'],
  debris:['Trapped debris','Dark flecks collect inside the screen. As openings clog, the pressure drop increases at a given flow.'],
  cap:['End cap','The cap seals the angled branch and holds the screen in place.'],
  outlet:['Outlet to the pumps','Coolant flows around the outside of the screen, then down to the two pump inlets.']
 }
}

export function filter(){
 const {root,mesh,shape,shaft,section,block}=kit()
 const pi=Math.PI,V=(...p)=>new T.Vector3(...p)
 const steel=0xb5c6cf,bright=0xe1ebef,gun=0x496476,ink=0x253a47,alloy=0x879fac,
       gold=0xc9974f,goldEdge=0xf3c171,rust=0xce6841,hot=0xd47042
 const bore=.49,outer=.585,R=.34,end=1.95
 const main=(fn)=>{
   const first=root.children.length
   fn()
   for(const m of root.children.slice(first))m.position.x+=X
 }
 // The casting is two intersecting cylinders with the near half removed.
 // At each depth the two saddles on the main have a common edge with the branch.
 function strip(id,pair,c,reverse=false,n=20){
   const verts=[],idx=[]
   for(let j=0;j<=n;j++){
     const [a,b]=pair(j/n)
     verts.push(...a,...b)
     const k=2*j
     if(j)idx.push(k-2,k,k+1,k-2,k+1,k-1)
   }
   if(reverse)idx.reverse()
   return shape(id,verts,idx,c)
 }
 const join=(r,u)=>r*(Math.abs(u)/q-u)
 const hi=1.095,lo=-1.02
 for(const [r,inside] of [[outer,false],[bore,true]]){
   const metal=inside?gun:alloy
   for(const s of [1,-1]){
     strip(s>0?'inlet':'outlet',v=>{
       const a=v*pi/2,u=Math.cos(a),z=-r*Math.sin(a),x=r*u
       const y=Y+x*(s*Math.SQRT2-1)
       return s>0?[pipe(x,y,z),pipe(x,hi,z)]:[pipe(x,lo,z),pipe(x,y,z)]
     },metal,inside)
   }
   strip('outlet',v=>{
     const a=(1+v)*pi/2,x=r*Math.cos(a),z=-r*Math.sin(a)
     return [pipe(x,lo,z),pipe(x,hi,z)]
   },metal,inside)
   strip('screen',v=>{
     const u=Math.cos(v*pi),z=-r*Math.sin(v*pi)
     return [basket(join(r,u),r*u,z),basket(end,r*u,z)]
   },inside?gun:0x395668,!inside,40)
 }
 const cut=(id,pair,c=bright)=>strip(id,v=>pair(bore+(outer-bore)*v),c,false,1)
 cut('outlet',r=>[pipe(-r,hi),pipe(-r,lo)])
 for(const s of [1,-1]){
   const edge=r=>basket(join(r,s),r*s)
   cut(s>0?'inlet':'outlet',r=>s>0?[edge(r),pipe(r,hi)]:[pipe(r,lo),edge(r)])
   cut('screen',r=>s>0?[basket(end,r),edge(r)]:[edge(r),basket(end,-r)],steel)
 }
 // Clamped return connections, with the seal visible between the ferrules.
 main(()=>{
   for(const s of [1,-1]){
     const id=s>0?'inlet':'outlet'
     function wall(a,b,ra,rb,thickness,c,edge=bright){
       const profile=s>0?[[ra,a],[rb,b]]:[[rb,-b],[ra,-a]]
       section(id,profile,thickness,c,edge,pi/2,gun,26)
     }
     const start=s>0?hi:-lo
     wall(start,1.253,outer,.436,outer-bore,alloy)
     wall(1.253,1.765,.436,.436,outer-bore,rust,steel)
     wall(1.295,1.369,.487,.578,.05,steel)
     wall(1.369,1.444,.578,.578,.14,steel)
     wall(1.444,1.485,.563,.563,.132,ink,gun)
     wall(1.485,1.56,.578,.578,.14,steel)
     wall(1.56,1.631,.578,.487,.05,steel)
     wall(1.376,1.553,.618,.618,.052,gun,alloy)
     wall(1.425,1.504,.636,.636,.026,alloy,bright)
     for(const sign of [-1,1]){
       const x=sign*.64
       block(id,[x,s*1.464,-.085],[.136,.178,.16],alloy,.022)
       shaft(id,[x,s*1.291,-.085],[x,s*1.637,-.085],.034,ink,10)
       shaft(id,[x,s*1.555,-.085],[x,s*1.615,-.085],.066,steel,6)
     }
   }
   for(let j=0;j<3;j++)section('inlet',[[.588,.825+.088*j],[.62,.833+.088*j],[.62,.866+.088*j],[.588,.876+.088*j]],.038,gun,alloy,pi/2)
 })
 // Recess the cut face of the liquid a little behind the metal edges.
 function liquid(id,outline,color){
   const g=new T.ShapeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))))
   const m=mesh(id,g,color,[0,0,id==='screen'?-.055:-.074],.025)
   m.material.side=T.DoubleSide
 }
 const r=bore-.005,b=.336
 liquid('inlet',[pipe(-b,1.76),pipe(b,1.76),pipe(b,1.25),pipe(r,hi),pipe(r,Y+r),pipe(-r,Y-r),pipe(-r,hi),pipe(-b,1.25)],hot)
 liquid('outlet',[pipe(-r,Y-r),pipe(r,Y+r),basket(join(r,1),r),basket(end,r),basket(end,-r),basket(join(r,-1),-r),pipe(r,lo),pipe(b,-1.25),pipe(b,-1.76),pipe(-b,-1.76),pipe(-b,-1.25),pipe(-r,lo)],0xc66b42)
 liquid('screen',[basket(0,R),basket(end,R),basket(end,-R),basket(0,-R)],hot)
 // The seat is an oblique annulus where the bore meets the open end of the basket.
 const axis=V(q,-q,0),normal=V(q,q,0)
 const oriented=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(normal,V(0,0,1),axis))
 function band(id,t,h,rad,thick,c,edge=bright){
   const k=root.children.length
   section(id,[[rad,t-h/2],[rad,t+h/2]],thick,c,edge,pi/2,gun,28)
   const rot=new T.Quaternion().setFromAxisAngle(V(0,0,1),-3*pi/4)
   for(const m of root.children.slice(k)){
     m.position.applyQuaternion(rot).add(V(X,Y,0));m.quaternion.premultiply(rot)
   }
 }
 for(const s of [1,-1]){
   strip('seat',v=>{
     const t=.055*(2*v-1)
     return [basket(t,s*(R-.014)),basket(t,s*bore/q-t)]
   },steel,s<0,1)
 }
 for(const t of [-.055,.055])strip('seat',v=>{
   const u=Math.cos(v*pi),z=-Math.sin(v*pi)
   return [basket(t,(R-.014)*u,(R-.014)*z),basket(t,bore*u/q-t,bore*z)]
 },gun,t<0,32)
 band('seat',0,.124,.386,.065,steel)
 band('seat',.084,.052,.367,.042,ink,gun)
 // Individual axial wires and round hoops leave actual openings. The
 // cut in the front of the basket reveals the solids on its inner face.
 const start=pi-.83,arc=pi+.83+1.18
 const hoop=new T.TorusGeometry(R,.0102,5,48,arc)
 const orient=oriented.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),start))
 for(let j=0;j<=21;j++){
   const t=.126+j*.081
   const m=mesh('screen',hoop,bright,basket(t),.12)
   m.quaternion.copy(orient)
 }
 for(let j=0;j<=22;j++){
   const a=start+arc*j/22,n=R*Math.cos(a),z=R*Math.sin(a)
   shaft('screen',basket(.107,n,z),basket(1.86,n,z),j===0||j===22?.018:.0098,j===0||j===22?bright:steel,6)
 }
 band('screen',1.876,.09,.368,.046,steel)
 band('cap',1.814,.19,.625,.052,gun,steel)
 band('cap',1.926,.056,.602,.12,ink,gun)
 // Gasket and service cap at the closed end of the screen.
 const plug=(a,b,r,c,n=32)=>shaft('cap',basket(a),basket(b),r,c,n)
 plug(1.933,1.99,.595,ink)
 plug(1.975,2.031,.649,goldEdge)
 plug(2.025,2.208,.668,gold,12)
 plug(2.206,2.23,.609,goldEdge)
 plug(2.226,2.263,.334,gun)
 plug(2.258,2.291,.277,steel)
 plug(2.288,2.41,.232,alloy,6)
 // Arrows enter the open mouth, cross the mesh and turn down into the outlet.
 const arrow=new T.LatheGeometry([[.02,-1.36],[.36,-1.36],[.36,-.1],[1,-.2],[.035,1.07]].map(v=>new T.Vector2(...v)),10)
 const up=V(0,1,0),flows=[]
 function track(points,count,offset){
   const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
   // Each arrow stays in a fixed slot, so clicking the moving current
   // selects the matching part of the strainer in both renderers.
   for(let i=0;i<count;i++){
     const part=i<3?'inlet':i>=count-5?'outlet':'screen'
     const m=mesh(part,arrow,0xfff7df,[0,0,0],0,true)
     m.material.side=T.DoubleSide
     flows.push({m,path,offset,i,count})
   }
 }
 track([pipe(-.142,1.744,.044),pipe(-.152,.84,.044),basket(-.14,-.122,.048),basket(.16,-.112,.052),basket(.45,-.166,.045),basket(.52,-.366,.046),pipe(-.118,-.266,.045),pipe(-.16,-.904,.044),pipe(-.148,-1.74,.044)],10,0)
 track([pipe(.139,1.744,.044),pipe(.119,1.017,.044),basket(-.062,.116,.055),basket(.438,.074,.053),basket(.974,-.071,.052),basket(1.052,-.319,.051),basket(1.026,-.429,.044),pipe(.212,-.69,.044),pipe(.149,-1.262,.044),pipe(.139,-1.74,.044)],12,.034)
 // Deterministic flakes collect on the lower mesh and against the end cap.
 const flake=new T.IcosahedronGeometry(1,0)
 const grain=i=>mesh('debris',flake,[0x293641,0x354958,0x532f29,0x283338][i%4],[0,0,0],.036)
 for(let i=0;i<29;i++){
   const m=grain(i),a=(i*.618)%1,s=.031+.018*(i%4)/3
   const n=-.209+.398*a,t=1.82-.093*Math.floor(i/6)-n*.53
   m.position.set(...basket(Math.min(1.853,t),n,.018+.108*(i*.337%1)))
   m.scale.set(s*1.34,s,s*.85);m.rotation.set(i*3,i*2,i)
 }
 const solids=[]
 for(let i=0;i<6;i++){
   const n=.102*Math.cos(i*3.7),m=grain(i)
   const path=new T.CatmullRomCurve3([pipe(n,1.76,.034),pipe(n,.965,.037),basket(0,n,.049),
     basket(.48,n+.025,.104),basket(.856,n*.6,.134),basket(1.153+i*.061,-.24+i*.027,.11)].map(p=>V(...p)))
   solids.push({m,path,offset:(i*.674+.037)%1,size:.034+(i%3)*.006})
 }
 function update(f,selected){
   for(const {m,path,offset,i,count} of flows){
     const t=(i+((f*3+offset)*count)%1)/count,size=.044*Math.min(1,t*26,(1-t)*26)
     m.position.copy(path.getPointAt(t));m.quaternion.setFromUnitVectors(up,path.getTangentAt(t))
     m.scale.set(size,size*1.58,size)
     m.userData.wash=selected&&selected!==m.userData.id?.54:0
   }
   for(const {m,path,offset,size} of solids){
     const t=(f+offset)%1,u=Math.min(1,t/.68)
     m.position.copy(path.getPointAt(u))
     m.rotation.set(u*6,offset*8,u*5)
     m.scale.setScalar(size*Math.min(1,t*24,(1-t)*15))
   }
 }
 update(0)
 return {root,span:4.05,yaw:.426,el:-.144,period:11,update}
}
