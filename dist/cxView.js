import * as T from './three.js'
import {hydro} from './cxHydro.js'
import {skid} from './cxSkid.js'
import {surface} from './cxSurface.js'
import {impact} from './cxImpact.js'
import {software} from './cxFallback.js'

const V=(...p)=>new T.Vector3(...p)
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export function makeView(host,onTick){
 const canvas=host.querySelector('canvas'),tags=host.querySelector('.cxTags'),shadow=host.querySelector('.cxShadow')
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
 let model,az,el,width,height,zoom=1,t=0,previous=0,needs=true,running=!reduced,active=true,dirty=true
 let labels=[],showLabels=true,entry=0,drag=new Map(),fitBox=new T.Box3(),lastRender=0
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
  zoom=1;needs=dirty=true
 }
 function frame(){
  const dir=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
  cam.position.copy(dir).multiplyScalar(150);cam.lookAt(0,0,0);cam.updateMatrixWorld()
  const m=new T.Matrix4(),b=new T.Box3()
  fitBox.makeEmpty()
  model.group.updateMatrixWorld(true)
  model.group.traverseVisible(o=>{
   if(!o.geometry||o.isSprite)return
   const geometry=o.isInstancedMesh?o:o.geometry
   if(!geometry.boundingBox)geometry.computeBoundingBox()
   m.multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld)
   b.copy(geometry.boundingBox).applyMatrix4(m)
   fitBox.union(b)
  })
  const center=fitBox.getCenter(V()),size=fitBox.getSize(V())
  const small=width<570||height<395
  const margin=showLabels?Math.min(small?36:67,height*.16):14
  const scale=Math.min((width-(small?20:66))/size.x,(height-2*margin)/size.y)*zoom
  const halfW=width/(2*scale),halfH=height/(2*scale)
  Object.assign(cam,{left:center.x-halfW,right:center.x+halfW,top:center.y+halfH,bottom:center.y-halfH})
  cam.updateProjectionMatrix()
  const w=scale*size.x,h=scale*size.y
  shadow.style.cssText='top:'+(height/2+h*.37)+'px;width:'+w*.95+'px;height:'+Math.min(92,h*.37)+'px;opacity:'+clamp(1-Math.abs(el-.45)*.68,0,1)
  if(showLabels)positionLabels(h)
  needs=false;dirty=true
 }
 function positionLabels(h){
  const short=height<350||width<500,margin=short?4:14
  const a=labels.map(l=>{
   const p=V(...l.pos).project(cam)
   const x=(p.x+1)*width/2,y=(1-p.y)*height/2
   const W=l.tag.offsetWidth,H=l.tag.offsetHeight
   l.tag.style.visibility=x<0||y<0||x>width||y>height?'hidden':'visible'
   return {...l,x,y,W,H,top:y<height*.5}
  })
  if(a.length===3&&a.every(l=>l.top===a[0].top)){
   const sorted=a.slice().sort((a,b)=>a.y-b.y)
   if(sorted[0].top)sorted[2].top=false
   else sorted[0].top=true
  }
  for(const side of [false,true]){
   const row=a.filter(l=>l.top===side).sort((a,b)=>a.x-b.x)
   let prev=margin
   for(let i=0;i<row.length;i++){
    const l=row[i],{x,y,W,H,tag,line}=l
    const max=width-margin-row.slice(i).reduce((n,l)=>n+l.W+6,-6)
    const left=clamp(x-W/2+(x<width*.48?-1:1)*Math.min(width*.07,62),prev,max)
    prev=left+W+6
    const top=side?Math.max(margin,height*.5-h*.5-(short?42:81)):Math.min(height-H-margin,height*.5+h*.5+(short?16:48))
    tag.style.left=left+'px';tag.style.top=top+'px'
    const dx=x-(left+W/2),dy=y-(top+(side?H:0)),d=Math.hypot(dx,dy)
    line.style.cssText='left:50%;top:'+(side?H:0)+'px;width:'+d+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)'
   }
  }
 }
 function dispose(){
  if(!model)return
  scene.remove(model.group)
  const used=new Set()
  model.group.traverse(o=>{
   if(o.isInstancedMesh)o.dispose()
   if(o.geometry)used.add(o.geometry)
   for(const m of [o.material].flat())if(m){used.add(m);if(m.map)used.add(m.map)}
  })
  used.forEach(m=>m.dispose())
 }
 function load(s,keep=false){
  dispose()
  const step=s.step
  model=s.impact?impact(s):s.permanent?hydro({...s,step:11,fault:false}):
    [1,2,10,11,12].includes(step)?hydro(s):[3,4,6,8].includes(step)?skid(s):surface(s)
  scene.add(model.group)
  tags.replaceChildren()
  labels=model.labels.map(([title,...pos])=>{
    const tag=document.createElement('div'),line=document.createElement('i')
    tag.textContent=title;tag.append(line);tags.append(tag)
    return {pos,tag,line}
  })
  if(!keep||az===undefined)reset()
  t=running?0:12;model.update(t);resize()
  entry=!reduced&&!keep&&running?performance.now():0
  if(entry)host.animate([{opacity:.15},{opacity:1}],{duration:360,easing:'ease-out'})
  dirty=needs=true;previous=0
 }
 function tick(now){
  requestAnimationFrame(tick)
  if(!model||!active||!width||!height||document.hidden){previous=0;return}
  const dt=previous?Math.min(.35,(now-previous)/1000):0
  previous=now
  if(running)t+=dt
  if(!needs&&!dirty&&(!running||now-lastRender<(gpu?16:52)))return
  lastRender=now
  if(entry){
   const u=clamp((now-entry)/840,0,1)
   zoom=1-.1*(1-u)**3
   if(u>=1)entry=0
   needs=true
  }
  model.update(t)
  if(needs)frame()
  renderer.render(scene,cam)
  onTick(t);dirty=false
 }
 requestAnimationFrame(tick)
 function magnify(f){entry=0;zoom=clamp(zoom*f,.55,3.2);needs=true}
 host.onwheel=e=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY,-250,250)*.0016))}
 host.onpointerdown=e=>{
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
 return {load,resize,magnify,reset(){entry=0;reset()},
   setActive(v){active=v;previous=0;if(active)resize()},
   restart(){t=0;dirty=true;previous=0;running=true},
   get running(){return running},toggle(){running=!running;if(running&&t>=11)t=0;entry=0;return running},
   labels(){tags.hidden=showLabels;showLabels=!showLabels;needs=true;return showLabels}}
}
