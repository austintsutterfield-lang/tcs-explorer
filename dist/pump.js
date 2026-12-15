import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// One of the two parallel CDU pumps, with the front cover and shroud cut away.
// The shaft faces +Z. All animated parts use the same normalized cycle.
export function pump(){
 const root=new T.Group(),body=new T.Group(),wheel=new T.Group()
 root.add(body);body.add(wheel)
 const pi=Math.PI,tau=2*pi,cos=Math.cos,sin=Math.sin
 const V=(...p)=>new T.Vector3(...p),Y=V(0,1,0)
 const steel=0xbacbd3,pale=0xe1e9eb,dark=0x243541,graphite=0x405263,
       casing=0x336f93,rim=0x457d9e,marine=0x2c5167,fluid=0xc96940,
       bronze=0x844126,white=0xfff8e7,amber=0xffcb82
 function mesh(id,geo,color,parent=body,flat=false){
   const metal=[steel,pale,graphite].includes(color)
   const mat=flat?new T.MeshBasicMaterial({color}):new T.MeshPhongMaterial({color,specular:metal?0x7e7e7e:0x383838,shininess:42})
   const m=new T.Mesh(geo,mat);m.userData.id=id;parent.add(m)
   return m
 }
 function block(id,pos,dims,color,r=0,parent=body){
   const m=mesh(id,r?new RoundedBoxGeometry(...dims,1,r):new T.BoxGeometry(...dims),color,parent)
   m.position.set(...pos);return m
 }
 function shaft(id,x,y,z,r,d,c,n=40,parent=body){
   const m=mesh(id,new T.CylinderGeometry(r,r,d,n),c,parent)
   m.rotation.x=pi/2;m.position.set(x,y,z);return m
 }
 function ring(id,z,r,width,c,parent=body){
   const m=mesh(id,new T.TorusGeometry(r,width,6,56),c,parent)
   m.position.z=z;return m
 }
 function prism(id,points,start,end,c,parent=body,bevel=0){
   const outline=new T.Shape(points.map(p=>new T.Vector2(...p)))
   const g=new T.ExtrudeGeometry(outline,{depth:end-start,bevelEnabled:!!bevel,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1})
   const m=mesh(id,g,c,parent);m.position.z=start;return m
 }
 // Motor, cooling ribs, bearing housing and shaft, partly exposed at a tilt.
 shaft('drive',0,0,-1.908,.716,1.524,marine,48)
 for(let i=0;i<24;i++){
   const a=i*tau/24
   block('drive',[.753*cos(a),.753*sin(a),-1.915],[.1,.043,1.313],0x3d778e).rotation.z=a
 }
 for(const z of [-1.212,-2.587]){
   shaft('drive',0,0,z,.786,.131,marine,48)
   shaft('drive',0,0,z-.05,.793,.025,0x547f92,48)
 }
 shaft('drive',0,0,-2.754,.742,.233,dark)
 shaft('drive',0,0,-2.874,.677,.07,graphite)
 for(let y=-4;y<=4;y++)block('drive',[0,.094*y,-2.911],[.876-.021*y*y,.037,.026],dark)
 block('drive',[0,.779,-2.11],[.804,.318,.823],dark,.04)
 block('drive',[0,.95,-2.11],[.846,.073,.854],graphite,.022)
 for(const x of [-.324,.324])for(const z of [-1.808,-2.412]){
   const bolt=mesh('drive',new T.CylinderGeometry(.031,.031,.021,6),steel)
   bolt.position.set(x,.997,z)
 }
 block('drive',[0,-.765,-1.953],[.842,.252,1.075],graphite,.024)
 block('drive',[0,-.93,-1.953],[1.338,.108,1.321],marine,.014)
 shaft('drive',0,0,-1.073,.599,.159,graphite)
 shaft('drive',0,0,-.933,.383,.166,steel)
 shaft('drive',0,0,-.56,.178,.696,steel,28,wheel)
 shaft('drive',0,0,-.733,.268,.167,graphite,22,wheel)
 for(let i=0;i<6;i++){
   const a=tau*i/6
   block('drive',[.267*cos(a),.267*sin(a),-.733],[.012,.049,.165],steel,0,wheel).rotation.z=a
 }
 shaft('drive',0,0,-.428,.524,.183,marine)
 // Shorten the drive axially to keep the entire casing in frame at a tilt.
 const motor=new T.Group()
 for(const m of [...body.children])if(m.position.z<-1.11)motor.add(m)
 motor.scale.z=.837;motor.position.z=-1.11*(1-motor.scale.z);body.add(motor)
 // Section of a progressively widening scroll. The narrow end starts
 // at the cutwater and the final tangent opens into the top outlet.
 const tongue=.239,tip=.86,outer=1.242,tipX=tip*cos(tongue),top=1.236
 const radial=a=>tip+(outer-tip)*(a-tongue)/(tau-tongue)
 function contour(t){
   const line=[]
   let lo=tongue,hi=1.3
   for(let i=0;i<22;i++){
     const a=(hi+lo)*.5
     if((radial(a)+t)*cos(a)>tipX-t)lo=a
     else hi=a
   }
   for(let i=0;i<=82;i++){
     const a=lo+(tau-lo)*i/82,r=radial(a)+t
     line.push([r*cos(a),r*sin(a)])
   }
   line.push([outer+t+.037,1.22],[outer+t+.037,top],[tipX-t-.037,top],[tipX-t-.037,1.22])
   return [...line.slice(-2),...line.slice(0,-2)]
 }
 const wall=(a,b,z,d,c)=>prism('scroll',[...contour(b),...contour(a).reverse()],z,d,c)
 prism('scroll',contour(.108),-.365,-.222,casing)
 wall(0,.106,-.236,.186,casing)
 wall(.007,.149,.093,.205,marine)
 wall(.005,.146,.205,.221,rim)
 wall(.003,.026,.22,.233,steel)
 wall(.133,.148,.22,.231,0x75a4b7)
 prism('scroll',contour(.001),-.207,-.071,fluid)
 // Keep the straight section independently selectable up to the outlet.
 const outX=(outer+tipX)*.5
 const nozzle=mesh('outlet',new T.PlaneGeometry(.42,.844),fluid)
 nozzle.position.set(outX,.809,-.069)
 for(let i=0;i<10;i++){
   const a=.92+5.32*i/10,r=radial(a)+.078,x=r*cos(a),y=r*sin(a)
   shaft('scroll',x,y,.23,.054,.025,dark,16)
   shaft('scroll',x,y,.247,.037,.035,steel,6)
   shaft('scroll',x,y,.268,.017,.009,graphite,6)
 }
 // Flanged outlet stays open in front to show the warm discharge stream.
 const lining=mesh('outlet',new T.CylinderGeometry(.242,.242,.514,32,1,true,pi/2,pi),graphite)
 lining.position.set(outX,1.481,-.024);lining.material.side=T.DoubleSide
 const edge=mesh('outlet',new T.RingGeometry(.242,.328,32,1,pi,pi),steel)
 edge.position.set(outX,1.742,-.024);edge.rotation.x=pi/2;edge.material.side=T.DoubleSide
 for(const [h,r,d,c] of [[1.271,.434,.081,graphite],[1.352,.462,.082,steel],[1.435,.421,.077,dark],[1.508,.462,.087,steel],[1.647,.328,.19,0xd16a41]]){
   const m=mesh('outlet',new T.CylinderGeometry(r,r,d,32,1,true,pi/2,pi),c)
   m.position.set(outX,h,-.024);m.material.side=T.DoubleSide
   for(const side of [-1,1]){
    const w=r-.236
    block('outlet',[outX+side*(.236+w/2),h,.113],[w,d,.285],c,.006)
   }
 }
 for(const s of [-1,1]){
   const bolt=mesh('outlet',new T.CylinderGeometry(.028,.028,.349,8),graphite)
   bolt.position.set(outX+s*.39,1.425,.139)
   for(const y of [1.254,1.568]){
    const nut=mesh('outlet',new T.CylinderGeometry(.047,.047,.034,6),steel)
    nut.position.set(outX+s*.39,y,.139)
   }
 }
 block('outlet',[outX,1.477,-.055],[.477,.52,.031],fluid)
 // Backward-swept impeller. The rotor advances counterclockwise.
 const sides=6,begin=.225,end=.746,sweep=t=>-.96*t-.066*t*t
 shaft('impeller',0,0,-.059,end,.072,bronze,64,wheel)
 shaft('impeller',0,0,-.023,end-.016,.022,0xb95732,64,wheel)
 ring('impeller',-.019,end-.003,.014,0xe8965c,wheel)
 for(let i=0;i<sides;i++){
  const shape=[],edge=[]
  for(const s of [-1,1])for(let j=0;j<=22;j++){
    const u=s<0?j/22:1-j/22,r=begin+u*(end-begin),a=tau*i/sides+sweep(u)
    const width=.0255+.009*sin(pi*u)
    shape.push([r*cos(a+s*width/r),r*sin(a+s*width/r)])
    edge.push([r*cos(a+s*.019/r),r*sin(a+s*.019/r)])
  }
  prism('impeller',shape,-.023,.183,steel,wheel,.006)
  prism('impeller',edge,.183,.192,pale,wheel,.004)
 }
 // Central eye. A rounded hub redirects axial flow into the blade passages.
 shaft('eye',0,0,.001,.227,.017,fluid,48)
 ring('eye',.027,.222,.009,amber)
 shaft('drive',0,0,.038,.093,.084,graphite,32,wheel)
 shaft('drive',0,0,.087,.063,.042,steel,6,wheel)
 shaft('drive',0,0,.112,.028,.011,dark,6,wheel)
 // Bottom suction turns through a long elbow and feeds the eye axially.
 // Section surfaces and streamlines use the same continuously curved path.
 const inZ=1.62,bend=.421,inY=-1.741,turn=bend*pi*.5,straight=-bend-inY,total=straight+turn+inZ-bend-.255
 function inlet(t,x=0,n=0){
   const q=t*total
   if(q<straight)return V(x,inY+q,inZ+n)
   if(q<straight+turn){
     const a=(q-straight)/bend
     return V(x,-bend+(bend+n)*sin(a),inZ-bend+(bend+n)*cos(a))
   }
   return V(x,n,inZ-bend-(q-straight-turn))
 }
 function strip(id,rows,c,back=false){
   const pts=[],ix=[],w=rows[0].length
   for(let j=0;j<rows.length;j++)for(let i=0;i<w;i++){
     const k=j*w+i
     pts.push(...rows[j][i].toArray())
     if(i*j)ix.push(k-w-1,k-w,k,k-w-1,k,k-1)
   }
   const g=new T.BufferGeometry();if(back)ix.reverse()
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ix);g.computeVertexNormals()
   const m=mesh(id,g,c);m.material.side=T.DoubleSide
 }
 const grid=(n,make)=>Array.from({length:n+1},(_,i)=>make(i/n))
 // Keep only the far half of the suction elbow. Its near side is removed
 // with the cover, exposing the stream as it turns into the impeller.
 const makeLip=(r,side=0)=>grid(53,t=>grid(side?1:22,u=>{
   const a=side?pi*(side===1?0:1):pi*u
   return inlet(t,(r+.037*(side?u:0))*cos(a),-r*sin(a))
 }))
 strip('eye',makeLip(.215),casing,true)
 strip('eye',makeLip(.177),graphite)
 for(const s of [-1,1])strip('eye',makeLip(.177,s),steel,s<0)
 strip('eye',grid(55,t=>grid(8,u=>inlet(t,(2*u-1)*.178,-.063*(2*u-1)**4))),0xd56537)
 for(const [h,r,d,c] of [[-1.63,.223,.219,0xd16a41],[-1.479,.29,.089,steel],[-1.403,.264,.063,dark],[-1.328,.29,.086,steel],[-1.222,.241,.13,casing]]){
   const m=mesh('eye',new T.CylinderGeometry(r,r,d,28,1,true,pi/2,pi),c)
   m.position.set(0,h,inZ);m.material.side=T.DoubleSide
   for(const s of [-1,1])block('eye',[s*(.178+r)*.5,h,inZ],[r-.178,d,.035],c,.005)
 }
 // Direction markers travel in the cabinet's secondary return color.
 const arrow=new T.LatheGeometry([[.02,-1.25],[.37,-1.25],[.37,-.12],[1.01,-.22],[.036,1.11]].map(v=>new T.Vector2(...v)),9)
 const round=new T.SphereGeometry(1,8,5)
 function marker(id,isArrow=true,parent=body){
   const m=mesh(id,isArrow?arrow:round,isArrow?white:amber,parent,true)
   m.material.side=T.DoubleSide;markers.push({m,isArrow,id});return m
 }
 function place(m,pos,dir,size,aspect=1){
   m.position.copy(pos);m.quaternion.setFromUnitVectors(Y,dir.normalize())
   m.scale.set(size,size*aspect,size)
 }
 // The pale markers circulate continuously. Emphasize the markers in the
 // passage described by the current caption, with no change of pump speed.
 const flows=[],markers=[]
 const paleGold=new T.Color(0xffcc87),bright=new T.Color(0xfffcee)
 const dimDrop=new T.Color(0xffb977),litDrop=new T.Color(0xffe7b9)
 const cue={eye:0,impeller:1,scroll:2,outlet:3}
 function flow(id,fn,count,frequency,size,offset=0,isArrow=true){
   const tracers=Array.from({length:count},()=>marker(id,isArrow))
   flows.push(f=>tracers.forEach((m,i)=>{
     const t=(i/count+offset+frequency*f)%1
     const u=Math.min(1,t*24,(1-t)*24)
     place(m,fn(t),fn(t+.001).sub(fn(t-.001)),size*u,isArrow?1.67:1.37)
   }))
 }
 flow('eye',t=>inlet(t,0,.037),8,3,.037)
 for(const s of [-1,1])flow('eye',t=>inlet(t,.098*s,.012),11,3,.014,.108*s+.16,false)
 function scroll(t){
   // The scroll broadens toward the outlet. Slow the marker motion as
   // the passage opens, then continue along the upward tangent.
   const a=tongue+(tau-tongue)*(t+.219*t*(1-t)),r=.748+(radial(a)-.748)*.58
   return V(r*cos(a),r*sin(a),.035)
 }
 flow('scroll',scroll,15,3,.034)
 flow('outlet',t=>V(outX,.01+1.723*t,.051),6,8,.036)
 for(const s of [-1,1])flow('outlet',t=>V(outX+.13*s,.025+1.709*t,.053),7,8,.014,.106*s+.14,false)
 const vanes=[],revolutions=5,transits=9
 for(let i=0;i<sides;i++)for(let j=0;j<3;j++){
   const m=marker('impeller',j===1)
   vanes.push({m,angle:tau*(i+.5)/sides,t0:j/3+i*.094,main:j===1})
 }
 function update(f){
   const rot=f*tau*revolutions
   wheel.rotation.z=rot
   const emphasis=cueStarts.map((start,i)=>{
     const end=cueStarts[i+1]??1
     const dt=Math.abs(f-(start+end)*.5)
     return 1-T.MathUtils.smoothstep(Math.min(dt,1-dt),(end-start)*.5-.038,(end-start)*.5+.038)
   })
   for(const {m,isArrow,id} of markers){
     const k=emphasis[cue[id]]
     m.material.color.copy(isArrow?paleGold:dimDrop).lerp(isArrow?bright:litDrop,k)
   }
   flows.forEach(fn=>fn(f))
   for(const {m,angle,t0,main} of vanes){
     const t=(f*transits+t0)%1,a=angle+rot+sweep(t),r=.151+t*.626
     // Absolute velocity = outward motion through the curved passage plus
     // the blade's tangential velocity. The arrow always points along it.
     const dr=.626*transits,omega=tau*revolutions-transits*(.96+.132*t)
     const velocity=V(dr*cos(a)-r*omega*sin(a),dr*sin(a)+r*omega*cos(a),0)
     place(m,V(r*cos(a),r*sin(a),.096),velocity,(main?.024:.016)*Math.min(1,t*11,(1-t)*13),main?1.56:1.12)
   }
 }
 body.position.set(0,.08,0)
 const cueStarts=[0,.24,.5,.75]
 update(0)
 return {root,span:4.36,yaw:.49,el:.165,period:14,update}
}
