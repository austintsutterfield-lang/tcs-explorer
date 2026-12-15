import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// Side section of the four-port, single-pass unit in the cabinet. Looking at
// the port end, the TCS connections are on the left and the facility pair
// on the right. The cut is stepped to expose the two port rows at once.
export function exchanger(){
 const V=(...p)=>new T.Vector3(...p),root=new T.Group(),pi=Math.PI
 const navy=0x34556c,iron=0x273c49,steel=0xb6c6d0,gray=0x728796,light=0xe1e9ec,rubber=0x20313a
 const primary={id:'primary',z:.405,height:1.00,dir:-1,input:0x168e86,output:0x8c649a}
 const secondary={id:'secondary',z:-.405,height:1.365,dir:1,input:0xd16a41,output:0x247eae}
 const flows=[primary,secondary]
 const clamp=t=>Math.max(0,Math.min(1,t))
 const fade=t=>{t=clamp(t);return t*t*(3-2*t)}
 const end=-.848,step=.353,count=6,far=end+step*count,mid=(end+far)*.5
 const channels=Array.from({length:count},(_,i)=>({i,x:end+step*(i+.5),flow:i%2?primary:secondary}))
 function mesh(id,g,c,x=0,y=0,z=0,flat=false){
   const mat=flat?new T.MeshBasicMaterial({color:c}):new T.MeshPhongMaterial({color:c,specular:[steel,light,gray].includes(c)?0x757575:0x303030})
   const m=new T.Mesh(g,mat)
   m.position.set(x,y,z);m.userData.id=id;root.add(m)
   return m
 }
 function box(id,x,y,z,w,h,d,c,r=0){
   return mesh(id,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z)
 }
 function cylinder(id,x,y,z,r,len,c,n=18){
   const m=mesh(id,new T.CylinderGeometry(r,r,len,n),c,x,y,z)
   m.rotation.z=-pi/2;return m
 }
 function nut(x,y,z,dir){
   cylinder('frame',x+dir*.012,y,z,.071,.024,steel)
   cylinder('frame',x+dir*.047,y,z,.059,.054,iron,6)
   cylinder('frame',x+dir*.084,y,z,.033,.06,gray)
   for(let i=0;i<3;i++)cylinder('frame',x+dir*(.083+.012*i),y,z,.034,.006,light,12)
 }
 // Terminal plates, exposed tie bars and recessed backing.
 const xLeft=end-.103,xRight=far+.103
 for(const [x,sign] of [[xLeft,-1],[xRight,1]]){
   box('frame',x,0,0,.174,3.385,1.407,navy,.039)
   box('frame',x+sign*.085,0,0,.012,3.25,1.287,iron,.004)
   box('frame',x+sign*.092,0,0,.016,3.196,1.242,navy,.006)
   for(const z of [-.591,.591])for(const y of [-1.567,0,1.567])nut(x+sign*.09,y,z,sign)
   for(const y of [-1.294,1.294])box('frame',x,y,.695,.151,.161,.038,steel,.009)
   box('frame',x,-1.689,.0,.248,.07,1.405,iron,.017)
 }
 for(const y of [-1.566,1.566])for(const z of [-.592,.592]){
   cylinder('frame',mid,y,z,.034,far-end+.11,steel)
 }
 cylinder('frame',mid,0,-.594,.034,far-end+.11,steel)
 box('frame',mid,0,-.632,far-end,3.095,.05,iron)
 for(const s of [-1,1]){
   box('frame',mid,1.558*s,-.027,far-end,.102,.141,gray,.008)
   box('frame',mid,1.509*s,0,far-end,.038,1.133,steel)
 }
 // Each metal divider has a visible pressed profile between its flat ends.
 // The cut exposes the gasket land along both edges of each plate.
 for(let i=0;i<=count;i++){
   const x=end+i*step
   box('plates',x,0,-.115,.036,1.668,1.191,steel)
   for(const s of [-1,1]){
     box('plates',x,s*1.182,-.563,.035,.64,.079,gray)
     box('plates',x,s*.833,.461,.058,.062,.087,light,.006)
     box('seals',x+s*.027,0,.502,.013,1.673,.037,rubber)
   }
   const pos=[],idx=[]
   for(let j=0;j<=46;j++){
     const dx=.009*(j%2?1:-1)*(i%2?1:-1),y=-.81+j/46*1.62
     pos.push(x+dx-.019,y,.504,x+dx,y,.546,x+dx+.019,y,.504)
     if(j)for(let t=0;t<2;t++){
       const a=(j-1)*3+t;idx.push(a,a+1,a+4,a,a+4,a+3)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
   mesh('plates',g,i%2?light:steel).material.side=T.DoubleSide
 }
 // Each port feeds only every other gap. The other gaps are sealed off.
 const arrows=[],heat=[]
 const arrow=new T.Shape([[-.047,-.03],[0,.047],[.047,-.03],[.024,-.03],[0,.006],[-.024,-.03]].map(v=>new T.Vector2(...v)))
 const arrowGeo=new T.ExtrudeGeometry(arrow,{depth:.007,bevelEnabled:false})
 function trail(flow,path,n,scale=1,shift=0){
   const [a,b]=path.map(pt=>V(...pt))
   const rotation=-Math.atan2(b.x-a.x,b.y-a.y)
   for(let i=0;i<n;i++){
     const m=mesh(flow.id,arrowGeo,0xffffff,0,0,0,true)
     m.material.side=T.DoubleSide;m.userData.marker=true
     m.rotation.z=rotation
     arrows.push({m,a,b,offset:(i+shift)/n,n,scale})
   }
 }
 const portEnds=[]
 for(const f of flows){
   const stations=channels.filter(c=>c.flow===f)
   const last=stations.at(-1).x
   for(const s of [-1,1]){
     const first=root.children.length
     const inlet=s===-f.dir,c=inlet?f.input:f.output,y=s*f.height,z=f.z
     // Solid port through the pressure frame with an open section inside the pack.
     cylinder(f.id,-1.376,y,z,.117,.839,c,32)
     cylinder(f.id,-1.142,y,z,.171,.145,iron,28)
     cylinder(f.id,-1.219,y,z,.151,.039,steel,28)
     cylinder(f.id,-1.272,y,z,.135,.055,gray,28)
     cylinder(f.id,-1.697,y,z,.168,.101,steel,32)
     cylinder(f.id,-1.758,y,z,.159,.024,iron,30)
     cylinder(f.id,-1.772,y,z,.123,.016,c,32)
     for(let m=0;m<8;m++)cylinder(f.id,-1.78,y+Math.sin(m*pi/4)*.142,z+Math.cos(m*pi/4)*.142,.011,.023,steel,6)
     portEnds.push({id:f.id,inlet,point:V(-1.776,y,z),color:c})
     const a=end-.026,b=last+.111,l=b-a,center=(a+b)/2
     box(f.id,center,y,z,l,.189,.15,c,.013)
     for(const sign of [-1,1])box('plates',center,y+.1*sign,z-.008,l,.018,.202,gray,.003)
     box('seals',b,y,z,.016,.217,.197,rubber)
     for(let i=1;i<count;i++){
       const x=end+i*step
       for(const side of [-1,1])box('seals',x,y+side*.096,z+.057,.07,.04,.102,rubber,.004)
     }
     const segment=[[a+.024,y,z+.089],[last,y,z+.089]]
     trail(f,inlet?segment:segment.slice().reverse(),6,.89,s*.09)
     // Flow marks on the exposed port sleeves point into or out of the unit.
     const stub=[[-1.673,y,z+.119],[-1.309,y,z+.119]]
     trail(f,inlet?stub:stub.slice().reverse(),2,.89)
     for(const m of root.children.slice(first))if(m.position.x>=end-.06||m.userData.marker)m.userData.manifold=f.id
   }
 }
 // Fluid colors follow temperature along each passage. Only heat is shown
 // crossing the metal, never a fluid marker. Use one gradient per circuit.
 function fillMap(f){
   const cn=document.createElement('canvas');cn.width=96;cn.height=384
   const ctx=cn.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,384)
   const colors=f===primary?['#168e86','#158e94','#457e9c','#735f97','#8c649a']:['#247eae','#337db2','#977c74','#d46b3f','#d16a41']
   colors.forEach((c,k)=>gradient.addColorStop(k/4,c))
   ctx.fillStyle=gradient;ctx.fillRect(0,0,96,384)
   const edge=ctx.createLinearGradient(0,0,96,0)
   for(const [v,a] of [[0,.36],[.14,.073],[.47,0],[.88,.08],[1,.38]])edge.addColorStop(v,'rgba(13,35,49,'+a+')')
   ctx.fillStyle=edge;ctx.fillRect(0,0,96,384)
   for(let j=-20;j<410;j+=23){
     ctx.strokeStyle='rgba(246,252,255,.09)';ctx.lineWidth=2.5;ctx.beginPath()
     ctx.moveTo(0,j);ctx.lineTo(48,j-14*f.dir);ctx.lineTo(96,j);ctx.stroke()
   }
   return new T.CanvasTexture(cn)
 }
 for(const f of flows)f.map=fillMap(f)
 for(const {i,x,flow:f} of channels){
   const id=f.id,z=.481
   box(id,x,0,.004,step-.045,1.62,.923,0x34404b)
   const film=mesh(id,new T.PlaneGeometry(step-.05,1.63),0xffffff,x,0,z,true)
   film.material.map=f.map
   for(const s of [-1,1]){
     const col=s===f.dir?f.output:f.input
     const points=[V(x,s*.786,.411),V(x,s*.879,f.z+.025),V(x,s*f.height,f.z)]
     const curve=new T.CatmullRomCurve3(points)
     const g=new T.TubeGeometry(curve,12,.097,14,false)
     mesh(id,g,col).userData.manifold=id
     box(id,x,s*.79,.392,step-.05,.095,.174,col,.029)
     for(const side of [-1,1])box('seals',x+side*.112,s*.831,.421,.028,.07,.118,rubber,.007)
   }
   // Spread each inlet among three passages. Keep markers on the visible
   // centerline of their own channel, away from the orthogonal port runs.
   trail(f,[[x,-f.dir*.779,z+.014],[x,f.dir*.779,z+.014]],4,1.23,.21*(i%3))
   if(f===secondary){
     for(const sign of [-1,1]){
       const leg=[[x,sign*.895,f.z+.154],[x,sign*1.283,f.z+.109]]
       trail(f,sign>0?leg:leg.reverse(),1,.84)
     }
   }
 }
 const heatGeo=new T.SphereGeometry(1,8,5)
 for(let i=1;i<count;i++){
   const direction=i%2?1:-1
   for(let j=0;j<3;j++){
     const m=mesh('heat',heatGeo,0xffde7f,0,0,0,true)
     heat.push({m,direction,x:end+i*step,y:(j-1)*.482+.079,offset:i*.176+j*.293})
   }
 }
 let trace=''
 function isolate(id){
   trace=id
   for(const m of root.children){
     const k=m.userData.id
     const other=trace&&((k==='primary'||k==='secondary')&&trace!==k)
     m.userData.wash=other?.79:trace&&k!==trace?.24:0
     if(m.userData.manifold)m.visible=!trace||m.userData.manifold===trace
     else if(m.userData.marker)m.visible=!other
   }
 }
 function update(t,selection){
   for(const {m,a,b,offset,n,scale} of arrows){
     const f=(t*(n<=2?11:n===4?4:3)+1+offset)%1
     m.position.lerpVectors(a,b,f)
     const k=Math.min(1,Math.min(f,1-f)*n*2.56)
     m.scale.setScalar(Math.max(.0001,k*scale))
   }
   for(const {m,direction,x,y,offset} of heat){
     const p=(t*11+offset)%1,q=Math.sin(pi*p)
     m.visible=!trace&&(selection==='heat'||(t>=.47&&t<=.765))
     m.position.set(x+direction*.218*(p-.5),y,.583)
     const intensity=selection==='heat'?1:fade((t-.47)/.026)*fade((.765-t)/.026)
     m.scale.set(.056,.021,.018).multiplyScalar(Math.max(.0001,q*intensity))
   }
 }
 update(0)
 return {root,yaw:-.35,el:.075,span:4.20,period:16,update,isolate,portEnds}
}
