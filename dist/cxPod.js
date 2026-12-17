import * as T from './three.js'
import {build,supply,hot} from './model.js'
import {connections} from './cxConnections.js'
import {fillRig} from './cxFill.js'
import {skid} from './cxSkid.js'
import {hydroTech} from './cxTech.js'

// Reuse Equipment mode geometry. During commissioning flexible jumpers
// connect each pair of drops in the empty aisle in place of the IT racks.
let baseline
const V=(...args)=>new T.Vector3(...args)
const clamp=t=>Math.min(1,Math.max(0,t))
const up=V(0,1,0),steel=0xb5c6cf,ink=0x273f51,teal=0x008d86,brass=0xc89440
const S=[-5.98,4.6,-2.15],R=[-5.16,5.28,-2.15]
const endValve=[5.87,5.64,0]
const drainBT=[-2.81,.12,1.362],drainAS=[-.747,4.45,.982]
const smooth=t=>{const x=clamp(t);return x*x*(3-2*x)}
const branchName=n=>(n>4?'B':'A')+(1+(n-1)%4)
function orig(){
 if(!baseline){
  const {group}=build({commissioning:true})
  baseline=group.children.filter(o=>!['inside','interior'].includes(o.userData.layer)&&!/^train/.test(o.userData.id))
 }
 return baseline
}
export function pod(s){
 const group=new T.Group(),step=s.step,labels=[],ticks=[],paths=[]
 const primary=step===12&&s.primary,early=step<=9,flush=[3,4,5,6,8].includes(step)
 const focus=step===10||step===12
 const setup=s.lineup==='open',restore=s.lineup==='restore'
 const filling=step===11&&!s.lineup, hydro=(step===2||step===12)&&!s.lineup
 const active=s.branch?branchName(s.branch):''
 let view=primary?[.29,.325,1]:focus?[-.51,.30,1]:step===11||step===6?[-.18,.56,-1]:[-.55,.54,-1],focusBox=null
 if(step===2&&hydro)view=[.43,.53,1]
 if(s.lineup)view=[-.45,.42,-1]
 const materials=new Map()
 function mesh(geo,c,p){
  if(!materials.has(c))materials.set(c,new T.MeshPhongMaterial({color:c,shininess:36,specular:0x454c53}))
  const o=new T.Mesh(geo,materials.get(c))
  if(p)o.position.copy(p)
  group.add(o);return o
 }
 function collar(p,axis,r,length,c,n=20){
  const m=mesh(new T.CylinderGeometry(r,r,length,n),c,V(...p))
  m.quaternion.setFromUnitVectors(up,V(...axis).normalize())
  return m
 }
 // Flow markers ride the pipe surface in the direction of each path. No
 // velocity is shown in a closed leg, during a static test or on the tank.
 function mark(points,r,rate=1,mode='loop'){
  const pts=points.map(p=>p.isVector3?p:V(...p))
  if(rate<=0||(!flush&&mode!=='fill'))return
  const distances=[0]
  for(let j=1;j<pts.length;j++)distances.push(distances[j-1]+pts[j].distanceTo(pts[j-1]))
  const L=distances.at(-1)
  if(L<.16)return
  paths.push({pts,r,rate,mode,distances,L,count:Math.max(1,Math.round(L/(r>.10?.94:.68)))})
 }
 function line(points,r,c,rate=0,mode='loop'){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal')
  const count=Math.max(24,points.length*5)
  const m=mesh(new T.TubeGeometry(path,count,r,14,false),c)
  if(rate)mark(path.getSpacedPoints(count),r,rate,mode)
  return m
 }
 function fluid(m,progress){
  if(step!==6&&!filling&&step!==5)return
  const mat=m.material,base=mat.color.clone()
  const empty=new T.Color(0xbfcdd4),spent=new T.Color(0xb8803d),rinse=new T.Color(0x2e9ccd),pass=new T.Color(0x008e81)
  // Stagger visible zones to illustrate displacement, not a transient solver.
  ticks.push(t=>{
   if(step===11)mat.color.copy(empty).lerp(base,clamp((t-progress*4.6)*1.8))
   else if(step===5)mat.color.copy(base).lerp(spent,clamp((t-progress*2.5)*1.7))
   else{
    mat.color.copy(spent).lerp(empty,clamp(t-3*progress))
     .lerp(rinse,clamp((t-4-progress*1.2)*2.5))
     .lerp(empty,clamp((t-6.55-progress)*2.5))
     .lerp(rinse,clamp((t-8-progress*1.35)*2.7))
     .lerp(pass,clamp((t-9.8-progress*1.65)*2))
   }
  })
 }
 // Hold the position indicators inside the defined test section. Drains,
 // expansion branch and external test boundary have independent states.
 const gate=(t,i)=>setup?smooth((t-.28*i)/.95):1
 const bypass=t=>setup?smooth((t-2.6)/1.3):restore?1-smooth((t-2.2)/1.6):1
 const sea=new T.Color(0x04ac93),amber=new T.Color(0xf89a32),auto=new T.Color(0x3778c0)
 const joint=connections(s)
 group.add(joint.group);ticks.push(joint.update)
 for(const src of orig()){
  const {id,route}=src.userData
  if(!primary&&id.startsWith('facility'))continue
  if(focus&&!/^(cdu|facility|vent-|exp|buffer|supply|return|air|bypass|drain)/.test(id))continue
  const o=new T.Mesh(src.geometry,src.material.clone())
  o.position.copy(src.position);o.quaternion.copy(src.quaternion);o.scale.copy(src.scale)
  o.userData.shared=true
  group.add(o)
  const rack=/^(branch|ev|shut|rshut)[AB]/.test(id)
  const closed=!!active&&rack&&id.slice(-2)!==active
  if(closed||(primary&&!/^(facility|cdu[AB])/.test(id))){
    if(!o.material.map)o.material.color.lerp(new T.Color(0xa5b7c1),.86)
  }
  const {layer}=src.userData
  if(layer==='drainHandle'){
   const port=id==='drain'?drainBT:drainAS
   const pivot=V(port[0],port[1]+.34,port[2]-.217)
   ticks.push(t=>{
    const use=step===6?(t<4||t>=6.55&&t<8):id==='drain'&&hydro&&!primary
    o.rotation.y=use?-Math.PI/2:0
    o.position.copy(pivot).applyQuaternion(o.quaternion).negate().add(pivot)
   })
  }
  if(layer==='aligned'){
   const pivot=src.geometry.boundingSphere.center
   const i=(id.at(-2)==='B'?4:0)+Number(id.at(-1))-1
   ticks.push(t=>{
    const f=closed?0:gate(t,i)
    o.rotation.z=(1-f)*Math.sign(pivot.z)*Math.PI/2
    o.position.copy(pivot).applyQuaternion(o.quaternion).negate().add(pivot)
    o.material.color.lerpColors(amber,sea,f)
   })
  }
  if(id==='bypass'){
   if(layer==='pointer'){
    const spindle=src.geometry.boundingSphere.center
    ticks.push(t=>{
     o.rotation.y=bypass(t)*Math.PI/2
     o.position.copy(spindle).applyQuaternion(o.quaternion).negate().add(spindle)
    })
   }
   if(layer.startsWith('lamp'))ticks.push(t=>o.material.color.lerpColors(src.userData.original,sea,clamp(bypass(t)*7-Number(layer.slice(4)))))
   if(route&&!primary){
    // The original bypass stays installed. The path through it carries
    // flow as well as the eight temporary distribution jumpers.
    o.material.color.copy(sea)
    if(s.lineup)ticks.push(t=>o.material.color.lerpColors(restore?auto:amber,sea,bypass(t)))
    fluid(o,.55)
    mark(route.path,route.r,Math.sqrt(s.flow.endRate/148))
   }
   continue
  }
  if(!route||closed||primary)continue
  const {path,r,c}=route
  const key=id.slice(-2)
  const frac=rack?.33+.064*Number(key[1]):id==='cdusupply'?.05:id==='supply'?.22:id==='return'?.73:.94
  fluid(o,frac)
  if(!flush)continue
  if(id==='cdusupply'||id==='cdureturn'){
   // Header flow starts on the negative-Z side at the temporary hoses.
   // The leg beyond the main junction always carries only CDU A flow.
   if(Math.abs(path[0].z-path.at(-1).z)>.5){
    const a=path[0].z,b=path.at(-1).z
    const order=c===supply?a<b:a>b
    mark(order?path:[...path].reverse(),r,.8)
   }else mark(path,r,.85)
  }else if(rack){
   mark(path,r,Math.max(.28,Math.sqrt((s.flow.rates[(key[0]==='A'?0:4)+Number(key[1])-1])/160)))
  }else mark(path,r,Math.max(.25,Math.sqrt(s.flow.headerRate/650)))
 }
 // Two temporary bypasses above the disconnected CDU roof nozzles.
 if(early)for(const path of joint.uPaths){
   const [x,y,z]=path[0],last=path.at(-1)
   mark([[x,S[1],z],[x,y,z],...path.slice(1),[last[0],R[1],z]],.119,Math.sqrt(s.flow.cduRate/335))
 }
 if(!focus){
  // The flexible U hangs from both ferrules, widening under its own
  // weight and rounding off with a continuous bend at the low point.
  for(let i=0;i<8;i++){
   const x=.62+i%4*1.2,d=i<4?1:-1,z=d*1.98
   const open=!active||branchName(i+1)===active
   const p=[]
   for(const [u,h,dz] of [[-.266,2.675,0],[-.266,2.47,0],[-.31,2.16,.04],[-.367,1.81,.088]])p.push([x+u,h,z+d*dz])
   for(let j=0;j<=10;j++){
    const a=Math.PI*j/10
    p.push([x-.385*Math.cos(a),1.535-.385*Math.sin(a),z+d*(.111+.015*Math.sin(a))])
   }
   for(const [u,h,dz] of [[.367,1.81,.088],[.31,2.16,.04],[.266,2.47,0],[.266,2.675,0]])p.push([x+u,h,z+d*dz])
   const hose=line(p,.058,open?teal:0x9badb6,open?Math.sqrt(s.flow.rates[i]/155):0)
   if(open)fluid(hose,.48)
   if(s.lineup){
    hose.material=hose.material.clone()
    ticks.push(t=>hose.material.color.lerpColors(amber,sea,gate(t,i)).lerp(auto,restore?smooth((t-.23*i)/1.1):0))
   }
   for(const u of [-.266,.266]){
    collar([x+u,2.591,z],[0,1,0],.078,.111,steel,12)
    collar([x+u,2.491,z],[0,1,0],.072,.094,ink)
    collar([x+u,2.499,z],[0,1,0],.074,.021,u<0?supply:hot)
   }
   if(s.lineup){
    const lamps=[]
    for(const u of [-.266,.266]){
     const face=z+d*.333
     // Large position bars follow the shafts directly behind them.
     const flag=mesh(new T.BoxGeometry(.085,.34,.05),teal,V(x+u,3.59,face))
     flag.material=flag.material.clone()
     lamps.push(flag)
    }
    const ev=mesh(new T.BoxGeometry(.244,.13,.03),teal,V(x+.266,3.104,z+d*.368))
    ev.material=ev.material.clone()
    ticks.push(t=>{
     const f=gate(t,i)
     for(const flag of lamps){
      flag.rotation.z=d*(1-f)*Math.PI/2
      flag.material.color.lerpColors(amber,sea,f)
     }
     ev.material.color.lerpColors(amber,sea,f).lerp(auto,restore?smooth((t-.23*i)/1.1):0)
    })
   }
  }
  if(s.lineup){
   const handle=mesh(new T.BoxGeometry(.095,.06,.51),teal,V(5.79,5.891,0))
   handle.material=handle.material.clone()
   ticks.push(t=>{
    const f=bypass(t)
    handle.rotation.y=(1-f)*Math.PI/2
    handle.material.color.lerpColors(restore?auto:amber,sea,f)
   })
   labels.push(['Isolation valves',1.554,3.59,-2.3],['Energy valve',4.486,3.10,-2.35],['End bypass',...endValve])
  }
 }
 // The ET branch stays identifiable on the opposite collector end.
 if(step!==10&&!primary){
  collar([-5.16,4.15,3.76],[0,1,0],.099,.2,brass)
  const flag=mesh(new T.BoxGeometry(.38,.06,.085),0x244859,V(-5.16,4.15,3.89))
  if(restore)ticks.push(t=>flag.rotation.z=smooth(t/1.2)*Math.PI/2)
 }
 function endPort(P,c){
   const [x,y,z]=P
   collar([x,y,z-.095],[0,0,1],.105,.2,c)
   collar([x,y,z-.21],[0,0,1],.133,.068,steel)
   collar([x,y,z-.269],[0,0,1],.104,.06,ink)
   return [x,y,z-.29]
 }
 if(flush||filling){
  const rig=filling?fillRig(s):skid(s)
  const rigX=filling?-4.71:-3.75
  rig.group.position.set(rigX,0,-5.1);rig.group.rotation.y=Math.PI;group.add(rig.group)
  ticks.push(rig.update)
  const world=([x,y,z])=>[rigX-x,y,-5.1-z]
  const addRun=(P,port,c,feed)=>{
   const a=world(port),b=endPort(P,c),x=P[0]
   const p=[a,[a[0]-.27,a[1],a[2]],[x-(filling?1.15:.35),1.43,a[2]+.17],[x-(filling?1.15:.29),2.48,-4.12],[x-(filling?.45:0),3.48,-3.55],[x,b[1]-.17,-3.07],[x,b[1],-2.74],b]
   line(feed?p:p.reverse(),filling?.05:.087,c,.88,filling?'fill':'loop')
   collar([a[0]-.037,a[1],a[2]],[1,0,0],filling?.065:.107,.13,steel)
  }
  addRun(S,rig.supply,supply,true)
  if(!filling)addRun(R,rig.returnPort,hot,false)
  if(step===6){
   const w=world(rig.waste)
   // DV-01 and DV-02 discharge into separate recovery lines. They meet
   // at a common fitting immediately above the waste receiver.
   const manifold=[w[0],1.921,w[2]]
   const waste=0x9b6537
   collar(manifold,[1,0,0],.078,.49,steel)
   collar([w[0],1.786,w[2]],[0,1,0],.072,.305,ink)
   const outlet=(port,axis)=>collar(port,axis,.062,.106,steel,12)
   outlet(drainBT,[0,1,0]);outlet(drainAS,[0,1,0])
   line([drainBT,[-2.81,.064,1.47],[-2.44,.062,1.58],[-1.55,.062,1.41],[-1.44,.062,-.1],[-1.37,.062,-2.82],[-1.56,.096,-3.58],[-1.68,.81,-4.1],[-1.65,1.79,-4.52],[-1.49,1.921,w[2]],[w[0]-.214,1.921,w[2]]],.047,waste,.82,'drain')
   line([drainAS,[-.747,4.24,.98],[-.56,3.56,.42],[-.414,2.7,-.65],[-.272,1.28,-1.61],[-.154,.33,-2.08],[.168,.105,-3.01],[.038,.29,-3.99],[-.021,1.72,-4.56],[-.328,1.921,w[2]],[w[0]+.214,1.921,w[2]]],.047,waste,.82,'drain')
   labels.push(['Drain hoses',-.414,2.7,-.65],['Recovery tote',...w],['Chemical feed',...world(rig.dose)])
  }else if(filling){
   labels.push(['PG25 tote',...world(rig.tote)],['Fill pump',...world(rig.pump)],['High vents',5.3,5.77,.42])
   const geo=new T.SphereGeometry(.067,12,8)
   for(const [x,h,z] of [[5.3,5.84,.42],[5.3,5.16,-.42],[-.747,6.38,.42],[-5.16,5.84,-2.02]]){
    for(let i=0;i<4;i++){
     const puff=mesh(geo,0x3caacb)
     ticks.push(t=>{
      const f=(t*.78+i/4)%1
      puff.visible=t>.65&&t<5.45
      puff.position.set(x+.085*Math.sin(8*f),h+.8*f,z)
      puff.scale.setScalar(1.08-f)
     })
    }
   }
   if(s.fault){
    for(let j=0;j<7;j++){
     const air=mesh(geo,0xe78726,V(4.3+j*.115,5.402,.42))
     ticks.push(t=>{air.visible=t>3;air.scale.setScalar(.94+.21*Math.sin(t*3+j))})
    }
    labels[2]=['Trapped air',4.65,5.41,.42]
   }
  }else if(step===3){
   labels.push([s.dosing?'Metering pump':s.sample?'Sample tap':'Flush skid',...world(s.dosing?rig.dose:s.sample?[1.377,.5,.67]:[0,1,0])],['Supply port',...S],['Return port',...R])
  }else if(step===5)labels.push(['Chemical feed',...world(rig.dose)],['Supply',-2,4.6,-.42],['Return',2.55,5.28,.42])
  else{
   const idx=s.branch||8
   labels.push([step===8?'Return filter':'Flush skid',...world(step===8?[.95,1.47,-.3]:[0,1,0])],['Branch '+branchName(idx),.62+(idx-1)%4*1.2,1.15,idx>4?-2.106:2.106],['End bypass',...endValve])
  }
 }
 if(hydro){
  const cart=hydroTech(s)
  const pos=primary?[-8.20,0,4.95]:[-.27,0,3.25]
  cart.group.position.set(...pos);group.add(cart.group)
  ticks.push(cart.update)
  const at=([x,y,z])=>[x+pos[0],y,z+pos[2]]
  const a=at(cart.port),b=primary?joint.primaryPort:drainBT
  if(!primary)collar(b,[0,1,0],.063,.089,steel,12)
  line(primary?[a,[a[0]+.32,a[1],a[2]],[-6.59,1.38,4.06],[-6.71,2.46,3.76],b]:
    [a,[a[0]+.19,a[1],a[2]],[.939,.68,3.103],[.884,.218,2.855],[.56,.058,2.505],[-.061,.056,2.201],[-1.132,.052,1.943],[-1.96,.052,1.83],[-2.666,.052,1.68],[-2.81,.055,1.478],b],.039,ink)
  if(step===2)labels.push(['Hydro pump',...at(cart.gauge)],['Drain port',...drainBT],['CDU bypass',-5.57,3.38,1.82])
  else{
   if(primary)labels.push(...joint.labels.slice(0,2),['Test pump',...at(cart.gauge)])
   else labels.push(['Drain port',...drainBT],['Supply spool',-5.98,3.48,1.82],['Return spool',-5.16,3.48,1.82])
  }
  if(s.fault){
   const q=step===2?({clamp:[-4.76,4.48,-.43],weld:[-3.75,4.48,-.43],gasket:[5.54,4.47,-.42]})[s.leak]:primary?joint.joint:[joint.joint[0],joint.joint[1],Math.abs(joint.joint[2])]
   labels[labels.length-1]=[s.phase==='repair'?'Repair point':s.phase==='retest'?'Retested joint':'Leak',...q]
   const geo=new T.SphereGeometry(.063,10,7)
   for(let j=0;j<5;j++){
    const drip=mesh(geo,0x0274d4)
    ticks.push(t=>{
     drip.visible=t>=4&&s.phase==='test'
     const f=(t*1.12+j/5)%1;drip.position.set(q[0],q[1]-1.55*f*f,q[2])
     drip.scale.set(.74,1.3+f,.74)
    })
   }
  }
 }
 if(step===10)labels.push(...joint.labels)
 if(focus){
  // Keep the connecting pipework in context while framing the CDU bay.
  focusBox=primary?[[-8.95,0,-2.95],[-4.66,5.94,5.4]]:[[-6.89,0,step===10?-3.1:-4.75],[-4.1,5.82,3.2]]
  if(step===12&&!primary){view=[.32,.34,1];focusBox=[[-6.97,0,-2.93],[1.24,5.96,4.6]]}
 }
 // Compact instanced directional collars. Their direction comes from the
 // oriented source path, including the return hose and both manifolds.
 if(paths.length){
  const arrows=new T.InstancedMesh(new T.CylinderGeometry(.86,1.26,1,12),new T.MeshBasicMaterial({color:0xf9ffff}),paths.reduce((n,p)=>n+p.count,0))
  arrows.frustumCulled=false;arrows.userData.ignoreFit=true;group.add(arrows)
  const cursor=new T.Object3D(),delta=V()
  ticks.push(t=>{
   let k=0
   const draining=step===6&&(t<4||t>=6.55&&t<8)
   for(const p of paths){
    const {pts,r,rate,mode,distances,L,count}=p
    const moving=mode==='drain'?draining:mode==='fill'?t<5.2:step!==6||t>=4.8&&t<6.55||t>=9.8
    if(!moving)continue
    for(let j=0;j<count;j++){
     const d=((t*rate+j*L/count)%L)
     let i=1
     while(i<distances.length-1&&distances[i]<d)i++
     const u=(d-distances[i-1])/(distances[i]-distances[i-1]||1)
     cursor.position.lerpVectors(pts[i-1],pts[i],u)
     cursor.quaternion.setFromUnitVectors(up,delta.subVectors(pts[i],pts[i-1]).normalize())
     cursor.scale.set(r,r*1.6,r);cursor.updateMatrix()
     arrows.setMatrixAt(k++,cursor.matrix)
    }
   }
   arrows.count=k;arrows.instanceMatrix.needsUpdate=true
  })
 }
 return {group,view,labels,focusBox,update(t){for(const tick of ticks)tick(t)}}
}
