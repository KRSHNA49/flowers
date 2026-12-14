import { chromium } from 'playwright-core';
import {mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {previewServer} from './serve.mjs';

const pages=process.argv.includes('--pages');
const server=pages?previewServer():null;
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true,args:['--enable-unsafe-swiftshader']});
const output=process.env.BOUQUET_CAPTURES||join(tmpdir(),'botanical-studio-checks');
await mkdir(output,{recursive:true});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1160,height:810},deviceScaleFactor:process.env.BOUQUET_CAPTURES?2:1,reducedMotion:'reduce'});
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('pageerror',e=>errors.push(e.message));
  // Track the actual camera and growth uniforms without taking extra screenshots.
  await page.addInitScript(()=>{
    const gl=WebGLRenderingContext.prototype,names=new WeakMap();
    const locate=gl.getUniformLocation,set=gl.uniform1f,matrix=gl.uniformMatrix3fv,draw=gl.drawArrays;
    window.motion={cuts:[],allocations:0,bytes:0,requests:0};
    const request=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=callback=>{
      if(callback.name==='animate')motion.requests++;
      return request(callback);
    };
    const upload=gl.bufferData,sub=gl.bufferSubData,bind=gl.bindBuffer,vector=gl.uniform3f;
    const clouds=new WeakMap();
    let bound;
    gl.bindBuffer=function(target,buffer){
      if(target===this.ARRAY_BUFFER)bound=buffer;
      return bind.call(this,target,buffer);
    };
    function scan(offset,data){
      const cloud=clouds.get(bound);
      if(!cloud)return;
      const start=offset/4;
      for(let i=0;i<data.length;i++){
        const field=(start+i)%11;
        if(field===1)cloud.base=Math.min(cloud.base,data[i]);
        if(field===9 && data[i]>1.5)cloud.folds++;
      }
    }
    gl.bufferData=function(target,data,usage){
      if(ArrayBuffer.isView(data))motion.bytes+=data.byteLength;
      if((data.byteLength??data)>=200000*44){
        motion.allocations++;
        clouds.set(bound,{base:Infinity,folds:0});
        if(ArrayBuffer.isView(data))scan(0,data);
      }
      return upload.call(this,target,data,usage);
    };
    gl.bufferSubData=function(target,offset,data){
      motion.bytes+=data.byteLength;
      if(data.byteLength>4*1024*1024)throw Error('Oversized streaming upload');
      scan(offset,data);
      return sub.call(this,target,offset,data);
    };
    gl.uniform3f=function(loc,x,y,z){
      if(names.get(loc)==='uRoseAction' && motion.cuts.at(-1)!==z)motion.cuts.push(z);
      return vector.call(this,loc,x,y,z);
    };
    gl.getUniformLocation=function(program,name){
      const loc=locate.call(this,program,name);
      if(loc)names.set(loc,name);
      return loc;
    };
    gl.uniform1f=function(loc,x){
      const name=names.get(loc);
      if(name==='uF')motion.zoom=x;
      if(name==='uCamW')motion.distance=x;
      if(name==='uRoseView')motion.roseView=x;
      if(name==='uReelLily')motion.reelLily=x;
      if(name==='uBloom') {
        if(x<motion.age && x<.8)motion.closed=true;
        if(motion.closed && x>motion.age && x<1)motion.opened=true;
        motion.age=x;
      }
      return set.call(this,loc,x);
    };
    gl.uniformMatrix3fv=function(loc,transpose,value){
      if(names.get(loc)==='uR')motion.camera=value.join(',');
      return matrix.call(this,loc,transpose,value);
    };
    gl.drawArrays=function(mode,start,count){
      if(mode===this.POINTS){
        motion.points=count;motion.lines=0;
        motion.shown=document.querySelector('canvas').dataset.flower;
        Object.assign(motion,clouds.get(bound));
      }
      else if(mode===this.LINES)motion.lines+=count;
      else throw Error('Expected only points and lines');
      const result=draw.call(this,mode,start,count);
      if(mode===this.POINTS && motion.shown==='lily' && motion.age>.18 && motion.age<.24 && !motion.seedChecked){
        const w=this.drawingBufferWidth,h=this.drawingBufferHeight;
        const pixels=new Uint8Array(w*h*4);
        this.readPixels(0,0,w,h,this.RGBA,this.UNSIGNED_BYTE,pixels);
        let red=0;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]>45 && pixels[i]>pixels[i+1]*2)red++;
        motion.seedChecked=true;
        motion.earlyRed=red;
      }
      return result;
    };
  });
  let release=new URL(process.env.BOUQUET_RELEASE||'./dist/index.html',import.meta.url);
  let packetRequests=0;
  if(server){
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    release=new URL('http://127.0.0.1:'+server.address().port+'/flowers/');
    page.on('request',request=>{
      if(request.url()===release.href+'letter.sealed')packetRequests++;
      else if(/^https?:/.test(request.url()) && !request.url().startsWith(release.href))
        errors.push('Unexpected network dependency: '+request.url());
    });
  }else if(process.env.BOUQUET_RELEASE)await page.context().setOffline(true);
  await page.goto(pages || process.env.BOUQUET_RELEASE?release.href+'?motion=off':'http://127.0.0.1:4173');
  // The regular lily keeps its original petal samples. The spider lily now
  // has three distinct umbels with six stamens on each of its 17 florets.
  // Three full-size hydrangeas and two shorter sprays. The mixed head stays solo.
  const counts={lily:[293360,36480],rose:[781486,115088],spider:[321172,28304],hydrangea:[1051678,313328],mixed:[789779,87092]};
  const views={rose:[.11,-.35],spider:[.01,-.90],sunflower:[.21,-.50],hydrangea:[.16,.14],lily:[-.01,-.28]};
  function checkView(id,camera){
    if(!views[id])return;
    const m=camera.split(',').map(Number),[pitch,yaw]=views[id];
    if(Math.abs(Math.atan2(m[5],m[4])-pitch)>.026 || Math.abs(Math.atan2(m[6],m[0])-yaw)>.041)
      throw Error('Unexpected open view for '+id);
  }
  const select=async id=>{
    const button=page.locator('button[data-id="'+id+'"]');
    if(await page.locator('canvas').getAttribute('data-flower')!==id)await button.click();
    await page.waitForFunction(id=>document.querySelector('canvas').dataset.flower===id && motion.shown===id &&
      motion.points>200000 && motion.lines>1000 && motion.age===1,id,{timeout:30000});
    const {points,lines,base,folds,reelLily,distance,camera}=await page.evaluate(()=>motion);
    checkView(id,camera);
    if(await page.locator('#badge').count())throw Error('Unexpected flower heading');
    const drawn=[points,lines];
    if(id==='lily'){
      if(reelLily!==1 || folds!==0 || Math.abs(base+2.5)>.01 || distance!==6.2)
        throw Error('Expected the original reel lily, stems and lens');
    }else if(reelLily!==0 || !(base < -3 && folds>90000)){
      throw Error('Missing long stems or opening poses for '+id);
    }
    if(counts[id] && String(drawn)!==String(counts[id]))throw Error('Reference geometry changed for '+id);
    if(await page.evaluate(()=>motion.roseView>0)!==(id==='rose'))throw Error('Wrong bloom mode for '+id);
    if(await button.getAttribute('aria-pressed')!=='true')throw Error('Selection mismatch');
  };
  const ids=process.argv.slice(2).filter(id=>id!=='--pages');
  for(const id of ids.length ? ids : ['rose','lily','spider','sunflower','lavender','hydrangea','mixed']) {
    await select(id);
    if(process.env.BOUQUET_CAPTURES || ids.length)await page.screenshot({path:join(output,id+'.png')});
    console.log(id+' checked');
  }
  if(!ids.length) {
    await page.locator('button[data-id="mixed"]').focus();await page.keyboard.press('ArrowUp');
    await page.waitForFunction(()=>document.querySelector('canvas').dataset.flower==='hydrangea');
    const builds=await page.evaluate(()=>motion.allocations);
    await select('mixed');
    if(await page.evaluate(()=>motion.allocations)!==builds)throw Error('Re-uploaded the previous bouquet');
    console.log('Warm switch reused the mixed bouquet');
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
    const png=await readFile(await download.path());
    const [width,height]=await page.locator('#gl').evaluate(c=>[c.width,c.height]);
    if(download.suggestedFilename()!=='Botanical Bouquet - Mixed Bouquet.png' ||
       png.length<10000 || png.toString('ascii',1,4)!=='PNG' ||
       png.readUInt32BE(16)!==width || png.readUInt32BE(20)!==height)
      throw Error('Expected a full-resolution PNG of the mixed bouquet');
    const corner=await page.evaluate(async data=>{
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      const photo=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
      const ctx=new OffscreenCanvas(1,1).getContext('2d');
      ctx.drawImage(photo,0,0);
      photo.close();
      return Array.from(ctx.getImageData(0,0,1,1).data);
    },png.toString('base64'));
    // Allow one low bit of RGB variation on canvas readback. Alpha must stay opaque.
    if(corner[3]!==255 || Math.max(...corner.slice(0,3))>1)
      throw Error('PNG background must be black and opaque, got RGBA '+corner);
    console.log('Export corner RGBA',corner);
    const requests=await page.evaluate(()=>motion.requests);
    await page.waitForTimeout(200);
    if(!requests || await page.evaluate(()=>motion.requests)!==requests)
      throw Error('Paused viewer should stop scheduling frames');
    console.log('Saved',width,'x',height,'PNG. Paused viewer is idle.');
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
    await page.setViewportSize({width:390,height:844});
    const heart=page.locator('#heart'),wish=page.locator('#wish');
    const lock=page.locator('#lock'),password=page.locator('#password');
    if(!process.env.LETTER_PASSWORD)throw Error('Set LETTER_PASSWORD to test the locked viewer');
    if(await lock.isVisible() || await wish.isVisible() || await wish.locator('img').count())
      throw Error('Letter should start locked');
    await heart.click();
    if(packetRequests)throw Error('The letter was downloaded before submission');
    await password.pressSequentially('incorrect');
    await password.press('Enter');
    await page.getByText('Incorrect password. Try again.').waitFor();
    if(await wish.locator('img').count() || await page.locator('#shower svg').count() ||
       await page.locator('canvas').getAttribute('data-flower')!=='mixed')
      throw Error('Incorrect password revealed the note or changed the flower');
    await password.pressSequentially(process.env.LETTER_PASSWORD);
    await password.press('Enter');
    await wish.waitFor({state:'visible'});
    await wish.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    const photos=await wish.locator('img').evaluateAll(images=>images.map(img=>({
      width:img.naturalWidth,inline:img.src.startsWith('data:image/jpeg;')
    })));
    if(photos.length!==13 || photos.some(p=>!p.width || !p.inline))
      throw Error('Missing letter photos');
    if(pages && packetRequests!==1)throw Error('Expected a single project-relative letter request');
    const captions=(await wish.locator('img').evaluateAll(images=>images.map(img=>img.alt))).reverse();
    const showing=async index=>(await wish.getAttribute('aria-label')).startsWith(captions[index]+'. ') &&
      await wish.locator('[data-depth="0"] img').getAttribute('alt')===captions[index];
    const waitForSecond=()=>wish.locator('span:nth-last-child(2)[data-depth="0"]').waitFor();
    if(!await showing(0))throw Error('Wrong opening picture');
    await waitForSecond();
    const card=await wish.boundingBox();
    const x=card.x+card.width/2,y=card.y+card.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.waitForTimeout(6200);
    await page.mouse.up();
    if(!await showing(1))throw Error('Holding or releasing changed the note');
    const swipe=async dx=>{
      const touch=(type,offset)=>cdp.send('Input.dispatchTouchEvent',{type,
        touchPoints:type==='touchEnd'?[]:[{x:x+offset,y,id:1}]});
      await touch('touchStart',0);
      await touch('touchMove',dx/2);
      await touch('touchMove',dx);
      await touch('touchEnd');
    };
    await swipe(54);
    if(!await showing(0))throw Error('Swipe back failed');
    await swipe(-54);
    if(!await showing(1))throw Error('Swipe forward failed');
    await wish.focus();
    await page.keyboard.press('ArrowLeft');
    if(!await showing(0))throw Error('Previous picture key failed');
    await page.keyboard.press('ArrowRight');
    if(!await showing(1))throw Error('Next picture key failed');
    console.log('Holding through a full interval, touch swipes and keyboard navigation passed.');
    for(let index=2;index<captions.length;index++){
      await wish.click();
      if(!await showing(index))throw Error('Unexpected picture at position '+(index+1));
    }
    await page.keyboard.press('Escape');
    if(!await wish.isHidden() || await wish.locator('img').count())throw Error('Letter did not relock');
    console.log('Password gate, all 13 photos in order, automatic advance, manual advance and relock passed.');
    await select('rose');
    const camera=()=>page.evaluate(()=>motion.camera);
    const mobile=await camera();
    const view=page.locator('canvas');
    await page.mouse.move(190,390);await page.mouse.down();await page.mouse.move(292,425,{steps:7});await page.mouse.up();
    await page.waitForTimeout(600);
    const rotated=await camera();
    if(mobile===rotated)throw Error('Dragging did not rotate the bouquet');
    const zoom=()=>page.evaluate(()=>motion.zoom);
    const initial=await zoom();
    await page.mouse.wheel(0,-160);await page.waitForTimeout(600);
    const zoomed=await zoom();
    if(zoomed<=initial)throw Error('Scroll zoom did not change the view');
    const pinch=(type,spread)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:spread ? [{x:195-spread,y:390,id:1},{x:195+spread,y:390,id:2}] : []});
    await pinch('touchStart',32);
    for(const spread of [39,48,60,77])await pinch('touchMove',spread);
    await pinch('touchEnd',0);await page.waitForTimeout(400);
    if((await zoom())<zoomed*1.2)throw Error('Pinch did not change the view');
    await view.focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');await page.keyboard.press('+');
    await page.locator('#replay').click();
    await page.waitForFunction(()=>document.querySelector('canvas').dataset.phase==='opening' && motion.age<.35);
    if(await page.evaluate(()=>motion.roseView)!==2)throw Error('Rose replay must keep the stems in place');
    const entry=await page.evaluate(()=>motion.distance);
    await page.waitForFunction(()=>motion.age===1);
    if(await page.evaluate(()=>motion.cuts.some(Boolean)))throw Error('Unexpected impact in reduced motion');
    if(await page.evaluate(()=>motion.distance)>=entry-.5)throw Error('The opening camera did not move closer');
    await page.evaluate(()=>{motion.closed=false;motion.opened=false;});
    await page.emulateMedia({reducedMotion:'no-preference'});
    // The first part of the offline test explicitly disables motion.
    await page.goto(release.href+'?flower=rose&motion=on');
    await page.waitForFunction(()=>motion.shown==='rose' && motion.age===1);
    await heart.click();
    if(await password.inputValue())throw Error('Password still present');
    await password.fill(process.env.LETTER_PASSWORD);
    await page.locator('#unlock button[type=submit]').click();
    await wish.waitFor({state:'visible'});
    const drops=page.locator('#shower svg');
    const rain=await drops.count();
    if(rain!==192 || !await page.locator('#shower use[href="#sakura-bloom"]').count())
      throw Error('Expected a heavy shower of sakura blossoms');
    const start=Date.now();
    await waitForSecond();
    if(Date.now()-start<5500)throw Error('Letter changed too early');
    await page.waitForTimeout(1400);
    const lighter=await drops.count();
    if(lighter!==72)throw Error('Unexpected flower gift rain density');
    await wish.click();
    await page.waitForTimeout(1400);
    const third=await drops.count();
    if(third!==48)throw Error('Expected gentle rain on picture three');
    await page.evaluate(()=>{
      const wish=document.querySelector('#wish');
      for(let i=2;i<9;i++)wish.click();
    });
    await page.waitForTimeout(1400);
    const steady=await drops.evaluateAll(items=>items.map(item=>({
      type:item.querySelector('use').getAttribute('href'),
      looping:item.getAnimations().some(a=>a.effect.getTiming().iterations===Infinity && a.effect.getTiming().duration>=12500)
    })));
    if(steady.length!==third || new Set(steady.map(f=>f.type)).size!==4 ||
       steady.some(f=>!f.looping || !f.type.endsWith('-bloom')))
      throw Error('Expected four kinds of whole flowers through the final notes');
    const layered=await page.evaluate(()=>{
      const canvas=document.querySelector('#gl');
      const depth=el=>Number(getComputedStyle(el).zIndex);
      const gl=canvas.getContext('webgl');
      const pixel=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[3]===0 && depth(document.querySelector('#shower .far'))<depth(canvas) &&
        depth(canvas)<depth(document.querySelector('#shower svg:not(.far)'));
    });
    if(!layered)throw Error('Flowers should pass on both sides of the bouquet');
    console.log('Opening shower:',rain,'second note:',lighter,'closing notes:',steady.length);
    await page.evaluate(()=>{
      const wish=document.querySelector('#wish');
      for(let i=0;i<3;i++)wish.click();
    });
    await wish.waitFor({state:'hidden',timeout:11000});
    if(await wish.locator('img').count() || await drops.count()!==third)
      throw Error('Expected locked pictures and continuing rain after autoplay');
    if(process.env.LETTER_PREVIEW)await page.screenshot({path:process.env.LETTER_PREVIEW});
    await page.keyboard.press('Escape');
    if(await page.locator('#shower svg').count())throw Error('Confetti left after closing');
    // A manual advance must not wait for the burst's normal flight time.
    await heart.click();
    await password.fill(process.env.LETTER_PASSWORD);
    await password.press('Enter');
    await wish.waitFor({state:'visible'});
    for(const expected of [lighter,third]){
      await wish.click();
      await page.waitForTimeout(650);
      if(await drops.count()!==expected)throw Error('Rapid taps left excess flowers on screen');
    }
    await heart.click();
    for(const id of ['mixed','lily','sunflower','hydrangea'])await page.locator('button[data-id="'+id+'"]').click({force:true});
    await page.waitForFunction(()=>document.querySelector('canvas').dataset.flower==='hydrangea');
    await page.waitForFunction(()=>motion.closed && motion.opened && motion.age===1);
    checkView('hydrangea',await camera());
    if(await page.locator('button[aria-pressed=true]').count()!==1)throw Error('Multiple active varieties');
    const beforeMotion=await camera();
    await page.waitForFunction(before=>motion.camera!==before,beforeMotion);
    await page.setViewportSize({width:844,height:390});
    await page.waitForFunction(()=>document.querySelector('canvas').width>=844*2);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(release.href+'?flower=lily&motion=on');
    // Opening Lily directly must warm Rose even without hover or autoplay.
    const pairBytes=counts.lily.concat(counts.rose).reduce((sum,n)=>sum+n*44,0);
    await page.waitForFunction(bytes=>motion.shown==='lily' && motion.age===1 && motion.bytes>=bytes,pairBytes);
    const warm=await page.evaluate(()=>motion.bytes);
    await page.evaluate(()=>{
      new MutationObserver(records=>{
        if(records.some(r=>Array.from(r.addedNodes).some(n=>n.className==='fold')))motion.overlap=true;
      }).observe(document.querySelector('main'),{childList:true});
    });
    await page.keyboard.press('2');
    await page.waitForFunction(()=>motion.shown==='rose' && motion.age>0);
    if(await page.evaluate(()=>motion.bytes)!==warm)throw Error('Rose was still uploading after selection');
    const {earlyRed,overlap}=await page.evaluate(()=>motion);
    if(earlyRed!==0)throw Error('Unexpected compressed lily pixels: '+earlyRed);
    if(overlap)throw Error('Lily to Rose should skip the frozen canvas');
    console.log('Clean Lily opening. Rose switch without canvas copy or extra uploads.');
    // Test the actual entry point without a motion override.
    await page.setViewportSize({width:420,height:640});
    await page.goto(release.href);
    await page.waitForFunction(()=>motion.shown==='mixed' && motion.age===1);
    await page.locator('#play').click();
    await page.locator('#play').click();
    await page.waitForTimeout(180);
    if(await page.evaluate(()=>motion.age!==1))throw Error('Resuming restarted the bloom');
    // Sample the live canvas throughout one complete cycle.
    await page.evaluate(()=>{
      const sample=document.createElement('canvas');
      sample.width=96;sample.height=144;
      const ctx=sample.getContext('2d',{willReadFrequently:true});
      motion.cycle=[];motion.blank=0;motion.frames=0;
      function inspect(){
        ctx.clearRect(0,0,96,144);
        ctx.drawImage(document.querySelector('#gl'),0,0,96,144);
        const pixels=ctx.getImageData(0,0,96,144).data;
        if(!pixels.some((value,i)=>i%4!==3 && value>12))motion.blank++;
        motion.frames++;
        if(motion.age===1 && motion.cycle.at(-1)!==motion.shown)motion.cycle.push(motion.shown);
        if(motion.cycle.length<8)requestAnimationFrame(inspect);
      }
      inspect();
    });
    await page.waitForFunction(()=>motion.cycle.length===8,null,{timeout:180000});
    const {cycle,blank,frames}=await page.evaluate(()=>motion);
    console.log(cycle.join(' > '),frames,'frames sampled,',blank,'blank');
    if(blank || cycle.join()!=='mixed,hydrangea,lavender,sunflower,spider,rose,lily,mixed')
      throw Error('Incomplete animation cycle');
    await page.goto(release.href+'?tabs=side&motion=on');
    await page.waitForFunction(()=>document.querySelector('#ui.side') && document.querySelector('canvas').dataset.flower==='mixed');
    await page.locator('#play').click();
    await page.waitForFunction(()=>document.querySelector('#play').dataset.running==='false');
    const pausedAt=await page.evaluate(()=>motion.age);
    await page.waitForTimeout(270);
    if(await page.evaluate(()=>motion.age)!==pausedAt)throw Error('Animation did not pause');
    await page.locator('#play').click();
    await page.waitForFunction(()=>document.querySelector('canvas').dataset.flower==='hydrangea' && motion.opened,{},{timeout:60000});
    console.log('Both lilies, hydrangea branches, opening camera, portrait and landscape, drag, wheel, pinch, motion override, pause/play, replay, rapid switching, fold and bloom, autoplay and side tabs passed.');
  }
  if(errors.length)throw Error(errors.join('\n'));
  console.log(output);
} finally {
  await browser.close();
  server?.close();
}
