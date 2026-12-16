import * as T from './three.js'
import {ease,panelChange} from './travel.js'
import {guides} from './guides.js'
import {innerPoints} from './points.js'
import {renderer} from './graphics.js'
import {sectionMarkers,clearMarkers} from './markers.js'
import {buffer,expansion,vent,separator} from './sections.js'
import {energy} from './energy.js'
import {pump} from './pump.js'
import {exchanger} from './exchanger.js'
import {filter} from './filter.js'
import {plc} from './plc.js'
import {vfd} from './vfd.js'

import {bypass} from './bypass.js'
import {drain} from './drain.js'

import {coldPlate} from './coldplate.js'

const builders={plate:coldPlate,bypass,drain,buffer,exp:expansion,air:separator,vent,ev:energy,pump,hx:exchanger,filter,plc,vfd}
const $=id=>document.getElementById(id)
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const focusDuration=490
const compact=matchMedia('(max-width:960px), (any-pointer:coarse)')
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const openings={plate:'cold plate',bypass:'minimum-flow bypass valve',drain:'low-point drain',buffer:'buffer tank',exp:'expansion tank',vent:'high-point vent',air:'air separator',ev:'Energy Valve',pump:'pump',hx:'plate heat exchanger',filter:'return strainer',plc:'control panel',vfd:'pump drive'}

