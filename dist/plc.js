import * as T from './three.js'
import {kit} from './sections.js'
import {ease} from './travel.js'

// Example dual-feed arrangement. The control supply and the pump drives
// are separate branches downstream of the source selector.
export const plcGuide={
 summary:'Feed A powers the CDU. Feed B is on standby. Blue pulses trace the active path. Green lights show which feeds are available.',
 parts:{
  feedA:['Feed A','This is the preferred source in this example. Its green light shows that power is available, even if a downstream pump breaker has tripped.'],
  transfer:['Automatic transfer switch','The switch connects one source at a time. If A fails and B is healthy, it disconnects A before connecting B. A pump fault does not call for a transfer.'],
  feedB:['Feed B','The second source stands by while A supplies the panel. Follow the blue pulses from B when A is lost.'],
  pump1:['Pump 1 breaker','An overcurrent trip opens the circuit to drive 1. The red flag indicates a trip. An auxiliary contact reports the change to the controller.'],
  pump2:['Pump 2 breaker','Drive 2 has its own breaker. It can keep receiving power if the first circuit trips. Available flow then depends on the remaining pump.'],
  control:['Control circuit protection','A separate breaker and fuse protect the control supply. A fault here can disable the controls even if the pump breakers are closed.'],
  supply:['24 V DC power supply','This module converts AC power into the low-voltage DC used by the controller, sensors and relays.'],
  plc:['PLC','The programmable logic controller compares the supply and return pressure difference with its target. It adjusts pump speed and reports breaker trips.'],
  io:['Input and output modules','Inputs bring in sensor readings and breaker status. Outputs send commands to the drives and control valve. The terminal blocks connect the field wiring.'],
  relay:['Interface relays','The controller can use a relay to signal an alarm to another system. The contacts keep the two circuits electrically separate.'],
  network:['Ethernet switch','The switch links the controller, operator display and monitoring network so they can exchange readings, commands and alarms.']
 }
}

export const plcPoints={
 feedA:[-1.22,1.18,.246],transfer:[0,1.045,.355],feedB:[1.22,1.18,.246],
 pump1:[-1.27,.13,.252],pump2:[-.47,.13,.252],control:[.376,.12,.248],supply:[1.188,.08,.239],
 plc:[-1.207,-1.053,.259],io:[-.415,-1.047,.239],relay:[.353,-1.051,.229],network:[1.22,-1.067,.24]
}

