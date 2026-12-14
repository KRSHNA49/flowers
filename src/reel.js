// Local playback and controls. The reference frameLoop reads these bindings.
const params=new URLSearchParams(location.search);
const ui=document.querySelector('#ui');
const message=document.querySelector('#status');
const save=document.querySelector('#save');
const play=document.querySelector('#play'),replay=document.querySelector('#replay');
const replaying=gl.getUniformLocation(prog,'uReplay');
const reelLily=gl.getUniformLocation(prog,'uReelLily');
const roseView=gl.getUniformLocation(prog,'uRoseView');
const roseAction=gl.getUniformLocation(prog,'uRoseAction');
// Slow the animation clock independently of drag, pinch and wheel input.
const playbackRate=.90;
// Each interval includes the opening, a hold on the full bloom and the close.
const shotLength=2.95,mixedLength=4,closeTime=.38;
const duration={rose:1.65,spider:1.62,mixed:1.80,lily:1.54,sunflower:1.42,hydrangea:1.52,lavender:1.34};
const buttons=Array.from(ui.children),ids=buttons.map(b=>b.dataset.id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const mouse={x:0,y:0,tx:0,ty:0},zoom={cur:1,target:1};
// A double-click on the animated edition has no query string.
const motionMode=params.get('motion')??document.documentElement.dataset.motion;
let paused=motionMode==='off'||(reduced.matches && motionMode!=='on'),t=0,last=performance.now();
const FLOWER_META={};
let currentFlower='',wanted='',loading='',worker=null,upload=null,dirty=true;
let framePending=false;
function queueFrame(){
  if(framePending || !currentFlower || document.hidden)return;
  framePending=true;
  requestAnimationFrame(animate);
}
// All seven sets use 193.3 MiB. The two largest fit in 95 MiB on mobile.
const compact=(navigator.deviceMemory || 8)<=4 || matchMedia('(pointer: coarse)').matches;
const cacheBudget=(compact?96:196)*1024*1024;
let residentBytes=0;
ui.classList.toggle('side',params.get('tabs')==='side');

// The reel steps backwards along the selector. Hold the mixed bouquet longer.
const sequence=[...ids].reverse();
const first=params.get('flower');
let playing=!paused && !ids.includes(first),openedAt=0;
const nextShot=(from=currentFlower)=>sequence[(sequence.indexOf(from)+1)%sequence.length];
function playback(run,freeze=false){
  if(paused && !freeze)last=performance.now();
  playing=run;paused=freeze;dirty=true;
  queueFrame();
  play.dataset.running=String(run);
  play.title=run?'Pause animation':'Play all flowers';
  play.setAttribute('aria-label',play.title);
}
function playAll(){
  const resuming=paused && currentFlower;
  playback(true);
  if(resuming){
    // Preserve the camera and the current position in the reel.
    prefetch();
    return;
  }
  openedAt=t;
  zoom.target=1;mouse.tx=0;mouse.ty=0;
  if(currentFlower && currentFlower===wanted){
    if(bloom.phase==='idle')closeFor(currentFlower);
    prefetch();
  }
}
playback(playing,paused);
play.addEventListener('click',()=>playing?playback(false,true):playAll());
replay.addEventListener('click',()=>{
  playback(false);
  select(currentFlower||wanted);
});
save.addEventListener('click',()=>{
  const name=buttons[ids.indexOf(currentFlower)].textContent;
  save.disabled=true;
  // Flatten only the bouquet onto black. Keep the letter and rain out of exports.
  const still=document.createElement('canvas');
  still.width=cv.width;
  still.height=cv.height;
  const context=still.getContext('2d',{alpha:false});
  if(!context){
    save.disabled=false;
    message.textContent='Could not save the image. Try again.';
    return;
  }
  context.drawImage(cv,0,0);
  still.toBlob(blob=>{
    save.disabled=false;
    if(!blob){
      message.textContent='Could not save the image. Try again.';
      return;
    }
    const link=document.createElement('a');
    link.download='Botanical Bouquet - '+name+'.png';
    link.href=URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  },'image/png');
});

const maxBufferSize=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
function resize(){
  dirty=true;
  queueFrame();
  const w=cv.clientWidth,h=cv.clientHeight;
  // Keep native detail but avoid rendering a 2x supersampled 4K desktop.
  const pixelBudget=compact?4800000:9000000;
  const ratio=Math.min(Math.max(2,devicePixelRatio),3,Math.sqrt(pixelBudget/(w*h)),
    maxBufferSize/Math.max(w,h));
  const width=Math.round(w*ratio),height=Math.round(h*ratio);
  if(cv.width!==width || cv.height!==height){cv.width=width;cv.height=height;}
  const rail=ui.classList.contains('side')?ui.getBoundingClientRect().right:0;
  const top=h<=540?34:38;
  const bottom=rail?18:h-ui.getBoundingClientRect().top+10;
  const lily=currentFlower==='lily';
  gl.viewport(Math.round(rail*ratio*.5),lily?0:Math.round((bottom-top)*ratio*.5),cv.width,cv.height);
  if(!currentFlower)return;
  const meta=FLOWER_META[currentFlower];
  if(lily){
    // Original reel framing, including the allowance for the bottom row.
    const clearance=Math.max(.38,1-2*(rail?8:bottom-4)/h);
    meta.spanY=meta.originalY*Math.max(1.09,1.03/clearance);
    meta.spanX=meta.originalX*w/Math.max(w-rail,w*.55);
    return;
  }
  meta.fullHeight=meta.originalY*h/Math.max(h-top-bottom,h*.38);
  meta.fullWidth=meta.originalX*w/Math.max(w-rail,w*.55);
  // The two close-ups can spend some stem length on larger flowers. On a
  // narrow screen the width already limits the view, so keep the whole stem.
  const room=meta.fullHeight*w/(meta.fullWidth*h)-1;
  const extra=currentFlower==='spider'?.38:currentFlower==='rose'?.17:0;
  meta.closeUp=clamp(room,0,extra);
}

// Animation poses in seconds. Hold on the ink drawing, cut to the open
// silhouette, then let the outer petals rebound before the centre unfolds.
function rosePose(progress){
  const sec=progress*duration.rose;
  const ease=(a,b)=>{
    const x=clamp((sec-a)/(b-a),0,1);
    return x*x*(3-2*x);
  };
  // Keep the two ink poses together through the change of speed.
  const drawBack=ease(.45,.64);
  const strike=sec>=.705;
  const cut=sec<.64||sec>=.765?0:strike?1:-1;
  const age=strike
    ? .56+.21*ease(.765,1.02)+.23*ease(1.02,duration.rose)
    : .41*ease(0,.46)-.038*drawBack;
  const kick=strike?1-1.10*ease(.765,.98)+.10*ease(.98,1.23):-.24*drawBack;
  return {age,kick,cut};
}
function striking(){
  return currentFlower==='rose' && bloom.phase==='opening' && !reduced.matches;
}

function frameCamera(dt){
  const meta=FLOWER_META[currentFlower];
  const lily=currentFlower==='lily';
  const follow=1-Math.exp(-dt*(lily?3.72:10));
  mouse.x+=(mouse.tx-mouse.x)*follow;
  mouse.y+=(mouse.ty-mouse.y)*follow;
  zoom.cur+=(zoom.target-zoom.cur)*(lily?1-Math.exp(-5*dt):follow);
  if(currentFlower==='lily'){
    // Keep the front lily facing out and the two left lilies in profile.
    return {ax:-.01+Math.sin(t*.17+1)*.025+mouse.y*.18,ay:-.28+Math.sin(t*.23)*.04+mouse.x*.32};
  }
  // Ease in from a three-quarter view independently of the user's orbit.
  const u=clamp(bloom.progress,0,1);
  // Ease camera acceleration to zero as the last petals settle.
  const entry=1-u*u*u*(10+u*(6*u-15));
  const rose=currentFlower==='rose';
  if(rose){
    const pose=striking()?rosePose(u):{age:u,kick:0,cut:0};
    gl.uniform3f(roseAction,pose.age,pose.kick,pose.cut);
  }
  const ax=meta.pitch+.066*entry+.022*Math.sin(t*.55)+mouse.y*.18;
  const ay=meta.yaw-(rose?.22:.18)*entry+meta.swing*Math.sin(t*.46)+mouse.x*.32;
  meta.camW=meta.distance+.92*entry;
  const closer=meta.closeUp*(1-entry);
  meta.spanY=meta.fullHeight*(1+.048*entry)/(1+closer);
  meta.camY=meta.originalCamY-closer*(rose?1.8:1.34);
  meta.spanX=meta.fullWidth*(1+.048*entry);
  return {ax,ay};
}
window.addEventListener('resize',resize);
resize();

function mark(id){
  for(const button of buttons){
    const active=button.dataset.id===id;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
    button.title=active?'Replay bloom':button.textContent;
    if(active)button.scrollIntoView({block:'nearest',inline:'center',behavior:reduced.matches?'instant':'smooth'});
  }
}
function activate(id){
  // Reset only at the cut between arrangements. A replay keeps the user's view.
  if(currentFlower && id!==currentFlower){
    mouse.x=mouse.y=mouse.tx=mouse.ty=0;
    zoom.cur=zoom.target=1;
  }
  currentFlower=id;
  FLOWER_META[id].lastUsed=performance.now();
  gl.uniform1f(reelLily,id==='lily'?1:0);
  gl.uniform1f(roseView,id==='rose'?1:0);
  gl.uniform1f(replaying,0);
  cv.dataset.flower=id;
  message.textContent='';
  if(!ui.querySelector('.active[data-id="'+id+'"]'))mark(id);
  resize();
  openedAt=t;
  bloom.pendingKey=null;
  bloom.phase=paused?'idle':'opening';
  bloom.progress=paused?1:stemPose(id)*.5;
  prefetch();
}

function closeFor(id){
  if(striking())bloom.progress=rosePose(bloom.progress).age;
  gl.uniform1f(replaying,id===currentFlower?1:0);
  if(currentFlower==='rose')gl.uniform1f(roseView,id===currentFlower?2:1);
  if(bloom.phase!=='closing')bloom.dir=ids.indexOf(id)>=ids.indexOf(currentFlower)?1:-1;
  bloom.pendingKey=id;
  bloom.phase='closing';
}

function makeRoom(bytes){
  const oldest=Object.keys(FLOWER_META).sort((a,b)=>FLOWER_META[a].lastUsed-FLOWER_META[b].lastUsed);
  for(const id of oldest){
    if(residentBytes+bytes<=cacheBudget)break;
    if(id===currentFlower || id===wanted)continue;
    const {layers,size}=FLOWER_META[id];
    for(const {b} of Object.values(layers))if(b)gl.deleteBuffer(b);
    residentBytes-=size;
    delete FLOWER_META[id];
  }
}

// Stream large layers while the previous flower is still drawing. The first
// shot can upload directly because there is no live frame to interrupt.
const chunkBytes=4*1024*1024;
function stage({id,meta,buffers}){
  const parts=Object.entries(buffers);
  const size=parts.reduce((total,[,data])=>total+data.byteLength,0);
  makeRoom(size);
  upload={id,meta,parts,size,layers:{},offset:0};
  if(!currentFlower)uploadFrame();
  else queueFrame();
}
function uploadFrame(){
  const {id,meta,parts,size,layers}=upload;
  let left=currentFlower?chunkBytes:Infinity;
  while(parts.length && left>0){
    const [key,data]=parts[0];
    if(!data.length){
      layers[key]={b:null,n:0};
      parts.shift();
      continue;
    }
    if(!upload.offset)layers[key]={b:gl.createBuffer(),n:data.length/11};
    gl.bindBuffer(gl.ARRAY_BUFFER,layers[key].b);
    if(!upload.offset && data.byteLength<=left){
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      left-=data.byteLength;
    }else{
      if(!upload.offset)gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.STATIC_DRAW);
      const count=Math.min(left,data.byteLength-upload.offset);
      gl.bufferSubData(gl.ARRAY_BUFFER,upload.offset,data.subarray(upload.offset/4,(upload.offset+count)/4));
      upload.offset+=count;
      left-=count;
      if(upload.offset<data.byteLength)return;
    }
    parts.shift();
    upload.offset=0;
  }
  if(parts.length)return;
  upload=null;
  residentBytes+=size;
  FLOWER_META[id]={...meta,layers,size,lastUsed:performance.now(),
    originalY:meta.spanY,originalX:meta.spanX,originalCamY:meta.camY,distance:meta.camW};
  if(id===wanted && (!currentFlower || paused))activate(id);
  else if(id===wanted && id==='lily' && !playing)prepare('rose');
  else prefetch();
}

