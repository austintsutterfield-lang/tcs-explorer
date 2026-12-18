import * as T from './three.js'
import {filter} from './filter.js'
import {coldPlate} from './coldplate.js'
import {exchanger} from './exchanger.js'
import {energy} from './energy.js'

// Reuse the Explorer cutaways so the same equipment, fluid circuits and ports
// are recognizable in both modes. Distances, particle sizes and time are
// exaggerated. No service-life or failure-rate prediction is implied.
const V=(...a)=>new T.Vector3(...a)
const smooth=x=>{ x=Math.max(0,Math.min(1,x));return x*x*(3-2*x) }
const seed=i=>{const v=Math.sin(19.91*i+.3)*38371.07;return v-Math.floor(v)}
const age=t=>.42+.58*smooth(t/4)
const vector=(yaw,el)=>[Math.sin(yaw)*Math.cos(el),Math.sin(el),Math.cos(yaw)*Math.cos(el)]
function meshes(root,id){
 const all=[]
 root.traverse(m=>{if(m.isMesh&&m.userData.id===id)all.push(m)})
 return all
}

// A small batch per deposit bed. Each grain locks to its own point on the
// filter, channel entrance or valve and never crosses a separating wall.
function solids(parent,count,grain,palette=[0x342b2a,0x68402d,0xd68b48,0x283e4c,0x5d6872]){
 const rock=new T.IcosahedronGeometry(1,0)
 const particles=new T.InstancedMesh(rock,new T.MeshPhongMaterial({specular:0x343132,flatShading:true}),count)
 const pose=new T.Object3D(),sites=[]
 for(let i=0;i<count;i++){
   const [x,y,z,a,b,c]=grain(i)
   const site={p:V(x,y,z),s:V(a,b,c),delay:seed(i+109)}
   sites.push(site)
   particles.setColorAt(i,new T.Color(palette[i%palette.length]))
 }
 parent.add(particles)
 function grow(f){
   sites.forEach(({p,s,delay},i)=>{
     pose.position.copy(p)
     pose.rotation.set(.75*seed(i+142),.6*seed(i+65),1.9*seed(i+47))
     pose.scale.copy(s).multiplyScalar(.0001+smooth((f-.68*delay)/.32))
     pose.updateMatrix();particles.setMatrixAt(i,pose.matrix)
   })
   particles.instanceMatrix.needsUpdate=true
 }
 grow(1)
 particles.computeBoundingBox()
 particles.computeBoundingSphere()
 return t=>{if(t<4||!particles.userData.settled)grow(age(t));particles.userData.settled=t>=4}
}

// A short train of incoming flakes terminates on the obstruction. Each
// route stays inside the cut plane of its own circuit.
function arriving(group,paths,radius){
 const stone=new T.IcosahedronGeometry(radius,0)
 const metal=new T.MeshPhongMaterial({color:0x47322d,specular:0x7a635a,flatShading:true})
 const flakes=paths.map(points=>{
   const mesh=new T.Mesh(stone,metal)
   const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)))
   group.add(mesh)
   return {mesh,curve}
 })
 return t=>flakes.forEach(({mesh,curve},i)=>{
   const f=(.31*t+i*.38196)%1
   const k=smooth(10*f)*smooth((1-f)*7)
   curve.getPointAt(f,mesh.position)
   mesh.rotation.set(f*4+i,f*2.8+i*2,i-f*6)
   mesh.scale.set(1.4*k,k,.81*k)
 })
}

// Recessed, shaded faces along the machined cut. A narrow dark band at
// the metal edge gives the coolant a visible depth under the cut rim.
function wetFace(mesh,project){
 const g=mesh.geometry,positions=g.getAttribute('position')
 const uv=[]
 for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i)
   uv.push(project(x,y)*.5+.5,0)
 }
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const pixels=new Uint8Array(128*4)
 for(let j=0;j<128;j++){
   const u=2*j/127-1
   const depth=1-.18*u*u-.46*u**12+.05*Math.sin(u*3.4)
   pixels.set([Math.round(248*depth),Math.round(241*depth),Math.round(235*depth),255],4*j)
 }
 const map=new T.DataTexture(pixels,128,1)
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 mesh.material.map=map
}

