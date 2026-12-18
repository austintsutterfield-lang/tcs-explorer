import * as T from './three.js'

// The particles and pleats are enlarged to keep the two views legible.
const pi=Math.PI,tau=2*pi
const V=(...a)=>new T.Vector3(...a)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const polar=(x,r,a)=>[x,-r*Math.cos(a),-r*Math.sin(a)]
const navy=0x223e50,bright=0xe4eef3,steel=0xa4bbc7,gray=0x728c9d,teal=0x008780
function particles(){
 const chip=new T.IcosahedronGeometry(1),flake=new T.DodecahedronGeometry(1)
 const curl=[]
 for(let i=0;i<=20;i++){
  const a=i/20*2.35*pi
  curl.push(V(.66*Math.cos(a),.66*Math.sin(a),.6*(i/10-1)))
 }
 const shaving=new T.TubeGeometry(new T.CatmullRomCurve3(curl),22,.223,6)
 const pigments=[0x233342,0xb55215,0xf69016,0x583527,0x142b3c,0x6e3514,0xe57406]
 return i=>[i%8===0?shaving:i%3===0?flake:chip,pigments[i%pigments.length]]
}
function marker(){
 const shape=new T.Shape()
 shape.moveTo(-.16,-.042)
 for(const [x,y] of [[.018,-.042],[.006,-.127],[.197,0],[.006,.127],[.018,.042],[-.16,.042]])shape.lineTo(x,y)
 return new T.ShapeGeometry(shape)
}
function scene(){
 const group=new T.Group(),anim=[],palette=new Map()
 function mat(c){
  if(c.isMaterial)return c
  if(!palette.has(c))palette.set(c,new T.MeshPhongMaterial({color:c,specular:0x505f6e,shininess:47,side:T.DoubleSide}))
  return palette.get(c)
 }
 function put(g,c,p=[0,0,0]){
  const m=new T.Mesh(g,mat(c))
  m.position.set(...p)
  group.add(m)
  return m
 }
 function finish(view,labels){
  function update(t){
   const time=Math.max(0,Math.min(t,6))
   anim.forEach(fn=>fn(time))
  }
  update(0)
  return {group,view,labels,update}
 }
 return {put,mat,anim,finish}
}

