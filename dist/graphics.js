// Both renderers share the same geometry, component IDs and lighting model.
// When the browser offers WebGL2, all mesh projection and lighting stay on
// the GPU. There is no pixel readback or new canvas allocation while orbiting.
import * as T from './three.js'
import {distance,headerEnd} from './arrows.js'
import {makeSoftware} from './software.js'

const vertex=`
uniform vec3 sight;
uniform vec3 base;
uniform float metal;
uniform float floorShade;
varying vec3 pigment;
varying vec2 tex;
#ifdef PIPE
attribute vec4 course;
varying vec4 path;
varying vec3 radiusVector;
uniform float radius;
#endif
void main(){
 vec4 world=modelMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*viewMatrix*world;
 tex=uv;
 vec3 n=normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));
 pigment=base;
 if(metal>=0.){
   vec3 light=normalize(vec3(-4.,9.,5.));
   float diffuse=.708+.105*n.y+.338*max(0.,dot(n,light))+.135*max(0.,dot(n,vec3(.86,.40,-.31)));
   float contact=max(0.,1.-world.y/.52)*floorShade;
   float rim=pow(max(0.,1.-abs(dot(n,sight))),3.);
   float spec=pow(max(0.,dot(n,normalize(sight+light))),16.);
   float strip=pow(max(0.,dot(n,normalize(vec3(sight.x-.9,0.,sight.z+.43)))),16.);
   float gloss=(spec*(.6+.4*spec)*(23.5+33.*metal)+rim*(7.+metal*14.)+strip*(3.+metal*32.))/255.;
   pigment=base*(diffuse*(1.-.17*contact*contact)+rim*.095-.034*metal)+gloss*vec3(1.,1.025,1.08);
 }
 #ifdef PIPE
 path=course;
 radiusVector=normal*radius;
 #endif
}`

const fragment=`
varying vec3 pigment;
varying vec2 tex;
uniform float wash;
#ifdef LEAF
uniform float opacity;
#endif
#ifdef DECAL
uniform sampler2D label;
#endif
#ifdef PIPE
uniform vec3 sight;
uniform float pixelsPerMetre;
uniform float radius;
uniform vec2 limits;
uniform float phase;
uniform float spacing;
uniform float flowGain;
uniform float endGlow;
uniform float tee;
varying vec4 path;
varying vec3 radiusVector;
// Draw a screen-facing chevron on the actual tube surface. Its longitudinal
// coordinate is measured along the pipe, independent of zoom and visibility.
float marker(){
 vec3 axis=normalize(path.xyz);
 float slope=dot(axis,sight);
 vec3 proj=axis-sight*slope;
 float rate=length(proj);
 if(rate<.035)return 0.;
 vec3 along=proj/rate;
 float px=pixelsPerMetre;
 float scale=clamp(radius*px*.46,1.95,9.);
 float across=abs(dot(radiusVector,cross(sight,along)))*px;
 if(across>scale*1.4+1.)return 0.;
 float s=path.w+dot(radiusVector,along)/rate;
 float edge=min(s-limits.x,limits.y-s);
 // A signed tee distance identifies the two ends without clipping the
 // active upstream markers as the bypass starts or stops passing flow.
 float weight=flowGain;
 if(tee!=0.)weight*=mix(endGlow,1.,smoothstep(0.,.058,tee>0.?tee-s:s+tee));
 float level=clamp(ceil(log2(spacing*px/112.)),0.,3.);
 float gap=spacing/exp2(level);
 float travel=gap*rate*px;
 float offset=mod(s-phase+gap*.5,gap)-gap*.5;
 // Thin a dense lattice by powers of two, keeping each surviving mark
 // attached to the same physical location as magnification changes.
 float index=round((s-phase)/gap);
 float dense=clamp(log2(max(1.,4.4*scale/travel)),0.,4.);
 float fade=1.-smoothstep(0.,1.,fract(dense));
 float stride=exp2(floor(dense));
 if(abs(mod(index+stride*.5,stride)-stride*.5)>.25)return 0.;
 if(abs(mod(index+stride,stride*2.)-stride)<.25)fade=1.;
 // Add halfway markers gradually when a long span fills the screen.
 if(level>0.&&mod(index,2.)>.5)fade*=smoothstep(56.,83.,gap*px);
 vec2 p=vec2(offset*rate*px-.57*scale,across);
 vec2 b=vec2(-1.22,.8)*scale;
 float d=length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));
 float halfWidth=clamp(.263*scale,.68,2.1);
 return weight*fade*smoothstep(0.,scale,edge*px*rate)*smoothstep(.036,.115,rate)*(1.-smoothstep(halfWidth-.48,halfWidth+.48,d));
}
#endif
void main(){
 vec3 c=pigment;
 #ifdef DECAL
 vec4 sampleColor=texture2D(label,tex);
 if(sampleColor.a<.12)discard;
 c*=sampleColor.rgb;
 #endif
 c=mix(c,vec3(.957,.969,.973),wash);
 #ifdef PIPE
 if(limits.y>limits.x&&flowGain>0.)c=mix(c,wash>.1?vec3(.35,.42,.48):vec3(1.),marker()*(wash>.1?.48:1.));
 #endif
 #ifdef LEAF
 gl_FragColor=vec4(c,opacity);
 #else
 gl_FragColor=vec4(c,1.);
 #endif
}`

