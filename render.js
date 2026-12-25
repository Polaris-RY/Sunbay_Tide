// A small flat-shaded 3D renderer. Right-handed on screen: +X right, +Y up, +Z forward.
const el=id=>document.getElementById(id), canvas=el('world');
const {sin,cos,tan,atan2,PI,abs,min,max,sqrt,pow,floor,hypot}=Math;
const TAU=PI*2, clamp=(x,a,b)=>max(a,min(b,x)), lerp=(a,b,t)=>a+(b-a)*t;
const angle=(a,b)=>atan2(sin(b-a),cos(b-a));
const gpu=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:false});
if(!gpu){el('error').hidden=false;throw Error('WebGL unavailable')}
const gl=gpu;
function pipeline(v,f){
 const p=gl.createProgram();
 for(const [code,type] of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
  const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);
 }
 gl.bindAttribLocation(p,0,'pos');gl.bindAttribLocation(p,1,'tint');gl.bindAttribLocation(p,2,'kind');
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return p;
}
const prefix='precision highp float;\n';
const shared=prefix+[
'attribute vec3 pos,tint; attribute float kind;',
'vec3 lightSpace(vec3 p){return vec3((p.x+.51*p.y)/31.,(p.z-.32*p.y)/31.,.6-p.y*.049);}',
].join('\n');
const shadow=pipeline(shared+'void main(){gl_Position=vec4(lightSpace(pos),1.);}',prefix+'void main(){float z=gl_FragCoord.z; gl_FragColor=vec4(floor(z*255.)/255.,fract(z*255.),0.,1.);}');
const mainProgram=pipeline(shared+[
'uniform vec3 eye,side,up,fwd;uniform vec2 zoom;',
'varying vec3 C,world,ls; varying float D,K;',
'void main(){vec3 q=pos-eye;float d=dot(q,fwd);',
' gl_Position=vec4(dot(q,side)*zoom.x,dot(q,up)*zoom.y,d*1.0008-.16006,d);',
' C=tint;world=pos;ls=lightSpace(pos)*.5+.5;D=d;K=kind;}'
].join('\n'),prefix+[
'varying vec3 C,world,ls;varying float D,K;',
'uniform sampler2D sh;uniform float ticks,sz,sunset;uniform vec3 focus;',
'float shadeAt(vec2 o){vec2 rg=texture2D(sh,ls.xy+o*sz).rg;return step(rg.r+rg.g/255.+.0051,ls.z);}',
'void main(){vec3 col=C; float dist=length(world.xz);',
' if(K<.5 && D<focus.y-.38 && world.y>.28 && world.y<25.){',
'   float k=length(vec2((gl_FragCoord.x-focus.x)*.85,gl_FragCoord.y-focus.z))/max(focus.z,1.);',
'   if(k<.56 && fract(dot(floor(gl_FragCoord.xy),vec2(.25,.5)))<.76)discard;}',
' if(K>1.5 && K<2.5){',
'   float u=world.x+world.z*.28; float v=world.z+sin(world.x*.45+ticks*.5)*.4;',
'   float wave=sin(v*4.+ticks*1.2)+sin(u*.94+ticks*.84)+sin(u*1.86-v*3.3+ticks*.73);',
'   col=mix(vec3(.16,.77,.78),vec3(.085,.53,.76),smoothstep(22.,80.,dist));',
'   col+=.043*wave;col+=smoothstep(2.45,2.77,wave)*.52;',
'   if(dist<21.8+wave*.35)col=mix(col,vec3(.91,1.,.96),.84);',
' }else if(K<2.5&&abs(ls.x-.5)<.499&&abs(ls.y-.5)<.499&&D<90.){',
'   float a=(shadeAt(vec2(-.55,-.55))+shadeAt(vec2(.55,-.55))+shadeAt(vec2(.55,.55))+shadeAt(vec2(-.55,.55)))*.25;',
'   col*=mix(vec3(1.),vec3(.66,.73,.84),a*(1.-smoothstep(73.,90.,D)));}',
' col=mix(col,col*vec3(1.13,.76,.67)+vec3(.065,.022,.065),sunset);',
' vec3 haze=mix(vec3(.81,.933,.975),vec3(1.,.796,.69),sunset);',
' col=mix(col,haze,smoothstep(19.,105.,D)*.89);',
' gl_FragColor=vec4(col,1.);}'
].join('\n'));
const loc={};for(const name of ['eye','side','up','fwd','zoom','sh','ticks','sz','sunset','focus'])loc[name]=gl.getUniformLocation(mainProgram,name);
const tex=gl.createTexture(),fb=gl.createFramebuffer(),db=gl.createRenderbuffer();
const S=min(1024,gl.getParameter(gl.MAX_TEXTURE_SIZE));
gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,S,S,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
gl.bindRenderbuffer(gl.RENDERBUFFER,db);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,S,S);
gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,db);
if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Missing shadow map');
gl.bindFramebuffer(gl.FRAMEBUFFER,null);
gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
const mesh=()=>({buffer:gl.createBuffer(),n:0});
const land=mesh(),moving=mesh(),sea=mesh(),tool=mesh();
let verts=[],style=0,transform=null;
function start(k=0){verts.length=0;style=k;transform=null}
function upload(m){
 const data=new Float32Array(verts);m.n=data.length/7;
 gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,m===moving||m===tool?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
 verts.length=0;
}
function paint(m){
 gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
 for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,12*i)}
 gl.drawArrays(gl.TRIANGLES,0,m.n)
}
// Local groups can be nested. Rotation order: pitch about local X, then heading about Y.
function group(x,y,z,a,build,b=0){
 const parent=transform,s=sin(a),co=cos(a),h=sin(b),k=cos(b);
 transform=(i,j,l)=>{const u=l*k-j*h,X=x+i*co+u*s,Y=y+j*k+l*h,Z=z+u*co-i*s;return parent?parent(X,Y,Z):[X,Y,Z]};
 build();transform=parent
}
function pt(x,y,z){return transform?transform(x,y,z):[x,y,z]}
function face(v,c,shade,emissive=false){
 let a=v[0],b=v[1],d=v[2];
 if(shade===undefined){
  let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=d[0]-a[0],w=d[1]-a[1],q=d[2]-a[2];
  let nx=y*q-z*w,ny=z*u-x*q,nz=x*w-y*u,n=sqrt(nx*nx+ny*ny+nz*nz)||1;
  shade=.847+.087*abs(ny)/n+.131*(-nx*.51+ny+nz*.32)/n;
 }
 let r=(c>>>16)*shade/255,g=(c>>8&255)*shade/255,bv=(c&255)*shade/255,tag=emissive?3:style;
 for(let i=2;i<v.length;i++){
  let u=v[i-1],w=v[i];verts.push(...a,r,g,bv,tag,...u,r,g,bv,tag,...w,r,g,bv,tag);
 }
}
function box(x,y,z,w,h,d,c){
 let X=x+w*.5,Y=y+h*.5,Z=z+d*.5;x-=w*.5;y-=h*.5;z-=d*.5;
 let a=pt(x,y,z),b=pt(X,y,z),e=pt(X,Y,z),f=pt(x,Y,z),i=pt(x,y,Z),j=pt(X,y,Z),k=pt(X,Y,Z),l=pt(x,Y,Z);
 face([a,f,e,b],c);face([i,j,k,l],c);face([a,i,l,f],c);face([b,e,k,j],c);face([f,l,k,e],c);face([a,b,j,i],c)
}
function quad(x,y,z,w,d,c){
 face([pt(x-w/2,y,z-d/2),pt(x-w/2,y,z+d/2),pt(x+w/2,y,z+d/2),pt(x+w/2,y,z-d/2)],c,1)
}
const circles={};
function loop(n){return circles[n]||(circles[n]=Array.from({length:n},(_,i)=>[sin(i*TAU/n),cos(i*TAU/n)]))}
function cyl(x,y,z,r,h,c,n=10,top=r,ratio=1){
 const l=loop(n),bot=[],cap=[];
 for(let [s,k] of l){bot.push(pt(x+s*r,y,z+k*r*ratio));cap.push(pt(x+s*top,y+h,z+k*top*ratio))}
 if(r)face(bot.slice().reverse(),c,.68);if(top)face(cap,c,1.075);
 for(let i=0;i<n;i++){let j=(i+1)%n;
  if(!top)face([bot[i],bot[j],cap[i]],c);else if(!r)face([bot[i],cap[j],cap[i]],c);
  else face([bot[i],bot[j],cap[j],cap[i]],c)}
}
function ball(x,y,z,rx,ry,rz,c,n=8,m=5){
 let last;for(let t=0;t<=m;t++){
  const a=PI*t/m,h=y+ry*cos(a),r=sin(a),row=loop(n).map(([s,k])=>pt(x+rx*s*r,h,z+rz*k*r));
  if(last)for(let i=0;i<n;i++){const j=(i+1)%n;
   if(t===1)face([last[i],row[i],row[j]],c);else if(t===m)face([last[i],row[i],last[j]],c);else face([last[i],row[i],row[j],last[j]],c)
  }
  last=row;
 }
}
function rod(x,y,z,X,Y,Z,r,c,n=6,t=r){
 let dx=X-x,dy=Y-y,dz=Z-z,d=hypot(dx,dz);
 group(x,y,z,atan2(dx,dz),()=>cyl(0,0,0,r,hypot(d,dy),c,n,t),-atan2(d,dy))
}
function resize(){
 const scale=min(devicePixelRatio||1,1.5,1640/max(1,canvas.clientWidth),1010/max(1,canvas.clientHeight));
 let w=max(1,Math.round(canvas.clientWidth*scale)),h=max(1,Math.round(canvas.clientHeight*scale));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
}
function render(cam,time,dusk){
 resize();
 const W=canvas.width,H=canvas.height;
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,S,S);gl.clearColor(1,1,1,1);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(shadow);paint(land);paint(moving);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(mainProgram);
 let {x,y,z,yaw,pitch,dist,zoom,shift=0}=cam;
 const a=sin(yaw),b=cos(yaw),u=sin(pitch),v=cos(pitch);
 gl.uniform3f(loc.eye,x-a*v*dist+shift*b,y+u*dist,z-b*v*dist-shift*a);
 gl.uniform3f(loc.side,b,0,-a);gl.uniform3f(loc.up,a*u,v,b*u);gl.uniform3f(loc.fwd,a*v,-u,b*v);
 gl.uniform2f(loc.zoom,zoom*H/W,zoom);gl.uniform1f(loc.ticks,time);
 gl.uniform1f(loc.sz,1/S);gl.uniform1f(loc.sunset,dusk);gl.uniform1i(loc.sh,0);
 gl.uniform3f(loc.focus,W*.5,dist,H*.465);
 paint(land);paint(moving);paint(sea);
 if(tool.n){gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform3f(loc.eye,0,0,0);gl.uniform3f(loc.fwd,0,0,1);gl.uniform3f(loc.side,1,0,0);gl.uniform3f(loc.up,0,1,0);let lens=clamp(1.5*W/H,.93,1.46);gl.uniform2f(loc.zoom,lens*H/W,lens);paint(tool)}
}


