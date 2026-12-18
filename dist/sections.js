import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'
const V=(...p)=>new T.Vector3(...p),pi=Math.PI,tau=2*pi,up=V(0,1,0)
const steel=0xbac7d1,aluminum=0xe0e6e9,gun=0x506574,dark=0x293c49,navy=0x346889,brass=0xc4954b,bronze=0x8e5f30,edge=0xf4cd82,red=0xd16a41,ice=0xd9f6ff
const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x))
const ramp=(a,b,x)=>smooth((x-a)/(b-a)),pulse=(a,b,c,d,x)=>ramp(a,b,x)*(1-ramp(c,d,x))
const seq=(n,fn)=>Array.from({length:n},(_,k)=>fn(k,k/(n-1)))
const dome=(r,half,h)=>[
 ...seq(15,(_,t)=>[Math.max(.005,r*Math.sin(pi*t/2)),-half-h*Math.cos(pi*t/2)]),
 ...seq(15,(_,t)=>[Math.max(.005,r*Math.cos(pi*t/2)),half+h*Math.sin(pi*t/2)])]
export function kit(){
 const root=new T.Group()
 function mesh(id,geo,c,pos=[0,0,0],shine=.24,flat=false){
  const mat=flat?new T.MeshBasicMaterial({color:c}):new T.MeshPhongMaterial({color:c,specular:new T.Color(shine,shine,shine),shininess:42})
  const m=new T.Mesh(geo,mat);m.userData.id=id;m.position.set(...pos);root.add(m);return m
 }
 function block(id,p,size,c,r=.0){return mesh(id,r?new RoundedBoxGeometry(...size,1,r):new T.BoxGeometry(...size),c,p)}
 const sphere=new T.SphereGeometry(1,12,8)
 function bead(id,p,r,c,n=12,unlit=false){
  const m=mesh(id,n===12?sphere:new T.SphereGeometry(1,n,Math.max(5,n>>1)),c,p,.24,unlit)
  m.scale.setScalar(r);return m
 }
 function shaft(id,a,b,r,c,n=24,r2=r){
  const u=V(...a),v=V(...b),d=v.clone().sub(u)
  const m=mesh(id,new T.CylinderGeometry(r2,r,d.length(),n),c,u.lerp(v,.5).toArray())
  m.quaternion.setFromUnitVectors(up,d.normalize());return m
 }
 const drum=(id,y,r,h,c,n=32,x=0,z=0)=>shaft(id,[x,y-h/2,z],[x,y+h/2,z],r,c,n)
 function link(id,a,b,r,c,n=12){
  const m=mesh(id,new T.CylinderGeometry(r,r,1,n),c)
  const set=(a,b)=>{const u=V(...a),v=V(...b),d=v.clone().sub(u);m.position.copy(u.lerp(v,.5));m.scale.y=d.length();m.quaternion.setFromUnitVectors(up,d.normalize())}
  set(a,b);return {m,set}
 }
 function shape(id,vertices,idx,c,shine=.18){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals()
  const m=mesh(id,g,c,[0,0,0],shine);m.material.side=T.DoubleSide;return m
 }
 // Model the wall, the inside liner and the exposed edges of a longitudinal section.
 function section(id,profile,w,c,cut=aluminum,angle=1.24,inner=gun,n=42){
  const shell=(points,color)=>{
    const g=new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),n,angle,tau-angle*2)
    const m=mesh(id,g,color);m.material.side=T.DoubleSide;return m
  }
  const inP=profile.map(([r,y])=>[Math.max(.002,r-w),y])
  const outer=shell(profile,c);shell([...inP].reverse(),inner)
  for(const side of [1,-1]){
   const verts=[],idx=[]
   for(let i=0;i<profile.length;i++){
    for(const [r,y] of side===1?[profile[i],inP[i]]:[inP[i],profile[i]])verts.push(side*r*Math.sin(angle),y,r*Math.cos(angle))
    const a=i*2;if(i)idx.push(a-2,a,a-1,a-1,a,a+1)
   }
   shape(id,verts,idx,cut)
  }
  for(const i of [0,profile.length-1]){
   const [r,h]=profile[i]
   if(r<w)continue
   const m=mesh(id,new T.RingGeometry(r-w,r,n,1,angle+pi/2,tau-angle*2),cut,[0,h,0])
   m.rotation.x=pi/2;m.material.side=T.DoubleSide
  }
  return outer
 }
 function ring(id,y,r,h,c,cut=steel,a=1.24){
  return section(id,[[r-.012,y-h/2],[r,y-h/2+.012],[r,y+h/2-.012],[r-.012,y+h/2]],.052,c,cut,a,gun)
 }
 // Front surface of a cut liquid volume, gently curved at its perimeter.
 function face(id,profile,c,z=0,shine=.01){
  const nx=25,ny=profile.length,idx=[],vertices=new Float32Array(nx*ny*3)
  for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
   const k=j*nx+i;idx.push(k-nx-1,k-nx,k,k-nx-1,k,k-1)
  }
  const m=shape(id,vertices,idx,c,shine)
  function set(fn){
   const g=m.geometry,p=g.attributes.position
   for(let j=0;j<ny;j++){
    const [r,y]=profile[j]
    for(let i=0;i<nx;i++){
     const u=2*i/(nx-1)-1
     p.setXYZ(j*nx+i,u*r,fn?fn(j,u,y):y,r>.4?z+r*(.335*u**18-.041*u**2):z-r*(.07*u**2+.16*u**8))
    }
   }
   p.needsUpdate=true;g.computeVertexNormals()
  }
  set();return {m,set}
 }
 function conduit(id,a,b,r,wall,c,liquid=0xc56a49,rows=2){
  const v=V(...a),w=V(...b).sub(v),h=w.length(),q=new T.Quaternion().setFromUnitVectors(up,w.clone().normalize())
  const start=root.children.length
  section(id,[[r,0],[r,h]],wall,c,steel,1.31,gun,26)
  const f=face(id,seq(rows,(_,s)=>[r-wall,h*s]),liquid,.012).m
  for(const m of root.children.slice(start)){m.position.applyQuaternion(q).add(v);m.quaternion.premultiply(q)}
  return f
 }
 function sleeve(id,x,y,z,r,h,c,cut,a){
  const start=root.children.length
  ring(id,0,r,h,c,cut,a)
  const q=new T.Quaternion().setFromAxisAngle(V(0,0,1),-pi/2)
  for(const o of root.children.slice(start)){
    o.position.applyQuaternion(q).add(V(x,y,z));o.quaternion.premultiply(q)
  }
 }
 function stream(id,path,count,r,c,aspect=1,segments=9){
  const curve=new T.CatmullRomCurve3(path.map(p=>V(...p)))
  const g=new T.LatheGeometry([[.11,-1.45],[.48,-.64],[.61,.31],[1.19,.17],[.10,1.02]].map(a=>new T.Vector2(...a)),segments)
  const marks=seq(count,()=>{const m=mesh(id,g,c,[0,0,0],.0,true);m.material.side=T.DoubleSide;return m})
  return function step(time,fade=.035,reverse=false){
   for(let i=0;i<count;i++){
    const t=((time+i/count)%1+1)%1,u=reverse?1-t:t
    const m=marks[i],s=r*Math.min(1,t/fade,(1-t)/fade)
    m.position.copy(curve.getPointAt(u));m.quaternion.setFromUnitVectors(up,curve.getTangentAt(u))
    m.scale.set(s,s*aspect,s)
   }
  }
 }
 return {root,mesh,section,ring,sleeve,block,bead,shaft,drum,face,shape,link,stream,conduit}
}