function strainer(fault){
 const {root:group,update,period}=filter()
 for(const m of meshes(group,'debris'))m.visible=fault
 for(const m of group.children){
   if(m.geometry?.type!=='ShapeGeometry')continue
   const inBasket=m.userData.id==='screen'
   wetFace(m,(x,y)=>inBasket?(x+.58+y-.53)*Math.SQRT1_2/.34:
     (x+.58)/(.49-.15*smooth((Math.abs(y)-1.09)/.16)))
   if(inBasket)m.material.color.setHex(0xe0743b)
   else if(m.userData.id==='outlet')m.material.color.setHex(0xc75d30)
 }
 const q=Math.SQRT1_2
 const basket=(s,h,z)=>[-.58+q*(s+h),.53+q*(h-s),z]
 const coat=fault&&solids(group,224,i=>{
   const a=seed(i),b=seed(i+271),c=seed(i+413)
   const h=-.28+.46*a*a
   const s=.24+1.55*b**.57
   const z=.06+.145*c
   const size=.036+.038*seed(i+173)
   return [...basket(s,h,z),size*1.22,size*.93,size*.78]
 })
 return {group,view:vector(.44,-.16),labels:[
  ['Return inlet',-.6,1.43,.04],
  [fault?'Loaded screen':'Mesh basket',...basket(1.14,fault?-.075:.24,.22)],
  [fault?'Reduced flow':'To pumps',-.61,-1.39,.04]
 ],update(t){
   update(t*(fault?.41:1)/period)
   if(coat)coat(t)
 }}
}

// The cut exposes the wet edges of each passage. Give the oil a curved
// amber meniscus that spreads downstream along those edges. The enlarged
// film stays clear of the flow marks at the center of the passage.
function oilFilm(channels,vertical){
 const bands=[]
 const profile=[[0,0,0x633b16],[.28,.83,0xe69120],[.51,1,0xffed98],[.76,.79,0xfcb32a],[1,0,0x874313]]
 const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 for(const {parent,position,geometry} of channels){
   const {width,height}=geometry.parameters
   const length=(vertical?height:width)*.95
   const wall=(vertical?width/2-.01:height/2)
   for(const side of [-1,1]){
     const pos=[],colors=[],idx=[]
     const phase=seed(bands.length)*6.28
     for(let j=0;j<=60;j++){
       const f=j/60
       const swell=.8+.13*Math.sin(22*f+phase)+.07*Math.sin(47*f-phase)
       const thickness=(vertical?.052:.036)*swell*smooth(Math.min(f,1-f)*16)
       for(const [k,[u,h,shade]] of profile.entries()){
         const x=length*f,y=side*(wall-thickness*u),d=(vertical?.009:.008)+h*(vertical?.015:.005)*swell
         if(vertical)pos.push(y,x,d)
         else pos.push(x,d,y)
         const c=new T.Color(shade).multiplyScalar(.81+.19*Math.cos(17*f+phase))
         colors.push(c.r,c.g,c.b)
         if(k&&j){
           const a=j*profile.length+k,b=a-profile.length
           idx.push(a-1,a,b,b,b-1,a-1)
         }
       }
     }
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
     g.setIndex(idx)
     const band=new T.Mesh(g,material)
     band.position.copy(position)
     band.position[vertical?'y':'x']-=length/2
     parent.add(band)
     bands.push(band)
   }
 }
 return t=>bands.forEach((band,i)=>{
   band.scale[vertical?'y':'x']=.19+.81*smooth((t+.61*seed(i))/3.45)
 })
}

