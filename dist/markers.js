import {Vector3} from './three.js'
import {sightLines} from './sight.js'
import {innerPoints} from './points.js'

const point=a=>new Vector3(...a)
const pins=document.getElementById('pins')
const touchView=matchMedia('(max-width:960px), (any-pointer:coarse)')
const play=document.getElementById('play'),listButton=document.getElementById('list')
const back=document.getElementById('back')
const viewSwitch=document.getElementById('cxResume')
const cache=new Map()
const eye=new Vector3(),screen=new Vector3()
let current=[],mode=''
// Sample a ring on the body of each part, in model metres. A visible
// fastener or a sliver of valve body is not enough to identify the part.
const radius={cdu:.68,rack:.42,buffer:.355,exp:.30,air:.21,bypass:.097,
 drain:.054,vent:.078,ev:.093,shut:.066,rshut:.066,rrope:.032,crope:.041,filter:.067,pump:.132,plc:.092,vfd:.061,hx:.21,facility:.036,plate:.032}
const cross=[[0,0],[-1,0],[1,0],[0,1],[0,-1]]
const circle=n=>Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)])
const ring=circle(8),rim=circle(16)
// Piping within a CDU or rack can share its owner's selectable ID.
const owns=(pin,hit)=>hit?.id===pin.id&&(!hit.route||pin.kind==='facility')
function visibleBody(surface,pin,scale,visible){
 const {p,kind}=pin
 if(!owns(pin,surface(p,0,0)))return false
 const r=radius[kind]*scale
 const required=visible?5:6
 let count=0
 for(const [x,y] of ring)if(owns(pin,surface(p,x*r,y*r)))count++
 return count>=required
}
function clearSpot(surface,pin,dx,dy,edge){
 const {p,choices}=pin
 // Check the actual circle too, including its offset from the device.
 // Leave a small margin for the pixel grid at the edge of a fitting.
 if(dx||dy){
   for(const [a,b] of cross){
     const center=surface(p,dx+a,dy+b)
     if(center&&!owns(pin,center))return 0
   }
 }
 // Prefer a clear background. In dense views allow the rim (never
 // the center) to overlap a run well behind the visible valve.
 let quality=2
 for(const [x,y] of choices?rim:ring){
   const hit=surface(p,dx+x*edge,dy+y*edge)
   if(!hit||owns(pin,hit))continue
   if(surface.depth>-.02)return 0
   if(hit.route){
     if(!choices||surface.depth>-.35)return 0
     quality=1
   }
 }
 return quality
}
// The end fittings can trade places on screen as the camera orbits.
// Probe the body once, then look for a free circle near it. Keep the
// current offset while it fits so small camera movements stay smooth.
function offsets(dx,dy,kind){
 const options=[[dx,dy]]
 // Keep each plate's marker on the narrow vertical stack in its rack.
 const side=kind==='plate'?0:Math.sign(dx)||1
 for(const r of kind==='bypass'?[27,20,32]:[18,24,13,29]){
   for(const i of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
     const a=i*Math.PI/6
     options.push([side*r*Math.cos(a),-r*Math.sin(a)])
   }
 }
 return options
}
export function systemMarkers(parts,activate,group){
 const sight=sightLines(group)
 const outer=[],inside={A:[],B:[]},racks={}
 function add(list,id,a,name,dx=0,dy=0,key=id,slot=-1){
   const {kind,header}=parts[id]
   // Small screens can crowd a drain or a pair of internal parts.
   // Try another clear spot without relaxing the visibility test on the body.
   const choices=(header||['bypass','drain','pump','plate','filter','plc','vfd'].includes(kind))?offsets(dx,dy,kind):null
   list.push({id,key,kind,p:point(a),name,dx,dy,choices,exterior:list===outer&&name.startsWith('Open '),action:()=>activate(id,slot)})
 }
 for(const [id,p] of Object.entries(parts)){
   const [x,y,z]=p.spot
   const k=id.at(-1),side=z>0?1:-1,tag=p.tag
   if(p.kind==='cdu'){
     add(outer,id,[x,1.39,z],'Open CDU '+k)
     const local=(name,d,h,u,l,dx=0,dy=0,suffix='')=>{
       const key=name+k
       add(inside[k],key,[x+d,h,z+u],l,dx,dy,key+suffix,suffix?Number(suffix)-1:-1)
     }
     local('filter',-.586,1.61,-.594,'Open return strainer',-14,1)
     local('hx',-.486,1.93,.288,'Open plate heat exchanger')
     local('plc',-.594,2.122,-.324,'Open control panel',0,-1)
     local('vfd',-.591,1.666,-.349,'Open VFD for pump P1',0,-4,'1')
     local('vfd',-.591,1.666,-.176,'Open VFD for pump P2',0,-4,'2')
     local('facility',-.701,2.16,.72,'Inspect facility water connections',0,0)
     local('pump',-.52,.77,-.277,'Open pump P1',-15,-9,'1')
     local('pump',-.52,.77,.36,'Open pump P2',15,-9,'2')
     add(inside[k],'crope'+k,parts['crope'+k].pin,'Inspect CDU leak rope')
   }else if(p.kind==='rack'){
     const row=id.slice(-2)
     add(outer,id,[x,1.82,z+.80*side],'Open IT rack '+row)
     racks[row]=[]
     add(racks[row],'rrope'+row,parts['rrope'+row].pin,'Inspect rack leak rope')
     for(let j=0;j<4;j++)add(racks[row],'plate'+row,[x-.096,.551+.482*j,z+.784*side],'Open cold plate '+(j+1),0,0,'plate'+row+j,j)
   }else if(id==='buffer'){
     add(outer,id,[x,1.531,z+.414],'Open buffer tank')
   }else if(id==='exp'){
     add(outer,id,[-3.52,.76,3.76],'Open expansion tank')
   }else if(id==='air'){
     add(outer,id,[x,5.49,z],'Open air separator',-11,0)
   }else if(p.kind==='bypass'){
     add(outer,id,p.pin,'Open minimum-flow bypass valve · '+tag,28,-4)
   }else if(p.kind==='drain'){
     add(outer,id,p.pin,'Open low-point drain · '+tag,-14,6)
   }else if(p.kind==='vent'){
     add(outer,id,[x,y+.061,z],'Open '+(id==='vent-a'?'automatic vent':'high-point vent')+' · '+tag,id==='vent-c'?18:-17,-6)
   }else if(p.kind==='shut'||p.kind==='rshut'){
     add(outer,id,p.pin,'Inspect '+p.name.toLowerCase()+' · '+tag)
   }else if(p.kind==='ev'){
     add(outer,id,[x,3.10,z+.193*side],'Open Energy Valve · '+tag,9,-5)
   }
 }
 // Reserve space for the service valves before laying out the nearby vents.
 outer.sort((a,b)=>Number(!!parts[b.id].pin)-Number(!!parts[a.id].pin))
 function layout(camera,w,h,chosen,unit,box,mobile,isolated,rackOpen){
   const p=parts[chosen],row=chosen.slice(-2)
   const openRack=rackOpen||['plate','rrope'].includes(p?.kind)
   let list=outer.filter(b=>b.kind!=='shut'&&b.kind!=='rshut')
   if(isolated)list=[]
   else if(unit)list=inside[unit].filter(b=>b.kind!=='crope'||b.id!==chosen)
   else if(openRack)list=racks[row].filter(b=>b.kind!=='rrope'||b.id!==chosen)
   // Let both position flags show when inspecting either shutoff.
   else if(['shut','rshut'].includes(p?.kind))list=outer.filter(b=>b.id==='ev'+row)
   else if(['branch','ev'].includes(p?.kind))list=outer.filter(b=>
     ['shut','rshut','ev'].includes(b.kind)&&b.id.endsWith(row)&&(b.id!==chosen||b.kind==='ev'))
   else if(p)list=outer.filter(b=>b.id===chosen||
     (p.kind==='branch'&&b.id==='ev'+row)||(p.kind==='train'&&b.id==='cdu'+chosen.at(-1))||
     (p.kind==='air'&&b.id==='vent-a')||(p.kind==='return'&&b.id==='air')||
     parts[b.id].header===chosen||parts[b.id].vessel===chosen||((p.kind==='supply'||p.kind==='return')&&b.id==='bypass'))
   const r=chosen&&!mobile?box.left:w,bottom=chosen&&mobile?box.top:h
   const top=chosen&&mobile?back.getBoundingClientRect().bottom+4:0
   eye.setFromMatrixColumn(camera.matrixWorld,2)
   const active=chosen&&list.some(pin=>pin.id===chosen)?chosen:''
   paint('system',list,camera,w,h,0,r,top,bottom,active,sight(camera,w),unit?eye.x>-.045:openRack?eye.z*Math.sign(p.spot[2])<.01:false)
 }
 return layout
}
// Animated sections have no shared system pipes. Check their local
// connections against the rendered surface as the camera turns. Flow
// traces and moving diaphragms should not cause pins to blink.
const connections={
 filter:['cap','inlet','outlet'],
 pump:['eye','outlet'],ev:['meter','probe','return'],buffer:['inlet','outlet'],
 air:['inlet','outlet'],exp:['branch'],vent:['inlet'],bypass:['inlet','outlet'],
 drain:['inlet','outlet'],hx:['frame'],plate:['inlet','outlet','base','chip']
}
export function sectionMarkers(kind,labels,focus,openDrain,owner){
 const list=Object.entries(innerPoints[kind]).map(([id,a])=>{
   const jump=id==='drain'&&openDrain
   return {id,key:kind+'-'+id,name:labels[id][0],p:point(a),jump,action:jump||(()=>focus(id))}
 })
 function blocked(id,x,y){
   const front=owner(x,y)
   if(kind==='plc'||kind==='vfd')return !!front&&front!==id
   if(kind==='plate'&&id==='tim')return front!=='tim'
   return id!==front&&connections[kind].includes(front)
 }
 return (camera,r,selected,locate)=>{
   if(locate)for(const pin of list)pin.p.fromArray(locate(pin.id))
   paint(kind,list,camera,r.w,r.h,r.y,r.w,r.y,r.y+r.h,selected,null,false,blocked)
 }
}
export function clearMarkers(){
 // Release interaction as soon as focus changes. Leave the old marks
 // in place just long enough for their opacity transition to finish.
 for(const node of cache.values()){
   if(node.hidden){node.remove();continue}
   node.inert=true
   node.setAttribute('aria-hidden','true')
   node.hidden=true
   setTimeout(()=>node.remove(),210)
 }
 cache.clear();current=[];mode=''
}
function place(choices,previous,fit){
 const [x,y]=previous
 const distance=([a,b])=>(x-a)**2+(y-b)**2
 const nearby=x||y?[...choices].sort((a,b)=>distance(a)-distance(b)):choices
 let fallback
 for(const option of nearby){
   const quality=fit(option)
   if(quality===2)return option
   if(quality===1&&!fallback)fallback=option
 }
 return fallback||(fit([0,0])?[0,0]:null)
}
function moveOffset(node,from,to,d){
 if(node.hidden||!node.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const a=(from[0]-to[0])*d,b=(from[1]-to[1])*d
 // Ease small adjustments. Fade in at the new spot on a side
 // change, rather than sliding the plus across a pipe.
 node._shift?.cancel()
 node._shift=node.animate(Math.hypot(a,b)<=15?
   [{translate:a+'px '+b+'px'},{translate:'0px 0px'}]:
   [{opacity:0},{opacity:1}],{duration:145,easing:'ease-out'})
}
function paint(scope,list,camera,w,h,y0,right,top,bottom,active,surface,away,blocked){
 if(mode!==scope||list.length!==current.length||list.some((pin,i)=>current[i]!==pin)){
   clearMarkers();mode=scope;current=list
   for(const pin of list){
     const node=document.createElement('button')
     node.type='button';node.className='pin'
     if(scope==='plc')node.classList.add('panel-device')
     node.setAttribute('aria-label',scope==='system'?pin.name:pin.jump?'Open low-point drain':'Inspect '+pin.name)
     if(scope!=='system'&&!pin.jump)node.setAttribute('aria-controls','detail-'+pin.id)
     node.dataset.label=pin.name
     if(scope!=='system')node.setAttribute('aria-describedby','about-'+pin.id)
     node.onclick=pin.action
     node.hidden=true
     node.inert=true
     node.setAttribute('aria-hidden','true')
     pins.append(node);cache.set(pin.key,node)
   }
 }
 const compact=w<610,touch=touchView.matches
 const sep=surface?(compact?28:34):touch?29:24
 const scale=w*camera.zoom/(camera.right-camera.left)
 const seen=[]
 const fittings=[]
 for(const pin of list)if(pin.choices){
   screen.copy(pin.p).project(camera)
   fittings.push({pin,x:(1+screen.x)*w/2,y:y0+(1-screen.y)*h/2})
 }
 // Give the selected part priority when markers are close together.
 const priority=touch&&active?list.find(pin=>pin.id===active):null
 const corner=(back.hidden?listButton:back).getBoundingClientRect()
 const playback=play.getBoundingClientRect()
 const toggle=viewSwitch.hidden?null:viewSwitch.getBoundingClientRect()
 const order=priority?[priority,...list.filter(pin=>pin!==priority)]:list
 for(const pin of order){
   screen.copy(pin.p).project(camera)
   const node=cache.get(pin.key),sx=(1+screen.x)*w/2,sy=y0+(1-screen.y)*h/2
   const isActive=pin.id===active
   const d=surface?Math.min(compact ? .8 : 1,Math.max(pin.choices ? .8 : 0,scale/81)):1
   const gap=sep+(node.hidden&&surface?3:0)
   const edge=compact ? 8.5 : pin.choices ? 9 : 9.5
   const previous=node._offset||[pin.dx||0,pin.dy||0]
   function fit([ox,oy]){
     const dx=ox*d,dy=oy*d,x=sx+dx,y=sy+dy
     if(x<13||x>right-13||y<top+13||y>bottom-13)return 0
     if(x<corner.right+15&&y<corner.bottom+15)return 0
     if(x>playback.left-15&&x<playback.right+15&&y<playback.bottom+15)return 0
     if(toggle&&x>toggle.left-16&&x<toggle.right+16&&y<toggle.bottom+16)return 0
     if(seen.some(other=>(other.x-x)**2+(other.y-y)**2<(pin.choices&&other.adaptive?29:gap)**2))return 0
     if(blocked&&blocked(pin.id,x,y))return 0
     // Use the outside of the cluster first. A marker next to the
     // wrong valve is hard to interpret when looking down the header.
     const quality=surface?clearSpot(surface,pin,dx,dy,edge):2
     if(quality===2&&pin.choices&&fittings.some(other=>other.pin!==pin&&
       (x-other.x)**2+(y-other.y)**2<Math.min(21**2,dx*dx+dy*dy)))return 1
     return quality
   }
   let skip=away||sx<0||sx>right||sy<top||sy>bottom
   if(!skip&&surface){
     skip=(pin.kind==='rack'||pin.kind==='ev')&&eye.z*Math.sign(pin.p.z)<.20||
       !visibleBody(surface,pin,scale,!node.hidden)
   }
   let offset=previous
   if(!skip){
     // Use a centered plus only as a last resort, and move it off
     // the actuator again as soon as a side location opens up.
     const side=previous[0]||previous[1]
     if((pin.choices&&!side)||!fit(previous)){
       offset=pin.choices&&place(pin.choices,previous,fit)
       if(!offset){skip=true;offset=previous}
       else if(offset[0]!==previous[0]||offset[1]!==previous[1]){
         moveOffset(node,previous,offset,d)
         node._offset=offset
       }
     }
   }
   if(skip)node._shift?.cancel()
   const x=sx+offset[0]*d,y=sy+offset[1]*d
   if(node.hidden!==!!skip){
     node.inert=!!skip
     node.setAttribute('aria-hidden',String(!!skip))
     node.hidden=!!skip
   }
   if(!skip)seen.push({x,y,adaptive:!!pin.choices})
   const tx='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)'
   if(tx!==node._pos){node.style.transform=tx;node._pos=tx}
   if(skip)continue
   if(isActive!==node._active){
     node._active=isActive
     if(scope!=='system'&&!pin.jump)node.setAttribute('aria-pressed',String(isActive))
     node.classList.toggle('current',isActive)
     if(scope==='system'){
       const name=pin.exterior?(isActive?'Look inside ':'View ')+pin.name.slice(5):pin.name
       node.setAttribute('aria-label',name)
       node.dataset.label=name
     }
   }
   const side=x<Math.min(135,right/2)?'left':x>right-135?'right':''
   if(node.dataset.side!==side)node.dataset.side=side
   const below=y<top+61||!!(corner&&x<corner.right+130&&y<corner.bottom+57&&top<corner.bottom)
   node.classList.toggle('below',below)
 }
}