export function expansion(){
 const {root,section,ring,drum,bead,face,conduit,stream,shape}=kit()
 const r=.826,h=.711,head=.471,wall=.071,rr=r-wall
 const profile=dome(r,h,head)
 section('shell',profile,wall,navy,0xa1b9cc,1.14,0x435e77,50)
 for(const [y,height,c] of [[.0,.112,dark],[0,.042,steel],[-.708,.038,navy],[.708,.038,navy]])ring('shell',y,r+.036,height,c,steel,1.14)
 section('shell',[[.596,-1.451],[.596,-.963]],.044,gun,steel,1.19,0x344451)
 ring('shell',-1.428,.643,.078,steel,aluminum,1.19)
 drum('gas',1.171,.113,.104,steel);drum('gas',1.244,.083,.097,brass,6);drum('gas',1.333,.066,.093,dark,12)
 conduit('branch',[0,-1.659,0],[0,-1.134,0],.147,.034,steel,0x177aa0)
 ring('branch',-1.486,.176,.086,gun,steel,1.31)
 const top=profile.slice(15).map(([x,y])=>[x/r*rr,y-.027]),bot=profile.slice(0,15).map(([x,y])=>[x/r*rr,y+.027])
 const water=face('water',[...bot,[rr,0]],0x16799e,.023)
 const gas=face('gas',[[rr,0],...top],0xb5ced6,.023)
 // The bead stays captured at the equator as the flexible membrane changes curvature.
 const nx=49,nz=14,idx=[]
 for(let j=1;j<nz;j++)for(let i=1;i<nx;i++){
  const a=j*nx+i;idx.push(a-nx-1,a-nx,a,a-nx-1,a,a-1)
 }
 const membrane=shape('rubber',new Float32Array(nx*nz*3),idx,0x344651)
 const lip=face('rubber',[[rr,-.028],[rr,.028]],0x20313b,.097)
 const dots=seq(46,(i)=>{
  const x=((i*.61803399)%1-.5)*1.294,y=(i*.35772+.15)%1
  return {x,y,mark:bead('gas',[x,y,.084],.014+i%3*.003,0xf1fcff,8)}
 })
 const arrows=stream('branch',[[0,-1.686,.084],[0,-1.16,.084],[0,-.891,.084]],5,.023,ice,2.37)
 const current=seq(9,(i,t)=>{
  const x=(t-.5)*1.16
  return {x,b:bead('water',[x,0,.082],.024,0x9ae1ee,8,true)}
 })
 function update(f){
  const amount=pulse(.03,.36,.51,.84,f),sag=-.379+.725*amount
  const bow=u=>sag*(1-u*u)
  water.set((j,u,y)=>j===bot.length?bow(u):y)
  gas.set((j,u,y)=>j===0?bow(u):y)
  lip.set((j,u,y)=>y+bow(u))
  const g=membrane.geometry,p=g.attributes.position
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const u=i/(nx-1)*2-1,v=j/(nz-1)*Math.sqrt(Math.max(0,1-u*u))
   p.setXYZ(j*nx+i,rr*u,bow(u)-sag*v*v+.019,.060-v*.515)
  }
  p.needsUpdate=true;g.computeVertexNormals()
  for(const {x,y,mark} of dots){
   const a=bow(x/rr)+.09,b=.66+.418*Math.sqrt(1-(x/rr)**2)
   mark.position.y=a+(b-a)*y
  }
  const moving=pulse(.03,.087,.305,.36,f)+pulse(.51,.565,.787,.84,f)
  arrows(2.08*amount,.035)
  if(f>.5)for(const m of root.children)if(m.userData.id==='branch'&&m.material.isMeshBasicMaterial)m.rotateX(pi)
  for(const m of root.children)if(m.userData.id==='branch'&&m.material.isMeshBasicMaterial)m.scale.multiplyScalar(moving)
  for(const {x,b} of current){
   b.position.y=bow(x/rr)-.158
   b.scale.set(.015,.017+moving*.023,.013)
  }
 }
 return {root,span:3.72,yaw:-.219,el:.097,period:12,update}
}

