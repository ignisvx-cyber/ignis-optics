// Single perspective rig. Both renderers consume the same projected surface and depth.
export function unpack(buffer){
 let offset=0,meshes=[];
 while(offset<buffer.byteLength){
  const [kind,n,count]=new Uint32Array(buffer,offset,3);offset+=12;
  const data=new Float32Array(buffer,offset,n*9);offset+=data.byteLength;
  const indices=new Uint32Array(buffer,offset,count);offset+=indices.byteLength;
  meshes.push({kind,data,indices,screen:new Float32Array(n*8)});
 }
 return meshes
}
const clamp=x=>Math.min(1,Math.max(0,x));
// A rigid pose for each end of the neck. Rotate about the same upper
// cervical joint so the glasses and the jaw stay locked to the skull.
function orientation(heading,nod,bank){
 const C=Math.cos(heading),S=Math.sin(heading),A=Math.cos(nod),B=Math.sin(nod);
 const U=Math.cos(bank),V=Math.sin(bank);
 return [U*C,V*C,-S, U*S*B-V*A,V*S*B+U*A,C*B, U*S*A+V*B,V*S*A-U*B,C*A];
}
function jointOffset(base,matrix){
 const y=-.145,z=-.10;
 return [0,1,2].map(i=>(base[i+3]-matrix[i+3])*y+(base[i+6]-matrix[i+6])*z);
}
export function project(meshes,view){
 const {yaw,pitch,distance,scale,cx,cy,focus,face,lens,metal,explode}=view;
 // Matrices are column-major for the CPU and WebGL paths alike.
 const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
 const base=[c,b*s,-a*s, 0,a,b, s,-b*c,a*c];
 let turn=base,torso=base,offset=[0,0,0],shoulderOffset=offset;
 if(face&&view.pose){
  const {heading,nod,bank}=view.pose;
  turn=orientation(heading,nod,bank);
  // Ease the shoulders into longer turns, especially across the resting pose.
  const twist=heading-yaw;
  const reach=clamp(Math.abs(twist)/.85);
  const follow=.24+.36*reach*reach*(3-2*reach);
  torso=orientation(yaw+twist*follow,nod*.15,bank*.20);
  offset=jointOffset(base,turn);
  shoulderOffset=jointOffset(base,torso);
 }
 const [dx,dy,dz]=offset;
 const [tx,ty,tz]=shoulderOffset;
 const [t00,t10,t20,t01,t11,t21,t02,t12,t22]=torso;
 const fx=focus[0]*c+focus[2]*s,fz=focus[2]*c-focus[0]*s,fy=focus[1]*a-fz*b;
 const f=scale*(distance-fz*a-focus[1]*b);
 const [xx,yx,zx,xy,yy,zy,xz,yz,zz]=turn;
 for(const m of meshes){
  const {kind,data,screen:q}=m;
  m.active=kind!==0||face;if(!m.active)continue;
  if(m.gpuHead){m.params={turn,torso,offset,shoulderOffset,lens:[fx,fy,distance,f],cx,cy};continue}
  const glass=kind===2||kind===3,sign=kind===2?1:-1;
  const color=glass?lens:kind===4?[.22,.23,.25]:kind===5?[1.12,1.1,1.06]:metal;
  for(let i=0,j=0;i<data.length;i+=9,j+=8){
   const x=data[i]+(glass?sign*explode*.185:0),y=data[i+1]-.10+(glass?explode*.085:0),z=data[i+2]+(glass?explode*.35:0);
   let rx=x*xx+y*xy+z*xz+dx,ry=x*yx+y*yy+z*yz+dy,rz=x*zx+y*zy+z*zz+dz;
   const X=data[i+3],Y=data[i+4],Z=data[i+5];
   let nx=X*xx+Y*xy+Z*xz,ny=X*yx+Y*yy+Z*yz,nz=X*zx+Y*zy+Z*zz;
   if(kind===0&&view.pose){
    // Keep the chin rigid and blend through the full length of the neck.
    const t=clamp((y+.93+.48*z)/.55),body=1-t*t*(3-2*t);
    if(body>0){
     rx+=(x*t00+y*t01+z*t02+tx-rx)*body;
     ry+=(x*t10+y*t11+z*t12+ty-ry)*body;
     rz+=(x*t20+y*t21+z*t22+tz-rz)*body;
     nx+=(X*t00+Y*t01+Z*t02-nx)*body;
     ny+=(X*t10+Y*t11+Z*t12-ny)*body;
     nz+=(X*t20+Y*t21+Z*t22-nz)*body;
     const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1);
     nx*=inv;ny*=inv;nz*=inv;
    }
   }
   const iz=1/(distance-rz);
   q[j]=cx+(rx-fx)*f*iz;q[j+1]=cy-(ry-fy)*f*iz;q[j+2]=iz;
   if(kind===0){
    const key=clamp(-.53*nx+.58*ny+.62*nz),rim=clamp(-.94*nx+.29*ny-.15*nz)**3,warm=clamp(.92*nx+.31*ny-.18*nz)**3;
    const k=(.43+.47*key+.06*ny)*data[i+8];
    q[j+3]=data[i+6];q[j+4]=data[i+7];
    q[j+5]=k*1.04+.21*rim+warm*.74;q[j+6]=k*.99+.43*rim+warm*.38;q[j+7]=k*.99+rim*1.05+.16*warm;
   }else{
    const side=nz<0?-1:1;
    q[j+3]=clamp(.5+.498*side*(nx+rx*iz*.35*nz));
    q[j+4]=clamp(.5+.498*side*(ny+ry*iz*.35*nz));
    if(kind===2 && view.align>0){
     // Match the reflected skyline to the optical axis and perspective of the road.
     const u=.5+(q[j]-view.width*.5)/view.roadWidth;
     const v=.427+((q[j+1]-view.height*.427)-view.shiftY)/view.roadHeight;
     const mx=(u-.49)/.60,my=(.36+.13*mx*mx-v)/1.75;
     q[j+3]+=view.align*(clamp(.5+.5*mx)-q[j+3]);
     q[j+4]+=view.align*(clamp(.5+.5*my)-q[j+4]);
    }
    const highlight=glass?clamp((ny+.045)*4)*.18:0;
    q[j+5]=color[0]+highlight;q[j+6]=color[1]+highlight;q[j+7]=color[2]+highlight;
   }
  }
 }
}
export function lensPath(meshes,ratio){
 const q=meshes.find(m=>m.kind===2).screen,out=[];
 for(let i=q.length-112*8;i<q.length;i+=8){
  const prev=i-112*8;
  out.push(((q[i]*.56+q[prev]*.44)/ratio).toFixed(2)+'px '+((q[i+1]*.56+q[prev+1]*.44)/ratio).toFixed(2)+'px');
 }
 return 'polygon('+out.join(',')+')'
}
export function raster(meshes,textures,rgba,depth,w,h){
 depth.fill(0);rgba.fill(0);
 for(const m of meshes){
  if(!m.active)continue;
  const v=m.screen,tri=m.indices,T=textures[m.kind],t=T.data,N=T.width;
  for(let l=0;l<tri.length;l+=3){
   let i=tri[l]*8,j=tri[l+1]*8,k=tri[l+2]*8;
   let ax=v[i],ay=v[i+1],bx=v[j],by=v[j+1],cx=v[k],cy=v[k+1];
   let x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
   if(x1<x0)continue;
   let y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
   if(y1<y0)continue;
   const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(det)<1e-7)continue;
   const u=(cy-ay)/det,b=(ax-cx)/det,r=(ay-by)/det,s=(bx-ax)/det;
   for(let y=y0;y<=y1;y++){
    let A=u*(x0-ax)+b*(y-ay),B=r*(x0-ax)+s*(y-ay);
    for(let x=x0;x<=x1;x++,A+=u,B+=r){
     const C=1-A-B;if(A<-.00001||B<-.00001||C<-.00001)continue;
     const index=y*w+x,z=C*v[i+2]+A*v[j+2]+B*v[k+2];if(z<=depth[index])continue;
     depth[index]=z;
     const a=A*v[j+2]/z,d=B*v[k+2]/z,e=1-a-d;
     const pu=(e*v[i+3]+a*v[j+3]+d*v[k+3])*(N-1),pv=(e*v[i+4]+a*v[j+4]+d*v[k+4])*(N-1);
     const tx=pu|0,ty=pv|0,px=pu-tx,py=pv-ty,off=(ty*N+tx)*4;
     for(let ch=0;ch<3;ch++){
      const o=off+ch,p=o+4*N;
      const value=(t[o]+(t[o+4]-t[o])*px)*(1-py)+(t[p]+(t[p+4]-t[p])*px)*py;
      rgba[index*4+ch]=value*(e*v[i+5+ch]+a*v[j+5+ch]+d*v[k+5+ch])
     }
     rgba[index*4+3]=255
    }
   }
  }
 }
}
export const vertexSource=`#version 300 es
layout(location=0) in vec3 screen;
layout(location=1) in vec2 uv;
layout(location=2) in vec3 rgb;
uniform vec2 resolution;
layout(location=3) in float shadow;
uniform bool head;
uniform mat3 turn,torso;
uniform vec3 jointOffset,shoulderOffset;
uniform vec4 lens;
uniform vec2 center;
float cube(float v){float x=clamp(v,0.,1.);return x*x*x;}
out vec2 coord;
out vec3 shade;
void main(){
 if(head){
 vec3 p=screen-vec3(0.,.1,0.);
 float weight=smoothstep(-.93,-.38,p.y+.48*p.z);
 vec3 v=mix(torso*p+shoulderOffset,turn*p+jointOffset,weight);
 vec3 normal=vec3(uv,rgb.x);
 vec3 n=normalize(mix(torso*normal,turn*normal,weight));
 float w=lens.z-v.z;
 vec2 pixel=center+(v.xy-lens.xy)*vec2(lens.w,-lens.w)/w;
 gl_Position=vec4((pixel/resolution*2.-1.)*vec2(1.,-1.)*w,w-.5,w);
 coord=rgb.yz;
 float key=clamp(dot(n,vec3(-.53,.58,.62)),0.,1.);
 float rim=cube(dot(n,vec3(-.94,.29,-.15)));
 float warm=cube(dot(n,vec3(.92,.31,-.18)));
 float k=(.43+.47*key+.06*n.y)*shadow;
 shade=vec3(k*1.04+.21*rim+warm*.74,k*.99+.43*rim+warm*.38,k*.99+rim*1.05+.16*warm);
 return;
 }
 float w=1./screen.z;
 vec2 ndc=screen.xy/resolution*2.-1.;
 gl_Position=vec4(vec2(ndc.x,-ndc.y)*w,w-.5,w);
 coord=uv;shade=rgb;
}`;
export const fragmentSource=`#version 300 es
precision highp float;
in vec2 coord;
in vec3 shade;
uniform sampler2D surface;
out vec4 color;
void main(){color=vec4(texture(surface,coord).rgb*shade,1.);}`;
export function renderer(canvas,meshes,textures,forceSoftware=false){
 const gl=!forceSoftware&&canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
 if(!gl){
  const ctx=canvas.getContext('2d');let frame,depth;
  return {hardware:false,draw(){
   const w=canvas.width,h=canvas.height;
   if(!frame||frame.width!==w||frame.height!==h){frame=ctx.createImageData(w,h);depth=new Float32Array(w*h)}
   raster(meshes,textures,frame.data,depth,w,h);ctx.putImageData(frame,0,0)
  }}
 }
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(program,sh)
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 const size=gl.getUniformLocation(program,'resolution'),images=new Map();
 for(const T of textures)if(!images.has(T)){
  const texture=gl.createTexture();images.set(T,texture);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,T.width,T.height,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(T.data.buffer));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D)
 }
 const flag=gl.getUniformLocation(program,'head'),turn=gl.getUniformLocation(program,'turn'),torso=gl.getUniformLocation(program,'torso'),shoulder=gl.getUniformLocation(program,'shoulderOffset'),joint=gl.getUniformLocation(program,'jointOffset'),lens=gl.getUniformLocation(program,'lens'),center=gl.getUniformLocation(program,'center');
 const buffers=meshes.map(m=>{
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  m.gpuHead=m.kind===0;
  if(m.gpuHead)gl.bufferData(gl.ARRAY_BUFFER,m.data,gl.STATIC_DRAW);
  for(const [i,n,off] of (m.gpuHead?[[0,3,0],[1,2,12],[2,3,20],[3,1,32]]:[[0,3,0],[1,2,12],[2,3,20]])){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,m.gpuHead?36:32,off)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW);return {vao,buffer}
 });
 return {hardware:true,draw(){
  gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(size,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  meshes.forEach((m,i)=>{if(!m.active)return;const {vao,buffer}=buffers[i];gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.uniform1i(flag,m.gpuHead?1:0);
   if(m.gpuHead){const p=m.params;gl.uniformMatrix3fv(turn,false,p.turn);gl.uniformMatrix3fv(torso,false,p.torso);gl.uniform3fv(shoulder,p.shoulderOffset);gl.uniform3fv(joint,p.offset);gl.uniform4fv(lens,p.lens);gl.uniform2f(center,p.cx,p.cy)}
   else gl.bufferData(gl.ARRAY_BUFFER,m.screen,gl.DYNAMIC_DRAW);gl.bindTexture(gl.TEXTURE_2D,images.get(textures[m.kind]));gl.drawElements(gl.TRIANGLES,m.indices.length,gl.UNSIGNED_INT,0)
  })
 }}
}
