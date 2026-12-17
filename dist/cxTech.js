import * as T from './three.js'
import {build} from './model.js'
import {connections} from './cxConnections.js'
import {RoundedBoxGeometry} from './rounded.js'

// Local +X is the technician’s forward direction, +Y is up. Dimensions in m.
const V=(...v)=>new T.Vector3(...v),up=V(0,1,0),pi=Math.PI
const smooth=n=>(n=Math.min(1,Math.max(0,n)),n*n*(3-2*n))
const helmet=0x0961ce,navy=0x1f384f, dark=0x102232, trim=0x38566a, rubber=0x192328, boot=0x704832,
  silver=0x9cb2c1, white=0xe0ebf1, steel=0xbacbd4, graphite=0x4c6574, gold=0xbf8d43,
  skin=0xb67651, shadow=0x875036, hair=0x412d24, vest=0xd7e845, tape=0xe8ecdc,
  blue=0x247eae, hot=0xd16a41, cyan=0x008880, teal=0x1eb39e, glove=0x165463, orange=0xf49023
function studio(){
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

function technician(ctx,base){
  const {group,sub,box,rod,drum,axle,tube,loft,oval}=ctx
  const worker=sub(group,...base)
  const hip=sub(worker)
  // Feet remain planted in a staggered stance.
  for(const i of [-1,1]){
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
  // Ridged hard hat, brim and headband.
  oval(head,-.005,.17,0,.142,.028,.127,dark)
  oval(head,-.006,.177,0,.147,.128,.13,helmet)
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

function hand(ctx,parent,x,y,z,sign){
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
  const brace=V(-.249,1.071,-.18),wrist=V(),pivotV=V(...pivot)
  function update(t){
    const u=Math.min(3,t)
    const swing=.39+.27*Math.cos(u*pi*3)
    lever.rotation.z=-swing
    const top=.911+.156*Math.tan(swing)
    piston.position.y=(top+.9)/2;piston.scale.y=top-.9
    wrist.set(-.608*Math.cos(swing)-.053,.608*Math.sin(swing)+.028,.01).add(pivotV)
    pose(brace,wrist,.248+.06*Math.cos(u*pi*3)-.044*smooth(t-3))
    needle.rotation.z=-angle(Math.max(0,Math.min(1,(s.pressure?.(t)??0)*(psi?s.target/full:1))))
  }
  update(0)
  return {group,update,port,gauge}
}

export function sampleScene(s){
  const ctx=studio(),{group,sub,box,drum,rod,axle,oval,tube,sign,add}=ctx
  const pose=technician(ctx,[-.523,0,1.202])
  const held=s.lab==='hold'||s.lab==='pass'||s.fault,id=s.sampleID||'PG25-009'
  // A close-up of branch A1. The technician stands on a grated work platform.
  // Its working surface is our local zero, 2 m above the pod floor.
  box(group,-.477,-.053,1.31,1.37,.105,.82,graphite,.02)
  box(group,-.477,-.018,1.31,1.38,.026,.83,orange)
  for(let i=0;i<25;i++)box(group,-1.138+.054*i,.001,1.31,.027,.008,.79,silver)
  for(const x of [-1.04,.005]){
    for(const z of [1.03,1.59]){
      box(group,x,-.485,z,.062,.784,.066,steel,.006)
      box(group,x,-.87,z,.126,.04,.126,graphite,.006)
    }
    box(group,x,-.68,1.31,.046,.042,.58,graphite)
  }
  for(const z of [1.03,1.59])rod(group,[-1.04,-.68,z],[.005,-.1,z],.017,silver)
  // Guardrails on the open sides of the grated platform.
  for(const x of [-1.125,.173]){
    for(const z of [.941,1.666]){
      drum(group,x,.509,z,.016,1.053,orange)
      drum(group,x,.033,z,.028,.08,graphite)
      oval(group,x,1.035,z,.017,.017,.017,orange)
    }
    for(const y of [.505,1.035])axle(group,x,y,1.30,.016,.733,orange)
    box(group,x,.048,1.30,.023,.108,.762,graphite,.004)
  }
  for(const z of [.941,1.666]){
    for(const y of [.505,1.035])rod(group,[-1.125,y,z],[.173,y,z],.016,orange)
    box(group,-.476,.048,z,1.296,.108,.023,graphite,.004)
  }
  for(const px of [-.532,0]){
    const trimColor=px===0?hot:blue
    drum(group,px,1.393,0,.064,1.45,trimColor)
    tube(group,[[px,2.115,0],[px,2.234,-.024],[px,2.319,-.111],[px,2.339,-.231],[px,2.339,-.515]],.064,trimColor)
    axle(group,px,2.339,-.435,.078,.058,steel)
    for(const y of [.695,1.39,1.78,2.032]){
      drum(group,px,y,0,.087,.064,silver)
      drum(group,px,y,0,.089,.018,trimColor)
    }
    // Ferrule, coupling and strain relief above the temporary jumper.
    drum(group,px,.637,0,.082,.09,graphite,12)
    drum(group,px,.567,0,.075,.117,steel)
    for(const h of [.519,.568,.615])drum(group,px,h,0,.078,.012,silver)
    drum(group,px,.46,0,.067,.101,rubber)
    for(const h of [.426,.45,.474])drum(group,px,h,0,.069,.009,trim)
    drum(group,px,1.585,0,.105,.22,silver)
    drum(group,px,1.585,0,.111,.076,trim)
    for(const dy of [-.092,.092])drum(group,px,1.585+dy,0,.107,.017,trimColor)
    axle(group,px,1.585,.135,.046,.135,graphite)
    box(group,px,1.585,.215,.255,.216,.15,navy,.018)
    box(group,px,1.585,.294,.221,.178,.022,trimColor,.009)
    axle(group,px,1.585,.312,.071,.019,dark)
    box(group,px,1.585,.324,.031,.111,.014,teal)
  }
  const loop=[[-.532,.46,0],[-.532,.393,0],[-.565,.163,.016],[-.62,-.132,.037],
    [-.65,-.408,.06],[-.605,-.619,.079],[-.47,-.784,.09],[-.266,-.855,.093],
    [-.062,-.784,.09],[.073,-.619,.079],[.118,-.408,.06],[.088,-.132,.037],
    [.033,.163,.016],[0,.393,0],[0,.46,0]]
  const hose=new T.CatmullRomCurve3(loop.map(p=>V(...p)))
  add(group,new T.TubeGeometry(hose,96,.058,16),0x008d86)
  box(group,-.532,1.933,.077,.262,.115,.032,navy,.008)
  sign(group,-.532,1.933,.094,.246,.103,'A1')
  drum(group,0,1.004,0,.099,.381,graphite)
  drum(group,0,.875,0,.113,.134,steel)
  drum(group,0,1.1,0,.116,.113,gold)
  axle(group,0,1.1,.152,.052,.148,trim)
  box(group,0,1.074,.223,.259,.257,.135,navy,.017)
  box(group,0,1.08,.309,.248,.238,.069,orange,.02)
  box(group,0,1.102,.346,.152,.083,.016,trim)
  // Integral service outlet, distinct from the main shutoff operator.
  const tip=.087,spout=1.172
  rod(group,[.073,1.523,0],[.173,1.523,0],.027,gold,.027,6)
  drum(group,.158,1.523,0,.044,.074,graphite,8)
  tube(group,[[.158,1.523,0],[.16,1.523,.28],[.152,1.523,.76],[tip,1.523,1.133],[tip,1.51,spout],[tip,1.461,spout]],.019,silver)
  for(const z of [.062,.369,.801,1.028])axle(group,z<.8?.159:z<1?.145:.101,1.523,z,.033,.041,z===.062?gold:graphite,8)
  const grip=sub(group,.107,1.572,1.023)
  drum(group,.107,1.523,1.023,.039,.092,gold,8)
  drum(grip,0,.014,0,.057,.033,cyan,12)
  const far=hand(ctx,grip,-.031,.036,0,-1)
  far.rotation.y=.32
  const bottle=sub(group)
  const clear=new T.MeshPhongMaterial({color:0xaad4e5,opacity:.27,transparent:true,side:T.DoubleSide,depthWrite:false})
  drum(bottle,0,.104,0,.071,.197,clear,40)
  rod(bottle,[0,.2,0],[0,.234,0],.071,clear,.034,40)
  drum(bottle,0,.243,0,.034,.029,clear,40)
  for(const h of [.239,.247,.255])drum(bottle,0,h,0,.037,.004,white)
  drum(bottle,0,.006,0,.07,.009,white,40)
  const liquid=drum(bottle,0,.06,0,.064,1,0x08a8af,40)
  const stream=drum(group,tip,1.374,spout,.007,1,0x11b4c3)
  add(bottle,new T.CylinderGeometry(.072,.072,.066,22,1,true,-.925,1.85),white,0,.143,0)
  const tag=sub(bottle)
  tag.rotation.y=.56
  sign(tag,0,.143,.073,.132,.053,s.fault?'PG25-081':id,'#fff',s.fault?'#ba4e20':'#124359')
  oval(bottle,-.073,.079,-.009,.046,.059,.046,glove)
  for(let j=0;j<4;j++){
    const h=.033+j*.022
    tube(bottle,[[-.073,h,-.018],[-.071,h,.036],[-.04,h,.066],[.015,h,.074]],.011,glove)
    oval(bottle,.015,h,.074,.012,.011,.011,rubber)
  }
  tube(bottle,[[-.072,.094,-.016],[-.057,.12,-.058],[.004,.115,-.076]],.017,glove)
  const near=V(),other=V()
  function update(t){
    const time=held?5:s.sample?t:0
    const place=smooth(time/.65),withdraw=smooth((time-3.35)/.65),lower=1-place+withdraw
    const fill=smooth((time-.78)/2.48)
    bottle.position.set(tip-.095*lower,1.146-.132*lower,spout+.114*lower)
    liquid.visible=fill>0;liquid.scale.y=.179*fill;liquid.position.y=.013+.0895*fill
    const draw=smooth((time-.67)/.17)*(1-smooth((time-3.07)/.18))
    grip.rotation.y=.99*draw
    stream.visible=draw>.01
    stream.scale.set(.007*draw,.302-.174*fill,.007*draw)
    stream.position.y=1.467-stream.scale.y*.5
    near.copy(bottle.position).add(V(-.108,.077,-.002))
    other.set(.015,1.609,1.015+.023*draw)
    pose(other,near,.251+.173*lower)
  }
  update(0)
  const labels=[['Branch isolation',0,1.585,.33],['Sample outlet',tip,1.481,spout],[s.fault?'ID mismatch':'PG25 sample',tip-.03,1.23,spout+.07]]
  return {group,view:[1.15,.264,1],labels,update}
}

// The same two cabinets as the pod, viewed from the service side. A larger
// HMI on CDU A keeps the interaction legible at the walkthrough scale.
export function startup(s){
  const ctx=studio(),{group,sub,box,rod,axle,oval,art,sign}=ctx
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
  const lightA=new T.MeshBasicMaterial(),lightB=new T.MeshBasicMaterial()
  for(const [x,light] of [[0,lightA],[-3.64,lightB]]){
    for(const y of [2.068,2.004,1.94])box(group,x-.439,y,-.05,.4,.017,.009,graphite)
    box(group,x-.438,1.839,-.046,.404,.081,.018,dark,.008)
    box(group,x-.438,1.839,-.033,.351,.039,.012,light,.005)
  }
  sign(group,-3.195,1.975,0,.517,.332,'CDU B')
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
  // Normalized bar positions illustrate a project profile, not setpoints.
  function drawScreen(t,phase,temp,dp){
    if(!g)return
    const w=panel.width,h=panel.height
    const text=(txt,x,y,size,col,max)=>{
      g.font='bold '+size+'px Arial, sans-serif'
      g.textBaseline='middle';g.textAlign='center';g.fillStyle=col
      g.fillText(txt,x,y,max)
    }
    const rect=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b)}
    const disc=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,pi*2);g.fillStyle=c;g.fill()}
    rect(0,0,w,h,'#102a3a')
    const a=t>=7.55,b=t>=9.52
    for(const [i,active,name] of [[0,a,'CDU A'],[1,b,'CDU B']]){
      const x=256*i
      rect(x,0,255,78,active?'#0a685f':'#214559')
      disc(x+40,40,13,active?'#6ff7bf':'#f9be53')
      text(name,x+147,44,42,'#f4fcff',172)
    }
    const titles=['Profile','Supply temp.','ΔP target','Start CDU A','Start CDU B','Running']
    text(titles[phase],256,147,64,'#f1f8fb',463)
    if(phase===1||phase===2){
      const x=(phase===1?temp:dp)*512
      rect(54,252,404,19,'#3b6378')
      rect(54,252,x-54,19,'#40d5be')
      for(let i=0;i<=8;i++)rect(53+i*50.5,291,4,13,'#7690ab')
      disc(x,261,30,'#d7fbf5');disc(x,261,16,'#00ad97')
    }else if(phase===5){
      // A single live trend line continues moving during the run check.
      g.lineWidth=7;g.strokeStyle='#53ebc6';g.beginPath()
      for(let x=0;x<432;x+=3){
        const y=285-57*smooth((x-30)/95)+5*Math.sin(.071*x-3*t)+2.5*Math.sin(.23*x-t)
        if(!x)g.moveTo(x+40,y);else g.lineTo(x+40,y)
      }
      g.stroke()
    }else{
      const x=phase===4?165:34
      rect(x,211,262,104,'#008679')
      const txt=phase===0?'Load':'Start'
      text(txt,x+131,268,55,'#fff',200)
    }
    display.material.map.needsUpdate=true
  }
  const person=studio(),body=person.group
  group.add(body)
  body.position.set(-.115,0,.515);body.rotation.y=1.045
  const pose=technician(person,[0,0,0])
  // A folded glove with the index finger extended to the active control.
  const finger=sub(group)
  oval(finger,-.037,-.069,.103,.052,.047,.046,glove)
  rod(finger,[-.064,-.105,.146],[-.033,-.066,.106],.037,glove,.045)
  rod(finger,[-.028,-.058,.082],[-.009,-.014,.046],.014,glove)
  rod(finger,[-.009,-.014,.046],[0,0,.011],.013,glove,.011)
  oval(finger,0,0,.011,.011,.012,.011,rubber)
  for(let i=0;i<3;i++){
    const x=-.023+i*.02
    rod(finger,[x,-.068,.091],[x+.017,-.061,.062],.013,glove,.012)
    oval(finger,x+.016,-.064,.061,.012,.018,.012,rubber)
  }
  oval(finger,-.071,-.065,.082,.015,.032,.019,glove).rotation.z=-.26
  const wrist=V(),offset=V(-.064,-.105,.146)
  const inv=body.quaternion.clone().invert()
  // A handheld work order stays clear of the touchscreen and door latches.
  const pad=person.sub(body,.313,1.16,-.197)
  pad.rotation.z=-.37
  person.box(pad,0,0,0,.028,.261,.19,dark,.013)
  person.box(pad,-.016,.002,0,.006,.231,.164,white)
  for(let i=0;i<5;i++)person.box(pad,-.021,.08-.032*i,0,.005,.009,.112,graphite)
  person.box(pad,-.021,.102,0,.005,.012,.12,teal)
  const left=hand(person,body,.307,1.108,-.274,-1)
  left.rotation.z=.53
  const brace=V(.24,1.066,-.261)
  let frame=-1
  function update(t){
    // At the end of the hold the hand returns to its exact starting pose.
    const a=t>=7.55,b=t>=9.52
    lightA.color.set(a?0x38d495:0xffbe4a);lightB.color.set(b?0x38d495:0xffbe4a)
    const phase=t<2?0:t<4?1:t<6?2:t<8?3:t<10?4:5
    const temp=.245+.32*smooth((t-2.58)/.92)
    const dp=.245+.211*smooth((t-4.59)/.88)
    const x1=.085+.72*temp,x2=.085+.72*dp
    const tap=(inAt,outAt)=>smooth((t-inAt+.48)/.48)*(1-smooth((t-outAt)/.43))
    const profile=tap(1.33,1.54),tempTap=tap(2.56,3.54),dpTap=tap(4.56,5.5)
    const startA=tap(7.43,7.58),startB=tap(9.4,9.56)
    const u=profile+tempTap+dpTap+startA+startB
    const x=.168*(1-u)+.318*(profile+startA)+x1*tempTap+x2*dpTap+.501*startB
    const y=1.501+.147*(smooth(t/.8)-smooth((t-10)/1.2))
    finger.position.set(x,y+(1.789-y)*u,.312-(.312-Z)*u)
    wrist.copy(finger.position).add(offset).sub(body.position).applyQuaternion(inv)
    pose(brace,wrist,-.25+.064*Math.cos(t*pi),.09-.14*u)
    const current=Math.floor(t*30)
    if(current!==frame){frame=current;drawScreen(t,phase,temp,dp)}
  }
  update(0)
  const labels=[['CDU A',-.44,2.27,-.039],['Touch panel',.76,2.23,.06]]
  return {group,view:[.289,.045,1],labels,focusBox:[[-.93,.88,-.34],[1.105,2.764,.929]],update}
}