// Advect a warm return pulse through the section. Local delays follow the
// deflected jet, then the broad recirculation path. This is an illustration
// of thermal storage, with no assumed operating temperatures or flow rates.
function bufferTemperature(inlet,mouth,bulk,outlet){
 // Reuse one small colour scale in both renderers. Only the coordinate on
 // that scale changes each frame. It interpolates across the fluid faces.
 const strip=document.createElement('canvas')
 strip.width=512;strip.height=128
 const ctx=strip.getContext('2d'),gradient=ctx.createLinearGradient(0,0,512,0)
 gradient.addColorStop(0,'#a85139')
 gradient.addColorStop(.55,'#de6930')
 gradient.addColorStop(1,'#fc9634')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,strip.width,strip.height)
 const shade=ctx.createLinearGradient(0,0,0,strip.height)
 shade.addColorStop(0,'rgba(55,24,19,0)')
 shade.addColorStop(.69,'rgba(55,24,19,.025)')
 shade.addColorStop(1,'rgba(55,24,19,.29)')
 ctx.fillStyle=shade;ctx.fillRect(0,0,strip.width,strip.height)
 const palette=new T.CanvasTexture(strip)
 // x, y, mixing width, arrival time (fraction of a loop), dilution
 const stations=[
  [.642,-.12,.105,.19,0],[.452,-.14,.112,.209,.05],[.286,-.217,.127,.227,.10],
  [.126,-.392,.15,.248,.16],[-.058,-.619,.183,.274,.23],[-.257,-.787,.234,.307,.32],
  [-.429,-.645,.273,.355,.42],[-.479,-.307,.282,.407,.54],[-.439,.107,.303,.454,.65],
  [-.332,.542,.334,.498,.78],[-.221,.927,.372,.544,.91],[0,1.263,.342,.58,1],
  [.168,.769,.256,.549,.88],[.431,.531,.24,.611,.94],[.299,.32,.176,.659,1]
 ]
 function mixing(x,y){
  // Overlapping flow bands make the plume spread as it slows. Away from
  // the main stream the stored volume changes more slowly and uniformly.
  let weight=.16,time=weight*(.49+.073*y),mixed=weight
  for(const [cx,cy,width,lag,blend] of stations){
   const w=Math.exp(-((x-cx)**2+(y-cy)**2)/(2*width*width))
   weight+=w;time+=lag*w;mixed+=blend*w
  }
  // Match both port sections without a seam across the nozzle.
  const entry=ramp(.38,.642,x)*(1-ramp(.128,.225,Math.abs(y+.12)))
  const exit=ramp(.89,1.263,y),core=(1-entry-exit)/weight
  return [time*core+.19*entry+.58*exit,mixed*core+exit]
 }
 function field(m,sample,radius){
  // The warm/cool scale stays the same at every viewing angle.
  m.material.dispose()
  m.material=new T.MeshBasicMaterial({map:palette,side:T.DoubleSide})
  const p=m.geometry.attributes.position,n=p.count
  const uv=new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage)
  m.geometry.setAttribute('uv',uv)
  const lag=new Float32Array(n),width=new Float32Array(n),peak=new Float32Array(n)
  for(let i=0;i<n;i++){
   const x=p.getX(i),y=p.getY(i),[delay,blend]=sample(x,y)
   lag[i]=delay
   width[i]=3.9/(1+3.6*blend)
   peak[i]=1/(1+.97*blend)
   // A little depth at the perimeter, including the curved tank heads.
   let edge=Math.abs(x)/radius
   if(m===mouth)edge=Math.hypot(x,y)/radius
   if(m===bulk){
    edge=Math.hypot(edge,Math.max(0,Math.abs(y)-.97)/.358)
    if(x>.38)edge=Math.min(edge,Math.hypot((x-.68)/.25,(y+.12)/.144))
    if(y>.89)edge=Math.min(edge,Math.hypot(x/.143,(y-1.263)/.21))
   }
   uv.setY(i,1-sat(edge))
  }
  return f=>{
   for(let i=0;i<n;i++){
    // A periodic temperature rise broadens and weakens with mixing.
    const heat=peak[i]*Math.exp(width[i]*(Math.cos(tau*(f-lag[i]))-1))
    uv.setX(i,heat)
   }
   uv.needsUpdate=true
  }
 }
 const fields=[field(inlet,(_,d)=>[.105+.085*d/.958,0],.144),
               field(mouth,()=>[.19,0],.144),
               field(bulk,mixing,.734),
               field(outlet,(_,d)=>[.58+.063*d/.506,1],.143)]
 return f=>{for(const paint of fields)paint(f)}
}

