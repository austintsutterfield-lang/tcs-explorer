import {chevronGeometry} from './cxArrows.js'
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
 const view=[s.compare?.055:.42,.61,1]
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
     lathe(node,[[-h,R-.002],[-h,R-.061],[h,R-.061],[h,R-.002]],0x29b7aa,a,b)
     lathe(node,[[h+.001,R-.002],[h+.001,R-.061]],0x8bf4de,a,b)
     for(const theta of [a,b]){
       add(new T.BoxGeometry(h*2,.064,.01),teal,polar(0,R-.032,theta),node).rotation.x=theta
     }
   }
   // Build an irregular curved deposit directly on the bore. Nested rings
   // transition from the edge stain to the affected area and dark centre.
   function patch(x0,ang,rx,ry,seed,stain){
     const colors=(stain?[0xb98460,0xca6427,0x923116,0x562518,0x2a1d19]:[0xe9a02e,0xc07b22,0xd78d29,0xbb7420,0xe2a233]).map(c=>new T.Color(c))
     // Sort the oxide cells once by the advance of the corrosion front.
     // Revealing fixed cells keeps early pits anchored to the curved steel.
     const satellite=stain&&rx<.09
     const pos=[],idx=[],pigment=[],cells=[],n=stain?(satellite?24:96):48,steps=stain?(satellite?6:22):6
     for(let i=0;i<=steps;i++){
       const f=1-i/steps
       for(let k=0;k<n;k++){
         const th=k*tau/n,j=i*n+k,l=i*n+(k+1)%n
         const noise=(Math.sin(k*12.9898+i*78.233+seed*4.13)*43758.5453+43759)%1
         const shape=1+.18*Math.cos(th*2+seed)+.12*Math.cos(th*5-seed)+.08*Math.sin(th*9+seed*3)
         const u=f*shape*(stain?.96+.054*Math.sin(th*15+seed)+.043*Math.sin(th*31+seed*3):.97+.025*Math.cos(th*17+seed))
         const r=R-.009-(stain?.004*noise:.035*Math.sin((1-f)*pi*.64))
         const [X,Y,Z]=polar(u*rx*Math.cos(th),r,u*ry*Math.sin(th)/R)
         pos.push(X,Y+R,Z)
         const t=clamp(1-f+(stain?.77:.06)*(noise-.5))*4,step=Math.floor(t)
         const color=colors[step].clone().lerp(colors[Math.min(step+1,4)],t-step).multiplyScalar(stain?.28+noise:.9+.17*noise)
         pigment.push(...color.toArray())
         if(i&&stain){
           const distance=f+1/steps
           const spread=.26*Math.sin(th*3+seed)+.14*Math.cos(th*7-seed)+.21*(noise-.5)
           const at=distance*(1+(1-distance)*spread)+.055*noise
           cells.push({at,j,l})
         }else if(i)idx.push(j-n,l-n,j,j,l-n,l)
       }
     }
     if(stain){
       cells.sort((a,b)=>a.at-b.at)
       for(const {j,l} of cells)idx.push(j-n,l-n,j,j,l-n,l)
     }
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     g.setAttribute('color',new T.Float32BufferAttribute(pigment,3))
     g.setIndex(idx);g.computeVertexNormals()
     const m=add(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:stain?7:49,specular:stain?0x0a0806:0x736441}),polar(x0,R,ang),node)
     m.rotation.x=ang
     return m
   }
   const chip=!pass&&new T.IcosahedronGeometry(1,0)
   const drop=!pass&&new T.SphereGeometry(1,9,7)
   const areas=[[-.65,.96,.35],[-.38,.08,.24],[.03,1.64,.31],[.22,.41,.45],[.59,1.31,.23],[.69,-.19,.17],[-.62,1.83,.13],[-.14,.93,.12]]
   if(pass&&missed){
     // The times and footprints are enlarged for a six-second comparison.
     // Localized spots emerge first, followed by smaller nearby blooms.
     function rust(x,angle,radius,seed,start,end){
       const m=patch(x,angle,radius,radius*.84,seed,true)
       const g=m.geometry
       animate.push(t=>{
         const f=smooth((t-start)/(end-start))
         const count=6*Math.floor(g.index.count*f/6)
         g.setDrawRange(0,count)
         m.visible=count>0
       })
     }
     for(const [j,[u,angle,w]] of areas.entries()){
       const x0=u*h,r=w*(s.compare?.95:1),start=.10+(j*1.13)%1.38
       rust(x0,angle,r,j,start,3.84+(j*.47)%.95)
       for(let k=0;k<5;k++){
         const seed=5*j+k+11,th=seed*2.39996
         const x=x0+r*(1.12+.16*Math.sin(seed))*Math.cos(th)
         const a0=angle+r*.89*Math.sin(th)/R
         if(Math.abs(x)>h-.07||a0<a+.08||a0>b-.08)continue
         rust(x,a0,Math.min(.076,r*(.12+.076*Math.cos(7*seed))),seed,
              start+1.04+k*.15,4.17+(seed*.384)%.63)
       }
     }
   }
   if(!pass)for(const [j,[u,angle,w]] of areas.entries()){
     const x0=u*h, radius=w*(s.compare?.8:1)
     const residue=patch(x0,angle,radius*1.26,radius*.66,j,false)
     const when=(u+1)*2.52
     animate.push(t=>{
       const size=missed?1:1-smooth((t-when)/1.24)
       residue.scale.set(size,1,size);residue.visible=size>.015
     })
     for(let k=0;k<6;k++){
       const i=j*6+k, iron=i%3===0
       const xx=x0+Math.cos(i*4.7)*radius*.89,aa=angle+.6*radius*Math.sin(i*2.8)
       const m=add(iron?chip:drop,iron?i%2?0x263b47:0x6a4733:0xea951f,polar(xx,R-.026,aa),node)
       const scale=.024+.034*((i*.619)%1)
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
     const geo=chevronGeometry(.111)
     const ink=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
     for(let i=0;i<(s.compare?3:5);i++){
       const m=add(geo,ink,[0,.015,-.48],node)
       m.rotation.x=-.49
       animate.push(t=>{
         const f=(t*.26+i/(s.compare?3:5))%1
         m.position.x=(2*f-1)*h
         m.scale.setScalar(Math.min(1,f*10,(1-f)*10))
       })
     }
   }
   if(s.compare){
     const title=pass?missed?'Untreated':'Passivated':missed?'Residue left':'Cleaned bore'
     labels.push([title,...polar(x+.22*h,R-.055,.41)])
   }else{
     labels.push(['Stainless pipe',...polar(-h*.78,D-.07,b)])
     labels.push([pass?missed?'Corrosion risk':'Oxide • enlarged':missed?'Oil & debris':'Oil removal',...polar(x+.22*h,R-.045,.41)])
   }
 }
 if(s.step===5||s.step===7){
   if(s.compare){section(-1.78,1.35,false);section(1.78,1.35,true)}
   else section(0,2.41,!!s.fault)
 }
 function update(t){for(const fn of animate)fn(t)}
 update(0)
 return {group,view,labels,update}
}