// Measure displayed frames. Some software GL drivers report hardware
// support but take much longer to render the scene than the CPU path.
let useCPU=false
const engines=new WeakMap()
function context(canvas){
 if(engines.has(canvas))return engines.get(canvas)
 if(useCPU)return null
 let gl
 try{
   gl=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})
 }catch{}
 const renderer=gl?new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true}):null
 engines.set(canvas,renderer)
 return renderer
}
function ground(scene){
 // A soft contact shadow under each support. Keep the plane clear elsewhere.
 const floor=document.createElement('canvas');floor.width=1280;floor.height=896
 const ctx=floor.getContext('2d')
 for(const [blur,alpha,dx,dy] of [[21,.12,.22,-.28],[13,.21,.035,-.025],[5,.19,0,0]]){
  ctx.filter='blur('+blur+'px)';ctx.fillStyle='rgba(16,31,45,'+alpha+')'
  for(const [x,z,w,h] of scene.userData.feet){
   ctx.beginPath()
   if(Math.abs(w-h)<.01)ctx.arc(640+(x+dx)*80,448+(z+dy)*80,40*w,0,2*Math.PI)
   else ctx.rect(640+(x+dx-w/2)*80,448+(z+dy-h/2)*80,w*80,h*80)
   ctx.fill()
  }
 }
 const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(floor),transparent:true,depthWrite:false})
 mat.map.colorSpace=T.SRGBColorSpace
 const shadow=new T.Mesh(new T.PlaneGeometry(16,11.2),mat)
 shadow.rotation.x=-Math.PI/2
 shadow.position.y=-.002
 return shadow
}

