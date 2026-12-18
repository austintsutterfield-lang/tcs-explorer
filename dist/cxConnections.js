import * as T from './three.js'
import {hydroWindow} from './cxMath.js'

// The overhead collectors, cabinets and roof ferrules belong to model.js.
// The removable section runs from the two upper unions to the roof ferrules.
const sx=-5.98, rx=-5.16, supplyY=4.60, returnY=5.28
const trains=[1.82,-1.82], unionY=3.96, roofY=2.88, lowY=3.38, R=.119
const V=(...a)=>new T.Vector3(...a)
const pi=Math.PI, X=V(1,0,0), Y=V(0,1,0), Z=V(0,0,1)
const steel=0xb3c6ce, nickel=0xdbe6e9, gunmetal=0x465e6d, navy=0x1a3546, gasket=0x172b32
const cold=0x247eae, warm=0xd16a41, jumper=0x008f85, amber=0xffac2a
const clamp=v=>Math.max(0,Math.min(1,v))
function smooth(v){v=clamp(v);return v*v*(3-2*v)}

// Straight runs share a tangent with both ends of each quarter-circle.
function route(points,radius){
 const a=points.map(p=>V(...p)),out=[a[0]]
 for(let i=1;i<a.length-1;i++){
  const from=a[i-1].clone().sub(a[i]).normalize()
  const to=a[i+1].clone().sub(a[i]).normalize()
  const center=a[i].clone().addScaledVector(from,radius).addScaledVector(to,radius)
  for(let j=0;j<=12;j++){
   const u=pi*j/24
   out.push(center.clone().addScaledVector(to,-radius*Math.cos(u)).addScaledVector(from,-radius*Math.sin(u)))
  }
 }
 out.push(a.at(-1))
 return out
}

// Build by material to keep mobile draw calls low. Each removable unit
// owns its materials, so the temporary bend can fade independently.
function assembly(){
 const map=new Map(),g=new T.Group()
 function mesh(geo,at,col,q){
  if(!map.has(col))map.set(col,{p:[],n:[],idx:[]})
  const {p,n,idx}=map.get(col),start=p.length/3
  const v=V(),w=V(),{position,normal}=geo.attributes
  for(let i=0;i<position.count;i++){
   v.fromBufferAttribute(position,i);w.fromBufferAttribute(normal,i)
   if(q){v.applyQuaternion(q);w.applyQuaternion(q)}
   p.push(v.x+at[0],v.y+at[1],v.z+at[2]);n.push(w.x,w.y,w.z)
  }
  for(const j of geo.index.array)idx.push(start+j)
  geo.dispose()
 }
 function cyl(p,axis,r,h,col,n=22,r2=r){
  mesh(new T.CylinderGeometry(r2,r,h,n),p,col,new T.Quaternion().setFromUnitVectors(Y,axis))
 }
 function box(p,w,h,d,col){mesh(new T.BoxGeometry(w,h,d),p,col)}
 function tube(path,r,col){
  const p=new T.CurvePath()
  for(let i=1;i<path.length;i++)p.add(new T.LineCurve3(path[i-1],path[i]))
  mesh(new T.TubeGeometry(p,Math.ceil(p.getLength()/.026),r,24,false),[0,0,0],col)
 }
 function finish(parent){
  for(const [color,{p,n,idx}] of map){
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
   geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3))
   geometry.setIndex(idx);geometry.computeBoundingBox()
   const metal=color===steel||color===nickel
   const mat=new T.MeshPhongMaterial({color,specular:metal?0x737d82:0x23333f,shininess:metal?50:30})
   g.add(new T.Mesh(geometry,mat))
  }
  map.clear();parent.add(g)
  return g
 }
 return {cyl,tube,box,finish}
}
function show(g,v){
 if(!g)return
 g.visible=v>.005
 if(!g.visible)return
 g.traverse(m=>{
  if(!m.isMesh)return
  const mat=m.material
  mat.opacity=v;mat.transparent=v<.995;mat.depthWrite=v>=.995
 })
}

function flange(b,p,axis,r){
 const point=u=>V(...p).addScaledVector(axis,u*r).toArray()
 b.cyl(p,axis,1.16*r,r*1.15,gasket)
 for(const s of [-1,1]){
  b.cyl(point(.28*s),axis,1.56*r,r*.43,steel,28)
  b.cyl(point(.507*s),axis,1.28*r,r*.053,nickel,28)
 }
 const a=axis===Y?X:Y,other=axis.clone().cross(a)
 for(let k=0;k<8;k++){
  const offset=V(...p).addScaledVector(a,1.322*r*Math.cos(k*pi/4)).addScaledVector(other,1.322*r*Math.sin(k*pi/4))
  b.cyl(offset.toArray(),axis,r*.102,r*1.395,gunmetal,6)
 }
}

