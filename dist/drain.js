import * as T from './three.js'
import {kit} from './sections.js'

export const drainPoints={
 inlet:[-1.41,.175,.063],handle:[0,1.163,.117],ball:[.055,.36,.03],
 seats:[-.483,-.304,.017],outlet:[1.41,-.925,.206]
}

// Longitudinal section. Each vessel has its own drain with the same valve.
export function drain(){
 const {root,mesh,block,drum,section,shape,stream}=kit()
 const pi=Math.PI, sin=Math.sin,cos=Math.cos,max=Math.max,min=Math.min
 const steel=0xb1c1cd,light=0xdbe4e8,brass=0xb88237,cut=0xe2b363,
   dark=0x243643,black=0x11222b,bronze=0x875323,liquid=0xc56940,red=0xc0392c
 const R=.496,b=.247,h=Math.sqrt(R*R-b*b),elbow=.449,xf=.981
 const pulse=(t,l,r)=>T.MathUtils.smoothstep(t,l,r)
 function spool(id,x1,x2,ro,ri,c,k){
   const bevel=min(.024,(x2-x1)*.16),first=root.children.length
   section(id,[[ro-bevel,x1],[ro,x1+bevel],[ro,x2-bevel],[ro-bevel,x2]],ro-ri,c,k,pi*.5,dark,32)
   for(const m of root.children.slice(first)){m.position.set(m.position.y,0,0);m.rotateOnWorldAxis(new T.Vector3(0,0,1),-pi/2)}
 }
 spool('inlet',-1.745,-1.034,.324,b,steel,light)
 spool('inlet',-1.307,-1.24,.391,b,steel,light)
 spool('inlet',-1.24,-1.192,.372,b,black,dark)
 spool('inlet',-1.192,-1.12,.391,b,steel,light)
 for(const side of [-1,1]){
   function band(x1,x2,r,ri,c,k){spool('seats',side<0?-x2:x1,side<0?-x1:x2,r,ri,c,k)}
   band(.533,.969,.38,b,bronze,cut)
   band(.748,.946,.436,.333,brass,cut)
   band(.414,.552,.355,b,black,dark)
   band(.465,.49,.358,.301,steel,light)
   band(.591,.66,.51,.354,brass,cut)
 }
 // Body section includes an enlarged cavity around the bored sphere.
 const shell=[[.453,-.639],[.502,-.568],[.599,-.429],[.657,-.279],[.675,0],[.657,.279],[.599,.429],[.502,.568],[.453,.639]]
 const first=root.children.length
 section('seats',shell,.127,brass,cut,pi*.5,bronze,46)
 for(const m of root.children.slice(first)){m.position.set(m.position.y,0,0);m.rotateOnWorldAxis(new T.Vector3(0,0,1),-pi/2)}
 drum('handle',.732,.218,.215,bronze,8)
 drum('handle',.833,.237,.054,brass,24)
 drum('handle',.91,.185,.108,steel,6)
 const spindle=drum('handle',1.028,.095,.325,brass,6)
 const handle=new T.Group()
 root.add(handle)
 const moving=root.children.length
 block('handle',[-.249,1.076,0],[.731,.074,.226],steel,.021)
 block('handle',[-.672,1.147,0],[.265,.075,.204],steel,.016).rotation.z=-.628
 block('handle',[-1.16,1.225,0],[.912,.134,.251],red,.049)
 block('handle',[-1.57,1.225,0],[.087,.142,.26],0xa62721,.036)
 for(let j=0;j<5;j++)block('handle',[-1.443+j*.084,1.293,0],[.02,.018,.17],0xe25c42,.007)
 drum('handle',1.11,.153,.04,dark)
 drum('handle',1.169,.137,.092,steel,6)
 drum('handle',1.224,.073,.025,brass,8)
 block('handle',[0,1.24,0],[.117,.012,.018],dark)
 handle.add(...root.children.slice(moving))

 // The rotating bore is cut at z=0. Its intersection with that plane is
 // an ellipse clipped by the ball's circumference, becoming a slot when open.
 function surface(n,m,c){
   const idx=[]
   for(let j=1;j<=m;j++)for(let i=1;i<=n;i++){
     const k=j*(n+1)+i
     idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
   }
   const node=shape('ball',new Float32Array((n+1)*(m+1)*3),idx,c)
   const g=node.geometry,a=g.attributes.position
   return fn=>{
     let k=0
     for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)fn(a,k++,i/n,j/m)
     a.needsUpdate=true;g.computeVertexNormals()
   }
 }
 const face=surface(140,1,light),inside=surface(88,1,0x526674)
 const cheeks=[surface(16,42,steel),surface(16,42,steel)]
 function turn(theta){
   const s=sin(theta),c=cos(theta)
   handle.rotation.y=spindle.rotation.y=-theta
   face((a,k,t,v)=>{
     const x=cos(2*pi*t),y=sin(2*pi*t)
     const r=v?R:min(R,b/Math.hypot(x*s,y))
     a.setXYZ(k,r*x,r*y,0)
   })
   inside((a,k,t,v)=>{
     const w=b*cos(2*pi*t),u=b*sin(2*pi*t)
     const end=max(-h,min(h,-w*c/max(.00001,s)))
     const x=v?end:-h
     a.setXYZ(k,x*c-w*s,u,x*s+w*c)
   })
   cheeks.forEach((patch,i)=>patch((a,k,t,v)=>{
     const y=R*sin(pi*(v-.5)),r=R*cos(pi*(v-.5))
     const gap=Math.asin(Math.sqrt(max(0,b*b-y*y))/r)
     const az=min(2*pi,max(pi,i*pi+theta+gap+t*(pi-2*gap)))
     a.setXYZ(k,r*cos(az),y,r*sin(az))
   }))
 }

 // The orange front follows the elbow into the collection line.
 const profile=(t,r=0)=>[xf+(elbow+r)*sin(t),-elbow+(elbow+r)*cos(t)]
 spool('outlet',.953,xf+.004,.325,b,steel,light)
 for(const r of [.326,b]){
   const m=mesh('outlet',new T.TorusGeometry(elbow,r,20,32,pi/2),r>b?steel:dark,[xf,-elbow,0])
   const pos=m.geometry.attributes.position
   for(let i=0;i<pos.count;i++)pos.setZ(i,-Math.abs(pos.getZ(i)))
   pos.needsUpdate=true
   m.material.side=T.DoubleSide
 }
 for(const s of [-1,1]){
   const points=[],idx=[]
   for(let i=0;i<=32;i++){
     const t=i*pi/64
     points.push(...profile(t,s*b),0,...profile(t,s*.326),0)
     if(i){const k=2*i;idx.push(k-2,k-1,k+1,k-2,k+1,k)}
   }
   shape('outlet',points,idx,light)
 }
 for(const [a,d,r,c,k] of [[-1.471,-.438,.325,steel,light],[-1.036,-.947,.372,dark,steel],[-1.095,-1.036,.386,steel,light],[-.947,-.892,.386,steel,light]]){
   const base=root.children.length
   section('outlet',[[r,a],[r,d]],r-b,c,k,pi/2,dark,26)
   for(const m of root.children.slice(base))m.position.x=xf+elbow
 }
 mesh('inlet',new T.PlaneGeometry(1.32,2*b),liquid,[-1.085,0,-.016])
 const line=mesh('outlet',new T.PlaneGeometry(xf-h,2*b),liquid,[(xf+h)/2,0,-.02])
 const bend=mesh('outlet',new T.RingGeometry(elbow-b,elbow+b,32,1,0,pi/2),liquid,[xf,-elbow,-.02])
 const down=mesh('outlet',new T.PlaneGeometry(2*b,1.471-elbow),liquid,[xf+elbow,-(1.471+elbow)/2,-.02])
 const through=mesh('ball',new T.PlaneGeometry(2*h+.12,2*b),liquid,[0,0,-.018])
 const dry=new T.Color(0x40525c),wet=new T.Color(liquid)
 const move=[]
 for(const i of [-1,0,1]){
   const y=i*.132,z=.045
   const path=[[-1.745,y,z],[-.73,y,z],[0,y,z],[.65,y,z],[xf,y,z]]
   for(let j=1;j<=8;j++)path.push([...profile(j*pi/16,y),z])
   path.push([xf+elbow+y,-1.471,z])
   const start=root.children.length
   const flow=stream('outlet',path,i?17:11,i?.012:.037,i?0xffca82:0xfff9e8,i?1.2:1.77)
   const marks=root.children.slice(start)
   move.push((f,amount)=>{
     flow(2*f+(i+1)*.018,.031)
     for(const m of marks){
       m.visible=amount>.0001
       m.scale.multiplyScalar(amount)
     }
   })
 }
 function update(t){
   const open=pulse(t,.184,.38)-pulse(t,.716,.897)
   turn((1-open)*pi/2)
   const amount=pulse(t,.341,.419)*(1-pulse(t,.681,.752))
   const wetness=pulse(t,.31,.371)*(1-pulse(t,.744,.876))
   through.scale.y=max(.0001,pulse(open,.7,1))
   for(const m of [line,bend,down])m.material.color.copy(dry).lerp(wet,wetness)
   for(const fn of move)fn(t,amount)
 }
 update(0)
 return {root,yaw:-.331,el:.176,span:4.10,period:13,update}
}