// Thermal overlay on the fluid in occluded channels. The colored region
// follows the affected channel group instead of heating the entire plate.
function plate(fault,oil){
 const {root:group,update,period}=coldPlate()
 group.traverse(m=>{if(m.material?.map)m.material.map.colorSpace=T.SRGBColorSpace})
 const lane=m=>Math.abs(m.position.z)<.38
 const arrows=meshes(group,'channels').filter(m=>m.userData.marker&&lane(m))
 const fins=meshes(group,'fins').filter(lane).map(m=>[m,m.material.color.clone()])
 const hot=new T.Color(0xff391f)
 if(oil){
   const spread=oilFilm(meshes(group,'channels').filter(m=>m.geometry.type==='PlaneGeometry'&&lane(m)),false)
   return {group,view:vector(-.208,1.035),labels:[
     ['Coolant inlet',-1.81,.456,.656],
     ['Oil film',-.57,.421,.148],
     ['Warmer fins',.53,.432,-.18]
   ],update(t){
     update(t/period)
     spread(t)
     // Leave the film visible alongside the white flow markers.
     for(const m of arrows)m.scale.multiplyScalar(.72)
     for(const [m,c] of fins)m.material.color.copy(c).lerp(hot,.89*smooth((t-.35)/3.4))
   }}
 }
 const sheets=[]
 if(fault)for(const m of meshes(group,'channels')){
   if(m.geometry.type!=='PlaneGeometry'||!lane(m))continue
   const g=new T.PlaneGeometry(1.868,.141,24,1)
   const attrib=g.getAttribute('position'),rgb=[]
   for(let i=0;i<attrib.count;i++){
     const x=attrib.getX(i)
     const c=new T.Color(0xa3372b).lerp(new T.Color(0xff7541),Math.exp(-4*x*x))
     rgb.push(c.r,c.g,c.b)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   const sheet=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
   sheet.position.set(0,.414,m.position.z);sheet.rotation.x=-Math.PI/2
   m.parent.add(sheet);sheets.push(sheet)
 }
 const clog=fault&&solids(group,168,i=>{
   const z=(i%4-1.5)*.18+.102*(seed(i+196)-.5)
   const x=-1.012+.37*seed(i)**1.85
   const size=.027+.032*seed(i+32)
   return [x,.427+seed(i+331)*.035,z,size*1.14,size,size*.9]
 })
 const incoming=fault&&arriving(group,Array.from({length:4},(_,i)=>{
   const z=.18*(i-1.5)
   return [[-1.31,.444,.656],[-1.178,.443,.555],[-1.133,.445,z+.09],[-.963,.446,z]]
 }),.026)
 return {group,view:vector(-.208,.93),labels:[
  [fault?'Blocked channels':'Coolant inlet',fault?-.919:-1.81,.456,fault?.19:.656],
  [fault?'Local hot spot':'Copper fins',.18,.432,-.16],
  ['Return',1.81,.439,-.656]
 ],update(t){
   update(t/period)
   if(!fault)return
   clog(t);incoming(t)
   for(const a of arrows)a.visible=false
   const rise=.55+.44*smooth(t/4.3)
   for(const m of sheets)m.material.opacity=rise
   for(const [m,c] of fins)m.material.color.copy(c).lerp(hot,rise)
 }}
}

function hx(fault,oil,warm=false){
 const {root:group,update,period}=exchanger()
 const primary=meshes(group,'primary').filter(m=>m.userData.marker)
 const heat=meshes(group,'heat')
 const cleanPose=primary.map(()=>[V(),V()])
 const ports=[],overlays=[]
 // Channel centers come from the TCS films. The teals on the other
 // side of each gasket are the facility circuit and stay deposit-free.
 const channels=meshes(group,'secondary').filter(m=>m.isMesh&&m.geometry.type==='PlaneGeometry')
 const thermal=oil||warm
 const spread=oil&&oilFilm(channels,true)
 const scale=fault&&!thermal&&solids(group,510,i=>{
   const side=i%2?1:-1
   const x=channels[i%channels.length].position.x+side*(.134-.04*seed(i))
   const y=1.524*(seed(i+57)-.5)
   const a=.017+.021*seed(i+401)
   return [x,y,.506+.008*seed(i+91),a*.86,a*1.8,a*.65]
 },[0x573c32,0x855330,0xc69758,0xecbd77,0xa56636])
 const incoming=fault&&!thermal&&arriving(group,channels.map(({position:{x}})=>[
   [x,-.785,.508],[x-.039,-.48,.523],[x-.017,-.24,.526],[x+.118,.045,.526]
 ]),.026)
 // Under load the TCS return heats up and the supply can miss its
 // target. Fouling instead moves each outlet closer to its own inlet.
 // These color profiles are illustrative, independent of flow speed.
 for(const [id,from,to,target] of [
   ['secondary',0x247eae,warm?0xe69546:0xc68658,'top'],
   ['primary',0x8c649a,warm?0xb56072:0x258d89,'bottom']
 ]){
   const circuit=meshes(group,id)
   const source=circuit.find(m=>m.material.map).material.map
   source.colorSpace=T.SRGBColorSpace
   if(!fault)continue
   const initial=new T.Color(from),affected=new T.Color(to)
   for(const m of circuit)if(m.material.color.getHex()===from){
     if(thermal)ports.push([m.material.color,initial,affected])
     else m.material.color.copy(affected)
   }
   const c=document.createElement('canvas')
   c.width=source.image.width;c.height=source.image.height
   const ctx=c.getContext('2d');ctx.drawImage(source.image,0,0)
   const colors=ctx.createLinearGradient(0,target==='top'?0:c.height,0,target==='top'?c.height:0)
   const tint='#'+to.toString(16)
   colors.addColorStop(0,tint)
   if(warm&&id==='secondary'){
     const inlet=new T.Color(0xd16a41),hot=new T.Color(0xd34725)
     for(const m of circuit)if(m.material.color.equals(inlet))ports.push([m.material.color,inlet,hot])
     colors.addColorStop(.5,'#e57837b0')
     colors.addColorStop(1,'#'+hot.getHexString())
   }else colors.addColorStop(1,tint+'00')
   ctx.fillStyle=colors;ctx.fillRect(0,0,c.width,c.height)
   if(thermal){
     // Blend the temperature profile while leaving both streams visible.
     const map=new T.CanvasTexture(c)
     map.colorSpace=T.SRGBColorSpace
     const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
     overlays.push(material)
     for(const channel of circuit)if(channel.material.map===source){
       const overlay=new T.Mesh(channel.geometry,material)
       overlay.position.copy(channel.position)
       overlay.position.z+=.001
       group.add(overlay)
     }
   }else{
     source.image=c;source.needsUpdate=true
   }
 }
 return {group,view:vector(-.31,.108),labels:[
  ['TCS return',-1.62,-1.365,-.29],
  oil?['Oil film',.86,-.23,.5]:['Facility inlet',-1.58,1,.525],
  thermal?[fault?'Warmer supply':'TCS supply',-1.62,1.365,-.29]:[fault?'Fouled plate':'Plate wall',fault?.862:.917,.41,.55]
 ],update(t){
   update(t/period,'heat')
   if(!fault)return
   if(thermal){
     if(oil)spread(t)
     const rise=smooth((t-.35)/3.4)
     for(const m of heat)m.scale.multiplyScalar(1+(oil?-.6:.15)*rise)
     for(const [color,initial,affected] of ports)color.lerpColors(initial,affected,rise)
     for(const m of overlays)m.opacity=rise
     return
   }
   // A dirty secondary passage has less flow in this comparison.
   // Keep the primary markers independent and the two circuits separate.
   primary.forEach((m,i)=>{cleanPose[i][0].copy(m.position);cleanPose[i][1].copy(m.scale)})
   update(t*.56/period,'heat')
   primary.forEach((m,i)=>{m.position.copy(cleanPose[i][0]);m.scale.copy(cleanPose[i][1])})
   scale(t);incoming(t)
   for(const m of heat)m.scale.multiplyScalar(.46)
 }}
}

// Compare at the same open command. Deposits occupy the upstream seat,
// while the motor and the bore retain their clean positions.
function valve(fault){
 const {root:group,update}=energy()
 update(.5)
 const frame=group.children[0]
 const markers=meshes(group,'return').filter(m=>['ConeGeometry','SphereGeometry'].includes(m.geometry.type))
 const probes=meshes(group,'meter').filter(m=>m.geometry.type==='TorusGeometry')
 wetFace(meshes(group,'return').find(m=>m.geometry.type==='PlaneGeometry'),x=>x/.188)
 const buildup=fault&&solids(frame,160,i=>{
   const side=i%2?1:-1,y=-.184+seed(i+24)*.507
   const w=.145*Math.exp(-42*(y-.012)**2)
   const x=side*(.208-w*seed(i+32))
   const a=.022+.025*seed(i+101)
   return [x,y,.026+.025*seed(i),a,a*1.13,a*.84]
 })
 const incoming=fault&&arriving(frame,[-1,1,-1,1].map((side,i)=>[
   [.065*side,-1.63,.024],[.098*side,-.91,.021],[.112*side,-.47,.025],
   [(.11+.01*i)*side,-.064,.041]
 ]),.028)
 const stream=markers.map(m=>({m,u:Math.sign(m.position.x),phase:m.position.y/3.3+.5}))
 const ping=V(-.194,-.931,.016),echo=V(.194,-.599,.016)
 return {group,view:vector(-.055,.16),labels:[
  ['Flow sensor',-.875,-1.014,.027],
  [fault?'Restricted seat':'Open seat',-.721,.014,.126],
  ['Actuator',.67,.62,.113]
 ],update(t){
   if(fault){buildup(t);incoming(t)}
   for(const {m,u,phase} of stream){
     const along=((t*(fault?.16:.409)+phase)%1-.5)*3.3
     // Less bulk flow at the same driving pressure, with a faster local jet.
     const y=fault?along*(1+.85*Math.exp(-23*along*along)):along
     const r=fault?1-.76*Math.exp(-33*y*y):1
     const k=Math.min(1,(1.65-Math.abs(y))/.065)
     m.position.set(.115*r*u,y,.007)
     m.scale.set(k*(u?r:1),k*(u?1.9:1),k)
   }
   for(let i=0;i<probes.length;i++){
     const x=1-Math.abs((t*1.57+.08*i)%2-1)
     probes[i].position.lerpVectors(ping,echo,x)
     probes[i].scale.setScalar(.52+.58*Math.sin(x*Math.PI))
   }
 }}
}

export function impact(s){
 const make={strainer,plate,exchanger:hx,warm:fault=>hx(fault,false,true),valve}[s.impact]||strainer
 const scene=make(Boolean(s.fault),s.fault&&s.contaminant==='oil')
 scene.update(0)
 return scene
}