// A fixed half belongs to the collector or roof nozzle. The other half,
// its gasket, collar and captive hardware all belong to the removable unit.
function fixedFace(b,x,y,z,dir){
 const at=d=>[x,y+dir*d,z]
 b.cyl(at(.081),Y,.134,.048,nickel,28)
 b.cyl(at(.037),Y,.184,.049,steel,32)
 b.cyl(at(.015),Y,.16,.008,gunmetal,32)
 b.cyl(at(.011),Y,.096,.004,navy,28)
}
function movingFace(b,x,y,z,dir){
 const at=d=>[x,y+dir*d,z]
 b.cyl(at(-.003),Y,.148,.025,gasket,32)
 b.cyl(at(.032),Y,.19,.059,steel,32)
 b.cyl(at(.061),Y,.187,.01,nickel,32)
 b.cyl(at(.079),Y,.138,.032,gunmetal,28)
 b.cyl(at(.103),Y,.129,.019,nickel,28)
 for(let i=0;i<8;i++){
  const a=pi*i/4,px=x+.16*Math.cos(a),pz=z+.16*Math.sin(a)
  b.cyl([px,y+dir*.07,pz],Y,.021,.009,steel,14)
  b.cyl([px,y+dir*.088,pz],Y,.018,.029,navy,6)
 }
}
// The shanks only cross the joint after alignment. Their carrier remains
// parented to its pipe throughout withdrawal, travel and seating.
function studSet(parent,xs,y,z,dir){
 const b=assembly()
 for(const x of xs)for(let i=0;i<8;i++){
  const a=pi*i/4,px=x+.16*Math.cos(a),pz=z+.16*Math.sin(a)
  b.cyl([px,-dir*.078,pz],Y,.011,.156,gunmetal,12)
  b.cyl([px,-dir*.137,pz],Y,.017,.024,navy,6)
 }
 const carrier=b.finish(parent)
 carrier.position.y=y+dir*.067
 return carrier
}
function overhead(group,s,moving,labels,primary){
 const spans=assembly(),uPaths=[]
 const before=s.step===15||s.step<10||(s.step===10&&s.tie==='before')
 const after=(s.step>10&&s.step!==15)||(s.step===10&&s.tie==='after')
 for(const z of trains){
  const dir=Math.sign(z),cap=assembly(),u=assembly(),spool=assembly()
  for(const [x,h,c] of [[sx,supplyY,cold],[rx,returnY,warm]]){
   const color=primary&&!s.both?0x93a6b0:c
   spans.cyl([x,(unionY+h)/2,z],Y,R,h-unionY-.024,color,28)
   spans.cyl([x,h-.154,z],Y,.133,.107,color)
   spans.cyl([x,h-.267,z],Y,.125,.022,nickel)
   fixedFace(spans,x,unionY,z,1)
   fixedFace(spans,x,roofY,z,-1)
   if(!after){
    // A blind protects each roof connection until its spool is ready.
    cap.cyl([x,roofY,z],Y,.148,.022,gasket,32)
    cap.cyl([x,roofY+.032,z],Y,.19,.06,gunmetal,32)
    cap.cyl([x,roofY+.066,z],Y,.182,.012,steel,32)
    cap.cyl([x,roofY+.076,z],Y,.12,.012,amber)
    cap.cyl([x,roofY+.088,z],Y,.047,.02,navy,6)
    for(let i=0;i<8;i++){
     const a=pi*i/4
     cap.cyl([x+.16*Math.cos(a),roofY+.08,z+.16*Math.sin(a)],Y,.016,.021,navy,6)
    }
   }
   if(!before){
    const bottom=roofY+.026,top=unionY-.026
    spool.cyl([x,(top+bottom)/2,z],Y,R,top-bottom,color,30)
    movingFace(spool,x,unionY,z,-1)
    movingFace(spool,x,roofY,z,1)
    spool.cyl([x,3.448,z],Y,.123,.014,nickel)
   }
  }
  if(!after){
   const line=route([[sx,unionY-.009,z],[sx,lowY,z],[rx,lowY,z],[rx,unionY-.009,z]],.284)
   uPaths.push(line.map(p=>p.toArray()))
   u.tube(line,R,jumper)
   for(const x of [sx,rx]){
    movingFace(u,x,unionY,z,-1)
    u.cyl([x,lowY+.3,z],Y,.124,.016,steel)
   }
   for(const x of [sx+.29,rx-.29])u.cyl([x,lowY,z],X,.124,.016,steel)
  }
  const temp=after?null:u.finish(group),covers=after?null:cap.finish(group)
  const pipes=before?null:spool.finish(group)
  const upper=temp&&studSet(temp,[sx,rx],unionY,z,-1)
  const lower=covers&&studSet(covers,[sx,rx],roofY,z,1)
  const top=pipes&&studSet(pipes,[sx,rx],unionY,z,-1)
  const bottom=pipes&&studSet(pipes,[sx,rx],roofY,z,1)
  if(!before&&!after)moving.push(t=>{
   // Move each rigid unit in its own plane. The installation gap clears
   // the compressed gaskets until the mating faces meet.
   upper.scale.y=1-.68*smooth((t-.08)/.36)
   temp.position.set(0,-.105*smooth((t-.48)/.72),dir*1.44*smooth((t-1.16)/1.43))
   show(temp,1-smooth((t-2.22)/.48))
   lower.scale.y=1-.68*smooth((t-2.06)/.29)
   covers.position.set(0,.103*smooth((t-2.36)/.41),-dir*.78*smooth((t-2.74)/.76))
   show(covers,1-smooth((t-3.17)/.35))
   pipes.position.z=dir*1.36*(1-smooth((t-3.69)/1.82))
   top.scale.y=bottom.scale.y=.32+.68*smooth((t-5.52)/.46)
   show(pipes,smooth((t-3.46)/.34))
  })
 }
 spans.finish(group)
 if(s.step===10){
  labels.push(['Supply',sx,4.176,trains[0]],['Return',rx,4.58,trains[0]])
  if(before)labels.push(['Temporary U-bend',(sx+rx)/2,lowY,trains[0]])
  if(after)labels.push(['New spool',rx,3.353,trains[0]])
 }
 return uPaths
}

