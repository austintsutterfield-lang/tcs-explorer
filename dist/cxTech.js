import * as T from './three.js'
import {build} from './model.js'
import {connections} from './cxConnections.js'
import {hydroRamp,hydroHoldEnd} from './cxMath.js'
import {RoundedBoxGeometry} from './rounded.js'

// Local +X is the technician’s forward direction, +Y is up. Dimensions in m.
const V=(...v)=>new T.Vector3(...v),up=V(0,1,0),pi=Math.PI
const smooth=n=>(n=Math.min(1,Math.max(0,n)),n*n*(3-2*n))
const helmet=0x0961ce,navy=0x1f384f, dark=0x102232, trim=0x38566a, rubber=0x192328, boot=0x704832,
  silver=0x9cb2c1, white=0xe0ebf1, steel=0xbacbd4, graphite=0x4c6574, gold=0xbf8d43,
  skin=0xb67651, shadow=0x875036, hair=0x412d24, vest=0xd7e845, tape=0xe8ecdc,
  blue=0x247eae, hot=0xd16a41, cyan=0x008880, teal=0x1eb39e, glove=0x165463, orange=0xf49023
export function studio(){
  const group=new T.Group(),mats=new Map(),geos=new Map()
  const cache=(k,make)=>{if(!geos.has(k))geos.set(k,make());return geos.get(k)}
  function material(c){
    if(typeof c!=='number')return c
    if(!mats.has(c)){
      const shiny=[silver,white,steel,graphite,gold,helmet].includes(c)
      mats.set(c,new T.MeshPhongMaterial({color:c,specular:shiny?0x738894:0x151820,shininess:shiny?48:17}))
    }
    return mats.get(c)
  }
  function place(p,o,x,y,z){p.add(o);o.position.set(x,y,z);return o}
  const sub=(p,x=0,y=0,z=0)=>place(p,new T.Group(),x,y,z)
  const add=(p,g,c,x=0,y=0,z=0)=>place(p,new T.Mesh(g,material(c)),x,y,z)
  function box(p,x,y,z,w,h,d,c,r=0){
    const m=add(p,r?cache([w,h,d,r].join(','),()=>new RoundedBoxGeometry(w,h,d,1,r)):cache('box',()=>new T.BoxGeometry()),c,x,y,z)
    if(!r)m.scale.set(w,h,d)
    return m
  }
  function oval(p,x,y,z,w,h,d,c){
    const m=add(p,cache('oval',()=>new T.SphereGeometry(1,16,12)),c,x,y,z)
    m.scale.set(w,h,d);return m
  }
  function rod(p,a,b,r,c,end=r,n=16){
    const v=V(...b).sub(V(...a))
    const m=add(p,cache('shaft/'+[end/r,n].join('/'),()=>new T.CylinderGeometry(end/r,1,1,n)),c,...V(...a).addScaledVector(v,.5).toArray())
    m.scale.set(r,v.length(),r)
    m.quaternion.setFromUnitVectors(up,v.normalize())
    return m
  }
  const drum=(p,x,y,z,r,h,c,n=24)=>rod(p,[x,y-h/2,z],[x,y+h/2,z],r,c,r,n)
  const axle=(p,x,y,z,r,h,c,n=24)=>rod(p,[x,y,z-h/2],[x,y,z+h/2],r,c,r,n)
  function tube(p,pts,r,c){
    const curve=new T.CatmullRomCurve3(pts.map(q=>V(...q)))
    return add(p,new T.TubeGeometry(curve,pts.length*4,r,9),c)
  }
  // Profile rows carry elevation, depth, breadth and optional fore/aft bias.
  function loft(p,rows,c,n=22){
    const verts=[],tris=[]
    for(const [i,[y,rx,rz,x=0]] of rows.entries())for(let j=0;j<n;j++){
      const a=2*pi*j/n
      verts.push(x+rx*Math.cos(a),y,rz*Math.sin(a))
      if(!i)continue
      const u=(i-1)*n+j,v=(i-1)*n+(j+1)%n
      tris.push(u,u+n,v,v,u+n,v+n)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setIndex(tris);g.computeVertexNormals()
    return add(p,g,c)
  }
  function art(p,x,y,z,w,h,draw,round=false){
    if(typeof document==='undefined')return null
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=Math.round(512*h/w)
    const ctx=canvas.getContext('2d')
    if(!ctx)return null
    draw(ctx,canvas.width,canvas.height)
    const tx=new T.CanvasTexture(canvas)
    tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4
    const m=new T.MeshBasicMaterial({map:tx})
    return add(p,round?new T.CircleGeometry(w/2,64):new T.PlaneGeometry(w,h),m,x,y,z)
  }
  function sign(p,x,y,z,w,h,text,ink='#eff9f8',bg='#1a3547'){
    return art(p,x,y,z,w,h,(g,W,H)=>{
      g.fillStyle=bg;g.fillRect(0,0,W,H)
      g.fillStyle=ink;g.font='bold '+Math.round(H*.70)+'px Arial';g.textAlign='center';g.textBaseline='middle'
      g.fillText(text,W/2,H*.54,W*.92)
    })
  }
  return {group,add,sub,rod,box,drum,axle,tube,oval,loft,art,sign}
}

export function technician(ctx,base,walking=false){
  const {group,sub,box,rod,drum,axle,tube,loft,oval}=ctx
  const worker=sub(group,...base)
  const hip=sub(worker)
  // Fixed stance for stationary operators. The walking operator has
  // animated legs fitted to the pallet jack's travel.
  if(!walking)for(const i of [-1,1]){
    const leg=sub(hip,i*.075,0,i*.133)
    leg.rotation.y=-i*.105
    box(leg,.048,.031,0,.304,.054,.123,rubber,.022)
    box(leg,.051,.076,0,.285,.082,.123,boot,.035)
    oval(leg,.139,.099,0,.059,.033,.061,boot)
    box(leg,-.005,.122,0,.165,.137,.131,boot,.04)
    for(let j=0;j<4;j++)box(leg,.061+.012*j,.159-.01*j,0,.013,.012,.095,rubber,.005)
    for(let j=0;j<8;j++)box(leg,-.085+j*.038,.012,0,.023,.022,.117,rubber,.003)
    const knee=.037-i*.054
    loft(leg,[[.145,.07,.066],[.17,.092,.081],[.186,.09,.08],[.20,.083,.076],[.238,.087,.077],
      [.4,.091,.079,knee*.77],[.48,.09,.082,knee],[.51,.087,.079,knee+.008],[.553,.095,.085,knee],
      [.72,.109,.1,-i*.055],[.872,.126,.105,-i*.076],[.958,.104,.093,-i*.076]],navy,16)
    box(leg,knee+.079,.478,0,.042,.151,.131,trim,.02)
    box(leg,-i*.048,.716,i*.097,.163,.174,.036,trim,.017)
    box(leg,-i*.048,.769,i*.106,.165,.052,.037,navy,.009)
    for(const x of [-.05,.05])axle(leg,x-i*.048,.759,i*.126,.008,.005,silver)
    loft(leg,[[.24,.089,.08,knee*.25],[.27,.091,.081,knee*.34]],silver,16)
  }
  oval(worker,-.01,.918,0,.144,.116,.211,navy)
  loft(worker,[[.945,.143,.205],[.997,.143,.203]],rubber)
  box(worker,.135,.97,0,.016,.045,.072,silver,.004)
  box(worker,-.07,.943,.204,.079,.124,.054,dark,.013)
  const chest=sub(worker,0,.965,0)
  chest.rotation.z=-.066
  const vestShape=[[.018,.144,.211],[.035,.154,.225],[.154,.146,.212],[.298,.144,.209],
   [.408,.149,.22],[.465,.134,.227],[.51,.117,.205],[.548,.085,.108],[.55,.05,.07]]
  loft(chest,vestShape,vest)
  loft(chest,[[.013,.147,.213],[.028,.156,.224]],dark)
  for(const h of [.118,.227]){
    loft(chest,[[h,.152,.218],[h+.046,.15,.216]],tape)
  }
  for(const i of [-1,1]){
    // Reflective shoulder tape and piping follow the curved chest.
    const rows=[[.163,.11],[.267,.111],[.410,.12],[.467,.112],[.506,.096],[.534,.065],[.539,0],[.534,-.065],[.506,-.096],[.467,-.112],[.410,-.12],[.267,-.111],[.163,-.11]]
    for(let j=1;j<rows.length;j++){
      const [h1,x1]=rows[j-1],[h2,x2]=rows[j]
      const b=box(chest,(x1+x2)/2,(h1+h2)/2,i*.129,.009,Math.hypot(x2-x1,h2-h1)+.005,.046,tape)
      b.rotation.z=-Math.atan2(x2-x1,h2-h1)
    }
    box(chest,.134,.339,.082*i,.016,.095,.082,navy,.006)
    box(chest,.144,.359,.082*i,.009,.016,.064,teal)
  }
  tube(chest,[[.155,.019,0],[.147,.23,0],[.148,.404,0],[.1,.522,0]],.009,dark)
  drum(chest,0,.535,0,.098,.056,navy)
  drum(chest,0,.58,0,.072,.11,skin)
  const head=sub(chest,0,.587,0)
  loft(head,[[.003,.044,.04,.045],[.013,.07,.065,.037],[.056,.097,.083,.021],
    [.098,.109,.092,.007],[.155,.106,.089,.002],[.209,.085,.08],[.235,.018,.02]],skin)
  oval(head,-.046,.139,0,.089,.119,.103,hair)
  oval(head,.113,.08,0,.024,.023,.019,skin)
  tube(head,[[.115,.055,-.024],[.12,.053,0],[.115,.055,.024]],.0025,shadow)
  for(const i of [-1,1]){
    oval(head,-.005,.094,.09*i,.022,.032,.014,skin)
    const lens=sub(head,.106,.119,.053*i)
    lens.rotation.y=-.4*i
    box(lens,0,0,0,.019,.061,.103,dark,.009)
    box(lens,.01,.002,0,.012,.044,.088,0x3d677b,.006)
    box(lens,.017,.013,0,.005,.006,.059,0x85a8b8)
    box(head,.013,.13,.096*i,.135,.012,.011,dark,.004)
    axle(head,-.012,.097,.105*i,.037,.016,orange)
    axle(head,-.012,.097,.113*i,.028,.012,navy)

  }
  // The shell terminates at the brim. A full ellipsoid would wrap blue
  // plastic below the brim across the face and the back of the head.
  oval(head,-.005,.17,0,.142,.028,.127,dark)
  loft(head,[[.17,.147,.13,-.006],[.182,.147,.13,-.006],[.209,.142,.126,-.006],
    [.24,.131,.116,-.006],[.265,.112,.099,-.006],[.284,.086,.076,-.006],
    [.297,.058,.051,-.006],[.304,.028,.024,-.006],[.305,0,0,-.006]],helmet,32)
  oval(head,.026,.169,0,.185,.013,.147,helmet)
  oval(head,.002,.25,0,.123,.063,.042,helmet)
  for(const i of [-1,1]){
    box(head,0,.194,.129*i,.085,.023,.009,helmet,.004)
    for(let j=0;j<3;j++)box(head,-.056+j*.025,.222,.122*i,.015,.008,.007,graphite,.002)
  }
  box(head,-.134,.143,0,.025,.037,.098,dark,.01)

  // Two-bone inverse kinematics. The elbow is the intersection of the
  // shoulder and wrist reach spheres, guided by a stable downward pole.
  const arms=[]
  for(const i of [-1,1]){
    const sleeve=sub(group),forearm=sub(group)
    loft(sleeve,[[-.072,.008,.008],[-.056,.055,.055],[0,.081,.082],[.093,.077,.072],[.17,.067,.067],[.25,.061,.062],[.318,.059,.058]],navy,16)
    drum(sleeve,0,.15,0,.075,.037,tape)
    drum(sleeve,0,.177,0,.072,.01,vest)
    drum(sleeve,0,.266,0,.063,.016,trim)
    oval(forearm,0,0,0,.061,.064,.062,navy)
    loft(forearm,[[0,.06,.06],[.077,.068,.065],[.157,.056,.058],[.24,.043,.043],[.29,.04,.04]],navy,16)
    drum(forearm,0,.234,0,.051,.031,trim)
    drum(forearm,0,.269,0,.046,.041,glove)
    const shoulder=V(base[0]+.032,base[1]+1.406,base[2]+i*.209)
    const joint=V(),line=V(),axis=V()
    arms.push(target=>{
      line.copy(target).sub(shoulder)
      const length=Math.max(.001,line.length())
      line.normalize()
      const a=.315,b=.289,along=(a*a-b*b+length*length)/(2*length)
      axis.set(-.34,-1,i*.54)
      axis.addScaledVector(line,-axis.dot(line)).normalize()
      joint.copy(shoulder).addScaledVector(line,along).addScaledVector(axis,Math.sqrt(Math.max(0,a*a-along*along)))
      function aim(mesh,start,end,len){
        mesh.position.copy(start)
        line.copy(end).sub(start)
        mesh.scale.y=line.length()/len
        mesh.quaternion.setFromUnitVectors(up,line.normalize())
      }
      aim(sleeve,shoulder,joint,a);aim(forearm,joint,target,b)
    })
  }
  return (far,near,nod,yaw=0)=>{
    arms[0](far);arms[1](near)
    head.rotation.z=-nod;head.rotation.y=yaw
  }
}

export function hand(ctx,parent,x,y,z,sign){
  const {sub,box,oval}=ctx
  const g=sub(parent,x,y,z)
  oval(g,-.034,.01,0,.058,.046,.053,glove)
  for(let i=0;i<4;i++){
    const v=(i-1.5)*.023
    box(g,.012,.026,v,.071,.043,.022,glove,.01)
    box(g,.036,-.007,v,.026,.055,.021,rubber,.01).rotation.z=-.14
  }
  oval(g,-.014,-.022,-.036*sign,.036,.018,.021,glove)
  return g
}

export function hydroTech(s){
  const ctx=studio(),{group,sub,box,oval,drum,rod,axle,art,tube,sign}=ctx
  const pose=technician(ctx,[-.62,0,0])
  // Mobile hydrostatic pump skid. The operator braces against a fixed grip.
  for(const x of [.015,.693])for(const z of [-.238,.238]){
    axle(group,x,.105,z,.103,.056,rubber)
    axle(group,x,.105,z,.069,.063,steel)
    axle(group,x,.105,z,.032,.07,graphite,6)
    box(group,x,.18,z,.048,.114,.036,graphite,.009)
  }
  for(const x of [.025,.688])for(const z of [-.195,.195])box(group,x,.506,z,.044,.573,.053,graphite,.008)
  box(group,.353,.233,0,.845,.048,.533,navy,.009)
  box(group,.353,.439,0,.69,.354,.355,white,.04)
  box(group,.353,.38,0,.663,.195,.364,blue,.02)
  for(const x of [.161,.56])box(group,x,.449,0,.038,.383,.382,silver,.008)
  drum(group,.443,.645,0,.081,.053,navy)
  box(group,.353,.779,0,.845,.073,.528,navy,.014)
  box(group,.353,.818,0,.83,.018,.515,silver,.008)
  sign(group,.373,.779,.265,.27,.06,'HYDRO')
  tube(group,[[.041,.808,-.18],[-.074,.908,-.18],[-.09,1.023,-.18],[-.156,1.06,-.18],[-.18,1.06,-.18]],.022,steel)
  axle(group,-.18,1.06,-.18,.023,.149,dark)
  hand(ctx,group,-.18,1.06,-.18,-1)
  const port=[.884,.9,0],gauge=[.599,1.24,.061]
  rod(group,[.262,.9,0],port,.041,gold,.041,8)
  for(const x of [.495,.61,.74,.818,.856]){
    rod(group,[x-.021,.9,0],[x+.021,.9,0],.057,x===.818?gold:steel,.057,6)
  }
  for(const x of [.6,.734]){
    drum(group,x,.967,0,.044,.253,graphite,8)
    drum(group,x,1.023,0,.049,.031,gold,6)
  }
  drum(group,.734,1.088,0,.063,.042,hot)
  axle(group,.599,1.24,0,.16,.104,graphite,44)
  axle(group,.599,1.24,.048,.153,.026,silver,48)
  const psi=Number(s.target)>0,full=psi?Math.max(100,Math.ceil(s.target*1.5/50)*50):100
  const angle=u=>(u-.5)*1.5*pi
  art(group,.599,1.24,.062,.285,.285,(g,w,h)=>{
    g.fillStyle='#f5fbff';g.fillRect(0,0,w,h)
    g.translate(w/2,h/2)
    for(let i=0;i<=30;i++){
      const a=angle(i/30)
      g.beginPath();g.strokeStyle='#163448';g.lineWidth=i%5?3:6
      const r=i%5?215:204
      g.moveTo(r*Math.sin(a),-r*Math.cos(a));g.lineTo(242*Math.sin(a),-242*Math.cos(a));g.stroke()
      if((psi?i%5:i%6)===0){
        g.fillStyle='#163448';g.textAlign='center';g.textBaseline='middle';g.font='bold 39px Arial'
        g.fillText(Math.round(i/30*full),165*Math.sin(a),-165*Math.cos(a))
      }
    }
    g.fillStyle='#165463';g.font='bold 48px Arial';g.fillText(psi?'psig':'%',0,106)
  },true)
  const needle=sub(group,...gauge)
  box(needle,0,.045,.009,.008,.149,.004,0xca3926,.002)
  axle(needle,0,0,.012,.018,.016,dark)
  const pivot=[.407,.911,.146],lever=sub(group,...pivot)
  box(group,.405,.866,.146,.076,.096,.104,graphite,.01)
  axle(group,...pivot,.04,.145,steel,6)
  rod(lever,[0,0,0],[-.69,0,0],.017,steel)
  rod(lever,[-.523,0,0],[-.692,0,0],.027,rubber)
  const handle=hand(ctx,lever,-.608,0,0,1)
  handle.rotation.y=pi/2
  axle(group,.251,.883,.074,.027,.154,silver)
  rod(group,[.251,.883,0],[.325,.9,0],.028,gold,.028,8)
  drum(group,.251,.887,.146,.054,.11,gold,12)
  const piston=drum(group,.251,.947,.146,.028,1,silver)
  const holdEnd=s.step===12?hydroHoldEnd:11
  const brace=V(-.249,1.071,-.18),wrist=V(),pivotV=V(...pivot)
  function update(t){
    // Four complete lever strokes return to the same resting pose.
    // Clamping the local clock parks the other operator and piston.
    const u=Math.max(0,Math.min(hydroRamp,t))
    const lift=.5-.5*Math.cos(u*8*pi/hydroRamp)
    const swing=.12+.54*lift
    lever.rotation.z=-swing
    const top=.911+.156*Math.tan(swing)
    piston.position.y=(top+.9)/2;piston.scale.y=top-.9
    wrist.set(-.608*Math.cos(swing)-.053,.608*Math.sin(swing)+.028,.01).add(pivotV)
    pose(brace,wrist,.188+.12*lift-.044*smooth(t-hydroRamp)*(1-smooth(t-holdEnd)))
    needle.rotation.z=-angle(Math.max(0,Math.min(1,(s.pressure?.(t)??0)*(psi?s.target/full:1))))
  }
  update(0)
  return {group,update,port,gauge}
}

export function sampleScene(s){
  const ctx=studio(),{group,sub,box,drum,rod,axle,oval,tube,sign,add,loft}=ctx
  const {group:pod,parts}=build({commissioning:true})
  // Reuse the actual AS-01 separator, DV-02 outlet, header and vent. The
  // basket's local forward (+X) faces toward the separator from its right.
  const drain=parts['drain-a'],[x,y]=drain.spot,z=drain.spot[2]+.12
  const deck=y-1.65,tip=y-.20-deck,base=[-.475,0,-.051]
  const pivot=V(...drain.pin)
  const lever=sub(group,...pivot.toArray())
  for(const m of [...pod.children]){
    const {id,layer}=m.userData
    if(!['air','vent-a','drain-a','return'].includes(id))continue
    if(layer==='drainHandle'){
      m.position.sub(pivot)
      lever.add(m)
    }else group.add(m)
  }
  const work=sub(group,x,deck,z)
  work.rotation.y=pi
  const pose=technician({...ctx,group:work},base)
  const held=s.lab==='hold'||s.lab==='pass'||s.fault,id=s.sampleID||'PG25-009'

  // Guarded lift basket with toe boards, tread plate and a structural
  // anchorage on the lift carriage, independent of handrails and pipe.
  const rail=0xf8a11b,harness=0xd84319
  box(work,-.39,-.082,-.075,1.54,.137,.93,graphite,.026)
  box(work,-.39,-.031,-.075,1.55,.035,.94,rail,.008)
  for(let i=0;i<30;i++)box(work,-1.128+.051*i,-.006,-.075,.029,.013,.89,silver)
  for(const u of [-1.13,.35]){
    for(const v of [-.515,.365]){
      drum(work,u,.519,v,.02,1.09,rail)
      drum(work,u,.045,v,.033,.1,graphite)
      oval(work,u,1.064,v,.02,.02,.02,rail)
    }
    for(const h of [.53,1.064])axle(work,u,h,-.075,.02,.88,rail)
    box(work,u,.063,-.075,.035,.135,.865,navy,.005)
  }
  for(const v of [-.515,.365]){
    for(const h of [.53,1.064])rod(work,[-1.13,h,v],[.35,h,v],.02,rail)
    box(work,-.39,.063,v,1.48,.135,.035,navy,.004)
  }
  for(const u of [-.967,.145])box(work,u,-.133,-.075,.108,.121,.876,dark,.01)
  box(work,-.48,-.233,-.075,1.18,.14,.45,rail,.016)
  axle(work,-.51,-.289,-.075,.168,.29,navy)
  axle(work,-.51,-.289,-.245,.106,.067,silver,8)
  const boom=box(work,-1.436,-.879,-.075,2.236,.235,.244,rail,.018)
  boom.rotation.z=.57
  box(work,-1.088,.388,-.071,.084,.874,.128,navy,.012)
  box(work,-1.049,.749,-.071,.064,.173,.123,steel,.009)
  for(const yy of [.69,.809])axle(work,-1.038,yy,-.14,.016,.017,dark,6)
  const loop=(p,u,h,v,r,thick,c)=>{
    const ring=add(p,new T.TorusGeometry(r,thick,8,28),c,u,h,v)
    ring.scale.y=1.28
    return ring
  }
  loop(work,-1.004,.748,-.071,.038,.012,graphite)

  // Paired shoulder webbing, waist belt, leg loops and dorsal D-ring.
  const belt=sub(work,...base),vestRig=sub(belt,0,.965,0)
  vestRig.rotation.z=-.066
  loft(belt,[[.921,.15,.222],[.987,.15,.222]],dark)
  for(const i of [-1,1]){
    const band=sub(belt,i*.075,0,i*.133)
    band.rotation.y=-i*.105
    loft(band,[[.812,.134,.114,-i*.066],[.866,.135,.115,-i*.071]],harness)
    box(band,-i*.068,.843,i*.112,.082,.064,.019,steel,.006)
    box(band,-i*.068,.843,i*.121,.055,.038,.007,dark)
    const strap=[[.11,.026,i*.164],[.126,.176,i*.119],[.126,.408,i*.116],
      [.09,.521,i*.108],[.003,.553,i*.107],[-.098,.514,i*.107],[-.151,.41,i*.049],
      [-.154,.343,i*.035],[-.143,.208,i*.106],[-.116,.037,i*.156]]
    tube(vestRig,strap,.026,harness)
    box(vestRig,.146,.28,i*.115,.019,.07,.063,graphite,.005)
    box(vestRig,.158,.28,i*.115,.007,.037,.045,steel)
    tube(belt,[[-.105,1.012,i*.146],[-.079,.945,i*.205],[-.062,.854,i*.222]],.023,harness)
  }
  box(vestRig,.155,.336,0,.021,.043,.245,dark,.006)
  box(vestRig,.168,.336,0,.023,.055,.068,steel,.004)
  box(vestRig,-.158,.406,0,.033,.107,.113,navy,.012)
  loop(vestRig,-.192,.415,0,.043,.012,steel)
  // The web lanyard runs from the dorsal D-ring to the basket anchor.
  const lanyard=[[-.723,1.356,-.058],[-.812,1.272,-.117],[-.876,1.098,-.169],
    [-.949,.907,-.151],[-.988,.783,-.082]]
  tube(work,lanyard,.019,harness)
  tube(work,lanyard.map(([u,h,v])=>[u,h,v-.017]),.007,rail)
  for(const [u,h,v] of [[-.735,1.345,-.058],[-.979,.792,-.076]]){
    const hook=loop(work,u,h,v,.034,.009,dark)
    hook.scale.y=1.81;hook.rotation.z=-.57
    rod(work,[u-.012,h-.047,v-.005],[u+.036,h+.022,v-.005],.009,steel)
  }
  const pack=box(work,-.853,1.166,-.151,.076,.16,.067,dark,.012)
  pack.rotation.z=-.34
  box(work,-.853,1.166,-.186,.056,.087,.007,white,.003).rotation.z=-.34

  // The right glove turns the existing lever. The other keeps the bottle
  // just below the port without touching the outlet or entering the stream.
  const control=sub(work,0,y+.14-deck,z-pivot.z)
  const valveHand=hand(ctx,control,-.17,.014,0,1)
  const bottle=sub(work)
  const clear=new T.MeshPhongMaterial({color:0x9fcfdf,opacity:.36,transparent:true,side:T.DoubleSide,depthWrite:false})
  drum(bottle,0,.104,0,.077,.197,clear,40)
  rod(bottle,[0,.2,0],[0,.234,0],.077,clear,.034,40)
  drum(bottle,0,.243,0,.034,.029,clear,40)
  for(const h of [.239,.247,.255])drum(bottle,0,h,0,.037,.005,steel)
  drum(bottle,0,.006,0,.076,.009,white,40)
  const liquid=drum(bottle,0,.06,0,.072,1,0x08a8af,40)
  const stream=drum(work,0,tip,0,.011,1,0x0fb9d0)
  const tag=sub(bottle)
  tag.rotation.y=pi-.29
  add(tag,new T.CylinderGeometry(.078,.078,.069,22,1,true,-1.2,2.4),white,0,.147,0)
  sign(tag,0,.147,.079,.146,.054,s.fault?'PG25-081':id,'#fff',s.fault?'#ba4e20':'#124359')
  oval(bottle,-.081,.079,-.009,.046,.059,.046,glove)
  for(let j=0;j<4;j++){
    const h=.033+j*.022
    tube(bottle,[[-.079,h,-.018],[-.075,h,-.042],[-.044,h,-.072],[.008,h,-.08]],.011,glove)
    oval(bottle,.008,h,-.08,.012,.011,.011,rubber)
  }
  tube(bottle,[[-.078,.094,-.016],[-.063,.12,.058],[.004,.115,.08]],.017,glove)
  const wrist=V(),handTarget=V(),grip=V(-.114,.077,-.018)
  function update(t){
    const time=held?5:s.sample?t:0
    const place=smooth(time/.78),withdraw=smooth((time-3.9)/.89)
    const inspect=smooth((time-4.6)/.86)
    const turn=smooth((time-.77)/.39)*(1-smooth((time-3.34)/.38))
    lever.rotation.y=control.rotation.y=-turn*pi/2
    // Slide clear of the closed handle before lowering the arm. Both
    // hands steady the bottle while the technician checks the sample.
    const release=smooth((time-3.81)/.35),steady=smooth((time-4.13)/.75)
    valveHand.rotation.y=turn*1.19+.46*steady
    const fill=smooth((time-1.025)/2.615)
    bottle.position.set(-.136*(1-place)-.115*withdraw,.995+.12*place-.077*withdraw+.22*inspect,
      -.166*(1-place)-.191*withdraw-.033*inspect)
    bottle.rotation.y=.27*inspect-.12*(1-place)
    const reach=bottle.position.x+.032
    valveHand.position.set(-.17-.146*release+steady*(reach+.316),
      .014+.062*release+steady*(bottle.position.y+.119-control.position.y-.076),
      steady*(bottle.position.z+.086-control.position.z))
    liquid.visible=fill>0;liquid.scale.y=.178*fill;liquid.position.y=.013+.089*fill
    const draw=smooth((time-.955)/.18)*(1-smooth((time-3.43)/.21))
    const length=tip-.013-bottle.position.y-.178*fill
    stream.visible=draw>.001
    stream.scale.set(.011*draw,length,.011*draw)
    stream.position.y=tip-length*.5
    wrist.copy(grip).applyQuaternion(bottle.quaternion).add(bottle.position)
    handTarget.set(-.065,-.015,0).applyQuaternion(valveHand.quaternion).add(valveHand.position)
      .applyQuaternion(control.quaternion).add(control.position)
    pose(wrist,handTarget,.36-.467*smooth(time/.64)+.399*smooth((time-1.01)/.52)
      -.365*smooth((time-3.04)/.41)+.547*smooth((time-3.56)/.8)-.214*inspect,
      -.126*turn+.302*withdraw)
  }
  update(0)
  const labels=[['Air separator',...parts.air.spot],['Drain DV-02',x,y,z-.088],['PG25 sample',x+.03,deck+1.22,z+.04]]
  return {group,view:[-.41,.144,1],labels,focusBox:[[x-1.22,deck-.12,z-.51],[x+1.5,6.34,z+.545]],update}
}

// The same two cabinets as the pod, viewed from the service side. A larger
// HMI on CDU A keeps the interaction legible at the walkthrough scale.
export function startup(s){
  const ctx=studio(),{group,sub,box,rod,axle,oval,art}=ctx
  const pair=sub(group,-1.82,0,-6.555)
  pair.rotation.y=pi/2
  const source=build({commissioning:true}).group
  for(const m of [...source.children]){
    const {id,layer}=m.userData
    if(!/^cdu[AB]$/.test(id)||layer==='interior'||layer==='inside')continue
    if(m.material.map&&layer==='leaf'&&m.userData.side===1)continue
    pair.add(m)
  }
  pair.add(connections({step:11}).group)
  // Collector ends above the cutaway remain connected when orbiting out.
  for(const [d,h,c] of [[-.575,4.60,blue],[-1.395,5.28,hot]]){
    rod(group,[-4.1,h,d],[.49,h,d],.146,c,.146,28)
    for(const x of [-4.1,-3.64,-1.82,0,.49]){
      rod(group,[x-.042,h,d],[x+.042,h,d],.161,steel,undefined,28)
      rod(group,[x-.012,h,d],[x+.012,h,d],.164,graphite,undefined,28)
    }
  }
  // Only the A cabinet is being commissioned in this example.
  const lightA=new T.MeshBasicMaterial()
  for(const y of [2.068,2.004,1.94])box(group,-.439,y,-.05,.4,.017,.009,graphite)
  box(group,-.438,1.839,-.046,.404,.081,.018,dark,.008)
  box(group,-.438,1.839,-.033,.351,.039,.012,lightA,.005)
  box(group,-3.195,1.975,0,.517,.332,.006,dark)
  const X=.445,Y=1.917,Z=.078
  box(group,X,Y,-.005,.807,.585,.101,graphite,.026)
  box(group,X,Y,.049,.796,.578,.055,dark,.023)
  box(group,X,Y,.076,.748,.503,.003,trim,.005)
  for(const i of [-1,1])for(const j of [-1,1]){
    axle(group,X+i*.376,Y+j*.264,.076,.009,.005,silver,8)
  }
  const display=art(group,X,Y,Z,.72,.48,()=>{})
  const panel=display?.material.map.image
  const g=panel?.getContext('2d')
  // The touchscreen and fingertip share a coordinate system. Every drag and
  // tap begins and ends at rest, with distinct approach and release arcs.
  const ease=t=>{
    t=Math.min(1,Math.max(0,t))
    return t*t*t*(10+t*(-15+t*6))
  }
  const mix=(u,a,b)=>a+(b-a)*u
  const motions=[
    {from:1.10,to:1.35,x:157,title:'Site profile',key:'Load',done:'Loaded'},
    {from:2.43,to:3.61,x:96,end:262,title:'Supply temp.'},
    {from:4.42,to:5.57,x:277,end:154,title:'ΔP target'},
    {from:6.91,to:7.19,x:195,title:'Settings',key:'Apply',done:'Applied'},
    {from:8.99,to:9.28,x:256,title:'Enable unit',key:'Start',done:'Starting'}
  ]
  const yTouch=254,rTip=.012
  const xPanel=x=>X+.72*(x/512-.5)
  const yPanel=Y+.48*(.5-yTouch/341)
  const pointer=(m,t)=>mix(ease((t-m.from-.09)/(m.to-m.from-.18)),m.x,m.end??m.x)
  function drawScreen(t){
    if(!g)return
    const m=motions[Math.floor(t/2)]
    const text=(txt,x,y,size,col,max)=>{
      g.font='bold '+size+'px Arial, sans-serif'
      g.textBaseline='middle';g.textAlign='center';g.fillStyle=col
      g.fillText(txt,x,y,max)
    }
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
    const disc=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,pi*2);g.fillStyle=c;g.fill()}
    const line=(pts,c,w)=>{
      g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.strokeStyle=c;g.beginPath()
      for(const [x,y] of pts)g.lineTo(x,y)
      g.stroke()
    }
    rect(0,0,512,341,'#0d293b')
    rect(0,0,512,78,'#1b435b')
    text('CDU A',99,42,43,'#f4fcff',169)
    const run=t>=10,starting=t>=9.2&&!run
    disc(287,39,13,run?'#68fcc4':'#f9be53')
    text(run?'Online':starting?'Starting':'Ready',402,42,39,run?'#82ffce':'#ffe4ac',179)
    text(m?.title??'Running',256,146,61,'#f1f8fb',457)
    if(m){
      const mark=pointer(m,t),down=t>=m.from&&t<=m.to,done=t>m.to
      if(m.end){
        // The thumb shows relative movement, with no implied operating value.
        for(let j=0;j<=8;j++)rect(55+50*j,292,4,13,'#7497a8')
        line([[54,yTouch],[458,yTouch]],'#426375',19)
        line([[54,yTouch],[mark,yTouch]],'#39d9bf',19)
        disc(mark,yTouch,down?36:29,'#d7fbf5')
        disc(mark,yTouch,19,'#00ad97')
      }else{
        const width=248
        rect(m.x-width/2,204,width,100,done?'#0d725d':down?'#19b294':'#008476')
        text(done?m.done:m.key,m.x,yTouch+4,55,'#fff',215)
      }
      if(down||t>m.to&&t<m.to+.3){
        const alpha=1-smooth((t-m.to)/.3)
        g.globalAlpha=alpha
        g.beginPath();g.arc(mark,yTouch,34+15*ease((t-m.from)/.23),0,2*pi)
        g.strokeStyle='#acfff0';g.lineWidth=4;g.stroke();g.globalAlpha=1
      }
      if(done&&m.key!=='Start'){
        line([[419,191],[432,204],[458,177]],'#70ffcb',8)
      }
    }else{
      // A short, live response trace after the controller changes state.
      for(const y of [215,263,311])rect(45,y,422,2,'#28495b')
      const pts=[]
      for(let x=0;x<425;x+=3){
        const y=301-67*smooth((x-31)/98)+4*Math.sin(.071*x-3*t)+1.6*Math.sin(.23*x-t)
        pts.push([x+45,y])
      }
      line(pts,'#62f5ce',7)
    }
    display.material.map.needsUpdate=true
  }

  const person=studio(),body=person.group,pose=technician(person,[0,0,0])
  // Move the shoulders, head and sleeves about the belt as a single rig.
  // The boot and trouser group remains on the floor through every reach.
  const stance=sub(group,-.125,0,.50)
  stance.rotation.y=1.025
  const waist=sub(stance,0,.965,0)
  const legs=body.children[0].children[0]
  stance.add(legs)
  waist.add(body);body.position.y=-.965

  // The fingertip sphere is tangent to the glass at contact. The wrist's
  // location is taken from this same articulated hand for the elbow solve.
  const finger=sub(group)
  oval(finger,0,0,0,rTip,rTip,rTip,rubber)
  rod(finger,[0,0,0],[-.012,-.014,.037],.0115,glove,.013)
  oval(finger,-.012,-.014,.037,.013,.014,.014,glove)
  rod(finger,[-.012,-.014,.037],[-.032,-.049,.079],.013,glove,.016)
  oval(finger,-.041,-.067,.098,.049,.046,.044,glove)
  rod(finger,[-.064,-.103,.142],[-.036,-.068,.102],.037,glove,.046)
  for(let i=0;i<3;i++){
    const x=-.021+i*.018,y=-.062-i*.009
    rod(finger,[x-.009,y-.007,.091],[x+.009,y+.008,.056],.012,glove)
    oval(finger,x+.009,y+.008,.056,.012,.013,.012,glove)
    rod(finger,[x+.009,y+.008,.056],[x-.004,y-.014,.051],.011,glove,.01)
    oval(finger,x-.004,y-.014,.051,.011,.012,.011,rubber)
  }
  oval(finger,-.069,-.064,.079,.019,.034,.021,glove).rotation.z=-.32
  const wrist=V(),offset=V(-.064,-.103,.142)
  const pad=person.sub(body)
  person.box(pad,0,0,0,.023,.254,.183,dark,.011)
  person.box(pad,-.013,0,0,.004,.23,.164,white)
  for(let i=0;i<5;i++)person.box(pad,-.017,.057-.031*i,0,.004,.009,.11,graphite)
  person.box(pad,-.017,.091,0,.005,.015,.122,teal)
  const left=hand(person,pad,-.024,-.07,-.087,-1)
  left.rotation.z=.39
  const brace=V(),rest=V(.13,1.256,.312),touchZ=Z+rTip
  const a=V(),b=V(),aim=V()
  function gesture(t){
    const current=motions.find(m=>t>=m.from&&t<=m.to)
    if(current)return aim.set(xPanel(pointer(current,t)),yPanel,touchZ)
    const next=motions.find(m=>m.from>t)
    const last=motions[next?motions.indexOf(next)-1:motions.length-1]
    if(last)a.set(xPanel(last.end??last.x),yPanel,touchZ)
    else a.copy(rest)
    if(next)b.set(xPanel(next.x),yPanel,touchZ)
    else b.copy(rest)
    const u=ease((t-(last?.to??.18))/((next?.from??10.55)-(last?.to??.18)))
    const arc=4*u*(1-u)
    aim.lerpVectors(a,b,u)
    if(!last||!next){
      aim.x+=.062*arc
      aim.y+=.071*arc
      aim.z+=.039*arc
    }else{
      aim.y-=(t>5.55?.082:.041)*arc
      aim.z+=(t>5.55?.149:.095)*arc
      aim.x+=(next.end?-.036:.043)*arc
    }
    return aim
  }
  function update(t){
    const touch=gesture(t)
    const reach=smooth((.315-touch.z)/.228)
    const read=smooth((t-11.11)/.88)+1-smooth((t-.02)/.68)
    const arc=ease((t-.15)/.88)-ease((t-9.3)/1.15)
    const lateral=touch.x-.275
    const rhythm=Math.sin(t*pi/2)
    waist.rotation.set(.032*reach+.045*lateral,-.26*lateral-.044*arc,-.057*reach-.041*read-.007*rhythm)
    pad.position.set(.261-.043*read,1.187+.166*read+.008*rhythm,-.239-.068*read)
    pad.rotation.set(.08,.34*read,-.52-.27*read)
    brace.set(-.08,-.082,-.097).applyQuaternion(pad.quaternion).add(pad.position)
    finger.position.copy(touch)
    finger.rotation.set(-.73*(1-arc)+.072*reach,-.59*lateral+.125*(1-reach),-.104+.111*reach)
    wrist.copy(offset).applyQuaternion(finger.quaternion).add(touch)
    body.worldToLocal(wrist)
    pose(brace,wrist,.395*read-.306*(1-read)+.062*reach+.02*rhythm,.388*read-.15-.51*lateral)
    lightA.color.set(t>=10?0x38d495:0xffbe4a)
    drawScreen(t)
  }
  update(0)
  const labels=[['CDU A',-.44,2.27,-.039],['Touch panel',.76,2.23,.06]]
  return {group,view:[.289,.045,1],labels,focusBox:[[-.93,.88,-.34],[1.105,2.764,.929]],update}
}
