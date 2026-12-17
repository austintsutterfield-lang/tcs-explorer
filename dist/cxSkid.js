import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'

// Local coordinates in metres. The pod scene attaches the service hoses
// at the local ports after positioning the skid beside the CDU headers.
export function skid(s) {
  const group=new T.Group(), labels=[], ticks=[], moving=new Set()
  const supply=[1.66,1.089,.422], returnPort=[1.66,1.089,-.417]
  const waste=[-2.67,1.64,-.38], dose=[-1.378,1.635,.129]
  const fresh=[2.14,.086,1.61]
  const rinse=s.step===6, fill=s.step===11, cleaning=s.step===5
  const dirty=s.step===8&&s.fault, loaded=s.filter==='loaded'||dirty
  const chemical=rinse||cleaning||s.dosing, cutaway=chemical||fill
  const flow=Math.max(0,Number(s.rate??800))
  const speed=flow>0?.24+.53*Math.sqrt(flow/800):0
  const pulse=t=>T.MathUtils.smoothstep(t,0,1)
  const dosing=t=>rinse?t>=9.8&&t<12:cleaning?t<3:!!s.dosing
  const circulation=t=>rinse?(t>=4.8&&t<6.7)||(t>=9.8):fill?t<5.2:true
  const view=rinse?[2.46,2.8,8.8]:[4.11,3.29,8.3]
  const V = (...p) => new T.Vector3(...p), up = V(0,1,0)
  const eye = V(...view).normalize()
  const pi = Math.PI, tau = 2*pi, sin = Math.sin, cos = Math.cos
  const ink=0x182f42, navy=0x25465f, graphite=0x3e5668, steel=0x9faeb8, silver=0xc6d3dc
  const pearl=0xe2eaed, white=0xf9fcff, rubber=0x15242e, brass=0xc39255, gold=0xf0ae3c
  const sea=0x008c88, blue=0x087fc3, warm=0xde7337, red=0xd8462e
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
    const m=mesh(base('dome',()=>new T.SphereGeometry(1,26,14)),[x,y,z],c)
    m.scale.set(r,h,d)
    return m
  }
  function ring(x,y,z,r,th,c,axis='y'){
    const m=mesh(base('ring'+th/r,()=>new T.TorusGeometry(1,th/r,8,22)),[x,y,z],c)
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
      // Interior spans can carry two elbows. A terminal span has only
      // one bend and can use its full length up to the fitting.
      const r=Math.min(rad,a.length()*(i===1?.92:.465),b.length()*(i===p.length-2?.92:.465))
      const left=p[i].clone().addScaledVector(a.normalize(),r)
      const right=p[i].clone().addScaledVector(b.normalize(),r)
      chain.add(new T.LineCurve3(last,left))
      const bend=Math.acos(T.MathUtils.clamp(-a.dot(b),-1,1))
      if(bend<1e-6)chain.add(new T.LineCurve3(left,right))
      else{
        const k=4/3*Math.tan(bend*.25)/Math.tan(bend*.5)
        chain.add(new T.CubicBezierCurve3(left,left.clone().lerp(p[i],k),right.clone().lerp(p[i],k),right))
      }
      last=right
    }
    chain.add(new T.LineCurve3(last,p.at(-1)))
    return chain
  }

  // Arrows are wrapped onto the actual hose surface. Their travel direction
  // follows the point order, including through all the elbows.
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
    const geo=new T.TubeGeometry(curve,points.length===2?1:Math.max(18,Math.ceil(len/r*2.45)),r,20,false)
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

  // Switch off the chevrons while a pump is isolated or the drained
  // portion stands empty. Inactive lines remain physically connected.
  function timed(m,active,inactive){
    if(!m.material.map)return
    moving.add(m)
    const flowing=m.material, still=mat(inactive)
    // A phase can end on the untextured material. The scene disposer
    // traverses only active materials, so retire the idle texture too.
    m.geometry.addEventListener('dispose',()=>{
      if(m.material!==flowing){flowing.map.dispose();flowing.dispose()}
    })
    ticks.push(t=>{m.material=active(t)?flowing:still})
  }
  function loop(...args) {
    const p=pipe(...args)
    if(rinse||fill)timed(p,circulation,args[2])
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
    return mesh(new T.PlaneGeometry(w,h),[x,y,z],new T.MeshBasicMaterial({map:tex}))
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
  label(fill?'FILL  /  01':'FLUSH  /  01',0,.154,.852,.67,.126,'#203c52','#fbfdff')

  // Vertical reservoir with a level glass and a cutaway during rinsing.
  const tx=-.991,tz=-.214,tr=.535
  for(let i=0;i<4;i++) {
    const x=tx+.367*sin(pi/4+i*pi/2),z=tz+.367*cos(pi/4+i*pi/2)
    Y(x,.331,z,.053,.159,graphite)
    Y(x,.272,z,.085,.039,steel)
  }
  dome(tx,.477,tz,tr,.118,silver)
  if(!cutaway) Y(tx,1.15,tz,tr,1.36,silver,56)
  else {
    const arc=new T.CylinderGeometry(tr,tr,1.36,48,1,true,1.43,3.76)
    mesh(arc,[tx,1.15,tz],new T.MeshPhongMaterial({color:silver,side:T.DoubleSide,shininess:38}))
    for(const a of [1.43,5.19]){
      Y(tx+tr*sin(a),1.152,tz+tr*cos(a),.013,1.32,steel)
    }

    // The liquid stays in the tank when the final dosing phase ends.
    const water=new T.MeshPhongMaterial({color:0x23afcf,shininess:34})
    const tank=Y(tx,.98,tz,tr-.016,1,water,48)
    const film=Y(tx,1.48,tz,tr-.014,.022,new T.MeshPhongMaterial({color:0xbce6ec}),48)
    moving.add(tank);moving.add(film)
    const murk=new T.Color(0xc87927), preclean=new T.Color(0xffd993), clean=new T.Color(0x19b7d9), treated=new T.Color(0x03a99e)
    const beads=[]
    if(!fill)for(let i=0;i<34;i++)beads.push(dome(0,0,0,.015+i%4*.005,.018,0xf4c35a))
    ticks.push(t=>{
      // Spent cleaner drains 0–4. Rinse and drain 4–8. The last charge
      // receives passivant only after the fresh water level rises.
      const draw=pulse(t/4), rinseIn=pulse((t-4)/1.6), rinseOut=pulse((t-6.55)/1.45)
      const fillIn=pulse((t-8)/1.8)
      const level=rinse?1.11*(1-draw)+.78*(rinseIn-rinseOut)+1.06*fillIn:
        fill?1.09-.69*pulse(t/5.2):1.03
      const residual=rinse?1-rinseIn*.91-rinseOut*.09:cleaning?pulse(t/4):0
      const doseFraction=rinse?pulse((t-9.8)/2.2):cleaning?0:s.dosing?.7:0
      if(cleaning){
        if(residual<.25)water.color.copy(clean).lerp(preclean,4*residual)
        else water.color.copy(preclean).lerp(murk,(residual-.25)/.75)
      }else water.color.copy(clean).lerp(murk,residual).lerp(treated,doseFraction)
      film.material.color.copy(water.color).lerp(mat(white).color,.24)
      tank.visible=film.visible=level>.02
      tank.scale.y=Math.max(.001,level); tank.position.y=.482+level/2
      film.position.y=.482+level
      for(let i=0;i<beads.length;i++){
        const a=(i*1.871+t*(.57+(i%3)*.24))%tau
        const m=beads[i]
        m.visible=level>.09&&i<beads.length*residual
        m.position.set(tx+.512*sin(a),.513+((i*.447+t*.196)%1)*(level-.06),tz+.512*cos(a))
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
  if(!cutaway){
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

  }
  if(rinse){
    // Dedicated recovery tote. Two separate inlets keep the pod's low
    // point drain and the skid's own transfer line visually traceable.
    const cx=waste[0], cy=.797, half=.715
    for(const z of [-.62,0,.62])box(cx,.078,z,1.51,.156,.21,navy)
    box(cx,.158,0,1.57,.087,1.50,graphite)
    const shell=mesh(new RoundedBoxGeometry(1.402,1.19,1.364,2,.075),[cx,cy,0],
      new T.MeshPhongMaterial({color:0xd3e7eb,transparent:true,opacity:.25,depthWrite:false,shininess:28}))
    shell.renderOrder=1
    const liquid=mesh(new RoundedBoxGeometry(1.37,1,1.33,2,.067),[cx,cy,0],
      new T.MeshPhongMaterial({color:0xbc681b,shininess:32}))
    const dark=new T.Color(0xad501f), amber=new T.Color(0xd3933b)
    ticks.push(t=>{
      const rinseVolume=pulse((t-6.55)/1.45), height=.655*pulse(t/4)+.426*rinseVolume
      liquid.scale.y=Math.max(.001,height);liquid.position.y=.21+height*.5
      liquid.visible=height>.01;liquid.material.color.copy(dark).lerp(amber,rinseVolume)
    })
    for(const k of [1,-1]){
      for(const x of [-.712,-.36,0,.36,.712]){
        Y(cx+x,cy,k*.702,.018,1.228,steel,10)
        Y(cx+k*.722,cy,x*.963,.018,1.228,steel,10)
      }
      for(const y of [.21,.59,.975,1.405]){
        X(cx,y,k*half,.021,1.49,steel,12)
        Z(cx+k*.737,y,0,.021,1.44,steel,12)
      }
      box(cx,.795,k*.727,1.183,.31,.034,ink)
      const tag=label('RECOVERY',cx,.795,k*.747,1.128,.278,'#f5b336','#152b39')
      if(tag&&k===-1)tag.rotation.y=pi
    }
    Y(cx,1.406,-.38,.203,.049,navy)
    Y(cx,1.462,-.38,.157,.069,gold)
    Y(cx,1.539,-.38,.085,.202,graphite)
    coupling(cx,1.568,-.38,.077,warm,'y')
    // A small transfer pump takes the used charge from the bottom of T-01.
    const wx=cx+.314
    Y(wx,1.415,.273,.121,.072,navy)
    const spent=t=>t<4||(t>=6.55&&t<8)
    const recover=pipe([[tx-.424,.553,tz+.224],[-1.784,.553,.01],[-1.784,.553,.273],
      [-1.784,1.635,.273],[wx,1.635,.273],[wx,1.402,.273]],.061,warm,.109,.59,.276)
    timed(recover,spent,graphite)
    Y(-1.784,.832,.273,.118,.274,ink)
    for(const y of [.721,.945])Y(-1.784,y,.273,.125,.032,sea)
    coupling(-1.784,1.193,.273,.064,warm,'y')
    // Clean rinse water is supplied by a cyan hose from outside the pod.
    // It lies on the aisle floor, well clear of both amber recovery lines.
    const waterBlue=0x009ddc, fx=tx+.342, h=1.792
    const [hx,hy,hz]=fresh
    const inlet=pipe([[26,hy,hz],fresh,[.38,hy,hz],
      [fx,h,hz],[fx,h,.212]],.067,waterBlue,.74,.88,.425)
    inlet.userData.ignoreFit=true
    timed(inlet,t=>(t>=4&&t<5.6)||(t>=8&&t<9.8),0x1b98d7)
    coupling(hx,hy,hz,.068,waterBlue)
    Z(fx,h,.183,.098,.187,graphite,28)
    Z(fx,h,.271,.105,.037,steel,28)
    Z(fx,h,.312,.083,.115,silver,28)
    Z(fx,h,.364,.085,.034,waterBlue,28)
    Z(fx,h,.409,.075,.062,steel,28)
    ring(fx,h,.441,.071,.007,rubber,'z')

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
  loop([[tx+.104,.589,.19],[tx+.104,.574,.705],[px,.574,.705],[px,.574,.573]],.066,navy,.112,speed*.52,.31)
  coupling(-.427,.574,.705,.066,sea)
  loop([[px,.65,.422],[px,1.089,.422],[1.57,1.089,.422]],.066,blue,.165,speed,.392)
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
  loop([[1.583,1.089,fz],[fx+.196,1.089,fz]],.067,warm,.1,fill?0:speed,.338)
  loop([[fx-.188,.585,fz],[.535,.585,fz],[.535,1.59,fz],[tx+.388,1.59,fz]],.057,graphite,.141,fill?0:speed*.68,.37)
  coupling(.535,1.077,fz,.057,sea,'y')
  coupling(-.116,1.59,fz,.057,sea)
  // A sample valve diverts a small volume upstream of filtration.
  pipe([[1.377,1.089,fz],[1.377,.815,fz],[1.377,.815,.67],[1.377,.696,.67]],.022,brass,.062)
  coupling(1.377,.956,fz,.026,navy,'y')
  Y(1.377,.764,.67,.042,.089,brass,6)
  X(1.377,.847,.67,.019,.188,s.sample?sea:gold)
  Y(1.377,.81,.67,.022,.062,steel)
  if(s.sample){
    Y(1.377,.445,.67,.103,.244,pearl)
    Y(1.377,.422,.67,.105,.167,0x32b3d0)
    Y(1.377,.591,.67,.103,.055,pearl,24,.051)
    Y(1.377,.641,.67,.056,.046,ink)
    box(1.377,.287,.67,.255,.068,.256,navy)
    Y(1.377,.682,.67,.013,.036,0x37bdda)
  }

  // Metering head, chemical reservoir and flexible injection tube.
  if(!fill){
    const dx=-1.297,dz=.587
    Y(dx,.304,dz,.183,.1,navy)
    Y(dx,.553,dz,.162,.417,pearl)
    const feed=Y(dx,.497,dz,.164,.273,new T.MeshPhongMaterial({color:chemical?gold:0x81b5bf}))
    moving.add(feed)
    Y(dx,.78,dz,.183,.058,ink)
    Y(dx,.832,dz,.082,.068,steel)
    box(dx,.925,dz,.243,.156,.223,navy)
    const lamp=box(dx,.925,dz+.114,.158,.079,.023,new T.MeshBasicMaterial({color:sea}))
    moving.add(lamp)
    Z(dose[0],dose[1],dose[2],.048,.091,brass,6)
    const feedLine=pipe([[dx,.95,dz],[dx-.094,1.051,dz],[dx-.19,1.433,.337],
      [dx-.152,1.631,.154],dose],.029,chemical?gold:graphite,.1,chemical?.4:0,.202,true)
    timed(feedLine,dosing,graphite)
    if(chemical){
      // The lance ends above the visible water line. Amber drops show
      // the treatment reaching the vessel from the metering connection.
      const mixX=tx-.09, mixZ=tz+.322
      pipe([dose,[mixX,1.635,mixZ],[mixX,1.602,mixZ]],.027,brass,.048)
      Y(mixX,1.604,mixZ,.034,.041,steel,12)
      const drops=[0,1,2].map(()=>dome(mixX,1.56,mixZ,.02,.027,gold))
      const title=rinse?'PASSIVANT':cleaning?'CLEANER':'FEED'
      box(dx,.923,.707,.379,.112,.021,ink)
      label(title,dx,.923,.719,.369,.105,'#ffd267','#172e39')
      const flash=ring(dose[0],dose[1],dose[2]+.046,.076,.019,gold,'z')
      moving.add(flash)
      ticks.push(t=>{
        const active=dosing(t)
        const fraction=rinse?pulse((t-9.8)/2.2):cleaning?pulse(t/3):0
        lamp.material.color.set(active?gold:sea)
        feed.scale.y=.273-.196*fraction; feed.position.y=.361+feed.scale.y/2
        flash.visible=active
        flash.scale.setScalar(.076*(1+.38*(.5+.5*sin(t*9))))
        drops.forEach((m,i)=>{
          m.visible=active
          const f=(t*2.9+i/3)%1
          m.position.y=1.59-.083*f*f
          m.position.x=mixX+.018*sin(t*15+i)
        })
      })
    }
  }
  // Both unions face +X. During fill only the discharge carries flow.
  for(const [z,c] of [[.422,blue],[fz,warm]]){
    coupling(1.566,1.089,z,.074,c)
    X(1.638,1.089,z,.074,.044,steel)
  }
  labels.push(rinse?['Recovery tote',waste[0],.794,.743]:['Reservoir',tx,1.86,tz])
  if(!fill)labels.push([loaded?'Loaded filter':'Return filter',fx,1.507,-.126])
  labels.push(chemical?['Metering pump',-1.297,.925,.71]:s.sample?['Sample port',1.377,.694,.67]:
    [fill?'Fill pump':'Flush pump',px,.56,.578])

  // Batch repeated static hardware by material for mobile GPUs. Moving parts
  // and the animated pipe textures remain independent.
  const batches=new Map()
  for(const m of group.children){
    if(moving.has(m)||!m.geometry.index||m.material.map||m.geometry.type==='SphereGeometry'||m.material.side===T.DoubleSide)continue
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
  return {group,view,labels,update,supply,returnPort,waste,dose,fresh}
}
