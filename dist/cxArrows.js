import * as T from './three.js'

// A filled pointer with a narrow dark keyline. The outline and face share
// one draw call and use the same geometry in WebGL and the CPU renderer.
function arrowGeometry(){
 const pos=[],colors=[],indices=[]
 function layer(z,color,w,h,neck,shaft,foot){
  const i=pos.length/3,c=new T.Color(color)
  for(const [x,y] of [[0,h],[-w,neck],[w,neck],[-shaft,neck],[shaft,neck],[-shaft,foot],[shaft,foot]]){
   pos.push(x,y,z)
   colors.push(c.r,c.g,c.b)
  }
  for(const k of [0,1,2,3,5,4,5,6,4])indices.push(i+k)
 }
 layer(0,0x12374d,.43,.54,-.075,.186,-.48)
 layer(.014,0xffffff,.312,.435,-.02,.124,-.42)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices)
 return geo
}
export function flowArrows(capacity){
 const mesh=new T.InstancedMesh(arrowGeometry(),new T.MeshBasicMaterial({vertexColors:true}),capacity)
 mesh.frustumCulled=false
 mesh.userData.ignoreFit=true
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 // Keep the original centres and tangents intact for paused orbit / zoom.
 const source=new Float32Array(capacity*16)
 let version=-1
 const eye=new T.Vector3(),across=new T.Vector3(),along=new T.Vector3()
 const pivot=new T.Vector3(),offset=new T.Vector3(),basis=new T.Matrix4()
 const inv=new T.Matrix4()
 mesh.orientFlow=(normal,pixel)=>{
  const a=mesh.instanceMatrix
  if(version!==a.version)source.set(a.array)
  mesh.updateWorldMatrix(true,false)
  eye.copy(normal).transformDirection(inv.copy(mesh.matrixWorld).invert())
  for(let i=0;i<mesh.count;i++){
   const k=16*i
   const r=Math.hypot(source[k],source[k+1],source[k+2])
   pivot.fromArray(source,k+12)
   along.fromArray(source,k+4).normalize()
   across.crossVectors(along,eye)
   const projected=across.length()
   // The columns of each route frame give pipe radius, forward tangent
   // and an optional end taper. Foreshortened spans fade to zero.
   const taper=Math.hypot(source[k+8],source[k+9],source[k+10])/r
   const gain=T.MathUtils.smoothstep(projected,.18,.54)*taper
   const length=gain*Math.min(22*pixel,Math.max(Math.min(.34,10.6*pixel),1.92*r))
   // Place the face across the near pipe wall with true depth testing,
   // so foreground fittings hide arrows on pipes behind them.
   const slope=Math.max(.18,projected)
   across.normalize().multiplyScalar(length)
   along.multiplyScalar(length/slope)
   pivot.addScaledVector(eye,1.065*r/slope)
   offset.copy(eye).multiplyScalar(length)
   basis.makeBasis(across,along,offset).setPosition(pivot)
   mesh.setMatrixAt(i,basis)
  }
  a.needsUpdate=true;version=a.version
 }
 return mesh
}
export function orientFlow(scene,cam,height){
 if(!height)return
 const normal=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,2)
 const pixel=(cam.top-cam.bottom)/cam.zoom/height
 scene.traverseVisible(o=>{if(o.orientFlow)o.orientFlow(normal,pixel)})
}

// Moving markers for pump and skid hoses. Travel follows the real curve,
// with a small end clearance on short runs between couplings.
export function hoseArrows(group,runs){
 const up=new T.Vector3(0,1,0),pointer=new T.Object3D(),axis=new T.Vector3()
 const arrows=flowArrows(runs.reduce((n,p)=>n+p.count,0))
 group.add(arrows)
 return t=>{
  let i=0
  for(const p of runs){
   if(p.active&&!p.active(t))continue
   const {curve,r,count,speed}=p
   for(let j=0;j<count;j++){
    const u=(t*speed+j/count)%1
    const gain=T.MathUtils.smoothstep(Math.min(u,1-u)*count,.02,.16)
    if(!gain)continue
    curve.getPointAt(u,pointer.position)
    curve.getTangentAt(u,axis)
    pointer.quaternion.setFromUnitVectors(up,axis)
    pointer.scale.set(r,r,r*gain)
    pointer.updateMatrix()
    arrows.setMatrixAt(i++,pointer.matrix)
   }
  }
  arrows.count=i
  arrows.instanceMatrix.needsUpdate=true
 }
}
