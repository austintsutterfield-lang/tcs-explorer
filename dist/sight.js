// The system meshes are stationary. Index their triangles once, then sample
// the front surface at each marker without reading pixels back from WebGL.
// Use the same geometry at every pixel ratio, even during a low-res drag.
import {Box3,Ray,Vector3} from './three.js'

export function sightLines(group){
 const v=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3()
 const ray=new Ray(),along=new Vector3(),across=new Vector3(),up=new Vector3()
 const pieces=[]
 for(const mesh of group.children){
   const g=mesh.geometry
   if(!g?.index||mesh.material.map)continue // Decals lie on their parent surface.
   const positions=g.attributes.position.array,index=g.index.array
   // Short consecutive runs preserve the locality of the pipe bends,
   // flanges and individual fittings even in a large batched mesh.
   for(let i=0;i<index.length;i+=60){
     const end=Math.min(i+60,index.length),box=new Box3()
     for(let j=i;j<end;j++)box.expandByPoint(v.fromArray(positions,index[j]*3))
     pieces.push({mesh,positions,index,start:i,end,box,center:box.getCenter(new Vector3())})
   }
 }
 function partition(items){
   if(items.length===1)return items[0]
   const box=new Box3()
   for(const item of items)box.union(item.box)
   const size=box.getSize(v),axis=size.x>size.y&&size.x>size.z?'x':size.y>size.z?'y':'z'
   items.sort((l,r)=>l.center[axis]-r.center[axis])
   const mid=items.length>>1
   return {box,axis,left:partition(items.slice(0,mid)),right:partition(items.slice(mid))}
 }
 const tree=partition(pieces)
 let limit,front,ix,iy,iz
 function visit(node){
   if(node.mesh&&!node.mesh.visible)return
   // All probes share an orthographic direction. Cull by distance and
   // visit the camera-facing half first, so hidden subtrees drop out early.
   const {min,max}=node.box,origin=ray.origin
   const x0=(min.x-origin.x)*ix,x1=(max.x-origin.x)*ix
   const y0=(min.y-origin.y)*iy,y1=(max.y-origin.y)*iy
   let enter=Math.max(Math.min(x0,x1),Math.min(y0,y1))
   const leave=Math.min(Math.max(x0,x1),Math.max(y0,y1))
   if(enter>limit||enter>leave)return
   const z0=(min.z-origin.z)*iz,z1=(max.z-origin.z)*iz
   enter=Math.max(enter,Math.min(z0,z1))
   if(enter>limit||enter>leave||enter>Math.max(z0,z1))return
   if(!node.mesh){
     if(along[node.axis]>0){visit(node.right);visit(node.left)}
     else{visit(node.left);visit(node.right)}
     return
   }
   const {mesh,positions,index,start,end}=node
   if(!mesh.visible||!mesh.material.visible)return
   for(let i=start;i<end;i+=3){
     a.fromArray(positions,index[i]*3)
     b.fromArray(positions,index[i+1]*3)
     c.fromArray(positions,index[i+2]*3)
     if(!ray.intersectTriangle(a,b,c,true,v))continue
     const z=ray.origin.distanceTo(v)
     if(z<limit){limit=z;front=mesh.userData}
   }
 }
 function surface(point,dx,dy){
   ray.origin.copy(point).addScaledVector(across,dx).addScaledVector(up,-dy).addScaledVector(along,40)
   limit=Infinity;front=null
   visit(tree)
   surface.depth=40-limit
   return front
 }
 return (camera,w)=>{
   const size=(camera.right-camera.left)/(camera.zoom*w)
   along.setFromMatrixColumn(camera.matrixWorld,2)
   across.setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(size)
   up.setFromMatrixColumn(camera.matrixWorld,1).multiplyScalar(size)
   ray.direction.copy(along).negate()
   ix=1/(ray.direction.x||1e-16);iy=1/(ray.direction.y||1e-16);iz=1/(ray.direction.z||1e-16)
   return surface
 }
}
