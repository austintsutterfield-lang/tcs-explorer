import * as T from './three.js'
import {hydro} from './cxHydro.js'
import {pod} from './cxPod.js'
import {ventDetail} from './cxVent.js'
import {airPlate} from './cxAirPlate.js'
import {dryFrame,drySeconds,fillFrame,fillSeconds} from './cxFocusTour.js'
import {dryDetail} from './cxDryDetail.js'
import {flushTour,flushFrame,tourSeconds,shots,shotTimes} from './cxFlushTour.js'
import {orientFlow} from './cxArrows.js'
import {sampleScene,startup} from './cxTech.js'
import {glycol} from './cxGlycol.js'
import {surface} from './cxSurface.js'
import {impact} from './cxImpact.js'
import {leakRisk} from './cxLeak.js'
import {airRisk} from './cxAir.js'
import {bypass} from './bypass.js'
import {hydroWindow} from './cxMath.js'
import {riskFor,shotSeconds} from './cxRisks.js'
import {software} from './cxFallback.js'

const V=(...p)=>new T.Vector3(...p)
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
// All models in a risk tour share a clock. Switching examples never
// restarts playback, changes the selected stage, or changes the test case.
function cutaways(s){
 if(!s.impact){
  if(s.step!==7)return null
  return {models:[pod(s),surface({...s,compare:true})],part:0,second:9,duration:15}
 }
 const {shots:examples}=riskFor(s)
 const models=examples.map(({part})=>{
  if(['shopWeld','fieldFlange','riserWeld'].includes(part))return leakRisk(s)
  if(part==='air')return airRisk(s)
  if(part==='airPlate')return airPlate(s)
  if(part==='bypass'){
   const b=bypass()
   return {group:b.root,view:[-.37,.21,1],labels:[['Supply',-1.25,-.4,.05],['Open disc',0,-.4,.08],['Return',1.25,-.4,.05]],
     update:t=>b.update(t,null,null,{open:1,travel:t*3/(1.1615*shotSeconds)})}
  }
  const oil=part==='oilyPlate'||part==='oilyExchanger'
  return impact({impact:oil?part==='oilyPlate'?'plate':'exchanger':part,fault:s.fault,contaminant:oil?'oil':'debris'})
 })
 return {models,part:0,second:shotSeconds,duration:models.length*shotSeconds,
  cyclic:examples.length===1&&examples[0].part==='bypass'}
}
function cameraTour(s){
 if(s.impact||s.lineup)return null
 if(s.step===4)return {...flushTour(s),frame:flushFrame,duration:tourSeconds,keys:true}
 if(s.step===15)return {models:[pod(s),dryDetail(s)],part:0,frame:dryFrame,duration:drySeconds}
 if(s.step===11)return {models:[pod(s),ventDetail()],part:0,frame:fillFrame,duration:fillSeconds}
 return null
}
export function makeView(host,onTick){
 const canvas=host.querySelector('canvas'),tags=host.querySelector('.cxTags'),shadow=host.querySelector('.cxShadow')
 const legend=host.parentElement.querySelector('.cxLegend')
 let loopDuration=0,still=false,direct=false,selected=-1,tween=null,centerAt=null,weight=0,closeUp=2.5
 const cam=new T.OrthographicCamera(-1,1,1,-1,.01,1000),scene=new T.Scene()
 const hemi=new T.HemisphereLight(0xffffff,0x7588aa,2),key=new T.DirectionalLight(0xffffff,2.2),rim=new T.DirectionalLight(0xffffff,.7)
 key.position.set(-4,7,5);rim.position.set(6,3,2);scene.add(hemi,key,rim)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let gpu=true,renderer
 try{
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
  if(!context)throw new Error('Software renderer')
  renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true})
 }catch{renderer=software(canvas);gpu=false}
 let tour=null,reel=null,showing,blend=null,dual=false,model,az,el,width,height,zoom=1,t=0,previous=0,needs=true,running=!reduced,active=true,dirty=true
 let labels=[],showLabels=false,fadeLoop=false,entry=0,drag=new Map(),fitBox=new T.Box3(),lastRender=0
 function resize(){
  width=host.clientWidth;height=host.clientHeight
  if(!width||!height)return
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1,Math.sqrt(2300000/(width*height))))
  renderer.setSize(width,height,false);needs=dirty=true
 }
 const observer=new ResizeObserver(resize);observer.observe(host)
 function reset(){
  const [x,y,z]=model.view
  az=Math.atan2(x,z);el=Math.atan2(y,Math.hypot(x,z))
  zoom=1;selected=-1;centerAt=tween=null;weight=0;needs=dirty=true
 }
 function frame(){
  const dir=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
  cam.position.copy(dir).multiplyScalar(150);cam.lookAt(0,0,0);cam.updateMatrixWorld()
  const m=new T.Matrix4(),b=new T.Box3()
  fitBox.makeEmpty()
  model.group.updateMatrixWorld(true)
  if(model.focusBox){
   fitBox.set(...model.focusBox.map(p=>V(...p))).applyMatrix4(cam.matrixWorldInverse)
  }else model.group.traverseVisible(o=>{
   if(!o.geometry||o.isSprite||o.userData.ignoreFit)return
   const geometry=o.isInstancedMesh?o:o.geometry
   if(!geometry.boundingBox)geometry.computeBoundingBox()
   m.multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld)
   b.copy(geometry.boundingBox).applyMatrix4(m)
   fitBox.union(b)
  })
  const center=fitBox.getCenter(V()),size=fitBox.getSize(V())
  if(centerAt)center.lerp(centerAt.clone().applyMatrix4(cam.matrixWorldInverse),weight)
  const small=width<570||height<395
  const margin=direct?Math.min(small?31:50,height*.21):Math.min(small?14:24,height*.13)
  const scale=Math.min((width-(small?28:56))/size.x,(height-2*margin)/size.y)*zoom
  const halfW=width/(2*scale),halfH=height/(2*scale)
  Object.assign(cam,{left:center.x-halfW,right:center.x+halfW,top:center.y+halfH,bottom:center.y-halfH})
  cam.updateProjectionMatrix()
  const w=scale*size.x,h=scale*size.y
  shadow.style.cssText='top:'+(height/2+h*.37)+'px;width:'+w*.95+'px;height:'+Math.min(92,h*.37)+'px;opacity:'+clamp(1-Math.abs(el-.45)*.68,0,1)
  positionLabels(h)
  needs=false;dirty=true
 }
 function select(i){
  entry=0
  selected=i===selected?-1:i
  if(tour)tour.manual=true
  if(dual&&!running&&!still&&selected!==-1)t=selected<2?4:hydroWindow+4
  const end=selected<0?null:V(...labels[selected].pos)
  tween={start:performance.now(),from:centerAt||end,to:end||centerAt,fromZ:zoom,toZ:end?closeUp:1,fromW:weight,toW:end?1:0}
  needs=true
 }
 function positionLabels(h){
  const small=width<520||height<320
  const pad=small?12:16, used=[]
  for(const [i,{pos,tag,key}] of labels.entries()){
   const p=V(...pos).project(cam)
   const x=(p.x+1)*width/2,y=(1-p.y)*height/2
   const chosen=selected===i
   if(key){key.setAttribute('aria-pressed',chosen);if(!showLabels)continue}
   tag.hidden=x<0||y<0||x>width||y>height||selected!==-1
   if(tag.hidden)continue
   let X=x,Y=y
   if(direct){
    const w=tag.offsetWidth/2+3
    X=clamp(x,w,width-w)
    Y=Math.max(14,(height-h)/2-20)
    if(used.some(([a])=>Math.abs(a-X)<2*w))Y+=tag.offsetHeight+3
   }else{
    // Keep the numbered badges adjacent to the feature without obscuring it.
    const preferred=labels[i].offset
    for(const [dx,dy] of [preferred,[0,-1],[1,0],[-1,0],[0,1],[1,-1],[-1,1],[1,1],[-1,-1]]){
     X=clamp(x+dx*(pad+3),pad,width-pad)
     Y=clamp(y+dy*(pad+3),pad,height-pad)
     if(used.every(([a,b])=>Math.hypot(a-X,b-Y)>2*pad))break
    }
   }
   used.push([X,Y])
   tag.style.left=X+'px';tag.style.top=Y+'px'
  }
 }
 // Capture the final rendered frame at a cutaway transition. A small
 // dissolve joins the two real 3D cameras without a blank frame. The
 // live model stays fully interactive on either side of the transition.
 function clearBlend(){
  if(blend)blend.remove()
  blend=null
 }
 function crossfade(){
  if(reduced||!running)return
  clearBlend()
  renderer.render(scene,cam)
  const layer=document.createElement('canvas')
  layer.width=canvas.width;layer.height=canvas.height
  layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  if(reel||tour&&!tour.keys)canvas.animate([{opacity:0},{opacity:1}],{duration:550,easing:'ease-in-out'})
  layer.getContext('2d').drawImage(canvas,0,0)
  canvas.after(layer);blend=layer
  const anim=layer.animate([{opacity:1},{opacity:0}],{duration:reel?550:390,easing:'ease-in-out',fill:'forwards'})
  anim.onfinish=()=>{layer.remove();if(blend===layer)blend=null}
 }
 function showShot(part,animate){
  if(animate)crossfade()
  else clearBlend()
  scene.remove(model.group)
  tour.part=part;tour.manual=false
  model=tour.models[part];scene.add(model.group)
  closeUp=part===0?3.1:1.8
  reset()
  if(tour.keys)for(const [i,b] of Array.from(legend.children).entries())b.setAttribute('aria-pressed',i===part)
  else identify(showing)
 }
 function follow(){
  const f=tour.frame(t)
  if(tour.part!==f.part)showShot(f.part,true)
  if(!tour.manual&&!entry){
   if(zoom!==f.zoom||weight!==f.weight)needs=true
   zoom=f.zoom;weight=f.weight
   centerAt=f.target&&weight?V(...f.target):null
  }
  model.update(f.local)
 }
 function tourKeys(){
  tags.hidden=true
  for(const [i,label] of shots.entries()){
   const key=document.createElement('button')
   key.type='button';key.textContent=label
   key.setAttribute('aria-pressed',i===0)
   key.onclick=()=>{
    entry=0;t=!running&&i===2?20.5:shotTimes[i]
    showShot(i,false);previous=0;dirty=true
   }
   legend.append(key)
  }
 }
 function dispose(){
  if(!model)return
  scene.remove(model.group)
  const used=new Set()
  clearBlend()
  for(const part of tour?.models||reel?.models||[model])part.group.traverse(o=>{
   if(o.isInstancedMesh)o.dispose()
   if(o.geometry&&!o.userData.shared)used.add(o.geometry)
   for(const m of [o.material].flat())if(m){used.add(m);if(m.map&&!o.userData.shared)used.add(m.map)}
  })
  used.forEach(m=>m.dispose())
 }
 function identify(s){
  const step=s.step
  direct=!!model.sideBySide||!!reel&&!s.impact&&reel.part===1||!s.impact&&s.compare&&!s.whole
  // Keep the drawing buffer constant during a dissolve. A layout change
  // here would clear both WebGL and the software canvas between frames.
  host.parentElement.classList.toggle('cxCompare',direct&&!reel)
  host.parentElement.classList.toggle('cxReelCompare',direct&&!!reel)
  tags.replaceChildren();legend.replaceChildren()
  tags.hidden=!showLabels&&!direct;legend.hidden=direct
  legend.classList.toggle('numbered',showLabels)
  legend.setAttribute('aria-label',tour?.keys?'Follow the flush path':'Zoom to a component')
  if(tour?.keys)tourKeys()
  labels=tour?.keys?[]:model.labels.map(([title,...pos],i)=>{
    const tag=document.createElement(direct?'span':'button')
    tag.className=direct?'cxSideLabel':'cxPin'
    tags.append(tag)
    if(direct){tag.textContent=title;return {pos,tag}}
    const key=document.createElement('button'),n=document.createElement('b')
    const shade=['#086e72','#2854a1','#984919','#653f95'][i%4]
    tag.textContent=n.textContent=i+1;tag.setAttribute('aria-label',title)
    key.append(n,title);legend.append(key)
    for(const el of [tag,key]){
     el.type='button';el.style.setProperty('--pin',shade)
     el.title='Zoom to '+title+' · select again to return'
     el.onclick=()=>select(i)
    }
    const offset=title==='Fill pump'?[0,-2]:step===9&&i===2?[1,1]:title==='CDU bypass'?[1,-1]:[0,-1]
    return {pos,tag,key,offset}
  })
 }
 function followCutaways(){
  const index=Math.min(reel.models.length-1,Math.floor(t/reel.second))
  if(reel.models.length===1&&!reel.cyclic&&t<reel.last)crossfade()
  reel.last=t
  if(reel.part!==index){
   crossfade()
   scene.remove(model.group)
   reel.part=index
   model=reel.models[index]
   scene.add(model.group)
   identify(showing)
   reset()
  }
  model.update(t-index*reel.second)
 }
 function load(s,keep=false){
  // Switching from a deposit to the clean surface keeps the same component
  // and camera in view, including while playback is paused.
  const resumeShot=keep&&s.impact&&reel?{index:reel.part,time:t}:null
  dispose()
  showing=s;reel=cutaways(s)
  const step=s.step
  if(resumeShot)reel.part=resumeShot.index
  dual=step===12&&!s.impact
  still=!s.impact&&(s.compare||s.phase==='repair')
  // Recirculation and downstream animations already repeat continuously.
  // Fade finite demonstrations at the seam rather than reversing the work.
  const lengths={1:13,2:13,5:8,6:18,9:6.6,10:8.2,12:2*hydroWindow,13:12,14:12}
  tour=cameraTour(s)
  host.parentElement.classList.toggle('cxTour',!!tour?.keys)
  loopDuration=reel?reel.duration:still?0:tour?tour.duration:s.lineup?6.8:lengths[step]||0
  fadeLoop=loopDuration>0&&!tour&&!reel&&![6,12,14].includes(step)&&!reduced
  canvas.style.opacity='1'
  host.parentElement.classList.toggle('cxStill',still)
  const fullPod=!s.impact&&!tour&&![1,6,7,9,10,12,13].includes(step)&&(![5,15].includes(step)||s.whole)
  closeUp=tour?3.1:s.impact?1.86:s.lineup?3.5:step===14?2.25:step===13?1.85:fullPod?3.1:step===9?1.78:2.1
  model=reel?reel.models[reel.part]:tour?tour.models[0]:step===13?startup(s):step===1?hydro(s):step===9?(s.compare?glycol(s):sampleScene(s)):
    step===5&&!s.whole?surface(s):pod(s)
  scene.add(model.group)
  identify(s)
  if(tour||!keep||az===undefined||selected>=0||tween)reset()
  const end=tour?0:reel?(s.step===7?3:4.6):dual?s.fault?hydroWindow+4.8:4:step===13?11:step===14?7.5:loopDuration?Math.max(0,loopDuration-.8):12
  t=resumeShot?resumeShot.time:running?0:end
  model.update(reel?t-reel.part*reel.second:t);resize()
  entry=!reduced&&!keep&&running?performance.now():0
  if(entry)host.animate([{opacity:.15},{opacity:1}],{duration:360,easing:'ease-out'})
  dirty=needs=true;previous=0
 }
 function tick(now){
  requestAnimationFrame(tick)
  if(!model||!active||!width||!height||document.hidden){previous=0;return}
  const dt=previous?Math.min(.16,(now-previous)/1000):0
  previous=now
  if(running){t+=dt;if(loopDuration)t%=loopDuration}
  if(!entry&&!tween&&!needs&&!dirty&&(still||!running||now-lastRender<(gpu?16:52)))return
  lastRender=now
  if(entry){
   const u=clamp((now-entry)/840,0,1)
   zoom=1-.1*(1-u)**3
   if(u>=1)entry=0
   needs=true
  }
  if(tween){
   const k=tween,u=reduced?1:1-(1-clamp((now-k.start)/460,0,1))**3
   centerAt=k.from?.clone().lerp(k.to,u)
   weight=k.fromW+(k.toW-k.fromW)*u
   zoom=k.fromZ+(k.toZ-k.fromZ)*u
   if(u===1)tween=null
   needs=true
  }
  if(fadeLoop){
   const opacity=clamp(Math.min(t,loopDuration-t)/.24,0,1)
   canvas.style.opacity=String(running?opacity*opacity*(3-2*opacity):1)
  }
  if(tour)follow()
  else if(reel)followCutaways()
  else model.update(t)
  if(needs)frame()
  orientFlow(scene,cam,height)
  renderer.render(scene,cam)
  dirty=false;onTick(t,reel?.part??tour?.part??0)
 }
 requestAnimationFrame(tick)
 function magnify(f){if(tour)tour.manual=true;entry=0;zoom=clamp(zoom*f,.55,3.2);needs=true}
 host.onwheel=e=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY,-250,250)*.0016))}
 host.onpointerdown=e=>{
  if(e.target.closest("button"))return
  if(tour)tour.manual=true
  entry=0;host.setPointerCapture(e.pointerId)
  drag.set(e.pointerId,[e.clientX,e.clientY]);host.classList.add('moving')
 }
 const distance=()=>{const [a,b]=[...drag.values()];return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
 host.onpointermove=e=>{
  if(!drag.has(e.pointerId))return
  const [x,y]=drag.get(e.pointerId),before=drag.size===2?distance():null
  drag.set(e.pointerId,[e.clientX,e.clientY])
  if(before)magnify(distance()/before)
  else{az-=(e.clientX-x)*.007;el=clamp(el+(e.clientY-y)*.006,-1.45,1.5);needs=true}
 }
 host.onpointerup=host.onpointercancel=host.onlostpointercapture=e=>{drag.delete(e.pointerId);if(!drag.size)host.classList.remove('moving')}
 document.fonts.ready.then(()=>needs=true)
 return {load,resize,magnify,reset(){entry=0;if(tour){t=0;showShot(0,false)}else reset()},
   setActive(v){active=v;previous=0;if(active)resize()},
   get running(){return running},toggle(){if(still)return running;running=!running;entry=0;dirty=true;previous=0;return running},
   labels(){
    if(direct||tour?.keys)return showLabels
    tags.hidden=showLabels;showLabels=!showLabels;legend.classList.toggle('numbered',showLabels)
    if(selected>=0)reset()
    needs=true;return showLabels
   }}
}