export function renderer(canvas,scene,dynamic=false){
 const engine=context(canvas)
 if(!engine)return makeSoftware(canvas,T,scene,{dynamic})
 const sceneGL=new T.Scene(),members=[],pipes=[],sight=new T.Vector3(),px={value:1}
 const V=value=>({value})
 if(!dynamic)sceneGL.add(ground(scene))
 // Keep source materials and userData intact. The same mesh IDs handle
 // pointer selection on both renderers. Only the geometry is shared.
 scene.traverse(m=>{
   if(!m.isMesh)return
   const orig=m.material,pipe=m.userData.route
   const metal=orig.isMeshBasicMaterial?-1:orig.metalness??Math.min(1,(orig.specular?.r||0)*5.9)
   const uniforms={sight:V(sight),base:V(new T.Color()),metal:V(metal),floorShade:V(dynamic?0:1),wash:V(0)}
   const defines={}
   if(m.userData.side){
     defines.LEAF=1
     uniforms.opacity=V(1)
   }
   if(orig.map){
     defines.DECAL=1
     orig.map.colorSpace=T.NoColorSpace
     uniforms.label=V(orig.map)
   }
   if(pipe){
     defines.PIPE=1
     const small=pipe.mode==='internal'||pipe.layer==='inside'
     const spacing=small?.34:pipe.mode==='bypass'?.44:pipe.r>.1?.96:.79
     Object.assign(uniforms,{radius:V(pipe.r),pixelsPerMetre:px,flowGain:V(1),endGlow:V(0),
      tee:V(headerEnd(pipe)*(pipe.mode==='return'?-1:1)),
      limits:V(new T.Vector2()),spacing:V(spacing),phase:V(0)})
     pipes.push({pipe,u:uniforms})
   }
   const shader={vertexShader:vertex,fragmentShader:fragment,defines,uniforms,side:orig.side}
   const material=new T.ShaderMaterial(shader)
   const copy=new T.Mesh(m.geometry,material)
   copy.frustumCulled=!dynamic
   copy.matrixAutoUpdate=false
   // While a leaf fades, resolve its nearest surface first. The handle,
   // liner and display then fade as a solid assembly without ghosting.
   let mask
   if(defines.LEAF){
     mask=new T.Mesh(m.geometry,new T.ShaderMaterial({...shader,transparent:true,colorWrite:false}))
     mask.matrixAutoUpdate=false
     mask.renderOrder=1
     copy.renderOrder=2
     sceneGL.add(mask)
   }
   sceneGL.add(copy)
   members.push({copy,m,u:uniforms,mask})
 })
 let lastCamera,lastWidth=0,lastHeight=0
 const ray=new T.Raycaster(),coord=new T.Vector2(),visible=[]
 function draw(camera,quick,clock=0,drive=null,ppm=1,sync=true){
   if(lastCamera!==camera||sync||dynamic){
     lastCamera=camera
     sight.setFromMatrixColumn(camera.matrixWorld,2).normalize()
     px.value=ppm
     scene.updateMatrixWorld(true)
     visible.length=0
     for(const {copy,m,u,mask} of members){
       let show=m.visible&&m.material.visible
       for(let p=m.parent;show&&p;p=p.parent)show=p.visible
       copy.visible=show
       if(mask){
         const opacity=m.material.opacity
         mask.visible=show&&opacity<1
         if(mask.visible){
           mask.matrix.copy(m.matrixWorld)
           mask.matrixWorldNeedsUpdate=true
         }
         u.opacity.value=opacity
         copy.material.transparent=opacity<1
       }
       if(!show)continue
       visible.push(m)
       copy.matrix.copy(m.matrixWorld)
       copy.matrixWorldNeedsUpdate=true
       u.base.value.copy(m.material.color).convertLinearToSRGB()
       u.wash.value=m.userData.wash||0
     }
     if(canvas.width!==lastWidth||canvas.height!==lastHeight){
       lastWidth=canvas.width;lastHeight=canvas.height
       engine.setViewport(0,0,lastWidth,lastHeight)
     }
   }
   for(const {pipe:{mode,total,stopped},u} of pipes){
     if(stopped){u.limits.value.set(0,0);continue}
     const open=drive?.open??0
     u.phase.value=distance(mode,clock,drive)%(16*u.spacing.value)
     u.flowGain.value=mode==='bypass'?open:1
     u.endGlow.value=open
     u.limits.value.set(0,total)
   }
   engine.render(sceneGL,camera)
 }
 draw.gpu=true
 let previous=0,slow=0,frames=0
 draw.overloaded=(time,animating)=>{
   if(useCPU)return true
   const dt=time-previous
   if(!animating||document.hidden||dt>3500){
     slow=previous=0
     return false
   }
   previous=time
   if(++frames<3||dt===time||dt>800)return false
   slow=dt>115?slow+3:dt>48?slow+1:Math.max(0,slow-2)
   return slow>=6
 }
 draw.fallback=()=>{
   useCPU=true
   const next=canvas.cloneNode(false)
   next.removeAttribute('data-engine')
   canvas.replaceWith(next)
   draw.dispose()
   engine.dispose();engine.forceContextLoss()
   engines.delete(canvas)
   return {canvas:next,draw:makeSoftware(next,T,scene,{dynamic})}
 }
 draw.owner=(x,y)=>{
   if(!lastCamera)return ''
   coord.set(2*x/canvas.width-1,1-2*y/canvas.height)
   ray.setFromCamera(coord,lastCamera)
   return ray.intersectObjects(visible,false)[0]?.object.userData.id||''
 }
 draw.dispose=()=>{for(const {copy,mask} of members){copy.material.dispose();mask?.material.dispose()}sceneGL.clear();engine.renderLists.dispose()}
 return draw
}
