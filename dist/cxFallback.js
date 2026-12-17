// Orthographic CPU renderer for the walkthrough. It accepts the actual 3D
// meshes, including repeated fittings, so orbit and point labels stay aligned
// on machines where a WebGL context cannot be created.
import * as T from './three.js'

export function software(canvas) {
  const ctx = canvas.getContext('2d', {alpha:true})
  const projection = new T.Matrix4(), lastProjection = new T.Matrix4()
  const combined = new T.Matrix4(), instance = new T.Matrix4(), normal = new T.Matrix3()
  const key = new T.Vector3(-4,8,5).normalize()
  const eye = new T.Vector3(), half = new T.Vector3(), strip = new T.Vector3()
  const n = new T.Vector3(), color = new T.Color(), tint = new T.Color()
  const fixed = [], moving = [], glass = []
  let records = new WeakMap(), maps = new WeakMap()
  let w=0, h=0, dpr=1, width=canvas.width, height=canvas.height
  let frame, pixels, zBuffer, still, stillZ, valid=false
  let scratch = new Float32Array(0), vertex = new Float32Array(0), lastFixed = []

  function setSize(x,y,style=true) {
    width=x; height=y
    // Bound the two full-size depth buffers even on a 4K display.
    const scale=Math.min(Math.max(1.7,dpr), Math.sqrt(1850000 / Math.max(x*y,1)))
    const W=Math.max(1,Math.round(x*scale)), H=Math.max(1,Math.round(y*scale))
    if (W!==w || H!==h) {
      canvas.width=w=W
      canvas.height=h=H
      valid=false
      if (ctx) {
        frame=ctx.createImageData(w,h)
        pixels=new Uint32Array(frame.data.buffer)
        zBuffer=new Float32Array(w*h)
        still=new Uint32Array(w*h)
        stillZ=new Float32Array(w*h)
      }
    }
    if (style && canvas.style) {
      canvas.style.width=x+'px'
      canvas.style.height=y+'px'
    }
  }

  function texture(map) {
    const cached=maps.get(map)
    if (cached?.version===map.version) return cached
    const image=map.image
    if (!image?.width || !image.height) return null
    try {
      const W=image.width,H=image.height
      const data=image.data || image.getContext('2d').getImageData(0,0,W,H).data
      const rec={data,W,H,version:map.version}
      maps.set(map,rec)
      return rec
    } catch { return null }
  }

  // Keep fixed hardware in a color/depth pair. An object that ever moves or
  // changes material is promoted to the dynamic pass for subsequent frames.
  function collect(mesh) {
    if (!mesh.isMesh || !mesh.material || !mesh.geometry?.attributes?.position?.count) return
    const geo=mesh.geometry, list=Array.isArray(mesh.material)
    const groups=list?geo.groups.length:1, count=mesh.isInstancedMesh?mesh.count:1
    let rows=records.get(mesh)
    if (!rows) records.set(mesh,rows=[])
    for(let i=0;i<count;i++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i,instance)
      for(let j=0;j<groups;j++) {
        const group=list?geo.groups[j]:null
        const m=list?mesh.material[group.materialIndex]:mesh.material
        if (!m?.visible || !m.colorWrite || m.opacity<=0) continue
        const start=Math.max(geo.drawRange.start,group?.start||0)
        const end=Math.min(geo.index?.count??geo.attributes.position.count,
          geo.drawRange.start+geo.drawRange.count,group?group.start+group.count:Infinity)
        if (!(end>start)) continue
        const k=i*groups+j
        let p=rows[k]
        if (!p) rows[k]=p={matrix:new T.Matrix4(),dynamic:false}
        const world=mesh.isInstancedMesh?combined.multiplyMatrices(mesh.matrixWorld,instance):mesh.matrixWorld
        color.copy(m.color||tint.set(0xffffff))
        if (mesh.instanceColor) {mesh.getColorAt(i,tint);color.multiply(tint)}
        if (m.emissive && m.emissiveIntensity>0) color.add(tint.copy(m.emissive).multiplyScalar(m.emissiveIntensity))
        const rgb=color.getHex(), pos=geo.attributes.position, norm=geo.attributes.normal
        const pv=pos.version??pos.data?.version, nv=norm?.version??norm?.data?.version
        const cv=geo.attributes.color?.version
        const ofs=m.map?.offset
        if (!p.dynamic && p.geo && (p.geo!==geo || p.mat!==m || p.rgb!==rgb ||
          p.pv!==pv || p.nv!==nv || p.cv!==cv || p.ox!==ofs?.x || p.oy!==ofs?.y || p.start!==start || p.end!==end || p.map!==m.map ||
          p.mapVersion!==m.map?.version || p.matVersion!==m.version || !p.matrix.equals(world))) {
          p.dynamic=true
        }
        p.matrix.copy(world)
        p.start=start; p.end=end; p.mat=m; p.geo=geo; p.rgb=rgb
        p.pv=pv; p.nv=nv; p.cv=cv; p.ox=ofs?.x; p.oy=ofs?.y; p.map=m.map; p.mapVersion=m.map?.version; p.matVersion=m.version
        if (m.transparent || !m.depthTest || !m.depthWrite) {
          const e=world.elements
          p.z=eye.x*e[12]+eye.y*e[13]+eye.z*e[14]
          p.order=mesh.renderOrder
          glass.push(p)
        } else if (p.dynamic) moving.push(p)
        else {
          if (lastFixed[fixed.length]!==p) valid=false
          fixed.push(p)
        }
      }
    }
  }

  function draw(p) {
    const {matrix,geo,mat:m,rgb,start,end}=p
    const {position:pos,normal:norm,uv}=geo.attributes
    const tex=uv && m.map && texture(m.map)
    const repeatX=m.map?.wrapS===T.RepeatWrapping, repeatY=m.map?.wrapT===T.RepeatWrapping
    const colors=m.vertexColors&&geo.attributes.color
    const M=combined.multiplyMatrices(projection,matrix).elements
    normal.getNormalMatrix(matrix)
    const back=(matrix.determinant()<0)!==(m.side===T.BackSide)
    const double=m.side===T.DoubleSide
    const R=rgb>>16,G=rgb>>8&255,B=rgb&255
    const metal=m.metalness??Math.min(1,(m.specular?.r||0)*5)
    const intensity=16+metal*36
    const lit=norm&&!m.isMeshBasicMaterial
    const opacity=m.transparent?Math.min(1,m.opacity):1
    if (scratch.length<pos.count*7) scratch=new Float32Array(pos.count*10)
    if (colors && vertex.length<pos.count*7) vertex=new Float32Array(pos.count*7)
    const data=scratch
    for(let i=0,k=0;i<pos.count;i++,k+=7) {
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      data[k]=(1+M[0]*x+M[4]*y+M[8]*z+M[12])*w*.5-.5
      data[k+1]=(1-M[1]*x-M[5]*y-M[9]*z-M[13])*h*.5-.5
      data[k+2]=M[2]*x+M[6]*y+M[10]*z+M[14]
      if (lit) {
        n.fromBufferAttribute(norm,i).applyNormalMatrix(normal)
        if (m.side===T.BackSide || double && n.dot(eye)<0) n.negate()
        const edge=1-Math.abs(n.dot(eye)),rim=edge*edge*edge
        const fill=Math.max(0,.86*n.x+.4*n.y-.31*n.z)
        data[k+3]=.67+.105*n.y+.36*Math.max(0,n.dot(key))+.16*fill+.09*rim
        let l=Math.max(0,n.dot(half)),s=Math.max(0,n.dot(strip))
        l*=l;l*=l;l*=l;l*=l
        s*=s;s*=s;s*=s;s*=s
        data[k+4]=l*(.5+.5*l)*intensity + rim*(7+metal*14) + s*(3+metal*28)
      } else {data[k+3]=1;data[k+4]=0}
      if (tex) {
        const X=uv.getX(i)*m.map.repeat.x+m.map.offset.x
        const Y=uv.getY(i)*m.map.repeat.y+m.map.offset.y
        data[k+5]=X*tex.W
        data[k+6]=(m.map.flipY?1-Y:Y)*tex.H
      }
      if (colors) {
        color.fromBufferAttribute(colors,i).convertLinearToSRGB()
        vertex[k]=color.r;vertex[k+1]=color.g;vertex[k+2]=color.b
      }
    }

    // Orthographic depth, light and UVs are affine across a triangle.
    // Rasterize half-open horizontal spans to avoid seams in glass surfaces.
    const idx=geo.index?.array
    for(let i=start;i+2<end;i+=3) {
      let a=(idx?idx[i]:i)*7, b=(idx?idx[i+1]:i+1)*7, c=(idx?idx[i+2]:i+2)*7
      const sign=(data[b]-data[a])*(data[c+1]-data[a+1])-(data[c]-data[a])*(data[b+1]-data[a+1])
      if (Math.abs(sign)<1e-7 || !double && (back?sign<0:sign>0)) continue
      if (data[b+1]<data[a+1]) {const t=a;a=b;b=t}
      if (data[c+1]<data[a+1]) {const t=a;a=c;c=t}
      if (data[c+1]<data[b+1]) {const t=b;b=c;c=t}
      const y=data[a+1], mid=data[b+1], bot=data[c+1]
      const ymin=Math.max(0,Math.ceil(y)),ymax=Math.min(h,Math.ceil(bot))
      if (ymax<=ymin) continue
      const x=data[a], mx=data[b], bx=data[c]
      if ((x<0&&mx<0&&bx<0)||(x>=w&&mx>=w&&bx>=w)) continue
      const u=mx-x,v=bx-x,f=mid-y,g=bot-y,det=u*g-v*f
      const ac=v/g,ab=f>0?u/f:0,bc=g>f?(bx-mx)/(g-f):0
      const du=g/det,dv=-f/det,eu=-v/det,ev=u/det
      const za=data[a+2],zu=data[b+2]-za,zv=data[c+2]-za
      const la=data[a+3],lu=data[b+3]-la,lv=data[c+3]-la
      const sa=data[a+4],su=data[b+4]-sa,sv=data[c+4]-sa
      const dz=du*zu+dv*zv, dl=du*lu+dv*lv, ds=du*su+dv*sv
      for(let j=ymin;j<ymax;j++) {
        const dy=j-y, xA=x+ac*dy, xB=j<mid?x+ab*dy:mx+bc*(j-mid)
        const lo=Math.max(0,Math.ceil(Math.min(xA,xB))), hi=Math.min(w,Math.ceil(Math.max(xA,xB)))
        if (hi<=lo) continue
        const U=du*(lo-x)+eu*dy,V=dv*(lo-x)+ev*dy
        let z=za+U*zu+V*zv,d=la+U*lu+V*lv,s=sa+U*su+V*sv
        const stop=j*w+hi
        let k=j*w+lo
        if (!tex && !colors && opacity===1 && m.depthTest && m.depthWrite) {
          for(;k<stop;k++,z+=dz,d+=dl,s+=ds) {
            if (z>zBuffer[k]+1e-7 || z>1 || z< -1) continue
            zBuffer[k]=z
            pixels[k]=0xff000000 | Math.min(255,R*d+s) | Math.min(255,G*d+s*1.025)<<8 | Math.min(255,B*d+s*1.08)<<16
          }
          continue
        }
        let u0=U,v0=V
        for(;k<stop;k++,z+=dz,d+=dl,s+=ds,u0+=du,v0+=dv) {
          if (m.depthTest && z>zBuffer[k]+1e-7 || z>1 || z< -1) continue
          let red=R,green=G,blue=B,alpha=opacity
          if (colors) {
            const w0=1-u0-v0
            red*=w0*vertex[a]+u0*vertex[b]+v0*vertex[c]
            green*=w0*vertex[a+1]+u0*vertex[b+1]+v0*vertex[c+1]
            blue*=w0*vertex[a+2]+u0*vertex[b+2]+v0*vertex[c+2]
          }
          if (tex) {
            let tx=data[a+5]+u0*(data[b+5]-data[a+5])+v0*(data[c+5]-data[a+5])
            let ty=data[a+6]+u0*(data[b+6]-data[a+6])+v0*(data[c+6]-data[a+6])
            if (repeatX) tx-=Math.floor(tx/tex.W)*tex.W
            if (repeatY) ty-=Math.floor(ty/tex.H)*tex.H
            const q=4*(Math.min(tex.H-1,Math.max(0,ty|0))*tex.W+Math.min(tex.W-1,Math.max(0,tx|0)))
            alpha*=tex.data[q+3]/255
            if (alpha<=0 || alpha<m.alphaTest) continue
            red*=tex.data[q]/255;green*=tex.data[q+1]/255;blue*=tex.data[q+2]/255
          }
          if (m.depthWrite) zBuffer[k]=z
          red=Math.min(255,red*d+s);green=Math.min(255,green*d+1.025*s);blue=Math.min(255,blue*d+1.08*s)
          if (alpha<1 && pixels[k]) {
            const old=pixels[k],under=(old>>>24)/255*(1-alpha),out=alpha+under
            red=(red*alpha+(old&255)*under)/out
            green=(green*alpha+(old>>8&255)*under)/out
            blue=(blue*alpha+(old>>16&255)*under)/out
            alpha=out
          }
          pixels[k]=Math.round(alpha*255)<<24 | blue<<16 | green<<8 | red
        }
      }
    }
  }

  function render(scene,camera) {
    if (!ctx) return
    if (!frame) setSize(width,height,false)
    scene.updateMatrixWorld()
    camera.updateWorldMatrix(true,false)
    eye.setFromMatrixColumn(camera.matrixWorld,2).normalize()
    half.copy(eye).add(key).normalize()
    strip.set(eye.x-.9,0,eye.z+.43).normalize()
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const settled=projection.equals(lastProjection)
    lastProjection.copy(projection)
    fixed.length=moving.length=glass.length=0
    scene.traverseVisible(collect)
    if (!settled || fixed.length!==lastFixed.length) valid=false
    if (valid) {
      pixels.set(still)
      zBuffer.set(stillZ)
    } else {
      pixels.fill(0)
      zBuffer.fill(Infinity)
      for(const p of fixed) draw(p)
      if (settled) {
        still.set(pixels); stillZ.set(zBuffer)
        lastFixed=fixed.slice()
        valid=true
      }
    }
    for(const p of moving) draw(p)
    glass.sort((a,b)=>a.order-b.order || a.z-b.z)
    for(const p of glass) draw(p)
    ctx.putImageData(frame,0,0)
  }
  return {
    render,setSize,
    setPixelRatio(v) {dpr=v||1;setSize(width,height,false)},
    dispose() {
      records=new WeakMap(); maps=new WeakMap()
      frame=pixels=zBuffer=still=stillZ=null
      fixed.length=moving.length=glass.length=lastFixed.length=0
      scratch=vertex=new Float32Array(0)
      w=h=0;valid=false
    }
  }
}