const workerURL=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
let releaseTimer;
function releaseWorker(){
  clearTimeout(releaseTimer);
  worker?.terminate();
  worker=null;
  loading='';
}
function prepare(id){
  if(!id || FLOWER_META[id] || upload || loading===id)return;
  if(loading){
    if(id!==wanted)return;
    // Only a direct choice may preempt a speculative build.
    releaseWorker();
  }
  clearTimeout(releaseTimer);
  if(!worker){
    worker=new Worker(workerURL);
    worker.onmessage=({data})=>{
      loading='';
      stage(data);
      // Release the scratch arrays once the queue drains.
      if(!loading){
        // A fully warmed reel needs no more scratch buffers, even during playback.
        if(ids.every(key=>key===upload?.id || FLOWER_META[key]))releaseWorker();
        else releaseTimer=setTimeout(releaseWorker,4000);
      }
    };
    worker.onerror=()=>{
      releaseWorker();
      playback(false,paused);
      wanted=currentFlower;
      bloom.pendingKey=null;
      bloom.phase='idle';bloom.progress=1;mark(currentFlower);
      message.textContent='Could not load the flowers. Select a flower to retry.';
    };
  }
  loading=id;
  worker.postMessage(id);
}
function prefetch(){
  if(!FLOWER_META[wanted])return prepare(wanted);
  if(document.hidden || loading || upload)return;
  // Manual selection stops autoplay. Prepare the expensive adjacent rose
  // while the lily opens, including on touch devices without hover.
  if(!playing){
    if(!paused && currentFlower===wanted && (wanted==='lily'||bloom.phase==='idle'))
      prepare(ids[(ids.indexOf(wanted)+1)%ids.length]);
    return;
  }
  // Warm one neighbour at a time. Never cycle through evictions on phones.
  let next=nextShot(wanted);
  if(!compact){
    // Once the following shot is safe, warm the slowest manual selection.
    if(FLOWER_META[next] && !FLOWER_META.rose)return prepare('rose');
    while(next!==wanted && FLOWER_META[next])next=nextShot(next);
  }
  prepare(next);
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){
    last=performance.now();
    queueFrame();
    prefetch();
  }
});

