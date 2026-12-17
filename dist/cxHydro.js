import * as T from './three.js'

// Equipment vignettes for the inspection, pressure and interface chapters.
// The gauge follows the same normalized curve as the lesson. Mesh dimensions,
// needle travel and the exploded connection view are illustrative.
export function hydro(s) {
  const group=new T.Group(), labels=[], motions=[], materials=new Map()
  const {step,primary,phase='test',leak='clamp'}=s
  const permanent=s.permanent||step===13
  const fault=s.fault&&!permanent
  const fillColor=permanent?0x16a799:0x3fa7d9
  const pi=Math.PI, tau=pi*2, V=(...v)=>new T.Vector3(...v)
  const steel=0xa9bdc8, bright=0xdbe5e9, shade=0x728998, ink=0x192c3a, navy=0x233e52,
    mid=0x3b5566, black=0x101f2b, cyan=0x05837f, mint=0x22c3b4, blue=0x247eae,
    orange=0xd16a41, brass=0xc99a57, warn=0xe54928, white=0xf3f8f9, gold=0xeea443
  const repair=phase==='repair', retest=phase==='retest', loss=fault&&!repair&&!retest
  const pressure=t=>repair?0:Math.max(0,Math.min(1,typeof s.pressure==='function'?s.pressure(t):.78))
  let view=[.52,.42,1]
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
    if(axis===0) f.rotation.z=pi/2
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
  function coupling(x,y,z,r,accent=cyan,p=group,loose=false) {
    cyl(x,y,z,r*1.05,.72*r,ink,'x',32,p)
    for(const a of [-1,1]){
      cyl(x+a*.292*r,y,z,1.2*r,.18*r,bright,'x',40,p)
      ring(x+a*.28*r,y,z,1.17*r,.041*r,steel,'x',p)
    }
    const f=frame(x+(loose?.495*r:0),y,z,p)
    if(loose) f.rotation.z=.166
    cyl(0,0,0,r*1.285,r*.455,accent,'x',48,f)
    for(const a of [-1,1])ring(.197*r*a,0,0,1.256*r,.058*r,steel,'x',f)
    for(const a of [-1,1])block(0,a*.206*r,r*1.331,r*.42,r*.213,r*.555,steel,.028*r,f)
    cyl(0,0,1.495*r,.093*r,r*.95,mid,'y',10,f)
    cyl(0,.385*r,1.495*r,.174*r,r*.203,bright,'y',6,f)
    cyl(0,-.385*r,1.495*r,.12*r,r*.159,shade,'y',6,f)
  }
  function pulse(x,y,z,r,c,axis='x',p=group) {
    const paint=new T.MeshBasicMaterial({color:c,transparent:true,opacity:.78,depthWrite:false})
    const m=ring(x,y,z,r,.029,paint,axis,p)
    motions.push(t=>{
      const k=(t*.66)%1
      m.scale.setScalar(1+.34*k)
      paint.opacity=.84*(1-k)
    })
  }
  function gauge(x,y,z,r) {
    const f=frame(x,y,z)
    f.rotation.y=.245
    cyl(0,-r*1.38,0,r*.111,r*.83,steel,'y',20,f)
    for(const h of [-1.07,-1.54]) cyl(0,h*r,0,r*.204,r*.261,brass,'y',6,f)
    cyl(0,0,0,r,r*.51,mid,'z',56,f)
    cyl(0,0,r*.193,r*1.032,r*.17,steel,'z',56,f)
    cyl(0,0,r*.298,r*.962,.07*r,ink,'z',56,f)
    cyl(0,0,r*.348,r*.876,.06*r,white,'z',56,f)
    ring(0,0,r*.293,r*.993,r*.045,bright,'z',f)
    for(let i=0;i<=30;i++){
      const a=(i/30-.5)*pi*1.46
      const mark=block(r*.735*Math.sin(a),r*.735*Math.cos(a),r*.39,r*(i%5?.018:.041),r*(i%5?.096:.184),r*.015,ink,0,f)
      mark.rotation.z=-a
    }
    const hand=frame(0,0,.43*r,f)
    block(0,.222*r,0,.052*r,.929*r,.025*r,warn,0,hand)
    cyl(0,0,.451*r,.10*r,.047*r,navy,'z',24,f)
    motions.push(t=>{hand.rotation.z=(.50-.83*pressure(t))*pi*1.46})
  }
  function defect([x,y,z,r],floor) {
    const show=loss||repair||retest
    if(!show)return
    pulse(x,y,z,r,repair?gold:retest?mint:warn)
    if(!loss)return
    // Drops separate after wetting the seam, then accelerate down to the tray.
    const start=y-r*.86, front=z+r*.56
    const wet=ball(x,start,front,.065,blue)
    const dz=start-floor
    motions.push(t=>{wet.visible=t>=4&&pressure(t)>.05})
    for(let i=0;i<4;i++){
      const bead=ball(x,start,front,.049,0x0b95c4)
      motions.push(t=>{
        const u=(t*1.16+i/4)%1
        bead.visible=t>=4&&pressure(t)>.05
        bead.position.set(x+.025*Math.sin(i),start-u*u*dz,front+.055*u)
        bead.scale.set(.67,.94+u*.84,.67)
      })
    }
  }
  function foot(x,z,r=.105){
    cyl(x,.045,z,r,.09,ink)
    cyl(x,.122,z,r*.52,.087,shade,'y',6)
  }
  function vent(x,y,z,open) {
    cyl(x,y+.095,z,.046,.22,steel)
    cyl(x,y+.171,z,.076,.092,brass,'y',6)
    cyl(x,y+.29,z,.097,.16,steel)
    cyl(x,y+.375,z,.11,.041,mid)
    cyl(x,y+.414,z,.05,.054,open?cyan:ink)
  }
  function factory(){
    const y=1.648,r=.396
    view=[.51,.46,1]
    for(const x of [-2.07,2.07]) {
      for(const z of [-.548,.548]){
        foot(x,z,.145)
        block(x,.583,z,.202,.86,.197,navy,.022)
        block(x,.204,z,.228,.083,.223,mid,.014)
        for(let j=0;j<3;j++)cyl(x,.446+.178*j,z+.101,.029,.014,black,'z',12)
      }
      block(x,.437,0,.179,.145,1.159,mid,.018)
    }
    block(0,.438,-.535,4.12,.14,.152,navy,.011)
    block(0,.902,0,4.772,.22,1.438,navy,.038)
    block(0,.99,0,4.867,.038,1.504,black,.008)
    block(0,1.038,0,4.94,.089,1.573,steel,.022)
    block(0,1.085,0,4.862,.021,1.52,mid,.008)
    for(let j=-2;j<=2;j++) for(const z of [-.56,.56]) cyl(j*1.095,1.099,z,.03,.013,steel,'y',6)
    // Matched V-blocks cradle the spool. The reference scale is fixed to the bed.
    for(const x of [-1.389,1.389]){
      block(x,1.161,0,.413,.14,1.01,steel,.032)
      for(const d of [-1,1]){
        block(x,1.265,d*.331,.38,.252,.31,cyan,.031).rotation.x=.77*d
        block(x,1.326,d*.22,.34,.047,.43,ink,.012).rotation.x=-.777*d
      }
    }
    cyl(0,y,0,r,4.14,steel,'x',64)
    for(const d of [-1,1]){
      blind(2.07*d,y,0,r,d)
      weld(1.793*d,y,0,r)
    }
    for(const a of [-.942,.442])weld(a,y,0,r)
    const nx=fault?-.182:-.644
    cyl(nx,y+.478,0,.223,.604,steel,'y',48)
    blind(nx,y+.796,0,.223,0)
    ring(nx,y+.357,0,.222,.022,shade,'y')
    weld(.877,y,0,r)
    cyl(1.235,y,0,r+.008,.175,cyan,'x',48)
    plate(.12,.899,.728,1.155,.184,'316L   /   SP-01','#e2ebed','#173346')
    const bed=graphic(0,1.102,.644,4.35,.14,(ctx,W,H)=>{
      ctx.fillStyle='#e1eaef';ctx.fillRect(0,0,W,H)
      ctx.fillStyle='#203546'
      for(let i=0;i<101;i++)ctx.fillRect(i*W/100,0,i%5?1:2,H*(i%5?.42:.86))
    })
    if(bed)bed.rotation.x=-pi/2
    block(-.644,1.108,.648,.036,.016,.168,mint)
    const cursor=frame(0,1.116,.678)
    block(0,.092,0,.054,.206,.097,fault?warn:mint,.012,cursor)
    block(0,.009,0,.17,.039,.177,fault?warn:cyan,.014,cursor)
    motions.push(t=>{cursor.position.x=nx+(1.891-nx)*Math.pow(Math.max(0,Math.cos(.83*t)),2)})
    if(fault)pulse(nx,y+.74,0,.373,warn,'y')
    labels.push([fault?'Offset mismatch':'Branch location',nx,y+.884,0],['Blind flange',2.247,y,.148],['Spool ID',.123,.904,.736])
  }
  function guidePost(x,y,z,r){
    block(x,.062,z,.493,.124,.777,mid,.023)
    for(const i of [-1,1])for(const j of [-1,1])cyl(x+.171*i,.143,z+j*.283,.044,.074,steel,'y',6)
    block(x,(y-r)/2,z,.16,y-r,.152,navy,.022)
    block(x,(y-r)/2,z+.075,.073,y-r-.329,.018,black)
    block(x,y-r-.071,z,.257,.13,r*2.631,shade,.017)
    cyl(x,y,z,r*1.06,.196,ink,'x')
    ring(x,y,z,r*1.097,.029,steel)
    for(const a of [-1,1]){
      cyl(x,y-r*.763,z+r*1.097*a,.027,r*1.486,steel)
      cyl(x,y-r-.168,z+r*1.097*a,.041,.073,mid,'y',6)
    }
  }
  function field(){
    view=[.385,.36,1]
    const y=1.48,r=.307
    for(const a of [-1,1])guidePost(a*1.721,y,0,r)
    cyl(0,y,0,r,4.299,0x628da6,'x',56)
    blind(-2.149,y,0,r,-1)
    blind(2.149,y,0,r)
    for(const x of [-1.942,-.66,1.913])weld(x,y,0,r)
    coupling(.194,y,0,r)
    cyl(-1.21,y+.43,0,.155,.641,0x628da6)
    blind(-1.21,y+.745,0,.155,0)
    vent(-1.21,y+.805,0,false)
    gauge(1.105,y+r+.681,0,.399)
    cyl(-2.398,y,0,.079,.282,brass,'x',6)
    cyl(-2.556,y,0,.08,.184,steel,'x')
    hose([[-2.63,y,0],[-2.916,1.37,.054],[-2.945,.54,.251],[-2.638,.178,.44],[-2.115,.147,.703],[-1.395,.526,.825],[-1.107,.56,.825]],.051,ink)
    block(-.42,.079,.825,1.533,.146,.574,black,.038)
    block(-.42,.254,.825,1.465,.279,.529,blue,.048)
    block(-.42,.401,.825,1.515,.074,.568,mid,.019)
    block(-.896,.479,.825,.39,.159,.317,navy,.022)
    cyl(-1.08,.56,.825,.08,.236,brass,'x',6)
    cyl(-.779,.558,.825,.119,.431,steel,'x')
    cyl(-.519,.558,.825,.054,.227,shade,'x')
    for(const dz of [-.114,.114]){
      block(-.398,.544,.825+dz,.095,.252,.044,mid,.018)
      cyl(-.398,.595,.825+1.22*dz,.046,.04,steel,'z',6)
    }
    cyl(.164,.631,.825,.036,1.197,brass,'x').rotation.z=-pi/2+.066
    cyl(.51,.655,.825,.062,.516,ink,'x').rotation.z=-pi/2+.066
    cyl(.117,.461,.825,.094,.05,steel,'y',8)
    const mark={weld:[-.66,y,0,.328],clamp:[.194,y,0,.408],gasket:[2.149,y,0,.495]}[leak]
    defect(mark,.021)
    labels.push(['Test gauge',1.105,y+r+.806,.191],['Test pump',-.864,.459,.972])
    if(loss||repair||retest)labels.push([repair?'Repair location':retest?'Retested joint':({weld:'Weld leak',clamp:'Clamp leak',gasket:'Gasket leak'})[leak],mark[0],y-.107,mark[3]])
    else labels.push(['Isolated header',-1.214,y+.747,0])
  }
  function cabinet(){
    const x=-2.01
    for(const u of [-.59,.59])for(const z of [-.57,.57])foot(x+u,z)
    block(x,.184,0,1.423,.186,1.482,black,.059)
    block(x,1.778,0,1.593,3.079,1.577,mid,.047)
    block(x,1.774,.793,1.52,2.987,.067,black,.023)
    block(x,1.775,.84,1.454,2.908,.052,navy,.028)
    block(x,3.305,0,1.607,.094,1.595,shade,.027)
    block(x,3.218,.88,1.412,.043,.018,mint)
    plate(x-.385,2.971,.87,.577,.173,'CDU   01','#20384a','#eff9ff')
    block(x,2.572,.885,1.195,.574,.067,ink,.054)
    block(x-.134,2.582,.921,.71,.377,.037,mid,.023)
    block(x-.134,2.582,.945,.643,.318,.02,black,.009)
    for(let i=0;i<3;i++)block(x-.236,2.668-i*.089,.957,.364-i*.061,.029,.007,i?shade:cyan)
    for(let i=0;i<2;i++)cyl(x+.054,2.648-i*.115,.959,.034,.011,i?cyan:steel,'z',16)
    cyl(x+.371,2.575,.928,.124,.038,brass,'z')
    cyl(x+.371,2.575,.972,.083,.09,warn,'z')
    for(const pos of [1.652,.797]){
      block(x-.055,pos,.867,1.118,.744,.027,black,.022)
      for(let j=0;j<12;j++)block(x-.055,pos+.322-j*.058,.886,1.07,.018,.026,mid).rotation.x=-.39
    }
    block(x+.591,1.24,.897,.094,.523,.069,black,.019)
    block(x+.591,1.25,.928,.045,.297,.041,steel,.014)
    for(const y of [.545,1.68,2.78])block(x-.722,y,.864,.045,.164,.042,shade,.011)
    block(x+.798,1.769,-.262,.035,2.881,.82,navy,.011)
    for(const z of [-.627,.11,.68])for(const y of [.373,3.163])cyl(x+.821,y,z,.028,.021,steel,'x',8)
    for(const y of [2.931,.629])for(let i=0;i<5;i++)block(x+.821,y-i*.047,-.27,.022,.023,.555,black)
  }
  function isolation(x,y,z,r,live,p){
    cyl(x,y,z,r*1.3,.134,mid,'x',32,p)
    for(const a of [-1,1])cyl(x+a*.076,y,z,r*1.237,.031,steel,'x',32,p)
    cyl(x,y+r+.056,z,.04,.151,shade,'y',24,p)
    cyl(x,y+r+.131,z,.063,.055,navy,'y',24,p)
    block(x-.107,y+r+.16,z,.358,.043,.07,live?cyan:mid,.014,p)
  }
  function fill(x,y,z,r){
    const shell=new T.MeshPhongMaterial({color:0x6f9eae,opacity:.24,transparent:true,depthWrite:false,shininess:56})
    cyl(x,y,z,r,.334,shell)
    cyl(x,y-.145,z,r*1.046,.071,shade)
    cyl(x,y+.132,z,r*1.046,.059,steel)
    vent(x,y+.152,z,!fault)
    const level=cyl(x,y,z,r*.883,.262,fillColor)
    motions.push(t=>{
      const q=Math.min(.97,Math.max(.02,(t-4.5)*1.35))*(fault?.42:1)
      level.scale.y=q
      level.position.y=y-.124+.131*q
    })
    for(let i=0;i<7;i++){
      const bead=ball(x,y,z,.032,fault?gold:0x408ebe)
      motions.push(t=>{
        const u=(t*.64+i/7)%1
        const h=fault?.11+.034*Math.sin(1.9*t+i):-.12+u*.99
        bead.position.set(x+.05*Math.cos(i+t)+Math.max(0,h-.51)*.2,h+y,z+.039*Math.sin(i+t))
        bead.visible=fault||(t>2.3&&t<5.8&&(u<.295||u>.71))
        bead.scale.setScalar(fault?1.35:1-u*u)
      })
    }
    cyl(2.128,.648,.43,.071,.467,brass,'y',6)
    cyl(2.128,.429,.43,.079,.156,mid)
    hose([[2.128,.407,.43],[2.14,.154,.505],[2.348,.075,.672],[2.741,.127,1.074],[2.66,.357,1.324],[1.62,.49,1.324]],.052,navy)
    block(1.069,.319,1.324,1.12,.637,.678,0xb0d3d2,.095)
    block(1.069,.107,1.324,1.139,.184,.691,cyan,.038)
    block(1.079,.757,1.324,.701,.112,.172,mid,.033)
    for(const x of [.776,1.381])block(x,.68,1.324,.102,.16,.172,mid,.019)
    cyl(1.632,.489,1.324,.075,.138,brass,'x',6)
    plate(1.071,.398,1.665,.968,.269,permanent?'PG25':'TEST FLUID',permanent?'#0a716f':'#1f6088','#ffffff')
  }
  function cdu(){
    view=[.507,.279,1]
    const back=-.39,front=.43,r=.144
    cabinet()
    const test=step===12, filling=step===11||step===13, joining=step===10
    const top=primary&&test?2.854:1.519, bottom=top-.619, z=primary&&test?back:front
    // The upper pair represents the facility circuit. The lower pair is
    // secondary. Ends terminate at blinds, never at a cross-connection.
    for(const a of [-1,1]){
      const x=1.423+a*1.046
      block(x,.044,-.74,.371,.088,.64,shade,.021)
      block(x,1.512,-.74,.113,2.936,.126,mid,.017)
      for(const d of [-1,1])cyl(x,.113,-.74+.212*d,.034,.067,steel,'y',6)
    }
    for(let j=0;j<4;j++){
      const y=[2.854,2.235,1.519,.9][j], z=j<2?back:front
      const live=joining||(test&&primary?j<2:j>=2)
      const color=live?(j%2?blue:orange):0x9dabb1
      const cut=filling&&live, joint=-.389
      const move=joining?frame(0,0,0):group
      const misplaced=joining&&fault&&j===3
      for(const x of [.377,2.469]){
        block(x,y-r-.06,(z-.62)/2,.143,.121,.86+z,mid,.011)
        cyl(x,y,z,r*1.101,.109,ink,'x')
        ring(x,y,z,r*1.106,.018,steel)
      }
      cyl(-1.139,y,z,.214,.145,shade,'x')
      cyl(-1.094,y,z,.197,.072,bright,'x')
      if(!cut)cyl(-.756,y,z,r,.734,color,'x')
      cyl(joint-.045,y,z,r*1.163,.054,bright,'x')
      if(joining)cyl(joint-.015,y,z,r*.86,.015,black,'x')
      const pipe=cut?new T.MeshPhongMaterial({color,opacity:.245,transparent:true,depthWrite:false}):color
      cyl(cut?.958:1.315,y,z,r,cut?4.122:3.409,pipe,'x',40,move)
      if(cut){
        // The lower leg fills outward from the hose connection. The
        // higher leg follows from the cabinet side of the boundary.
        const fluid=cyl(.958,y,z,r*.89,1,fillColor,'x')
        motions.push(t=>{
          const q=Math.min(1,Math.max(.001,(t-(j===3?0:2.32))/2.32))
          const a=j===3?2.128-3.229*q:-1.101
          const b=j===3?2.128+.887*Math.min(1,3.64*q):-1.101+4.116*q
          fluid.scale.y=b-a
          fluid.position.x=(a+b)/2
        })
      }
      weld(1.233,y,z,r,move)
      isolation(1.874,y,z,r,live,move)
      blind(3.019,y,z,r,1,move)
      coupling(joint+.014,y,z,r,misplaced?warn:live?cyan:shade,move,misplaced)
      if(joining){
        const dx=t=>{
          const q=Math.min(1,Math.max(0,(t-.187*j)/1.75))
          return (misplaced?.157:0)+.31*(1-q*q*(3-2*q))
        }
        motions.push(t=>{move.position.x=dx(t)})
        pulse(joint,y,z,.198,misplaced?warn:mint)
      }
    }
    if(joining){
      labels.push(['Primary pair',-.393,2.853,back+.12],[fault?'Unseated clamp':'Secondary pair',fault?-.221:-.389,.9,.568],['CDU',-1.966,2.58,.916])
    }else if(filling){
      fill(.791,top+.307,z,.133)
      if(fault)pulse(.791,top+.374,z,.157,warn,'y')
      labels.push([fault?'Trapped air':permanent?'TCS vent':'Air release',.791,top+.752,z],[permanent?'PG25 coolant':'Test medium',1.109,.39,1.671])
    }else{
      gauge(.888,top+.702,z,.331)
      const mark={weld:[1.233,bottom,z,.164],clamp:[-.389,bottom,z,.193],gasket:[3.019,bottom,z,.226]}[leak]
      defect(mark,.045)
      labels.push([primary?'Primary gauge':'Secondary gauge',.888,top+.829,z+.16])
      if(loss||repair||retest) labels.push([repair?'Repair location':retest?'Retested joint':({weld:'Weld leak',clamp:'Clamp leak',gasket:'Gasket leak'})[leak],mark[0],bottom-.022,z+mark[3]])
      else labels.push(['New connection',-.39,bottom,z+.16])
    }
  }
  if(step===1)factory()
  else if(step===2)field()
  else cdu()
  function update(t){for(const animate of motions)animate(t)}
  update(0)
  return {group,view,labels,update}
}