export function buffer(){
 const {root,section,ring,sleeve,shaft,drum,face,conduit,block,stream,mesh}=kit()
 const r=.806,h=.987,head=.364,rr=.734,profile=dome(r,h,head)
 section('shell',profile,.072,steel,aluminum,1.23,0x6c808e,46)
 for(const y of [-h,h]){
  ring('shell',y,r+.028,.091,gun,steel)
  ring('shell',y,r+.039,.036,steel,aluminum)
  ring('shell',y*.76,r+.009,.038,steel,aluminum)
 }
 for(const s of [-1,1])for(const d of [-1,1]){
  shaft('shell',[s*.518,-1.154,d*.306],[s*.518,-1.547,d*.306],.079,gun)
  drum('shell',-1.542,.121,.067,steel,18,s*.518,d*.306)
 }
 drum('drain',-1.382,.068,.104,brass,8)
 drum('drain',-1.479,.094,.108,brass,8)
 shaft('drain',[0,-1.479,.065],[0,-1.479,.139],.038,steel)
 block('drain',[.118,-1.479,.156],[.319,.041,.045],red,.008)
 drum('drain',-1.539,.074,.049,gun,10)
 const liquid=profile.map(([x,y])=>[x*rr/r,y*.983])
 liquid.splice(15,0,...seq(35,i=>[rr,h*.983*((i+1)/18-1)]))
 const volume=face('bulk',liquid,0xffffff,.022)
 const inlet=conduit('inlet',[1.60,-.12,.317],[.642,-.12,.317],.184,.04,red,0xffffff,10)
 const outlet=conduit('outlet',[0,1.263,.041],[0,1.769,.041],.183,.04,red,0xffffff,6)
 // Expose coolant across the inside of the nozzle when the view is oblique.
 const mouth=mesh('inlet',new T.CircleGeometry(.144,24,pi/2,pi),0xffffff,[.642,-.12,.317])
 mouth.rotation.y=-pi/2
 const temperature=bufferTemperature(inlet,mouth,volume.m,outlet)
 for(const x of [1.18,1.264])sleeve('inlet',x,-.12,.317,.231,.066,steel,aluminum,1.315)
 ring('outlet',1.517,.218,.075,gun,steel)
 // A short inlet deflector directs the jet into the lower volume.
 block('baffle',[.537,.081,.091],[.414,.047,.321],aluminum,.012)
 block('baffle',[.294,.017,.091],[.202,.048,.321],steel,.01).rotation.z=.77
 for(const x of [.426,.596])shaft('baffle',[x,.082,.245],[x,.082,.269],.019,gun,8)
 const inflow=[],loops=[],outflow=[]
 for(let j=-1;j<=1;j++){
  const s=j*.062,z=.374+.012*j
  inflow.push(stream('inlet',[[1.633,-.12+s,z],[.697,-.12+s,z],[.391,-.163+s,.213],[.141+s,-.38,.17],[-.116+s*2,-.68,.15],[-.294+s,-.758,.142]],7,.019,0xfff5e4,2.28))
  outflow.push(stream('outlet',[[-.376+s,.461,.152],[-.343+s,.835,.152],[-.209+s,1.087,.151],[s,1.27,.146],[s,1.784,.122]],5,.019,0xfff7e3,2.05))
 }
 for(let j=0;j<4;j++){
  const dx=j*.088
  loops.push(stream('bulk',[[.158+dx,-.393,.14],[.132+dx,-.789-dx,.145],[-.321,-.817-dx,.146],[-.354-dx,-.499,.142],[-.267-dx,.036,.14],[-.211-dx,.43+dx,.134],[.048,.744+dx,.137],[.308+dx,.588,.143],[.189+dx,.312,.14],[-.092,.092,.136]],10,.015,j%2?0xffdead:0xffefc7,1.84))
 }
 function update(f){
  temperature(f)
  inflow.forEach((fn,i)=>fn(f*5+i*.075))
  outflow.forEach((fn,i)=>fn(f*5+i*.041))
  loops.forEach((fn,i)=>fn(f*2+i*.118,.12))
 }
 update(0)
 return {root,span:4.01,yaw:.173,el:.128,period:15,update}
}

