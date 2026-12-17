import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// Standalone tote and portable fill pump. Local +X is the sole discharge
// connection to the pod. The short inlet runs directly from the tote valve.
export function fillRig(s){
 const group=new T.Group(),supply=[1.61,.72,.16],tote=[-.99,1.1,.45],pump=[.92,.32,.16]
 const steel=0xa5b7c1,silver=0xd4dfe5,white=0xe9eff2,ink=0x1a3448,navy=0x2a495e
 const dark=0x142430,slate=0x557080,teal=0x008e8a,amber=0xf9aa2e,marine=0x086d77
 const v=a=>new T.Vector3(...a),pi=Math.PI,cache=new Map()
 function mesh(geometry,at,c){
  if(typeof c==='number'){
   if(!cache.has(c))cache.set(c,new T.MeshPhongMaterial({color:c,shininess:38,specular:0x657483}))
   c=cache.get(c)
  }
  const o=new T.Mesh(geometry,c)
  o.position.set(...at);group.add(o)
  return o
 }
 const unit=new T.BoxGeometry()
 function box(x,y,z,w,h,d,c,r=0){
  if(r)return mesh(new RoundedBoxGeometry(w,h,d,2,r),[x,y,z],c)
  const m=mesh(unit,[x,y,z],c)
  m.scale.set(w,h,d);return m
 }
 const tubes=new Map()
 function rod(axis,x,y,z,r,len,c,n=20){
  if(!tubes.has(n))tubes.set(n,new T.CylinderGeometry(1,1,1,n))
  const m=mesh(tubes.get(n),[x,y,z],c)
  m.scale.set(r,len,r)
  if(axis==='x')m.rotation.z=pi/2
  if(axis==='z')m.rotation.x=pi/2
  return m
 }
 const X=(...a)=>rod('x',...a),Y=(...a)=>rod('y',...a),Z=(...a)=>rod('z',...a)
 function bend(points,r,c){
  const curve=new T.CatmullRomCurve3(points.map(v))
  mesh(new T.TubeGeometry(curve,points.length*6,r,12),[0,0,0],c)
  return curve
 }

 // Pallet, fork openings and a translucent molded liner.
 const x=-.88,z=-.11,front=.44
 for(const d of [-.56,z,.34]){
  box(x,.023,d,1.42,.046,.18,ink,.013)
  for(const dx of [-.59,0,.59])box(x+dx,.098,d,.196,.13,.176,navy,.021)
 }
 box(x,.168,z,1.43,.072,1.14,ink,.024)
 box(x,.21,z,1.39,.026,1.102,steel,.012)
 const plastic=new T.MeshPhongMaterial({color:0xe7f5f7,opacity:.34,transparent:true,
  depthWrite:false,specular:0xa1b4bc,shininess:62,side:T.DoubleSide})
 box(x,.759,z,1.302,1.076,1.006,plastic,.095)
 const liquid=box(x,.7,z,1.258,1,.962,0x079d9b,.077)
 const surface=box(x,1.2,z,1.20,.024,.912,0x67e1d3,.011)
 // Recessed top, screw cap and separate vent plug.
 box(x,1.259,z,1.201,.074,.92,white,.035)
 Y(x,1.306,z,.167,.04,steel)
 Y(x,1.338,z,.159,.041,ink,40)
 Y(x,1.36,z,.143,.008,teal,40)
 for(let i=0;i<16;i++){
  const a=2*pi*i/16
  Y(x+.157*Math.cos(a),1.339,z+.157*Math.sin(a),.008,.032,slate,8)
 }
 Y(x+.411,1.303,z+.24,.056,.025,silver)
 Y(x+.411,1.329,z+.24,.054,.036,dark,10)

 // Rounded, galvanized cage rails. Let the outlet pass through the grid.
 for(const y of [.24,.51,.78,1.05,1.333]){
  const path=new T.CurvePath()
  const p=(a,b)=>new T.Vector3(x+a,y,z+b)
  for(const [a,b] of [[1,1],[1,-1],[-1,-1],[-1,1]]){
   const c=p(.679*a,.535*b),d=p(.607*a,.535*b),e=p(.679*a,.463*b)
   const straight=a===b?p(-.607*a,.535*b):p(.679*a,-.463*b)
   path.add(new T.LineCurve3(straight,a===b?d:e))
   path.add(new T.QuadraticBezierCurve3(a===b?d:e,c,a===b?e:d))
  }
  mesh(new T.TubeGeometry(path,88,y>1.3?.021:.014,8,true),[0,0,0],steel)
 }
 for(const dir of [-1,1]){
  for(let i=0;i<8;i++)Y(x+(i-3.5)*.17,.779,z+.522*dir,.012,1.12,steel,10)
  for(let i=0;i<6;i++)Y(x+.663*dir,.779,z+(i-2.5)*.165,.012,1.12,steel,10)
  Z(x+.317*dir,1.33,z,.017,1.066,steel,10)
 }
 // Product plaque offset to leave a clear view of the liquid level.
 const tagX=x-.137
 box(tagX,.916,front,.752,.369,.028,silver,.013)
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas')
  canvas.width=660;canvas.height=312
  const g=canvas.getContext('2d')
  g.fillStyle='#133d50';g.fillRect(0,0,660,312)
  g.fillStyle='#f5ffff';g.fillRect(0,204,660,108)
  g.textAlign='center';g.textBaseline='middle'
  g.font='bold 184px Arial,sans-serif';g.fillText('PG25',330,111)
  g.fillStyle='#123b4c';g.font='bold 99px Arial,sans-serif';g.fillText('255 US gal',330,258)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  mesh(new T.PlaneGeometry(.721,.341),[tagX,.916,front+.015],new T.MeshBasicMaterial({map}))
 }

 // Tote valve, camlock union and flexible pump suction.
 Z(x,.344,.41,.097,.057,white)
 Z(x,.344,.492,.068,.169,navy)
 Z(x,.344,.554,.081,.048,steel)
 Z(x,.344,.603,.068,.052,dark,12)
 Y(x,.427,.495,.024,.063,steel)
 box(x,.466,.531,.043,.026,.116,amber,.01)
 const intake=bend([[x,.344,.618],[x,.343,.706],[-.778,.268,.852],[-.478,.118,.897],
  [-.183,.076,.812],[.034,.088,.588],[.147,.207,.253],[.236,.318,.16],[.332,.32,.16]],.048,marine)
 for(const d of [.632,.666])Z(x,.344,d,.056,.021,silver)

 // Small electric transfer pump with a finned motor, feet and carry guard.
 const h=.32,pz=.16
 for(const sign of [-1,1]){
  for(const a of [.554,1.205])Y(a,.035,pz+sign*.215,.052,.07,dark)
  X(.88,.077,pz+sign*.215,.027,.796,ink)
  Z(sign<0?.548:1.21,.077,pz,.027,.426,ink)
  const a=sign<0?.647:1.171
  bend([[a,.077,pz-.215],[a,.408,pz-.215],[a,.511,pz-.196],[a,.553,pz-.126],
   [a,.553,pz+.126],[a,.511,pz+.196],[a,.408,pz+.215],[a,.077,pz+.215]],.018,navy)
  box(.947,.127,pz+.086*sign,.421,.094,.067,navy,.012)
 }
 X(.909,.556,pz,.026,.549,dark)
 X(.356,h,pz,.059,.1,steel)
 X(.426,h,pz,.076,.069,navy)
 X(.505,h,pz,.162,.124,teal,36)
 X(.572,h,pz,.183,.049,marine,36)
 X(.623,h,pz,.148,.073,steel,32)
 X(.682,h,pz,.122,.092,ink)
 for(let i=0;i<8;i++){
  const a=i*pi/4
  X(.536,h+.154*Math.sin(a),pz+.154*Math.cos(a),.014,.037,silver,6)
 }
 X(.957,h,pz,.152,.482,navy,32)
 for(let i=0;i<18;i++){
  const a=i*pi/9
  box(.95,h+.156*Math.cos(a),pz+.156*Math.sin(a),.364,.027,.014,slate).rotation.x=a
 }
 X(1.204,h,pz,.161,.082,ink,32)
 X(1.248,h,pz,.14,.012,slate,32)
 for(let i=-3;i<=3;i++)box(1.256,h+i*.031,pz,.01,.016,.22-.012*i*i,dark)
 box(.96,.361,.348,.192,.112,.071,ink,.013)
 const indicator=box(.96,.361,.386,.102,.037,.008,new T.MeshBasicMaterial({color:0x54f6ce}))

 // Discharge rises out of the pump casing and clears the carrying handle.
 Y(.504,.474,pz,.062,.135,teal)
 Y(.504,.535,pz,.069,.044,steel,8)
 const out=bend([[.504,.54,pz],[.504,.618,pz],[.512,.664,pz],[.547,.705,pz],
  [.602,.72,pz],[.697,.72,pz],[1.555,.72,pz]],.046,marine)
 for(const a of [.577,.613])Y(.504,a,pz,.053,.014,silver)
 for(const a of [1.313,1.439])X(a,.72,pz,.057,.034,steel)
 X(1.492,.72,pz,.061,.062,navy)
 X(1.566,.72,pz,.064,.088,silver,12)

 const markerGeometry=new T.CylinderGeometry(.043,.062,.073,12)
 const stream=[intake,out].map(curve=>({curve,marks:[0,1,2].map(()=>mesh(markerGeometry,[0,.18,0],white))}))
 const up=new T.Vector3(0,1,0)
 function update(t){
  // Relative level only. One demonstration does not imply a system volume.
  const draw=T.MathUtils.smoothstep(t,0,5.2)
  const level=.971-.641*draw
  liquid.scale.y=level
  liquid.position.y=.234+level/2
  surface.position.y=.232+level
  indicator.material.color.setHex(t<5.2?0x54f6ce:0x5b6e77)
  for(const {curve,marks} of stream)marks.forEach((m,i)=>{
   const u=(t*.4+i/3)%1
   m.visible=t<5.2&&u>.061&&u<.82
   if(m.visible){
    m.position.copy(curve.getPointAt(u))
    m.quaternion.setFromUnitVectors(up,curve.getTangentAt(u))
   }
  })
 }
 update(0)
 return {group,update,supply,tote,pump}
}
