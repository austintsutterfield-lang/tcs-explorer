import * as T from './three.js'
import {build,supply,hot} from './model.js'
import {connections} from './cxConnections.js'
import {skid} from './cxSkid.js'
import {hydroTech} from './cxTech.js'

// Same geometry and component IDs as Equipment mode. The only change to the
// base model is termination of the rack drops above the protected IT ports.
let baseline
const V=(...args)=>new T.Vector3(...args)
const clamp=t=>Math.min(1,Math.max(0,t))
const up=V(0,1,0),steel=0xb5c6cf,ink=0x273f51,teal=0x008d86,brass=0xc89440
const S=[-5.98,4.6,-2.15],R=[-5.16,5.28,-2.15]
const farLoop=[[5.54,4.6,-.42],[5.98,4.6,-.42],[6.15,4.68,-.32],[6.25,4.94,0],[6.15,5.2,.32],[5.98,5.28,.42],[5.54,5.28,.42]]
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
 const active=s.branch?branchName(s.branch):''
 let view=primary?[.29,.325,1]:focus?[-.51,.30,1]:step===11||step===6?[-.18,.56,-1]:[-.55,.54,-1],focusBox=null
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
  if(step!==6&&step!==11&&step!==5)return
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
 const joint=connections(s)
 group.add(joint.group);ticks.push(joint.update)
 for(const src of orig()){
  const {id,route}=src.userData
  if(early&&id==='bypass')continue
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
  if(!route||closed||primary)continue
  const {path,r,c,mode}=route
  if(mode==='bypass')continue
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
  // Lead the branch jumpers out over the aisle. They never enter IT cabinets.
  for(let i=0;i<8;i++){
   const x=.62+i%4*1.2,d=i<4?1:-1,z=d*1.98
   const open=!active||branchName(i+1)===active
   const p=[[x-.266,2.675,z],[x-.266,2.63,z+d*.12],[x-.266,2.64,z+d*.67],[x-.205,2.64,z+d*.84],[x,2.64,z+d*.926],[x+.205,2.64,z+d*.84],[x+.266,2.64,z+d*.67],[x+.266,2.63,z+d*.12],[x+.266,2.675,z]]
   const hose=line(p,.058,open?teal:0x9badb6,open?Math.sqrt(s.flow.rates[i]/155):0)
   if(open)fluid(hose,.48)
  }
  if(early){
   const loop=line(farLoop,.143,teal,Math.sqrt(s.flow.endRate/148))
   fluid(loop,.5)
   for(const [x,y,z] of [farLoop[0],farLoop.at(-1)]){
    collar([x,y,z],[1,0,0],.174,.12,ink)
    for(const offset of [-.062,.062])collar([x+offset,y,z],[1,0,0],.183,.027,steel)
   }
  }
 }
 // The ET branch stays identifiable on the opposite collector end.
 if(step!==10&&!primary){
  collar([-5.16,4.15,3.76],[0,1,0],.099,.2,brass)
  const flag=mesh(new T.BoxGeometry(.38,.06,.085),0x244859,V(-5.16,4.15,3.89))
  if(step===11)flag.rotation.z=Math.PI/2
 }
 function endPort(P,c){
   const [x,y,z]=P
   collar([x,y,z-.095],[0,0,1],.105,.2,c)
   collar([x,y,z-.21],[0,0,1],.133,.068,steel)
   collar([x,y,z-.269],[0,0,1],.104,.06,ink)
   return [x,y,z-.29]
 }
 if(flush||step===11){
  const rig=skid(s)
  rig.group.position.set(-3.75,0,-5.1);rig.group.rotation.y=Math.PI;group.add(rig.group)
  ticks.push(rig.update)
  const world=([x,y,z])=>[-3.75-x,y,-5.1-z]
  const addRun=(P,port,c,feed)=>{
   const a=world(port),b=endPort(P,c),x=P[0]
   const p=[a,[a[0]-.27,a[1],a[2]],[x-.35,1.43,a[2]+.17],[x-.29,2.48,-4.12],[x,3.48,-3.55],[x,b[1]-.17,-3.07],[x,b[1],-2.74],b]
   line(feed?p:p.reverse(),.087,c,step===11&&!feed?0:.88,step===11?'fill':'loop')
   collar([a[0]-.037,a[1],a[2]],[1,0,0],.107,.13,steel)
  }
  addRun(S,rig.supply,supply,true)
  addRun(R,rig.returnPort,hot,false)
  if(step===6){
   const w=world(rig.waste)
   // Dedicated recovery route starts at the original BT low-point drain.
   line([[-2.81,.12,1.362],[-2.81,.065,1.49],[-2.02,.063,1.41],[-1.35,.062,1.21],[-1.22,.062,-.1],[-1.18,.062,-2.33],[.01,.062,-3.4],[.08,.28,-4.4],[.08,1.65,-4.72],[w[0]+.39,1.95,w[2]],[w[0],1.83,w[2]],w],.055,0x9b6537,.82,'drain')
   labels.push(['Drain hose',-1.2,.065,-1.5],['Recovery tote',...w],['Chemical feed',...world(rig.dose)])
  }else if(step===11){
   labels.push(['Fill pump',...world([.04,.52,.5])],['High vents',5.3,5.77,.42],['Expansion tank',-3.52,.83,3.76])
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
    labels[1]=['Trapped air',4.65,5.41,.42]
   }
  }else if(step===3){
   labels.push([s.dosing?'Metering pump':s.sample?'Sample tap':'Flush skid',...world(s.dosing?rig.dose:s.sample?[1.377,.5,.67]:[0,1,0])],['Supply port',...S],['Return port',...R])
  }else if(step===5)labels.push(['Chemical feed',...world(rig.dose)],['Supply',-2,4.6,-.42],['Return',2.55,5.28,.42])
  else{
   const idx=s.branch||8
   labels.push([step===8?'Return filter':'Flush skid',...world(step===8?[.95,1.47,-.3]:[0,1,0])],['Branch '+branchName(idx),.62+(idx-1)%4*1.2,2.64,idx>4?-2.9:2.9],['End loop',6.25,4.94,0])
  }
 }
 if(step===2||step===12){
  const cart=hydroTech(s)
  const pos=primary?[-8.20,0,4.95]:step===2?[-5,0,-4.96]:[-4.65,0,-4.25]
  const dir=primary?1:-1
  cart.group.rotation.y=primary?0:Math.PI;cart.group.position.set(...pos);group.add(cart.group)
  ticks.push(cart.update)
  const at=([x,y,z])=>[x*dir+pos[0],y,z*dir+pos[2]]
  const a=at(cart.port),b=primary?joint.primaryPort:endPort(S,supply)
  line(primary?[a,[a[0]+.32,a[1],a[2]],[-6.59,1.38,4.06],[-6.71,2.46,3.76],b]:
    [a,[a[0]-.32,a[1],a[2]],[-6.45,1.56,-3.61],[-6.34,3.8,-3.33],[-5.98,4.59,-2.83],b],.039,ink)
  if(step===2)labels.push(['Hydro pump',...at(cart.gauge)],['CDU bypass',-5.57,3.38,-1.82],['Pod loop',6.25,4.94,0])
  else{
   if(primary)labels.push(...joint.labels.slice(0,2),['Test pump',...at(cart.gauge)])
   else labels.push(['Test pump',...at(cart.gauge)],['Supply spool',-5.98,3.48,-1.82],['Return spool',-5.16,3.48,-1.82])
  }
  if(s.fault){
   const q=step===2?({clamp:[-4.76,4.48,-.43],weld:[-3.75,4.48,-.43],gasket:[5.54,4.47,-.42]})[s.leak]:joint.joint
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
  if(step===12&&!primary)view=[-.56,.30,-1]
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