function bubbles(kit,id,count){
 const objects=seq(count,()=>{
  const body=kit.bead(id,[0,0,0],1,0xb5e9f4,12)
  const glint=kit.bead(id,[0,0,0],1,0xffffff,7,true)
  return [body,glint]
 })
 return (i,x,y,z,r)=>{
  const [b,g]=objects[i]
  b.visible=g.visible=r>.001
  b.position.set(x,y,z);b.scale.setScalar(Math.max(r,.0001))
  g.position.set(x-r*.33,y+r*.42,z+r*.789);g.scale.setScalar(Math.max(r*.24,.0001))
 }
}
export function vent(){
 const K=kit(),{root,section,ring,drum,block,link,shaft,bead,face,conduit}=K
 const brassWall=[[.225,-1.09],[.408,-1.047],[.582,-.969],[.68,-.858],[.712,-.744],[.712,.789],[.693,.877],[.619,.953],[.578,.99],[.246,1.027]]
 section('body',brassWall,.076,brass,edge,1.18,bronze,44)
 ring('body',.796,.754,.134,bronze,edge,1.18)
 ring('body',.853,.76,.061,brass,edge,1.18)
 ring('body',-.802,.729,.049,brass,edge,1.18)
 conduit('inlet',[0,-1.555,0],[0,-1.04,0],.214,.061,brass,0x117e9e)
 for(const y of [-1.538,-1.478,-1.418,-1.358,-1.298])ring('inlet',y,.238,.04,bronze,edge,1.31)
 ring('inlet',-1.17,.287,.131,brass,edge,1.31)
 // The water surface follows the buoyant float. Air stays above the surface.
 const water=face('inlet',[[.197,-1.077],[.487,-.957],[.612,-.804],[.645,-.674],[.645,0]],0x167e9d,-.07)
 const air=face('body',[[.645,0],[.645,.799],[.53,.92],[.219,.971]],0x80969b,-.073)
 const waterline=face('inlet',[[.644,-.012],[.644,.012]],0x78d4df,-.028)
 const float=bead('float',[-.125,.052,.177],.397,0xb6c5ca,40)
 const band=drum('float',0,.406,.044,0x536874,48,-.125,.177)
 const stripe=drum('float',0,.41,.013,aluminum,48,-.125,.177)
 const hinge=[.544,.635,.121],se=.246
 block('link',[.562,.664,.048],[.149,.285,.218],bronze,.021)
 const lever=link('link',hinge,[-.156,.576,.121],.044,brass)
 shaft('link',[.537,.633,.023],[.537,.633,.24],.076,dark)
 shaft('link',[.537,.633,.235],[.537,.633,.26],.039,steel,8)
 const pin=bead('link',[0,0,0],.058,steel,16)
 const rod=link('link',[0,0,0],[0,.14,0],.029,gun)
 // Annular seat, needle and outlet passage. A gap opens as the lever falls.
 const base=root.children.length
 section('seat',[[.176,.841],[.186,.91],[.18,1.266],[.138,1.327],[.138,1.402]],.073,brass,edge,1.36,bronze,32)
 ring('seat',1.136,.219,.143,gun,steel,1.36)
 ring('seat',1.324,.167,.074,dark,gun,1.36)
 ring('seat',.844,.196,.05,gun,steel,1.36)
 for(const o of root.children.slice(base)){o.position.x=se;o.position.z=.126}
 const pintle=shaft('seat',[se,0,.137],[se,.117,.137],.095,dark,24,.025)
 const retainer=drum('seat',.739,.104,.049,brass,24,se,.137)
 const stem=link('seat',[se,.60,.126],[se,.756,.126],.032,steel)
 const entering=bubbles(K,'inlet',18),escaping=bubbles(K,'seat',11)
 function update(f){
  const travel=pulse(.04,.503,.539,.871,f)
  const angle=.077+.693*travel,center=.033-.448*travel
  const end=[hinge[0]-.722*Math.cos(angle),hinge[1]-.722*Math.sin(angle),.121]
  lever.set(hinge,end);pin.position.set(...end)
  rod.set([-.125,center+.364,.177],end)
  const line=center+.03
  float.position.y=band.position.y=stripe.position.y=center
  water.set((i,u,y)=>i===4?line:y);waterline.set((i,u,y)=>line+y)
  air.set((i,u,y)=>i===0?line:y)
  const tip=.795-(Math.tan(angle)-Math.tan(.077))*(hinge[0]-se)
  pintle.position.y=tip+.0585;retainer.position.y=tip-.006
  stem.set([se,hinge[1]-(hinge[0]-se)*Math.tan(angle),.121],[se,tip,.137])
  for(let i=0;i<18;i++){
   const t=f*2.48-i/16,side=i%5===0?-1:1
   const a=sat(t),x=side*(.034+.041*Math.sin(4*i)+ramp(.25,.81,t)*(side<0?.529:.406))+.027*Math.sin(t*13+i)
   const y=-1.577+(line+1.577)*a
   entering(i,x,y,.19,(.023+.018*(i%3)/2)*pulse(0,.062,.928,1,t))
  }
  for(let i=0;i<11;i++){
   const t=(f-.336)*3.73-i*.081
   const u=sat(t),x=se+.098*(1-ramp(.13,.445,u))+.129*Math.sin(i*4)*ramp(.732,1,u)
   escaping(i,x,.604+u*1.173,.21,(.024+.011*(i%2))*pulse(0,.05,.83,1,t))
  }
 }
 const motionBounds=[V(se,1.82,.21)]
 return {root,span:3.96,yaw:-.165,el:.102,period:14,update,motionBounds}
}

