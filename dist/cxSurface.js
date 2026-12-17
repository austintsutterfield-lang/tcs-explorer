import * as T from './three.js'

// The highlighted oxide and contamination are deliberately enlarged. This is
// an explanatory section through the bore, not a film-thickness calculation.
const pi=Math.PI, tau=2*pi
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const V=(...a)=>new T.Vector3(...a)
const navy=0x173745, steel=0xb5c9d4, bright=0xe3edf2, dark=0x395666, teal=0x008676
const polar=(x,r,a)=>[x,-r*Math.cos(a),-r*Math.sin(a)]

export function surface(s){
 const group=new T.Group(), labels=[], animate=[]
 const view=s.step===5||s.step===7?[s.compare?.21:.42,.61,1]:[.38,.33,1]
 const cache=new Map()
 function material(c){
   if(c.isMaterial)return c
   if(!cache.has(c))cache.set(c,new T.MeshPhongMaterial({color:c,specular:0x616b72,shininess:50}))
   return cache.get(c)
 }
 function add(g,c,at=[0,0,0],parent=group){
   const m=new T.Mesh(g,material(c))
   m.position.set(...at);parent.add(m)
   return m
 }
 function subgroup(x=0,y=0,z=0){
   const node=new T.Group()
   node.position.set(x,y,z);group.add(node)
   return node
 }
 function textMaterial(draw,w=512,h=256){
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const g=canvas.getContext('2d')
   draw(g,w,h)
   const map=new T.CanvasTexture(canvas)
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   return new T.MeshBasicMaterial({map})
 }
 // A radial strip on the X axis. The longitudinal profile carries the
 // counterbores and bevels so that all exposed edges are true sections.
 function lathe(node,profile,c,a=-pi,b=pi,n=92){
   const pos=[],idx=[],uv=[],colors=[]
   for(let i=0;i<profile.length;i++){
     const [x,r]=profile[i]
     for(let k=0;k<=n;k++){
       const alpha=a+(b-a)*k/n, j=i*(n+1)+k
       pos.push(...polar(x,r,alpha));uv.push(i/(profile.length-1),k/n)
       if(i&&k)idx.push(j-n-2,j-1,j,j-n-2,j,j-n-1)
       // Soft reflection of two strips of overhead light on brushed metal.
       const cos=Math.cos(alpha*2.8+.4)
       const shine=.76+.13*cos+.33*Math.pow(.5+.5*Math.cos(7*alpha+.7),8)
       colors.push(shine*.98,shine,shine*1.01)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.setIndex(idx);g.computeVertexNormals()
   const mat=material(c).clone()
   mat.side=T.DoubleSide;mat.vertexColors=true
   return add(g,mat,[0,0,0],node)
 }
 function section(x,h,missed){
   const node=subgroup(x),pass=s.step===7,R=1.14,D=1.32
   const a=-.82,b=2.29
   // The ferrules remain whole, making the relationship between the enlarged
   // surface and the original pipe clear even when viewing at an oblique angle.
   const ring=s.compare?.22:.36
   for(const sign of [-1,1]){
     const part=subgroup(x)
     part.scale.x=sign
     lathe(part,[[h,R],[h+ring,R],[h+ring+.024,R+.024],[h+ring+.024,D+.092],[h+ring,D+.112],[h+ring-.085,D+.112],[h+.042,D],[h,D]],steel)
     lathe(part,[[h+ring+.025,R+.083],[h+ring+.025,R+.128]],dark)
     lathe(part,[[h+ring+.026,R+.088],[h+ring+.026,R+.106]],bright)
     lathe(part,[[h+.037,D+.006],[h+.009,D+.006]],dark)
     lathe(part,[[h,D],[h,R]],bright,b,tau+a,44)
   }
   lathe(node,[[-h,R],[h,R]],steel,a,b)
   lathe(node,[[h,D],[-h,D]],0x92abb9,a,b)
   for(const angle of [a,b]){
     const strip=new T.BoxGeometry(2*h,.18,.009)
     const cut=add(strip,bright,polar(0,(R+D)/2,angle),node)
     cut.rotation.x=angle
     const line=add(new T.BoxGeometry(2*h,.015,.012),dark,polar(0,D-.008,angle),node)
     line.rotation.x=angle
   }
   // The free-iron sites are isolated points. Oxide also develops naturally
   // on clean steel. Teal marks the magnified film in the treated example.
   if(pass&&!missed){
     const coat=lathe(node,[[-h,R-.002],[-h,R-.061],[h,R-.061],[h,R-.002]],0x29b7aa,a,b)
     const edge=lathe(node,[[h+.001,R-.002],[h+.001,R-.061]],0x8bf4de,a,b)
     const rims=[a,b].map(theta=>{
       const m=add(new T.BoxGeometry(h*2,.064,.01),teal,polar(0,R-.032,theta),node)
       m.rotation.x=theta
       return m
     })
     animate.push(t=>{
       const u=.045+.955*smooth((t+.6)/6)
       for(const m of [coat,...rims]){m.scale.x=u;m.position.x=h*(u-1)}
       edge.position.x=2*h*(u-1)
     })
   }
   // Build an irregular curved deposit directly on the bore. Nested rings
   // transition from the edge stain to the affected area and dark centre.
   function patch(x0,ang,rx,ry,seed,stain){
     const colors=(stain?[0xb98460,0xca6427,0x923116,0x562518,0x2a1d19]:[0xe9a02e,0xc07b22,0xd78d29,0xbb7420,0xe2a233]).map(c=>new T.Color(c))
     const pos=[],idx=[],pigment=[],n=stain?108:48,steps=stain?20:6
     for(let i=0;i<=steps;i++){
       const f=1-i/steps
       for(let k=0;k<n;k++){
         const th=k*tau/n,j=i*n+k,l=i*n+(k+1)%n
         const noise=(Math.sin(k*12.9898+i*78.233+seed*4.13)*43758.5453+43759)%1
         const shape=1+.18*Math.cos(th*2+seed)+.12*Math.cos(th*5-seed)+.08*Math.sin(th*9+seed*3)
         const u=f*shape*(stain?.94+.067*Math.sin(th*15+seed)+.058*Math.sin(th*31+seed*3):.97+.025*Math.cos(th*17+seed))
         const r=R-.009-(stain?.004*noise:.035*Math.sin((1-f)*pi*.64))
         const [X,Y,Z]=polar(u*rx*Math.cos(th),r,u*ry*Math.sin(th)/R)
         pos.push(X,Y+R,Z)
         const t=clamp(1-f+(stain?.77:.06)*(noise-.5))*4,step=Math.floor(t)
         const color=colors[step].clone().lerp(colors[Math.min(step+1,4)],t-step).multiplyScalar(stain?.28+noise:.9+.17*noise)
         pigment.push(...color.toArray())
         if(i)idx.push(j-n,l-n,j,j,l-n,l)
       }
     }
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     g.setAttribute('color',new T.Float32BufferAttribute(pigment,3))
     g.setIndex(idx);g.computeVertexNormals()
     const m=add(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:stain?7:49,specular:stain?0x0a0806:0x736441}),polar(x0,R,ang),node)
     m.rotation.x=ang
     return m
   }
   const chip=new T.IcosahedronGeometry(1,0)
   const drop=new T.SphereGeometry(1,9,7)
   const areas=[[-.65,.96,.35],[-.38,.08,.24],[.03,1.64,.31],[.22,.41,.45],[.59,1.31,.23],[.69,-.19,.17],[-.62,1.83,.13],[-.14,.93,.12]]
   for(const [j,[u,angle,w]] of areas.entries()){
     const x0=u*h, radius=w*(s.compare?.8:1)
     const residue=pass&&!missed?null:patch(x0,angle,radius*(pass?1:1.26),radius*(pass?.8:.66),j,pass)
     const when=pass?(u+1)*2.15:(u+1)*2.52
     if(residue)animate.push(t=>{
       const size=missed?(pass?.18+.82*smooth((t-j*.15)/4):1):1-smooth((t-when)/1.24)
       residue.scale.set(size,1,size);residue.visible=size>.015
     })
     for(let k=0;k<6;k++){
       const i=j*6+k, iron=pass||i%3===0
       const xx=x0+Math.cos(i*4.7)*radius*.89,aa=angle+.6*radius*Math.sin(i*2.8)
       const m=add(iron?chip:drop,iron?i%2?0x263b47:0x6a4733:0xea951f,polar(xx,R-.026,aa),node)
       const scale=(pass?.7:1)*(.024+.034*((i*.619)%1))
       animate.push(t=>{
         const f=missed?0:smooth((t-when-.1*k)/1.75)
         const size=scale*(1-smooth((f-.51)/.49))
         m.visible=size>.0008
         if(!m.visible)return
         const lift=f**.63*(.45+.21*Math.cos(i*2.3))
         m.position.set(...polar(Math.min(h,xx+f*1.38),R-.026-lift,aa+.085*Math.sin(7*f)))
         m.scale.set(size*(iron?1.38:1),size*(.7+.3*f),size)
         m.rotation.set(i+5*f,i*2,7*f)
       })
     }
   }
   if(!pass&&!missed){
     // A shallow translucent band depicts the moving solution. Solids move
     // with it after they lift off the wall.
     const wave=lathe(node,[[-.31,R-.057],[-.1,R-.106],[.11,R-.105],[.31,R-.057]],0x36b9dc,a+.03,b-.03)
     wave.material.transparent=true;wave.material.opacity=.42;wave.material.depthWrite=false
     animate.push(t=>{
       const f=clamp((t-.24)/5.35)
       wave.position.x=(f*2-1)*h
       wave.material.opacity=.57*Math.min(1,f*14,(1-f)*14)
       wave.visible=f>0&&f<1
     })
     const arrow=new T.Shape()
     arrow.moveTo(-.15,-.037);arrow.lineTo(.026,-.037);arrow.lineTo(.01,-.098);arrow.lineTo(.17,0)
     arrow.lineTo(.01,.098);arrow.lineTo(.026,.037);arrow.lineTo(-.15,.037)
     const geo=new T.ShapeGeometry(arrow)
     const ink=new T.MeshBasicMaterial({color:0x0b7294,side:T.DoubleSide})
     for(let i=0;i<(s.compare?3:5);i++){
       const m=add(geo,ink,[0,-.19,-.48],node)
       m.rotation.x=-.49
       animate.push(t=>{
         const f=(t*.26+i/(s.compare?3:5))%1
         m.position.x=(2*f-1)*h
         m.scale.setScalar(Math.min(1,f*10,(1-f)*10))
       })
     }
   }
   if(s.compare){
     const title=pass?missed?'Corrosion risk':'Passive film':missed?'Residue left':'Cleaned bore'
     labels.push([title,...polar(x+.22*h,R-.055,.41)])
   }else{
     labels.push(['316L section',...polar(-h*.78,D-.07,b)])
     labels.push([pass?missed?'Corrosion risk':'Oxide • enlarged':missed?'Oil & debris':'Oil removal',...polar(x+.22*h,R-.045,.41)])
   }
 }
 function sampling(){
   const final=s.step===13, held=s.lab==='hold'||s.fault, pass=s.lab==='pass'&&!held
   const taken=!!s.sample||held||pass
   const fluid=final?0x28afa7:0x53b6eb, id=s.sampleID||(final?'TCS-013':'TCS-009')
   const status=held?'HOLD':pass?'REVIEWED':'PENDING'
   const statusColor=held?'#ae401f':pass?'#007161':'#385670'
   const x=-.86, y=2.69, z=.17
   const box=(at,d,c,parent)=>add(new T.BoxGeometry(...d),c,at,parent)
   function shaft(p,q,r,c,n=36,node){
     const v=V(...q).sub(V(...p)),mid=V(...p).addScaledVector(v,.5)
     const m=add(new T.CylinderGeometry(r,r,v.length(),n),c,mid.toArray(),node)
     m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())
     return m
   }
   function tube(path,r,c,node){
     const curve=new T.CatmullRomCurve3(path.map(p=>V(...p)))
     return add(new T.TubeGeometry(curve,32,r,16),c,[0,0,0],node)
   }
   function revolved(profile,c,node){
     const geom=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),60)
     return add(geom,c,[0,0,0],node)
   }
   // Brushed drip tray with rolled metal lip and a perforated insert.
   for(const i of [-1,1])for(const j of [-1,1])shaft([i*1.93,0,j*.89],[i*1.93,.075,j*.89],.108,navy)
   box([0,.11,.04],[4.32,.12,2.29],dark)
   box([0,.17,.04],[4.21,.05,2.22],0x819aa7)
   for(const i of [-1,1]){
     box([0,.176,.04+i*1.13],[4.32,.105,.036],steel)
     box([i*2.143,.176,.04],[.036,.105,2.26],bright)
   }
   const slots=new T.InstancedMesh(new T.BoxGeometry(.022,.004,.182),material(dark),43*8)
   group.add(slots)
   for(let i=0;i<43;i++)for(let j=0;j<8;j++)
     slots.setMatrixAt(i*8+j,new T.Matrix4().makeTranslation(-1.995+.095*i,.196,-.87+.25*j))
   // A continuous header and a short sample takeoff. Pipe saddles support
   // both sides; the transparent vessel stands clear of the outlet.
   const hdr=subgroup(0,y,-.91),R=.27
   lathe(hdr,[[-2.38,R],[2.38,R],[2.38,R+.044],[-2.38,R+.044],[-2.38,R]],steel)
   for(const sign of [-1,1]){
     const X=1.78*sign
     box([X,1.29,-.91],[.082,2.22,.14],dark)
     box([X,.24,-.91],[.36,.09,.28],steel)
     shaft([X-.085,y,-.91],[X+.085,y,-.91],.341,navy)
     shaft([X-.065,y,-.91],[X+.065,y,-.91],.354,steel)
     box([X,y-.32,-.91],[.22,.13,.33],steel)
     shaft([X-.06,y-.34,-.905],[X-.06,y-.34,-.722],.045,dark,6)
     shaft([X+.06,y-.34,-.905],[X+.06,y-.34,-.722],.045,dark,6)
     const seal=subgroup(0,y,-.91);seal.scale.x=sign
     lathe(seal,[[2.405,R],[2.405,.405],[2.348,.405],[2.307,.317]],bright)
     lathe(seal,[[2.406,.35],[2.406,.375]],dark)
     lathe(seal,[[2.105,.315],[2.19,.315]],teal)
   }
   const line=(a,b,r,c,n)=>shaft([x,y,a],[x,y,b],r,c,n)
   line(-.78,-.121,.131,steel)
   line(-.638,-.555,.175,steel)
   line(-.57,-.495,.196,dark,6)
   line(-.495,-.422,.184,bright,6)
   line(-.425,-.18,.209,steel)
   line(-.36,-.335,.211,navy)
   line(-.18,-.11,.184,dark,6)
   line(-.11,-.055,.139,bright)
   tube([[x,y,-.075],[x,y,-.02],[x,y-.025,.065],[x,y-.103,.145],[x,y-.189,z],[x,2.27,z]],.094,steel)
   const spout=(a,b,r,c,n)=>shaft([x,a,z],[x,b,z],r,c,n)
   spout(2.26,2.376,.135,dark,6)
   spout(2.18,2.26,.105,bright)
   spout(2.061,2.19,.069,steel)
   spout(2.059,2.065,.051,navy)
   shaft([x,y+.14,-.293],[x,3.11,-.293],.075,dark)
   shaft([x,y+.2,-.293],[x,y+.316,-.293],.118,bright,6)
   const handle=subgroup(x,3.057,-.293)
   box([.169,0,0],[.58,.067,.143],dark,handle)
   box([.61,.004,0],[.613,.098,.177],0x08628e,handle)
   shaft([0,.027,0],[0,.087,0],.095,bright,6,handle)
   shaft([0,.087,0],[0,.098,0],.048,navy,18,handle)
   // Bottle and cap are separate meshes; the sample level stays in view
   // after the draw, when the bottle has been moved out from under the port.
   const bottle=subgroup(x,.197,z),lid=subgroup()
   const glass=new T.MeshPhongMaterial({color:0xadd4dd,specular:0xffffff,shininess:74,transparent:true,depthWrite:false,opacity:.29,side:T.DoubleSide})
   const shell=revolved([[.001,.035],[.38,.035],[.44,.003],[.464,.027],[.485,.097],[.485,1.032],[.462,1.10],[.277,1.217],[.229,1.26],[.229,1.542],[.192,1.542],[.192,1.25],[.433,1.04],[.443,.138],[.378,.098],[.001,.098]],glass,bottle)
   shell.renderOrder=3
   for(const [r,h,v] of [[.464,.088,.014],[.475,.132,.014],[.475,1.024,.012],[.23,1.31,.021],[.232,1.397,.016],[.232,1.469,.016],[.218,1.53,.024]]){
     const m=add(new T.TorusGeometry(r,v,8,60),0xc3dfe5,[0,h,0],bottle)
     m.rotation.x=pi/2
   }
   const liquid=add(new T.CylinderGeometry(.441,.439,1,54),new T.MeshPhongMaterial({color:fluid,shininess:85,specular:0xc3e0ef,transparent:true,opacity:.85}),[0,.1,0],bottle)
   liquid.renderOrder=2
   const stream=spout(.3,2.066,.029,fluid)
   const paper=textMaterial((g,w,h)=>{
     g.fillStyle='#fcfdfb';g.fillRect(0,0,w,h)
     g.fillStyle=final?'#067e77':'#166694';g.fillRect(0,0,w,75)
     g.fillStyle='#ffffff';g.font='700 51px Arial';g.fillText(final?'PG25':'FINAL RINSE',21,57)
     g.fillStyle=s.fault?'#ae401f':'#173645';g.font='700 65px Arial';g.fillText(s.fault?'TCS-081':id,19,147)
     g.fillStyle='#18323f'
     for(let i=0;i<71;i++)g.fillRect(22+i*6.45,173,1.5+(i*7%4),58)
   })
   add(new T.CylinderGeometry(.489,.489,.539,48,1,true,-.73,2.05),paper,[0,.589,0],bottle)
   const capMaterial=material(0x0e527a)
   shaft([0,-.118,0],[0,.12,0],.265,capMaterial,60,lid)
   shaft([0,.117,0],[0,.131,0],.25,0x276f8f,48,lid)
   shaft([0,-.147,0],[0,-.106,0],.269,navy,52,lid)
   for(let i=0;i<42;i++){
     const a=i*tau/42
     const m=box([.263*Math.sin(a),.001,.263*Math.cos(a)],[.013,.183,.014],0x25709a,lid)
     m.rotation.y=a
   }
   // A readable, fictional chain-of-custody record. Its state comes only
   // from the lab / ID controls, never from the colour or clarity of a sample.
   const card=subgroup(.965,.218,.16)
   card.rotation.y=.16
   card.rotation.x=-.21
   box([0,.928,0],[1.468,1.887,.071],navy,card)
   box([.95,.226,.09],[1.56,.06,.67],dark)
   const page=textMaterial((g,w,h)=>{
     g.fillStyle='#fcfcfb';g.fillRect(0,0,w,h)
     g.fillStyle='#0c5364';g.fillRect(0,0,w,115)
     g.fillStyle='#fff';g.font='bold 46px Arial';g.fillText('LAB RECORD',34,85)
     g.fillStyle='#597580';g.font='bold 28px Arial';g.fillText('SAMPLE ID',34,174)
     g.fillStyle='#143542';g.font='bold 65px Arial';g.fillText(id,30,244)
     g.fillStyle='#c2d5dc';g.fillRect(34,281,444,3)
     g.fillStyle='#597580';g.font='bold 28px Arial';g.fillText('SOURCE',34,331)
     g.fillStyle='#133a49';g.font='bold 39px Arial';g.fillText(final?'PG25 return':'Rinse return',34,386)
     g.fillStyle=statusColor;g.fillRect(34,427,444,94)
     g.fillStyle='#fff';g.textAlign='center';g.font='bold 46px Arial';g.fillText(status,w/2,492)
     g.fillStyle='#274656'
     for(let i=0;i<69;i++)g.fillRect(34+i*6.36,562,1.5+(i*7%4),61)
   },512,665)
   add(new T.PlaneGeometry(1.34,1.734),page,[0,.924,.039],card)
   box([0,1.824,.052],[.574,.112,.042],steel,card)
   for(const side of [-1,1])shaft([side*.216,1.82,.067],[side*.216,1.82,.08],.022,dark,12,card)
   const done=held||pass
   animate.push(t=>{
     const time=done?6:taken?t:0
     const fill=smooth((time-.46)/2.25)
     const move=smooth((time-2.83)/.56),seal=smooth((time-3.4)/.9)
     handle.rotation.y=-pi*.5*smooth(time/.43)*(1-smooth((time-2.36)/.43))
     bottle.position.z=z+.43*move
     stream.visible=time>.4&&time<2.7
     stream.scale.set(.96*Math.min(smooth((time-.4)/.18),1-smooth((time-2.45)/.25)),1-.44*fill,1)
     stream.position.y=2.066-.883*stream.scale.y
     stream.scale.z=stream.scale.x
     liquid.visible=fill>0
     liquid.scale.y=.869*fill
     liquid.position.y=.1+.4345*fill
     lid.position.set(x-.85+.85*smooth((seal-.32)*2.05),.35+1.61*smooth(seal*2.38)-.27*smooth((seal-.8)*5),.704-.104*seal)
     lid.rotation.y=seal*4.4
   })
   labels.push(['Sample port',x,2.267,z],[s.fault?'ID mismatch':held?'Lab hold':pass?'Lab reviewed':'Lab record',.945,.83,.09])
 }
 if(s.step===5||s.step===7){
   if(s.compare){section(-1.78,1.35,false);section(1.78,1.35,true)}
   else section(0,2.41,!!s.fault)
 }else sampling()
 function update(t){for(const fn of animate)fn(t)}
 update(0)
 return {group,view,labels,update}
}
