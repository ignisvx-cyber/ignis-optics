import {unpack,project,lensPath,renderer,raster} from './engine.mjs';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t)},span=(p,a,b)=>clamp((p-a)/(b-a)),mix=(p,a,b)=>ease(span(p,a,b));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const lensColors={
 ice:{name:'Ice Blue',rgb:[.21,.76,1.36],three:0x227ac8,swatch:'linear-gradient(145deg,#c5f6ff,#278feb 52%,#092b6a)',accent:'#3baeff',filter:'#1464d2'},
 fire:{name:'Fire',rgb:[1.7,.57,.12],three:0xe85c17,swatch:'linear-gradient(145deg,#fff0a2,#f95c25 55%,#962318)',accent:'#ff6938',filter:'#d44b12'},
 smoke:{name:'Smoke',rgb:[.47,.54,.66],three:0x404955,swatch:'linear-gradient(145deg,#919ba8,#394451 50%,#12171e)',accent:'#a3b2bf',filter:'#38495e'},
 violet:{name:'Violet',rgb:[1.12,.49,1.5],three:0x9b4ac8,swatch:'linear-gradient(145deg,#ffd8f5,#a150db 48%,#472c83)',accent:'#b477f5',filter:'#8a35bd'},
 emerald:{name:'Emerald',rgb:[.25,1.18,.67],three:0x269d71,swatch:'linear-gradient(145deg,#ddffbc,#39ba8d 50%,#146658)',accent:'#48cc97',filter:'#158657'},
 gold:{name:'Gold',rgb:[1.40,1.06,.38],three:0xc4912e,swatch:'linear-gradient(145deg,#ffffd2,#d9aa47 50%,#755322)',accent:'#e8bf63',filter:'#b28430'}
};
const frameColors={
 silver:{name:'Titanium',rgb:[1,1,1],three:0xc2c6cd,rough:.20,swatch:'linear-gradient(145deg,#f2f3f4,#9ba0a8 52%,#4a5059)'},
 black:{name:'Carbon',rgb:[.33,.37,.43],three:0x202027,rough:.26,swatch:'linear-gradient(145deg,#555862,#262931 52%,#06070b)'},
 gold:{name:'Gold',rgb:[1.24,.88,.43],three:0xb89348,rough:.22,swatch:'linear-gradient(145deg,#ffebbc,#c39a49 52%,#705022)'},
 gunmetal:{name:'Gunmetal',rgb:[.63,.71,.83],three:0x646d78,rough:.24,swatch:'linear-gradient(145deg,#a9b9c9,#5b6776 52%,#243140)'}
};
const presets=[{id:'ice',lens:'ice',frame:'silver'},{id:'fire',lens:'fire',frame:'black'},{id:'smoke',lens:'smoke',frame:'gunmetal'},{id:'violet',lens:'violet',frame:'silver'},{id:'emerald',lens:'emerald',frame:'black'},{id:'gold',lens:'gold',frame:'gold'}];
const S={lens:'ice',frame:'silver',pYaw:.25,pPitch:.14,auto:true,mode:'normal',zoom:1,scroll:0,scrollTarget:0,bag:[]};
const currentName=()=>lensColors[S.lens].name;
const currentFinish=()=>frameColors[S.frame].name+' · '+currentName();
function select(lens,frame,{go=false}={}){
 S.lens=lens;S.frame=frame;
 document.documentElement.style.setProperty('--accent',lensColors[lens].accent);
 $('#hero-name').textContent=currentName();$('#hero-finish').textContent=currentFinish();$('#config-description').textContent=currentFinish();$('#lens-name').textContent=currentName();$('#frame-name').textContent=frameColors[frame].name;$('#ride-color').style.background=lensColors[lens].filter;
 $$('.look-mini').forEach(b=>{const active=b.dataset.id===lens&&presets.find(p=>p.id===b.dataset.id)?.frame===frame;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
 $$('.swatch').forEach(b=>{let active=b.dataset.kind==='lens'?b.dataset.key===lens:b.dataset.key===frame;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
 if(go)document.querySelector('#atelier').scrollIntoView({behavior:reduced?'instant':'smooth'});
}
function makeControls(){
 for(const p of presets){
  const data=lensColors[p.lens];
  const b=document.createElement('button');b.className='look-mini';b.dataset.id=p.id;b.setAttribute('aria-label','Selecionar '+data.name);b.innerHTML='<img alt="" src="./assets/thumb-'+p.id+'.webp"><span>'+data.name+'</span>';
  b.onclick=()=>select(p.lens,p.frame);$('#hero-looks').append(b);
  const c=document.createElement('button');c.className='collection-card';c.style.setProperty('--card-accent',data.accent);c.innerHTML='<div class="collection-image"><img src="./assets/thumb-'+p.id+'.webp" alt="'+data.name+'"></div><div class="collection-meta"><div><strong>'+data.name+'</strong><small>'+frameColors[p.frame].name+' / X-Metal</small></div><span>＋</span></div>';
  c.onclick=()=>select(p.lens,p.frame,{go:true});$('#collection-grid').append(c)
 }
 for(const [kind,dict] of [['frame',frameColors],['lens',lensColors]])for(const [key,value] of Object.entries(dict)){
  const b=document.createElement('button');b.className='swatch';b.dataset.key=key;b.dataset.kind=kind;b.title=value.name;b.setAttribute('aria-label',(kind==='frame'?'Armação ':'Lentes ')+value.name);b.style.setProperty('--swatch',value.swatch);
  b.onclick=()=>kind==='frame'?select(S.lens,key):select(key,S.frame);$('#'+kind+'-swatches').append(b)
 }
}
makeControls();select(S.lens,S.frame);
function updateMode(mode){
 S.mode=mode;S.auto=false;
 const label=mode==='explode'?'COMPONENTES SEPARADOS':mode==='macro'?'DETALHE DA HASTE':'VISTA COMPLETA';
 $('#mode-label').textContent=label;$('#explode-toggle').classList.toggle('active',mode==='explode');$('#macro-toggle').classList.toggle('active',mode==='macro');$('#rotate-toggle').classList.toggle('active',S.auto);$('#explode-toggle').setAttribute('aria-pressed',String(mode==='explode'));$('#macro-toggle').setAttribute('aria-pressed',String(mode==='macro'));
 if(mode==='explode'){S.pYaw=0;S.zoom=1;S.pPitch=.10;}
 if(mode==='macro'){S.pYaw=1.04;S.pPitch=.12;S.zoom=1.95;}
 if(mode==='normal'){S.zoom=1;}
 syncZoom();
}
function syncZoom(){ $('#zoom-slider').value=String(S.zoom);$('#zoom-value').textContent=S.zoom.toFixed(1)+'×';}
$('#explode-toggle').onclick=()=>updateMode(S.mode==='explode'?'normal':'explode');
$('#macro-toggle').onclick=()=>updateMode(S.mode==='macro'?'normal':'macro');
$('#rotate-toggle').onclick=()=>{S.auto=!S.auto;if(S.auto&&S.mode==='macro'){S.mode='normal';S.zoom=1;syncZoom();$('#mode-label').textContent='VISTA COMPLETA';$('#macro-toggle').classList.remove('active');$('#macro-toggle').setAttribute('aria-pressed','false')};$('#rotate-toggle').classList.toggle('active',S.auto);$('#rotate-toggle').setAttribute('aria-pressed',String(S.auto))};
$('#reset-view').onclick=()=>{updateMode('normal');S.pYaw=.25;S.pPitch=.14;S.auto=!reduced;$('#rotate-toggle').classList.toggle('active',S.auto)};
$('#zoom-slider').oninput=e=>{S.zoom=Number(e.target.value);syncZoom()};
// Bag is a local visual configurator only; it cannot submit orders or charge.
try{const stored=JSON.parse(localStorage.getItem('ignis-selection-v2')||'[]');S.bag=Array.isArray(stored)?stored.filter(i=>lensColors[i.lens]&&frameColors[i.frame]&&Number.isInteger(i.qty)&&i.qty>0&&i.qty<100):[]}catch{}
function bagRender(){
 $('#bag-count').textContent=S.bag.reduce((s,i)=>s+i.qty,0);
 try{localStorage.setItem('ignis-selection-v2',JSON.stringify(S.bag))}catch{}
 const root=$('#bag-items');root.replaceChildren();
 if(!S.bag.length){const empty=document.createElement('div');empty.className='bag-empty';empty.textContent='Sua sacola está vazia.';root.append(empty);return}
 S.bag.forEach((i,index)=>{
  const p=presets.find(p=>p.lens===i.lens&&p.frame===i.frame)||presets.find(p=>p.lens===i.lens);
  const el=document.createElement('div');el.className='bag-item';el.innerHTML='<img alt="" src="./assets/thumb-'+p.id+'.webp"><div><h3>X-Metal / '+lensColors[i.lens].name+'</h3><p>'+frameColors[i.frame].name+' · '+lensColors[i.lens].name+'</p><div class="qty"><button data-d="-1" aria-label="Diminuir quantidade">−</button><span>'+i.qty+'</span><button data-d="1" aria-label="Aumentar quantidade">+</button><button class="remove">Remover</button></div></div>';
  el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{i.qty=clamp(i.qty+Number(b.dataset.d),0,99);if(!i.qty)S.bag.splice(index,1);bagRender()});el.querySelector('.remove').onclick=()=>{S.bag.splice(index,1);bagRender()};root.append(el);
  if(p.frame!==i.frame)requestAnimationFrame(()=>customThumb(el,i));
 })
}
function openBag(){releaseGaze();bagRender();$('#bag-drawer').hidden=false;$('#bag-overlay').hidden=false;document.body.style.overflow='hidden';$('#close-bag').focus()}
function closeBag(){$('#bag-drawer').hidden=true;$('#bag-overlay').hidden=true;document.body.style.overflow='';$('#open-bag').focus()}
$('#open-bag').onclick=openBag;$('#close-bag').onclick=closeBag;$('#bag-overlay').onclick=closeBag;$('#continue-bag').onclick=closeBag;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#bag-drawer').hidden)closeBag()});
$('#add-bag').onclick=()=>{const item=S.bag.find(i=>i.lens===S.lens&&i.frame===S.frame);if(item)item.qty=Math.min(99,item.qty+1);else S.bag.push({lens:S.lens,frame:S.frame,qty:1});openBag()};
bagRender();
// The sticky scene is driven by continuous scroll progress; no timers or video controls.
const story=$('.story'),cinema=$('.cinema'),copy=$('#hero-copy'),bottom=$('#hero-bottom'),ride=$('#ride');
const storyRange=()=>Math.max(1,story.offsetHeight-cinema.offsetHeight);
function scrollToStory(p){window.scrollTo({top:story.offsetTop+storyRange()*p,behavior:reduced?'instant':'smooth'})}
$('#start-ride').onclick=()=>scrollToStory(.42);$('#skip-intro').onclick=()=>$('#atelier').scrollIntoView({behavior:reduced?'instant':'smooth'});
let lastScrollY=window.scrollY,moveSpeed=0,rideCanvas=$('#ride-lines'),rideCtx=rideCanvas.getContext('2d');
function fitCanvas(c,pixel=1.4){const r=c.getBoundingClientRect(); const d=Math.min(devicePixelRatio,pixel);const w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(c.width!==w||c.height!==h){c.width=w;c.height=h;return true}return false}
new ResizeObserver(()=>fitCanvas(rideCanvas)).observe(rideCanvas);
function drawRideLines(t){
 const w=rideCanvas.width,h=rideCanvas.height;rideCtx.clearRect(0,0,w,h);
 // Moving reflected streaks on the road follow the same vanishing point as the photo.
 const hy=.428*h,cx=.5*w;rideCtx.save();rideCtx.globalCompositeOperation='screen';
 for(let i=0;i<26;i++){
  const z=((i*.173+t*5.1)%1+1)%1;
  const depth=z*z;const y=hy+depth*h*.65;
  if(y>h)continue;const side=i%2===0?-1:1,spread=.13+(i%7)*.055;
  const x=cx+side*spread*w*depth*1.5;const yy=y+h*(.008+depth*.045);const xx=x+side*(.009+depth*.045)*w;
  const g=rideCtx.createLinearGradient(x,y,xx,yy);g.addColorStop(0,'transparent');g.addColorStop(.45,side<0?'rgba(109,205,255,'+(.08+depth*.20)+')':'rgba(255,105,63,'+(.08+depth*.20)+')');g.addColorStop(1,'transparent');
  rideCtx.strokeStyle=g;rideCtx.lineWidth=.5+depth*3.4;rideCtx.beginPath();rideCtx.moveTo(x,y);rideCtx.lineTo(xx,yy);rideCtx.stroke();
 }
 rideCtx.restore()
}
const navLinks=$$('.nav nav a');
// The whole introductory viewport is a gaze target, including the header and swatches.
const avatar=$('#avatar-view'), restYaw=-.32;
const gaze={heading:restYaw,nod:0,bank:0},goal={...gaze},speed={heading:0,nod:0,bank:0};
let contact=null;
function releaseGaze(){
 contact=null;
 Object.assign(goal,{heading:restYaw,nod:0,bank:0});
}
function pointAt(e){
 if(S.scroll>.15||!$('#bag-drawer').hidden||!e.isPrimary)return;
 const rect=cinema.getBoundingClientRect(),w=rect.width,h=rect.height;
 const scale=portraitSize(w,h);
 const x=e.clientX-rect.left-w*(w<=680?.52:.68)-.132*scale;
 const y=e.clientY-rect.top-h*(w<=680?.56:.46);
 const damp=reduced?.38:1;
 goal.heading=.67*Math.tanh(x/Math.min(scale*1.04,w*.31))*damp;
 goal.nod=(y<0?.225:.35)*Math.tanh(y/(h*.315))*damp;
 goal.bank=-goal.heading*(.055+.19*Math.max(0,goal.nod));
}
function portraitSize(w,h){return w<=680?Math.min(h*.36,w*.77):Math.min(h*.54,w*.55)}
function advanceGaze(dt){
 // Closed-form critically damped springs give the same timing at 30, 60 or 120 Hz.
 for(const axis of ['heading','nod','bank']){
  const rate=axis==='heading'?21:axis==='nod'?19:14;
  const error=gaze[axis]-goal[axis],v=speed[axis]+rate*error,falloff=Math.exp(-rate*dt);
  gaze[axis]=goal[axis]+(error+dt*v)*falloff;
  speed[axis]=(speed[axis]-rate*dt*v)*falloff;
  if(reduced||Math.abs(gaze[axis]-goal[axis])+Math.abs(speed[axis])<.00015){
   gaze[axis]=goal[axis];speed[axis]=0;
  }
 }
}
window.addEventListener('pointermove',e=>{
 if(e.pointerType!=='touch'||contact===e.pointerId)pointAt(e);
},{passive:true,capture:true});
window.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||S.scroll>.15||!$('#bag-drawer').hidden)return;
 contact=e.pointerId;pointAt(e);
},{passive:true,capture:true});
window.addEventListener('pointerup',e=>{
 if(e.pointerId===contact){
  contact=null;
  if(e.pointerType==='touch')releaseGaze();
 }
},{capture:true,passive:true});
window.addEventListener('pointercancel',releaseGaze);
window.addEventListener('blur',releaseGaze);
document.documentElement.addEventListener('pointerleave',releaseGaze);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseGaze()});
avatar.style.cursor='default';
function dragProduct(el){
 let active=null,lastX=0,lastY=0;
 el.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.target.closest('button'))return;
  active=e.pointerId;lastX=e.clientX;lastY=e.clientY;el.style.cursor='grabbing';
  try{el.setPointerCapture(e.pointerId)}catch{}
 });
 el.addEventListener('pointermove',e=>{
  if(e.pointerId!==active)return;
  S.pYaw+=(e.clientX-lastX)*.009;S.pPitch=clamp(S.pPitch+(e.clientY-lastY)*.006,-.7,.9);
  lastX=e.clientX;lastY=e.clientY;S.auto=false;$('#rotate-toggle').classList.remove('active')
 });
 const stop=()=>{active=null;el.style.cursor='grab'};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,stop)
}
dragProduct($('#product-visual'));
const stage=$('#scene'),atelier=$('#atelier'),product=$('#product-visual'),poster=$('#poster');
const overlay=$('.intro-overlay'),studio=$('.studio-back'),nav=$('.nav'),steps=$('.story-position'),marks=$$('.story-position span');
const road=$('#ride-road'),cockpit=$('#ride-bike'),words=$('#ride-words'),rideBottom=$('.ride-bottom');
let meshes,textures,engine,sceneKey='',lastTime=0,exploded=0,zoom=1,rot=.25,tilt=.14;
async function texture(name){
 const im=new Image();im.src='./assets/'+name+'.webp';await im.decode();
 const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
 return g.getImageData(0,0,c.width,c.height)
}
async function start(){
 const [raw,skin,alloy,lens]=await Promise.all([Promise.all([0,1].map(i=>fetch('./assets/optics.bin.part'+i).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}))).then(parts=>new Blob(parts).arrayBuffer()),...['skin','alloy','iridium'].map(texture)]);
 meshes=unpack(raw);textures=[skin,alloy,lens,lens,alloy,alloy];
 let canvas=stage;
 function software(){
  const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;
  for(const m of meshes)m.gpuHead=false;
  engine=renderer(canvas,meshes,textures,true);sceneKey=''
 }
 try{engine=renderer(canvas,meshes,textures);canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();software()})}catch(e){console.warn(e);software()}
 requestAnimationFrame(tick)
}
function customThumb(el,item){
 if(!engine||!el.isConnected)return;
 const c=document.createElement('canvas');c.width=360;c.height=216;const ctx=c.getContext('2d'),out=ctx.createImageData(360,216);
 const subset=meshes.slice(1);
 project(subset,{face:false,scale:312,distance:2.35,cx:173,cy:106,focus:[0,0,.09],yaw:.38,pitch:.28,lens:lensColors[item.lens].rgb,metal:frameColors[item.frame].rgb,explode:0});
 raster(subset,textures,out.data,new Float32Array(360*216),360,216);ctx.putImageData(out,0,0);el.querySelector('img').src=c.toDataURL('image/webp');sceneKey=''
}
const logMix=(a,b,t)=>a*Math.pow(b/a,t);
function tick(now){
 requestAnimationFrame(tick);
 const dt=Math.min(.085,(now-lastTime)/1000);lastTime=now;
 const w=cinema.offsetWidth,h=cinema.offsetHeight,mobile=w<=680;
 const raw=clamp((window.scrollY-story.offsetTop)/storyRange());
 const k=reduced?1:1-Math.exp(-dt*14);
 S.scroll=lerp(S.scroll,raw,k);if(Math.abs(S.scroll-raw)<.00015)S.scroll=raw;
 const p=S.scroll,dy=window.scrollY-lastScrollY;lastScrollY=window.scrollY;moveSpeed=lerp(moveSpeed,dy,k);
 const enter=mix(p,.024,.36),exit=mix(p,.69,.975),face=p<.535,wide=p>.358&&p<.692;
 const fade=1-mix(p,.032,.128),ui=mix(p,.905,.994);
 copy.style.opacity=bottom.style.opacity=fade;copy.inert=bottom.inert=fade<.25;copy.style.translate=(-46*(1-fade))+'px 0';bottom.style.transform='translateY('+(45*(1-fade))+'px)';
 overlay.style.opacity=1-mix(p,.04,.165);studio.style.opacity=face?0:1;
 atelier.style.opacity=ui;atelier.style.pointerEvents=ui>.75?'auto':'none';atelier.inert=ui<.75;
 steps.style.opacity=1-ui;marks.forEach((m,i)=>m.classList.toggle('active',i===(p<.34?0:p<.71?1:2)));
 nav.classList.toggle('solid',p>.94);nav.style.pointerEvents=p>.20&&p<.80?'none':'auto';nav.style.opacity=1-mix(p,.105,.20)*(1-mix(p,.80,.91));
 const section=window.scrollY+innerHeight*.38>=$('#colecao').offsetTop?'#colecao':p>.90?'#atelier':'#inicio';
 navLinks.forEach(a=>a.classList.toggle('active',a.hash===section));
 if(window.scrollY>story.offsetHeight){return}
 if(p>.15)releaseGaze();
 advanceGaze(dt);
 if(p>.975&&S.auto&&!reduced)S.pYaw+=dt*.27;
 rot=lerp(rot,S.pYaw,k);tilt=lerp(tilt,S.pPitch,k);zoom=lerp(zoom,S.zoom,k);exploded=lerp(exploded,S.mode==='explode'?1:0,k);
 const settle=mix(p,.025,.146),anchor=mix(p,.154,.270);
 const yaw=face?lerp(restYaw,0,settle)-.22*anchor:lerp(-.22,rot%(Math.PI*2),exit);
 const pitch=face?0:tilt*exit;
 const pose=face&&settle<1?{heading:gaze.heading*(1-settle),nod:gaze.nod*(1-settle),bank:gaze.bank*(1-settle)}:null;
 const distance=face?lerp(4.6,1.48,enter):lerp(1.48,2.42,exit);
 const dstX=product.offsetLeft+product.offsetWidth*.5,dstY=product.offsetTop+product.offsetHeight*.45;
 const startScale=portraitSize(w,h);
 const endScale=Math.min(product.offsetWidth*.79,product.offsetHeight*(mobile?.93:1.10))*zoom/(1+.39*exploded);
 const through=Math.max(h*10.2,w*5.85);
 const metric=face?logMix(startScale,through,enter):logMix(through,endScale,exit);
 const cx=face?w*lerp(mobile?.52:.68,.5,settle):lerp(w*.5,dstX,exit);
 const cy=face?h*lerp(mobile?.56:.46,.5,settle):lerp(h*.5,dstY,exit);
 const focus=face?[.185*anchor,.001*anchor,lerp(.32,.446,anchor)]:[.185*(1-exit),.001*(1-exit),lerp(.446,.09,exit)];
 const canvas=$('#scene');
 const moving=Math.abs(raw-p)>.0003||Math.abs(dy)>0||(pose&&(Math.abs(speed.heading)+Math.abs(speed.nod)>.045));
 const ratio=engine.hardware?Math.min(devicePixelRatio,2,Math.sqrt(4300000/(w*h))):Math.min(1.65,Math.sqrt((moving?680000:2230000)/(w*h)));
 const rw=Math.round(w*ratio),rh=Math.round(h*ratio);
 const key=[rw,rh,face,pose?.heading.toFixed(4),pose?.nod.toFixed(4),pose?.bank.toFixed(4),S.frame,S.lens,metric.toFixed(1),yaw.toFixed(4),pitch.toFixed(4),exploded.toFixed(4),cx.toFixed(1),cy.toFixed(1)].join(',');
 if(!wide&&key!==sceneKey){
  if(canvas.width!==rw||canvas.height!==rh){canvas.width=rw;canvas.height=rh}
  const cover=Math.max(w/1600,h/900),roadScale=face?1.06:1.52;
  const shiftY=(face?0:-.015*h)+(.5-.427)*(h-900*cover);
  project(meshes,{pose,align:mix(p,.143,.232)*(1-mix(p,.83,.913)),width:rw,height:rh,roadWidth:1600*cover*ratio*roadScale,roadHeight:900*cover*ratio*roadScale,shiftY:ratio*shiftY*roadScale,yaw,pitch,distance,scale:metric*ratio,cx:cx*ratio,cy:cy*ratio,focus,face,lens:lensColors[S.lens].rgb,metal:frameColors[S.frame].rgb,explode:face?0:exploded});
  engine.draw();sceneKey=key;poster.hidden=true;
 }
 if(wide)poster.hidden=true;
 canvas.style.visibility=wide?'hidden':'visible';
 canvas.style.clipPath=p>.965?'inset('+Math.max(0,product.offsetTop-12)+'px '+Math.max(0,w-product.offsetWidth-product.offsetLeft)+'px '+Math.max(0,h-product.offsetTop-product.offsetHeight)+'px 0)':'none';
 const reveal=mix(p,.234,.326)*(1-mix(p,.705,.834)),run=span(p,.34,.72);
 ride.style.visibility=reveal>0?'visible':'hidden';ride.style.opacity=reveal;
 if(reveal>0){
  ride.style.clipPath=wide?'none':lensPath(meshes,ratio);
  const curve=Math.sin(run*Math.PI*3),sway=curve*.88+Math.tanh(moveSpeed/60)*.36;
  road.style.transform='translate3d('+(-curve*2.2)+'%,'+(-run*1.5)+'%,0) scale('+(1.06+run*.46)+') rotate('+sway+'deg)';
  cockpit.style.transform='translate3d('+(curve*.65)+'%,'+(Math.sin(run*Math.PI*6)*.65)+'%,0) scale(1.04) rotate('+(-sway*.8)+'deg)';
  cockpit.style.opacity=mix(p,.28,.39)*(1-mix(p,.676,.778));
  words.style.opacity=mix(p,.37,.417)*(1-mix(p,.43,.518));words.style.transform='translateY('+(-run*66)+'px)';
  rideBottom.style.opacity=mix(p,.37,.43)*(1-mix(p,.63,.7));$('#ride-progress').style.width=run*100+'%';drawRideLines(run)
 }
}
syncZoom();if(reduced){S.auto=false;$('#rotate-toggle').classList.remove('active')}
start().catch(e=>{console.error(e);const b=$('#start-ride');b.textContent='Recarregar experiência 3D';b.onclick=()=>location.reload()});