// The facility ports are on the +Z side of each cabinet in model.js.
// The larger common headers are outside the two closed valve seats.
function facility(b,dual){
 const headerX=-8.05, nozzleX=-6.311, valveX=-7.385
 const supply=0x108f85,ret=0x89699f
 for(const [h,k,offset,color] of [[4.55,2.16,1.55,supply],[3.55,1.372,1.98,ret]]){
  const start=-1.44,end=4.53
  b.cyl([headerX,h,(start+end)/2],Z,.254,end-start,gunmetal,36)
  for(const [z,sign] of [[start,-1],[end,1]]){
   b.cyl([headerX,h,z],Z,.272,.082,steel,36)
   b.cyl([headerX,h,z+sign*.043],Z,.234,.008,navy,36)
   b.cyl([headerX,h,z-sign*.195],Z,.258,.102,dual?gunmetal:color,36)
  }
  for(const z of [.69,2.62]){
   b.cyl([headerX,h,z],Z,.276,.079,steel,32)
   b.cyl([headerX,h,z],Z,.279,.029,gasket,32)
  }
  for(const train of trains){
   const z=train+offset
   b.cyl([headerX+.345,h,z],X,.116,.269,gunmetal)
   b.cyl([headerX+.26,h,z],X,.148,.07,steel)
   b.cyl([headerX+.449,h,z],X,.115,.089,gunmetal,24,.089)
   // Closed valve. The blade and its locked handle are perpendicular
   // to the takeoff. Only the downstream run is in the test colour.
   const center=[valveX,h,z]
   b.cyl(center,X,.146,.311,navy,30)
   b.cyl(center,X,.153,.109,amber,30)
   for(const d of [-1,1]){
    b.cyl([valveX+d*.113,h,z],X,.194,.055,steel,32)
    b.cyl([valveX+d*.143,h,z],X,.134,.019,gunmetal)
   }
   for(let i=0;i<8;i++){
    const a=pi*i/4+pi/8
    b.cyl([valveX,h+.171*Math.cos(a),z+.171*Math.sin(a)],X,.014,.325,gunmetal,6)
   }
   b.cyl([valveX,h+.194,z],Y,.051,.172,gunmetal)
   b.cyl([valveX,h+.272,z],Y,.116,.083,navy,24)
   b.cyl([valveX,h+.32,z],Y,.069,.034,steel)
   b.box([valveX,h+.357,z+.092],.089,.055,.388,amber)
   b.cyl([valveX,h+.393,z],Y,.031,.026,navy,6)
   const bend=route([[valveX+.148,h,z],[nozzleX,h,z],[nozzleX,k,z],[nozzleX,k,train+1.057]],.21)
   b.tube(bend,.089,color)
   b.cyl([nozzleX,k,train+1.086],Z,.059,.088,steel,24,.089)
   flange(b,[nozzleX,k,train+1.154],Z,.089)
   flange(b,[nozzleX,h-.407,z],Y,.089)
   b.cyl([nozzleX,k+.234,z],Y,.093,.022,nickel)
   b.cyl([nozzleX,k+.514,z],Y,.093,.019,nickel)
   b.cyl([nozzleX-.234,h,z],X,.093,.022,nickel)
  }
 }
 // The temporary connection is on the test side of the near supply valve.
 const y=2.9,z=3.37
 b.cyl([nozzleX-.27,y,z],X,.042,.476,supply)
 b.cyl([nozzleX-.104,y,z],X,.069,.088,steel)
 b.cyl([nozzleX-.303,y,z],X,.067,.195,0xb38542,8)
 b.cyl([nozzleX-.303,y+.083,z],Y,.023,.089,steel)
 b.box([nozzleX-.368,y+.139,z],.224,.029,.055,0x18726a)
 b.cyl([nozzleX-.53,y,z],X,.053,.188,steel,12)
 b.cyl([nozzleX-.568,y,z],X,.06,.046,gunmetal,8)
}

