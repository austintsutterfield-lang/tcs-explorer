import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'
import {serviceRoute} from './cxHoses.js'

// A filtered dry gas source and a separate exhaust to an off-screen
// discharge location. No return connection to the temporary supply.
const V=a=>new T.Vector3(...a)
const steel=0xb3c3cc,white=0xe3edf0,navy=0x1d3849,ink=0x102836
const teal=0x068b84,blue=0x166f9c,bright=0x23c9d4,amber=0xc78537
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
export function dryingKit(inlet,outlet){
 const group=new T.Group(),cart=new T.Group(),paths=[],mats=new Map(),caps=[]
 group.add(cart)
 const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,24)
 function put(geometry,color,xyz,parent=cart){
  if(!mats.has(color))mats.set(color,new T.MeshPhongMaterial({color,shininess:35,specular:0x536980}))
  const o=new T.Mesh(geometry,mats.get(color))
  o.position.set(...xyz);parent.add(o)
  return o
 }
 function box(pos,dims,c,r=0){
  if(r)return put(new RoundedBoxGeometry(...dims,2,r),c,pos)
  const o=put(cube,c,pos)
  o.scale.set(...dims);return o
 }
 function cyl(axis,p,r,h,c,parent){
  const o=put(rod,c,p,parent)
  o.scale.set(r,h,r)
  if(axis==='x')o.rotation.z=Math.PI/2
  if(axis==='z')o.rotation.x=Math.PI/2
  return o
 }
 function hose(points,r,color,long=false){
  const curve=new T.CatmullRomCurve3(points.map(V),false,'centripetal')
  const geo=new T.TubeGeometry(curve,long?226:150,r,16)
  const tube=put(geo,color,[0,0,0])
  tube.userData.ignoreFit=long
  paths.push([curve.getSpacedPoints(240),r])
 }
 // Gas conditioning cart on the same side as the flush skid.
 box([-4.21,.232,-5.38],[2.26,.16,1.03],navy,.054)
 box([-4.21,.326,-5.38],[2.23,.075,1.02],steel,.027)
 for(const x of [-5.09,-3.33])for(const z of [-5.72,-5.04]){
  cyl('z',[x,.124,z],.121,.10,ink)
  cyl('z',[x,.124,z-.058],.061,.026,steel)
 }
 box([-3.855,.947,-5.33],[1.21,1.2,.893],white,.058)
 box([-3.855,1.55,-5.33],[1.234,.091,.911],navy,.042)
 box([-3.855,1.278,-5.805],[1.044,.348,.073],navy,.023)
 box([-3.745,1.279,-5.847],[.684,.24,.023],ink)
 for(let i=0;i<5;i++)box([-3.508-.12*i,1.251+.011*i,-5.868],[.084,.066+.022*i,.019],bright)
 const lamp=cyl('z',[-4.22,1.278,-5.868],.075,.071,teal)
 lamp.material=lamp.material.clone()
 box([-3.855,.73,-5.792],[1.042,.596,.054],ink,.022)
 for(let i=0;i<8;i++)box([-3.855,.5+i*.066,-5.841],[.94,.027,.053],steel)
 // Twin filter bowls and a continuous outlet manifold.
 cyl('x',[-4.931,1.089,-5.522],.079,.963,navy)
 for(const x of [-4.72,-5.086]){
  cyl('y',[x,.808,-5.522],.136,.543,steel)
  cyl('y',[x,.544,-5.522],.139,.083,ink)
  cyl('y',[x,.763,-5.522],.14,.115,blue)
  cyl('y',[x,1.088,-5.522],.162,.202,teal)
  cyl('y',[x,1.208,-5.522],.157,.063,navy)
  cyl('y',[x,1.266,-5.522],.061,.063,steel)
 }
 const feed=[-5.41,1.089,-5.522]
 cyl('x',feed,.102,.146,steel)
 hose(serviceRoute(feed,inlet,inlet[0],false,true),.068,blue)
 // Long sweep down from the separate return port. The hose continues
 // offscreen, so its distant endpoint is excluded from camera bounds.
 const [x,y,z]=outlet
 hose([outlet,[x,y,z-.18],[x+.09,y-.09,z-.65],[x+.56,y-.56,z-1.04],
  [x+1.43,y-1.35,z-1.27],[x+2.44,2.37,z-1.39],[x+2.95,1.055,z-1.43],
  [x+3.43,.356,z-1.48],[x+4.16,.098,z-1.56],[.32,.082,-4.10],[6.8,.082,-4.56],[22,.082,-4.91]],.069,amber,true)
 for(const [P,c] of [[inlet,blue],[outlet,amber]]){
  const [u,h,d]=P
  cyl('z',[u,h,d-.04],.107,.117,steel)
  cyl('z',[u,h,d-.127],.083,.07,c)
  const cap=new T.Group()
  cap.position.set(...P)
  group.add(cap);caps.push(cap)
  for(const [offset,r,len,shade] of [[-.027,.161,.055,0xadbdc6],[-.089,.145,.082,0x067c77],[-.135,.118,.02,0x124752]]){
   cyl('z',[0,0,offset],r,len,shade,cap)
  }
 }
 const fade=[...new Set(cart.children.map(o=>o.material))]
 const update=t=>{
  const opacity=1-ease(t,8.85,9.45)
  cart.visible=opacity>.001
  for(const m of fade){
   m.transparent=opacity<1;m.opacity=opacity;m.depthWrite=opacity===1
  }
  lamp.material.color.set(t>=2&&t<8?0x32ecbd:0x587985)
  const f=ease(t,9.4,10.25)
  for(const [i,cap] of caps.entries()){
   cap.visible=f>0
   cap.scale.setScalar(ease(f,0,.24))
   cap.position.z=(i?outlet:inlet)[2]-.5*(1-f)
  }
 }
 update(0)
 return {group,paths,labels:[['Purge inlet',...inlet],['Exhaust',...outlet]],update}
}
