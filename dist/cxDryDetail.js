import * as T from './three.js'

// A longitudinal cutaway after bulk draining. Moisture and gas streaks are
// enlarged for visibility. Scene time is independent of any field drying time.
const pi=Math.PI,tau=2*pi
const smooth=t=>T.MathUtils.smoothstep(t,0,1)
const polar=(x,r,a)=>[x,-r*Math.cos(a),-r*Math.sin(a)]
export function dryDetail(s){
 const group=new T.Group(),view=[-.315,.685,1],ticks=[]
 const h=3.52,start=-.82,end=start+pi
 const labels=[['Dry gas',-2.45,.12,-.12],['Low point',.26,-.97,0],['Stainless pipe',2.4,-.09,-.99]]
 const dark=0x365467,steel=0xa4bbc7,bright=0xe4eef3,teal=0x008780
 const metals=new Map()
 function put(g,m,p=[0,0,0],parent=group){
  if(typeof m==='number'){
   if(!metals.has(m))metals.set(m,new T.MeshPhongMaterial({color:m,specular:0x526272,shininess:48,side:T.DoubleSide}))
   m=metals.get(m)
  }
  const o=new T.Mesh(g,m)
  o.position.set(...p)
  parent.add(o)
  return o
 }
 // Revolve the same ferrule and exposed-wall profile as the flush cutaway.
 function shell(profile,c,lo=start,hi=end){
  const geo=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),96,lo+pi/2,hi-lo)
  geo.rotateZ(-pi/2)
  const pts=geo.attributes.position,gloss=[]
  for(let i=0;i<pts.count;i++){
   const a=Math.atan2(-pts.getZ(i),-pts.getY(i))
   const g=.74+.16*Math.cos(3*a-.4)+.36*Math.pow(.5+.5*Math.cos(7*a+.6),6)
   gloss.push(g*.98,g,g*1.015)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(gloss,3))
  const o=put(geo,c)
  o.material=o.material.clone()
  o.material.vertexColors=true
  return o
 }
 for(const side of [-1,1]){
  const ring=(profile,c,lo=-pi,hi=pi)=>shell(profile.map(([x,r])=>[side*(h+x),r]),c,lo,hi)
  ring([[0,1],[.38,1],[.392,1.02],[.392,1.208],[.376,1.227],[.278,1.227],[.168,1.105],[0,1.105]],steel)
  ring([[.394,1.058],[.394,1.116]],dark)
  ring([[.395,1.07],[.395,1.088]],bright)
  ring([[0,1],[0,1.105]],bright,end,start+tau)
  ring([[.068,1.107],[.124,1.107]],teal)
  ring([[.012,1.108],[.02,1.108]],dark)
  // Storage covers slide over the ferrules only after the dry hold.
  // Keep the camera on the cutaway even while a cover is approaching.
  const covers=[
   ring([[.207,1.235],[.408,1.235],[.408,0],[.477,0],[.477,1.236],[.435,1.279],[.224,1.279],[.207,1.263],[.207,1.235]],0x078c80),
   ring([[.263,1.28],[.268,1.296],[.34,1.296],[.345,1.28]],dark),
   ring([[.27,1.299],[.284,1.299]],steel),
   ring([[.478,1.055],[.492,1.066],[.492,1.09],[.478,1.102]],0x50cbc4),
   ring([[.478,.753],[.49,.768],[.49,.791],[.478,.809]],0x00756b)
  ]
  for(const cap of covers)cap.userData.ignoreFit=true
  ticks.push(t=>{
   const opacity=smooth((t-9.4)/.24),gap=.237*(1-smooth((t-9.4)/.85))
   for(const cap of covers){
    cap.visible=opacity>0
    cap.position.x=side*gap
    cap.material.transparent=opacity<1
    cap.material.depthWrite=opacity===1
    cap.material.opacity=opacity
   }
  })
 }
 shell([[-h,1],[h,1]],0xb0c5d0)
 shell([[h,1.105],[-h,1.105]],steel)
 for(const a of [start,end]){
  for(const [r,w,c] of [[1.0525,.105,bright],[1.105,.012,dark],[1,.012,0x537d92]]){
   put(new T.BoxGeometry(2*h,w,.011),c,polar(0,r,a)).rotation.x=a
  }
 }

 // A shallow residual pool. Each cross-section ends exactly on the curved
 // bore. The trailing edge recedes first as moisture moves to the right.
 const nx=52,nz=16,geo=new T.PlaneGeometry(1,1,nx,nz)
 const pos=geo.attributes.position,colors=[]
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=j/nz,glint=.5+.5*Math.cos(13*u+.5)
  const c=new T.Color(0x0674bc).lerp(new T.Color(0x3ecbe5),.65*glint+.31*(1-u))
  if(j===0||j===nz)c.set(0x046993)
  if(j===3||j===nz-2)c.lerp(new T.Color(0xcdfbff),.68)
  colors.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const water=new T.MeshPhongMaterial({vertexColors:true,specular:0x6593ae,shininess:61,side:T.DoubleSide})
 const pool=put(geo,water)
 pool.frustumCulled=false
 function depth(u,t){
  const f=smooth((t-2.3)/5.4),ripple=smooth((t-2)/.8)
  return .173*(1-f)*Math.pow(Math.max(0,4*u*(1-u)),.6)*(1+.058*ripple*Math.sin(21*u-5*t))
 }
 ticks.push(t=>{
  const f=smooth((t-2.3)/5.4)
  pool.visible=f<.97
  if(!pool.visible)return
  const left=-2.33+5.46*f,right=2.04+1.31*f
  for(let i=0;i<=nx;i++){
   const u=i/nx,x=left+(right-left)*u,d=depth(u,t),width=Math.sqrt(2*d-d*d)
   for(let j=0;j<=nz;j++){
    const v=(2*j/nz-1)
    pos.setXYZ(j*(nx+1)+i,x,d-1+.003+.04*d*(1-v*v)*smooth((t-2)/.8)*Math.sin(26*u-7*t),width*v)
   }
  }
  pos.needsUpdate=true
  geo.computeVertexNormals()
  geo.computeBoundingBox()
 })
 const bead=new T.SphereGeometry(1,13,9),shine=new T.SphereGeometry(1,8,5)
 const azure=new T.MeshPhongMaterial({color:0x1088d3,specular:0x83c9eb,shininess:42})
 const sky=new T.MeshPhongMaterial({color:0x36afd9,specular:0x65c3ed,shininess:44})
 const white=new T.MeshBasicMaterial({color:0xf5ffff,side:T.DoubleSide})
 let seed=63445
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // These beads stay attached to the pipe. Gravity draws them toward the
 // bottom while the gas carries them downstream. No new beads enter the bore.
 for(let i=0;i<44;i++){
  const layer=i%4,col=Math.floor(i/4)
  const x0=-3.18+.6*col+.36*rand(),a0=.58+.41*layer+.25*rand()
  const r=(i%5===0?.114:.04)+.041*rand(),dx=Math.min(3.44-x0,.87+1.08*rand())
  const when=2.1+.38*(3.18+x0)+.68*rand(),duration=1.38+1.25*rand()
  const node=new T.Group()
  group.add(node)
  const b=put(bead,i%3?azure:sky,[0,0,0],node)
  b.scale.set(1,.71,.94)
  const sparkle=put(shine,white,[-.22,.657,.224],node)
  sparkle.scale.set(.286,.075,.142)
  ticks.push(t=>{
   const f=smooth((t-when)/duration),size=r*(1-smooth((f-.29)/.71))
   node.visible=size>.001
   if(!node.visible)return
   const a=a0*(1-.77*f)
   node.position.set(...polar(x0+dx*f,1-.066*size,a))
   node.rotation.x=a
   node.scale.set(size*(1+.65*Math.sin(pi*f)),size,size)
  })
 }

 // Gas flow is represented with open space between the arrows, leaving the
 // receding pool and the exposed metal visible behind it.
 const shape=new T.Shape()
 shape.moveTo(-.323,-.045)
 for(const [x,y] of [[.002,-.045],[-.016,-.145],[.213,0],[-.016,.145],[.002,.045],[-.323,.045]])shape.lineTo(x,y)
 const arrow=new T.ShapeGeometry(shape)
 const cyan=new T.MeshBasicMaterial({color:0x00b6c9,side:T.DoubleSide})
 const outline=new T.MeshBasicMaterial({color:0x086582,side:T.DoubleSide})
 const flow=t=>smooth((t-2)/.46)*(1-smooth((t-7.37)/.63))
 for(let i=0;i<5;i++){
  const node=new T.Group()
  node.rotation.x=-.59
  group.add(node)
  put(arrow,outline,[0,0,0],node).scale.set(1.21,1.33,1)
  put(arrow,white,[0,0,.012],node).scale.set(1.12,1.19,1)
  put(arrow,cyan,[0,0,.024],node)
  ticks.push(t=>{
   const u=(t*.28+i/5)%1,k=flow(t)*Math.min(1,u*16,(1-u)*16)
   node.visible=k>.001
   node.scale.setScalar(k)
   node.position.set(h*(2*u-1),.075,-.105)
  })
 }
 for(let i=0;i<44;i++){
  const streak=put(shine,i%3?white:cyan)
  const a=i%2===0?.65+rand()*.34:1.99+rand()*.22
  const r=.53+rand()*.28,speed=.35+rand()*.15,offset=rand(),length=.06+.147*rand()
  ticks.push(t=>{
   const u=(speed*t+offset)%1,k=flow(t)*Math.min(1,u*21,(1-u)*21)
   streak.visible=k>.001
   streak.position.set(...polar(h*(2*u-1),r,a+.04*Math.sin(4*t+offset*tau)))
   streak.scale.set(length*k,.012*k,.012*k)
  })
 }
 function update(t){for(const tick of ticks)tick(t)}
 update(0)
 return {group,labels,view,update}
}
