import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// Section of a single-pass, parallel-fin cold plate. Widths and layer heights
// are exaggerated for legibility. The cover is sectioned away inside the seal.
const V=(...p)=>new T.Vector3(...p),pi=Math.PI
const zFeed=.656,portY=.275,pitch=.18,lanes=10
export const platePoints={
 inlet:[-1.83,portY+.16,zFeed],channels:[-.51,.417,.27],
 fins:[.47,.431,-.36],outlet:[1.83,portY+.16,-zFeed],
 base:[.83,.049,1.245],tim:[-.81,-.057,.74],chip:[-.63,-.218,1.254]
}
export function coldPlate(){
 const root=new T.Group(),cooler=new T.Group(),board=new T.Group(),interfaceLayer=new T.Group()
 root.add(cooler,board,interfaceLayer)
 const copper=0xcf804e,edge=0xf0ae76,bronze=0xaa5736,bead=0x382e2b,
       steel=0xa3b5bf,light=0xdae5e8,alloy=0x667987,graphite=0x233541,
       teal=0x165350,ink=0x172a34,gold=0xffbb2c,blue=0x207ba9,warm=0xd46536
 function mesh(parent,id,g,c,x,y,z,matte=false){
   const mat=matte?new T.MeshBasicMaterial({color:c}):
     new T.MeshPhongMaterial({color:c,specular:[steel,light,alloy].includes(c)?0x747474:[copper,edge,bronze].includes(c)?0x58504b:0x25292a})
   const m=new T.Mesh(g,mat)
   m.userData.id=id;m.position.set(x,y,z);parent.add(m)
   return m
 }
 function block(parent,id,x,y,z,w,h,d,c,r=0){
   return mesh(parent,id,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z)
 }
 function disc(parent,id,x,y,z,r,len,c,n=24,side=false){
   const m=mesh(parent,id,new T.CylinderGeometry(r,r,len,n),c,x,y,z)
   if(side)m.rotation.z=pi/2
   return m
 }
 function plane(parent,id,x,y,z,w,d,paint){
   const canvas=document.createElement('canvas')
   canvas.width=768;canvas.height=384
   const g=canvas.getContext('2d')
   paint(g,canvas.width,canvas.height)
   const obj=mesh(parent,id,new T.PlaneGeometry(w,d),0xffffff,x,y,z,true)
   obj.rotation.x=-pi/2
   obj.material.map=new T.CanvasTexture(canvas)
   return obj
 }
 // Package, contact surface and the edge of the motherboard. The interface
 // film touches both mating faces in the assembled position.
 const chip=(...a)=>block(board,'chip',...a)
 chip(0,-.555,0,3.75,.098,3.02,teal,.038)
 plane(board,'chip',0,-.504,0,3.69,2.96,(g,w,h)=>{
   g.fillStyle='#154c4a';g.fillRect(0,0,w,h)
   for(const side of [0,1]){
     g.save()
     if(side){g.translate(w,h);g.rotate(pi)}
     g.lineWidth=1.6
     for(let j=0;j<35;j++){
       const a=18+j*20,b=12+j%5*3
       g.strokeStyle=j%3?'#28706a':'#25605c'
       g.beginPath();g.moveTo(a,76);g.lineTo(a,b+11);g.lineTo(a+11,b);g.lineTo(a+11,b-6);g.stroke()
       g.fillStyle=j%4?'#58927e':'#d2b47a'
       g.beginPath();g.arc(a+11,b-6,2,0,pi*2);g.fill()
     }
     g.restore()
   }
 })
 chip(0,-.451,0,3.23,.109,2.75,ink,.043)
 chip(0,-.381,0,3.095,.042,2.67,alloy,.021)
 chip(0,-.344,0,2.86,.045,2.57,0x18534b,.02)
 chip(0,-.29,0,2.31,.072,2.48,graphite,.025)
 chip(0,-.198,0,2.42,.146,2.52,steel,.038)
 chip(0,-.122,0,2.22,.023,2.41,light,.009)
 plane(board,'chip',0,-.109,0,2.195,2.387,(g,w,h)=>{
   const shine=g.createLinearGradient(0,0,w,h)
   for(const [s,c] of [[0,'#98acb7'],[.25,'#b2c7d0'],[.5,'#e2ebef'],[.63,'#ccdbe1'],[1,'#839daa']])shine.addColorStop(s,c)
   g.fillStyle=shine;g.fillRect(0,0,w,h)
   for(let i=0;i<h;i+=2){
     g.fillStyle='rgba(23,60,76,'+(.026+.025*Math.sin(i*22.128))+')';g.fillRect(0,i,w,1)
   }
   g.strokeStyle='#f6f8f9';g.lineWidth=3;g.strokeRect(4,4,w-8,h-8)
 })
 block(interfaceLayer,'tim',0,-.085,0,2.19,.052,2.39,0x71909e,.013)
 plane(interfaceLayer,'tim',0,-.058,0,2.169,2.368,(g,w,h)=>{
   g.fillStyle='#849ba7';g.fillRect(0,0,w,h)
   for(let j=0;j<48;j++)for(let k=0;k<24;k++){
     g.fillStyle='rgba(226,242,251,'+(.09+.037*Math.cos(k*41+j))+')';g.fillRect(j*16+1,k*16+1,14,14)
   }
 })
 for(const side of [-1,1]){
   for(let k=0;k<9;k++){
     const z=(k-4)*.292,x=side*1.735
     chip(x,-.469,z,.153,.068,.18,0x314550,.012)
     for(const sign of [-1,1])chip(x,-.472,z+sign*.093,.14,.056,.02,steel)
   }
   for(let j=0;j<12;j++){
     const x=side*1.316,z=(j-5.5)*.177
     chip(x,-.301,z,.12,.053,.079,0xaa794d,.007)
     for(const s of [-1,1])chip(x+s*.053,-.298,z,.024,.059,.083,light,.006)
   }
   for(let j=0;j<13;j++){
     const x=.19*(j-6)
     chip(x,-.366,side*1.314,.077,.033,.053,0xcfa062,.005)
   }
   for(const end of [-1,1]){
     disc(board,'chip',side*1.475,-.354,1.176*end,.082,.095,steel)
     disc(board,'chip',side*1.475,-.304,1.176*end,.047,.009,graphite,10)
   }
 }
 // Machined copper base, perimeter land, cover seal and countersunk screws.
 const base=(...a)=>block(cooler,'base',...a)
 base(0,.043,0,3.19,.204,2.50,copper,.043)
 base(0,.146,0,3.133,.025,2.454,bronze,.012)
 for(const s of [-1,1]){
   base(0,.287,s*1.072,3.182,.306,.351,copper,.032)
   base(s*1.464,.288,0,.251,.304,1.838,copper,.024)
   base(0,.405,s*.919,2.68,.064,.04,edge,.01)
   base(0,.44,s*.97,2.724,.013,.065,bronze,.006)
   base(0,.449,s*.972,2.72,.028,.036,bead,.013)
   base(s*1.378,.44,0,.064,.013,1.876,bronze,.006)
   base(s*1.378,.449,0,.036,.028,1.883,bead,.012)
   for(const d of [-1,1]){
     const bend=new T.QuadraticBezierCurve3(V(s*1.353,.449,d*.972),V(s*1.378,.449,d*.972),V(s*1.378,.449,d*.935))
     mesh(cooler,'base',new T.TubeGeometry(bend,6,.018,8,false),bead,0,0,0)
     const x=1.448*s,z=1.095*d
     for(const [r,y,h,c,n] of [[.108,.44,.012,bronze,32],[.094,.45,.018,alloy,32],[.077,.468,.023,light,32],[.042,.481,.004,graphite,6],[.032,.484,.003,ink,6]]){
       disc(cooler,'base',x,y,z,r,h,c,n)
     }
   }
 }
 // Individual ribs extend from the base into the coolant. Channel color
 // represents the temperature change, not a second fluid or another loop.
 const gap=.14,run=.933,surface=.411
 const paintWater=(g,w,h)=>{
   const temp=g.createLinearGradient(0,0,w,0)
   for(const [p,c] of [[0,'#167eaf'],[.23,'#278eb8'],[.43,'#5795ad'],[.57,'#b58d76'],[.78,'#df7e46'],[1,'#d46738']])temp.addColorStop(p,c)
   g.fillStyle=temp;g.fillRect(0,0,w,h)
   const shade=g.createLinearGradient(0,0,0,h)
   for(const [p,a] of [[0,.44],[.17,.08],[.35,0],[.75,.035],[1,.32]])shade.addColorStop(p,'rgba(9,34,45,'+a+')')
   g.fillStyle=shade;g.fillRect(0,0,w,h)
 }
 const track=plane(cooler,'channels',0,surface,0,2*run,gap+.003,paintWater)
 for(let i=0;i<lanes;i++){
   const z=(i-(lanes-1)/2)*pitch
   block(cooler,'channels',0,.27,z,2*run,.27,gap+.002,0x27596b)
   const water=i?track.clone():track
   water.position.z=z
   if(i)cooler.add(water)
 }
 for(let k=0;k<=lanes;k++){
   const z=(k-lanes/2)*pitch
   block(cooler,'fins',0,.287,z,run*2,.277,pitch-gap,copper,.011)
   block(cooler,'fins',0,.425,z,run*2-.01,.009,pitch-gap-.01,edge,.004)
 }
 for(const sign of [-1,1]){
   const inlet=sign<0,id=inlet?'inlet':'outlet',color=inlet?blue:warm,z=-sign*zFeed
   block(cooler,id,sign*1.135,.278,0,.408,.264,1.80,color,.009)
   plane(cooler,id,sign*1.135,surface,0,.407,1.79,(g,w,h)=>{
     const fill=g.createLinearGradient(0,0,w,0)
     for(const [p,c] of [[0,'#175982'],[.25,'#207eae'],[.58,'#288db7'],[1,'#167caf']])fill.addColorStop(p,c)
     if(!inlet){
       const hot=g.createLinearGradient(0,0,w,0)
       for(const [p,c] of [[0,'#d46738'],[.52,'#db7744'],[.84,'#c56237'],[1,'#98482f']])hot.addColorStop(p,c)
       g.fillStyle=hot
     }else g.fillStyle=fill
     g.fillRect(0,0,w,h)
   })
   // Sectioned hose ferrules, hex fittings and reduced-bore ports.
   const axial=(x,r,h,c,n=32)=>disc(cooler,id,x*sign,portY,z,r,h,c,n,true)
   axial(1.854,.125,.68,color)
   axial(1.61,.164,.063,bronze)
   axial(1.653,.174,.069,alloy,6)
   axial(1.698,.145,.035,light)
   axial(1.733,.139,.04,graphite)
   axial(1.817,.165,.138,steel,32)
   axial(1.823,.169,.077,color)
   for(const s of [-1,1])axial(1.823+s*.052,.167,.012,light)
   axial(1.918,.147,.067,graphite)
   for(let k=0;k<3;k++)axial(1.95+.032*k,.136,.016,color)
   axial(2.20,.129,.023,graphite)
   axial(2.214,.098,.011,color)
 }
 // Flow chevrons stay on the fluid surface. The distributor is fed near
 // one corner and the collector drains at the opposite corner.
 const chevron=new T.Shape([[-.058,.053],[0,-.054],[.058,.053],[.025,.053],[0,.008],[-.025,.053]].map(q=>new T.Vector2(...q)))
 const geometry=new T.ExtrudeGeometry(chevron,{depth:.007,bevelEnabled:false})
 function arrow(parent,id,color){
   const m=mesh(parent,id,geometry,color,0,0,0,true)
   m.material.side=T.DoubleSide
   m.userData.marker=true
   return m
 }
 const flow=[],heating=[]
 function trail(id,a,b,count,cycles,phase,size=1){
   const d=b.clone().sub(a),yaw=Math.atan2(d.x,d.z)
   for(let i=0;i<count;i++){
     const m=arrow(cooler,id,0xffffff)
     m.rotation.order='YXZ';m.rotation.set(-pi/2,yaw,0)
     flow.push({m,a,b,count,cycles,phase:(phase+i)/count,size})
   }
 }
 const level=surface+.009
 for(let j=0;j<lanes;j++){
   const z=(j-(lanes-1)/2)*pitch
   trail('channels',V(-1.017,level,z),V(1.017,level,z),4,4,.37+j*.136,.84)
 }
 for(const sign of [-1,1]){
   const id=sign<0?'inlet':'outlet',x=sign*1.152,z=-sign*zFeed
   trail(id,V(x,level,.712),V(x,level,-.712),3,5,.29)
   const leg=[V(sign*2.19,portY+.138,z),V(sign*2.023,portY+.138,z)]
   if(sign>0)leg.reverse()
   trail(id,...leg,1,16,.3,.91)
   const turn=[V(x+sign*.151,level,z),V(x,level,z)]
   if(sign>0)turn.reverse()
   trail(id,...turn,1,12,.33,.86)
 }
 // Gold chevrons climb from the processor lid through the interface film
 // and spreader. This is a visual heat trace, independent of mass flow.
 const heatShape=new T.Shape([[0,.096],[-.069,.013],[-.026,.013],[-.026,-.083],[.026,-.083],[.026,.013],[.069,.013]].map(p=>new T.Vector2(...p)))
 const hotArrow=new T.ExtrudeGeometry(heatShape,{depth:.01,bevelEnabled:false})
 function heatMark(color){
   const m=mesh(root,'base',hotArrow,color,0,0,0,true)
   m.material.side=T.DoubleSide;m.userData.marker=true
   return m
 }
 for(let j=-1;j<=1;j++)for(let i=0;i<3;i++){
   const m=heatMark(gold),rim=heatMark(0xa65918)
   heating.push({m,rim,x:j*.521,phase:i/3+Math.abs(j)*.058})
 }
 function positionOf(id,a,spread){
   const offset=id==='chip'?-.73:id==='tim'?0:.71
   return [a[0],a[1]+offset*spread,a[2]]
 }
 function update(t,selected,spread=0){
   cooler.position.y=.71*spread;board.position.y=-.73*spread;interfaceLayer.position.y=0
   for(const {m,a,b,count,cycles,phase,size} of flow){
     const f=(t*cycles+phase)%1
     m.position.lerpVectors(a,b,f)
     m.scale.setScalar(size*Math.max(.0001,Math.min(1,Math.min(f,1-f)*count*3.15)))
   }
   for(const {m,rim,x,phase} of heating){
     const p=(t*5+phase)%1
     const y=-.291-.73*spread+p*(.655+1.44*spread)
     const z=1.276-spread*.21*Math.sin(pi*p)**2
     m.position.set(x,y,z);rim.position.set(x,y,z-.014)
     const scale=(.79+.49*spread)*Math.max(.0001,Math.min(1,Math.min(p,1-p)*7))
     m.scale.setScalar(scale);rim.scale.set(1.22,1.125,.9).multiplyScalar(scale)
   }
 }
 update(0)
 return {root,yaw:-.255,el:.79,span:4.93,period:12,update,positionOf}
}
