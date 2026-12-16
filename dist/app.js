import {flight,ease,panelChange} from './travel.js'
import * as T from './three.js'
import {projectArrows,paintArrows} from './arrows.js'
import {build,supply,hot} from './model.js'
import {renderer} from './graphics.js'
import {systemMarkers,clearMarkers} from './markers.js'
import {inspect,openings} from './inspection.js'
import {bypassDrive} from './bypass.js'
import {description} from './content.js'

const $=id=>document.getElementById(id)
const {group,parts,routes,doors}=build()
let canvas=$('model')
const stage=$('stage'),flow=$('flow'),ctx=flow.getContext('2d'),panel=$('panel'),tip=$('tip')
const insideIcon=$('insideIcon')
let draw=renderer(canvas,group)
const camera=new T.OrthographicCamera(-1,1,1,-1,.05,150)
const V=(...p)=>new T.Vector3(...p),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const index=['cduA','trainA','cdusupply','supply','branchA1','shutA1','rackA1','plateA1','rropeA1','evA1','return','air','vent-r','buffer','cdureturn','exp','drain','drain-a','bypass']
const shutoff=id=>['shut','rshut'].includes(parts[id]?.kind)
const paired=(a,b)=>shutoff(a)&&shutoff(b)&&a.slice(-2)===b.slice(-2)
const insideKeys=['filter','pump','hx','facility','plc','vfd','crope']
const insideViews=insideKeys.filter(kind=>openings[kind])
const nextView=kind=>insideViews[(insideViews.indexOf(kind)+1)%insideViews.length]
const viewNames={filter:'Strainer',pump:'Pump',hx:'Heat exchanger',plc:'Control panel',vfd:'VFD'}
const rackKinds=['branch','shut','rack','plate','rrope','ev','rshut']
const rackInterior=['plate','rrope']
let isolated='',rackOpen=false
const sections=index.filter(id=>openings[parts[id].kind])
const systemLabel=stage.getAttribute('aria-label')
const world=$('world')
let outgoing=null,cutLevel=0,oldLevel=0,worldLevel=1,overview=null,highlight=''
let cut=null,cutParent='',sectionRack='A1',ventChoice='vent-r',plateIndex=-1
const trail=[]
let sectionSlot=-1
let autoFit=true,unit='',field={spans:[],ends:[]}
const layout=systemMarkers(parts,activateMarker,group)
const names={cdu:'CDU',train:'CDU train',rack:'IT rack',shut:'Rack shutoff valves'}
const onMobile=()=>matchMedia('(max-width:760px)').matches&&!matchMedia('(max-height:500px) and (orientation:landscape)').matches
let W,H,dpr,view,animation,dirty=true,quick=false,idle,hover='',chosen='',playing=!reduce.matches,clock=.177,last=0,low=false,menu=false,active=[]
const direction=v=>V(Math.sin(v.yaw)*Math.cos(v.el),Math.sin(v.el),Math.cos(v.yaw)*Math.cos(v.el))
const right=v=>V(Math.cos(v.yaw),0,-Math.sin(v.yaw))
const up=v=>direction(v).cross(right(v))
let extents
function homeView(orbit=null){
 const tall=H/W>1.25
 const base=orbit?{yaw:orbit.yaw,el:orbit.el}:{yaw:tall?-1.19:-.572,el:tall?.83:.316}
 const R=right(base),U=up(base)
 let lx=Infinity,hx=-Infinity,ly=Infinity,hy=-Infinity
 if(!extents){
   extents=[]
   for(const m of group.children){
     if(m.userData.layer==='inside'||m.userData.layer==='interior')continue
     const b=m.geometry.boundingBox
     if(!b||m.material.map)continue
     for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])extents.push(V(x,y,z))
   }
 }
 for(const p of extents){
   const h=p.dot(R),v=p.dot(U)
   lx=Math.min(lx,h);hx=Math.max(hx,h);ly=Math.min(ly,v);hy=Math.max(hy,v)
 }
 const target=V(0,1.95,0)
 target.addScaledVector(R,(lx+hx)*.5-target.dot(R));target.addScaledVector(U,(ly+hy)*.5-target.dot(U))
 const size=Math.min((W*(tall?.959:.91))/(hx-lx), (H-67)*.911/(hy-ly))
 return {...base,target,scale:size,cx:W/2,cy:(H-53)*.5}
}
function detailView(id){
 let p=parts[id]
 if(cut&&p.kind==='plate'&&plateIndex>=0){
   const [x,,z]=p.spot
   p={...p,spot:[x,.529+.482*plateIndex,z],span:.93}
 }
 if(unit&&id==='cdu'+unit)p={...p,yaw:-1.483,el:.19,span:3.53,spot:[-5.85,1.367,p.spot[2]]}
 if(rackOpen&&p.kind==='rack'&&!cut){
   const [x,,z]=p.spot
   p={...p,spot:[x,1.31,z+Math.sign(z)*.68],span:3.13,el:.13,yaw:z>0?-.145:Math.PI-.145}
 }
 if(shutoff(id)){
   const [x,,z]=parts['rack'+id.slice(-2)].spot
   // One view for the pair, including the Energy Valve below the return.
   p={spot:[x,3.36,z+Math.sign(z)*.145],span:1.56,el:.14,yaw:z>0?-.16:Math.PI-.16}
 }else if(isolated){
   const [x,,z]=parts['rack'+isolated].spot
   p={spot:[x,2.075,z+Math.sign(z)*.42],span:4.61,el:.158,yaw:z>0?-.20:Math.PI-.20}
 }
 const mobile=onMobile(),box=panel.getBoundingClientRect()
 const controls=$('controls').getBoundingClientRect()
 const available=mobile?W:box.left,upper=mobile?controls.bottom+4:0,lower=mobile?box.top:controls.top-2
 const aw=Math.max(available-20,120),ah=Math.max(lower-upper-14,92)
 let scale=Math.min(aw,ah)/p.span
 if(['supply','return'].includes(id))scale=Math.min(aw/p.span,ah/(id==='return'?5.77:4.25))
 return {target:V(...p.spot),scale,el:p.el,yaw:p.yaw,cx:available/2,cy:(upper+lower)/2}
}
let shown=null,gliding=false,minScale=0
function dropOutgoing(){
 outgoing?.dispose();outgoing=null;oldLevel=0
}
function setWorld(value){
 worldLevel=value
 world.style.opacity=String(value)
}
function wash(q){
 for(const mesh of active){
   const data=mesh.userData
   data.wash=mix(data.from??0,data.to??0,q)
 }
}
function settle(){
 dropOutgoing()
 setWorld(cut?0:1)
 cutLevel=cut?1:0
 animation=null
 wash(1)
 stage.classList.remove('travelling')
}
function interrupt(){
 if(!animation)return
 view=cut?animation.end:{...shown,target:shown.target.clone()}
 settle();request()
}
function moveTo(to,instant=false){
 gliding=false
 hideTip()
 if(instant||!view||reduce.matches){settle();view=to;request(false);return}
 const start=shown||view
 const move=flight(start,to,Math.min(W,H))
 const direct=!!(cut&&outgoing),same=start.target.distanceTo(to.target)<.04
 const duration=direct?595:Math.max(cut||outgoing?690:0,move.duration+(cut||outgoing?155:0))
 animation={move,end:to,elapsed:0,prev:performance.now(),duration,old:oldLevel,
            initial:worldLevel,entry:direct?.10:same?.05:.45,exit:direct?.86:same?.92:.48}
 if(to!==shown){
   stage.classList.add('travelling')
   clearMarkers()
 }
}
function advance(t){
 const a=animation
 // Protect the first frame from setup cost. Keep real elapsed time even
 // on slower renderers, bounding only outright stalls and tab resumes.
 a.elapsed+=clamp(t-a.prev,0,a.elapsed?Math.max(105,a.duration*.22):65);a.prev=t
 const f=clamp(a.elapsed/a.duration,0,1)
 const enter=ease((f-a.entry)/(1-a.entry)),exit=ease(f/a.exit)
 view=a.move.pose(f)
 wash(ease(f))
 cutLevel=cut?enter:0
 setWorld(cut?a.initial*(1-enter):a.initial+(1-a.initial)*exit)
 if(outgoing){
   oldLevel=a.old*(1-exit)
   if(oldLevel>.001)outgoing.tick(t,oldLevel)
   else dropOutgoing()
 }
 if(f>=1){view=a.end;settle()}
 else if(f>.78)stage.classList.remove('travelling')
 request(f<1)
}
function request(fast=true){
 dirty=true;quick=fast;clearTimeout(idle)
 if(fast&&!animation)idle=setTimeout(()=>{quick=false;dirty=true},115)
}
function render(dt){
 if(gliding&&shown&&!reduce.matches){
   const k=1-Math.exp(-Math.max(.001,dt)*29)
   const delta=Math.max(Math.abs(view.yaw-shown.yaw)*550,Math.abs(view.el-shown.el)*550,Math.abs(Math.log(view.scale/shown.scale))*500,shown.target.distanceTo(view.target)*view.scale)
   if(delta<.14)gliding=false
   else{
     for(const key of ['yaw','el','cx','cy'])shown[key]=mix(shown[key],view[key],k)
     shown.target.lerp(view.target,k)
     shown.scale=Math.exp(mix(Math.log(shown.scale),Math.log(view.scale),k))
   }
 }else gliding=false
 if(!gliding)shown={...view,target:view.target.clone()}
 const v=shown
 const ratio=draw.gpu?Math.min(Math.max(1.25,dpr),Math.sqrt(3500000/(W*H))):
   quick||gliding?Math.min(1,Math.sqrt(540000/(W*H))):Math.min(Math.max(1.5,dpr),Math.sqrt(3200000/(W*H)))
 const w=Math.round(W*ratio),h=Math.round(H*ratio)
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 camera.left=-v.cx/v.scale;camera.right=(W-v.cx)/v.scale
 camera.top=v.cy/v.scale;camera.bottom=-(H-v.cy)/v.scale
 camera.position.copy(v.target).addScaledVector(direction(v),50)
 camera.lookAt(v.target);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 const retain=!cut&&chosen==='bypass'&&!animation&&!gliding
 draw(camera,quick||gliding,clock,drive,v.scale,draw.gpu||retain)
 if(!cut&&!doors.moving&&!stage.classList.contains('travelling'))layout(camera,W,H,chosen,unit,chosen?panel.getBoundingClientRect():null,onMobile(),isolated,rackOpen)
 if(!draw.gpu)field=projectArrows({routes,view:v,normal:direction(v),R:right(v),U:up(v),draw,rx:w/W,ry:h/H,drive,
  visible:({layer,id})=>layer==='interior'||layer==='inside'?doors.inside(id):true,
  related:(id,layer,route)=>highlight?pathMatches(id,route):!chosen||isRelated(id,chosen,layer)})
 dirty=gliding
}
function resize(){
 const before=W
 autoFit=!chosen;W=stage.clientWidth;H=stage.clientHeight;dpr=Math.min(2,window.devicePixelRatio||1)
 minScale=homeView().scale*.50
 if(draw.gpu)flow.hidden=true
 else{flow.width=Math.round(W*dpr);flow.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
 if(overview&&before)overview=homeView(overview)
 if(cut)cut.resize(W,H,onMobile(),panel.getBoundingClientRect())
 moveTo(chosen?detailView(chosen):homeView(before?shown:null),true)
 if(cut)shown=view
}
function flowFrame(){
 ctx.clearRect(0,0,W,H)
 paintArrows(ctx,field,clock,drive)
}
// The flags rotate around their actuator shafts as a pair. The state
// belongs to this rack only, independent of the coolant animation clock.
const closedColor=new T.Color(0xff5947)
const flags=group.children.filter(m=>m.userData.layer==='aligned').map(mesh=>({
 mesh,pivot:mesh.geometry.boundingSphere.center.clone(),q:0,target:0
}))
function turnFlags(dt){
 let turning=false
 for(const flag of flags){
   if(flag.q===flag.target)continue
   const {mesh,pivot,target}=flag
   const delta=clamp(target-flag.q,-dt/.55,dt/.55)
   flag.q=reduce.matches?target:clamp(flag.q+delta,0,1)
   const step=ease(flag.q)
   mesh.rotation.z=-step*Math.PI/2*Math.sign(pivot.z)
   mesh.position.copy(pivot).applyQuaternion(mesh.quaternion).negate().add(pivot)
   mesh.material.color.copy(mesh.userData.original).lerp(closedColor,step)
   turning=true
 }
 if(turning)request(flags.some(f=>f.q!==f.target))
}
// One demand command drives the full loop and the close-up. No panel
// rebuild or camera movement is needed when the user changes direction.
const drive=bypassDrive()
let manualDemand=false
const bypassMeshes=group.children.filter(m=>m.userData.id==='bypass')
const pointer=bypassMeshes.find(m=>m.userData.layer==='pointer')
const spindle=pointer.geometry.boundingSphere.center
const crossover=bypassMeshes.find(m=>m.userData.route)
const cooling=new T.Color(supply),lit=new T.Color(0x6ed7c7)
const lamps=bypassMeshes.filter(m=>m.userData.layer.startsWith('lamp'))
function updateSwitch(){
 $('demo').setAttribute('aria-checked',String(drive.auto?drive.reduced:low))
 $('autoDemand').setAttribute('aria-pressed',String(drive.auto))
}
function positionValve(){
 const q=drive.open
 pointer.rotation.y=q*Math.PI/2
 pointer.position.copy(spindle).applyQuaternion(pointer.quaternion).negate().add(spindle)
 crossover.material.color.lerpColors(crossover.userData.original,cooling,q)
 for(const lamp of lamps){
   const index=Number(lamp.userData.layer.slice(4))
   lamp.material.color.lerpColors(lamp.userData.original,lit,ease(q*7-index))
 }
}
function advanceDemand(dt){
 const inspecting=cut&&chosen==='bypass'
 const run=inspecting?cut.playing:playing&&(!cut||worldLevel>.001)
 const previous=drive.reduced
 const changed=drive.tick(dt,low,run,reduce.matches)
 if(drive.auto&&previous!==drive.reduced)updateSwitch()
 if(!changed)return
 positionValve()
 if(worldLevel<=.001)return
 if(!dirty&&!quick&&!animation&&draw.updateValve?.()){
   if(!playing)flowFrame()
 }else if(!dirty)request(false)
}
function tick(t){
 const dt=last?Math.max(0,Math.min(.09,(t-last)/1000)):0
 last=t
 if(animation)advance(t)
 if(doors.tick(dt))request(doors.moving)
 turnFlags(dt)
 advanceDemand(dt)
 if(cut){
   if(cutLevel>0)cut.tick(t,cutLevel)
   if(worldLevel<=.001){
     shown=view
     requestAnimationFrame(tick);return
   }
 }
 if(draw.gpu&&draw.overloaded(t,playing||dirty)){
   ({canvas,draw}=draw.fallback())
   flow.hidden=false
   flow.width=Math.round(W*dpr);flow.height=Math.round(H*dpr)
   ctx.setTransform(dpr,0,0,dpr,0,0)
   dirty=true
 }
 if(playing)clock+=dt
 const changed=dirty
 if(changed)render(dt)
 else if(playing&&draw.gpu)draw(camera,false,clock,drive,shown.scale,false)
 if(!draw.gpu&&(changed||playing))flowFrame()
 requestAnimationFrame(tick)
}
const isOpen=id=>!!chosen&&(!!isolated||rackOpen||rackInterior.includes(parts[chosen]?.kind))&&id.slice(-2)===chosen.slice(-2)
function isRelated(id,key,layer){
 if(!key)return false
 if(id===key||parts[id].header===key)return true
 if(isolated&&id.endsWith(isolated)&&rackKinds.includes(parts[id].kind))return true
 if(unit&&key==='cdu'+unit&&parts[id].unit===unit)return true
 if(parts[id].kind==='train'){
   if(key==='cdureturn')return layer!=='feed'
   if(key==='cdusupply')return layer!=='inlet'
 }
 if(key==='supply'&&id==='cdusupply')return true
 if(key==='return'&&id==='air')return true
 if(key==='air'&&id==='vent-a'||parts[id].vessel===key)return true
 if(key==='exp'&&id==='cdureturn')return true
 if(key==='bypass'&&['supply','return'].includes(id))return true
 const type=parts[key].kind,n=key.slice(-2)
 if(shutoff(key))return paired(id,key)||id==='branch'+n||id==='ev'+n
 if(type==='branch')return id==='shut'+n||id==='rshut'+n||id==='ev'+n
 if(type==='rack')return id==='plate'+n||id==='rrope'+n
 if(type==='ev')return id==='branch'+n
 if(type==='train')return id==='cdu'+key.slice(-1)
 return false
}
const pathType=p=>['vent-s','vent-cs'].includes(p.id)||['supply','cdusupply','shut'].includes(p.kind)?'supply':
   ['return','rshut','ev','air','vent','drain','cdureturn','buffer','pump','filter','exp'].includes(p.kind)?'return':''
function pathMatches(id,route){
 if(route)return route.mode==='bypass'||(route.c===(highlight==='supply'?supply:hot))
 return pathType(parts[id])===highlight||['cdu','rack','bypass'].includes(parts[id].kind)
}
function choosePath(name){
 highlight=highlight===name?'':name
 for(const key of ['supply','return'])$(key+'Key').setAttribute('aria-pressed',String(highlight===key))
}
for(const key of ['supply','return'])$(key+'Key').onclick=()=>{
 if(chosen)return
 interrupt()
 choosePath(key);sceneState(true)
 moveTo(shown||view)
 if(animation)animation.duration=290
}
function sceneState(animate=false){
 doors.set(unit||(isOpen(chosen)?chosen.slice(-2):''),reduce.matches)
 active=[]
 // A stopped branch has no supply, return, manifold or cold plate flow.
 // This state belongs only to the current rack isolation illustration.
 for(const route of routes)route.stopped=!!isolated&&route.mode==='rack'&&route.id.endsWith(isolated)
 for(const f of flags)f.target=Number(!!isolated&&f.mesh.userData.id.endsWith(isolated))
 for(const mesh of group.children){
   const {id,layer,original}=mesh.userData
   mesh.visible=mesh.userData.side?doors.shown(id):layer==='interior'||layer==='inside'?doors.inside(id):true
   if(!mesh.visible)continue
   active.push(mesh)
   const c=mesh.material.color
   if(layer!=='aligned')c.copy(original)
   const data=mesh.userData
   data.from=data.wash||0
   data.to=0
   if(chosen&&!isRelated(id,chosen,layer)){
    if(mesh.material.map){mesh.visible=false;active.pop();continue}
    const nearby=unit&&(id==='cdu'+unit||parts[id].unit===unit)
    const adjacent=chosen.slice(-2)===id.slice(-2)&&rackKinds.includes(parts[id].kind)
    data.to=(nearby||adjacent) ? .42 : .79
   }
   if(highlight&&!pathMatches(id,data.route))data.to=.81
   else if(highlight&&['cdu','rack'].includes(parts[id]?.kind))data.to=.46
   if(draw.gpu&&hover===id&&layer!=='aligned'){data.to=0;c.copy(original).multiplyScalar(1.15).addScalar(.026)}
   data.wash=animate?data.from:data.to
 }
 if(drive.open)positionValve()
 request(false)
}
function populate(slot=-1){
 const p=parts[chosen],desc=description(p)
 const open=!!unit&&p.kind==='cdu'
 const insideRack=rackOpen&&p.kind==='rack'
 const viewingInside=document.body.classList.contains('inspect')
 $('overview').hidden=viewingInside
 $('name').textContent=open?'Inside CDU '+unit:insideRack?'Inside rack '+chosen.slice(-2):p.vessel?parts[p.vessel].name+' drain':p.name
 $('importance').hidden=!!isolated||open||insideRack||viewingInside
 $('why').textContent=desc[3]
 // On touch screens the pointer can't remain over a marker to identify
 // which rack, pump or header the current view belongs to.
 let location=''
 if(!isolated&&!open){
   if(p.unit)location='CDU '+p.unit+(['pump','vfd'].includes(p.kind)&&slot>=0?' · Pump P'+(slot+1):'')
   else if(p.kind==='cdu')location='CDU '+chosen.at(-1)
   else if(p.kind!=='rack'&&rackKinds.includes(p.kind)){
     location='Rack '+chosen.slice(-2)+(p.kind==='plate'&&slot>=0?' · Plate '+(slot+1):'')
   }else if(p.header)location=parts[p.header].name
   else if(chosen==='vent-a')location='Air separator'
 }
 $('location').hidden=!location
 $('location').textContent=location
 const title=openings[p.kind]
 const cabinet=$('cabinet')
 const lookInside=!viewingInside&&!isolated&&!open&&!insideRack&&(!!title||p.kind==='cdu'||p.kind==='rack')
 cabinet.classList.toggle('look-inside',lookInside)
 cabinet.title=lookInside?'Look inside '+$('name').textContent:''
 cabinet.hidden=!(lookInside||viewingInside||p.unit||open||insideRack)
 cabinet.textContent=lookInside?'Look inside':p.unit?'Back to open CDU '+unit:insideRack?'Close rack '+chosen.slice(-2):'Close CDU '+unit
 if(lookInside||((open||insideRack)&&!isolated)){
   if(lookInside)cabinet.prepend(insideIcon)
   $('entry').append(cabinet)
 }else $('actions').prepend(cabinet)
 $('backUnit').hidden=!(p.unit&&title)
 if(p.unit&&title)$('backUnit').textContent='Back to CDU '+unit
 const row=chosen.slice(-2)
 const pair=shutoff(chosen)
 if(pair){
   $('name').textContent='Rack '+row+' shutoffs'
   $('location').hidden=true
 }
 $('pair').hidden=!pair&&!isolated
 if(pair||isolated){
   $('valveStates').classList.toggle('closed',!!isolated)
   $('valveStates').classList.toggle('reverse',row[0]==='B')
   $('supplyState').textContent=$('returnState').textContent=isolated?'Closed':'Open'
 }
 const isolateHost=pair||isolated?$('pair'):$('actions')
 if($('isolate').parentElement!==isolateHost)isolateHost.append($('isolate'))
 const links=open?insideKeys:insideRack?['plate','rrope']:p.kind==='branch'?['shut','ev']:[]
 $('insideGroup').hidden=!links.length||!!isolated
 if(links.length){
  if(open)desc[0]='The control panel sits above the two pump drives.'
  $('groupHeading').textContent=open?'Inside the cabinet':p.kind==='rack'?'Inside the rack':'Valves on this rack'
  $('internals').replaceChildren()
  for(const kind of links){
   const id=kind+(open?unit:row),b=document.createElement('button')
   b.textContent=shutoff(id)?names.shut:parts[id].name
   b.onclick=()=>kind==='plate'?openSection(id):select(id)
   $('internals').append(b)
  }
 }
 const sense=p.kind==='rrope'||p.kind==='crope'
 if(p.kind==='rrope'||p.kind==='plate'){
   $('backUnit').hidden=false
   $('backUnit').textContent='Back to rack '+row
 }
 $('isolate').hidden=!rackKinds.includes(p.kind)||viewingInside||p.kind==='plate'||(p.kind==='rack'&&!insideRack&&!isolated)
 $('isolate').textContent=isolated?'Reset demonstration':'Show rack isolation'
 $('howTitle').textContent=isolated?'What closed':pair?'How they work together':sense?'How it detects a leak':'How it works'
 $('whereTitle').textContent=isolated?'What stays connected':sense?'Why it’s here':'In the loop'
 if(isolated){
   $('name').textContent='Rack '+isolated+' isolated'
   desc[0]='A leak alarm closed both valves and stopped flow to this rack.'
   desc[1]='The red bars show both valves closed. The blue valve blocks incoming coolant. The orange valve stops backflow from the return header through the Energy Valve.'
   desc[2]='The other racks continue to circulate coolant. The isolated rack can still contain pressurized liquid.'
   $('cabinet').hidden=$('backUnit').hidden=true
 }
 ;['purpose','how','where'].forEach((id,i)=>$(id).textContent=desc[i])
 $('demand').hidden=$('demo').hidden=chosen!=='bypass'
 $('autoDemand').hidden=chosen!=='bypass'||!viewingInside
 if(chosen==='bypass')updateSwitch()
 for(const button of $('items').children)button.setAttribute('aria-current',String(p.kind==='drain'?button.dataset.id===chosen:parts[button.dataset.id].kind===(pair?'shut':p.kind)))
 $('copy').scrollTop=0
}
function endSection(closing=false){
 const combined=1-(1-oldLevel)*(1-cutLevel)
 cut.detach(closing)
 if(!reduce.matches&&cutLevel>oldLevel){
   dropOutgoing();outgoing=cut;oldLevel=cutLevel
 }else cut.dispose()
 if(outgoing)oldLevel=combined
 cut=null;cutLevel=0
 document.body.classList.remove('inspect')
 stage.setAttribute('aria-label',systemLabel)
 $('copy').setAttribute('aria-live','polite')
 $('home').title='Fit system (Esc)';$('home').setAttribute('aria-label','Fit system')
 play(playing)
}
function activateMarker(id,slot=-1){
 const p=parts[id]
 // Exterior markers stop at the overview, including switches to another
 // device. Markers already inside a rack or CDU keep their direct action.
 if(id!==chosen&&!p.unit&&!rackInterior.includes(p.kind)){select(id);return}
 if(p.kind==='cdu'||p.kind==='rack')select(id,true)
 else if(openings[p.kind])openSection(id,'',slot)
 else select(id)
}
function reveal(){
 if(reduce.matches||!chosen)return
 for(const el of [$('name'),$('copy')]){
   el.getAnimations().forEach(a=>a.cancel())
   el.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],
     {duration:275,easing:'cubic-bezier(.18,.72,.26,1)'})
 }
}
// Store only view data. The outgoing cutaway and its renderer are disposed
// as usual. Returning to an ancestor also unwinds explicit parent links.
function remember(id,mode,returning){
 $('back').hidden=false
 if(!chosen&&!overview){
   const v=shown||view
   overview={...v,target:v.target.clone(),autoFit}
 }
 if(highlight)choosePath('')
 if(!chosen||returning)return
 const current=cut?'cut':rackOpen||chosen==='cdu'+unit?'cabinet':'overview'
 if(chosen===id&&current===mode)return
 const ancestor=trail.findIndex(page=>page.id===id&&page.mode===mode)
 if(ancestor>=0){trail.length=ancestor;return}
 const v=animation?.end||view
 trail.push({id:chosen,mode:current,scroll:$('copy').scrollTop,low,manualDemand,isolated,
   sectionRack,ventChoice,parent:cutParent,slot:sectionSlot,inside:cut?.snapshot(),
   camera:cut?null:{...v,target:v.target.clone()},width:W,height:H})
}
function goBack(){
 if(!chosen)return
 toggleMenu(false);hideTip()
 // Stepping through internal parts stays at the same level.
 if(cut?.leavePart())return
 if(isolated){$('isolate').click();return}
 if(low&&!cut){$('demo').click();return}
 const page=trail.pop()
 if(!page){
   select('')
   stage.focus({preventScroll:true})
   return
 }
 sectionRack=page.sectionRack;ventChoice=page.ventChoice
 if(page.inside)openSection(page.id,page.parent,page.slot,page)
 else select(page.id,page.mode==='cabinet',false,page)
}
$('back').onclick=goBack
function closeSection(){
 if(cutParent)openSection(cutParent)
 else select(chosen)
}
function openSection(id,parent='',slot=-1,returning=null){
 const finishPanel=panelChange(panel)
 remember(id,'cut',returning)
 panel.hidden=false;panel.inert=false;document.body.classList.add('detail')
 clearMarkers()
 toggleMenu(false);hideTip();hoverEvent=null;hover=''
 if(cut)endSection()
 cutParent=parent;sectionSlot=slot
 const p=parts[id]
 const sameBypass=id==='bypass'&&chosen===id
 manualDemand=sameBypass?manualDemand:returning?.manualDemand??false
 low=sameBypass?low:returning?.low??false
 drive.automatic(id==='bypass'&&!manualDemand)
 unit=p.unit||'';rackOpen=false;chosen=id;isolated=''
 plateIndex=p.kind==='plate'?slot:-1
 if(p.kind==='ev'||p.kind==='plate')sectionRack=id.slice(-2)
 if(p.kind==='vent')ventChoice=id
 document.body.classList.add('inspect')
 panel.classList.add('cut-info')
 $('copy').setAttribute('aria-live','off')
 populate(slot)
 $('middle').append($('cabinet'))
 $('cabinet').textContent=parent?'Back':'Overview'
 $('cabinet').title=parent?'Back to '+parts[parent].name:p.name+' overview'
 $('home').title='Reset cutaway view';$('home').setAttribute('aria-label','Reset cutaway view')
 $('previous').textContent=unit?'CDU '+unit:'Previous'
 $('next').textContent=unit?viewNames[nextView(p.kind)]:'Next'
 if(p.kind==='plate'){
   $('name').textContent='Cold plate'
   $('cabinet').textContent='Rack '+sectionRack
   $('cabinet').title='Back to rack '+sectionRack
 }
 if(unit){
   $('backUnit').hidden=true
   if(p.kind==='pump')$('name').textContent='Circulation pump'
   if(p.kind==='vfd')$('name').textContent='Pump drive (VFD)'
 }
 stage.setAttribute('aria-label',$('name').textContent+' cutaway. Select an internal part. Drag to tilt, scroll to zoom, shift-drag to pan. Escape closes the cutaway.')
 const layer=outgoing?.layer==='sectionCanvas'?'sectionAlt':'sectionCanvas'
 cut=inspect(p.kind,sameBypass?playing:!reduce.matches,child=>openSection(child,id),layer,id==='bypass'?drive:null)
 sceneState(true)
 moveTo(detailView(id))
 cut.resize(W,H,onMobile(),panel.getBoundingClientRect())
 if(returning)cut.restore(returning.inside)
 play(cut.playing)
 cut.tick(performance.now(),cutLevel);finishPanel();reveal()
 $('copy').scrollTop=returning?.scroll??0
}
function select(id,keep=false,reset=false,returning=null){
 if(paired(id,chosen)&&!returning){toggleMenu(false);return}
 const finishPanel=panelChange(panel)
 if(id)remember(id,keep&&['cdu','rack'].includes(parts[id].kind)?'cabinet':'overview',returning)
 else if(highlight)choosePath('')
 const restore=id||reset?null:overview
 if(!id){overview=null;trail.length=0;$('back').hidden=true}
 if(cut)endSection(!id)
 toggleMenu(false)
 hover='';hideTip()
 const sameBypass=id==='bypass'&&chosen===id
 if(!sameBypass){
   low=returning?.low??false
   manualDemand=returning?.manualDemand??false
 }
 drive.automatic(false)
 chosen=id;autoFit=!id&&(restore?.autoFit??true);isolated=returning?.isolated??''
 unit=parts[id]?.unit||(keep&&parts[id]?.kind==='cdu'?id.slice(-1):'')
 rackOpen=keep&&parts[id]?.kind==='rack'
 panel.hidden=!id;panel.inert=!id;document.body.classList.toggle('detail',!!id)
 if(id){
   panel.classList.remove('cut-info')
   $('mechanism').hidden=true
   $('previous').textContent='Previous';$('next').textContent='Next'
   populate()
 }else for(const el of $('items').children)el.removeAttribute('aria-current')
 sceneState(true)
 const cameraFits=returning&&returning.width===W&&returning.height===H
 moveTo(cameraFits?returning.camera:id?detailView(id):restore||homeView())
 finishPanel();reveal()
 if(returning)$('copy').scrollTop=returning.scroll
}
$('backUnit').onclick=()=>unit?select('cdu'+unit,true):select('rack'+chosen.slice(-2),true)
$('isolate').onclick=()=>{
 if(!chosen||cut||!rackKinds.includes(parts[chosen].kind))return
 const finishPanel=panelChange(panel)
 isolated=isolated?'':chosen.slice(-2)
 hover='';hoverEvent=null
 populate();sceneState(true)
 moveTo(detailView(chosen));finishPanel();reveal()
}
$('cabinet').onclick=()=>{
 if(cut&&parts[chosen].kind==='plate')select('rack'+sectionRack,true)
 else if(cut)closeSection()
 else if($('cabinet').classList.contains('look-inside'))activateMarker(chosen)
 else if(parts[chosen].unit)select('cdu'+unit,true)
 else select(chosen)
}
function next(n){
 if(cut?.step(n))return
 if(cut&&unit){
   if(n<0)select('cdu'+unit,true)
   else openSection(nextView(parts[chosen].kind)+unit)
   return
 }
 if(cut){
   const i=sections.includes(chosen)?sections.indexOf(chosen):sections.findIndex(id=>parts[id].kind===parts[chosen].kind)
   const dest=sections[(i+n+sections.length)%sections.length]
   openSection(['plateA1','evA1'].includes(dest)?dest.slice(0,-2)+sectionRack:dest==='vent-r'?ventChoice:dest)
   return
 }
 if(unit){
  const order=['cdu',...insideKeys],i=order.indexOf(parts[chosen].kind)
  select(order[(i+n+order.length)%order.length]+unit,true);return
 }
 const i=shutoff(chosen)?index.indexOf('shutA1'):index.includes(chosen)?index.indexOf(chosen):index.findIndex(k=>parts[k].kind===parts[chosen]?.kind)
 const id=index[(i+n+index.length)%index.length]
 let use=id
 if(chosen&&rackKinds.includes(parts[chosen].kind)&&id.endsWith('A1'))use=id.slice(0,-2)+chosen.slice(-2)
 if(chosen==='cduB'&&id==='trainA')use='trainB'
 if(chosen==='trainB'&&id==='cduA')use='cduB'
 select(use)
}
function toggleMenu(open){
 menu=open;$('menu').hidden=!open;$('list').setAttribute('aria-expanded',String(open));hideTip()
 if(open)$('items').querySelector('button').focus({preventScroll:true})
}
for(const id of index){
 const p=parts[id],b=document.createElement('button'),tag=document.createElement('small')
 b.dataset.id=id;b.textContent=p.vessel?parts[p.vessel].name+' drain':names[p.kind]||p.name;tag.textContent=shutoff(id)?'XV-S / XV-R':p.tag;b.append(tag)
 b.onclick=()=>{
   select(id)
   const action=$('cabinet')
   const target=action.classList.contains('look-inside')?action:$('close')
   target.focus({preventScroll:true})
 }
 $('items').append(b)
}
function play(run){
 if(cut)cut.play(run)
 else playing=run
 const title=(run?'Pause':'Play')+(cut?' cycle':' flow')
 $('play').dataset.state=run?'playing':'paused'
 $('play').querySelector('span').textContent=cut?(run?'Pause':'Play'):'Flow'
 $('play').setAttribute('aria-label',title);$('play').title=title+' (Space)'
 $('pauseicon').setAttribute('d',run?'M7 5h3v14H7zM14 5h3v14h-3z':'M6 4L20 12 6 20Z')
}
function setDemand(reduced){
 manualDemand=true
 low=reduced
 drive.automatic(false)
 updateSwitch()
}
$('demo').onclick=()=>{
 if(chosen==='bypass')setDemand(!(drive.auto?drive.reduced:low))
}
$('autoDemand').onclick=()=>{
 if(!cut||chosen!=='bypass')return
 if(drive.auto){setDemand(drive.reduced);return}
 manualDemand=false
 low=false
 drive.automatic(true)
 updateSwitch()
 if(!cut.playing)play(true)
}
$('play').onclick=()=>play(!(cut?cut.playing:playing))
$('home').onclick=()=>cut?cut.fit():select('',false,true)
$('close').onclick=()=>select('')
$('previous').onclick=()=>next(-1);$('next').onclick=()=>next(1)
$('cancel').onclick=()=>{toggleMenu(false);$('list').focus()}
$('list').onclick=()=>toggleMenu(!menu)
document.addEventListener('pointerdown',e=>{if(menu&&!e.target.closest('#list,#menu,#stage'))toggleMenu(false)})
const ray=new T.Raycaster(),coords=new T.Vector2()
function pick(x,y,pad=false){
 if(cut)return cut.pick(x,y,pad)
 const owned=draw.owner(x*canvas.width/W,y*canvas.height/H)
 if(owned||draw.gpu||!pad)return owned
 const pts=pad?[[0,0],[-5,0],[5,0],[0,-5],[0,5]]:[[0,0]]
 for(const [a,b] of pts){
  coords.set(2*(x+a)/W-1,1-2*(y+b)/H)
  ray.setFromCamera(coords,camera)
  const h=ray.intersectObjects(active,false).find(hit=>hit.object.visible)
  if(h)return h.object.userData.id
 }
 return ''
}
let pointers=new Map(),moved=false,down=null,hoverEvent,hoverFrame,pointing=null
function hideTip(){
 pointing?.classList.remove('pointing')
 pointing=null
 tip.hidden=true
 if(hover){hover='';if(!cut&&draw.gpu)sceneState()}
 stage.style.cursor='grab'
}
function hoverAt(){
 hoverFrame=0
 if(!hoverEvent||animation||(!cut&&doors.moving)||gliding||pointers.size||menu||panel.classList.contains('reading')||hoverEvent.target.closest('.pin'))return
 const {clientX:x,clientY:y}=hoverEvent,id=pick(x,y)
 if(id&&(id===(cut?cut.selected:chosen)||!cut&&paired(id,chosen))){hideTip();return}
 if(hover!==id){
   hover=id
   if(!cut&&draw.gpu)sceneState()
   if(id)tip.textContent=cut?cut.labels[id][0]:parts[id].name
 }
 tip.hidden=!id
 if(!id){stage.style.cursor='grab';return}
 stage.style.cursor='pointer'
 tip.style.left=clamp(x+13,5,W-tip.offsetWidth-6)+'px'
 tip.style.top=(y>53?y-tip.offsetHeight-12:y+19)+'px'
}
function zoom(amount,x,y){
 interrupt();autoFit=false;hideTip()
 if(cut){cut.magnify(amount,x,y);return}
 x??=view.cx;y??=view.cy
 const old=view.scale
 gliding=true
 view.scale=clamp(old*amount,minScale,Math.min(W,H)*2.5)
 const f=1/old-1/view.scale
 view.target.addScaledVector(right(view),(x-view.cx)*f).addScaledVector(up(view),(view.cy-y)*f)
 request()
}
$('less').onclick=()=>zoom(.79);$('more').onclick=()=>zoom(1/.79)
function pan(dx,dy){
 if(cut){cut.pan(dx,dy);return}
 autoFit=false
 view.target.addScaledVector(right(view),-dx/view.scale).addScaledVector(up(view),dy/view.scale)
}
function pinch(){
 const [a,b]=[...pointers.values()]
 return [Math.hypot(a[0]-b[0],a[1]-b[1])||1,(a[0]+b[0])/2,(a[1]+b[1])/2]
}
stage.addEventListener('pointerdown',e=>{
 if(menu){toggleMenu(false);return}
 const marker=e.target.closest('.pin')
 stage.setPointerCapture(e.pointerId);hideTip()
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 down={marker,x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button===2||e.button===1}
 moved=pointers.size>1
 stage.style.cursor='grabbing'
})
stage.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId)){
  // Only an actual mouse move over a new pin can show a preview label.
  // Tapping, clicking or moving the camera under the cursor cannot pin it.
  const pin=e.target.closest('.pin')
  if(pin!==pointing){
   hideTip()
   if(pin&&e.pointerType==='mouse'){
     pointing=pin
     pin.classList.add('pointing')
   }
  }
  if(pin){hoverEvent=null;return}
  if(e.pointerType==='mouse'){hoverEvent=e;if(!hoverFrame)hoverFrame=requestAnimationFrame(hoverAt)}
  return
 }
 const [x,y]=pointers.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y
 if(!moved&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<(e.pointerType==='touch'?9:4))return
 if(!moved)stage.classList.add('dragging')
 moved=true
 interrupt()
 if(!cut)gliding=true
 const before=pointers.size===2?pinch():null
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 if(before){
  const after=pinch();zoom(after[0]/before[0],after[1],after[2]);pan(after[1]-before[1],after[2]-before[2])
 }else if(down.pan)pan(dx,dy)
 else if(cut)cut.turn(dx,dy)
 else {view.yaw-=dx*.007;view.el=clamp(view.el+dy*.0055,.028,1.556);if(autoFit)view=homeView(view)}
 request()
})
function finish(e){
 if(!pointers.delete(e.pointerId))return
 if(!pointers.size){
  stage.classList.remove('dragging')
  stage.style.cursor='grab'
  if(!moved&&e.type==='pointerup'&&e.button===0){
   if(down.marker){if(down.marker.isConnected&&!down.marker.inert)down.marker.click();return}
   if(animation&&stage.classList.contains('travelling')||!cut&&doors.moving)return
   const id=pick(e.clientX,e.clientY,e.pointerType!=='mouse')
   if(cut)cut.focus(id)
   else if(id||chosen)select(id,(!!unit&&id==='cdu'+unit)||(rackOpen&&id===chosen))
  }else request(false)
 }
}
stage.addEventListener('pointerup',finish);stage.addEventListener('pointercancel',finish)
stage.addEventListener('lostpointercapture',finish)
stage.addEventListener('pointerleave',()=>{hoverEvent=null;if(!pointers.size)hideTip()})
stage.addEventListener('contextmenu',e=>e.preventDefault())
stage.addEventListener('wheel',e=>{
 e.preventDefault()
 zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-320,320)*.0014),e.clientX,e.clientY)
},{passive:false})
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='Escape'){if(menu){toggleMenu(false);$('list').focus()}else if(cut)closeSection();else if(isolated)$('isolate').click();else if(parts[chosen]?.kind==='rrope')select('rack'+chosen.slice(-2),true);else if(rackOpen)select(chosen);else if(unit)select('cdu'+unit,!!parts[chosen].unit);else select('')}
 else if(e.key==='p'||e.key==='P')toggleMenu(!menu)
 else if(e.key==='+'||e.key==='=')zoom(1.2)
 else if(e.key==='-')zoom(1/1.2)
 else if(e.key===' '&&e.target.tagName!=='BUTTON')play(!(cut?cut.playing:playing))
 else if(e.key.startsWith('Arrow')&&!menu){
  if(chosen&&['ArrowRight','ArrowLeft'].includes(e.key))next(e.key==='ArrowRight'?1:-1)
  else if(cut)cut.turn(0,e.key==='ArrowUp'?17:-17)
  else{
   interrupt();gliding=true;view.yaw+=e.key==='ArrowLeft'?.15:e.key==='ArrowRight'?-.15:0
   view.el=clamp(view.el+(e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0),.028,1.556);if(autoFit)view=homeView(view);request()
  }
 }else return
 e.preventDefault()
})
document.addEventListener('visibilitychange',()=>{last=0})
window.addEventListener('resize',resize)
sceneState();resize();play(playing);tick(performance.now())
