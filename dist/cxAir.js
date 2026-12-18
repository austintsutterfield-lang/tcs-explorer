import * as T from './three.js'
import {chevronGeometry} from './cxArrows.js'

// Longitudinal section through an overhead offset. The air/water interface
// stays nearly level through both elbows. Heights and timing are illustrative.
export function airRisk(s){
 const group=new T.Group(),view=[.23,.21,1],fault=!!s.fault
 const pi=Math.PI,tau=2*pi,r=.684,R=1.16,h=1.44,x=h+R,y=.23,leg=1.45
 const crown=y+R,arc=pi*R/2,turn=leg+arc,total=turn*2+2*h
 const clamp=t=>Math.min(1,Math.max(0,t)),smooth=t=>T.MathUtils.smoothstep(t,0,1)
 const V=(...p)=>new T.Vector3(...p),mats=new Map(),ticks=[]
 const bright=0xe4eef3,steel=0xa4bbc7,dark=0x365467,teal=0x008780
 function add(g,c,u=0,v=0,w=0,p=group){
  if(typeof c==='number'){
   if(!mats.has(c))mats.set(c,new T.MeshPhongMaterial({color:c,specular:0x576779,shininess:39,side:T.DoubleSide}))
   c=mats.get(c)
  }
  const o=new T.Mesh(g,c)
  o.position.set(u,v,w);p.add(o);return o
 }
 // Arc-length parameterization, with positive normal toward the crown.
 function frame(d){
  const side=d<total/2?-1:1,u=Math.min(d,total-d)
  if(u<leg)return [side*x,y-leg+u,-side*pi/2]
  if(u>=turn)return [d-total/2,crown,0]
  const a=(turn-u)/R
  return [side*(h+R*Math.sin(a)),y+R*Math.cos(a),-side*a]
 }
 const at=([a,b,angle],n,z)=>[a-Math.sin(angle)*n,b+Math.cos(angle)*n,z]
 const N=126,frames=Array.from({length:N+1},(_,i)=>frame(i*total/N))
 function strip(num,position,color,lit=false){
  const geo=new T.PlaneGeometry(1,1,N,num),pos=geo.attributes.position,colors=[]
  for(let j=0;j<=num;j++)for(let i=0;i<=N;i++){
   pos.setXYZ(j*(N+1)+i,...position(frames[i],j/num))
   colors.push(...color(j/num).toArray())
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const options={side:T.DoubleSide,vertexColors:true}
  const o=add(geo,lit?new T.MeshPhongMaterial({...options,specular:0x798997,shininess:48}):new T.MeshBasicMaterial(options))
  return o
 }
 // Closed back of the pipe and polished metal faces along the cut.
 strip(30,(f,u)=>at(f,(r+.092)*Math.cos(pi*u),-(r+.092)*Math.sin(pi*u)),
  u=>new T.Color(steel).multiplyScalar(.67+.51*Math.sin(3*pi*u)**2),true)
 for(const sign of [-1,1]){
  strip(6,(f,u)=>at(f,sign*(r+.092*u),.021),
   u=>new T.Color(u===0?dark:u===1?0x718a98:u<.5?bright:steel))
  // Rolled lip, matching ferrule and identification band at both ends.
  function collar(rows,color){
   const g=new T.LatheGeometry(rows.map(([dy,radius])=>new T.Vector2(radius,y-leg+dy)),56)
   add(g,color,sign*x)
  }
  collar([[.006,r],[.006,r+.092],[-.136,r+.092],[-.212,r+.195],[-.291,r+.195],[-.309,r+.18],[-.309,r],[-.17,r],[.006,r]],steel)
  collar([[-.215,r+.2],[-.24,r+.2]],bright)
  collar([[-.029,r+.095],[-.087,r+.095]],teal)
  collar([[-.113,r+.095],[-.128,r+.095]],dark)
 }
 // High-point vent with hex unions and an air outlet.
 function fitting(d,bottom,top,c,sides=36,end=d){
  return add(new T.CylinderGeometry(end,d,top-bottom,sides),c,0,crown+r+(bottom+top)/2)
 }
 fitting(.225,.065,.155,steel)
 fitting(.18,.155,.254,dark,6)
 fitting(.115,.254,.35,0xd2a155)
 fitting(.185,.337,.42,0xe0b56c,6)
 fitting(.227,.42,.507,steel,36,.306)
 fitting(.31,.506,.894,steel)
 fitting(.314,.545,.594,teal)
 fitting(.318,.851,.92,dark)
 fitting(.305,.919,.98,bright,36,.239)
 fitting(.104,.98,1.052,0xd2a155)
 fitting(.13,1.05,1.143,dark,16)
 const colors=[0x06527e,0x058abf,0x18aacf,0x058fbe,0x067fae,0x0a91ba,0x31c7dd,0x077da9]
 const wet=strip(colors.length-1,(f,u)=>at(f,r*(2*u-1),.026),u=>new T.Color(colors[Math.round(u*(colors.length-1))]))
 const nominal=f=>clamp(.5+(crown-.18-f[1])/(2*r*Math.max(.001,Math.cos(f[2]))))
 function fill(f,t){
  if(!fault)return 1
  const a=t*tau/6.8,u=f[0]
  const wave=.023*Math.sin(u*5-a*4)+.019*Math.sin(u*3+a*3)+.012*Math.sin(u*8-a*6)
  return clamp(.5+(crown-.18+wave-f[1])/(2*r*Math.max(.001,Math.cos(f[2]))))
 }
 if(fault){
  // The dry side is fixed behind the moving liquid face. The bright
  // meniscus follows the same surface as the top row of liquid vertices.
  strip(12,(f,u)=>at(f,r*(2*u-1),.01),u=>new T.Color(0xfeefcf).lerp(new T.Color(0xdb9440),u*u*.86))
  const edge=strip(1,(f,u)=>at(f,r*(2*u-1),.034),u=>new T.Color(u?0xfffaf1:0xbefcff))
  for(const [o,num,edgeOnly] of [[wet,colors.length-1,false],[edge,1,true]]){
   const pos=o.geometry.attributes.position
   pos.setUsage(T.DynamicDrawUsage)
   ticks.push(t=>{
    for(let i=0;i<=N;i++){
     const f=frames[i],level=fill(f,t)
     for(let j=0;j<=num;j++){
      const n=edgeOnly?r*(2*level-1)-(1-j)*.044*smooth((1-level)*20):r*(2*j/num*level-1)
      pos.setXYZ(j*(N+1)+i,...at(f,n,edgeOnly?.034:.026))
     }
    }
    pos.needsUpdate=true
   })
  }
 }
 const white=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
 const chevron=chevronGeometry(1)
 // Shorter spacing in the legs and a faster stream beneath the pocket
 // illustrate local acceleration, even as total branch flow is reduced.
 const time=[0]
 for(let i=1;i<=N;i++)time.push(time[i-1]+(fault?nominal(frames[i]):1))
 function travel(u){
  const k=u*time[N]
  let i=1
  while(i<N&&time[i]<k)i++
  return (i-1+(k-time[i-1])/(time[i]-time[i-1]))*total/N
 }
 const lanes=fault?[.31,.69]:[.23,.5,.77],count=fault?8:10
 lanes.forEach((lane,j)=>{
  for(let i=0;i<count;i++){
   const point=add(chevron,white)
   ticks.push(t=>{
    const u=(t/6.8*(fault?1:2)+(i+.35*j)/count)%1
    const d=travel(u),f=frame(d),depth=fill(f,t)
    const p=(f)=>at(f,r*(2*lane*fill(f,t)-1),.051)
    const a=p(frame(d-.038)),b=p(frame(d+.038))
    point.position.set(...p(f))
    point.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0])
    point.scale.setScalar(.128*(.37+.63*depth)*smooth(Math.min(u,1-u)*42))
   })
  }
 })
 // Small entrained bubbles rise along the upstream bend and merge into
 // the pocket. A glint on each bubble distinguishes air from debris.
 if(fault){
  const bead=new T.SphereGeometry(1,14,10),air=new T.MeshPhongMaterial({color:0xb2f0fb,specular:0xcfffff,shininess:22})
  for(let i=0;i<22;i++){
   const f=(i*.61803)%1,d0=(i*.514187)%1,sz=.025+.051*((i*.374193)%1)
   const node=new T.Group()
   group.add(node)
   add(bead,air,0,0,0,node)
   add(bead,white,-.27,.37,.84,node).scale.set(.31,.19,.16)
   ticks.push(t=>{
    const u=(t/6.8*(i%2?3:4)+f)%1,d=u*(turn+.17+d0*1.52),q=frame(d)
    const lane=.15+.72*d0+.053*Math.sin(4*pi*u+i)
    const n=r*(2*fill(q,t)*(lane+(1-lane)*smooth((u-.58)/.42))-1)
    node.position.set(...at(q,n,.081))
    const scale=sz*smooth(u*12)*smooth((1-u)*21)
    node.scale.set(scale,scale*(1+.14*Math.sin(12*u)),scale)
   })
  }
 }
 const labels=[['Branch inlet',-x,-.56,.07],[fault?'Trapped air':'Vented high point',0,crown+.27,.06],[fault?'Restricted flow':'Coolant outlet',x,-.56,.07]]
 function update(t){for(const move of ticks)move(t)}
 update(0)
 return {group,labels,view,update}
}
