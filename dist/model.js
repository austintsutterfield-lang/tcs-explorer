import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'
import {ease} from './travel.js'

const hingeX=-.887,hingeZ=.887
const rackFace=.82,rackHingeX=.519,rackHingeZ=.096

// A leaf and all its trim share one pivot. Keep the world-space geometry
// unchanged at rest so the stationary sight-line index remains valid.
function cabinetDoors(group,parts){
 const cabinets={}
 const owner=id=>cabinets[parts[id].unit||id.slice(parts[id].kind==='cdu'?-1:-2)]
 for(const {id,kind,spot:[x,,z]} of Object.values(parts)){
  if(kind!=='rack'&&kind!=='cdu')continue
  const rack=kind==='rack',dir=Math.sign(z)
  // Mirrored aisles face opposite directions. A rack has a tighter
  // stop than a CDU so even adjacent swinging leaves clear each other.
  const pivot=rack
   ?{x,z:z+dir*(rackFace+rackHingeZ),offsetX:dir*rackHingeX,offsetZ:0,limit:93}
   :{x:x+hingeX,z,offsetX:0,offsetZ:hingeZ,limit:114}
  cabinets[id.slice(rack?-2:-1)]={...pivot,panels:[],inside:[],phase:0,goal:0,velocity:0}
 }
 for(const mesh of group.children){
  const {id,layer,side}=mesh.userData
  if(layer==='interior'||layer==='inside')owner(id).inside.push(mesh)
  if(side){
   const c=owner(id),x=c.x+side*c.offsetX,z=c.z+side*c.offsetZ
   c.panels.push({mesh,side,x,z,dx:mesh.position.x-x,dz:mesh.position.z-z,rest:mesh.rotation.y})
  }
 }
 function pose(c){
  const angle=c.limit*Math.PI/180*ease(c.phase/.66)
  const alpha=1-ease((c.phase-.70)/.30)
  const cos=Math.cos(angle),sin=Math.sin(angle)
  for(const {mesh,side,x,z,dx,dz,rest} of c.panels){
   mesh.rotation.y=rest+angle*side
   mesh.position.x=x+dx*cos+dz*sin*side
   mesh.position.z=z+dz*cos-dx*sin*side
   mesh.material.opacity=alpha
   if(c.phase===1&&c.goal)mesh.visible=false
  }
  if(!c.phase&&!c.goal)for(const mesh of c.inside)mesh.visible=false
 }
 const states=Object.values(cabinets)
 return {
  moving:false,
  shown(id){const c=owner(id);return !c.goal||c.phase<1},
  inside(id){const c=owner(id);return !!c.goal||c.phase>0},
  set(unit,instant){
   for(const [key,c] of Object.entries(cabinets)){
    c.goal=Number(key===unit)
    if(instant){c.phase=c.goal;c.velocity=0;pose(c)}
    else if(c.phase===c.goal)c.velocity=0
   }
   this.moving=states.some(c=>c.phase!==c.goal)
  },
  tick(dt){
   if(!this.moving)return false
   this.moving=false
   for(const c of states){
    if(c.phase===c.goal)continue
    // Ease the change of direction if Back interrupts a moving door.
    c.velocity+=((c.goal?1:-1.36)-c.velocity)*(1-Math.exp(-dt*24))
    c.phase=Math.min(1,Math.max(0,c.phase+c.velocity*dt))
    if(c.phase===c.goal)c.velocity=0
    else this.moving=true
    pose(c)
   }
   return true
  }
 }
}