function select(id){
  playback(false,paused && currentFlower!==id);
  wanted=id;
  mark(id);
  message.textContent='';
  if(currentFlower && !paused)closeFor(id);
  else if(FLOWER_META[id])activate(id);
  prepare(id);
}
for(const button of buttons){
  button.addEventListener('click',()=>select(button.dataset.id));
  button.addEventListener('pointerenter',()=>{
    if(currentFlower===wanted && !compact && !loading)prepare(button.dataset.id);
  });
}

// Keep the reference spiral live through the turn. Match the narrow stem
// pose across the different growth multipliers used in the vertex shader.
function stemPose(id){
  return id==='lily'?.32:id==='rose'?.125:.23;
}

function advanceBloom(dt){
  if(paused)return;
  if(bloom.phase==='closing'){
    if(!FLOWER_META[bloom.pendingKey]){
      // Respond immediately on a cold selection without closing to black.
      bloom.progress+=(.81-bloom.progress)*(1-Math.exp(-4*dt));
      return;
    }
    const next=bloom.pendingKey;
    const stop=stemPose(currentFlower);
    const fold=playing?closeTime:.32;
    bloom.progress-=dt*(1-stop)/fold;
    if(bloom.progress<=stop){
      const carry=Math.min(dt,(stop-bloom.progress)*fold/(1-stop));
      if(next!==currentFlower)activate(next);
      else{
        openedAt=t;
        bloom.pendingKey=null;
        bloom.phase='opening';
      }
      bloom.progress=stemPose(next)+carry/duration[next];
    }
  }else if(bloom.phase==='opening'){
    bloom.progress=Math.min(1,bloom.progress+dt/duration[currentFlower]);
    if(bloom.progress===1){
      bloom.phase='idle';
      prefetch();
    }
  }
}