export function plc(){
 const {root,block,shaft,mesh,bead}=kit()
 const black=0x142530,coal=0x253741,graphite=0x3a505e,slate=0x667d8c,
       alloy=0x9dafb9,steel=0xc3cfd4,ivory=0xe7eef0,teal=0x117f82,
       cyan=0x18b8e5,green=0x58f3ac,red=0xff4736,amber=0xffad52,
       gold=0xe8c181,blue=0x286286,off=0x213e45
 const box=(id,x,y,z,w,h,d,c,r)=>block(id,[x,y,z],[w,h,d],c,r)
 const cap=(id,x,y,z,r,d,c,n=12)=>shaft(id,[x,y,z],[x,y,z+d],r,c,n)
 const lit=(id,x,y,z,w,h,c)=>mesh(id,new T.BoxGeometry(w,h,.01),c,[x,y,z],0,true)
 const mark=(id,x,y,z,w,text,h=.107,bg='#203642',fg='#f6fcff')=>{
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=Math.round(256*h/w)
  const ctx=canvas.getContext('2d'),H=canvas.height
  ctx.fillStyle=bg;ctx.fillRect(0,0,256,H)
  ctx.font='bold '+Math.floor(H*.72)+'px Arial, sans-serif'
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,128,H*.54,240)
  const label=mesh(id,new T.PlaneGeometry(w,h),0xffffff,[x,y,z],0,true)
  label.material.map=new T.CanvasTexture(canvas);label.material.map.anisotropy=4
 }
 function screw(id,x,y,z,r=.03){
  cap(id,x,y,z,r,.012,alloy,10)
  box(id,x,y,z+.013,r*1.4,.009,.004,graphite).rotation.z=.66
 }
 function cable(id,points,r,c){
  const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
  mesh(id,new T.TubeGeometry(path,points.length*3,r,7,false),c)
  return path
 }
 // Bright moving beads run on insulated conductors, not through the
 // closed devices. Their paths only describe which circuits are powered.
 const traces=[]
 function trace(id,points,live=()=>true,count=2){
  const path=cable(id,points,.032,black)
  const core=mesh(id,new T.TubeGeometry(path,points.length*3,.022,7,false),cyan,[0,0,.018],0,true)
  const sparks=Array.from({length:count},()=>bead(id,[0,0,0],.026,0xd1fcff,8,true))
  traces.push({path,core,sparks,live})
 }
 // Powder-coated perimeter folds, gasket and a removable backplate.
 // Non-device metalwork has no inspection target.
 box('',0,0,-.41,3.83,3.53,.088,slate,.026)
 box('',0,0,-.351,3.61,3.31,.046,steel)
 for(const s of [-1,1]){
  box('',s*1.883,0,-.043,.072,3.49,.77,alloy)
  box('',0,s*1.723,-.043,3.81,.072,.77,alloy)
  box('',s*1.867,0,.353,.102,3.504,.035,ivory)
  box('',0,s*1.707,.353,3.84,.102,.035,ivory)
  box('',s*1.83,0,.374,.021,3.361,.011,graphite)
  box('',0,s*1.669,.374,3.681,.021,.011,graphite)
  for(const y of [-1.526,1.526])screw('',s*1.728,y,-.326,.047)
  // Vertical wire ducts with slotted sides and solid covers.
  box('',s*1.693,0,-.249,.175,2.876,.151,slate)
  for(let i=-17;i<=17;i++)box('',s*1.693,i*.081,-.158,.175,.048,.106,alloy)
  box('',s*1.693,0,-.092,.155,2.88,.056,steel)
  for(const y of [-.496,.64]){
   box('',s*.818,y,-.227,1.538,.149,.196,slate)
   box('',s*.818,y,-.126,1.53,.089,.028,alloy)
  }
 }
 for(const y of [-1.049,.058,1.113]){
  box('',0,y,-.306,3.24,.223,.028,alloy)
  for(const s of [-1,1]){
   box('',0,y+s*.116,-.25,3.22,.018,.119,slate)
   box('',0,y+s*.151,-.19,3.22,.073,.022,ivory)
  }
 }
 // Infeed monitoring blocks flank an interlocked transfer switch.
 const feeds=[]
 for(const s of [-1,1]){
  const x=s*1.22,id=s<0?'feedA':'feedB'
  for(let i=-1;i<=1;i++){
   const xx=x+i*.138
   shaft(id,[xx,1.418,-.025],[xx,1.818,-.025],.045,graphite,10)
   shaft(id,[xx,1.718,-.025],[xx,1.803,-.025],.063,black,8)
   shaft(id,[xx,1.454,-.025],[xx,1.516,-.025],.053,teal,10)
   box(id,xx,1.419,.019,.132,.095,.34,black)
   screw(id,xx,1.414,.189)
  }
  box(id,x,1.091,-.008,.654,.599,.38,coal,.015)
  box(id,x,1.108,.206,.623,.531,.078,graphite,.014)
  mark(id,x,1.31,.247,.503,s<0?'FEED A':'FEED B',.115)
  box(id,x,1.127,.246,.555,.024,.014,slate)
  for(let j=-1;j<=1;j++){
   const xx=x+j*.146
   cap(id,xx,.958,.246,.06,.019,black)
   feeds.push({s,m:lit(id,xx,.958,.27,.076,.066,green)})
  }
  for(let j=-1;j<=1;j++)box(id,x+j*.125,.796,.025,.114,.088,.28,black)
  const p=(a,b)=>[s*a,b,.103]
  trace(id,[p(.92,1.045),p(.789,1.045),p(.68,1.109),p(.554,1.109)],m=>s===(m==='transfer'?1:-1),1)
  for(const y of [-.069,.069])cable(id,[p(.92,1.045+y),p(.789,1.045+y),p(.68,1.109+y),p(.554,1.109+y)],.022,slate)
 }
 box('transfer',0,1.128,.009,1.148,.692,.416,coal,.022)
 box('transfer',0,1.133,.245,1.055,.593,.075,graphite,.013)
 for(const s of [-1,1]){
  box('transfer',s*.408,1.107,.288,.16,.525,.036,black)
  for(let a=0;a<3;a++)screw('transfer',s*.408,.973+.079*a,.306,.024)
  mark('transfer',s*.408,1.29,.308,.128,s<0?'A':'B')
 }
 mark('transfer',0,1.289,.285,.491,'ATS',.115,'#13242f')
 const sourceLights=[-1,1].map(s=>lit('transfer',s*.408,1.18,.317,.101,.063,cyan))
 cap('transfer',0,1.045,.283,.167,.032,black,24)
 cap('transfer',0,1.045,.315,.139,.02,alloy,24)
 const pointer=lit('transfer',0,1.045,.351,.251,.064,amber)
 for(const s of [-1,1])box('transfer',s*.212,1.133,.29,.032,.083,.027,ivory).rotation.z=s*-.69
 // Outgoing conductors travel along the middle duct to the two drive
 // breakers and the separately protected control power circuit.
 trace('transfer',[[0,.801,.13],[0,.696,.13],[0,.606,.13]],undefined,1)
 for(const [id,x] of [['pump1',-1.209],['pump2',-.425],['control',.365]]){
  const path=id==='pump2'?[[x,.611,.13],[x,.404,.13]]:
   [[0,.611,.13],[x*.25,.611,.13],[x*.79,.611,.13],[x*.96,.595,.13],[x,.549,.13],[x,.404,.13]]
  trace(id,path,undefined,id==='pump1'?3:1)
 }
 const pumpTrips=[]
 function breaker(id,x,face,aux){
  box(id,x,.061,.003,.563,.749,.389,ivory,.015)
  for(const s of [-1,1])for(let j=-1;j<=1;j++){
   const xx=x+j*.159,y=.062+s*.312
   box(id,xx,y,.204,.14,.098,.036,graphite)
   screw(id,xx,y,.224,.031)
  }
  box(id,x,.064,.224,.522,.494,.064,steel)
  mark(id,x,.236,.258,.47,face,.105)
  box(id,x,-.038,.264,.407,.224,.026,black)
  for(const s of [-1,1])box(id,x+s*.184,-.038,.286,.021,.193,.025,alloy)
  const lever=lit(id,x,.015,.327,.344,.081,graphite)
  const flag=lit(id,x,-.119,.288,.177,.04,green)
  if(aux){
   box(id,x+.333,.071,.012,.09,.669,.403,graphite)
   for(const y of [-.161,.302])screw(id,x+.333,y,.212,.027)
   const contact=lit(id,x+.333,.069,.224,.059,.178,green)
   pumpTrips.push({id,lever,flag,contact})
   for(const s of [-1,1]){
    const xx=x+.333+.021*s
    cable(id,[[xx,-.235,.114],[xx,-.371,.114],[xx+.042,-.423,.002],[xx+.046,-.484,-.115]],.011,s===1?teal:alloy)
   }
   for(const s of [-1,1])cable(id,[[x+.097*s,-.301,.058],[x+.097*s,-.413,.058],[x+.097*s,-.418,-.031],[x+.097*s,-.445,-.117]],.022,black)
   box(id,x,-.447,-.09,.322,.099,.058,graphite)
   trace(id,[[x,-.301,.083],[x,-.396,.083],[x,-.448,.059],[x,-.451,-.118]],m=>id==='pump2'||m!=='trip',1)
  }
 }
 breaker('pump1',-1.253,'P1',true)
 breaker('pump2',-.468,'P2',true)
 breaker('control',.341,'CTRL',false)
 box('control',.677,.059,.017,.096,.698,.416,slate)
 box('control',.677,.062,.23,.069,.352,.026,ivory)
 box('control',.677,.111,.245,.042,.135,.011,amber)
 trace('supply',[[.34,-.294,.071],[.34,-.407,.071],[.462,-.458,.071],[.85,-.458,.071],[1.04,-.423,.071],[1.04,-.297,.071]])
 // AC/DC supply, folded enclosure with a recessed front status window.
 box('supply',1.198,.063,-.002,.697,.769,.393,graphite,.02)
 box('supply',1.198,.063,.21,.644,.737,.062,ivory,.014)
 mark('supply',1.198,.301,.243,.559,'24 V DC',.129,'#126e71')
 for(let j=0;j<8;j++)box('supply',1.008+j*.053,.037,.242,.022,.266,.01,slate)
 box('supply',1.433,.035,.246,.078,.258,.016,graphite)
 lit('supply',1.433,.111,.263,.047,.067,green)
 screw('supply',1.433,-.025,.254,.028)
 for(let j=0;j<5;j++){
  const x=.99+.103*j
  box('supply',x,-.22,.234,.098,.115,.044,teal)
  screw('supply',x,-.221,.257,.026)
 }
 // The lower cable duct carries low voltage to the control and I/O row.
 trace('supply',[[1.382,-.293,.105],[1.382,-.475,.105],[1.3,-.532,.105],[.74,-.543,.105],[-.79,-.543,.105],[-1.15,-.566,.105],[-1.209,-.605,.105],[-1.209,-.729,.105]],undefined,5)
 function terminals(id,center,n,color){
  for(let i=0;i<n;i++){
   const x=center+(i-(n-1)/2)*.089
   const y=-1.351
   box(id,x,y,.212,.085,.157,.117,color)
   screw(id,x,y+.014,.273,.021)
   box(id,x,y-.042,.274,.05,.024,.013,black)
   const wire=i%3===0?teal:i%3===1?blue:alloy
   cable(id,[[x,-1.412,.236],[x,-1.475,.236],[x,-1.566,.171],[x,-1.581,-.16]],.014,wire)
  }
 }
 // PLC and remote I/O housings remain closed at every viewing angle.
 const status=[]
 box('plc',-1.213,-1.051,-.009,.759,.79,.406,coal,.016)
 box('plc',-1.213,-1.046,.223,.717,.737,.071,graphite,.014)
 mark('plc',-1.213,-.784,.261,.615,'PLC',.141,'#116f72')
 box('plc',-1.213,-1.042,.262,.607,.328,.01,coal)
 for(let i=0;i<3;i++){
  status.push(lit('plc',-1.424,-.958-.085*i,.278,.071,.047,green))
  box('plc',-1.331,-.958-.085*i,.271,.054,.015,.006,slate)
 }
 for(let i=0;i<6;i++)box('plc',-1.181+i*.04,-1.03,.27,.019,.198,.01,black)
 terminals('plc',-1.213,7,graphite)
 box('io',-.415,-1.051,-.043,.812,.789,.356,black)
 const ioLight=[]
 for(let i=-1;i<=1;i++){
  const x=-.415+i*.259
  box('io',x,-1.047,.183,.245,.751,.109,graphite,.008)
  mark('io',x,-.771,.24,.213,['IN','IN','OUT'][i+1],.118,i===1?'#a25724':'#17608a')
  for(let j=0;j<4;j++){
   const y=-.899-j*.089
   box('io',x+.048,y,.244,.057,.016,.012,alloy)
   ioLight.push(lit('io',x-.037,y,.25,.054,.042,j%3===2?off:green))
  }
  terminals('io',x,2,teal)
 }
 for(let i=0;i<4;i++){
  const x=.188+i*.165
  box('relay',x,-1.04,-.033,.154,.743,.355,slate)
  box('relay',x,-1.03,.171,.138,.515,.098,ivory,.008)
  box('relay',x,-1.08,.222,.107,.273,.014,i<2?teal:blue)
  for(const y of [-.71,-1.351])screw('relay',x,y,.148)
  for(const y of [-.857,-.902])box('relay',x,y,.223,.094,.024,.01,graphite)
 }
 box('relay',.435,-.774,.195,.607,.124,.072,graphite)
 mark('relay',.435,-.774,.232,.56,'RELAY')
 const alarm=lit('relay',.188,-.902,.235,.098,.072,off)
 terminals('relay',.434,7,slate)
 box('network',1.221,-1.051,-.009,.701,.764,.403,coal,.011)
 box('network',1.221,-1.045,.215,.659,.726,.054,graphite)
 mark('network',1.221,-.779,.244,.575,'LAN',.123)
 const leds=[]
 for(let n=0;n<5;n++){
  const x=1.016+(n%3)*.2,y=-.977-Math.floor(n/3)*.223
  box('network',x,y,.256,.18,.148,.037,alloy)
  box('network',x,y,.283,.147,.093,.033,black)
  box('network',x,y+.052,.282,.062,.021,.019,black)
  if(n>=3){
   box('network',x,y-.016,.305,.117,.103,.069,teal)
   cable('network',[[x,y-.04,.34],[x,y-.142,.349],[x,-1.524,.347],[x+.046,-1.579,.286],[x+.112,-1.601,-.144]],.029,blue)
   leds.push(lit('network',x+.067,y+.059,.286,.031,.025,green))
  }else for(let j=-2;j<=2;j++)box('network',x+j*.024,y-.029,.301,.011,.024,.006,gold)
 }

 // Keep textured faceplates and animation elements independent, but
 // combine stationary hardware into one draw call per device and finish.
 const groups=new Map()
 for(const m of root.children.slice()){
  if(m.material.isMeshBasicMaterial)continue
  const id=m.userData.id,c=m.material.color.getHex(),key=id+'/'+c
  if(!groups.has(key))groups.set(key,{id,c,p:[],n:[],idx:[]})
  const {p,n,idx}=groups.get(key),off=p.length/3
  m.updateMatrix()
  const g=m.geometry.applyMatrix4(m.matrix)
  p.push(...g.attributes.position.array)
  n.push(...g.attributes.normal.array)
  for(let j=0;j<(g.index?.count??g.attributes.position.count);j++)idx.push(off+(g.index?g.index.getX(j):j))
  root.remove(m);g.dispose();m.material.dispose()
 }
 for(const {id,c,p,n,idx} of groups.values()){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setIndex(idx)
  mesh(id,g,c)
 }
 const period=7
 let mode='normal',phase=0,change=null
 const color=(m,c)=>m.material.color.setHex(c)
 function setMode(next,animate=false){
  const angle=pointer.rotation.z,y=pumpTrips[0].lever.position.y
  change=animate&&mode!==next?{angle,y,start:phase}:null
  mode=next
  const b=next==='transfer',trip=next==='trip'
  for(const {s,m} of feeds)color(m,s===-1&&b?red:green)
  sourceLights.forEach((m,i)=>color(m,i===Number(b)?cyan:off))
  pointer.rotation.z=b?.76:-.76
  for(const {id,lever,flag,contact} of pumpTrips){
   const fault=trip&&id==='pump1'
   lever.position.y=fault?-.039:.015
   color(lever,fault?red:graphite)
   color(flag,fault?red:green)
   color(contact,fault?red:green)
  }
  color(status[2],trip?red:off);color(ioLight[0],trip?red:green)
  color(alarm,trip?red:off)
  update(phase)
 }
 function update(t){
  phase=t
  // The selector opens one side before closing the other. An overcurrent
  // on the pump circuit moves only the breaker, leaving the source alone.
  let disconnected=false
  if(change){
   const elapsed=(t-change.start+1)%1*period
   const end=mode==='transfer'?.76:-.76
   const travel=Math.abs(end-change.angle)>.001
   const trip=mode==='trip'?-.039:.015
   pointer.rotation.z=change.angle+(end-change.angle)*ease(elapsed/.56)
   pumpTrips[0].lever.position.y=change.y+(trip-change.y)*ease(elapsed/.24)
   disconnected=travel&&elapsed<.54
   sourceLights.forEach((m,i)=>color(m,!disconnected&&i===Number(mode==='transfer')?cyan:off))
   if(elapsed>=(travel?.56:.24))change=null
  }
  for(const {path,core,sparks,live} of traces){
   const powered=!disconnected&&live(mode)
   color(core,powered?cyan:graphite)
   for(let i=0;i<sparks.length;i++){
    const m=sparks[i],f=(t*4+i/sparks.length)%1
    m.visible=powered
    if(!powered)continue
    path.getPointAt(f,m.position)
    m.position.z+=.041
    m.scale.setScalar(.033*Math.min(1,f*18,(1-f)*18))
   }
  }
  const glow=(m,v)=>m.material.color.setRGB(.04,.23+v*.68,.14+v*.26)
  glow(status[1],.5-.5*Math.cos(8*Math.PI*t))
  for(let j=0;j<2;j++){
   glow(leds[j],.5+.5*Math.sin(Math.PI*(16*t+j)))
   glow(ioLight[5+4*j],.5+.5*Math.sin(Math.PI*(6*t+j)))
  }
 }
 setMode('normal')
 return {root,span:4.18,yaw:-.185,el:.134,period,update,setMode}
}
