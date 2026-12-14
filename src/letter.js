(()=>{
  const heart=document.querySelector('#heart'),letter=document.querySelector('#letter');
  const wish=document.querySelector('#wish'),shower=document.querySelector('#shower');
  const flowers=[
    ['sakura',['#ffe7ef','#ffb7d2','#ff91b5','#ffd0da']],
    ['daisy',['#fff7ea','#ffd9be','#ec537d','#ffecfc']],
    ['sunflower',['#ffcd44','#ffdf72']],
    ['forget-me-not',['#a4caff','#c9b2ff','#9eacff']]
  ];
  let noteTimer,press;
  let skipClick=false;
  function scatter(reduced){
    // Keep one slow layer flowing underneath the two opening pictures.
    stopRain();
    const steady=Math.min(128,Math.max(48,Math.round(innerWidth/12)));
    const giftCount=Math.round(steady*1.5);
    const count=reduced?24:steady*4;
    const random=Math.random;
    const batch=document.createDocumentFragment();
    for(let i=0;i<count;i++){
      const floret=document.createElementNS('http://www.w3.org/2000/svg','svg');
      const loop=i<giftCount;
      const gentle=i<steady;
      if(!gentle && !reduced)floret.classList.add(loop?'gift':'burst');
      const [type,colors]=flowers[i%flowers.length];
      // Interleave both depths independently of the four flower varieties.
      const far=i%5<3;
      if(far)floret.classList.add('far');
      const size=(gentle?16+random()*10:14+random()*14)*(innerWidth<600?.8:1)*(far?.8:1.08);
      floret.setAttribute('viewBox','-18 -18 36 36');
      floret.setAttribute('width',size);
      floret.setAttribute('height',size);
      floret.style.color=colors[Math.floor(random()*colors.length)];
      // Distribute both layers across the viewport.
      const x=(i*.618034+.12+random()*.05)%1;
      floret.style.left=x*100+'%';
      floret.style.opacity=(gentle?.67+random()*.25:.75+random()*.25)*(far?.78:1);
      floret.innerHTML='<use href="#'+type+'-bloom"/>';
      batch.append(floret);
      if(reduced){
        floret.style.top=random()*96+'%';
        floret.animate([{opacity:0},{opacity:.85},{opacity:0}],
          {duration:2600,delay:random()*1200,fill:'both'}).onfinish=()=>floret.remove();
        continue;
      }
      // Sample a continuous breeze once. The browser plays the fall without a JS frame loop.
      const sway=Math.min(innerWidth*.09,gentle?18+random()*16:30+random()*34)*(far?.76:1);
      const phase=random()*2*Math.PI,turns=2*Math.PI*(.8+random()*.55);
      const angle=random()*360,spin=(random()<.5?-1:1)*(gentle?108:loop?155:220+random()*250);
      const path=Array.from({length:13},(_,step)=>{
        const t=step/12,wind=phase+turns*t;
        const dx=Math.sin(wind)*sway-size/2;
        const y='calc('+(100*t)+'dvh + '+(72*t-36)+'px)';
        const roll=angle+t*spin+12*Math.cos(wind);
        const tilt=(gentle?38:60)*Math.sin(wind*1.45);
        return {transform:'translate3d('+dx+'px,'+y+',0) rotate('+roll+'deg) rotateX('+tilt+'deg)'};
      });
      const duration=gentle?(far?14900:12600):loop?7000+random()*1900:2800+random()*1500;
      const delay=gentle?-(i+.5)*duration/steady:random()*(loop?2300:1200);
      if(gentle)floret.animate([{opacity:0},{opacity:floret.style.opacity}],950);
      const fall=floret.animate(path,{duration,delay,iterations:loop?Infinity:1,fill:'both'});
      if(!loop)fall.onfinish=()=>floret.remove();
    }
    shower.append(batch);
  }
  const lock=document.querySelector('#lock'),form=document.querySelector('#unlock');
  const password=document.querySelector('#password'),error=document.querySelector('#lock-error');
  const submit=form.querySelector('[type=submit]');
  let attempt=0;
  let notes=[];
  // Offline builds embed the packet. Pages loads it on the first unlock attempt.
  let packet='__SEALED_LETTER__';
  async function unseal(value){
    if(!packet){
      const response=await fetch('./letter.sealed',{cache:'no-cache'});
      if(!response.ok)throw Error('Letter download failed');
      const text=await response.text();
      if(text.length<60 || !/^[A-Za-z0-9+/]+={0,2}$/.test(text))throw Error('Invalid letter');
      packet=text;
    }
    const bytes=Uint8Array.from(atob(packet),c=>c.charCodeAt(0));
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(value),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey({
      name:'PBKDF2',salt:bytes.subarray(0,16),iterations:600000,hash:'SHA-256'
    },material,{name:'AES-GCM',length:256},false,['decrypt']);
    const html=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(16,28)},key,bytes.subarray(28));
    return new TextDecoder().decode(html);
  }
  let current=0;
  function stopRain(){
    for(const animation of shower.getAnimations({subtree:true}))animation.cancel();
    shower.replaceChildren();
  }
  function closeLetter(keepRain=false){
    press=null;
    clearTimeout(noteTimer);
    if(!keepRain)stopRain();
    wish.hidden=true;
    wish.replaceChildren();
    wish.removeAttribute('aria-label');
    notes=[];
    letter.classList.remove('open');
    heart.setAttribute('aria-expanded','false');
    heart.setAttribute('aria-label','Open love letter');
    heart.setAttribute('aria-haspopup','dialog');
  }
  function scheduleNote(){
    clearTimeout(noteTimer);
    if(document.hidden || press || !notes.length)return;
    noteTimer=setTimeout(()=>showNote(current+1,true),Number(notes[current].dataset.hold)||6000);
  }
  function showNote(index,automatic=false){
    clearTimeout(noteTimer);
    if(index===notes.length){
      const focused=document.activeElement===wish;
      closeLetter(automatic);
      if(focused)heart.focus({preventScroll:true});
      return;
    }
    current=index;
    // End the burst on the first advance, even before its flight finishes.
    if(index===1 || index===2){
      for(const flower of shower.querySelectorAll(index===1?'.burst':'.gift')){
        flower.classList.remove('burst','gift');
        flower.animate([{opacity:flower.style.opacity},{opacity:0}],
          {duration:240+Math.random()*200,fill:'forwards'}).onfinish=()=>flower.remove();
      }
    }
    // Only the exposed picture and the next two sheets need to be painted.
    notes.forEach((note,i)=>{
      note.dataset.depth=i-index;
      note.setAttribute('aria-hidden',i!==index);
    });
    const action=index===notes.length-1?'Close letter':'Next note';
    wish.setAttribute('aria-label',notes[index].firstElementChild.alt+'. '+action);
    scheduleNote();
  }
  // Give the current note its full reading time after returning to the tab.
  document.addEventListener('visibilitychange',()=>{
    if(wish.hidden)return;
    if(document.hidden)press=null;
    scheduleNote();
  });
  heart.addEventListener('click',()=>{
    if(!wish.hidden)return closeLetter();
    if(lock.open)return lock.close();
    lock.show();
    password.focus({preventScroll:true});
  });
  document.querySelector('#dismiss').addEventListener('click',()=>lock.close());
  document.addEventListener('pointerdown',event=>{
    if(lock.open && !lock.contains(event.target) && !heart.contains(event.target))lock.close();
  });
  lock.addEventListener('close',()=>{
    attempt++;
    form.reset();
    error.textContent='';
    submit.disabled=false;
    password.readOnly=false;
  });
  password.addEventListener('input',()=>{error.textContent='';});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    submit.disabled=true;
    password.readOnly=true;
    const request=++attempt;
    let markup;
    try{
      markup=await unseal(password.value);
    }catch(e){
      if(!lock.open || request!==attempt)return;
      if(e.name==='OperationError')error.textContent='Incorrect password. Try again.';
      else if(!window.crypto?.subtle)error.textContent='Open in a browser with Web Crypto over HTTPS.';
      else if(location.protocol==='file:' && !packet)error.textContent='Open the offline edition in dist instead.';
      else error.textContent='Could not load the letter. Please try again.';
      password.readOnly=false;
      submit.disabled=false;
      password.value='';
      password.focus();
      return;
    }
    if(!lock.open || request!==attempt)return;
    lock.close();
    wish.innerHTML=markup;
    notes=Array.from(wish.children).reverse();
    showNote(0);
    wish.hidden=false;
    letter.classList.add('open');
    heart.setAttribute('aria-expanded','true');
    heart.setAttribute('aria-label','Close love letter');
    heart.removeAttribute('aria-haspopup');
    const motion=new URLSearchParams(location.search).get('motion')??document.documentElement.dataset.motion;
    const reduced=motion==='off';
    wish.focus({preventScroll:true});
    if(!reduced)wish.animate([
      {opacity:0,transform:'translateY(-14px) rotate(-7deg) scale(.78)'},
      {opacity:1,transform:'translateY(2px) rotate(1deg) scale(1.01)',offset:.72},
      {opacity:1,transform:'none'}
    ],{duration:540,easing:'cubic-bezier(.2,.68,.25,1)'});
    scatter(reduced);
  });
  // Let the reader hold or swipe the picture without touching bouquet playback.
  wish.addEventListener('contextmenu',event=>event.preventDefault());
  wish.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0)return;
    wish.setPointerCapture(event.pointerId);
    press=event;
    skipClick=false;
    clearTimeout(noteTimer);
  });
  wish.addEventListener('pointerup',event=>{
    if(event.pointerId!==press?.pointerId)return;
    const dx=event.clientX-press.clientX,dy=event.clientY-press.clientY;
    const swipe=Math.abs(dx)>32 && Math.abs(dx)>Math.abs(dy);
    skipClick=swipe || event.timeStamp-press.timeStamp>=350 || Math.abs(dy)>32;
    press=null;
    if(swipe)showNote(dx<0?current+1:Math.max(0,current-1));
    else scheduleNote();
  });
  wish.addEventListener('lostpointercapture',event=>{
    if(event.pointerId!==press?.pointerId)return;
    press=null;
    scheduleNote();
  });
  wish.addEventListener('click',event=>{
    if(!skipClick || event.detail===0)showNote(current+1);
    skipClick=false;
  });
  wish.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey)return;
    event.preventDefault();
    event.stopPropagation();
    if(!press)showNote(event.key==='ArrowLeft'?Math.max(0,current-1):current+1);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && lock.open){
      lock.close();
      heart.focus({preventScroll:true});
      return;
    }
    if(e.key==='Escape' && (!wish.hidden || shower.childElementCount)){
      closeLetter();
      heart.focus({preventScroll:true});
    }
  });
})();
