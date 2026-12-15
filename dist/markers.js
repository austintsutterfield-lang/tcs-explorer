import {Vector3} from './three.js'
import {sightLines} from './sight.js'
import {innerPoints} from './points.js'

const point=a=>new Vector3(...a)
const pins=document.getElementById('pins')
const cache=new Map()
const eye=new Vector3(),screen=new Vector3()
let current=[],mode=''
// Sample a ring on the body of each part, in model metres. A visible
// fastener or a sliver of valve body is not enough to identify the part.
const radius={cdu:.68,rack:.42,buffer:.355,exp:.30,air:.21,bypass:.097,
 drain:.054,vent:.078,ev:.093,shut:.066,rshut:.066,rrope:.032,crope:.041,filter:.067,pump:.132,control:.119,hx:.21,facility:.036,plate:.032}
const cross=[[0,0],[-1,0],[1,0],[0,1],[0,-1]]
const ring=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)])
function clearView(surface,pin,scale,dx,dy,edge,visible){
 const {p,id,kind}=pin
 // Piping within a CDU or rack can share its owner's selectable ID.
 const own=hit=>hit?.id===id&&(!hit.route||kind==='facility')
 if(!own(surface(p,0,0)))return false
 const r=radius[kind]*scale
 const required=visible?5:6
 let count=0
 for(const [x,y] of ring)if(own(surface(p,x*r,y*r)))count++
 if(count<required)return false
 // Check the actual circle too, including its offset from the device.
 // Leave a small margin for the pixel grid at the edge of a fitting.
 if(dx||dy){
   for(const [a,b] of cross){
     const center=surface(p,dx+a,dy+b)
     if(center&&!own(center))return false
   }
 }
 for(const [x,y] of ring){
   const hit=surface(p,dx+x*edge,dy+y*edge)
   if(hit&&!own(hit)&&(hit.route||surface.depth>-.02))return false
 }
 return true
}
export function systemMarkers(parts,activate,group){
 const sight=sightLines(group)
 const outer=[],inside={A:[],B:[]},racks={}
 function add(list,id,a,name,dx=0,dy=0,key=id,slot=-1){
   list.push({id,key,kind:parts[id].kind,p:point(a),name,dx,dy,action:()=>activate(id,slot)})
 }
 for(const [id,p] of Object.entries(parts)){
   const [x,y,z]=p.spot
   const k=id.at(-1),side=z>0?1:-1,tag=p.tag
   if(p.kind==='cdu'){
     add(outer,id,[x,1.63,z],'Open CDU '+k)
     const local=(name,d,h,u,l,dx=0,dy=0,suffix='')=>{
       const key=name+k
       add(inside[k],key,[x+d,h,z+u],l,dx,dy,key+suffix)
     }
     local('filter',-.586,1.61,-.594,'Inspect return strainer',-14,1)
     local('control',-.57,1.926,-.343,'Inspect CDU controller',13,-1)
     local('hx',-.486,1.93,.288,'Open plate heat exchanger')
     local('facility',-.701,2.16,.987,'Inspect facility water connections',0,0)
     local('pump',-.52,.77,-.277,'Open pump P1',-15,-9,'1')
     local('pump',-.52,.77,.36,'Open pump P2',15,-9,'2')
     add(inside[k],'crope'+k,parts['crope'+k].pin,'Inspect CDU leak rope')
   }else if(p.kind==='rack'){
     const row=id.slice(-2)
     add(outer,id,[x,1.82,z+.80*side],'Open IT rack '+row)
     racks[row]=[]
     add(racks[row],'rrope'+row,parts['rrope'+row].pin,'Inspect rack leak rope')
     for(let j=0;j<4;j++)add(racks[row],'plate'+row,[x-.096,.599+.482*j,z+.784*side],'Open cold plate '+(j+1),0,0,'plate'+row+j,j)
   }else if(id==='buffer'){
     add(outer,id,[x,1.531,z+.414],'Open buffer tank')
   }else if(id==='exp'){
     add(outer,id,[-3.52,.76,3.76],'Open expansion tank')
   }else if(id==='air'){
     add(outer,id,[x,5.49,z],'Open air separator',-11,0)
   }else if(p.kind==='bypass'){
     add(outer,id,p.pin,'Open minimum-flow bypass valve · '+tag,28,-4)
   }else if(p.kind==='drain'){
     add(outer,id,p.pin,'Open '+parts[p.vessel].name.toLowerCase()+' drain · '+tag,id==='drain-a'?11:-14,6)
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
 function layout(camera,w,h,chosen,unit,box,mobile,isolated){
   const p=parts[chosen],row=chosen.slice(-2)
   const openRack=['rack','plate','rrope'].includes(p?.kind)
   let list=outer.filter(b=>b.kind!=='shut'&&b.kind!=='rshut')
   if(isolated)list=[]
   else if(unit)list=inside[unit].filter(b=>b.kind!=='crope'||b.id!==chosen)
   else if(openRack)list=racks[row].filter(b=>b.kind!=='rrope'||b.id!==chosen)
   else if(['branch','shut','rshut','ev'].includes(p?.kind))list=outer.filter(b=>
     ['shut','rshut','ev'].includes(b.kind)&&b.id.endsWith(row)&&(b.id!==chosen||b.kind==='ev'))
   else if(p)list=outer.filter(b=>b.id===chosen||
     (p.kind==='branch'&&b.id==='ev'+row)||(p.kind==='train'&&b.id==='cdu'+chosen.at(-1))||
     (p.kind==='air'&&b.id==='vent-a')||(p.kind==='return'&&b.id==='air')||
     parts[b.id].vessel===chosen||((p.kind==='supply'||p.kind==='return')&&b.id==='bypass'))
   const r=chosen&&!mobile?box.left:w,bottom=chosen&&mobile?box.top:h-66
   const top=chosen&&mobile?56:0
   eye.setFromMatrixColumn(camera.matrixWorld,2)
   paint('system',list,camera,w,h,0,r,top,bottom,'',sight(camera,w),unit?eye.x>-.045:openRack?eye.z*Math.sign(p.spot[2])<.01:false)
 }
 return layout
}
// Animated sections have no shared system pipes. Check their local
// connections against the rendered surface as the camera turns. Flow
// traces and moving diaphragms should not cause pins to blink.
const connections={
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
function paint(scope,list,camera,w,h,y0,right,top,bottom,active,surface,away,blocked){
 if(mode!==scope||list.length!==current.length||list.some((pin,i)=>current[i]!==pin)){
   clearMarkers();mode=scope;current=list
   for(const pin of list){
     const node=document.createElement('button')
     node.type='button';node.className='pin'
     node.setAttribute('aria-label',scope==='system'?pin.name:pin.jump?'Open low-point drain':'Inspect '+pin.name)
     if(scope!=='system'&&!pin.jump)node.setAttribute('aria-controls','detail-'+pin.id)
     node.dataset.label=pin.name
     node.onclick=pin.action
     node.hidden=true
     node.inert=true
     node.setAttribute('aria-hidden','true')
     pins.append(node);cache.set(pin.key,node)
   }
 }
 const compact=w<610,sep=surface?(compact?28:34):(compact?21:24)
 const scale=w*camera.zoom/(camera.right-camera.left)
 const seen=[]
 for(const pin of list){
   screen.copy(pin.p).project(camera)
   const node=cache.get(pin.key),sx=(1+screen.x)*w/2,sy=y0+(1-screen.y)*h/2
   const isActive=pin.id===active
   const d=surface?Math.min(compact?.8:1,scale/81):1
   const dx=(pin.dx||0)*d,dy=(pin.dy||0)*d
   const x=sx+dx,y=sy+dy
   const gap=sep+(node.hidden&&surface?3:0)
   let skip=away||sx<0||sx>right||sy<top||sy>bottom||
     x<13||x>right-13||y<top+13||y>bottom-13||
     seen.some(other=>(other.x-x)**2+(other.y-y)**2<gap*gap)
   if(!skip&&blocked)skip=blocked(pin.id,x,y)
   if(!skip&&surface){
     skip=(pin.kind==='rack'||pin.kind==='ev')&&eye.z*Math.sign(pin.p.z)<.20||
       !clearView(surface,pin,scale,dx,dy,compact?8.5:9.5,!node.hidden)
   }
   if(node.hidden!==!!skip){
     node.inert=!!skip
     node.setAttribute('aria-hidden',String(!!skip))
     node.hidden=!!skip
   }
   // Keep the label attached to the moving valve through its exit fade.
   if(!skip)seen.push({x,y})
   const tx='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)'
   if(tx!==node._pos){node.style.transform=tx;node._pos=tx}
   if(skip)continue
   if(isActive!==node._active&&scope!=='system'&&!pin.jump){
     node._active=isActive
     node.setAttribute('aria-pressed',String(isActive))
   }
   const side=x<135?'left':x>right-135?'right':''
   if(node.dataset.side!==side)node.dataset.side=side
   node.classList.toggle('below',y<top+53)
 }
}
