// Track distance from the physical inlet, in metres. Visibility splits a
// route into draw spans but never changes its phase, pitch or speed.
function ramp(a,b,v){
 const t=Math.min(1,Math.max(0,(v-a)/(b-a)))
 return t*t*(3-2*t)
}
export function projectArrows({routes,view,normal,R,U,draw,rx,ry,visible,related,low}){
 const spans=[],ends=[],scale=view.scale
 const {target,cx,cy}=view
 const ox=cx-target.dot(R)*scale,oy=cy+target.dot(U)*scale
 for(const route of routes){
  const {id,path,lengths,total,r,mode,layer}=route
  if(route.stopped||!visible(route)||mode==='bypass'&&!low)continue
  const small=mode==='internal'||layer==='inside'
  let from=0,to=total
  if(!low&&mode==='supply')to-=5.54-(4.22-.266)
  if(!low&&mode==='return')from=5.54-(4.22+.266)
  const size=Math.max(small?1.85:2.45,Math.min(scale*r*.46,9))
  const dim=!related(id,layer,route)
  const ink=mode==='bypass'?'#07466a':dim?'#586b7b':'#fff'
  const alpha=dim?.42:.98
  const pitch=small?.34:mode==='bypass'?.44:r>.1?.96:.79
  const speed=mode==='rack'?(low?.104:.36):mode==='bypass'?.38:mode==='internal'?.224:.53
  // Nested spacings add intermediate arrows as the user zooms in.
  let divisions=1
  while(pitch*scale>112*divisions&&divisions<8)divisions*=2
  const gap=pitch/divisions
  let run=null
  function finish(){
   if(run&&run.len>Math.max(4.2,size*1.95)){
    spans.push({...run,id,gap,divisions,ink,alpha,size,speed,mode})
   }
   run=null
  }
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],len=lengths[i]-lengths[i-1]
   if(len<=1e-6||lengths[i]<from||lengths[i-1]>to)continue
   const start=Math.max(0,(from-lengths[i-1])/len),end=Math.min(1,(to-lengths[i-1])/len)
   if(end-start<1e-5)continue
   const x0=ox+a.dot(R)*scale,y0=oy-a.dot(U)*scale
   const dx=ox+b.dot(R)*scale-x0,dy=oy-b.dot(U)*scale-y0
   const px=Math.hypot(dx,dy),proj=px/(scale*len)
   const da=a.dot(normal),dz=b.dot(normal)-da
   if(proj<.12&&len>r*2){
    const t=dz>0?end:start,x=x0+t*dx,y=y0+t*dy
    if(draw.owner(x*rx,y*ry)===id&&Math.abs(draw.depth(x*rx,y*ry)-da-dz*t)<r*1.75){
     if(!ends.some(m=>Math.hypot(m.x-x,m.y-y)<size*3))ends.push({x,y,id,size,ink,alpha:alpha*(1-ramp(.065,.12,proj)),toward:dz>0})
    }
    if(proj<.055){finish();continue}
   }
   if(px<.0001)continue
   const n=Math.max(1,Math.ceil((end-start)*px/2.7)),seg=(end-start)*px/n
   const front=r/Math.max(proj,.078),unit=px/len,step=(end-start)*len/n
   for(let j=0;j<n;j++){
    const t=start+(j+.5)/n*(end-start),x=x0+t*dx,y=y0+t*dy
    const owner=draw.owner(x*rx,y*ry),depth=draw.depth(x*rx,y*ry)
    const delta=depth-da-dz*t
    if(owner!==id||delta>front*1.57+.008||delta<-.013){finish();continue}
    const s=lengths[i-1]+t*len
    if(!run)run={len:0,points:[],start:s-.5*step}
    run.points.push({x,y,dx:dx/px,dy:dy/px,t:run.len+.5*seg,s,unit})
    run.end=s+.5*step
    run.len+=seg
   }
  }
  finish()
 }
 return {spans,ends}
}
export function paintArrows(ctx,field,clock){
 ctx.lineCap='round';ctx.lineJoin='round'
 const stroke=(ink,w)=>{
  ctx.strokeStyle=ink==='#fff'?'rgba(9,32,48,.28)':'rgba(255,255,255,.75)'
  ctx.lineWidth=w+1.1;ctx.stroke();ctx.lineWidth=w;ctx.strokeStyle=ink;ctx.stroke()
 }
 function arrow(x,y,dx,dy,ink,w,alpha){
  ctx.globalAlpha=alpha
  ctx.beginPath()
  ctx.moveTo(x-dx*.65+dy*.78,y-dy*.65-dx*.78)
  ctx.lineTo(x+dx*.58,y+dy*.58)
  ctx.lineTo(x-dx*.65-dy*.78,y-dy*.65+dx*.78)
  stroke(ink,w)
 }
 for(const {points,len,start,end,gap,divisions,size,ink,alpha,speed} of field.spans){
  const inset=Math.min(len*.31,size*1.34),w=Math.max(1.24,Math.min(4.25,size*.53))
  const visibility=ramp(Math.max(4.2,size*1.95),size*3.1,len)
  // Wrap only after a whole multiple of the coarsest spacing, so the
  // identity of the markers never flips at the end of an animation cycle.
  const phase=clock*speed%(gap*divisions*16)
  const first=Math.ceil((start-phase)/gap),last=Math.floor((end-phase)/gap)
  let idx=0,strongest=0
  for(let i=first;i<=last;i++){
   const s=phase+i*gap
   while(idx<points.length-2&&points[idx+1].s<s)idx++
   const a=points[idx],b=points[idx+1]||a,k=a===b?0:Math.min(1,Math.max(0,(s-a.s)/(b.s-a.s)))
   const pos=a.t+(b.t-a.t)*k
   // Every other chevron fades away when foreshortening brings them close.
   const rank=Math.min(divisions*16,(i&-i)||divisions*16)
   const spacing=gap*rank*(a.unit+(b.unit-a.unit)*k)
   const density=rank<divisions?ramp(56,82,spacing):ramp(size*2.35,size*4.65,spacing)
   const strength=density*ramp(0,inset,Math.min(pos,len-pos,(s-start)*a.unit,(end-s)*b.unit))
   if(strength<.008)continue
   strongest=Math.max(strongest,strength)
   const x=a.x+(b.x-a.x)*k,y=a.y+(b.y-a.y)*k,dx=size*(a.dx+(b.dx-a.dx)*k),dy=size*(a.dy+(b.dy-a.dy)*k)
   arrow(x,y,dx,dy,ink,w,alpha*strength*visibility)
  }
  // On very short exposed sections a faint fixed direction cue bridges
  // the time between moving markers without resetting the animation.
  if(strongest<.68){
   let j=0
   while(j<points.length-2&&points[j+1].t<len*.5)j++
   const a=points[j],b=points[j+1]||a,k=a===b?0:(len*.5-a.t)/(b.t-a.t)
   arrow(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,size*(a.dx+(b.dx-a.dx)*k),size*(a.dy+(b.dy-a.dy)*k),ink,w,alpha*visibility*(.68-strongest))
  }
 }
 // A pipe viewed directly down its axis has no planar direction.
 // The conventional dot / cross distinguishes flow toward / away.
 for(const {x,y,size,ink,alpha,toward} of field.ends){
  const a=Math.max(2.5,size)
  ctx.globalAlpha=alpha
  ctx.beginPath();ctx.arc(x,y,a,0,Math.PI*2)
  if(!toward)for(const s of [-1,1]){ctx.moveTo(x-.62*a,y+s*.62*a);ctx.lineTo(x+.62*a,y-s*.62*a)}
  stroke(ink,Math.max(1.05,a*.216))
  if(toward){ctx.fillStyle=ink;ctx.beginPath();ctx.arc(x,y,Math.max(1,a*.33),0,Math.PI*2);ctx.fill()}
 }
 ctx.globalAlpha=1
}
