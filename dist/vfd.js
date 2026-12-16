import * as T from './three.js'
import {kit} from './sections.js'

export const vfdPoints={
 mains:[-.473,-1.415,.476],rectifier:[-.469,-.44,.253],link:[-.235,.25,.582],
 inverter:[.479,-.44,.253],motor:[.473,-1.415,.476],command:[-.345,1.085,.461],sink:[1.015,.819,-.607]
}
export const vfdGuide={
 summary:'Three-phase AC enters at L1, L2 and L3 (amber). The drive sends voltage pulses to the motor through U, V and W. The blue trace shows the underlying AC cycle in slow motion as the speed request (green) changes.',
 parts:{
  mains:['AC input · L1, L2, L3','These three phases come from the pump breaker. Their voltage and frequency stay fixed in this example. Each phase is offset by a third of a cycle.'],
  rectifier:['Rectifier','Six diodes steer the three incoming phases onto positive and negative DC rails. The voltage between the rails keeps the same polarity.'],
  link:['DC link','Two capacitors store energy and smooth the voltage between the copper rails. The rails supply DC power to the inverter.'],
  inverter:['PWM inverter','Three pairs of switches apply short pulses of DC voltage. Pulse width modulation (PWM) controls the effective motor voltage and the frequency of its AC cycle.'],
  motor:['Motor output · U, V, W','These three leads carry the pulsed output to the pump motor. The blue trace shows the underlying AC cycle. A higher frequency makes the motor’s magnetic field rotate faster.'],
  command:['Control board','The PLC sends a speed request to the drive. The green bars show that request. The control board sets the switching pattern for the inverter.'],
  sink:['Heat sink','The rectifier and inverter generate heat. The aluminum fins at the back release that heat to the air.']
 }
}

