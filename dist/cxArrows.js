import * as T from './three.js'

// The same rounded, open chevron as the Equipment view. A single filled
// contour keeps the stroke smooth in both renderers, including on curves.
// Cutaway markers travel along local +X. Route frames use local +Y.
export function chevronGeometry(size=1){
 const shape=new T.Shape(),pi=Math.PI,angle=Math.atan2(.78,1.23),r=.265
 shape.moveTo(.58-r/Math.sin(angle),0)
 shape.lineTo(-.65-r*Math.sin(angle),-.78+r*Math.cos(angle))
 shape.absarc(-.65,-.78,r,angle+pi/2,angle+3*pi/2)
 shape.absarc(.58,0,r,angle-pi/2,pi/2-angle)
 shape.absarc(-.65,.78,r,pi/2-angle,3*pi/2-angle)
 shape.closePath()
 return new T.BufferGeometry().copy(new T.ShapeGeometry(shape,4)).scale(size,size,1)
}
export function flowArrows(capacity){
 const mesh=new T.InstancedMesh(chevronGeometry().rotateZ(Math.PI/2),new T.MeshBasicMaterial({color:0xffffff}),capacity)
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
   // Scale to the bore. Keep a fine stroke visible in the wide view,
   // with a lower limit that still fits the narrow hoses on mobile.
   const minimum=Math.min(2.55*pixel,Math.max(1.6*pixel,.87*r))
   const length=gain*Math.min(9*pixel,Math.max(minimum,.46*r))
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