export function separator(){
 const K=kit(),{root,section,shaft,drum,ring,sleeve,shape,block,mesh}=K
 const cut=pi/2,r=.706,inside=.64,half=.731,head=.377,innerHead=.314,bore=.187,end=1.597
 // Both domes meet the cylinder tangentially. Carry the section thickness
 // around each crown and stop the exposed rim at the two open nozzles.
 function profile(radius,height){
  return [
   ...seq(25,(_,t)=>[radius*Math.sin(t*cut),-half-height*Math.cos(t*cut)]),
   ...[-.55,-.34,-.23,...seq(11,(_,t)=>bore*(2*t-1)),.23,.34,.55].map(y=>[radius,y]),
   ...seq(25,(_,t)=>[radius*Math.cos(t*cut),half+height*Math.sin(t*cut)])]
 }
 const outer=profile(r,head),inner=profile(inside,innerHead)
 const wall=new T.LatheGeometry(outer.map(([x,y])=>new T.Vector2(x,y)),72,cut,pi)
 mesh('body',wall,0x507787).material.side=T.DoubleSide
 // The fluid uses one color ramp and matching vertices on both sides of
 // each port. The shading follows the inner wall, including the end caps.
 const strip=document.createElement('canvas')
 strip.width=256;strip.height=4
 const ctx=strip.getContext('2d'),shade=ctx.createLinearGradient(0,0,256,0)
 shade.addColorStop(0,'#ed8150');shade.addColorStop(.72,'#df693b');shade.addColorStop(1,'#b84f2b')
 ctx.fillStyle=shade;ctx.fillRect(0,0,strip.width,strip.height)
 const palette=new T.CanvasTexture(strip)
 function liquid(id,rows,n){
  const pos=[],uv=[],indices=[]
  rows.forEach(([a,b,y],j)=>{
   for(let i=0;i<n;i++){
    const x=a+(b-a)*i/(n-1),k=j*n+i
    const radial=Math.hypot(x/inside,Math.max(0,Math.abs(y)-half)/innerHead)
    const port=ramp(.36,inside,Math.abs(x))*(1-ramp(bore,.23,Math.abs(y)))
    pos.push(x,y,0);uv.push(sat(radial*(1-port)+port*Math.abs(y)/bore),.5)
    if(i&&j)indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
   }
  })
  const m=shape(id,pos,indices,0xffffff)
  m.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  m.material.dispose()
  m.material=new T.MeshBasicMaterial({map:palette,side:T.DoubleSide})
 }
 liquid('body',inner.map(([x,y])=>[-x,x,y]),25)
 for(const s of [1,-1]){
  const rim=[],indices=[]
  outer.forEach(([x,y],i)=>{
   const [u,v]=inner[i],k=i*2
   rim.push(s*x,y,0,s*u,v,0)
   if(i&&(y<=-bore||y>bore))indices.push(k-2,k,k-1,k-1,k,k+1)
  })
  shape('body',rim,s<0?indices.reverse():indices,steel)
  ring('body',s*.723,.741,.118,gun,steel,cut)
  ring('body',s*.723,.753,.056,steel,aluminum,cut)
  const key=s>0?'inlet':'outlet',start=root.children.length
  section(key,[[.23,inside],[.23,end]],.23-bore,red,steel,cut,gun,48)
  const turn=new T.Quaternion().setFromAxisAngle(V(0,0,1),-s*cut)
  for(const m of root.children.slice(start)){m.position.applyQuaternion(turn);m.quaternion.premultiply(turn)}
  for(const u of [1.077,1.173])sleeve(key,s*u,0,0,.302,.076,steel,aluminum,cut)
  liquid(key,seq(11,(_,t)=>[s*inside,s*end,bore*(2*t-1)]),2)
 }
 // Open lattice, with staggered wires in depth and room for the bulk flow.
 for(const side of [-1,1]){
  for(let j=-8;j<=8;j++){
   const a=j*.109,sideDepth=side*.019+.113
   const x0=Math.max(-.342,(-.55-a)/.983),x1=Math.min(.342,(.55-a)/.983)
   if(x1-x0<.03)continue
   shaft('media',[side*x0,a+x0*.983,sideDepth],[side*x1,a+x1*.983,sideDepth],.011,side<0?0x99b2bb:0xc2d0d4,12)
  }
  block('media',[side*.348,0,.125],[.037,1.157,.123],0x607884,.009)
  block('media',[0,side*.569,.125],[.758,.052,.161],steel,.008)
 }
 drum('vent',1.109,.134,.107,steel,48)
 drum('vent',1.224,.153,.171,brass,10)
 drum('vent',1.389,.162,.237,brass,48)
 drum('vent',1.478,.18,.049,bronze,48)
 drum('vent',1.521,.094,.073,edge)
 drum('vent',1.581,.048,.069,dark,24,.037)
 // White flow chevrons travel with the return coolant through both ports.
 const flow=[],chevron=new T.BufferGeometry()
 chevron.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,0,1,0,.66,1,0,-.31,0,0,.66,-1,0,0,-1,0],3))
 chevron.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);chevron.computeVertexNormals()
 for(const s of [1,-1])for(const row of [-1,1])for(let j=0;j<5;j++){
  const m=mesh(s>0?'inlet':'outlet',chevron,0xfff8ea,[0,0,0],0,true)
  m.material.side=T.DoubleSide
  flow.push(t=>{
   const u=(t+j/5+row*.046)%1,v=s>0?1-u:u
   m.position.set(s*(.367+1.22*v),row*(.083+.083*(1-ramp(0,.28,v))),.029)
   m.rotation.z=-s*row*.32*(1-ramp(0,.28,v))
   m.scale.setScalar(.036*pulse(0,.077,.923,1,u))
  })
 }
 // Stagger the groups around the complete cycle, so there is always air
 // arriving, coalescing on the lattice and rising toward the vent.
 const contacts=[[.292,.071],[.249,-.185],[.16,.234],[.079,.015],[-.04,-.179],[-.14,.294],[-.232,-.08],[.209,.379],[-.194,.139]]
 const incoming=bubbles(K,'inlet',contacts.length*3),gather=bubbles(K,'media',contacts.length),released=bubbles(K,'vent',contacts.length)
 function update(f){
  flow.forEach(fn=>fn(5*f+1))
  contacts.forEach(([x,y],i)=>{
   const t=(f+i/contacts.length)%1
   for(let j=0;j<3;j++){
    const u=(t-.052*j)/.3,a=1-(1-sat(u))**1.16
    const px=end+(x-end)*a,spread=ramp(0,1,(inside-px)/(inside-x))
    const origin=.105*Math.sin(2.86*i+1.7*j),h=origin+(y-origin)*spread
    incoming(3*i+j,px,h+.018*Math.sin(9*a+i)*Math.sin(a*pi),.09+.132*ramp(.48,.94,a),.026*pulse(0,.08,.942,1,u))
   }
   const size=.035*Math.cbrt(ramp(.28,.3,t)+ramp(.332,.352,t)+ramp(.384,.404,t))
   const rise=ramp(.421,.827,t)
   gather(i,x*(1-ramp(.46,1,rise))+.045*Math.sin(8*rise+i)*Math.sin(pi*rise),y+(1.055-y)*rise,.222,size*(1-ramp(.94,1,rise)))
   const v=sat((t-.829)/.171)
   released(i,.037+.113*v*Math.sin(i*4),1.602+.33*v,.021,.029*pulse(0,.13,.72,1,v))
  })
 }
 const motionBounds=[V(-.15,1.99,.021),V(.225,1.99,.021)]
 return {root,span:4.27,yaw:-.17,el:.131,period:13,update,motionBounds}
}
