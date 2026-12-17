import * as T from './three.js'

// The rig is drawn as a recirculating trolley. For the skid close-ups a short
// jumper replaces the remote manifold so neither hose ends in empty space.
export function skid(s) {
  const group = new T.Group(), labels = [], ticks = []
  const network = s.step === 4 || s.step === 8, rinse = s.step === 6
  const dirty = s.fault && s.step === 8, restricted = s.fault && s.step === 4
  const loaded = s.filter === 'loaded', branch = Number(s.branch) || 0
  const flow = Math.max(0, Number(s.rate ?? (branch ? 230 : 800)))
  const speed = flow > 0 ? .24 + .53 * Math.sqrt(flow / 800) : 0
  const V = (...p) => new T.Vector3(...p), up = V(0,1,0)
  const view=network?[2.04,5.54,8.2]:rinse?[2.46,2.8,8.8]:[4.11,3.29,8.3]
  const eye = V(...view).normalize()
  const pi = Math.PI, tau = 2*pi, sin = Math.sin, cos = Math.cos
  const ink=0x182f42, navy=0x25465f, graphite=0x3e5668, steel=0x9faeb8, silver=0xc6d3dc
  const pearl=0xe2eaed, white=0xf9fcff, rubber=0x15242e, brass=0xc39255, gold=0xf0ae3c
  const sea=0x008c88, aqua=0x54e3da, blue=0x087fc3, warm=0xde7337, red=0xd8462e
  const grey=0x82919e
  const mats = new Map(), baseGeos = new Map()
  const base = (key,make) => {
    if(!baseGeos.has(key)) baseGeos.set(key,make())
    return baseGeos.get(key)
  }
  function mat(c) {
    if(typeof c !== 'number') return c
    if(!mats.has(c)){
      const metal = [steel,silver,pearl,brass].includes(c)
      mats.set(c, new T.MeshPhongMaterial({color:c,shininess:metal ? 44 : 21,
        specular:metal ? 0x929ba3 : 0x354453}))
    }
    return mats.get(c)
  }
  function mesh(geo,p,c) {
    const m = new T.Mesh(geo,mat(c))
    m.position.set(...p)
    group.add(m)
    return m
  }
  function box(x,y,z,w,h,d,c) {
    const m=mesh(base('box',()=>new T.BoxGeometry()),[x,y,z],c)
    m.scale.set(w,h,d)
    return m
  }
  function tube(a,b,r,c,n=24,r2=r){
    const v=V(...b).sub(V(...a)), len=v.length()
    const g=base('tube'+n+'/'+r2/r,()=>new T.CylinderGeometry(r2/r,1,1,n))
    const m=mesh(g,V(...a).addScaledVector(v,.5).toArray(),c)
    m.scale.set(r,len,r)
    m.quaternion.setFromUnitVectors(up,v.normalize())
    return m
  }
  const Y=(x,y,z,r,h,c,n,r2)=>tube([x,y-h/2,z],[x,y+h/2,z],r,c,n,r2)
  const X=(x,y,z,r,h,c,n,r2)=>tube([x-h/2,y,z],[x+h/2,y,z],r,c,n,r2)
  const Z=(x,y,z,r,h,c,n,r2)=>tube([x,y,z-h/2],[x,y,z+h/2],r,c,n,r2)
  function dome(x,y,z,r,h,c,d=r){
    const m=mesh(base('dome',()=>new T.SphereGeometry(1,network?22:36,14)),[x,y,z],c)
    m.scale.set(r,h,d)
    return m
  }
  function ring(x,y,z,r,th,c,axis='y'){
    const m=mesh(base('ring'+th/r,()=>new T.TorusGeometry(1,th/r,8,network?18:36)),[x,y,z],c)
    m.scale.setScalar(r)
    if(axis==='y')m.rotation.x=pi/2
    if(axis==='x')m.rotation.y=pi/2
    return m
  }
  function path(points,rad) {
    const p=points.map(q=>V(...q)), chain=new T.CurvePath()
    let last=p[0]
    for(let i=1;i<p.length-1;i++){
      const a=p[i-1].clone().sub(p[i]),b=p[i+1].clone().sub(p[i])
      const r=Math.min(rad,a.length()*.465,b.length()*.465)
      const left=p[i].clone().addScaledVector(a.normalize(),r)
      const right=p[i].clone().addScaledVector(b.normalize(),r)
      chain.add(new T.LineCurve3(last,left))
      chain.add(new T.QuadraticBezierCurve3(left,p[i],right))
      last=right
    }
    chain.add(new T.LineCurve3(last,p.at(-1)))
    return chain
  }

  // Arrows are wrapped onto the actual hose surface. Their travel direction
  // follows the point order, including through the jumper bends and elbows.
  function jacket(color,len,r,v,spacing) {
    if(!v) return mat(color)
    const w=128,h=64, data = new Uint8Array(w*h*4)
    const mark = new T.Color(0xf8ffff), bg=new T.Color(color), work=new T.Color()
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const y=Math.abs(((j/32+.5)%1)-.5)*2
      const dist=Math.abs(i/w-.584+y*.209)
      const a=T.MathUtils.clamp((.069-dist)*120,0,1)*T.MathUtils.clamp((.803-y)*15,0,1)
      work.copy(bg).lerp(mark,a).convertLinearToSRGB()
      const k=(j*w+i)*4
      data[k]=work.r*255;data[k+1]=work.g*255;data[k+2]=work.b*255;data[k+3]=255
    }
    const tex = new T.DataTexture(data,w,h,T.RGBAFormat)
    tex.colorSpace=T.SRGBColorSpace
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true;tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.repeat.x=len/spacing;tex.needsUpdate=true
    ticks.push(t=>{tex.offset.x=-((t*v/spacing)%1)})
    return new T.MeshPhongMaterial({map:tex,specular:0x25333d,shininess:26})
  }
  function pipe(points,r,c,rad=.13,v=0,spacing=.49,smooth=false){
    const curve=smooth?new T.CatmullRomCurve3(points.map(q=>V(...q))):path(points,rad)
    const len=curve.getLength()
    const geo=new T.TubeGeometry(curve,points.length===2?1:Math.max(18,Math.ceil(len/r*1.35)),r,network?16:24,false)
    // Align the two chevron strips with the default sight line. Unwrap
    // changes in the Frenet frame to keep the texture smooth through bends.
    if(v) {
      let shift=0
      const stride=geo.parameters.radialSegments+1,uv=geo.attributes.uv
      for(let i=0;i<geo.normals.length;i++){
        const a=Math.atan2(eye.dot(geo.binormals[i]),-eye.dot(geo.normals[i]))/tau
        shift=a-Math.round(a-shift)
        for(let j=0;j<stride;j++)uv.setY(i*stride+j,j/(stride-1)-shift)
      }
    }
    return mesh(geo,[0,0,0],jacket(c,len,r,v,spacing))
  }
  function label(txt,x,y,z,w,h,bg,fg) {
    if(typeof document==='undefined')return
    const canvas=document.createElement('canvas')
    canvas.width=256;canvas.height=Math.round(256*h/w)
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.font='bold '+Math.floor(canvas.height*.68)+'px Arial, sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg
    ctx.fillText(txt,128,canvas.height*.53,238)
    const tex=new T.CanvasTexture(canvas)
    tex.colorSpace=T.SRGBColorSpace
    mesh(new T.PlaneGeometry(w,h),[x,y,z],new T.MeshBasicMaterial({map:tex}))
  }
  function coupling(x,y,z,r,c,axis='x') {
    const make = axis==='x'?X:Y
    for(const [a,w,scale,col] of [[-.64,.54,1.11,steel],[.64,.54,1.11,steel],[0,.85,1.26,silver],[0,.28,1.29,c]]){
      make(x+(axis==='x'?a*r:0),y+(axis==='x'?0:a*r),z,r*scale,w*r,col)
    }
  }
  function gauge(x,y,z,r,high=false) {
    Y(x,y-r*1.31,z,r*.18,r*.85,brass,6)
    Z(x,y,z,r,.067,ink,36)
    Z(x,y,z+.037,r*.89,.016,white,36)
    ring(x,y,z+.048,r*.93,.007,steel,'z')
    for(let j=0;j<=20;j++){
      const a=-2.24+4.48*j/20
      const tick=box(x+sin(a)*r*.708,y+cos(a)*r*.708,z+.048,r*.05,(j%5?.11:.23)*r,.005,j>15?red:ink)
      tick.rotation.z=-a
    }
    const angle=high?1.67:-.52
    tube([x,y,z+.052],[x+r*.63*sin(angle),y+r*.63*cos(angle),z+.052],r*.047,red,8)
    Z(x,y,z+.054,.012,.012,ink,12)
  }

  // Welded base, forklift pockets and vibration mounts.
  for(const z of [-.79,.79]){
    box(0,.151,z,3.28,.175,.12,ink)
    box(0,.239,z,3.29,.015,.141,steel)
    for(const x of [-1.43,1.43]){
      Y(x,.043,z,.106,.086,rubber)
      Y(x,.084,z,.115,.022,steel)
      box(x,.151,z,.22,.155,.128,navy)
      for(const dx of [-.068,.068]) Z(x+dx,.154,z+.068,.02,.017,silver,6)
    }
    for(const x of [-.72,.72]){
      box(x,.151,z,.308,.133,.128,graphite)
      box(x,.151,z,.262,.097,.132,rubber)
    }
  }
  for(const x of [-1.58,-.4,.57,1.58])box(x,.15,0,.12,.17,1.51,navy)
  box(0,.235,0,3.235,.033,1.58,steel)
  for(let i=0;i<18;i++)box(-1.53+i*.18,.253,0,.005,.004,1.55,graphite)
  label('FLUSH  /  01',0,.154,.852,.67,.126,'#203c52','#fbfdff')

  // Vertical reservoir with a level glass and a cutaway during rinsing.
  const tx=-.991,tz=-.214,tr=.535
  for(let i=0;i<4;i++) {
    const x=tx+.367*sin(pi/4+i*pi/2),z=tz+.367*cos(pi/4+i*pi/2)
    Y(x,.331,z,.053,.159,graphite)
    Y(x,.272,z,.085,.039,steel)
  }
  dome(tx,.477,tz,tr,.118,silver)
  if(!rinse) Y(tx,1.15,tz,tr,1.36,silver,56)
  else {
    const arc=new T.CylinderGeometry(tr,tr,1.36,48,1,true,1.43,3.76)
    mesh(arc,[tx,1.15,tz],new T.MeshPhongMaterial({color:silver,side:T.DoubleSide,shininess:38}))
    for(const a of [1.43,5.19]){
      Y(tx+tr*sin(a),1.152,tz+tr*cos(a),.013,1.32,steel)
    }
    const water=new T.MeshPhongMaterial({color:0x23afcf,shininess:34})
    const tank=Y(tx,.98,tz,tr-.016,1,water,48)
    const film=Y(tx,1.48,tz,tr-.014,.028,0x8bd9e1,48)
    const murk=new T.Color(0xde8927), clean=new T.Color(0x16b6dc)
    const beads=[]
    for(let i=0;i<54;i++){
      const m=dome(0,0,0,.011+i%4*.004,.014,0xf4c35a)
      beads.push(m)
    }
    ticks.push(t=>{
      const stage=(t%10)/10
      const level=.96+.065*Math.sin(t*1.2)
      const residual=s.fault?.86-.24*stage:Math.exp(-4.5*stage)
      water.color.copy(clean).lerp(murk,residual)
      tank.scale.y=level;tank.position.y=.48+level/2
      film.position.y=.48+level
      for(let i=0;i<beads.length;i++){
        const a=(i*1.871+t*(.57+(i%3)*.24))%tau
        const m=beads[i]
        m.visible=i<beads.length*residual
        m.position.set(tx+.523*sin(a),.513+((i*.447+t*.196)%1)*(level-.06),tz+.523*cos(a))
      }
    })
  }
  for(const [y,w,c] of [[.478,.086,navy],[.535,.021,pearl],[1.806,.061,steel],[1.858,.042,navy]]){
    Y(tx,y,tz,.552,w,c,52)
  }
  dome(tx,1.863,tz,tr,.132,silver)
  Y(tx,1.998,tz,.245,.058,graphite,40)
  Y(tx,2.037,tz,.267,.04,ink,40)
  Y(tx,2.06,tz,.245,.018,sea,40)
  for(let i=0;i<10;i++)Y(tx+sin(i*tau/10)*.223,2.074,tz+cos(i*tau/10)*.223,.013,.017,pearl,6)
  pipe([[tx-.102,2.05,tz],[tx-.102,2.146,tz],[tx+.102,2.146,tz],[tx+.102,2.05,tz]],.019,navy,.035)
  if(!rinse){
    for(const y of [.65,1.619]) {
      Z(tx+.317,y,.231,.048,.177,steel)
      Y(tx+.317,y,.322,.045,.082,navy)
    }
    Y(tx+.317,1.138,.322,.027,.91,pearl)
    Y(tx+.317,1.013,.322,.028,.66,0x27bbd0)
    for(let i=0;i<11;i++)Y(tx+.317,.728+.08*i,.322,.03,.008,navy)
    box(tx,1.443,.323,.457,.173,.043,navy)
    label('T–01',tx,1.444,.346,.43,.163,'#203c52','#f8fcff')
    for(const y of [.707,1.716])ring(tx,y,tz,tr,.011,steel)
  } else {
    box(tx-.873,.075,.09,.383,.15,1.521,navy)
    box(tx-.873,.156,.09,.39,.032,1.528,silver)
    Y(tx-.87,.233,-.45,.108,.135,ink)
    Y(tx-.87,.285,-.45,.095,.048,steel)
    Y(tx-.91,.233,.66,.108,.135,ink)
    Y(tx-.91,.285,.66,.095,.048,steel)
    pipe([[tx-.87,.27,-.45],[tx-.87,1.56,-.45],[tx-.472,1.56,-.45]],.059,blue,.16,.62,.35)
    coupling(tx-.87,.74,-.45,.059,blue,'y')
    pipe([[tx-.41,.671,-.04],[tx-.91,.671,-.04],[tx-.91,.671,.66],[tx-.91,.25,.66]],.056,s.fault?red:warm,.16,.5,.35)
    coupling(tx-.744,.671,-.04,.056,warm)
  }

  // Rigid suction, horizontal end-suction pump, drive and discharge.
  const px=.128
  box(px,.294,-.024,.647,.075,1.05,ink)
  for(const x of [px-.141,px+.141])box(x,.383,-.072,.082,.151,.661,navy)
  Z(px,.573,-.088,.205,.642,navy)
  for(let i=0;i<20;i++){
    const a=i*tau/20
    box(px+.207*sin(a),.573+.207*cos(a),-.123,.019,.047,.455,graphite).rotation.z=-a
  }
  Z(px,.573,-.413,.225,.13,navy)
  Z(px,.573,-.482,.187,.017,ink)
  Z(px,.573,.211,.223,.062,steel)
  Z(px,.573,.296,.144,.137,graphite)
  box(px,.802,-.119,.212,.123,.242,ink)
  box(px,.874,-.119,.228,.029,.254,steel)
  Z(px,.573,.421,.221,.206,sea,40)
  Z(px,.573,.529,.23,.028,ink,40)
  Z(px,.573,.558,.208,.035,sea,40)
  Z(px,.573,.608,.157,.066,sea,40,.103)
  for(let i=0;i<8;i++)Z(px+.183*sin(i*pi/4),.573+.183*cos(i*pi/4),.584,.015,.023,silver,6)
  pipe([[tx+.104,.589,.19],[tx+.104,.574,.705],[px,.574,.705],[px,.574,.573]],.066,navy,.112,speed*.52,.31)
  coupling(-.427,.574,.705,.066,sea)
  pipe([[px,.65,.422],[px,1.089,.422],[1.57,1.089,.422]],.066,blue,.165,speed,.392)
  coupling(px,.867,.422,.066,blue,'y')
  coupling(.514,1.089,.422,.066,blue)
  gauge(.753,1.288,.422,.119)
  for(const [x,z] of [[1.488,.422],[1.488,-.417]]){
    box(x,.661,z,.052,.807,.052,graphite)
    box(x,.274,z,.158,.039,.127,navy)
  }

  // Return filter is before the reservoir. A window shows loaded media.
  const fx=1.043, fz=-.417
  const medium=loaded?0xb36d30:0xffefc9
  Y(fx,.354,fz,.146,.2,navy)
  Y(fx,.913,fz,.273,.978,steel,40)
  Y(fx,.464,fz,.29,.069,ink,40)
  for(let i=-5;i<=5;i++) {
    const a=i*.109
    const stripe=box(fx+.275*sin(a),.972,fz+.275*cos(a),.031,.689,.016,i%2?medium:loaded?0x7a4726:0xd0b484)
    stripe.rotation.y=a
  }
  for(const y of [.596,1.339])Y(fx,y,fz,.285,.036,navy,40)
  Y(fx,1.449,fz,.315,.084,graphite,40)
  Y(fx,1.493,fz,.308,.037,silver,40)
  dome(fx,1.514,fz,.285,.106,sea)
  for(let i=0;i<8;i++)Y(fx+.286*sin(i*pi/4),1.536,fz+.286*cos(i*pi/4),.021,.05,ink,6)
  gauge(fx,1.798,fz,.126,loaded)
  pipe([[1.583,1.089,fz],[fx+.196,1.089,fz]],.067,warm,.1,speed,.338)
  pipe([[fx-.188,.585,fz],[.535,.585,fz],[.535,1.59,fz],[tx+.388,1.59,fz]],.057,graphite,.141,speed*.68,.37)
  coupling(.535,1.077,fz,.057,sea,'y')
  coupling(-.116,1.59,fz,.057,sea)
  // A sample valve diverts a small volume upstream of filtration.
  pipe([[1.377,1.089,fz],[1.377,.815,fz],[1.377,.815,.67],[1.377,.696,.67]],.022,brass,.062)
  coupling(1.377,.956,fz,.026,navy,'y')
  Y(1.377,.764,.67,.042,.089,brass,6)
  X(1.377,.847,.67,.019,.188,s.sample?sea:gold)
  Y(1.377,.81,.67,.022,.062,steel)
  if(s.sample||dirty||s.step===8){
    Y(1.377,.445,.67,.103,.244,pearl)
    Y(1.377,.422,.67,.105,.167,dirty?0xa95824:0x32b3d0)
    Y(1.377,.591,.67,.103,.055,pearl,24,.051)
    Y(1.377,.641,.67,.056,.046,ink)
    box(1.377,.287,.67,.255,.068,.256,navy)
    if(s.sample)Y(1.377,.682,.67,.013,.036,dirty?0xc28a4c:0x37bdda)
  }
  // Injection reservoir and metering head, distinct from the primary pump.
  if(!rinse) {
    const dx=-1.297,dz=.587
    Y(dx,.304,dz,.183,.1,navy)
    Y(dx,.553,dz,.162,.417,pearl)
    Y(dx,.497,dz,.164,.273,s.dosing?gold:0x81b5bf)
    Y(dx,.78,dz,.183,.058,ink)
    Y(dx,.832,dz,.082,.068,steel)
    box(dx,.925,dz,.243,.156,.223,navy)
    box(dx,.925,dz+.114,.158,.079,.023,s.dosing?gold:sea)
    Z(dx-.081,1.635,.128,.043,.064,brass,6)
    pipe([[dx,.95,dz],[dx-.094,1.051,dz],[dx-.19,1.433,.337],[dx-.152,1.631,.154],[dx-.081,1.635,.129]],.022,s.dosing?gold:graphite,.1,s.dosing?.4:0,.202,true)
  }
  // Supply travels out of the pump and the return flows back into the filter.
  for(const [z,c] of [[.422,blue],[fz,warm]]) coupling(1.566,1.089,z,.074,c)
  if(!network){
    pipe([[1.616,1.089,.422],[1.821,1.1,.419],[2.026,1.03,.226],[2.071,.986,-.035],[1.964,1.016,-.291],[1.797,1.079,-.397],[1.616,1.089,fz]],.071,ink,.08,speed,.375,true)
    labels.push(rinse ? [s.fault?'Retained solution':'Rinse water',tx,1.26,.268]:['Reservoir',tx,1.943,tz])
    labels.push([loaded?'Loaded filter':'Return filter',fx,1.507,-.126])
    labels.push(rinse ? ['Rinse outlet',tx-.91,.347,.529]:s.dosing?['Metering pump',-1.297,.925,.71]:s.sample?['Sample port',1.377,.694,.67]:['Flush pump',px,.56,.578])
  }

  if (network) {
    const y=1.353, z=.863, start=2.44
    const bx=i=>2.897+.754*(i-1), end=bx(8)+.56
    const active=i=>!branch||i===branch
    const weight=i=>active(i)?(restricted&&i===8?.25:1):0
    const sum=Array.from({length:8},(_,i)=>weight(i+1)).reduce((a,b)=>a+b,0)
    // The apparent speed is scaled for visibility. A header interval carries
    // only the flow to its downstream open jumpers. Capped ends have no flow.
    const inlet=[[1.616,1.089,.422],[1.839,.94,.519],[2.052,.85,.664],[2.241,1.186,.807],[start,y,z]]
    pipe(inlet,.079,navy,.1,speed,.431,true)
    pipe(inlet.map(([x,y,z])=>[x,y,-z]).reverse(),.079,navy,.1,speed,.431,true)
    for(const side of [1,-1]){
      const color=side>0?blue:warm
      const pz=side*z
      coupling(start,y,pz,.096,color)
      for(let i=1;i<=8;i++) {
        const portion=Array.from({length:9-i},(_,k)=>weight(k+i)).reduce((a,b)=>a+b,0)/sum
        const points=[[i===1?start:bx(i-1),y,pz],[bx(i),y,pz]]
        pipe(side===1?points:points.reverse(),.098,portion>0?color:grey,.1,speed*Math.sqrt(portion),.484)
      }
      const stale=restricted||dirty
      X((end+bx(8))/2,y,pz,.098,end-bx(8),stale?0xa86034:graphite)
      X(end-.018,y,pz,.136,.073,steel)
      X(end+.027,y,pz,.142,.024,ink)
      X(end+.059,y,pz,.139,.034,silver)
      for(let n=0;n<8;n++)X(end+.085,y+.116*cos(n*pi/4),pz+.116*sin(n*pi/4),.015,.03,graphite,6)
      if(stale)for(let i=0;i<12;i++){
        const a=i*1.892
        dome(bx(8)+.11+(i%6)*.063,y+.097*cos(a),pz+.097*sin(a),.023,.019,i%2?gold:0x73401e)
      }
    }
    for(const x of [bx(1)-.24,bx(4)+.365,bx(8)+.313]) {
      box(x,y-.162,0,.13,.112,z*2+.364,navy)
      for(const pz of [-z,z]){
        box(x,.612,pz,.089,1.152,.089,steel)
        box(x,.608,pz+.046,.038,1.063,.004,grey)
        box(x,.038,pz,.332,.076,.281,navy)
        for(const dx of [-.114,.114])Y(x+dx,.084,pz,.021,.023,silver,6)
        ring(x,y,pz,.118,.012,steel,'x')
        for(const d of [-.113,.113])Y(x,y-.11,pz+d,.011,.237,steel)
      }
    }
    for(let i=1;i<=8;i++){
      const x=bx(i), open=active(i), bad=restricted&&i===8
      const run=flow*weight(i)/sum
      const v=run>0?.56*Math.sqrt(run/100):0
      const color=bad?red:open?sea:grey
      // A jumper bridges each branch independently, so no animated particle
      // crosses a shutoff in sequential mode.
      const line=[[x,y,z],[x,2.229,z],[x,2.229,-z],[x,y,-z]]
      pipe(line,.063,color,.313,v,.394)
      for(const sign of [1,-1]){
        const pz=sign*z, side=sign>0?blue:warm
        if(bad||!open)Y(x,y,pz,.099,.021,bad?red:grey)
        Y(x,y+.106,pz,.087,.078,open?side:grey)
        Y(x,1.644,pz,.093,.119,navy)
        Y(x,1.664,pz,.094,.033,steel)
        Z(x,1.648,pz+.089,.033,.122,steel)
        const len=.225
        if(open)box(x,1.712,pz+.156,.039,len,.04,bad?red:gold)
        else box(x+.065,1.646,pz+.156,len,.04,.04,grey)
        Z(x,1.648,pz+.179,.027,.021,ink,6)
        coupling(x,1.874,pz,.064,open?side:grey,'y')
        ring(x,1.971,pz,.065,.008,silver)
      }
      box(x,y-.207,z,.037,.295,.041,graphite)
      box(x,y-.343,z+.061,.324,.212,.068,bad?red:open?ink:grey)
      label(String(i).padStart(2,'0'),x,y-.344,z+.096,.304,.192,bad?'#bb3726':open?'#1b3549':'#7b8b97','#ffffff')
      if(bad){
        for(let j=0;j<16;j++){
          const a=j*1.618
          dome(x+.052*cos(a),2.229+.052*sin(a),.384-.038*j,.031,.036,j%3?0xa06b30:gold)
        }
      }
    }
    if(s.step===4) {
      labels.push(['Flush skid',tx,1.9,tz])
      labels.push([branch?'Branch '+String(branch).padStart(2,'0'):'Open jumpers',bx(branch||4),2.23,.1])
      if(restricted&&branch!==8) labels.push(['Restricted 08',bx(8),2.24,.28])
      else labels.push(['Capped end',end+.05,y,z])
    }else{
      labels.push([dirty?'Dirty sample':'Sample port',1.377,.501,.67])
      labels.push(['Return header',bx(4)+.186,y,-z])
      labels.push([dirty?'Retained debris':'Capped end',end-.168,y,z])
    }
  }

  // Batch repeated static hardware by material for mobile GPUs. Moving parts
  // and the animated pipe textures remain independent.
  const batches=new Map()
  for(const m of group.children){
    if(m.material.map||m.geometry.type==='SphereGeometry'||m.material.side===T.DoubleSide)continue
    if(!batches.has(m.material))batches.set(m.material,[])
    batches.get(m.material).push(m)
  }
  for(const [material,items] of batches){
    if(items.length<2)continue
    let size=0,count=0
    for(const m of items){size+=m.geometry.attributes.position.count;count+=m.geometry.index.count}
    const pos=new Float32Array(3*size),normal=new Float32Array(3*size)
    const index=size<65535?new Uint16Array(count):new Uint32Array(count)
    let off=0,idx=0
    const temp=V(),nmat=new T.Matrix3()
    for(const m of items){
      m.updateMatrix();nmat.getNormalMatrix(m.matrix)
      const g=m.geometry, p=g.attributes.position,n=g.attributes.normal
      for(let i=0;i<p.count;i++){
        temp.fromBufferAttribute(p,i).applyMatrix4(m.matrix).toArray(pos,(off+i)*3)
        temp.fromBufferAttribute(n,i).applyMatrix3(nmat).normalize().toArray(normal,(off+i)*3)
      }
      for(let i=0;i<g.index.count;i++)index[idx++]=off+g.index.array[i]
      off+=p.count
      group.remove(m)
    }
    const merged=new T.BufferGeometry()
    merged.setIndex(new T.BufferAttribute(index,1))
    merged.setAttribute('position',new T.BufferAttribute(pos,3))
    merged.setAttribute('normal',new T.BufferAttribute(normal,3))
    mesh(merged,[0,0,0],material)
  }
  const update=t=>{for(const tick of ticks)tick(t)}
  update(0)
  return {group,view,labels,update}
}