function animate(now){
  framePending=false;
  if(currentFlower && !document.hidden){
    if(upload)uploadFrame();
    if(playing && bloom.phase==='idle' && wanted===currentFlower &&
       t-openedAt>=(currentFlower==='mixed'?mixedLength:shotLength)-closeTime){
      const next=nextShot();
      if(FLOWER_META[next]){
        wanted=next;
        closeFor(next);
      }else prepare(next);
    }
    const moving=Math.abs(mouse.tx-mouse.x)+Math.abs(mouse.ty-mouse.y)+Math.abs(zoom.target-zoom.cur)>.0001;
    if(!paused || dirty || moving){
      frameLoop(now);
      dirty=false;
      if(!cv.dataset.phase)save.disabled=false;
      if(cv.dataset.phase!==bloom.phase)cv.dataset.phase=bloom.phase;
    }
    if(!paused || moving || upload)queueFrame();
  }
}
reduced.addEventListener('change',()=>{
  playback(false,reduced.matches);
  if(paused){
    if(wanted!==currentFlower && FLOWER_META[wanted])activate(wanted);
    bloom.phase='idle';bloom.pendingKey=null;bloom.progress=1;
  }
});

const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
const pointers=new Map();
const distance=()=>{
  const [a,b]=pointers.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
};
function magnify(factor){
  zoom.target=clamp(zoom.target*factor,.55,2.5);
  queueFrame();
}
function orbit(dx,dy){
  mouse.tx+=dx/.32;
  mouse.ty=clamp(mouse.ty+dy/.18,-7.8,7.8);
  queueFrame();
}
cv.addEventListener('pointerdown',e=>{
  if(playing)playback(false);
  cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,e);
});
cv.addEventListener('pointermove',e=>{
  const old=pointers.get(e.pointerId);
  if(!old)return;
  const before=pointers.size===2?distance():0;
  pointers.set(e.pointerId,e);
  if(before) magnify(distance()/before);
  else if(pointers.size===1)orbit((e.x-old.x)*5/innerHeight,(e.y-old.y)*4/innerHeight);
});
cv.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId));
cv.addEventListener('wheel',e=>{
  e.preventDefault();if(playing)playback(false);magnify(Math.exp(-e.deltaY*.0012));
},{passive:false});
window.addEventListener('keydown',e=>{
  if(e.target.closest('dialog') || e.ctrlKey || e.metaKey || e.altKey)return;
  const key=e.key;
  if(key===' ' && e.target.matches('button'))return;
  if(key===' '){
    playback(false,!paused);
  }else if(key==='s'||key==='S'){
    if(!e.repeat)save.click();
  }else if(key==='r'||key==='R'){
    playAll();
  }else if(/^[1-7]$/.test(key))select(ids[Number(key)-1]);
  else if(key.startsWith('Arrow') && e.target!==cv){
    const target=ids.indexOf(wanted)+(['ArrowRight','ArrowDown'].includes(key)?1:-1);
    const button=buttons[(target+buttons.length)%buttons.length];
    button.focus({preventScroll:true});button.click();
  }else{
    switch(key){
      case 'Home':mouse.tx=mouse.ty=0;zoom.target=1;queueFrame();break;
      case '+':case '=':magnify(1.12);break;
      case '-':magnify(1/1.12);break;
      case 'ArrowLeft':orbit(-.13,0);break;
      case 'ArrowRight':orbit(.13,0);break;
      case 'ArrowUp':orbit(0,-.13);break;
      case 'ArrowDown':orbit(0,.13);break;
      default:return;
    }
    if(playing)playback(false);
  }
  e.preventDefault();
});
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();message.textContent='Restoring the 3D view…';});
cv.addEventListener('webglcontextrestored',()=>location.reload());
wanted=playing?sequence[0]:ids.includes(first)?first:'rose';
mark(wanted);
prepare(wanted);
