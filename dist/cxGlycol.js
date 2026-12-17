import * as T from './three.js'

// Identical-looking fluids. The status belongs to the sample record.
export function glycol(s){
 const group=new T.Group(),labels=[],view=[.025,.205,1]
 const tau=Math.PI*2
 const material=(color,opts={})=>new T.MeshPhongMaterial({color,shininess:52,specular:0x393f45,...opts})
 const dark=material(0x183447),slate=material(0x2d5369),metal=material(0xa9c0cf)
 const cap=material(0x194865),knurl=material(0x275d7b),white=material(0xf8fbfc)
 const rim=material(0x91afbb,{transparent:true,opacity:.55,depthWrite:false})
 const clear=material(0xb5dbeb,{transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide,specular:0x93a5ba,shininess:68})
 const reflection=new T.MeshBasicMaterial({color:0xfaffff,transparent:true,opacity:.38,depthWrite:false})
 const liquid=material(0x14aeae,{transparent:true,opacity:.87,depthWrite:false,side:T.DoubleSide})
 const surface=material(0x65d8d4,{transparent:true,opacity:.96,depthWrite:false})
 const foam=material(0x88e4de)
 function mesh(node,geo,mat,x=0,y=0,z=0,order=0){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z)
  m.renderOrder=order
  node.add(m)
  return m
 }
 function lathe(node,profile,mat,order=0){
  return mesh(node,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),80),mat,0,0,0,order)
 }
 function cylinder(node,y,r,h,mat,order=0){
  return mesh(node,new T.CylinderGeometry(r,r,h,80),mat,0,y,0,order)
 }
 function ring(node,y,r,w,mat,order=0){
  const torus=new T.TorusGeometry(r,w,8,80)
  torus.rotateX(Math.PI/2)
  return mesh(node,torus,mat,0,y,0,order)
 }
 function printed(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map})
 }
 const rib=new T.BoxGeometry(.011,.235,.011)
 for(const [i,x] of [-1.16,1.16].entries()){
  const node=new T.Group()
  node.position.x=x;group.add(node)
  const accent=i?'#b15b1c':'#00786e',status=material(i?0xe68b36:0x009980)
  const id=i?'PG25-010':'PG25-009'
  labels.push([i?'Hold for review':'Within spec',x,1.47,0])
  // A separate cradle for each sealed sample.
  lathe(node,[[0,0],[.765,0],[.811,.034],[.811,.132],[.79,.148],[0,.148]],dark)
  cylinder(node,.119,.813,.035,status)
  cylinder(node,.159,.787,.038,metal)
  cylinder(node,.187,.762,.022,slate)
  ring(node,.207,.724,.012,metal)
  cylinder(node,.202,.678,.018,dark)
  // Rolled heel, glass wall, domed shoulder, neck and cap thread.
  lathe(node,[[0,.217],[.529,.217],[.579,.222],[.613,.237],[.634,.261],
   [.646,.304],[.648,.361],[.648,1.91],[.646,1.971],[.628,2.019],[.59,2.066],
   [.478,2.136],[.396,2.18],[.357,2.211],[.341,2.245],[.341,2.482]],clear,2)
  for(const y of [.289,.335,.405,1.858,1.925])ring(node,y,.645,.011,rim,3)
  for(const y of [2.277,2.325,2.374])ring(node,y,.347,.019,rim,3)
  // A shallow meniscus and matching fill heights in both bottles.
  lathe(node,[[0,.290],[.54,.290],[.583,.306],[.606,.342],[.611,.39],
   [.611,1.757],[.608,1.778],[.593,1.761]],liquid)
  cylinder(node,1.755,.609,.012,surface,1)
  ring(node,1.763,.599,.008,foam,1)
  for(const [a,w] of [[-1.011,.081],[-.884,.031],[.953,.053]]){
   const strip=new T.CylinderGeometry(.649,.649,1.535,5,1,true,a,w)
   mesh(node,strip,reflection,0,1.137,0,4)
  }
  // Graduations are illustrative, with no conversion from volume to quality.
  for(let j=0;j<13;j++){
   const span=j%3?.085:.169
   for(const d of [-1,1]){
    const tick=new T.CylinderGeometry(.652,.652,j%3?.008:.013,6,1,true,d*1.188-span/2,span)
    mesh(node,tick,white,0,.595+j*.087,0)
   }
  }
  cylinder(node,2.414,.387,.084,cap)
  ring(node,2.382,.385,.012,slate)
  cylinder(node,2.458,.373,.023,dark)
  cylinder(node,2.619,.421,.292,cap)
  ring(node,2.49,.413,.012,slate)
  ring(node,2.753,.409,.018,cap)
  cylinder(node,2.769,.355,.016,knurl)
  for(let k=0;k<72;k++){
   const angle=tau*k/72
   mesh(node,rib,knurl,.424*Math.sin(angle),2.624,.424*Math.cos(angle)).rotation.y=angle
  }
  // The sample label wraps around the bottle. The outcome icon is on the record.
  const label=printed(1024,752,g=>{
   g.fillStyle='#fafcfd';g.fillRect(0,0,1024,752)
   g.fillStyle='#134660';g.fillRect(0,0,1024,232)
   g.textAlign='center'
   g.fillStyle='white';g.font='bold 150px Arial, sans-serif';g.fillText('PG25',512,173)
   g.fillStyle='#15374a';g.font='bold 104px Arial, sans-serif';g.fillText(id,512,381)
   g.fillStyle='#223f51'
   for(let j=0,u=194;u<825;j++){
    const w=[7,3,6,8,13,9,4,11,4,6,4,11][(j+3*i)%12]
    g.fillRect(u,422,w,87);u+=w+(j*5)%9+4
   }
   g.fillStyle=accent;g.fillRect(0,562,1024,190)
   g.strokeStyle='white';g.lineWidth=15;g.lineCap='round';g.lineJoin='round'
   g.beginPath()
   if(i){
    g.moveTo(512,593);g.lineTo(583,716);g.lineTo(441,716);g.closePath();g.stroke()
    g.lineWidth=12;g.beginPath();g.moveTo(512,643);g.lineTo(512,668)
    g.moveTo(512,694);g.lineTo(512,692)
   }else{
    g.arc(512,658,64,0,tau);g.stroke()
    g.beginPath();g.moveTo(477,658);g.lineTo(504,685);g.lineTo(549,631)
   }
   g.stroke()
  })
  mesh(node,new T.CylinderGeometry(.653,.653,.913,48,1,true,-.949,1.898),label,0,1.072,0)
 }
 return {group,view,labels,update(){}}
}