// Power path from left to right with two isolated copper rails above
// the bridge modules. Markings belong to this illustrative drive.
export function vfd(){
 const {root,mesh,block,shaft}=kit()
 const tau=2*Math.PI,period=12
 const graphite=0x283742,shadow=0x14212b,metal=0xa8b8c3,silver=0xdde5ea,
   porcelain=0xdce3df,pcb=0x186457,trace=0x459782,copper=0xcc7740,
   gold=0xd9a45a,insulator=0x29434f,blue=0x195584,teal=0x117b74
 const box=(id,x,y,z,w,h,d,c,r=0)=>block(id,[x,y,z],[w,h,d],c,r)
 const axial=(id,x,y,z,r,d,c,n=16)=>shaft(id,[x,y,z-d/2],[x,y,z+d/2],r,c,n)
 function screw(id,x,y,z,r=.036){
  axial(id,x,y,z,r*1.21,.013,graphite)
  axial(id,x,y,z+.012,r,.021,silver)
  box(id,x,y,z+.023,r*1.42,r*.26,.003,shadow).rotation.z=.61
 }
 // Dynamic traces use unlit materials in both the CPU and GPU renderers.
 function light(id,x,y,z,w,h,off,on){
  const a=new T.Color(off),b=new T.Color(on)
  const m=mesh(id,new T.BoxGeometry(w,h,.008),off,[x,y,z],0,true)
  return level=>m.material.color.lerpColors(a,b,Math.min(1,Math.max(0,level)))
 }

 // Extruded aluminum plate and fins extend past the cut edge of the case.
 box('sink',0,0,-.213,2.04,3.20,.174,metal,.022)
 for(let i=0;i<20;i++){
  const x=(i-9.5)*.104
  box('sink',x,0,-.601,.037,3.19,.612,silver)
  box('sink',x,0,-.319,.063,3.19,.073,metal)
 }
 for(const s of [-1,1]){
  box('sink',s*1.01,0,-.603,.015,3.19,.606,0x7f92a0)
  for(let j=0;j<5;j++)box('sink',s*1.033,0,-.364-j*.123,.04,3.19,.066,metal)
 }
 box('sink',0,0,-.102,2.15,3.33,.122,graphite,.036)
 for(const s of [-1,1]){
  box('sink',s*1.014,0,.141,.133,3.312,.472,graphite,.025)
  box('sink',s*1.018,0,.385,.115,3.283,.034,0x536473,.01)
  box('sink',s*.962,0,.401,.014,3.27,.014,metal)
  for(const end of [-1,1]){
   screw('sink',s*1.012,end*1.57,.407,.033)
   for(let j=0;j<6;j++)box('sink',s*1.081,end*(.905+j*.088),.151,.006,.046,.285,shadow)
  }
 }
 box('sink',0,1.605,.158,1.918,.103,.45,graphite,.015)
 box('sink',0,-1.599,.059,1.922,.121,.209,graphite,.017)
 for(let i=-9;i<=9;i++)box('sink',i*.095,1.657,.16,.049,.004,.292,shadow)
 box('sink',0,.621,.028,1.908,1.768,.117,shadow)
 box('sink',0,-.474,-.003,1.862,2.142,.085,0x1e594e)
 box('sink',0,.618,.136,1.9,.088,.35,graphite,.012)

 // The low-voltage board sits above the power stage on four stand-offs.
 for(const x of [-.835,.835])for(const y of [.744,1.432]){
  axial('command',x,y,.173,.042,.205,gold,6)
  screw('command',x,y,.309,.029)
 }
 box('command',0,1.086,.29,1.803,.816,.044,pcb,.009)
 for(const s of [-1,1]){
  for(let i=-3;i<=3;i++){
   box('command',-.342+s*.213,1.09+i*.045,.343,.068,.017,.027,metal)
   box('command',-.342+i*.045,1.09+s*.213,.343,.017,.068,.027,metal)
  }
 }
 box('command',-.342,1.091,.369,.38,.38,.094,shadow,.013)
 box('command',-.342,1.091,.42,.236,.236,.015,graphite)
 axial('command',-.48,1.228,.419,.014,.01,silver,10)
 for(let j=0;j<4;j++){
  const y=.854+j*.154
  box('command',-.666,y,.322,.182,.017,.009,trace)
  box('command',-.737,y,.393,.179,.148,.152,teal,.009)
  screw('command',-.739,y,.474,.042)
 }
 // Durable faceplate markings remain attached to the physical devices.
 function mark(id,x,y,z,w,h,text,bg,fg='#ffffff'){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=224;canvas.height=Math.round(224*h/w)
  const ctx=canvas.getContext('2d'),H=canvas.height
  ctx.fillStyle=bg;ctx.fillRect(0,0,224,H)
  ctx.font='bold '+Math.floor(H*.81)+'px Arial, sans-serif'
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,112,H*.54,207)
  const name=mesh(id,new T.PlaneGeometry(w,h),0xffffff,[x,y,z],0,true)
  name.material.map=new T.CanvasTexture(canvas);name.material.map.anisotropy=4
 }
 const amber=0xffcc66,cyan=0x75dafa,green=0x75ffb3
 box('command',.348,1.092,.362,1.038,.617,.089,graphite,.02)
 box('command',.348,1.092,.41,.988,.568,.016,shadow,.009)
 for(const [y,text,ink] of [[1.271,'IN','#ffcc66'],[1.084,'OUT','#75dafa'],[.903,'REF','#75ffb3']]){
  mark('command',.005,y,.424,.239,.142,text,'#14212b',ink)
 }
 const bars=[]
 for(let j=0;j<10;j++)bars.push(light('command',.19+.065*j,.903,.426,.046,.094,0x214138,green))
 // Compare a single supply phase with the motor voltage fundamental.
 // These traces omit PWM carrier pulses, which are much faster.
 const ratio=a=>(2-Math.cos(a))/3
 const phase=a=>12*a-6*Math.sin(a)
 function scopeLine(y,color,wave){
  const count=80,coords=new Float32Array((count+1)*6),index=[]
  const geometry=new T.BufferGeometry()
  for(let i=0;i<=count;i++){
   const x=.166+i/count*.635,k=2*i
   coords.set([x,y-.009,.429,x,y+.009,.429],i*6)
   if(i)index.push(k-2,k,k+1,k-2,k+1,k-1)
  }
  const pos=new T.BufferAttribute(coords,3)
  geometry.setAttribute('position',pos);geometry.setIndex(index);geometry.computeVertexNormals()
  const line=mesh('command',geometry,color,[0,0,0],0,true)
  line.frustumCulled=false
  box('command',.482,y,.42,.636,.006,.003,0x425661)
  return a=>{
   for(let i=0;i<=count;i++){
    const v=y+.068*wave(a+(i/count-1)*tau/9)
    pos.setY(2*i,v-.009);pos.setY(2*i+1,v+.009)
   }
   pos.needsUpdate=true
  }
 }
 const inputScope=scopeLine(1.271,amber,a=>Math.cos(18*a))
 const motorScope=scopeLine(1.084,cyan,a=>ratio(a)*Math.cos(phase(a)))

 // The diode bridge and inverter each have three legs. A phase taps
 // the midpoint of its own pair, brought out behind the lower device.
 // Keep AC paths, DC rails and logic ribbon in separate depth planes.
 const phases=[]
 for(const side of [-1,1]){
  const incoming=side<0,stage=incoming?'rectifier':'inverter',id=incoming?'mains':'motor'
  const c=side*.47,base=incoming?0x82431d:blue,off=incoming?0x83441f:0x1b486b,on=incoming?amber:cyan
  box(stage,c,-.435,.093,.851,.692,.109,metal,.017)
  box(stage,c,-.435,.157,.815,.655,.064,porcelain,.012)
  for(const sy of [-1,1]){
   const y=-.435+sy*.274
   box(stage,c,y,.205,.786,.056,.033,copper)
   for(const dx of [-1,1])screw(stage,c+dx*.364,y,.223,.02)
  }
  for(let i=0;i<3;i++){
   const x=c+(i-1)*.25,lead=[],leg=[]
   for(const polarity of [1,-1]){
    const y=-.435+polarity*.135
    // Separate pads on each side of the power semiconductor.
    box(stage,x,-.435+polarity*.235,.205,.106,.085,.03,copper)
    box(stage,x,-.435+polarity*.061,.205,.093,.058,.03,copper)
    box(stage,x,y,.247,.187,.16,.087,graphite,.013)
    if(incoming){
     box(stage,x,y+.043,.294,.177,.026,.01,silver)
    }else{
     box(stage,x,y,.292,.137,.108,.01,shadow)
     leg.push(light(stage,x,y,.303,.123,.075,0x203948,cyan))
    }
   }
   box(stage,x,-.435,.208,.104,.109,.038,copper)
   axial(stage,x,-.435,.156,.034,.165,gold,12)
   // A plated via brings the phase from the buried conductor to the midpoint.
   box(id,x,-.785,.066,.087,.707,.039,copper)
   box(id,x,-.983,.11,.087,.455,.074,copper)
   box(id,x,-.954,.152,.068,.352,.014,base)
   for(let j=0;j<2;j++)lead.push(light(id,x,-1.049+j*.167,.166,.066,.149,off,on))
   box(id,x,-1.334,.233,.242,.437,.355,graphite,.013)
   box(id,x,-1.406,.417,.213,.224,.021,shadow)
   screw(id,x,-1.409,.448,.076)
   mark(id,x,-1.207,.418,.235,.155,incoming?'L'+(i+1):'UVW'[i],incoming?'#8b451b':'#125988')
   shaft(id,[x,-1.768,.277],[x,-1.449,.277],.06,shadow)
   shaft(id,[x,-1.698,.277],[x,-1.474,.277],.075,base)
   shaft(id,[x,-1.582,.277],[x,-1.51,.277],.079,metal)
   lead.push(light(id,x,-1.644,.354,.064,.1,off,on))
   if(incoming)phases.push({input:lead})
   else Object.assign(phases[i],{output:lead,leg})
  }
 }

 // DC+ crosses behind DC− before joining the top of each bridge.
 // DC− wraps around the edges of both modules to the bottom rails.
 const linkMotion=[]
 for(const s of [-1,1]){
  const x=.748*s
  box('link',x,.181,.116,.062,.701,.038,copper)
  for(const y of [-.161,.513])axial('link',x,y,.166,.032,.139,copper,12)
  box('link',s*.897,-.354,.205,.039,.77,.035,copper)
  box('link',s*.837,-.709,.205,.158,.055,.035,copper)
 }
 for(const s of [1,-1]){
  const y=s>0?.513:.008
  box('link',0,y,.205,s>0?1.556:1.825,.063,.047,copper)
  for(const side of [-1,1])axial('link',side*(s>0?.748:.891),y,.239,.024,.024,gold,6)
  mark('link',-.573,y,.239,.251,.109,s>0?'DC+':'DC−','#683e2c')
  for(let j=0;j<2;j++){
   const m=mesh('link',new T.BoxGeometry(.077,.031,.01),0xffe6ad,[0,y,.236],0,true)
   linkMotion.push(t=>{
    const u=(t+j/2)%1
    m.position.x=.135+s*1.1*(u-.5)
    m.scale.x=Math.max(.001,Math.min(1,9*u,9*(1-u)))
   })
  }
 }
 for(const x of [-.231,.231]){
  for(const side of [-1,1])box('link',x,.261+side*.178,.201,.073,.167,.041,copper)
  axial('link',x,.261,.23,.216,.061,shadow,32)
  axial('link',x,.261,.396,.201,.314,blue,40)
  for(const z of [.278,.496,.531])axial('link',x,.261,z,.203,.017,z===.496?0x4882a5:insulator,40)
  axial('link',x,.261,.554,.187,.022,metal,40)
  axial('link',x,.261,.568,.166,.01,porcelain,40)
  for(let j=0;j<3;j++){
   const a=j*tau/3
   box('link',x+.069*Math.cos(a),.261+.069*Math.sin(a),.575,.14,.012,.003,0x82929b).rotation.z=a
  }
 }
 // Isolated gate commands descend to the inverter, away from the line input.
 box('command',.693,.303,.34,.072,.899,.043,insulator)
 box('command',.693,.303,.363,.031,.899,.005,teal)
 for(const y of [.73,-.147])box('command',.693,y,.31,.11,.099,.159,graphite,.011)
 const packet=mesh('command',new T.BoxGeometry(.045,.083,.01),green,[.693,.55,.373],0,true)

 // Batch the fixed geometry by finish and selectable part. Leave all
 // unlit indicators independent, so updates never rebuild the boards.
 const batches=new Map()
 for(const m of [...root.children]){
  if(m.material.isMeshBasicMaterial)continue
  const id=m.userData.id,color=m.material.color.getHex(),key=id+'/'+color
  if(!batches.has(key))batches.set(key,{id,color,points:[],normals:[],indices:[]})
  const {points,normals,indices}=batches.get(key),offset=points.length/3
  m.updateMatrix()
  const g=m.geometry.applyMatrix4(m.matrix),p=g.attributes.position
  points.push(...p.array);normals.push(...g.attributes.normal.array)
  for(let i=0;i<(g.index?.count??p.count);i++)indices.push(offset+(g.index?g.index.getX(i):i))
  root.remove(m)
  g.dispose();m.material.dispose()
 }
 for(const {id,color,points,normals,indices} of batches.values()){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setIndex(indices)
  mesh(id,g,color)
 }
 function update(t){
  const angle=tau*t,request=ratio(angle)
  for(let i=0;i<bars.length;i++)bars[i](bars.length*request-i)
  inputScope(angle);motorScope(angle)
  const pulse=(t*9)%1
  packet.position.y=.69-.81*pulse
  packet.scale.y=Math.max(.001,Math.min(1,pulse*18,(1-pulse)*18))
  for(const move of linkMotion)move(5*t)
  // The derivative of the integrated motor phase is 18*ratio(angle).
  // One loop contains 18 fixed cycles and 12 variable cycles. The example
  // follows a linear V/f ramp from one-third to full base speed.
  const outputAngle=phase(angle)
  for(let i=0;i<phases.length;i++){
   const {input,output,leg}=phases[i],shift=i*tau/3
   const a=Math.cos(18*angle-shift),b=request*Math.cos(outputAngle-shift)
   for(const paint of input)paint(((1+a)/2)**2)
   for(const paint of output)paint(((1+b)/2)**2)
   // Highlight the predominant half of each leg, not individual PWM edges.
   leg[0](b);leg[1](-b)
  }
 }
 update(0)
 return {root,span:4.12,yaw:.305,el:.133,period,update}
}