// Metres, schematic proportions. +Y is up, +Z is the near row.
// All runs follow flow order. Each mesh has an equipment ID for picking.
export const supply=0x247eae,hot=0xd16a41
export function build({commissioning=false}={}){
const group=new T.Group(), feet=group.userData.feet=[], routes=[],parts={},batches=new Map(),textures=[]
const V=(...p)=>new T.Vector3(...p),Y=V(0,1,0),Z=V(0,0,1),X=V(1,0,0)
const blue=supply,ink=0x293c49,black=0x182833,coal=0x405565,graph=0x506574,steel=0xa4b6bf,bright=0xd4dfe4,white=0xe6ebed,silver=0xbbc9cf,gold=0xbe9148,orange=0xdd903c,seal=0x314855,brass=0x9d753d,light=0x6ccbc1
const yellow=0xffc632,connector=0x283844
let id,layer='',leafSide=0
function part(key,tag,name,spot,span,yaw=-.50,el=.43,kind=key){
 id=key;parts[key]={id,tag,name,spot,span,yaw,el,kind}
}
function geom(g,pos,c,q=null,scale=null){
 const key=[id,layer,c,leafSide].join('/')
 if(!batches.has(key))batches.set(key,{id,layer,c,side:leafSide,positions:[],normals:[],indices:[]})
 const b=batches.get(key),off=b.positions.length/3
 const p=g.attributes.position,n=g.attributes.normal,t=V(),u=V()
 for(let i=0;i<p.count;i++){
  t.fromBufferAttribute(p,i);u.fromBufferAttribute(n,i)
  if(scale){t.multiply(scale);u.divide(scale).normalize()}
  if(q){t.applyQuaternion(q);u.applyQuaternion(q)}
  b.positions.push(t.x+pos.x,t.y+pos.y,t.z+pos.z);b.normals.push(u.x,u.y,u.z)
 }
 if(g.index){for(let i=0;i<g.index.count;i++)b.indices.push(off+g.index.getX(i))}
 else for(let i=0;i<p.count;i++)b.indices.push(off+i)
}
function wrap(m,key=id,l=layer,side=leafSide){
 m.userData={id:key,layer:l,original:m.material.color.clone()};m.castShadow=true;m.receiveShadow=true
 if(side)m.userData.side=side
 group.add(m)
}
const cube=new T.BoxGeometry(),cylCache={}
function box(x,y,z,w,h,d,c,r=0,angle=0){
 geom(r?new RoundedBoxGeometry(w,h,d,1,r):cube,V(x,y,z),c,angle?new T.Quaternion().setFromAxisAngle(Z,angle):null,r?null:V(w,h,d))
}
function cylinder(a,b,r,c,n=16,r2=r){
 const t=b.clone().sub(a),len=t.length()
 if(len<.00001)return
 const key=n+':'+r2/r
 const g=cylCache[key]??=new T.CylinderGeometry(r2/r,1,1,n)
 geom(g,a.clone().lerp(b,.5),c,new T.Quaternion().setFromUnitVectors(Y,t.normalize()),V(r,len,r))
}
function drum(x,y,z,r,h,c,n=24,r2=r){cylinder(V(x,y-h/2,z),V(x,y+h/2,z),r,c,n,r2)}
function ball(x,y,z,w,h,d,c,n=20){geom(new T.SphereGeometry(1,n,Math.max(6,n/2)),V(x,y,z),c,null,V(w,h,d))}
function collar(p,n,r,len,c,facets=20){
 cylinder(p.clone().addScaledVector(n,-len/2),p.clone().addScaledVector(n,len/2),r,c,facets)
}
function coupling(p,n,r,bolts=false){
 const at=t=>p.clone().addScaledVector(n,r*t)
 collar(p,n,r*1.145,r*.91,seal)
 for(const t of [-.30,.30])collar(at(t),n,r*(bolts?1.52:1.27),r*.42,steel)
 if(bolts){
  const a=n.y?X:Y,b=n.clone().cross(a)
  for(let i=0;i<8;i++){
    const u=Math.PI*i/4
    collar(p.clone().addScaledVector(a,Math.cos(u)*r*1.31).addScaledVector(b,Math.sin(u)*r*1.31),n,r*.107,1.26*r,graph,6)
  }
 }
}
// Constant-radius pipe bends. Straight segments and bends share their end points.
function pipe(pts,r,c,move=true,bend=r*1.85,mode='normal'){
 const p=pts.map(a=>V(...a)),path=[p[0]]
 for(let i=1;i<p.length-1;i++){
  const corner=p[i],u=p[i-1].clone().sub(corner),v=p[i+1].clone().sub(corner)
  // Only an interior leg must accommodate two adjacent elbow tangents.
  const R=Math.min(bend,u.length()*(i===1?.96:.48),v.length()*(i===p.length-2?.96:.48))
  u.normalize();v.normalize()
  if(Math.abs(u.dot(v))>.001){path.push(corner);continue}
  const center=corner.clone().addScaledVector(u,R).addScaledVector(v,R)
  for(let j=0;j<=8;j++){
   const a=Math.PI*j/16
   path.push(center.clone().addScaledVector(v,-R*Math.cos(a)).addScaledVector(u,-R*Math.sin(a)))
  }
 }
 path.push(p.at(-1))
 const ns=r>.11?22:r>.055?14:10
 const pos=[],norm=[],idx=[],lengths=[0],course=[]
 let frame
 for(let i=0;i<path.length;i++){
  const a=path[i],u=i?a.clone().sub(path[i-1]).normalize():V(),v=i<path.length-1?path[i+1].clone().sub(a).normalize():V(),axis=u.add(v).normalize()
  if(!frame) frame=Math.abs(axis.y)<.9?Y.clone():X.clone()
  const across=axis.clone().cross(frame).normalize()
  frame=across.clone().cross(axis)
  for(let j=0;j<ns;j++){
    if(move)course.push(axis.x,axis.y,axis.z,i?lengths[i-1]+a.distanceTo(path[i-1]):0)
    const theta=j*Math.PI*2/ns,normal=frame.clone().multiplyScalar(Math.cos(theta)).addScaledVector(across,Math.sin(theta))
    pos.push(a.x+r*normal.x,a.y+r*normal.y,a.z+r*normal.z);norm.push(...normal.toArray())
    if(i){
      let b=i*ns+j,k=i*ns+(j+1)%ns
      idx.push(b-ns,k-ns,b,k-ns,k,b)
    }
  }
  if(i)lengths.push(lengths.at(-1)+a.distanceTo(path[i-1]))
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setIndex(idx)
 if(!move){geom(g,V(),c);return}
 const route={id,path,lengths,total:lengths.at(-1),r,c,mode,layer}
 routes.push(route)
 g.setAttribute('course',new T.Float32BufferAttribute(course,4))
 g.computeBoundingBox();g.computeBoundingSphere()
 const tube=new T.Mesh(g,new T.MeshPhongMaterial({color:c,specular:0x252728,shininess:32}))
 wrap(tube);tube.userData.route=route
}
function decal(x,y,z,w,h,draw,rotation=0,width=512){
 const cn=document.createElement('canvas');cn.width=width;cn.height=Math.round(width*h/w)
 const ctx=cn.getContext('2d');draw(ctx,width,cn.height)
 const map=new T.CanvasTexture(cn);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
 m.position.set(x,y,z);m.rotation.y=rotation;wrap(m);m.castShadow=false;m.receiveShadow=false;textures.push(m)
}
function plate(x,y,z,w,h,text,bg='#1f2c34',fg='#f0f4f5',rot=0){
 decal(x,y,z,w,h,(a,W,H)=>{a.fillStyle=bg;a.fillRect(0,0,W,H);a.fillStyle=fg;a.font='bold '+Math.floor(H*.61)+'px Arial, sans-serif';a.textAlign='center';a.textBaseline='middle';a.fillText(text,W/2,H*.54,W*.85)},rot,256)
}
function instrument(x,y,z,r){
 collar(V(x,y,z),Z,r,.072,graph,32);collar(V(x,y,z+.035),Z,r*.95,.028,bright,32)
 decal(x,y,z+.052,1.66*r,1.66*r,(a,W,H)=>{
   a.fillStyle='#e8efef';a.fillRect(0,0,W,H);a.translate(W*.5,H*.5);a.fillStyle='#27323a'
   for(let i=0;i<=20;i++){a.save();a.rotate((i-10)*.216);a.fillRect(-1,-W*.445,2,i%5?6:12);a.restore()}
   a.rotate(-.58);a.fillStyle='#c43822';a.fillRect(-2,-W*.39,4,W*.48);a.beginPath();a.arc(0,0,5,0,7);a.fill()
 },0,128)
}
function vent(key,tag,x,y,z){
 part(key,tag,key==='vent-a'?'Automatic air vent':'High-point vent (HPV)',[x,y+.20,z],1.95,-.42,.28,'vent')
 drum(x,y+.055,z,.044,.12,brass,8);drum(x,y+.13,z,.081,.08,gold,8);drum(x,y+.25,z,.095,.20,gold)
 drum(x,y+.345,z,.105,.037,brass);drum(x,y+.38,z,.072,.045,gold);drum(x+.025,y+.425,z,.035,.055,ink,10)
}
function drain(key,tag,x,y,z){
 const reach=key==='drain'?.942:.562,cz=z+reach
 part(key,tag,'Low-point drain',[x,y,cz-.12],1.58,key==='drain'?.36:-.66,.20,'drain')
 parts[key].pin=[x,y+.01,cz-.217]
 parts[key].vessel=key==='drain'?'buffer':'air'
 pipe([[x,y,z],[x,y,cz],[x,y-.20,cz]],.042,brass,false,.093)
 collar(V(x,y,cz-.217),Z,.072,.163,gold,8)
 for(const off of [-.318,-.119])collar(V(x,y,cz+off),Z,.058,.036,steel,8)
 drum(x,y+.082,cz-.217,.026,.102,bright,10)
 if(commissioning)layer='drainHandle'
 box(x+.116,y+.14,cz-.217,.306,.035,.064,hot,.01)
 if(commissioning)layer=''
 drum(x,y+.167,cz-.217,.029,.026,graph,6)
 drum(x,y-.17,cz,.064,.08,graph,8)
}
const rackXs=[.62,1.82,3.02,4.22]
const yS=4.60,yR=5.28,zS=-.42,zR=.42
const AS=-.747,dropX=-1.60,BT=-2.81,stationZ=zR,endZ=2.39
const cduX=-5.61,sx=cduX-.37,rx=cduX+.45,roof=2.77,rackRoof=commissioning?2.67:2.48
const headerR=.146,riserR=.119,cduR=.060,rackR=.064,manifoldR=.043
const trainZ=[1.82,-1.82]
// The far-end crossover is shut at design demand.
part('supply','TCS-S','Supply header',[-.23,yS,zS],12.43,-.22,1.055)
// The supply main leaves the collector on the same centreline, beneath the return.
pipe([[sx,yS,zS],[5.54,yS,zS]],headerR,blue,true,.216,'supply')
for(const x of [-4.76,-3.04,-.02,2.47,5.03])coupling(V(x,yS,zS),X,headerR,x<0||x>5)
// The combined rack flow enters the separator on the straight high return.
// Only the far end of the rack header becomes stagnant with the bypass closed.
part('return','TCS-R','Rack return header',[1.88,3.81,zR],8.98,-.30,.279)
pipe([[5.54,yR,zR],[AS+.315,yR,zR]],.146,hot,true,.257,'return')
for(const x of [2.47,5.03])coupling(V(x,yR,zR),X,.146,x>5)
pipe([[AS-.315,yR,zR],[dropX,yR,stationZ],[dropX,1.45,stationZ],[BT+.619,1.45,stationZ]],.146,hot,true,.245)
for(const y of [1.99,yR-.541])coupling(V(dropX,y,stationZ),Y,.146,true)
coupling(V(-1.994,1.45,stationZ),X,.145,true)
part('bypass','BPV-01','Minimum-flow bypass',[5.81,(yS+yR)/2+.19,0],3.26,1.24,.322)
parts.bypass.pin=[5.87,yR+.415,0]
// The commissioning model animates its own boundary on a continuous route.
if(commissioning)pipe([[5.54,yS,zS],[5.87,yS,zS],[5.87,yR,zS],[5.87,yR,zR],[5.54,yR,zR]],.108,steel,true,.141,'bypass')
else{
 pipe([[5.54,yS,zS],[5.87,yS,zS],[5.87,yR,zS],[5.87,yR,0]],.108,blue,true,.141,'bypass')
 pipe([[5.87,yR,0],[5.87,yR,zR],[5.54,yR,zR]],.108,hot,true,.141,'bypass')
}
for(const [h,z] of [[yS,zS],[yR,zR]]){
 cylinder(V(5.462,h,z),V(5.645,h,z),.153,steel,24,.115)
 collar(V(5.469,h,z),X,.162,.039,graph)
}
for(const i of [-1,1])coupling(V(5.87,yR,i*.207),Z,.112,true)
collar(V(5.87,yR,0),Z,.193,.24,graph);drum(5.87,yR+.205,0,.058,.28,steel)
box(5.87,yR+.378,0,.45,.20,.31,ink,.036);box(5.87,yR+.466,0,.422,.11,.30,orange,.027)
// Quarter-turn position bar and bank of actuator lights face the aisle.
drum(5.79,yR+.54,0,.096,.04,ink,32)
box(6.093,yR+.427,0,.01,.086,.237,black,.004)
layer='pointer'
box(5.79,yR+.569,0,.151,.018,.035,0xf1b552,.005)
for(let i=0;i<7;i++){
 layer='lamp'+i
 box(6.10,yR+.427,.091-i*.0304,.008,.054,.022,coal,.002)
}
layer=''
vent('vent-s','AV-01',5.30,yS+.108,zS)
vent('vent-r','AV-02',5.30,yR+.108,zR)
parts['vent-s'].header='supply'
parts['vent-r'].header='return'
parts['vent-s'].yaw=2.68
// Two pumps / heat exchangers packaged in separate cabinets, on common headers.
for(const [i,z] of trainZ.entries()){
 const x=cduX,k=i?'B':'A',s=i?-1:1
 part('cdu'+k,'CDU-'+k,'Coolant distribution unit',[x,1.53,z],4.95,-.96,.34,'cdu')
 feet.push([x,z,1.72,1.89])
 box(x,.126,z,1.68,.22,1.83,ink,.042)
 // The cabinet is hollow. Its side panels, door stops and hinge pins stay
 // in place while the two front service doors swing clear.
 box(x+.847,1.395,z,.036,2.42,1.876,steel,.017)
 box(x,2.645,z,1.765,.11,1.94,bright,.036)
 for(const h of [.225,2.548])box(x,h,z,1.766,.075,1.918,graph,.012)
 for(const h of [.275,2.500])box(x-.827,h,z,.041,.034,1.796,steel,.005)
 for(const side of [-1,1]){
  box(x-.833,1.39,z+side*.903,.052,2.234,.089,steel,.013)
  for(const h of [.462,1.39,2.318]){
   box(x-.864,h,z+side*.908,.039,.119,.067,graph,.005)
   drum(x+hingeX,h,z+side*hingeZ,.018,.138,ink,12)
   for(const tip of [-1,1])drum(x+hingeX,h+tip*.060,z+side*hingeZ,.020,.016,silver,12)
  }
 }
 layer='leaf'
 for(const side of [-1,1]){
  leafSide=side
  const off=side*.444
  box(x-.869,1.39,z+off,.047,2.203,.865,white,.018)
  box(x-.901,1.31,z+off*.23,.075,.315,.046,ink,.012)
  // Folded liner, latch and the back of the louver panel seen on opening.
  box(x-.841,1.39,z+off,.016,2.12,.795,silver,.008)
  for(const d of [-1,1])box(x-.827,1.39,z+off+d*.38,.021,2.091,.019,steel,.003)
  box(x-.82,1.31,z+off*.23,.035,.178,.052,graph,.006)
  box(x-.82,.608,z+off,.037,.368,.71,graph,.009)
  for(let j=0;j<7;j++){
   box(x-.895,.46+j*.049,z+off,.008,.024,.657,coal)
   box(x-.80,.46+j*.049,z+off,.006,.021,.657,steel)
  }
 }
 leafSide=-1
 box(x-.842,1.39,z,.009,2.195,.05,seal)
 plate(x-.9,2.22,z-.444,.64,.166,'CDU-'+k,'#283b46','#ffffff',-Math.PI/2)
 leafSide=1
 box(x-.802,1.975,z+.445,.066,.345,.486,coal,.015)
 for(let j=0;j<6;j++)box(x-.766,1.901+j*.028,z+.445,.006,.012,.362,ink)
 box(x-.901,1.975,z+.445,.08,.408,.59,ink,.02)
 decal(x-.944,1.975,z+.445,.517,.332,(a,W,H)=>{
  a.fillStyle='#123242';a.fillRect(0,0,W,H)
  a.fillStyle='#c4edef';a.font='bold 39px Arial';a.fillText('CDU  '+k,28,58)
  for(let j=0;j<2;j++){
    a.fillStyle=j?'#f58968':'#39bffc';a.fillRect(28,111+j*65,W*(.57+j*.18),22)
    a.fillStyle='#617882';a.fillRect(28,242+j*22,W*(j?.6:.85),5)
  }
 },-Math.PI/2)
 collar(V(x-.938,1.485,z+.56),X,.08,.08,0xf6b918)
 collar(V(x-.996,1.485,z+.56),X,.056,.067,0xd73428)
 leafSide=0
 layer=''
 for(const dir of [1,-1]){
   box(x,1.38,z+dir*.95,1.696,2.274,.028,white,.012)
   box(x,1.31,z+dir*.973,1.28,1.736,.026,graph,.012)
   for(let j=0;j<24;j++)box(x,.502+j*.0695,z+dir*.998,1.235,.041,.067,steel)
   plate(x,2.34,z+dir*.968,.68,.151,'CDU-'+k,'#33454f','#ffffff',dir===1?0:Math.PI)
 }
 for(const [px,c] of [[sx,blue],[rx,hot]]){
   // Both sides terminate at the same roof nozzle, with a tapered transition.
   cylinder(V(px,2.45,z),V(px,roof,z),cduR,steel,24,riserR)
   drum(px,2.723,z,.221,.09,graph);drum(px,2.787,z,.168,.087,c)
   if(!commissioning)coupling(V(px,2.88,z),Y,riserR,true)
 }
 part('train'+k,'TRAIN '+k,'CDU train '+k,[-5.45,3.89,z],4.58,i?-2.71:-.45,.36,'train')
 for(const [px,c,top] of [[rx,hot,yR],[sx,blue,yS]]){
   layer=c===blue?'feed':'inlet'
   const vertical=[[px,roof,z],[px,top,z]]
   pipe(c===blue?vertical:vertical.reverse(),riserR,c)
   for(const h of [3.51,top-.39])coupling(V(px,h,z),Y,riserR,true)
   drum(px,top-.154,z,.133,.107,c)
 }
 layer='feed'
 collar(V(sx,3.21,z),Y,.149,.128,graph)
 collar(V(sx,3.21,z+.17),Z,.042,.224,steel)
 box(sx,3.21,z+.287,.33,.14,.098,coal,.018)
 layer=''
 cduInterior(x,z,k)
}
// Warm return runs from the racks through AS-01, then BT-01. The outlet
// riser feeds the two vertical drops from one high, transverse header.
part('cdureturn','CDU-R','CDU return header',[-4.52,4.05,.31],6.29,-.97,.384)
pipe([[BT,2.567,stationZ],[BT,yR,stationZ],[rx,yR,stationZ]],.146,hot,true,.28)
// Matched transverse manifolds. Only the return extends to the expansion tank.
function collector(px,y,junction,c){
 for(const z of trainZ){
   const leg=[[px,y,junction],[px,y,z]]
   pipe(c===blue?leg.reverse():leg,headerR,c)
   collar(V(px,y,z),Z,.157,.268,c)
   pipe([[px,y,z],[px,y,z<0?-2.15:endZ]],headerR,c,false)
 }
 collar(V(px,y,junction),Z,.157,.321,c)
 collar(V(px,y,-2.15),Z,.162,.066,graph)
 for(const z of [-1.26,.973,2.198])coupling(V(px,y,z),Z,headerR,true)
}
collector(rx,yR,stationZ,hot)
for(const h of [2.865,4.762])coupling(V(BT,h,stationZ),Y,.146,true)
coupling(V(-3.61,yR,stationZ),X,.146)
vent('vent-c','AV-04',rx,yR+.109,-2.02)
parts['vent-c'].header='cdureturn'
parts['vent-c'].yaw=-2.30
part('cdusupply','CDU-S','CDU supply header',[sx,(roof+yS)/2+.1,-.04],6.29,-1.04,.384)
collector(sx,yS,zS,blue)
collar(V(sx,yS,endZ),Z,.162,.066,graph)
vent('vent-cs','AV-05',sx,yS+.109,-2.02)
parts['vent-cs'].header='cdusupply'
parts['vent-cs'].yaw=-2.30
part('buffer','BT-01','Buffer tank',[BT,1.42,stationZ],4.38,.44,.242)
{
 const x=BT,z=stationZ
 feet.push([x,z,1.38,1.38])
 for(const i of [-1,1])for(const j of [-1,1]){
  drum(x+i*.4,.305,z+j*.4,.079,.57,graph,10);drum(x+i*.4,.054,z+j*.4,.117,.087,steel,12)
 }
 drum(x,1.446,z,.692,1.66,silver,52)
 for(const j of [-1,1]){
  const h=1.446+j*.83
  ball(x,h,z,.692,.338,.692,silver,44)
  drum(x,h,z,.705,.065,graph,52);drum(x,h+.005,z,.712,.033,bright,52)
  drum(x,h-j*.227,z,.7,.032,steel,52)
 }
 drum(x,2.61,z,.168,.165,steel)
 collar(V(x,1.28,z+.697),Z,.244,.095,graph,30)
 collar(V(x,1.28,z+.753),Z,.217,.051,steel,30)
 for(let i=0;i<8;i++)collar(V(x+.184*Math.sin(i*.7854),1.28+.184*Math.cos(i*.7854),z+.79),Z,.022,.037,coal,6)
 plate(x,1.864,z+.706,.476,.143,'BT-01')
 collar(V(x+.687,1.45,z),X,.166,.144,steel)
 drum(x,.343,z,.064,.173,brass)
}
drain('drain','DV-01',BT,.32,stationZ)
// All fittings follow the same centerline as the horizontal rack return.
part('air','AS-01','Air separator',[AS,yR+.079,zR],2.87,-.252,.185)
{
 const x=AS,y=yR,z=zR
 drum(x,y,z,.334,.8,0x507787,64)
 for(const j of [-1,1]){
  ball(x,y+j*.40,z,.334,.192,.334,0x507787,64)
  drum(x,y+j*.37,z,.347,.073,graph,64)
  drum(x,y+j*.37,z,.352,.04,steel,64)
  collar(V(x+j*.348,y,z),X,.164,.105,hot,48)
  coupling(V(x+j*.469,y,z),X,.146,true)
 }
 plate(x,y+.01,z+.339,.337,.105,'AS-01')
 drum(x,y+.602,z,.091,.13,steel)
 if(commissioning)drum(x,y-.587,z,.067,.146,gold)
}
vent('vent-a','AV-03',AS,yR+.639,zR)
if(commissioning)drain('drain-a','DV-02',AS,yR-.630,zR)
part('exp','ET-01','Expansion tank',[-4.22,1.11,3.76],3.85,-.355,.25)
{
 const x=-3.52,z=3.76,tank=0x346889
 feet.push([x,z,.913,.913])
 for(const i of [-1,1])for(const j of [-1,1]){
   drum(x+i*.218,.196,z+j*.218,.05,.364,graph,14)
   drum(x+i*.218,.037,z+j*.218,.078,.048,steel,14)
 }
 drum(x,.953,z,.462,.928,tank,44)
 for(const i of [-1,1])ball(x,.953+i*.464,z,.462,.30,.462,tank,36)
 drum(x,.953,z,.481,.059,ink,44);drum(x,.953,z,.491,.035,steel,44)
 drum(x,1.72,z,.052,.112,brass);drum(x,1.784,z,.052,.057,ink)
 plate(x,1.201,z+.469,.407,.116,'ET-01')
 // End connection beyond the last flowing takeoff. No pumped through-flow.
 cylinder(V(rx,yR,endZ-.02),V(rx,yR,endZ+.22),.146,steel,24,.056)
 pipe([[rx,yR,endZ+.22],[rx,yR,z],[rx,.127,z],[x,.127,z],[x,.269,z]],.056,steel,false,.119)
 drum(x,.199,z,.077,.088,brass,16)
 for(const h of [.668,3.395,4.992])coupling(V(rx,h,z),Y,.056)
 drum(rx,1.075,z,.083,.129,gold,8)
 collar(V(rx,1.08,z+.086),Z,.038,.18,steel)
 instrument(rx,1.08,z+.188,.117)
}
// The two branch isolation valves share one elevation. The EV is on the
// rack side of the return shutoff. The faces point down the service aisle.
function rackShutoff(key,x,z,dir,returning){
 const y=3.59,face=z+.304*dir,trim=returning?hot:blue,kind=returning?'rshut':'shut'
 part(kind+key,(returning?'XV-R-':'XV-S-')+key,
   returning?'Return shutoff valve':'Supply shutoff valve',
   [x+(returning?-.143:.143),3.373,z+.092*dir],1.91,dir>0?-.24:Math.PI-.24,.175,kind)
 parts[id].pin=[x,y,face+.013*dir]
 for(const off of [-.195,.195])coupling(V(x,y+off,z),Y,.07)
 drum(x,y,z,.105,.216,steel,16)
 drum(x,y,z,.113,.076,coal,16)
 for(const h of [-.092,.092])drum(x,y+h,z,.107,.017,trim,16)
 collar(V(x,y,z+.137*dir),Z,.046,.138,graph,12)
 box(x,y,z+.215*dir,.255,.216,.15,ink,.021)
 box(x,y,z+.294*dir,.221,.178,.022,trim,.009)
 collar(V(x,y,face+.003*dir),Z,.071,.016,black,20)
 // A position flag follows the bore, vertical for open and across for shut.
 layer='aligned'
 box(x,y,face+.016*dir,.041,.118,.014,0x96f6d7,.005)
 layer=''
}
// Flexible sensing cable mounted in the collection tray. Dark bands are
// hold-down clips. Neither the cable nor its lead is a hydraulic route.
function sensingLine(points,r,clips,axis){
 pipe(points,r,yellow,false,r*3.45)
 for(const xyz of clips){
  const p=V(...xyz)
  collar(p,axis,r*1.29,r*1.58,connector,10)
  collar(p.clone().addScaledVector(axis,-.82*r),axis,r*1.23,.005,silver,10)
  collar(p.clone().addScaledVector(axis,.82*r),axis,r*1.23,.005,silver,10)
 }
}
function rackSensor(x,front,dir,key){
 const z=front+.005*dir
 const point=(u,y,d=0)=>[x+u,y,z+d*dir]
 const block=(u,y,d,w,h,l,c,r=0)=>box(...point(u,y,d),w,h,l,c,r)
 part('rrope'+key,'LD-'+key,'Rack leak rope',point(0,.314,-.022),1.47,dir>0?-.195:Math.PI-.195,.36,'rrope')
 // A dark, shallow tray below the manifold connections and cold plates.
 block(0,.158,-.052,1.009,.036,.259,graph,.007)
 block(0,.182,.071,1.005,.04,.017,steel,.004)
 for(const side of [-1,1])block(side*.484,.188,-.05,.02,.059,.23,steel)
 const points=[[-.304,-.103],[-.458,-.103],[-.458,.012],[.455,.012],[.455,-.103],[.35,-.103]]
 sensingLine(points.map(([u,d])=>point(u,.195,d)),.016,
   [-.27,.055,.294].map(u=>point(u,.195,.012)),X)
 // The lead returns to the monitor at the front edge of the tray.
 pipe([point(.35,.195,-.103),point(.235,.195,-.103),point(.235,.24,-.103),point(.235,.24,-.037)],.011,black,false,.018)
 collar(V(...point(-.315,.196,-.103)),X,.024,.067,connector,10)
 block(.235,.246,-.008,.155,.107,.084,connector,.011)
 block(.235,.246,.038,.136,.089,.015,yellow,.006)
 block(.235,.246,.048,.102,.054,.01,ink,.005)
 block(.235,.247,.055,.073,.026,.008,light)
 parts[id].pin=point(.235,.246,.055)
}
function cduSensor(x,z,k){
 const point=(d,y,u)=>[x+d,y,z+u]
 const shell=(d,y,u,w,h,l,c,r=0)=>box(...point(d,y,u),w,h,l,c,r)
 part('crope'+k,'LD-CDU-'+k,'CDU leak rope',point(-.54,.433,0),2.34,-1.442,.374,'crope')
 parts[id].unit=k
 // Follow the pan perimeter outside the two pump bases.
 const height=.317
 shell(-.727,.303,0,.025,.033,1.735,graph,.004)
 for(const side of [-1,1])shell(.006,.303,side*.855,1.446,.032,.022,graph,.004)
 const points=[[-.638,.591],[-.638,-.776],[.65,-.776],[.65,.776],[-.63,.776],[-.63,.72]]
 sensingLine(points.map(([d,u])=>point(d,height,u)),.019,
   [-.516,-.01,.422].map(u=>point(-.638,height,u)),Z)
 for(const side of [-1,1])for(const d of [-.28,.365])collar(V(...point(d,height,side*.776)),X,.025,.034,connector,10)
 // Sealed monitor fitting with a dark lead routed up the side of the cabinet.
 shell(-.648,.362,.656,.111,.13,.177,connector,.012)
 shell(-.708,.362,.656,.017,.11,.154,yellow,.006)
 shell(-.72,.362,.656,.01,.073,.121,ink,.005)
 shell(-.728,.362,.656,.007,.015,.058,light)
 pipe([point(-.59,.363,.656),point(-.467,.363,.656),point(-.467,.363,.846),point(.664,.363,.846),point(.664,1.23,.846),point(.76,1.23,.846)],.011,black,false,.048)
 parts[id].pin=point(-.728,.396,.656)
}

for(let i=0;i<8;i++){
 const dir=i<4?1:-1,x=rackXs[i%4],z=dir*1.98,front=z+rackFace*dir,
   key=(dir===1?'A':'B')+((i%4)+1),left=x-.266,right=x+.266,rot=dir===1?0:Math.PI,yaw=dir===1?-.34:2.81
 part('branch'+key,'BR-'+key,'Rack valve train',[x,3.396,z+.111*dir],2.25,dir>0?-.24:Math.PI-.24,.205,'branch')
 pipe([[left,yS,zS],[left,yS,z],[left,rackRoof,z]],rackR,blue,true,.172,'rack')
 pipe([[right,rackRoof,z],[right,yR,z],[right,yR,zR]],rackR,hot,true,.172,'rack')
 for(const [px,h,c] of [[left,yS,blue],[right,yR,hot]]){
   // Branch neck and reducer at the rack roof are part of the fixed pipework.
   const main=c===blue?zS:zR
   collar(V(px,h,main+dir*.156),Z,.077,.093,c)
   if(!commissioning){
   cylinder(V(px,2.39,z),V(px,rackRoof,z),manifoldR,steel,18,rackR)
   drum(px,2.512,z,.112,.083,graph,12)
   drum(px,2.582,z,.089,.072,steel,12)
   }else coupling(V(px,2.68,z),Y,rackR)
   coupling(V(px,h,z-dir*.354),Z,rackR)
 }
 rackShutoff(key,left,z,dir,false)
 rackShutoff(key,right,z,dir,true)
 part('ev'+key,'EV-'+key,'Energy Valve',[right,3.206,z+.077*dir],1.986,dir===1?.40:Math.PI+.40,.216,'ev')
 for(const h of [2.726,3.222])coupling(V(right,h,z),Y,.07)
 drum(right,2.999,z,.099,.38,graph,14);drum(right,2.875,z,.113,.134,steel,12)
 drum(right,3.10,z,.116,.113,gold,12)
 collar(V(right,3.10,z+.154*dir),Z,.051,.16,coal,10)
 box(right,3.074,z+.223*dir,.259,.257,.135,ink,.017)
 box(right,3.080,z+.308*dir,.248,.238,.069,orange,.02)
 box(right,3.104,z+.346*dir,.152,.082,.016,coal)
 box(right,3.111,z+.356*dir,.084,.016,.007,light)
 // Temporary commissioning hoses attach to the drops before IT installation.
 if(commissioning)continue
 part('rack'+key,'IT-'+key,'IT rack '+key,[x,1.40,z],3.84,yaw,.238,'rack')
 feet.push([x,z,1.14,1.62])
 box(x,.118,z,1.104,.179,1.527,black,.019)
 box(x,1.197,z-.10*dir,1.134,2.084,1.414,ink,.021)
 box(x,2.318,z-.784*dir,1.056,.18,.044,ink)
 for(const j of [-1,1]){
   box(x+j*.542,1.295,z,.053,2.382,1.647,coal,.012)
   box(x+j*.525,1.307,front,.058,2.258,.07,graph,.013)
   box(x+j*.569,1.286,z,.019,2.153,1.432,0x344957)
   for(const h of [.249,2.352])box(x+j*.58,h,z,.01,.033,1.318,coal)
 }
 box(x,2.452,z,1.159,.112,1.676,coal,.019)
 box(x,2.517,z-.436*dir,.817,.015,.384,black)
 for(let j=0;j<6;j++)box(x,2.53,z-(.285+.059*j)*dir,.796,.008,.016,graph)
 box(x,1.204,front-.194*dir,1.028,2.07,.038,black)
 box(x,1.29,z-dir*.812,.961,2.023,.02,black)
 for(let j=0;j<14;j++)box(x,.327+j*.147,z-dir*.825,.863,.067,.033,coal)
 for(const d of [-1,1])box(x+.351*d,1.36,z-dir*.856,.051,1.901,.054,graph)
 box(x,2.338,front+.02*dir,1.017,.122,.077,black)
 plate(x,2.338,front+.061*dir,.416,.093,'IT-'+key,'#19242d','#f7f9fa',rot)
 // The doors stand outside the manifolds, hose bends and leak tray.
 // Fixed hinge knuckles stay on the rack when the two leaves fade.
 const face=front+rackHingeZ*dir
 box(x,2.274,front+.048*dir,1.017,.029,.059,ink,.004)
 for(const side of [-1,1]){
   const s=side*dir,pin=x+s*rackHingeX
   box(pin,1.243,front+.049*dir,.04,2.045,.044,ink,.004)
   for(const h of [.343,1.238,2.129]){
     box(pin+.008*s,h,front+.067*dir,.041,.104,.065,coal,.005)
     drum(pin,h,face,.014,.137,ink,12)
     for(const tip of [-1,1])drum(pin,h+tip*.061,face,.015,.012,steel,12)
   }
   layer='door';leafSide=side
   const panel=(u,h,d,w,t,b,c,r=0)=>box(x+s*u,h,face+dir*d,w,t,b,c,r)
   panel(.255,1.238,0,.505,2.058,.028,coal,.009)
   panel(.255,1.238,-.015,.463,2.011,.008,ink,.004)
   for(const u of [.036,.474])panel(u,1.238,-.021,.019,1.997,.014,graph)
   for(const h of [.735,1.741]){
     panel(.278,h,.015,.389,.96,.006,black)
     for(let j=-7;j<=7;j++){
       panel(.278,h+j*.063,.02,.373,.028,.007,0x384f60)
       panel(.278,h+j*.063,-.02,.393,.026,.005,0x314652)
     }
   }
   // Recessed lock, vertical pull and a short status strip.
   panel(.046,1.238,.016,.058,.353,.008,black,.004)
   panel(.046,1.259,.026,.023,.218,.018,steel,.005)
   collar(V(x+s*.046,1.115,face+.024*dir),Z,.014,.01,graph,12)
   if(side<0){
     panel(.046,2.153,.016,.04,.095,.008,black)
     panel(.046,2.176,.021,.024,.016,.005,light)
     panel(.046,2.135,.021,.024,.016,.005,steel)
   }
   layer='';leafSide=0
 }
 layer='inside'
 part('plate'+key,'CP-'+key,'Cold plates',[x,1.278,front],2.93,dir>0?-.16:Math.PI-.16,.126,'plate')
 const f=front-.07*dir
 for(const [off,c] of [[-.409,blue],[.409,hot]]){
   const port=off<0?left:right,bottom=[x+off,off<0?.464:.594,f]
   const path=[[port,rackRoof,z],[port,2.311,z],[x+off,2.311,z],[x+off,2.311,f],bottom]
   pipe(off<0?path:path.reverse(),manifoldR,c,true,.066,'rack')
   pipe([bottom,[x+off,.25,f]],manifoldR,c,false)
   drum(x+off,.25,f,.05,.04,steel,16)
   drum(x+off,2.185,f,.05,.039,steel,16)
 }
 for(let j=0;j<4;j++){
   const h=.529+j*.482
   box(x,h,f-.092*dir,.699,.43,.036,0x24534f)
   box(x,h,f-.05*dir,.326,.304,.06,steel,.012)
   box(x,h,f,.261,.229,.069,0xc88147,.012)
   for(const s of [-1,1]){
     const portY=h+s*.065
     drum(x+s*.409,portY,f,.047,.067,s<0?blue:hot,14)
     collar(V(x+s*.409,portY,f+.037*dir),Z,.032,.028,steel,12)
     collar(V(x+s*.069,portY,f+.035*dir),Z,.031,.028,steel,12)
     for(const v of [-1,1])collar(V(x+s*.105,h+v*.092,f+.041*dir),Z,.016,.02,bright,8)
     for(let k=0;k<3;k++)box(x+s*(.203+k*.047),h,f-.061*dir,.034,.278,.048,black)
   }
   pipe([[x-.409,h-.065,f],[x-.409,h-.065,f+.079*dir],[x-.069,h-.065,f+.079*dir],[x-.069,h-.065,f+.016*dir]],.025,blue,true,.044,'rack')
   pipe([[x+.069,h+.065,f+.016*dir],[x+.069,h+.065,f+.079*dir],[x+.409,h+.065,f+.079*dir],[x+.409,h+.065,f]],.025,hot,true,.044,'rack')
 }
 rackSensor(x,front,dir,key)
 layer=''
}
// The front service face is -X. Positive local z reads left to right
// when viewed from the front. The two water circuits have separate ports.
function cduInterior(x,z,k){
 const loc=(d,h,u)=>V(x+d,h,z+u)
 const shell=(d,h,u,w,t,b,c,r=0)=>box(x+d,h,z+u,w,t,b,c,r)
 const hose=(p,r,c,bb=.078)=>pipe(p.map(([d,h,u])=>[x+d,h,z+u]),r,c,true,bb,'internal')
 const axial=(d,h,u,r,len,c,n=18)=>collar(loc(d,h,u),X,r,len,c,n)
 const label=(d,h,u,w,t,text,bg)=>plate(x+d,h,z+u,w,t,text,bg,'#ffffff',-Math.PI/2)
 const piece=(kind,tag,title,d,h,u,span,yaw=-1.54,el=.123)=>{
  part(kind+k,tag+'-'+k,title,[x+d,h,z+u],span,yaw,el,kind)
  parts[id].unit=k
 }
 layer='interior'
 id='cdu'+k
 shell(.817,1.382,0,.048,2.26,1.79,coal)
 for(const side of [-1,1]){
   shell(.027,1.39,side*.911,1.665,2.253,.035,silver)
   for(const d of [-.81,.798]){
    shell(d,1.39,side*.895,.074,2.326,.066,graph,.009)
    for(const h of [.345,1.32,2.421])axial(d-.04,h,side*.895,.017,.012,bright,6)
   }
 }
 for(const h of [.294,1.153,2.427])shell(.768,h,0,.08,.055,1.725,steel)
 shell(.046,.271,0,1.55,.049,1.73,steel)
 shell(.07,2.487,0,1.561,.044,1.713,steel)
 label(-.89,2.547,.0,.297,.068,'CDU-'+k,'#24313c')
 piece('filter','STR','Return strainer',-.354,1.742,-.644,1.58,-1.635,.16)
 // The top runs clear the compression frame and sit under the roof plate.
 const overhead=2.401,suction=.41,discharge=1.076,split=-.277,join=.044,last=.36
 hose([[rx-x,roof,0],[rx-x,overhead,0],[rx-x,overhead,-.667],[-.385,overhead,-.667],[-.385,suction,-.667],[-.385,suction,split]],cduR,hot,.114)
 for(const h of [1.447,2.02])coupling(loc(-.385,h,-.667),Y,cduR)
 drum(x-.385,1.736,z-.667,.087,.429,steel,16)
 cylinder(loc(-.385,1.84,-.667),loc(-.659,1.545,-.554),.089,graph,16)
 cylinder(loc(-.625,1.581,-.568),loc(-.686,1.516,-.544),.105,gold,12)
 cylinder(loc(-.686,1.516,-.544),loc(-.72,1.48,-.532),.058,steel,6)
 for(let i=0;i<4;i++)drum(x-.385,1.88+i*.024,z-.667,.091,.011,graph,16)
 piece('pump','P','Circulation pumps',-.26,.75,.054,2.13,-1.30,.175)
 // The far end of the common suction turns up into P2. The only tee is at P1.
 const elbowTop=suction+.088
 hose([[-.385,suction,split],[-.385,suction,last],[-.385,elbowTop,last]],cduR,hot,.081)
 hose([[-.385,discharge,join],[-.724,discharge,join],[-.724,1.372,join],[-.446,1.372,join]],cduR,hot,.103)
 collar(loc(-.385,suction,split),Z,.067,.134,hot)
 collar(loc(-.385,discharge,join),Z,.061,.137,hot)
 axial(-.433,discharge,join,.065,.098,hot)
 for(const u of [split,last]){
   const h=.728
   shell(.222,.352,u,.687,.116,.427,graph,.016)
   shell(.175,.462,u,.441,.114,.237,steel,.017)
   axial(.215,h,u,.197,.742,0x28536a,24)
   axial(.586,h,u,.207,.115,ink,24)
   for(let i=0;i<16;i++){
     let a=i*Math.PI/8
     axial(.24,h+.194*Math.sin(a),u+.194*Math.cos(a),.018,.597,0x3d738a,6)
   }
   shell(.193,.949,u,.317,.141,.248,ink,.013)
   axial(-.182,h,u,.16,.127,steel)
   axial(-.327,h,u,.224,.247,0x276184,28)
   axial(-.455,h,u,.221,.052,steel,28)
   axial(-.492,h,u,.172,.063,0x24546f,24)
   axial(-.543,h,u,.096,.071,graph,20)
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    axial(-.49,h+Math.sin(a)*.197,u+Math.cos(a)*.197,.016,.035,coal,6)
   }
   label(-.585,h,u,.146,.067,u<0?'P1':'P2','#293c49')
   hose([[-.385,u===last?elbowTop:suction,u],[-.385,.548,u]],.049,hot)
   hose([[-.385,.893,u],[-.385,discharge,u],[-.385,discharge,join]],.049,hot)
   if(u===split)cylinder(loc(-.385,suction+.03,u),loc(-.385,suction+.084,u),.062,hot,18,.049)
   for(const y of [.504,.964])drum(x-.385,y,z+u,.072,.038,steel,16)
 }
 piece('hx','HX','Plate heat exchanger',-.10,1.782,.289,2.10,-1.183,.263)
 // Front and rear compression frames, plate pack, tie rods, and four nozzles.
 shell(.07,1.773,.29,.943,1.047,.62,graph,.012)
 for(let i=0;i<29;i++){
   const d=-.365+i*.031
   shell(d,1.773,.29,.018,1.06,.633,i%2?steel:bright,.004)
 }
 for(const d of [-.438,.55])shell(d,1.773,.289,.085,1.127,.716,0x344e60,.027)
 for(const u of [-.047,.627])for(const h of [1.254,1.779,2.287]){
   axial(.067,h,u,.019,1.227,steel,10);axial(-.544,h,u,.034,.049,bright,6)
 }
 for(const u of [.044,.536])for(const h of [1.372,2.16]){
  axial(-.498,h,u,.095,.083,black);axial(-.541,h,u,.082,.045,steel)
 }
 label(-.486,1.781,.288,.316,.099,'HX-'+k,'#182e3e')
 for(let i=0;i<3;i++)shell(-.485,1.661-i*.022,.288,.008,.009,.211-i*.032,steel)
 hose([[-.465,2.16,join],[-.723,2.16,join],[-.723,overhead,join],[sx-x,overhead,0],[sx-x,roof,0]],cduR,blue,.103)
 piece('facility','FWS','Facility water connections',-.666,1.769,.681,1.85,-1.325,.164)
 const teal=0x168e86,plum=0x8c649a
 for(const [h,c] of [[1.372,plum],[2.16,teal]]){
   const p=[[-.476,h,.536],[-.701,h,.536],[-.701,h,1.037]]
   hose(h>1.5?p.reverse():p,.049,c,.089)
   coupling(loc(-.701,h,.81),Z,.049)
   // Terminate the two independent facility ports at the outside of the case.
   layer=''
   collar(loc(-.701,h,.962),Z,.085,.104,steel)
   collar(loc(-.701,h,1.02),Z,.076,.031,graph)
   collar(loc(-.701,h,1.041),Z,.057,.028,c)
   layer='interior'
   label(-.766,h+(h<1.5?.101:-.101),.709,.201,.061,h>1.5?'FWS':'FWR',h>1.5?'#126e6b':'#71476e')
 }
 // The control assembly is above the two motor drives. Each drive has
 // its own power lead to the terminal box of the corresponding motor.
 id='cdu'+k
 shell(-.208,1.843,-.305,.037,.921,.439,steel,.009)
 for(const h of [1.409,2.272])shell(.27,h,-.305,.924,.031,.326,graph)
 // A closed enclosure with pilot lamps and a quarter-turn latch.
 // Only the control panel view exposes the devices on the rails.
 piece('plc','CP','Control panel',-.464,2.137,-.324,.916,-1.741,.125)
 shell(-.397,2.144,-.324,.333,.365,.461,steel,.012)
 shell(-.562,2.144,-.324,.022,.359,.456,ink,.006)
 shell(-.58,2.144,-.324,.027,.351,.447,white,.008)
 shell(-.595,2.24,-.324,.009,.108,.394,ink,.006)
 label(-.602,2.241,-.356,.299,.078,'CONTROL','#293c49')
 for(const [i,c] of [light,0x27756f,0x733e38].entries()){
   const u=-.471+i*.055
   axial(-.601,2.035,u,.020,.018,ink,12)
   axial(-.613,2.035,u,.013,.012,c,12)
 }
 for(const h of [2.029,2.256])drum(x-.577,h,z-.549,.014,.061,graph,10)
 axial(-.598,2.12,-.142,.023,.019,graph,16)
 shell(-.616,2.103,-.142,.021,.061,.016,ink,.004)
 for(const u of [-.298,-.202]){
   drum(x-.345,2.338,z+u,.021,.033,coal,10)
   pipe([[x-.345,2.35,z+u],[x-.345,2.391,z+u],[x-.124,2.391,z+u],[x-.124,2.314,z+u],[x+.797,2.314,z+u]],.013,black,false,.027)
 }
 pipe([[x-.43,2.001,z-.201],[x-.43,1.935,z-.201],[x-.43,1.935,z-.349],[x-.43,1.851,z-.349]],.009,teal,false,.018)
 pipe([[x-.43,2.001,z-.166],[x-.43,1.851,z-.166]],.009,teal,false)
 piece('vfd','VFD','Pump drives (VFDs)',-.478,1.661,-.262,1.025,-1.804,.124)
 for(const [i,u] of [-.349,-.176].entries()){
   shell(-.327,1.654,u,.207,.425,.141,graph,.007)
   for(let j=-3;j<=3;j++)shell(-.317,1.654,u+.021*j,.155,.462,.01,steel,.002)
   shell(-.491,1.656,u,.153,.430,.157,bright,.011)
   shell(-.569,1.66,u,.024,.41,.141,white,.005)
   shell(-.584,1.72,u,.015,.185,.123,ink,.007)
   label(-.593,1.779,u,.105,.045,'VFD '+(i+1),'#12505a')
   shell(-.594,1.729,u,.009,.038,.091,0x123141)
   for(let j=0;j<6;j++)shell(-.6,1.725,u-.034+j*.013,.005,.013,.008,j<4?light:coal)
   for(const s of [-1,1])axial(-.593,1.656,u+s*.031,.013,.013,s<0?teal:orange,14)
   for(let j=0;j<7;j++)shell(-.583,1.597-.017*j,u,.006,.008,.105,graph)
   // Individual jacketed three-phase leads. Amber identifies the line side,
   // blue the motor side. Green signal wiring above is electrically separate.
   const line=u-.036,motor=u+.036,feedZ=-.501+i*.046,feedX=i?-.349:-.437,turn=1.295+i*.034
   const amber=0xee9c32,output=0x2788c5
   for(const [port,c] of [[line,amber],[motor,output]]){
     drum(x-.437,1.421,z+port,.019,.054,ink,12)
     drum(x-.437,1.396,z+port,.0195,.017,c,12)
   }
   drum(x+feedX,1.951,z+feedZ,.019,.043,ink,12)
   drum(x+feedX,1.926,z+feedZ,.018,.017,amber,12)
   const input=[[x+feedX,1.959,z+feedZ],[x+feedX,turn,z+feedZ],[x+feedX,turn,z+line]]
   if(i)input.push([x-.437,turn,z+line])
   input.push([x-.437,1.403,z+line])
   pipe(input,.013,coal,false,.031)
   // Route each motor cable below the exchanger to its own terminal box.
   const run=1.145+i*.035,target=i?last:split
   drum(x+.19,1.024,z+target,.021,.045,ink,12)
   drum(x+.19,1.048,z+target,.019,.016,output,12)
   pipe([[x-.437,1.403,z+motor],[x-.437,run,z+motor],[x+.19,run,z+motor],[x+.19,run,z+target],[x+.19,1.02,z+target]],.013,black,false,.038)
 }
 cduSensor(x,z,k)
 layer=''
}

for(const b of batches.values()){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3));g.setIndex(b.indices)
 g.computeBoundingBox();g.computeBoundingSphere()
 const metal=[steel,bright,silver,brass,gold].includes(b.c)
 const m=new T.MeshPhongMaterial({color:b.c,specular:metal?0x686663:0x252728,shininess:metal?52:32})
 const mesh=new T.Mesh(g,m)
 if(b.id.startsWith('rrope')&&b.c===light)parts[b.id].indicator=mesh
 wrap(mesh,b.id,b.layer,b.side)
}
group.updateMatrixWorld(true)
return {group,parts,routes,doors:cabinetDoors(group,parts)}
}