// Colour the two *test volumes* independently. The large facility mains
// and takeoffs upstream of the isolation valves retain their steel finish.
function testHighlights(repair){
 const palette=[new T.Color(0x087be4),new T.Color(0x00ae95)]
 const idle=new T.Color(0x9eb1bd),tracks=new Map()
 function bind(o,primary=false,vessel=false){
  const m=o.material
  if(tracks.has(m))return
  const active=palette[+primary].clone()
  if(vessel)active.lerp(m.color,.56)
  tracks.set(m,{primary,active,base:vessel?m.color.clone().lerp(idle,.4):idle})
 }
 function update(t){
  // Return the active circuit to grey before the other one takes colour.
  // In the static repair view, keep the isolated secondary side selected.
  const phase=repair?hydroWindow+4:t%(2*hydroWindow),first=phase<hydroWindow
  const blend=smooth(Math.min(Math.abs(phase-hydroWindow),phase+.06,2*hydroWindow-phase)/.38)
  for(const [m,{primary,active,base}] of tracks){
   const weight=primary===first?blend:0
   m.color.lerpColors(base,active,weight)
   m.emissive.copy(active).multiplyScalar(.12*weight)
  }
 }
 return {bind,update}
}
export function connections(s){
 const group=new T.Group(),moving=[],labels=[]
 const primary=s.step===12&&s.primary
 const uPaths=overhead(group,s,moving,labels,primary)
 const highlights=primary&&s.both?testHighlights(s.phase==='repair'):null
 if(highlights){
  group.traverse(o=>{
   if(o.isMesh&&[cold,warm].includes(o.material.color.getHex()))highlights.bind(o)
  })
  moving.push(highlights.update)
 }
 const primaryPort=[-6.935,2.9,3.37]
 const joint=primary?({
  weld:[-6.311,2.674,3.462],gasket:[-6.311,2.033,2.974],clamp:[-6.311,4.143,3.51]
 }[s.leak]||[-6.311,4.143,3.51]):({
  weld:[rx,3.448,-1.94],gasket:[sx,roofY,-1.998],clamp:[sx,unionY,-1.998]
 }[s.leak]||[sx,unionY,1.998])
 if(primary){
  const b=assembly();facility(b,s.both)
  const takeoffs=b.finish(group)
  if(highlights)for(const o of takeoffs.children){
   if([0x108f85,0x89699f,0x18726a].includes(o.material.color.getHex()))highlights.bind(o,true)
  }
  labels.push(['Isolation boundary',-7.385,4.595,3.37],['Facility headers',-8.05,3.55,4.49],['Test connection',...primaryPort])
 }else if(s.step===12){
  labels.push(['Supply joint',sx,unionY,1.82],['Return joint',rx,roofY,1.82])
 }
 function update(t){for(const f of moving)f(t)}
 update(0)
 return {group,update,labels,primaryPort,joint,uPaths,highlights}
}
