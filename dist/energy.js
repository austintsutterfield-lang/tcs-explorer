// Generic two-way EV in flow control mode. The front half of the valve body,
// bored ball, and upstream metering tube are sectioned on the same plane.
import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

export function energy(){
 const root=new T.Group(), body=new T.Group()
 root.add(body)
 body.rotation.y=-.205
 body.position.set(-.553,0,.106)
 const pi=Math.PI,mid=.354,bore=.216,rad=.384
 const graphite=0x283746,dark=0x13232d,alloy=0x8f9fa9,edge=0xd8e1e3,steel=0xb8c7ce,
       copper=0xc68c43,bronze=0x98612a,gold=0xe4b464,red=0xd16a41,orange=0xdd903c,
       teal=0x40aebe,ink=0x295061
 const V=(...p)=>new T.Vector3(...p)
 function mesh(id,geometry,color,parent=body,x=0,y=0,z=0){
   const polished=[steel,alloy,gold,bronze,copper,edge].includes(color)
   const mat=new T.MeshPhongMaterial({color,specular:polished?0x737373:0x252525,shininess:50})
   const node=new T.Mesh(geometry,mat)
   node.userData.id=id
   node.position.set(x,y,z)
   parent.add(node)
   return node
 }
 const box=(id,x,y,z,w,h,d,c,r=0,parent)=>mesh(id,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,parent,x,y,z)
 function rod(id,p,q,r,c,n=16,parent){
   const a=V(...p),b=V(...q),v=b.clone().sub(a),m=a.clone().lerp(b,.5)
   const node=mesh(id,new T.CylinderGeometry(r,r,v.length(),n),c,parent,m.x,m.y,m.z)
   node.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())
   return node
 }
 function cable(id,p,r,c){
   return mesh(id,new T.TubeGeometry(new T.CatmullRomCurve3(p.map(a=>V(...a))),22,r,8,false),c)
 }
 // Sectioned annulus with beveled ends. Inner wall uses its own inward normals.
 function section(id,outer,inner,c,cut,inside,parent=body){
   const line=(points,paint)=>mesh(id,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),32,pi/2,pi),paint,parent)
   const back=inner.slice().reverse()
   line(outer,c);line(back,inside)
   line([outer.at(-1),back[0]],cut)
   line([back.at(-1),outer[0]],cut)
   const loop=outer.concat(back)
   for(const s of [1,-1]){
    const shape=new T.Shape(loop.map(([r,y])=>new T.Vector2(r*s,y)))
    mesh(id,new T.ShapeGeometry(shape),cut,parent)
   }
 }
 function ring(id,a,b,r,c,cut=steel,i=bore,inner=graphite){
   const d=Math.min(.014,(b-a)*.21)
   section(id,[[r-d,a],[r,a+d],[r,b-d],[r-d,b]],[[i,a],[i,b]],c,cut,inner)
 }
 for(const [a,b] of [[-1.65,-1.382],[1.258,1.65]])ring('return',a,b,.283,red,0xe28a63)
 for(const y of [-1.315,1.19,-.207]){
   ring('return',y-.076,y-.016,.371,alloy,edge)
   ring('return',y-.016,y+.016,.344,dark,graphite)
   ring('return',y+.016,y+.076,.371,alloy,edge)
   for(const t of [.38,1.18,1.96,2.76]){
    const x=.318*Math.cos(t),z=-.318*Math.sin(t)
    rod('return',[x,y-.101,z],[x,y+.101,z],.024,graphite,6)
   }
 }
 ring('meter',-1.239,-.283,.298,graphite,steel)
 ring('meter',-1.224,-1.177,.322,ink,ink,.296)
 ring('meter',-.346,-.305,.322,ink,ink,.296)
 // Bidirectional transit-time measurement in the straight return inlet.
 const point=(s,delta=0)=>[s*(.22+delta),-.765+s*(.189+.86*delta),-.011]
 for(const s of [1,-1]){
   rod('meter',point(s),point(s,.141),.081,graphite)
   rod('meter',point(s,.048),point(s,.123),.112,steel,8)
   rod('meter',point(s,.126),point(s,.203),.099,ink,14)
   rod('meter',point(s,.174),point(s,.189),.101,teal)
   rod('meter',point(s,-.011),point(s,.018),.073,teal)
 }
 cable('meter',[point(-1,.197),[-.475,-1.134,-.15],[-.395,-.91,-.493],[.19,-.878,-.646],[.63,-.64,-.609],[.887,-.234,-.604],[.983,.008,-.523]],.023,graphite)
 cable('meter',[point(1,.18),[.509,-.366,-.082],[.603,-.297,-.349],[.756,-.189,-.471],[.961,.01,-.516]],.024,graphite)
 const pingA=V(...point(-1,-.026)),pingB=V(...point(1,-.026))
 pingA.z=pingB.z=.016
 rod('meter',pingA.toArray(),pingB.toArray(),.007,0x137d91,8)
 const wave=[]
 for(let j=0;j<3;j++){
  const node=mesh('meter',new T.TorusGeometry(.038,.006,6,16),j===0?0xe5ffff:0x65d3da)
  node.quaternion.setFromUnitVectors(V(0,0,1),pingB.clone().sub(pingA).normalize())
  wave.push(node)
 }
 // Machined brass body, seats, and two spherical cheeks around a true bore.
 const shell=[[.319,-.131],[.351,-.112],[.351,-.061],[.396,-.028],[.474,.061],[.509,.173],[.521,.337],[.512,.525],[.454,.65],[.374,.753],[.339,.802],[.339,.875]]
 const throat=[[.218,-.131],[.218,-.021],[.271,.014],[.366,.137],[.414,.274],[.414,.434],[.369,.586],[.271,.699],[.218,.726],[.218,.875]]
 section('ball',shell,throat,bronze,gold,dark)
 for(const side of [-1,1]){
   const y=mid+side*.348
   ring('ball',y-.033,y+.033,.275,graphite,graphite,bore-.003,ink)
 }
 const rotor=new T.Group()
 body.add(rotor);rotor.position.y=mid
 const arc=[],limit=Math.acos(bore/rad)
 for(let i=-18;i<=18;i++){
   const t=i*limit/18
   arc.push([rad*Math.cos(t),rad*Math.sin(t)])
 }
 const sphere=mesh('ball',new T.LatheGeometry(arc.map(a=>new T.Vector2(...a)),36,pi/2,pi),steel,rotor)
 const h=arc.at(-1)[1]
 mesh('ball',new T.LatheGeometry([new T.Vector2(bore,h),new T.Vector2(bore,-h)],28,pi/2,pi),alloy,rotor)
 for(const s of [-1,1]){
   const curve=arc.map(([r,t])=>new T.Vector2(s*r,t))
   mesh('ball',new T.ShapeGeometry(new T.Shape(curve)),edge,rotor)
   box('ball',s*(bore+.009),0,.003,.017,2*h-.027,.007,alloy,0,rotor)
   box('ball',s*.303,0,.005,.096,.021,.01,graphite,.003,rotor)
 }
 // Motor drives the stem through a spur reduction. Both spin about their
 // own axes. Orange housing remains in place so its orientation is legible.
 rod('drive',[0,mid,-.34],[0,mid,-.681],.093,steel)
 const center=.596
 function gear(x,r,teeth,c){
   const hub=new T.Group()
   body.add(hub);hub.position.set(x,mid,-.593)
   rod('drive',[0,0,-.072],[0,0,.05],r-.022,c,32,hub)
   for(let i=0;i<teeth;i++){
    const a=i*2*pi/teeth
    box('drive',r*Math.cos(a),r*Math.sin(a),0,.037,.045,.095,c,0,hub).rotation.z=a
   }
   rod('drive',[0,0,.05],[0,0,.058],r*.67,graphite,24,hub)
   rod('drive',[0,0,.058],[0,0,.073],r*.45,alloy,18,hub)
   rod('drive',[0,0,.073],[0,0,.098],r*.28,dark,6,hub)
   box('drive',0,r*.53,.082,.014,r*.49,.014,edge,0,hub)
   return hub
 }
 const output=gear(0,center*2/3,24,alloy),pinion=gear(center,center/3,12,gold)
 box('drive',.537,mid,-.79,1.971,.876,.266,graphite,.052)
 box('drive',1.209,mid,-.506,.666,.779,.372,dark,.044)
 box('drive',1.213,mid,-.299,.646,.743,.19,orange,.049)
 box('drive',1.213,mid+.067,-.195,.41,.196,.054,graphite,.027)
 box('drive',1.213,mid+.067,-.164,.326,.109,.011,dark)
 const feedback=[]
 for(let i=0;i<7;i++)feedback.push(box('drive',1.085+i*.042,mid+.067,-.155,.028,.069,.009,0x62d3c3,.002))
 for(let i=0;i<3;i++)box('drive',1.213,mid-.152-.042*i,-.201,.303,.016,.018,bronze,.006)
 for(const x of [.975,1.451])for(const y of [mid-.284,mid+.284]){
   rod('drive',[x,y,-.22],[x,y,-.192],.028,graphite,8)
   rod('drive',[x,y,-.192],[x,y,-.185],.017,steel,6)
 }
 // A remote supply probe, outside this detail, provides the paired reading.
 ring('probe',.875,1.114,.294,alloy,steel)
 rod('probe',[-.416,.986,-.026],[-.071,.986,-.026],.034,gold,12)
 rod('probe',[-.367,.986,-.026],[-.255,.986,-.026],.087,bronze,6)
 rod('probe',[-.485,.986,-.026],[-.367,.986,-.026],.061,graphite)
 cable('probe',[[-.485,.986,-.026],[-.602,1.015,-.123],[-.557,1.053,-.464],[.085,1.081,-.658],[.65,1.061,-.647],[1.018,.945,-.621],[1.069,.687,-.607]],.021,graphite)

 // A warm section of coolant behind the tracers follows the rotating bore.
 // The passage narrows where its opening overlaps the fixed upstream seat.
 const backing=mesh('return',new T.PlaneGeometry(1,3.3,1,108),0xc96b40)
 const attr=backing.geometry.attributes.position
 const streams=[]
 for(let j=0;j<3;j++){
   const count=j===1?9:11
   for(let i=0;i<count;i++){
    const node=j===1?mesh('return',new T.ConeGeometry(.034,.074,8),0xfffbee):mesh('return',new T.SphereGeometry(.013,7,4),0xffcb91)
    streams.push({node,u:j-1,offset:(i+(j===0?.12:j===1?.47:.72))/count})
   }
 }
 const clamp=x=>Math.min(1,Math.max(0,x))
 const ramp=(f,a,b)=>{const x=clamp((f-a)/(b-a));return x*x*(3-2*x)}
 const integral=(f,a,b)=>{const x=clamp((f-a)/(b-a));return (b-a)*x*x*x*(1-.5*x)+Math.max(0,f-b)}
 const distance=f=>.35*f+.65*(integral(f,.20,.45)-integral(f,.7,.95))
 const total=distance(1)
 function update(f){
   const open=ramp(f,.20,.45)-ramp(f,.70,.95)
   const theta=.812*(1-open),tan=Math.tan(theta*.5)
   rotor.rotation.z=output.rotation.z=-theta
   pinion.rotation.z=2*theta+pi/12
   for(let i=0;i<feedback.length;i++)feedback[i].material.color.setHex(i<Math.round(2+open*5)?0x62d3c3:0x36505b)
   // Slow the sound pulses down for display. The time difference grows
   // with the flow rate, with the downstream leg always finishing sooner.
   const progress=(f*12)%1,leg=.474-.046*open,forward=progress<leg
   const t=forward?progress/leg:(1-progress)/(1-leg)
   wave.forEach((node,i)=>{
    const k=clamp(t+(forward?-1:1)*.071*i)
    node.position.lerpVectors(pingA,pingB,k)
    node.scale.setScalar(.45+.74*Math.sin(k*pi))
   })
   const axis=y=>(y-mid)*tan*(1-ramp(Math.abs(y-mid),.255,.625))
   const width=y=>.188-(.147*(1-open))*(1-ramp(Math.abs(y-mid),.344,.625))
   for(let i=0;i<attr.count;i+=2){
    const y=attr.getY(i),c=axis(y),w=width(y)
    attr.setX(i,c-w);attr.setX(i+1,c+w);attr.setZ(i,-.066);attr.setZ(i+1,-.066)
   }
   attr.needsUpdate=true
   const travel=3*distance(f)/total
   for(const {node,u,offset} of streams){
    const position=((travel+offset)%1-.5)*3.3
    const r=position-mid
    const y=position+.45*(1-open)*r*Math.max(0,1-(r/.665)**2)**3
    const x=axis(y)+u*width(y)*.62
    node.position.set(x,y,.006)
    const d=(axis(y+.005)-axis(y-.005)+u*(width(y+.005)-width(y-.005))*.62)*100
    node.rotation.z=-Math.atan(d)
    const sz=(.6+.4*width(y)/.188)*Math.max(.001,clamp((1.65-Math.abs(y))/.059))
    node.scale.set(sz,sz*(u?1.9:1),sz)
   }
 }
 update(0)
 return {root,span:3.91,yaw:.14,el:.081,period:12,update}
}
