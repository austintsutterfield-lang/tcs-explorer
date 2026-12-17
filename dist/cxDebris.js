import * as T from './three.js'

// Cutaway of the flushing return. The loose solids and screen openings
// are exaggerated so the separation stays legible at phone size.
const pi=Math.PI,tau=2*pi
const V=(...a)=>new T.Vector3(...a)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const polar=(x,r,a)=>[x,-r*Math.cos(a),-r*Math.sin(a)]
const navy=0x223e50,bright=0xe4eef3,steel=0xa4bbc7,gray=0x728c9d,teal=0x008780
export function debris(s){
 const group=new T.Group(), view=[-.34,.43,1], anim=[],palette=new Map()
 const h=3.52,R=1,D=1.105,start=-.56,end=start+pi
 const labels=[['Pipe wall',-2.61,-.83,.27],['Flush water',-.65,0,0],['Return screen',1.48,.08,0]]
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
 function rod(a,b,r,c,n=8){
  const A=V(...a),B=V(...b),length=A.distanceTo(B)
  const m=put(new T.CylinderGeometry(r,r,length,n,1,true),c,A.clone().lerp(B,.5).toArray())
  m.quaternion.setFromUnitVectors(V(0,1,0),B.sub(A).normalize())
  return m
 }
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
 // A cutaway screen housing with two retaining bands. No area of the
 // filter is bypassed. The angled mesh spans the circular bore.
 for(const x of [.46,2.5]){
  profile([[x-.105,D],[x-.085,D+.075],[x+.085,D+.075],[x+.105,D]],steel)
  profile([[x-.044,D+.077],[x+.044,D+.077]],navy)
  for(const a of [start,end]){
   const seat=put(new T.BoxGeometry(.175,.064,.011),gray,polar(x,D+.035,a));seat.rotation.x=a
  }
 }
 const center=1.48,slope=.715,face=(y,z)=>[center+slope*z,y,z]
 const rim=[]
 for(let i=0;i<=96;i++){
  const a=i*tau/96
  rim.push(V(...face(.98*Math.cos(a),.98*Math.sin(a))))
 }
 put(new T.TubeGeometry(new T.CatmullRomCurve3(rim.slice(0,-1),true),96,.047,12,true),navy)
 const edge=rim.slice(0,-1).map(p=>p.clone().add(V(-.036,0,.021)))
 put(new T.TubeGeometry(new T.CatmullRomCurve3(edge,true),96,.023,10,true),bright)
 for(let k=-12;k<=12;k++){
  const u=k*.078,a=Math.sqrt(.97**2-u*u)
  rod(face(-a,u),face(a,u),.012,0x345164)
  rod(face(u,-a),face(u,a),.011,0x607e92)
 }
 // Inner water jacket, carriage streaks and a transparent section plane.
 const water=new T.MeshPhongMaterial({color:0x39bde0,specular:0x438b9a,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide})
 profile([[-h,R-.012],[h,R-.012]],water,start+.008,end-.008,false)
 const plane=put(new T.PlaneGeometry(2*h,1.99),new T.MeshBasicMaterial({color:0x43c2e8,transparent:true,opacity:.12,side:T.DoubleSide,depthWrite:false}))
 plane.rotation.x=start
 const blue=new T.MeshBasicMaterial({color:0x126f9b,side:T.DoubleSide})
 const snow=new T.MeshBasicMaterial({color:0xf2ffff,side:T.DoubleSide})
 const shape=new T.Shape()
 shape.moveTo(-.16,-.042)
 for(const [x,y] of [[.018,-.042],[.006,-.127],[.197,0],[.006,.127],[.018,.042],[-.16,.042]])shape.lineTo(x,y)
 const arrow=new T.ShapeGeometry(shape)
 let seed=16461
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // Flow follows the tube axis, with successive markers on both sides of the screen.
 for(const [a,b,n] of [[-h+.12,.83,4],[2.35,h-.1,2]]){
  for(let i=0;i<n;i++){
   const outline=put(arrow,blue),mark=put(arrow,snow)
   for(const m of [outline,mark])m.rotation.x=-.417
   anim.push(t=>{
    const f=(t*(n===4?4:12)/9+i/n)%1,x=a+(b-a)*f
    const k=Math.min(1,(b-a)*f*4,(b-a)*(1-f)*4)
    outline.position.set(x,.32,-.201)
    mark.position.set(x-.009,.331,.026-.201)
    outline.scale.setScalar(k*1.21)
    mark.scale.setScalar(k*.88)
   })
  }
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
 // Irregular dark chips, loose yellow flakes and a few curled swarf fragments.
 // Motion is deterministic, so replay and scrubbing follow the same trajectories.
 const chip=new T.IcosahedronGeometry(1),flake=new T.DodecahedronGeometry(1)
 const curl=[]
 for(let i=0;i<=20;i++){
  const a=i/20*2.35*pi
  curl.push(V(.66*Math.cos(a),.66*Math.sin(a),.6*(i/10-1)))
 }
 const shaving=new T.TubeGeometry(new T.CatmullRomCurve3(curl),22,.223,6)
 const pigments=[0x233342,0xb55215,0xf69016,0x583527,0x142b3c,0x6e3514,0xe57406]
 for(let i=0;i<79;i++){
  const radius=.768*Math.sqrt((i+.5)/79),angle=i*2.399963
  const y=radius*Math.sin(angle),z=radius*Math.cos(angle)
  const x0=-3.27+4.008*(.07+.85*rand())+.1*Math.cos(i)
  const a=-.215+1.985*rand(),sz=(i%8===0?.092:.046)+rand()*.055
  const p0=V(...polar(x0,R-sz*.71,a))
  const x1=center+z*slope-sz*1.16
  const spin=2.85+5.7*rand(),phase=rand()*tau
  const delay=.47+(x0+3.28)*.34+rand()*2.03
  const duration=.68+(x1-x0)*(.45+.15*rand())
  const m=put(i%8===0?shaving:i%3===0?flake:chip,pigments[i%pigments.length])
  const size=V(sz*1.12,sz*.76,sz*(i%8===0?.97:.62))
  anim.push(t=>{
   const f=clamp((t-delay)/duration)
   const lift=ease(f*2.1),u=f*f*(2-f)
   const tumble=Math.sin(pi*f),arc=phase+7.1*f
   const k=1-ease((t-8.39)/.29)+ease((t-8.68)/.32)
   // Blend between two points inside the bore, keeping the chip inside
   // the cylinder and upstream of the screen during the last few frames.
   const yp=p0.y+(y-p0.y)*lift+.14*Math.cos(arc)*tumble
   const zp=p0.z+(z-p0.z)*lift+.13*Math.sin(arc)*tumble
   const xp=x0+(x1-x0)*u
   const reset=t>=8.68
   m.position.set(reset?x0:Math.min(xp,center+slope*zp-sz*1.1),reset?p0.y:yp,reset?p0.z:zp)
   m.scale.copy(size).multiplyScalar(k)
   m.visible=k>.015
   const turn=reset?0:spin*f*(2-f)
   m.rotation.set(a+.4*turn,phase+turn,phase*.57+turn*.64)
  })
 }
 function update(t){
  const now=Math.min(8.999,Math.max(0,t))
  for(const step of anim)step(now)
 }
 update(0)
 return {group,view,labels,update}
}