// A dedicated orthographic view. The loop keeps its previous pose and play state.
export function inspect(kind,run,openChild,layer='sectionCanvas',drive=null){
 const {root,span,yaw,el,period,update,isolate,portEnds,positionOf,setMode,motionBounds=[]}=builders[kind]()
 const {parts:labels,summary}=guides[kind]
 $('summary').textContent=summary
 let canvas=$(layer),retired=false,level=-1
 const bits=$('bits')
 let draw=renderer(canvas,root,true)
 const vesselDrain=kind==='air'?'drain-a':kind==='buffer'?'drain':''
 const markers=sectionMarkers(kind,labels,focus,vesselDrain?()=>openChild(vesselDrain):null,ownerAt)
 const cam=new T.OrthographicCamera(-1,1,1,-1,.02,80)
 let rect,spin=yaw,tilt=el,zoom=1,px=0,py=0,dirty=true,position=0,pose=[yaw,el,1,0,0],moving=false
 let flight=null,savedPose=null,navText
 let selected='',buttons={},prevTime=0,reading=false,overviewScroll=0
 const panel=$('panel'),copy=$('copy'),allParts=$('allParts'),partName=$('partName')
 allParts.onclick=()=>focus('')
 const ports=$('ports'),trace=$('trace'),modes=$('traceModes')
 const scenarios=$('panelModes')
 let scenario='normal'
 scenarios.hidden=!setMode
 if(setMode){
   for(const b of scenarios.children)b.onclick=()=>showScenario(b.dataset.mode,true)
   showScenario('normal')
 }
 function showScenario(mode,animate=false){
   if(selected)focus('')
   scenario=mode
   for(const b of scenarios.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
   setMode(mode,animate&&run&&!reduce.matches)
   $('summary').textContent=mode==='transfer'
     ? 'Feed A failed. The transfer switch disconnects A before connecting B. Feed B now powers both pump circuits and the controls.'
     :mode==='trip'
       ? 'The pump 1 breaker trips on overcurrent. An auxiliary contact alerts the PLC. Feed A still powers pump 2 and the controls.'
       : summary
   dirty=true
 }
 let previousOpen=-1
 let circuit=''
 const isPlate=kind==='plate'
 let spread=0,separate=false,lift=null
 const locate=positionOf?id=>positionOf(id,innerPoints[kind][id],spread):null
 $('plateViews').hidden=!isPlate
 function layerPose(expanded){
   separate=expanded
   $('coolantView').setAttribute('aria-pressed',String(!expanded))
   $('heatView').setAttribute('aria-pressed',String(expanded))
   lift={from:spread,to:Number(expanded),time:0}
   return expanded?[-.135,.38,1,0,0]:[yaw,el,1,0,0]
 }
 function showPlate(expanded){
   if(selected)focus('')
   flyTo(layerPose(expanded))
 }
 if(isPlate){
   $('coolantView').setAttribute('aria-pressed','true')
   $('heatView').setAttribute('aria-pressed','false')
   $('coolantView').onclick=()=>showPlate(false)
   $('heatView').onclick=()=>showPlate(true)
 }
 // Use the actual centers of the four nozzles for projected labels.
 const tags=(portEnds||[]).map(({id,inlet,point,color})=>{
    const node=document.createElement('button')
    node.setAttribute('aria-pressed','false')
    const facility=id==='primary'
    node.textContent=facility?(inlet?'Facility supply':'Facility return'):(inlet?'TCS return':'TCS supply')
    node.style.setProperty('--pipe','#'+color.toString(16).padStart(6,'0'))
    node.setAttribute('aria-label','Trace '+node.textContent)
    node.onclick=()=>showCircuit(circuit===id?'':id)
    ports.append(node)
    return {node,point,id}
 })
 trace.hidden=!isolate
 for(const b of modes.children){
   b.setAttribute('aria-pressed',String(b.dataset.path===''))
   b.onclick=()=>showCircuit(b.dataset.path)
 }
 function showCircuit(id){
   if(!isolate)return
   if(compact.matches){
     if(id!==selected)focus(id)
     else traceCircuit(id)
     return
   }
   if(selected)focus('')
   traceCircuit(id)
 }
 function traceCircuit(id){
   circuit=id
   isolate(id)
   for(const tag of tags)tag.node.setAttribute('aria-pressed',String(tag.id===id))
   for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.path===id))
   dirty=true
 }
 function placeTags(){
   if(!tags.length)return
   const {w,h,y,margin}=rect
   ports.hidden=!margin||zoom>1.08||zoom<.83
   if(ports.hidden)return
   const screens=tags.map(({point})=>point.clone().project(cam))
   const positions=screens.map(v=>y+(1-v.y)*h/2)
   if(screens.some(v=>(v.x+1)*w/2<152||Math.abs(v.y)>.94)||positions.some((v,i)=>positions.some((u,j)=>i!==j&&Math.abs(v-u)<33))){
     ports.hidden=true;return
   }
   tags.forEach(({node,id},i)=>{
     const v=screens[i]
     node.style.left=((v.x+1)*w/2-16)+'px'
     node.style.top=positions[i]+'px'
     node.classList.toggle('muted',!!circuit&&id!==circuit)
   })
 }
 function resize(w,h,mobile,box,reframe=false){
   // Re-evaluate on rotation, including phone landscape and split view.
   if(!reframe&&reading!==!!(selected&&compact.matches)){
     setReading()
     box=panel.getBoundingClientRect()
   }
   const top=mobile?Math.max(56,$('controls').getBoundingClientRect().bottom+4):
     w<=960&&h<=500?$('back').getBoundingClientRect().bottom+4:0
   const bottom=mobile?box.top-2:$('controls').getBoundingClientRect().top-1
   const width=mobile?w:box.left,height=Math.max(80,bottom-top)
   const margin=tags.length&&width>660&&height>390?128:0
   const size=Math.min(width-margin,height)
   if(rect){
     // A shorter description panel frees up space for the model. Preserve
     // the displayed projection for frame one, then fly into the new frame.
     if(reframe){
       pose[2]*=rect.size/size
       pose[4]+=rect.y-top+(rect.h-height)/2
     }else{
       const ratio=size/rect.size
       px*=ratio;py*=ratio
       if(savedPose){savedPose[3]*=ratio;savedPose[4]*=ratio}
     }
   }
   // On Back, keep the existing drawing surface until the camera and the
   // growing description have moved together. Shrinking it now cuts off the
   // lower half of the old frame before the animation can even start.
   const surfaceH=reframe?Math.max(height,rect.surfaceH):height
   rect={x:0,y:top,w:width,h:height,surfaceH,size,margin,mobile,screenW:w,screenH:h}
   Object.assign(canvas.style,{left:'0px',top:top+'px',width:width+'px',height:surfaceH+'px'})
   pan(0,0)
   if(selected&&!reframe)framePart(selected)
 }
 function pan(x,y){
   const cap=Math.max(0,zoom*.52-.29)*rect.size
   px=clamp(px+x,-cap,cap);py=clamp(py+y,-cap,cap)
   invalidate()
 }
 function invalidate(){flight=null;dirty=true;moving=true}
 function flyTo(next){
   flight={start:[...pose],elapsed:0}
   ;[spin,tilt,zoom,px,py]=next
   moving=dirty=true
 }
 // Measure once per selection, in the destination camera's right/up axes.
 // Marker anchors describe the feature to favor, not the size of its housing.
 function projectedBounds(right,up){
   const basis=new T.Matrix4().set(
     right.x,right.y,right.z,0, up.x,up.y,up.z,0,
     0,0,1,0, 0,0,0,1)
   const transform=new T.Matrix4()
   let left=Infinity,bottom=Infinity,rightEdge=-Infinity,top=-Infinity
   // The plate may still be separating when the next layer is selected.
   if(isPlate)update(position,selected,Number(separate))
   root.updateMatrixWorld(true)
   root.traverseVisible(m=>{
     if(!m.isMesh||!m.material.visible||!m.material.opacity)return
     const p=m.geometry.attributes.position,e=transform.multiplyMatrices(basis,m.matrixWorld).elements
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
       const u=e[0]*x+e[4]*y+e[8]*z+e[12]
       const v=e[1]*x+e[5]*y+e[9]*z+e[13]
       left=Math.min(left,u);rightEdge=Math.max(rightEdge,u)
       bottom=Math.min(bottom,v);top=Math.max(top,v)
     }
   })
   // Include the full travel of any effects that leave the housing.
   for(const edge of motionBounds){
     const u=edge.dot(right),v=edge.dot(up)
     left=Math.min(left,u);rightEdge=Math.max(rightEdge,u)
     bottom=Math.min(bottom,v);top=Math.max(top,v)
   }
   if(isPlate)update(position,selected,spread)
   return {left,right:rightEdge,top,bottom}
 }
 function framePart(id){
   if(!id){
     if(savedPose)flyTo(savedPose)
     savedPose=null
     return
   }
   const [yaw0,el0]=pose,wide=kind==='hx'&&['primary','secondary','heat'].includes(id)
   const preferred=isPlate?(['channels','fins'].includes(id)?1.56:1.38):wide?(reading?1:1.08):1.34
   const point=new T.Vector3(...(isPlate?positionOf(id,innerPoints[kind][id],Number(separate)):innerPoints[kind][id]))
   const angle=isPlate?clamp(yaw0,-.42,.42):yaw0
   const tiltTo=!isPlate?el0:id==='tim'?.36:['chip','base'].includes(id)?.255:separate?.55:.94
   const right=new T.Vector3(Math.cos(angle),0,-Math.sin(angle))
   const up=new T.Vector3(-Math.sin(angle)*Math.sin(tiltTo),Math.cos(tiltTo),-Math.cos(angle)*Math.sin(tiltTo))
   // Fit the whole cutaway in the clear area. Spend any extra room on
   // moving the selected feature toward the center without cropping an edge.
   const bounds=projectedBounds(right,up)
   const {w,h,size,margin}=rect,pad=clamp(size*.044,11,26)
   const scale=Math.min(Math.max(preferred,savedPose[2])*size/span,
     (w-2*pad)/(bounds.right-bounds.left),(h-2*pad)/(bounds.top-bounds.bottom))
   const toward=wide?(reading?0:.22):isPlate?.69:.76
   const dx=w/2+margin*.42,dy=h/2
   const x=clamp(dx-point.dot(right)*scale*toward,pad-bounds.left*scale,w-pad-bounds.right*scale)
   const y=clamp(dy+point.dot(up)*scale*toward,pad+bounds.top*scale,h-pad+bounds.bottom*scale)
   flyTo([angle,tiltTo,scale*span/size,x-dx,y-dy])
 }
 function magnify(f,x,y){
   const next=clamp(zoom*f,.62,3.5),rx=x==null?0:x-rect.w/2-rect.margin*.42,ry=y==null?0:y-rect.y-rect.h/2
   const ratio=next/zoom
   zoom=next;pan((rx-px)*(1-ratio),(ry-py)*(1-ratio))
 }
 function turn(dx,dy){
   if(isPlate){
     spin=clamp(spin-dx*.005,-1.12,1.12)
     tilt=clamp(tilt+dy*.004,.11,1.43);invalidate();return
   }
   spin=clamp(spin-dx*.005,-.55,tags.length?.26:.55)
   const maxTilt=tags.length?.168:.247
   tilt=clamp(tilt+dy*.004,-maxTilt,maxTilt);invalidate()
 }
 function fit(){if(isPlate){showPlate(false);return}if(selected)focus('');flyTo([yaw,el,1,0,0])}
 function ownerAt(x,y){
   return draw.owner((x-rect.x)*canvas.width/rect.w,(y-rect.y)*canvas.height/rect.surfaceH)
 }
 function pick(x,y,pad){
   // Treat the holes in the coalescing mesh as part of its selectable area.
   if(kind==='air'){
     const point=new T.Vector3(2*(x-rect.x)/rect.w-1,1-2*(y-rect.y)/rect.surfaceH,0).unproject(cam)
     const v=cam.getWorldDirection(new T.Vector3())
     point.addScaledVector(v,(.115-point.z)/v.z)
     if(Math.abs(point.x)<.351&&Math.abs(point.y)<.575)return 'media'
   }
   const offsets=pad?[[0,0],[-4,0],[4,0],[0,4],[0,-4]]:[[0,0]]
   for(const [a,b] of offsets){
     const id=ownerAt(x+a,y+b)
     if(id&&labels[id])return id
   }
   return ''
 }
 function play(value){run=value;prevTime=0;dirty=true}
 function tick(time,amount=1){
   const changed=amount!==level
   if(changed){
     level=amount
     canvas.style.opacity=String(amount)
     if(!retired)ports.style.opacity=String(amount)
   }
   const delta=prevTime?Math.max(0,(time-prevTime)/1000):0
   const dt=Math.min(.09,delta)
   prevTime=time
   if(run)position=(position+dt/period)%1
   if(!retired&&draw.gpu&&draw.overloaded(time,run||moving)){
     ({canvas,draw}=draw.fallback())
     dirty=true
   }
   if(lift){
     lift.time+=Math.min(delta,.124)
     const k=reduce.matches?1:ease(lift.time/.56)
     spread=lift.from+(lift.to-lift.from)*k
     if(k===1)lift=null
     dirty=true
   }
   if(drive&&drive.open!==previousOpen){previousOpen=drive.open;dirty=true}
   if(!dirty&&!run&&!moving&&!changed)return
   const refresh=dirty||moving||changed
   const desired=[spin,tilt,zoom,px,py],k=1-Math.exp(-Math.max(.001,dt)*28)
   moving=false
   if(flight){
     flight.elapsed+=Math.min(delta,.124)
     const amount=reduce.matches?1:ease(flight.elapsed*1000/focusDuration)
     for(let n=0;n<5;n++)pose[n]=flight.start[n]+(desired[n]-flight.start[n])*amount
     if(amount===1)flight=null
     else moving=true
   }else for(let n=0;n<5;n++){
     const d=desired[n]-pose[n]
     if(Math.abs(d)<(n<3?.0002:.07)||!dt||reduce.matches)pose[n]=desired[n]
     else{pose[n]+=k*d;moving=true}
   }
   dirty=false
   // The camera pulls back slightly as a part leaves the stage and
   // comes forward on entry. Both objects stay live during a handoff.
   const [azimuth,elevation,magnification,x,y]=pose
   const angle=azimuth+(retired?.09:-.09)*(1-level)
   update(position,selected,spread,drive)
   if(!flight&&rect.surfaceH!==rect.h){
     rect.surfaceH=rect.h
     canvas.style.height=rect.h+'px'
   }
   const {w,surfaceH:h,size}=rect
   const scale=draw.gpu?Math.min(2,Math.max(1.35,devicePixelRatio),Math.sqrt(3000000/(w*h))):
     Math.min(1.66,Math.sqrt((moving||(level<1)?510000:run?855000:1870000)/(w*h)))
   const cw=Math.round(w*scale),ch=Math.round(h*scale)
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
   const factor=span/size/magnification/(.78+.22*level)
   const shift=rect.margin*.42
   cam.left=(-w/2-x-shift)*factor;cam.right=(w/2-x-shift)*factor
   cam.top=(rect.h/2+y)*factor;cam.bottom=cam.top-h*factor
   cam.position.set(14*Math.sin(angle)*Math.cos(elevation),14*Math.sin(elevation),14*Math.cos(angle)*Math.cos(elevation))
   cam.lookAt(0,0,0);cam.updateProjectionMatrix();cam.updateMatrixWorld()
   if(level>0)draw(cam,run||moving||level<1)
   if(refresh&&!retired&&level>.88){placeTags();markers(cam,h===rect.h?rect:{...rect,h},selected,locate)}
 }
 function setReading(){
   reading=!!(selected&&compact.matches)
   panel.classList.toggle('reading',reading)
   partName.hidden=allParts.hidden=!reading
   partName.textContent=reading?labels[selected][0]:''
   if(reading)partName.setAttribute('aria-describedby','about-'+selected)
   else partName.removeAttribute('aria-describedby')
 }
 function focus(id,restoring=false){
   const wasReading=reading
   const finishPanel=compact.matches&&!restoring?panelChange(panel):null
   if(!selected&&id)overviewScroll=copy.scrollTop
   selected=selected===id?'':id
   if(!navText)navText=[$('previous').textContent,$('next').textContent]
   $('previous').textContent=selected?'Previous part':navText[0]
   $('next').textContent=selected?'Next part':navText[1]
   if(isolate){
     traceCircuit(selected==='primary'||selected==='secondary'?selected:'')
     if(selected&&selected!=='primary'&&selected!=='secondary')root.traverse(m=>{
       if(m.isMesh)m.userData.wash=m.userData.id===selected?0:selected==='heat'?.24:.54
     })
   }else root.traverse(m=>{if(m.isMesh)m.userData.wash=selected&&m.userData.id!==selected?.54:0})
   for(const key in buttons)buttons[key].setAttribute('aria-pressed',String(selected===key))
   if(isPlate&&selected==='tim'&&!separate)savedPose=layerPose(true)
   // A second tap during Back should remember the intended overview,
   // never a partial zoom measured against a moving panel.
   if(selected&&!savedPose)savedPose=flight?[spin,tilt,zoom,px,py]:[...pose]
   setReading()
   if((wasReading||reading)&&rect.mobile){
     resize(rect.screenW,rect.screenH,true,panel.getBoundingClientRect(),true)
   }
   framePart(selected)
   finishPanel?.(rect.mobile?focusDuration:0)
   dirty=true
   if(restoring)return
   if(wasReading||reading){
     copy.scrollTop=reading?0:overviewScroll
     return
   }
   if(!selected)return
   // Only a deliberate selection can move the reading pane, and only
   // when its definition is outside the current reading window.
   const scroll=$('copy'),row=buttons[selected].parentNode.getBoundingClientRect()
   const view=scroll.getBoundingClientRect()
   const offset=row.top<view.top?row.top-view.top:Math.max(0,row.bottom-view.bottom)
   if(offset)scroll.scrollTo({top:scroll.scrollTop+offset,behavior:reduce.matches?'instant':'smooth'})
 }
 bits.replaceChildren()
 for(const [id,[name,desc]] of Object.entries(labels)){
   const line=document.createElement('div'),btn=buttons[id]=document.createElement('button')
   const heading=document.createElement('strong'),description=document.createElement('span')
   heading.textContent=name
   description.textContent=desc
   btn.id='detail-'+id
   btn.setAttribute('aria-pressed','false')
   btn.setAttribute('aria-label',name)
   description.id='about-'+id
   btn.setAttribute('aria-describedby',description.id)
   btn.append(heading,description)
   if(isolate&&(id==='primary'||id==='secondary')){
     line.dataset.route=id
     const swatches=document.createElement('small')
     swatches.className='swatches'
     swatches.setAttribute('aria-hidden','true')
     for(const name of ['In','Out']){
       const key=document.createElement('span')
       key.textContent=name
       swatches.append(key)
     }
     btn.append(swatches)
   }
   btn.onclick=()=>{if(!reading)focus(id)}
   line.append(btn)
   const child=kind==='air'&&id==='vent'?'vent-a':id==='drain'?vesselDrain:''
   if(child){
     const jump=document.createElement('button')
     jump.textContent='Open'
     jump.dataset.component=child==='vent-a'?'vent':'drain'
     jump.setAttribute('aria-label',child==='vent-a'?'Open automatic vent':'Open low-point drain')
     jump.className='jump';jump.onclick=()=>openChild(child)
     line.className='nested'
     line.append(jump)
   }
   bits.append(line)
 }
 canvas.hidden=false;canvas.style.opacity='0';$('mechanism').hidden=false
 function detach(closing=false){
   if(retired)return
   retired=true
   selected=''
   setReading()
   allParts.onclick=null
   // Keep the text in place until the panel has faded completely.
   const clear=()=>{
     $('mechanism').hidden=trace.hidden=true
     bits.replaceChildren()
   }
   if(closing&&!reduce.matches)setTimeout(()=>{if($('mechanism').hidden||$('panel').hidden)clear()},210)
   else clear()
   if(isPlate){
     $('coolantView').onclick=$('heatView').onclick=null
   }
   if(setMode)for(const b of scenarios.children)b.onclick=null
   clearMarkers()
   ports.hidden=true;ports.replaceChildren()
   for(const b of modes.children)b.onclick=null
 }
 function dispose(){
   detach()
   canvas.hidden=true;canvas.width=canvas.height=1
   draw.dispose?.()
   root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}})
   root.clear()
 }
 function step(n){
   if(!selected)return false
   const order=Object.keys(labels)
   focus(order[(order.indexOf(selected)+n+order.length)%order.length])
   return true
 }
 function leavePart(){
   if(!selected)return false
   focus('')
   copy.scrollTop=overviewScroll
   return true
 }
 function snapshot(){
   return {selected,overviewScroll,circuit,separate,scenario,position,run,size:rect.size,w:rect.w,h:rect.h,
     pose:[spin,tilt,zoom,px,py],savedPose:savedPose?.slice()}
 }
 function restore(state){
   if(setMode)showScenario(state.scenario)
   if(isPlate){
     layerPose(state.separate)
     spread=Number(state.separate);lift=null
   }
   if(state.selected)focus(state.selected,true)
   else if(isolate)traceCircuit(state.circuit)
   const ratio=rect.size/state.size
   const scaled=([a,b,z,x,y])=>[a,b,z,x*ratio,y*ratio]
   savedPose=state.savedPose?scaled(state.savedPose):null
   pose=scaled(state.pose)
   ;[spin,tilt,zoom,px,py]=pose
   overviewScroll=state.overviewScroll
   position=state.position;run=state.run
   flight=null;dirty=true
   if(selected&&(state.w!==rect.w||state.h!==rect.h))framePart(selected)
 }
 return {step,leavePart,snapshot,restore,layer,resize,tick,pick,focus,turn,pan,magnify,fit,play,detach,dispose,labels,get playing(){return run},get selected(){return selected}}
}