export function headerDebris(s){
 const {put,mat,anim,finish}=scene()
 const view=[.25,.4,1], h=3.52,R=1,D=1.105,start=-.56,end=start+pi
 const labels=[['Return header',-2.61,-.83,.27],['Flush water',-.65,0,0],['To the skid',3.47,0,0]]
 // The same revolved profile builds both end ferrules and the sliced pipe.
 function profile(p,c,lo=start,hi=end,sheen=true){
  const data=[],colors=[],idx=[],n=88
  for(const [i,[x,r]] of p.entries())for(let j=0;j<=n;j++){
   const a=lo+(hi-lo)*j/n,k=i*(n+1)+j
   data.push(...polar(x,r,a))
   const glint=.75+.18*Math.cos(3*a-.4)+.33*Math.pow(.5+.5*Math.cos(7*a+.6),6)
   colors.push(glint*.98,glint,glint*1.015)
   if(i&&j)idx.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  const metal=mat(c).clone()
  if(sheen){
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   metal.vertexColors=true
  }
  return put(geo,metal)
 }
 for(const side of [-1,1]){
  const endring=(p,c,lo=-pi,hi=pi)=>profile(p.map(([x,r])=>[side*(h+x),r]),c,lo,hi)
  endring([[0,R],[.38,R],[.392,R+.02],[.392,D+.103],[.376,D+.122],[.278,D+.122],[.168,D],[0,D]],steel)
  endring([[.394,R+.058],[.394,R+.116]],navy)
  endring([[.395,R+.07],[.395,R+.088]],bright)
  endring([[0,R],[0,D]],bright,end,start+tau)
  endring([[.068,D+.002],[.124,D+.002]],teal)
  endring([[.012,D+.003],[.02,D+.003]],gray)
 }
 profile([[-h,R],[h,R]],0xabcad9)
 profile([[h,D],[-h,D]],steel)
 for(const a of [start,end]){
  for(const [r,width,c] of [[(D+R)*.5,D-R,bright],[D,.012,navy],[R,.012,0x537d92]]){
   const edge=put(new T.BoxGeometry(2*h,width,.01),c,polar(0,r,a));edge.rotation.x=a
  }
 }
 // Inner water jacket, carriage streaks and a transparent section plane.
 const water=new T.MeshPhongMaterial({color:0x39bde0,specular:0x438b9a,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide})
 profile([[-h,R-.012],[h,R-.012]],water,start+.008,end-.008,false)
 const plane=put(new T.PlaneGeometry(2*h,1.99),new T.MeshBasicMaterial({color:0x43c2e8,transparent:true,opacity:.12,side:T.DoubleSide,depthWrite:false}))
 plane.rotation.x=start
 const blue=new T.MeshBasicMaterial({color:0x126f9b,side:T.DoubleSide})
 const snow=new T.MeshBasicMaterial({color:0xf2ffff,side:T.DoubleSide})
 const arrow=marker()
 let seed=16461
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const a=-h+.12,b=h-.12,n=6
  for(let i=0;i<n;i++){
   const outline=put(arrow,blue),mark=put(arrow,snow)
   for(const m of [outline,mark])m.rotation.x=-.417
   anim.push(t=>{
    const f=(t*.37+i/n)%1,x=a+(b-a)*f
    const k=Math.min(1,(b-a)*f*4,(b-a)*(1-f)*4)
    outline.position.set(x,.32,-.201)
    mark.position.set(x-.009,.331,.026-.201)
    outline.scale.setScalar(k*1.21)
    mark.scale.setScalar(k*.88)
   })
  }
 const ripple=new T.SphereGeometry(1,7,4)
 for(let i=0;i<78;i++){
  const f=rand(),offset=rand()*tau,cycles=2+Math.floor(3*rand())
  const a=start+.1+rand()*(pi-.22),r=.5+.436*rand(),w=.005+rand()*.009
  const m=put(ripple,i%5===0?blue:snow)
  const length=(i%5===0?.05:.09)+rand()*.113
  anim.push(t=>{
   const u=(f+cycles*t/9)%1,x=h*(2*u-1)
   const k=Math.min(1,u*24,(1-u)*24)
   m.position.set(...polar(x,r,a+.028*Math.sin(tau*t/3+offset)))
   m.scale.set(length*k,w*k,w*k)
  })
 }
 // Each particle starts on the wall, entrains, then crosses the outlet.
 const fragment=particles()
 for(let i=0;i<79;i++){
  const radius=.704*Math.sqrt((i+.5)/79),angle=i*2.399963
  const y=radius*Math.sin(angle),z=radius*Math.cos(angle)
  const x0=-3.27+5.87*rand()
  const a=-.215+1.985*rand(),sz=(i%8===0?.092:.046)+rand()*.055
  const p0=V(...polar(x0,R-sz*.71,a))
  const x1=h+.9,spin=2.85+5.7*rand(),phase=rand()*tau
  const delay=.19+(x0+3.28)*.185+rand()*1.33
  const duration=.39+(x1-x0)*(.35+.066*rand())
  const m=put(...fragment(i))
  m.userData.ignoreFit=true
  const size=V(sz*1.12,sz*.76,sz*(i%8===0?.97:.62))
  anim.push(t=>{
   const f=clamp((t-delay)/duration),u=f*f*(2-f),xp=x0+(x1-x0)*u
   const lift=ease(f*2.1),tumble=Math.sin(pi*f),arc=phase+7.1*f
   const yp=p0.y+(y-p0.y)*lift+.11*Math.cos(arc)*tumble
   const zp=p0.z+(z-p0.z)*lift+.11*Math.sin(arc)*tumble
   m.position.set(xp,yp,zp)
   m.scale.copy(size).multiplyScalar(1-ease((xp-h-.41)/.48))
   m.visible=f<1
   m.rotation.set(a+.4*spin*f,phase+spin*f,phase*.57+spin*f*.64)
  })
 }
 return finish(view,labels)
}

// Match the inlet side visible during the zoom into the skid. Its high orange
// inlet feeds the outside of the cartridge. Filtered water leaves the core
// through the lower connection and turns up toward the reservoir.
export function filterDebris(s){
 const {put,anim,finish}=scene()
 const view=[.21,.19,1],labels=[
  ['Skid return',.59,1.089,0],['Filter media',.13,.96,.16],['To reservoir',-.508,1.29,0]
 ]
 const loaded=s?.filter==='loaded'
 const ink=0x182f42,graphite=0x3e5668,sea=0x008c88,warm=0xde7337,brass=0xc39255
 const water=0x37bddb,white=0xfcfdfe,silver=0xc6d3dc
 const glass=(color,opacity)=>new T.MeshPhongMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide,shininess:64})
 function rod(a,b,r,c,n=32){
  const A=V(...a),B=V(...b)
  const m=put(new T.CylinderGeometry(r,r,A.distanceTo(B),n),c,A.clone().lerp(B,.5).toArray())
  m.quaternion.setFromUnitVectors(V(0,1,0),B.sub(A).normalize())
  return m
 }
 const Y=(x,y,z,r,h,c,n)=>rod([x,y-h*.5,z],[x,y+h*.5,z],r,c,n)
 const X=(x,y,z,r,h,c,n)=>rod([x-h*.5,y,z],[x+h*.5,y,z],r,c,n)
 const Z=(x,y,z,r,h,c,n)=>rod([x,y,z-h*.5],[x,y,z+h*.5],r,c,n)
 const box=(x,y,z,w,h,d,c)=>put(new T.BoxGeometry(w,h,d),c,[x,y,z])
 const cone=(r,y,thick,from,to,c)=>put(new T.CylinderGeometry(r,r,thick,84,1,true,from,to-from),c,[0,y,0])
 const torus=(r,y,w,c)=>{const m=put(new T.TorusGeometry(r,w,8,70),c,[0,y,0]);m.rotation.x=pi*.5}
 // Flanged lid, gauge and eight fasteners match the skid geometry.
 Y(0,.354,0,.146,.2,navy)
 Y(0,.273,0,.179,.036,graphite)
 Y(0,.464,0,.29,.069,ink,64)
 Y(0,.505,0,.272,.036,steel,64)
 Y(0,1.374,0,.273,.075,steel,64)
 Y(0,1.449,0,.315,.084,graphite,64)
 Y(0,1.493,0,.308,.037,silver,64)
 put(new T.SphereGeometry(.285,48,20),sea,[0,1.514,0]).scale.y=.106/.285
 for(let i=0;i<8;i++){
  const x=.286*Math.sin(i*pi/4),z=.286*Math.cos(i*pi/4)
  Y(x,1.514,z,.026,.01,steel)
  Y(x,1.54,z,.021,.046,ink,6)
 }
 Y(0,1.637,0,.029,.09,brass,6)
 Z(0,1.798,0,.126,.067,ink,64)
 Z(0,1.798,.037,.114,.016,white,64)
 put(new T.TorusGeometry(.118,.007,8,60),steel,[0,1.798,.045])
 for(let j=0;j<=20;j++){
  const a=-2.24+4.48*j/20
  box(.09*Math.sin(a),1.798+.09*Math.cos(a),.048,.006,j%5?.013:.026,.005,j>15?0xc73625:ink).rotation.z=-a
 }
 rod([0,1.798,.052],[-.04,1.867,.052],.006,0xd8462e,8)
 Z(0,1.798,.054,.012,.012,ink)
 // Half-shell cutaway. The front is a faint transparent slice, not a second wall.
 const lo=pi*.57,hi=tau-lo
 cone(.273,.934,.83,lo,hi,steel)
 cone(.272,.934,.83,-lo,lo,glass(0x7ac6e6,.085))
 cone(.265,.933,.812,lo,hi,0x55b6d2)
 for(const sign of [-1,1]){
  box(sign*.267,.934,-.059,.018,.829,.012,bright)
  box(sign*.257,.934,-.059,.009,.829,.012,gray)
 }
 for(const y of [.596,1.339]){
  cone(.285,y,.036,lo,hi,navy)
  cone(.29,y,.036,-lo,lo,glass(0x345b71,.15))
  torus(.277,y+.017,.0045,steel)
 }
 const point=(r,y,a)=>[r*Math.sin(a),y,r*Math.cos(a)]
 // Expose a narrow slot through the paper to the clean central core.
 const gap=.37,count=36,dy=.632
 for(let i=0;i<count;i++){
  const a=gap+(i+.5)*(tau-2*gap)/count
  for(const direction of [-1,1]){
   const p=V(...point(.185,.982,a)),q=V(...point(.123,.982,a+direction*.074))
   const pos=p.clone().lerp(q,.5)
   const pleat=box(pos.x,pos.y,pos.z,.009,dy,p.distanceTo(q),loaded?(direction>0?0xb7854e:0x8e6032):direction>0?0xf3dfa6:0xd5ad73)
   pleat.rotation.y=Math.atan2(p.x-q.x,p.z-q.z)
  }
  const [x,y,z]=point(.185,.982,a)
  Y(x,y,z,.006,dy,0xffefc9,8)
 }
 Y(0,.978,0,.096,.657,0x23acd2,40)
 Y(0,1.312,0,.196,.039,navy,48)
 Y(0,.651,0,.197,.031,navy,48)
 torus(.197,.64,.009,steel)
 torus(.197,1.303,.007,steel)
 cone(.25,.986,.686,-pi,pi,glass(0x34abe0,.085))
 // The visible blue line is the cross-section of the water inside the pipe.
 function flowPipe(points,r,color){
  const path=new T.CurvePath(),pts=points.map(p=>V(p[0],p[1],0))
  let last=pts[0]
  for(let i=1;i<pts.length-1;i++){
   const p=pts[i],prev=pts[i-1],next=pts[i+1]
   const bend=Math.min(.138,prev.distanceTo(p)*.39,next.distanceTo(p)*.39)
   const left=p.clone().addScaledVector(prev.clone().sub(p).normalize(),bend)
   const right=p.clone().addScaledVector(next.clone().sub(p).normalize(),bend)
   path.add(new T.LineCurve3(last,left));path.add(new T.QuadraticBezierCurve3(left,p,right))
   last=right
  }
  path.add(new T.LineCurve3(last,pts.at(-1)))
  const wall=new T.TubeGeometry(path,96,r,24,false)
  const pos=wall.attributes.position,index=wall.index.array,back=[]
  for(let i=0;i<index.length;i+=3){
   if(pos.getZ(index[i])+pos.getZ(index[i+1])+pos.getZ(index[i+2])<.018)back.push(index[i],index[i+1],index[i+2])
  }
  wall.setIndex(back);put(wall,color)
  const bore=new T.TubeGeometry(path,96,r*.765,24,false)
  // Cut away the incoming water too so the entrained chips stay visible.
  if(color===warm)bore.setIndex(back)
  put(bore,water)
  return path
 }
 const incoming=flowPipe([[1.055,1.089],[.19,1.089]],.067,warm)
 const clean=flowPipe([[0,1.19],[0,.585],[-.508,.585],[-.508,1.59],[-1.05,1.59]],.057,graphite)
 const coupling=(x,y,z,axis,r,c)=>{
  for(const [off,mult,w,col] of [[-.79,1.08,.35,steel],[.79,1.08,.35,steel],[0,1.25,1.23,silver],[0,1.27,.43,c]]){
   axis(x+(axis===X?off*r:0),y+(axis===Y?off*r:0),z,r*mult,r*w,col)
  }
 }
 coupling(.977,1.089,0,X,.067,warm)
 coupling(.293,1.089,0,X,.067,warm)
 coupling(-.292,.585,0,X,.057,sea)
 coupling(-.508,1.077,0,Y,.057,sea)
 coupling(-.979,1.59,0,X,.057,sea)
 // A dark accent at the bore rims retains the open pipe profile from an angle.
 for(const [x,y,r] of [[1.055,1.089,.067],[-1.05,1.59,.057]])
  put(new T.TorusGeometry(r,.005,8,30),navy,[x,y,0]).rotation.y=pi*.5
 const arrow=marker(),outline=new T.MeshBasicMaterial({color:0x00618e,side:T.DoubleSide})
 const face=new T.MeshBasicMaterial({color:0xf5ffff,side:T.DoubleSide})
 function arrows(path,n,z,rate,scale){
  for(let i=0;i<n;i++){
   const a=put(arrow,outline),b=put(arrow,face)
   anim.push(t=>{
    const u=(i/n+rate*t)%1, p=path.getPointAt(u),d=path.getTangentAt(u)
    const k=scale*Math.min(1,u*n*3,(1-u)*n*3)
    a.position.set(p.x,p.y,z);b.position.set(p.x-.001,p.y+.001,z+.005)
    a.rotation.z=b.rotation.z=Math.atan2(d.y,d.x)
    a.scale.setScalar(k*1.19);b.scale.setScalar(k)
   })
  }
 }
 arrows(incoming,3,.054,.59,.223)
 arrows(clean,9,.098,.226,.245)
 const piece=particles()
 let seed=72433
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // Once lodged, each chip stays on the dirty face of the cartridge.
 // Distribute the landing points over its upstream half with mild jitter.
 for(let i=0;i<(loaded?155:65);i++){
  const a=1.72-((i*7)%5)*.308-rand()*.085
  const y=.703+(Math.floor((i*5)%13)+rand()*.64)*.044
  const sz=.012+.011*rand()
  const target=V(...point(.194+sz*.46,y,a))
  const m=put(...piece(i))
  const phase=rand()*tau,offset=.028*Math.sin(phase),spin=rand()*6+3
  const origin=V(1.043,1.089+offset,.023)
  const duration=1.1+rand()*.42
  const delay=i>=65?-2:-.9+i/65*4.52
  const p=V(.25,origin.y,.032)
  const arch=V(...point(.249,.52*y+.48*origin.y,a*.67+.54))
  const bend=new T.QuadraticBezierCurve3(p,arch,target)
  anim.push(t=>{
   const u=clamp((t-delay)/duration),v=clamp((u-.55)/.45)
   m.visible=u>0
   const f=1-(1-v)*(1-v)
   if(u<=.55)m.position.copy(origin).lerp(p,u/.55)
   else bend.getPoint(f,m.position)
   const turn=phase+spin*(u<=.55?u:.55+.225*f)
   m.rotation.set(turn,.5*turn,phase-turn*.47)
   m.scale.set(sz*1.13,sz*.74,sz*.62).multiplyScalar(ease(u*17))
  })
 }
 return finish(view,labels)
}
