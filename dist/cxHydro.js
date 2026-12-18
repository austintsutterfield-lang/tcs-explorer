import * as T from './three.js'

// A pneumatic FAT segment, with the dial on the retained side of the valve.
// Timing and dial markings are illustrative. No field pressure is derived here.
export function hydro(s) {
  const group=new T.Group(), labels=[], motions=[], materials=new Map()
  const pi=Math.PI, tau=pi*2, V=(...v)=>new T.Vector3(...v)
  const steel=0xa9bdc8, bright=0xdbe5e9, shade=0x728998, ink=0x192c3a, navy=0x233e52,
    mid=0x3b5566, black=0x101f2b, cyan=0x05837f, mint=0x22c3b4, blue=0x247eae,
    orange=0xd16a41, brass=0xc99a57, warn=0xe54928, white=0xf3f8f9, gold=0xeea443
  const view=[.396,.33,1]
  const target=Number.isFinite(s.target)&&s.target>0?s.target:70
  const smooth=v=>{const u=Math.min(1,Math.max(0,v));return u*u*(3-2*u)}
  const pressure=t=>Math.max(0,Math.min(1,typeof s.pressure==='function'?s.pressure(t):smooth(t/3)))
  function mat(c) {
    if(typeof c!=='number')return c
    if(!materials.has(c)){
      const metal=[steel,bright,shade,brass].includes(c)
      materials.set(c,new T.MeshPhongMaterial({color:c,specular:metal?0x93999c:0x303336,shininess:metal?43:27}))
    }
    return materials.get(c)
  }
  function add(g,x,y,z,c,parent=group) {
    const m=new T.Mesh(g,mat(c))
    m.position.set(x,y,z)
    parent.add(m)
    return m
  }
  function frame(x,y,z,parent=group) {
    const f=new T.Group()
    f.position.set(x,y,z); parent.add(f)
    return f
  }
  function block(x,y,z,w,h,d,c,r=0,p=group) {
    const g=new T.BoxGeometry(w,h,d,r?4:1,r?4:1,r?4:1)
    if(r){
      // Chamfer a regular grid by projecting edge vertices onto the fillet.
      r=Math.min(r,w*.45,h*.45,d*.45)
      const half=V(w/2-r,h/2-r,d/2-r), low=half.clone().negate()
      const v=V(), n=V(), {position,normal}=g.attributes
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i)
        for(const a of ['x','y','z'])if(Math.abs(v[a])>.001&&Math.abs(v[a])<half[a]+r*.5)v[a]=Math.sign(v[a])*half[a]
        n.copy(v).sub(v.clamp(low,half)).normalize()
        v.addScaledVector(n,r)
        position.setXYZ(i,v.x,v.y,v.z); normal.setXYZ(i,n.x,n.y,n.z)
      }
    }
    return add(g,x,y,z,c,p)
  }
  function cyl(x,y,z,r,len,c,axis='y',sides=32,p=group,r2=r){
    const g=new T.CylinderGeometry(r2,r,len,sides,1)
    const m=add(sides<10?g.toNonIndexed():g,x,y,z,c,p)
    if(sides<10)m.geometry.computeVertexNormals()
    if(axis==='x')m.rotation.z=-pi/2
    if(axis==='z')m.rotation.x=pi/2
    return m
  }
  function ring(x,y,z,r,thick,c,axis='x',p=group){
    const m=add(new T.TorusGeometry(r,thick,8,48),x,y,z,c,p)
    if(axis==='x') m.rotation.y=pi/2
    if(axis==='y') m.rotation.x=pi/2
    return m
  }
  function hose(pts,r,c,p=group){
    return add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),48,r,12),0,0,0,c,p)
  }
  function ball(x,y,z,r,c,p=group){return add(new T.SphereGeometry(r,14,10),x,y,z,c,p)}
  function graphic(x,y,z,w,h,draw,p=group) {
    if(typeof document==='undefined')return
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=Math.round(canvas.width*h/w)
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    draw(ctx,canvas.width,canvas.height)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    return add(new T.PlaneGeometry(w,h),x,y,z,new T.MeshBasicMaterial({map,transparent:true}),p)
  }
  function plate(x,y,z,w,h,text,bg,fg,p=group) {
    graphic(x,y,z,w,h,(ctx,W,H)=>{
      ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
      ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='bold '+Math.min(H*.73,W*1.55/text.length)+'px Arial, sans-serif'
      ctx.fillText(text,W*.50,H*.535,W*.92)
    },p)
  }
  // A pair of flange faces, gasket and machined bolt circle. Local axis is +X.
  function blind(x,y,z,r,axis=1,parent=group){
    const f=frame(x,y,z,parent)
    if(axis===-1)f.rotation.y=pi
    if(axis===0) f.rotation.z=-pi/2
    const tube=(u,radius,len,c,n=48,end=radius)=>cyl(u*r,0,0,radius*r,len*r,c,'x',n,f,end*r)
    tube(-.45,1,.42,steel,48,1.22)
    tube(0,1.36,.14,ink)
    for(const sign of [-1,1]){
      tube(.204*sign,1.56,.325,steel)
      tube(.188*sign,1.568,.045,bright)
      for(const u of [.059,.348])ring(r*u*sign,0,0,1.54*r,.023*r,bright,'x',f)
    }
    tube(.373,1.037,.022,shade)
    tube(.395,1.009,.023,bright)
    for(let j=0;j<8;j++){
      const a=tau*(j+.5)/8, b=1.282*r*Math.cos(a), c=1.282*r*Math.sin(a)
      for(const side of [-1,1]){
        cyl(.381*r*side,b,c,.175*r,.032*r,mid,'x',16,f)
        cyl(.483*r*side,b,c,.145*r,.181*r,side===1?shade:mid,'x',6,f)
      }
      cyl(.605*r,b,c,.081*r,.07*r,ink,'x',12,f)
    }
  }
  function weld(x,y,z,r,p=group) {
    ring(x,y,z,r,.042*r,shade,'x',p)
    ring(x-.026*r,y,z,r,.024*r,bright,'x',p)
    ring(x+.046*r,y,z,r,.010*r,mid,'x',p)
  }

  // The two dials read independently. The outlet dial falls to zero before
  // the hose separates, but the gauge on the test tee remains at pressure.
  function dial(x,y,z,r,read){
    const f=frame(x,y,z),small=r<.2
    f.rotation.order='YXZ'
    f.rotation.y=Math.atan2(view[0],view[2]);f.rotation.x=-.23
    cyl(0,0,0,r,.49*r,navy,'z',64,f)
    cyl(0,0,.17*r,1.02*r,.21*r,steel,'z',64,f)
    cyl(0,0,.26*r,.946*r,.059*r,ink,'z',64,f)
    cyl(0,0,.29*r,.905*r,.038*r,white,'z',64,f)
    ring(0,0,.243*r,.989*r,.045*r,bright,'z',f)
    const scale=target<=100?100:Math.ceil(target/50)*50
    const angle=n=>(n-.5)*pi*1.5
    graphic(0,0,.32*r,1.81*r,1.81*r,(ctx,W,H)=>{
      ctx.translate(W/2,H/2);ctx.scale(W/2,H/2)
      ctx.beginPath();ctx.arc(0,0,.995,0,tau);ctx.fillStyle='#fdfdf8';ctx.fill()
      ctx.lineCap='round';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.strokeStyle='#102b40';ctx.fillStyle='#102b40'
      for(let i=0;i<=50;i++){
        const a=angle(i/50),major=i%5===0
        const sin=Math.sin(a),cos=-Math.cos(a)
        ctx.beginPath();ctx.moveTo(.949*sin,.949*cos)
        ctx.lineTo((major?.79:.878)*sin,(major?.79:.878)*cos)
        ctx.lineWidth=major?.033:.012;ctx.stroke()
        if(major){
          const value=Math.round(i*scale/50)
          ctx.font='bold '+(value>99?.145:.182)+'px Arial, sans-serif'
          ctx.fillText(value,sin*.625,cos*.625,.326)
        }
      }
      ctx.fillStyle='#143049';ctx.font='bold .185px Arial, sans-serif'
      ctx.fillText('psi',0,.30)
      if(!small){
        ctx.fillStyle='#0b776e';ctx.font='bold .133px Arial, sans-serif'
        ctx.fillText('TEST',0,.608)
      }
    },f)
    const hand=frame(0,0,.353*r,f)
    const shape=new T.Shape()
    shape.moveTo(0,.828*r);shape.lineTo(-.043*r,.126*r)
    shape.lineTo(-.049*r,-.213*r);shape.lineTo(.049*r,-.213*r)
    shape.lineTo(.043*r,.126*r);shape.closePath()
    add(new T.ShapeGeometry(shape),0,0,0,new T.MeshBasicMaterial({color:0xcc3a1a}),hand)
    cyl(0,0,.375*r,.103*r,.061*r,ink,'z',32,f)
    cyl(0,0,.414*r,.047*r,.022*r,bright,'z',32,f)
    motions.push(t=>{hand.rotation.z=-angle(target*read(t)/scale)})
  }

  const y=2.11,z=-.42,r=.177,take=-.585
  const mainStart=-1.12,mainEnd=3.492
  cyl((mainStart+mainEnd)/2,y,z,r,mainEnd-mainStart,steel,'x',52)
  for(const x of [mainStart,mainEnd]){
    const dir=x>0?1:-1
    blind(x,y,z,r,dir);weld(x-dir*.182,y,z,r)
  }
  for(const x of [.903,2.106])weld(x,y,z,r)
  // Welded test stands and rubber-lined saddles.
  for(const x of [-.168,3.13]){
    block(x,.055,z,.337,.102,1.082,navy,.023)
    for(const d of [-1,1]){
      block(x,.024,z+d*.441,.352,.048,.201,ink,.019)
      for(const i of [-1,1])cyl(x+.094*i,.128,z+d*.434,.031,.045,steel,'y',6)
    }
    block(x,.974,z,.134,1.748,.171,mid,.015)
    for(const d of [-1,1])block(x+d*.063,.98,z,.051,1.75,.194,navy,.012)
    block(x,y-.228,z,.204,.134,.611,navy,.012)
    cyl(x,y,z,r+.024,.147,ink,'x')
    cyl(x,y,z,r+.04,.098,shade,'x')
    for(const d of [-1,1]){
      ring(x+.048*d,y,z,r+.036,.008,bright)
      cyl(x,y-.201,z+d*.252,.025,.288,steel)
      cyl(x,y-.107,z+d*.252,.038,.049,steel,'y',6)
    }
  }
  // Retain the branch pitch, offset and blue shutoff trim from the Explorer.
  const dropZ=1.02,dropR=.083
  for(let i=0;i<3;i++){
    const x=.354+1.2*i,end=.761,elbow=.247
    cyl(x,y,z+.176,.119,.103,shade,'z')
    cyl(x,y,z+.244,.099,.086,steel,'z',32,group,dropR)
    const curve=new T.CurvePath()
    curve.add(new T.LineCurve3(V(x,y,z+.232),V(x,y,dropZ-elbow)))
    curve.add(new T.QuadraticBezierCurve3(V(x,y,dropZ-elbow),V(x,y,dropZ),V(x,y-elbow,dropZ)))
    curve.add(new T.LineCurve3(V(x,y-elbow,dropZ),V(x,end,dropZ)))
    add(new T.TubeGeometry(curve,48,dropR,24),0,0,0,steel)
    for(const offset of [-.041,.041])ring(x,y,dropZ-.48+offset,.091,.008,bright,'z')
    cyl(x,y,dropZ-.48,.093,.082,mid,'z')
    const vy=1.43
    for(const off of [-.248,.248]){
      cyl(x,vy+off,dropZ,.105,.078,shade)
      for(const i of [-1,1])ring(x,vy+off+i*.037,dropZ,.103,.007,bright,'y')
      block(x+.104,vy+off,dropZ,.042,.089,.094,steel,.008)
    }
    cyl(x,vy,dropZ,.113,.273,steel)
    cyl(x,vy,dropZ,.128,.105,mid)
    for(const d of [-1,1])cyl(x,vy+d*.109,dropZ,.122,.028,blue)
    cyl(x,vy,dropZ+.163,.058,.149,shade,'z')
    block(x,vy,dropZ+.258,.272,.23,.148,ink,.023)
    block(x,vy,dropZ+.336,.245,.198,.019,blue,.014)
    cyl(x,vy,dropZ+.354,.078,.029,black,'z')
    block(x,vy,dropZ+.371,.032,.117,.014,mint,.006)
    ring(x,1.02,dropZ,.084,.006,shade,'y')
    blind(x,end,dropZ,.117,0)
    cyl(x,end+.093,dropZ,.084,.12,steel)
    cyl(x,.96,dropZ,.09,.085,blue)
  }

  // Separate test-side gauge and compressed-air inlet.
  cyl(take,y+.296,z,.048,.382,steel)
  cyl(take,y+.203,z,.085,.077,shade,'y',8)
  cyl(take,y+.359,z,.077,.134,brass,'y',6)
  cyl(take,y+.442,z,.073,.086,mid,'y',8)
  const gaugeY=y+.849
  dial(take,gaugeY,z,.443,pressure)

  // Air compressor skid. The horizontal receiver sits on a wheeled frame.
  const cx=-2.37,cy=.523,cz=.438,teal=0x087d81
  cyl(cx,cy,cz,.324,1.147,teal,'x',56)
  for(const sign of [-1,1]){
    ball(cx+sign*.568,cy,cz,.326,teal).scale.x=.636
    ring(cx+sign*.559,cy,cz,.326,.012,navy)
    ring(cx+sign*.515,cy,cz,.324,.008,cyan)
    block(cx+sign*.489,.247,cz,.211,.235,.388,mid,.034)
  }
  cyl(cx-.519,.185,cz,.041,.93,mid,'z')
  for(const sign of [-1,1]){
    const dz=cz+sign*.417
    cyl(cx-.52,.185,dz,.18,.119,black,'z',40)
    cyl(cx-.52,.185,dz,.108,.137,shade,'z')
    cyl(cx-.52,.185,dz,.065,.154,navy,'z',6)
    cyl(cx-.52,.185,dz,.028,.169,steel,'z',8)
    ring(cx-.52,.185,dz,.146,.034,ink,'z')
    block(cx+.505,.117,cz+sign*.211,.088,.189,.072,navy,.014)
    cyl(cx+.505,.038,cz+sign*.211,.079,.073,black)
  }
  block(cx,cy,cz+.32,.865,.196,.043,navy,.026)
  plate(cx,cy,cz+.346,.782,.142,'AIR','#223d50','#ffffff')
  block(cx,.854,cz,1.19,.073,.465,shade,.027)
  // Fan shroud, connecting tube and cooling fins on the pump head.
  const engine=cx-.195
  block(engine,1.053,cz,.728,.352,.436,navy,.069)
  cyl(engine-.09,1.064,cz+.233,.177,.088,mid,'z')
  cyl(engine-.09,1.064,cz+.275,.147,.028,ink,'z')
  for(const rad of [.04,.072,.103,.134])ring(engine-.09,1.064,cz+.294,rad,.007,shade,'z')
  for(let i=0;i<4;i++)block(engine-.09,1.064,cz+.305,.014,.278,.011,shade).rotation.z=i*pi/4
  for(let i=0;i<4;i++)block(engine+.134,1.001+i*.047,cz+.225,.157,.023,.017,black,.004)
  const head=cx+.321
  cyl(head,1.03,cz,.139,.28,ink)
  for(let i=0;i<6;i++)cyl(head,.953+i*.042,cz,.164,.022,steel,'y',12)
  block(head,1.197,cz,.311,.07,.293,shade,.022)
  for(const dx of [-1,1])for(const dz of [-1,1])cyl(head+dx*.098,1.244,cz+dz*.085,.022,.027,steel,'y',6)
  hose([[head+.09,1.165,cz],[head+.274,1.158,cz],[head+.327,.971,cz],[head+.262,.824,cz],[head+.19,.798,cz]],.027,brass)
  hose([[cx-.584,.923,cz-.19],[cx-.737,1.278,cz-.19],[cx-.391,1.361,cz-.19],[cx+.118,1.342,cz-.19],[cx+.227,1.05,cz-.19]],.03,mid)
  cyl(cx-.29,1.358,cz-.19,.054,.429,ink,'x')

  // Outlet regulator, source isolation and pressure indicator on the hose side.
  const az=cz+.434,ay=1.073,ax=cx+.39
  cyl(ax,.857,az,.045,.336,brass)
  cyl(ax,.701,az-.091,.045,.232,brass,'z')
  cyl(ax,ay-.132,az,.083,.216,mid)
  cyl(ax,ay+.046,az,.09,.139,ink,'y',16)
  cyl(ax,ay+.123,az,.088,.027,orange)
  cyl(ax-.34,ay,az,.047,.725,brass,'x')
  const inlet=cx-.221
  cyl(inlet,ay,az,.064,.141,steel,'x',6)
  cyl(inlet,ay+.069,az,.033,.095,brass)
  const source=frame(inlet,ay+.116,az)
  block(.042,0,0,.243,.041,.061,orange,.013,source)
  const meter=cx-.413
  cyl(meter,ay+.05,az,.035,.151,brass)
  cyl(meter,ay,az,.059,.265,brass,'x',6)
  const hosePressure=t=>pressure(t)*(1-smooth((t-3.5)/1.0))
  dial(meter,ay+.221,az,.164,hosePressure)
  cyl(cx-.626,ay,az,.062,.142,shade,'x')
  cyl(cx-.706,ay,az,.054,.107,navy,'x')
  // The hose coupling is physically outside the test valve.
  const port=.408,seat=-1.355
  cyl(take,y,z+.503,.052,.66,brass,'z')
  cyl(take,y,z+.202,.083,.092,shade,'z',8)
  cyl(take,y,z+.658,.073,.089,brass,'z',6)
  ball(take,y,port,.086,brass)
  cyl(take-.318,y,port,.064,.694,brass,'x')
  const vx=-.944
  cyl(vx,y,port,.101,.232,brass,'x')
  for(const sign of [-1,1])cyl(vx+.135*sign,y,port,.092,.099,shade,'x',6)
  cyl(vx,y+.121,port,.044,.115,mid)
  const lever=frame(vx,y+.187,port)
  cyl(0,.018,0,.053,.063,steel,'y',6,lever)
  block(-.121,0,0,.312,.044,.058,steel,.011,lever)
  block(-.239,0,0,.237,.053,.077,blue,.018,lever)
  cyl(seat+.108,y,port,.076,.196,steel,'x',6)
  cyl(seat+.013,y,port,.041,.137,brass,'x')
  for(const x of [seat+.018,seat-.038])cyl(x,y,port,.054,.03,brass,'x')
  cyl(seat-.055,y,port,.03,.005,ink,'x')

  const end=frame(seat,y,port)
  cyl(-.106,0,0,.086,.208,navy,'x',32,end)
  cyl(-.06,0,0,.093,.127,bright,'x',32,end)
  for(let i=0;i<5;i++)ring(-.02-.019*i,0,0,.092,.005,shade,'x',end)
  cyl(-.199,0,0,.066,.129,brass,'x',6,end)
  cyl(-.29,0,0,.062,.116,ink,'x',24,end)
  for(let i=0;i<4;i++)ring(-.262-.024*i,0,0,.059,.007,mid,'x',end)
  cyl(0,0,0,.052,.006,black,'x',24,end)
  const hoseStart=V(cx-.735,ay,az)
  // Two tangent quarter arcs roll out of the regulator. The last span
  // follows the axis of the moving quick-connect at its strain relief.
  const line=new T.CurvePath(),bend=V(),top=V(),tail=V()
  const lower=new T.CubicBezierCurve3(hoseStart,V(),V(),bend)
  const upper=new T.CubicBezierCurve3(bend,V(),V(),top)
  const lead=new T.CubicBezierCurve3(top,V(),V(),tail)
  line.add(lower);line.add(upper);line.add(lead)
  function route(u,sag,slack){
    const k=.55228475,rx=.57,dx=rx+slack
    top.set(hoseStart.x-slack*.68,2.245+.15*u-.31*sag,.50+.504*sag)
    bend.lerpVectors(hoseStart,top,.5);bend.x=hoseStart.x-dx
    lower.v1.copy(hoseStart);lower.v1.x-=dx*k
    lower.v2.lerpVectors(bend,hoseStart,k);lower.v2.x=bend.x
    upper.v1.lerpVectors(bend,top,k);upper.v1.x=bend.x
    upper.v2.copy(top);upper.v2.x-=(top.x-bend.x)*k
    tail.set(-.326,0,0).applyQuaternion(end.quaternion).add(end.position)
    const reach=(tail.x-top.x)*.36
    lead.v1.copy(top);lead.v1.x+=reach
    lead.v2.set(-reach,0,0).applyQuaternion(end.quaternion).add(tail)
    for(const c of line.curves)c.updateArcLengths()
    line.updateArcLengths()
  }
  route(0,0,0)
  const freeLength=line.getLength()
  const geometry=new T.TubeGeometry(line,50,.046,14)
  add(geometry,0,0,0,0xf5ad2e)
  const point=V(),normal=V(),radial=V(),sweepBounds=new T.Box3()
  let last=-1
  motions.push(t=>{
    lever.rotation.y=pi*.5*smooth((t-3)/.5)
    source.rotation.y=-pi*.5*smooth((t-3)/.5)
    const u=smooth((t-5)/1)
    if(u===last)return
    last=u
    // Withdraw axially, then let the hose settle forward in a relaxed arc.
    const sag=smooth((u-.29)/.71)
    end.position.set(seat-.615*u,y-.24*sag,port+.661*sag)
    end.rotation.z=-.37*sag
    // Widen the loop to take up slack without stretching the hose.
    let slack=.35*u
    for(let i=0;i<5;i++){
      route(u,sag,slack)
      const error=freeLength-line.getLength()
      if(Math.abs(error)<.0001)break
      slack+=error*.6
    }
    const frenet=line.computeFrenetFrames(50,false)
    const {position,normal:attr}=geometry.attributes
    for(let i=0;i<=50;i++){
      line.getPointAt(i/50,point)
      for(let j=0;j<=14;j++){
        const a=j*tau/14,k=i*15+j
        normal.copy(frenet.normals[i]).multiplyScalar(-Math.cos(a)).addScaledVector(frenet.binormals[i],Math.sin(a))
        radial.copy(point).addScaledVector(normal,.046)
        position.setXYZ(k,radial.x,radial.y,radial.z)
        attr.setXYZ(k,normal.x,normal.y,normal.z)
      }
    }
    position.needsUpdate=attr.needsUpdate=true
    geometry.computeBoundingSphere()
    if(!geometry.boundingBox)geometry.boundingBox=new T.Box3()
    sweepBounds.union(geometry.boundingBox.setFromBufferAttribute(position))
    geometry.boundingBox.copy(sweepBounds)
  })

  labels.push(['Air compressor',cx-.54,.62,cz+.176],['Test gauge',take+.345,gaugeY+.27,z],['Branch blind',2.754,.789,dropZ+.147])
  function update(t){for(const animate of motions)animate(t)}
  // Fit the full hose sweep before the camera frames the first moment.
  for(const t of [5.36,5.68,6,0])motions.at(-1)(t)
  update(0)
  return {group,view,labels,update}
}
