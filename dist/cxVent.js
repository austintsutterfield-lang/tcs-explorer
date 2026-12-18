import * as T from './three.js'
import {vent} from './sections.js'
import {chevronGeometry} from './cxArrows.js'

// Use the same float, hinge, needle, seat and brass housing as the Explorer.
// Here the loop is initially empty, so the float rests at its low stop until
// the rising PG25 reaches it. The exhausted air is enlarged for visibility.
export function ventDetail(){
 const {root:group,update:motion}=vent()
 const view=[-.159,.115,1],focusBox=[[-.77,-1.59,-.65],[.77,1.92,.66]]
 const labels=[['PG25 inlet',0,-1.34,.09],['Float',-.125,-.14,.49],['Vent outlet',.246,1.24,.18]]
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
 const add=(g,m,x=0,y=0,z=0)=>{
  const o=new T.Mesh(g,m);o.position.set(x,y,z);group.add(o);return o
 }
 const flat=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
 // Replace the operational cycle's liquid faces and bubble markers with
 // a single moving level that also covers the empty inlet and lower bowl.
 const faces=new Set([0x117e9e,0x167e9d,0x80969b,0x78d4df])
 const markers=[]
 for(const o of group.children){
  const id=o.userData.id
  if(o.geometry.type==='SphereGeometry'&&(id==='inlet'||id==='seat'))markers.push(o)
  if(o.geometry.type==='BufferGeometry'&&faces.has(o.material.color.getHex()))o.visible=false
 }
 const float=group.children.find(o=>o.userData.id==='float'&&o.geometry.type==='SphereGeometry')
 // The chamber widens above the inlet. Keep the meniscus in contact
 // with the brass wall even when it crosses the rounded lower shoulder.
 const profile=[[-1.555,.149],[-1.08,.149],[-1.047,.322],[-.969,.486],[-.858,.576],[-.744,.613],[.789,.613],[.877,.59],[.953,.513],[.989,.473],[1.024,.17]]
 function radius(y){
  for(let i=1;i<profile.length;i++){
   const [a,r]=profile[i-1],[b,s]=profile[i]
   if(y<=b)return r+(s-r)*clamp((y-a)/(b-a),0,1)
  }
  return .17
 }
 // The slightly concave section face leaves the moving float and linkage
 // in front of the liquid. A pale strip catches the light at its edge.
 const cols=32
 function skin(rows,palette,z){
  const g=new T.PlaneGeometry(1,1,cols,rows),pos=g.attributes.position
  const rgb=[],ink=palette.map(c=>new T.Color(c))
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const f=i/cols*(ink.length-1),k=Math.min(ink.length-2,Math.floor(f))
   rgb.push(...ink[k].clone().lerp(ink[k+1],f-k).toArray())
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const m=add(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  m.frustumCulled=false
  pos.setUsage(T.DynamicDrawUsage)
  return (level,amplitude,time,edge=false)=>{
   m.visible=level>profile[0][0]+.001
   if(!m.visible)return
   for(let i=0;i<=cols;i++){
    const u=i/cols*2-1
    const surface=level+amplitude*(.009*Math.sin(6*u+time*4)+.006*Math.cos(9*u-time*3)+.01*u**8)
    for(let j=0;j<=rows;j++){
     const y=edge?surface-.019*j:Math.min(profile[rows-j][0],surface)
     const r=radius(y)
     pos.setXYZ(j*(cols+1)+i,r*u,y,z+(.33*u**10-.04*u*u)*r)
    }
   }
   pos.needsUpdate=true
  }
 }
 const dry=skin(profile.length-1,[0x6e8491,0xabc1c6,0xd3e1df,0xb2c9d1,0x82979f],-.08)
 const wet=skin(profile.length-1,[0x01585e,0x00898e,0x06acaa,0x21c2bd,0x009491,0x006f73],-.055)
 const line=skin(1,[0xabf3e5,0xf2fff9,0xadf9f7],-.032)
 dry(1.024,0,0)
 // A pair of shoulders around the outlet orifice makes the needle's
 // contact with the seat visible on the final frames.
 const seat=new T.MeshPhongMaterial({color:0x33495c})
 for(const d of [-1,1])add(new T.BoxGeometry(.058,.038,.109),seat,.246+d*.082,.863,.136)
 // Show the cut through the cap and passage in a contrasting metal finish.
 // The blue-grey passage is behind the needle and the rising air.
 const bore=add(new T.PlaneGeometry(.196,.518),flat(0x345970),.246,1.107,.144)
 add(new T.PlaneGeometry(.137,.055),bore.material,.246,1.378,.144)
 const anodized=new T.MeshPhongMaterial({color:0x2a4456,side:T.DoubleSide})
 add(new T.LatheGeometry([[.183,1.287],[.196,1.305],[.196,1.346],[.182,1.357],[.163,1.357]].map(p=>new T.Vector2(...p)),44,1.37,2*Math.PI-2.74),anodized,.246,0,.126)
 for(const d of [-1,1]){
  add(new T.BoxGeometry(.051,.061,.026),anodized,.246+d*.164,1.32,.153)
  add(new T.BoxGeometry(.061,.13,.018),anodized,.246+d*.174,1.136,.155)
 }
 const g=chevronGeometry().rotateZ(Math.PI/2)
 const white=flat(0xffffff),blue=flat(0x136e98)
 const feed=Array.from({length:3},()=>add(g,white))
 const exhaust=Array.from({length:5},()=>add(g,blue))
 const air=flat(0xd6f6fb),shine=flat(0xffffff)
 const bulb=new T.SphereGeometry(1,12,10)
 const plumes=Array.from({length:13},()=>[add(bulb,air),add(bulb,shine)])
 const particles=Array.from({length:12},()=>[add(bulb,new T.MeshPhongMaterial({color:0x83d2e0,shininess:28})),add(bulb,shine)])
 function bubble([a,b],x,y,z,size){
  a.visible=b.visible=size>.001
  if(!a.visible)return
  a.position.set(x,y,z);a.scale.setScalar(size)
  b.position.set(x-size*.36,y+size*.42,z+size*.78);b.scale.setScalar(size*.31)
 }
 function update(t){
  const phase=clamp((t-2.4)/2.85,0,1)
  motion(.539+.332*phase)
  markers.forEach(o=>o.visible=false)
  const level=t<2.4?-1.555+1.17*ease(t,0,2.4):float.position.y+.03
  const k=ease(t,.1,.56)*(1-ease(t,4.7,5.25))
  wet(level,k,t);line(level,k,t,true)
  // Close the outlet as the float reaches the top of its stroke.
  const open=1-ease(t,4.45,5.25)
  for(const [i,o] of feed.entries()){
   const f=(t*.97+i/feed.length)%1,y=-1.55+f*.58
   const s=.069*open*ease(f,.08,.2)*(1-ease(f,.79,1))*ease(level-y,0,.115)
   o.visible=s>.001;o.scale.setScalar(s);o.position.set(0,y,.078)
  }
  for(const [i,o] of exhaust.entries()){
   const f=(t*.87+i/exhaust.length)%1,y=.808+1.086*f
   const s=(.041+.056*ease(f,.54,.79))*ease(f,0,.12)*(1-ease(f,.80,1))*open
   o.visible=s>.001;o.scale.setScalar(s);o.material=y<1.39?white:blue;o.position.set(.246,y,.218)
  }
  for(let i=0;i<plumes.length;i++){
   const f=(t*.641+i/plumes.length)%1,y=-1.53+f*(level+1.53)
   const x=(i%4===0?-1:1)*(.044+ease(y,-1.07,-.65)*(i%4===0?.487:.347))+.032*Math.sin(t*6+i*1.9)
   bubble(plumes[i],x,y,.04,(.018+.007*(i%3))*ease(f,0,.12)*(1-ease(f,.84,1))*ease(level,-1.48,-1.03)*open)
  }
  // Displaced air travels up through the open annulus and disperses above
  // the port. Exhaust tapers off before the float finishes seating.
  for(let i=0;i<particles.length;i++){
   const f=(.88*t+i/particles.length)%1
   const x=.246+(.058+.288*ease(f,.57,1))*Math.sin(i*4.1+f)
   const y=.681+f*1.217
   bubble(particles[i],x,y,.186,(.014+.009*(i%3)+.014*ease(f,.54,.83))*ease(f,0,.08)*(1-ease(f,.83,1))*open)
  }
 }
 update(0)
 return {group,view,labels,focusBox,update}
}
