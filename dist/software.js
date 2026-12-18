// Orthographic fallback for browsers without a working WebGL2 context.
// The overview bakes stationary geometry once. Section views track moving parts and
// deforming geometry without retransforming the stationary housing each frame.
export function makeSoftware(canvas, THREE, scene, opts={}) {
  const dynamic=opts.dynamic===true;
  const ctx = canvas.getContext('2d', { alpha: true });
  const parts = [], textures = new WeakMap();
  const dir = new THREE.Vector3(), half = new THREE.Vector3();
  const light = new THREE.Vector3(-4, 9, 5).normalize();
  const bounds = new THREE.Box3();
  const ids = [''], idIndex = new Map([['', 0]]);
  let image, pixels, depth, owners, W = 0, H = 0, atlas;
  let underDoors;
  const fading=[];
  let view=0, cacheView=-1, staticImage, staticDepth, staticOwners;
  function readMap(map) {
    if (!map) return null;
    const cached = textures.get(map);
    if (cached && cached.version === map.version) return cached;
    try {
      const src = map.image, w = src.width, h = src.height;
      if (!w || !h || !src.getContext) return null;
      const data = src.getContext('2d').getImageData(0, 0, w, h).data;
      const record = {w, h, data, rgba:new Uint32Array(data.buffer), version: map.version};
      // Labels shrink to a few pixels in the full assembly. Prefilter them once.
      let level=record;
      while (level.w>=8 && level.h>=8) {
        const w=level.w>>1, h=level.h>>1, src=level.data, stride=4*level.w;
        const data=new Uint8ClampedArray(4*w*h);
        for (let y=0,k=0; y<h; y++) {
          for (let x=0,i=2*stride*y; x<w; x++,i+=8) {
            for (let j=i;j<i+4;j++) data[k++]=(src[j]+src[j+4]+src[j+stride]+src[j+stride+4])*.25;
          }
        }
        level=level.next={w,h,data,rgba:new Uint32Array(data.buffer)};
      }
      textures.set(map, record);
      return record;
    } catch { return null; }
  }
  const N = new THREE.Matrix3(), p = new THREE.Vector3(), a = new THREE.Vector3();
  const box = new THREE.Box3();
  const version = attr => attr?.version ?? attr?.data?.version;
  function prepare(part) {
    const {mesh}=part;
    const geo = mesh.geometry, pos = geo.attributes.position;
    if (!pos?.count) {part.end=0;return;}
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const {normal, uv} = geo.attributes, n = pos.count, m = mesh.matrixWorld;
    part.index = geo.index?.array;
    part.start = geo.drawRange.start || 0;
    part.end = Math.min(part.index ? part.index.length : n, part.start+geo.drawRange.count);
    if (dynamic) {
      const map=mesh.material.map;
      if (part.pos===pos && part.normal===normal && part.uv===uv &&
          part.posVersion===version(pos) && part.normalVersion===version(normal) &&
          part.uvVersion===version(uv) && part.flipY===map?.flipY && part.matrix.equals(m)) return;
      if (part.pos && !part.moving) {part.moving=true;cacheView=-1;}
      part.matrix.copy(m);
      part.pos=pos; part.normal=normal; part.uv=uv;
      part.posVersion=version(pos); part.normalVersion=version(normal);
      part.uvVersion=version(uv); part.flipY=map?.flipY;
      part.view=-1;
    }
    if (part.world?.length!==n*7) {
      part.world = new Float32Array(n*7);
      part.screen = new Float32Array(n*5);
    }
    if (!uv || !mesh.material.map) part.tex=null;
    else if (part.tex?.length!==n*2) part.tex=new Float32Array(n*2);
    const {world,tex}=part;
    N.getNormalMatrix(m);
    box.makeEmpty();
    for (let i=0, k=0; i<n; i++, k+=7) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m);
      a.fromBufferAttribute(normal, i).applyNormalMatrix(N);
      box.expandByPoint(p);
      world[k]=p.x; world[k+1]=p.y; world[k+2]=p.z;
      world[k+3]=a.x; world[k+4]=a.y; world[k+5]=a.z;
      const key = Math.max(0, a.dot(light));
      const fill = Math.max(0, .86*a.x + .40*a.y - .31*a.z);
      const contact=dynamic?0:Math.max(0,1-p.y/.52);
      world[k+6] = (.708 + .105*a.y + .338*key + .135*fill)*(1-.17*contact*contact);
      if (tex) {
        tex[2*i] = uv.getX(i);
        tex[2*i+1] = mesh.material.map.flipY ? 1-uv.getY(i) : uv.getY(i);
      }
    }
    if (!dynamic) bounds.union(box);
    box.getCenter(part.center);
    part.radius=part.center.distanceTo(box.max);
    part.reverse=m.determinant()<0;
  }
  scene.updateMatrixWorld(true);
  scene.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material || Array.isArray(mesh.material)) return;
    if (!mesh.geometry.attributes.position?.count) return;
    const id = mesh.userData.id ?? '';
    if (!idIndex.has(id)) idIndex.set(id, ids.push(id)-1);
    const leaf=!!mesh.userData.side;
    const hinges=leaf||mesh.userData.layer==='aligned'||mesh.userData.layer==='pointer'||mesh.userData.layer==='rackLeak';
    const part={mesh, center:new THREE.Vector3(), owner:idIndex.get(id), visible:true, leaf,
                matrix:dynamic?new THREE.Matrix4():hinges?mesh.matrixWorld.clone():null, moving:false,
                color:mesh.material.color?.getHex(), fog:0, mapVersion:mesh.material.map?.version};
    prepare(part);
    parts.push(part);
  });
  const OwnerBuffer = ids.length<=256 ? Uint8Array : ids.length<=65536 ? Uint16Array : Uint32Array;

  // Scanline spans prevent a long diagonal tube from visiting the empty
  // corners of a bounding rectangle hundreds of times per frame.
  function raster(part, w, h, colors, zbuf, shadow, fast) {
    const {screen:v, mesh, tex, index, start, end, owner} = part;
    const m = mesh.material, map = !shadow && tex && readMap(m.map);
    if (!shadow && m.map && !map) return;
    const fog=mesh.userData.wash || 0, contrast=1-fog, fr=244*fog, fg=247*fog, fb=248*fog
    const c = m.color ? m.color.getHex() : 0xffffff, R=c>>16, G=(c>>8)&255, B=c&255;
    const two = m.side === THREE.DoubleSide;
    const reverse = part.reverse !== (m.side === THREE.BackSide);
    const alphaCut = Math.max(.12, m.alphaTest || 0)*255;
    const copy=map && m.isMeshBasicMaterial && c===0xffffff && fog===0;
    let tw, th, rgba, packed;
    for (let i=start; i+2<end; i+=3) {
      let a = (index ? index[i] : i)*5;
      let b = (index ? index[i+1] : i+1)*5;
      let d = (index ? index[i+2] : i+2)*5;
      const sign = (v[b]-v[a])*(v[d+1]-v[a+1])-(v[d]-v[a])*(v[b+1]-v[a+1]);
      if (!shadow && !two && (reverse ? sign<=0 : sign>=0)) continue;
      if (Math.abs(sign)<.000001) continue;
      if (v[b+1]<v[a+1]) { const tmp=a; a=b; b=tmp; }
      if (v[d+1]<v[a+1]) { const tmp=a; a=d; d=tmp; }
      if (v[d+1]<v[b+1]) { const tmp=b; b=d; d=tmp; }
      const y=v[a+1], my=v[b+1], by=v[d+1];
      const y0=Math.max(0, Math.ceil(y)), y1=Math.min(h-1, Math.floor(by));
      if (y1<y0) continue;
      const x=v[a], mx=v[b], bx=v[d];
      if ((x<0 && mx<0 && bx<0) || (x>=w && mx>=w && bx>=w)) continue;
      const u=mx-x, r=bx-x, f=my-y, g=by-y;
      const det=u*g-r*f, ax=r/g, am=f>0 ? u/f : 0, md=g>f ? (bx-mx)/(g-f) : 0;
      const du=g/det, dv=-f/det, eu=-r/det, ev=u/det;
      const za=v[a+2], zu=v[b+2]-za, zv=v[d+2]-za;
      const la=v[a+3], lu=v[b+3]-la, lv=v[d+3]-la;
      const sa=v[a+4], su=v[b+4]-sa, sv=v[d+4]-sa;
      // Affine projection means depth and lighting vary linearly along a row.
      // Most cabinet and pipe faces have a single flat color.
      const dz=du*zu+dv*zv, dl=du*lu+dv*lv, ds=du*su+dv*sv;
      const flat=!map && !lu && !lv && !su && !sv;
      const rgb=flat ? 0xff000000 | Math.min(255,(R*la+sa)*contrast+fr)
        | (Math.min(255,(G*la+sa*1.025)*contrast+fg)<<8)
        | (Math.min(255,(B*la+sa*1.08)*contrast+fb)<<16) : 0;
      let ta=0, tu=0, tv=0, qa=0, qu=0, qv=0;
      if (map) {
        const j=a/5*2, k=b/5*2, l=d/5*2;
        ta=tex[j]; tu=tex[k]-ta; tv=tex[l]-ta;
        qa=tex[j+1]; qu=tex[k+1]-qa; qv=tex[l+1]-qa;
        let level=map, ratio=Math.abs((tu*qv-tv*qu)/det)*map.w*map.h;
        while(level.next && ratio>5) {level=level.next; ratio*=.25;}
        tw=level.w; th=level.h; rgba=level.data; packed=level.rgba;
      }
      for (let j=y0; j<=y1; j++) {
        const offset=j-y, left=x+offset*ax;
        const right=j<my ? x+offset*am : j===my ? mx : mx+(j-my)*md;
        const x0=Math.max(0, Math.ceil(Math.min(left,right)-.00001));
        const x1=Math.min(w-1, Math.floor(Math.max(left,right)+.00001));
        if (x1<x0) continue;
        let k=j*w+x0;
        if (shadow) { colors.fill(0xff000000, k, k+x1-x0+1); continue; }
        let U=du*(x0-x)+eu*offset, V=dv*(x0-x)+ev*offset;
        const stop=j*w+x1;
        if (!map) {
          let z=za+U*zu+V*zv;
          if (flat) {
            for (;k<=stop;k++,z+=dz) {
              if (z<zbuf[k]-.000001) continue;
              zbuf[k]=z; owners[k]=owner; colors[k]=rgb;
            }
          } else {
            let diffuse=la+U*lu+V*lv, shine=sa+U*su+V*sv;
            for (;k<=stop;k++,z+=dz,diffuse+=dl,shine+=ds) {
              if (z<zbuf[k]-.000001) continue;
              zbuf[k]=z; owners[k]=owner;
              colors[k]=0xff000000 | Math.min(255, (R*diffuse+shine)*contrast+fr)
                | (Math.min(255, (G*diffuse+shine*1.025)*contrast+fg)<<8)
                | (Math.min(255, (B*diffuse+shine*1.08)*contrast+fb)<<16);
            }
          }
          continue;
        }
        // Unlit, unfiltered label and channel textures already have the target RGB.
        if (copy) {
          let z=za+U*zu+V*zv;
          let tx=(ta+U*tu+V*tv)*tw, ty=(qa+U*qu+V*qv)*th;
          const sx=(du*tu+dv*tv)*tw, sy=(du*qu+dv*qv)*th;
          for (; k<=stop; k++, z+=dz, tx+=sx, ty+=sy) {
            if (z<zbuf[k]-.000001) continue;
            const x=Math.min(tw-1,Math.max(0,tx|0)), y=Math.min(th-1,Math.max(0,ty|0));
            const rgb=packed[y*tw+x];
            if ((rgb>>>24)<alphaCut) continue;
            zbuf[k]=z; owners[k]=owner; colors[k]=0xff000000|rgb;
          }
          continue;
        }
        for (; k<=stop; k++, U+=du, V+=dv) {
          const z=za+U*zu+V*zv;
          if (z<zbuf[k]-.000001) continue;
          const tx=Math.min(tw-1, Math.max(0, ((ta+U*tu+V*tv)*tw)|0));
          const ty=Math.min(th-1, Math.max(0, ((qa+U*qu+V*qv)*th)|0));
          const q=4*(ty*tw+tx);
          if (rgba[q+3]<alphaCut) continue;
          const red=R*rgba[q]/255, green=G*rgba[q+1]/255, blue=B*rgba[q+2]/255;
          zbuf[k]=z;
          owners[k]=owner;
          const diffuse=la+U*lu+V*lv, shine=sa+U*su+V*sv;
          colors[k]=0xff000000 | Math.min(255, (red*diffuse+shine)*contrast+fr)
            | (Math.min(255, (green*diffuse+shine*1.025)*contrast+fg)<<8)
            | (Math.min(255, (blue*diffuse+shine*1.08)*contrast+fb)<<16);
        }
      }
    }
  }

  function project(part, mat, quick) {
    const {world, screen, mesh} = part, m=mesh.material;
    const metallic=m.metalness ?? Math.min(1, (m.specular?.r||0)*5.9);
    const gloss=1-(m.roughness??.6);
    const brightness=14+gloss*23.75+metallic*33;
    const unlit=m.isMeshBasicMaterial;
    const hx=half.x, hy=half.y, hz=half.z, dx=dir.x, dy=dir.y, dz=dir.z;
    const lx=dx-.90, lz=dz+.43, len=Math.hypot(lx,lz)||1;
    const sx=lx/len, sz=lz/len;
    const xx=mat[0]*W*.5, xy=mat[4]*W*.5, xz=mat[8]*W*.5, xo=(mat[12]+1)*W*.5-.5;
    const yx=-mat[1]*H*.5, yy=-mat[5]*H*.5, yz=-mat[9]*H*.5, yo=(1-mat[13])*H*.5-.5;
    for (let k=0, j=0; k<world.length; k+=7, j+=5) {
      const x=world[k], y=world[k+1], z=world[k+2];
      screen[j]=xx*x+xy*y+xz*z+xo;
      screen[j+1]=yx*x+yy*y+yz*z+yo;
      screen[j+2]=x*dx+y*dy+z*dz;
      if (unlit) { screen[j+3]=1; screen[j+4]=0; continue; }
      const nx=world[k+3], ny=world[k+4], nz=world[k+5];
      const edge=1-Math.min(1,Math.abs(nx*dx+ny*dy+nz*dz));
      const rim=edge*edge*edge;
      let spec=Math.max(0, nx*hx+ny*hy+nz*hz);
      spec*=spec; spec*=spec; spec*=spec; spec*=spec;
      let strip=Math.max(0,nx*sx+nz*sz);
      strip*=strip; strip*=strip; strip*=strip; strip*=strip;
      screen[j+3]=world[k+6]+rim*.095-.034*metallic;
      screen[j+4]=spec*((1-gloss)+gloss*spec)*brightness+rim*(7+metallic*14)+strip*(3+metallic*32);
    }
  }

  // A low-resolution, reusable ground projection keeps the background clear.
  function makeShadow() {
    if (bounds.isEmpty()) return null;
    const makeCanvas = () => canvas.ownerDocument?.createElement('canvas') ||
      (typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(2, 2));
    const layer=makeCanvas(), target=makeCanvas();
    if (!layer || !target) return null;
    const {min,max}=bounds, top=Math.max(0,max.y);
    const x0=min.x-1.2, z0=min.z-1.2-top*5/9;
    const width=max.x-x0+1.2+top*4/9, height=max.z-z0+1.2;
    const scale=Math.min(86, 1024/Math.max(width,height));
    const w=layer.width=target.width=Math.ceil(width*scale);
    const h=layer.height=target.height=Math.ceil(height*scale);
    const base=layer.getContext('2d'), ground=target.getContext('2d');
    const mask=base.createImageData(w,h), data=new Uint32Array(mask.data.buffer);
    for (const part of parts) {
      if (!part.visible || part.mesh.material.map) continue;
      const {world,screen}=part;
      for (let k=0,j=0; k<world.length; k+=7,j+=5) {
        screen[j]=(world[k]+world[k+1]*4/9-x0)*scale-.5;
        screen[j+1]=(world[k+2]-world[k+1]*5/9-z0)*scale-.5;
      }
      raster(part,w,h,data,null,true,false);
    }
    base.putImageData(mask,0,0);
    ground.globalAlpha=.105;
    ground.filter='blur('+(scale*.18)+'px)';
    ground.drawImage(layer,0,0);
    base.clearRect(0,0,w,h);
    base.fillStyle='#172731';
    for (const [x,z,a,b] of (scene.userData.feet||[])) {
      if (Math.abs(a-b)<.0001) {
        base.beginPath();
        base.arc((x-x0)*scale,(z-z0)*scale,a*scale*.5,0,Math.PI*2);
        base.fill();
      } else base.fillRect((x-a/2-x0)*scale,(z-b/2-z0)*scale,a*scale,b*scale);
    }
    ground.globalAlpha=.25;
    ground.filter='blur('+(scale*.15)+'px)';
    ground.drawImage(layer,0,0);
    ground.globalAlpha=.29;
    ground.filter='blur('+(scale*.045)+'px)';
    ground.drawImage(layer,0,0);
    return {target,x0,z0,width:w/scale,height:h/scale};
  }

  // Paired depth differences cancel on a tilted face. Concave junctions
  // darken gently without introducing bands across rounded tank heads.
  function valley(h,i,j,f) {
    const a=Math.max(-1, Math.min(1,(depth[i]-h)*f));
    const b=Math.max(-1, Math.min(1,(depth[j]-h)*f));
    return Math.max(0, a+b-.1);
  }
  function ambient(scale,area) {
    const d=Math.max(1,Math.min(24,Math.round(.029*scale))), v=W*d;
    const t=.76*scale/d;
    const x0=area?area.x:0,x1=area?area.x+area.w:W;
    const y0=area?area.y:0,y1=area?area.y+area.h:H;
    for(let y=y0;y<y1;y++){
     const end=Math.min(y*W+x1,depth.length-v-d);
     for (let i=Math.max(y*W+x0,v+d); i<end; i++) {
      const h=depth[i];
      if (h===-Infinity) continue;
      const axial=valley(h,i-d,i+d,t)+valley(h,i-v,i+v,t);
      const diag=valley(h,i-v-d,i+v+d,.707*t)+valley(h,i-v+d,i+v-d,.707*t);
      if (axial+diag>0) {
        const c=pixels[i], a=1-.049*(axial+diag);
        pixels[i]=0xff000000 | ((c&255)*a) | ((((c>>8)&255)*a)<<8) | ((((c>>16)&255)*a)<<16);
      }
     }
    }
  }
  const matrix=new THREE.Matrix4(), previous=new THREE.Matrix4();
  // Once a part has moved, draw it every frame. A stationary frame can reuse
  // its full static housing, including the ID map and exact per-pixel depth.
  // Cache only after the camera has stopped so dragging needs no extra copies.
  function drawPart(part,m,scale,quick) {
    if (!part.visible) return;
    const {x,y,z}=part.center, r=part.radius*scale;
    if (Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])>1+r*2/W ||
        Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])>1+r*2/H) return;
    if (!dynamic || part.view!==view) {
      project(part,m,quick);
      if (dynamic) part.view=view;
    }
    raster(part,W,H,pixels,depth,false,quick);
  }
  // Composite all the hardware at once against the existing scene. This
  // avoids blending the front face, liner and handles over one another.
  function fadeDoors(m,scale,quick){
    if(underDoors?.length!==pixels.length)underDoors=new Uint32Array(pixels.length);
    underDoors.set(pixels);
    const opacity=[];
    for(const part of fading){
      opacity[part.owner]=part.mesh.material.opacity;
      drawPart(part,m,scale,quick);
    }
    for(let i=0;i<pixels.length;i++){
      const bg=underDoors[i],fg=pixels[i];
      if(bg===fg)continue;
      const a=opacity[owners[i]],b=1-a;
      if(!bg){pixels[i]=(fg&0xffffff)|(Math.round(255*a)<<24);continue;}
      pixels[i]=0xff000000 | ((fg&255)*a+(bg&255)*b)
        | ((((fg>>8)&255)*a+((bg>>8)&255)*b)<<8)
        | ((((fg>>16)&255)*a+((bg>>16)&255)*b)<<16);
    }
  }
  // At a fixed camera only the crossover, needle and lamps change. Retain
  // their background including the depth and picking buffers. Repaint that
  // rectangle at the settled resolution instead of resizing the whole loop.
  const valve=dynamic?[]:parts.filter(({mesh:{userData:d}})=>
    d.id==='bypass'&&(d.route||d.layer==='pointer'||d.layer.startsWith('lamp')));
  let patch;
  function retain(m,scale){
    let x=W,y=H,right=0,bottom=0;
    for(const p of valve){
      const {x:a,y:b,z:c}=p.center;
      const u=(1+m[0]*a+m[4]*b+m[8]*c+m[12])*W/2;
      const v=(1-m[1]*a-m[5]*b-m[9]*c-m[13])*H/2;
      const r=(p.radius+.04)*scale+3;
      x=Math.min(x,Math.floor(u-r)); y=Math.min(y,Math.floor(v-r));
      right=Math.max(right,Math.ceil(u+r)); bottom=Math.max(bottom,Math.ceil(v+r));
    }
    x=Math.max(0,x); y=Math.max(0,y);
    const w=Math.min(W,right)-x,h=Math.min(H,bottom)-y;
    if(w<=0||h<=0)return;
    const rows=[];
    for(const array of [pixels,depth,owners])for(let row=y;row<y+h;row++){
      const dest=array.subarray(row*W+x,row*W+x+w);
      rows.push([dest,dest.slice()]);
    }
    return {x,y,w,h,scale,rows};
  }
  function draw(camera, quick=false,clock,drive,ppm,retainValve=false) {
    patch=null;
    if (!canvas.width || !canvas.height) return;
    const lastView=view;
    if (W!==canvas.width || H!==canvas.height) {
      view++;
      W=canvas.width; H=canvas.height;
      image=ctx.createImageData(W,H);
      pixels=new Uint32Array(image.data.buffer);
      depth=new Float32Array(W*H);
      owners=new OwnerBuffer(W*H);
    }
    if (dynamic) {
      scene.updateMatrixWorld(true);
      camera.updateWorldMatrix(true,false);
    }
    dir.setFromMatrixColumn(camera.matrixWorld,2).normalize();
    half.copy(dir).add(light).normalize();
    const m=matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
    const scale=W*camera.zoom/(camera.right-camera.left);
    if (dynamic && !previous.equals(matrix)) {
      previous.copy(matrix);
      view++;
    }
    for (const part of parts) {
      let shown=part.mesh.visible && part.mesh.material.visible!==false;
      if(!dynamic&&shown&&part.matrix){
        // One wetting animation is reused at the selected rack's rope.
        if(part.mesh.userData.layer==='rackLeak')part.owner=idIndex.get(part.mesh.userData.id);
        part.mesh.updateMatrixWorld();
        if(!part.matrix.equals(part.mesh.matrixWorld)){
          part.matrix.copy(part.mesh.matrixWorld);
          prepare(part);
          // The actuator pointer is entirely over its housing.
          if(part.mesh.userData.layer!=='pointer')atlas=undefined;
        }
      }
      if (dynamic) {
        for (let parent=part.mesh.parent; shown && parent; parent=parent.parent) shown=parent.visible;
        if (shown) {
          prepare(part);
          if (!part.moving) {
            const {material, userData}=part.mesh;
            const fog=userData.wash || 0;
            if (fog!==part.fog) {part.fog=fog; cacheView=-1;}
            if (material.color?.getHex()!==part.color ||
                material.map?.version!==part.mapVersion) {
              part.moving=true;
              cacheView=-1;
            }
          }
        }
      }
      if (shown!==part.visible) {
        part.visible=shown; atlas=undefined;
        if (!part.moving) {cacheView=-1; part.moving=dynamic;}
      }
    }
    if (!dynamic && atlas===undefined && !quick) atlas=makeShadow();
    const keep=retainValve&&!quick&&valve.length>0;
    const useCache=dynamic && quick && view===lastView;
    if (useCache && cacheView===view) {
      pixels.set(staticImage); depth.set(staticDepth); owners.set(staticOwners);
    } else {
      pixels.fill(0); owners.fill(0); depth.fill(-Infinity);
      fading.length=0;
      for (const part of parts) {
        if(keep&&valve.includes(part))continue;
        if(part.leaf&&part.visible&&part.mesh.material.opacity<1)fading.push(part);
        else if (!useCache || !part.moving) drawPart(part,m,scale,quick);
      }
      if(keep){
        patch=retain(m,scale);
        for(const part of valve)drawPart(part,m,scale,false);
      }
      if(fading.length)fadeDoors(m,scale,quick);
      if (useCache) {
        if (staticImage?.length!==pixels.length) {
          staticImage=new Uint32Array(W*H);
          staticDepth=new Float32Array(W*H);
          staticOwners=new OwnerBuffer(W*H);
        }
        staticImage.set(pixels); staticDepth.set(depth); staticOwners.set(owners);
        cacheView=view;
      }
    }
    if (useCache) for (const part of parts) if (part.moving) drawPart(part,m,scale,quick);
    if (!quick && !dynamic) ambient(scale);
    present(m);
  }
  draw.updateValve=()=>{
    if(!patch)return false;
    const {rows,scale}=patch,m=matrix.elements;
    for(const [dest,saved] of rows)dest.set(saved);
    for(const part of valve){
      if(part.matrix){
        part.mesh.updateMatrixWorld();
        part.matrix.copy(part.mesh.matrixWorld);
        prepare(part);
      }
      drawPart(part,m,scale,false);
    }
    ambient(scale,patch);
    present(m,patch);
    return true;
  };
  function present(m,area){
    if(area)ctx.putImageData(image,0,0,area.x,area.y,area.w,area.h);
    else ctx.putImageData(image,0,0);
    if (atlas && dir.y>0) {
      ctx.save();
      if(area){
        ctx.beginPath(); ctx.rect(area.x,area.y,area.w,area.h); ctx.clip();
      }
      ctx.globalCompositeOperation='destination-over';
      ctx.setTransform(m[0]*W*.5,-m[1]*H*.5,m[8]*W*.5,-m[9]*H*.5,(1+m[12])*W*.5,(1-m[13])*H*.5);
      ctx.drawImage(atlas.target,atlas.x0,atlas.z0,atlas.width,atlas.height);
      ctx.restore();
    }
  }
  draw.owner = (x,y) => x>=0 && y>=0 && x<W && y<H ? ids[owners[(y|0)*W+(x|0)]] : '';
  draw.depth = (x,y) => x>=0 && y>=0 && x<W && y<H ? depth[(y|0)*W+(x|0)] : -Infinity;
  draw.visible = (x,y,point,radius=0) => x>=0 && y>=0 && x<W && y<H &&
    depth[(y|0)*W+(x|0)]<=dir.dot(point)+radius+.00001;
  return draw;
}
