import * as T from './three.js'

// A single set of wet surfaces follows the active rack. All dimensions are
// in model metres, relative to the lowest supply fitting and the drip tray.
const smooth=T.MathUtils.smoothstep
const release=.60,flight=.25,first=release+flight,interval=.80,drops=6
const lip=.434,floor=.176
export function rackLeak(group,parts){
 const pieces=[]
 const glycol=0x91ea79,edge=0xbaf699,glint=0xf2ffe6
 // Non-indexed meshes keep the moving droplets out of the static marker BVH.
 const ball=new T.SphereGeometry(1,18,12).toNonIndexed()
 const ring=new T.TorusGeometry(1,.047,6,38).rotateX(-Math.PI/2).toNonIndexed()
 const small=new T.SphereGeometry(1,10,7).toNonIndexed()
 function add(shape,color){
  const m=new T.Mesh(shape,new T.MeshStandardMaterial({color,roughness:.18,metalness:.34}))
  m.userData={id:'rropeA1',layer:'rackLeak',original:m.material.color.clone()}
  m.visible=m.material.visible=false
  pieces.push(m)
  group.add(m)
  return m
 }
 const seal=add(ball,glycol),neck=add(ball,edge),bead=add(ball,glycol),spark=add(small,glint)
 const wave=add(ring,glint),crown=add(ball,edge)
 const splash=Array.from({length:4},()=>add(small,edge))
 // A low meniscus with a slightly irregular contact line and a glint on
 // one edge. The liquid stays inside the tray, below the rope's top.
 const pond=new T.SphereGeometry(1,46,12)
 const outline=a=>1+.032*Math.sin(3*a)+.043*Math.cos(5*a)+.021*Math.sin(8*a)
 const p=pond.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),f=outline(Math.atan2(z,x))
  p.setXYZ(i,x*f,p.getY(i),z*f)
 }
 pond.computeVertexNormals()
 const pool=add(pond.toNonIndexed(),glycol)
 const arc=new T.CatmullRomCurve3(Array.from({length:14},(_,k)=>{
  const a=2.14+k*.068,r=.91*outline(a)
  return new T.Vector3(r*Math.cos(a),.446,r*Math.sin(a))
 }))
 const sheen=add(new T.TubeGeometry(arc,18,.034,6).toNonIndexed(),glint)
 function clear(){
  for(const m of pieces)m.visible=m.material.visible=false
 }
 function update(key,t){
  clear()
  if(!(t>0))return
  const [x,,front]=parts['plate'+key].spot,dir=Math.sign(front)
  // Supply is always at negative world X. Only the aisle direction flips.
  const u=x-.069,z=front-.021*dir
  function place(m,dx,y,d,rx,ry,rz){
   if(Math.min(rx,ry,rz)<.00005)return
   m.userData.id='rrope'+key
   m.userData.to=m.userData.from=m.userData.wash=0
   m.visible=m.material.visible=true
   m.position.set(u+dx,y,z+d*dir)
   m.scale.set(rx,ry,rz)
  }
  const n=Math.floor(t/interval),local=t-n*interval
  const damp=smooth(t,0,.23)*(1-smooth(t,4.4,5.25))
  place(seal,0,lip,0,.015*damp,.006*damp,.010*damp)
  if(n<drops){
   const growth=smooth(local,n===0?0:first-interval,release),stretch=smooth(local,.39,release)
   const size=(n===drops-1 ? .82 : 1)*Math.cbrt(growth)
   const pinch=1-smooth(local,.55,.64)
   place(neck,0,lip-.006,0,.007*size*pinch,.012*size,.007*size*pinch)
   if(local<release)drop(lip-(.012+.018*stretch)*size,size,stretch)
  }
  function drop(y,size,stretch){
   const r=.016*size*(1-.15*stretch),h=.016*size*(1+.48*stretch)
   place(bead,0,y,0,r,h,r)
   place(spark,-.32*r*dir,y+h*.34,r*.855,r*.185,h*.315,r*.104)
  }
  // The next bead starts to grow as the previous one hits the tray.
  const falling=Math.floor((t-release)/interval)
  const age=t-(release+falling*interval)
  if(falling>=0&&falling<drops&&age<flight){
   const size=falling===drops-1 ? .82 : 1,fall=age/flight
   const start=lip-.030*size
   drop(start-(start-floor-.016*size)*fall*fall,size,1-.86*smooth(fall,0,.38))
  }
  if(t<first)return
  const hits=Math.min(drops-1,Math.floor((t-first)/interval))
  const since=t-first-hits*interval
  const spread=smooth(t,first,first+.23)
  const fill=smooth(t,first,5.05)
  const width=spread*(.033+.15*fill),depth=spread*(.015+.038*fill)
  const wet=spread*(.0065+.010*fill)
  const center=fill*.023
  // Face the same leading edge toward both ropes for synchronized contact.
  pool.rotation.y=sheen.rotation.y=dir>0?Math.PI:0
  place(pool,0,floor+.0001,center,width,wet,depth)
  place(sheen,0,floor+.0001,center,width,wet,depth)
  const bounce=1-smooth(since,.03,.19),height=floor+wet
  place(crown,0,height,0,.020*bounce,.024*bounce,.014*bounce)
  const ripple=smooth(since,0,.42),fade=1-smooth(since,.28,.47)
  if(fade>0)place(wave,0,height+.0008-.008*(1-fade),0,
    Math.min(.052,.77*width)*ripple,.019*fade,Math.min(.020,.73*depth)*ripple)
  if(since<.164){
   const q=since/.164
   splash.forEach((m,i)=>{
    const a=i*2.4,r=.0042*(1-q*q)
    place(m,.039*q*Math.cos(a),height+(.031+.011*(i%2))*4*q*(1-q),
       .025*q*Math.sin(a),r,r*1.25,r)
   })
  }
 }
 return {update,clear}
}
