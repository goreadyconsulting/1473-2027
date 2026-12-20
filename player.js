/* The Crossing — player journey, shared countdown and RPG inventory. */
(() => {
  "use strict";
  const API = "https://mmheljndcdhzzuobjaxz.supabase.co/functions/v1/larp-portal?view=inventory";
  const $ = id => document.getElementById(id);
  const stages = ["portal","walk","slab","board","reel","place","relic"];
  let scene="portal",snapshot=null,runId=null,journeyVersion=null,seenEventId=null,placeId=null,focusId=null;
  let stepCount=0,reelTimeouts=[],lossQueue=[],lossBusy=false,reelInFlight=false,updating=false;
  let audio=null,wakeLock=null,frameRequest=0,lastFrame=0,portalDrawWidth=0,portalDrawHeight=0;
  const canvas=$("portalCanvas"),ctx=canvas.getContext("2d",{alpha:false});
  // The vortex is blended at low opacity over a detailed still, so a much
  // smaller canvas preserves the look while avoiding expensive full-screen paint.
  const deviceCap=(w,h)=>Math.min(window.devicePixelRatio||1,.85,Math.sqrt(540000/Math.max(1,w*h)));
  const REEL_FRAME_MS=1500;
  let worldLoad=null;
  function loadWorld(){
    if(displayMode)return;
    if(!worldLoad)worldLoad=import("./world3d.js").catch(()=>{/* use the built-in photographic and accessible rune fallback */});
    return worldLoad;
  }
  const ui=window.CrossingUI,gameClock=ui.createClock();
  let focusReturn='place',connectionOnline=false;
  let inventorySignature='',locationsSignature='',runeSignature='',placeSignature='',focusSignature='',snapshotEpoch=0,restoredJourney=false;
  const JOURNEY_KEY='larp_journey_v2';
  const PAIR_KEY='larp_player_pair_v1';
  const displayMode=new URLSearchParams(location.search).get('display')==='1';
  function persistJourney(){
    if(!runId)return;
    try{sessionStorage.setItem(JOURNEY_KEY,JSON.stringify({runId,journeyVersion,scene,stepCount,placeId,focusId,focusReturn}));}catch{}
  }
  function readJourney(){
    try{return JSON.parse(sessionStorage.getItem(JOURNEY_KEY)||'null')}catch{return null}
  }
  function getPairCode(){
    try{const saved=JSON.parse(localStorage.getItem(PAIR_KEY)||'null');return saved?.runId===runId?saved.code:''}catch{return ''}
  }
  function savePairCode(code){
    if(!runId)return;
    try{if(code)localStorage.setItem(PAIR_KEY,JSON.stringify({runId,code}));else localStorage.removeItem(PAIR_KEY)}catch{}
  }
  function acceptPairLink(){
    const p=new URLSearchParams(location.hash.slice(1));const code=p.get('pair');if(code&&runId){savePairCode(code);history.replaceState(null,'',location.pathname+location.search)}
  }
  function setLabel(id,text){if($(id).textContent!==text)$(id).textContent=text;}
  function paintItem(id,item){if(item)ui.icon($(id),item.icon_key||item.id,item.name);}
  function updateClock(){
    setLabel('playerTimer',ui.formatTime(gameClock.seconds(performance.now())));
    const status=snapshot?.session?.status||'ready';
    setLabel('playerStatus',({ready:'Awaiting keeper',running:'Time is running',paused:'Paused',stopped:'Session stopped',ended:'Awaiting final transfer'})[status]||status);
    setLabel('playerConnection',connectionOnline?'LIVE · SHARED CLOCK':snapshot?'OFFLINE · LAST KNOWN STATE':'CONNECTING…');
  }
  function itemTitle(item){return String(item.name).replace(/ \(.*\)$/,'');}
  function stage(next){
    if(!stages.includes(next))return;
    if(scene==="reel"&&next!=="reel")cancelReel();
    scene=next;
    document.body.dataset.scene=next;
    const immersive=['portal','walk','reel'].includes(next);
    $("playerHud").classList.toggle("immersive-hidden",immersive);
    $("inventoryToggle").hidden=immersive||next==="board"||displayMode;
    if(next==="board")renderBoard();
    stages.forEach(x=>$(x+"Stage").classList.toggle("active",x===next));
    if(next==="place")renderPlace();
    if(next==="slab")renderSlab();
    if(next==="portal"){$("finalOverlay").hidden=true;}
    persistJourney();
    if(next==="portal")startVortex();else stopVortex();
    if(next==="walk"||next==="slab")loadWorld();
    if(window.portal3d)window.portal3d.setPhase(next==="walk"||next==="slab"?next:"off");
  }
  function initAudio(){
    if(audio)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try{audio=new Audio();if(audio.state==="suspended")audio.resume().catch(()=>{});}catch{audio=null;}
  }
  function footstep(){
    initAudio();if(!audio)return;
    try{
      const t=audio.currentTime,duration=.16,sz=Math.floor(audio.sampleRate*duration);
      const buffer=audio.createBuffer(1,sz,audio.sampleRate),arr=buffer.getChannelData(0);
      for(let i=0;i<sz;i++){const env=Math.pow(1-i/sz,2.5);arr[i]=(Math.random()*2-1)*env;}
      const src=audio.createBufferSource();src.buffer=buffer;
      const lowpass=audio.createBiquadFilter();lowpass.type="lowpass";lowpass.frequency.value=290;
      const env=audio.createGain();env.gain.setValueAtTime(.001,t);env.gain.linearRampToValueAtTime(.065,t+.018);env.gain.exponentialRampToValueAtTime(.0001,t+duration);
      src.connect(lowpass);lowpass.connect(env);env.connect(audio.destination);
      src.start(t);src.stop(t+duration);
      src.onended=()=>{try{src.disconnect();lowpass.disconnect();env.disconnect();}catch{}};
    }catch{}
  }
  function chord(tones=[138.6,207.65,277.18],vol=.04,long=.9){
    initAudio();if(!audio)return;
    const now=audio.currentTime;
    tones.forEach((hz,i)=>{try{
      const o=audio.createOscillator(),g=audio.createGain();
      o.type=i%2?"triangle":"sine";o.frequency.value=hz;
      g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(vol/(i+1),now+.07);
      g.gain.exponentialRampToValueAtTime(.0001,now+long);
      o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+long+.02);
      o.onended=()=>{o.disconnect();g.disconnect();};
    }catch{}});
  }
  async function keepAwake(){
    if(!("wakeLock" in navigator)||document.hidden||wakeLock)return;
    try{wakeLock=await navigator.wakeLock.request("screen");wakeLock.addEventListener("release",()=>{wakeLock=null;});}catch{}
  }
  function releaseWake(){if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null;}}
  function enter(){
    if(scene!=="portal")return;
    chord([110,164.8,220],.037,1.8);
    keepAwake();stepCount=0;updateWalk();
    stage("walk");
  }
  function updateWalk(){
    const progress=Math.min(1,stepCount/12);
    $("walkPath").style.setProperty("--walk-scale",String(1+.62*progress));
    $("walkPath").style.setProperty("--step-shift",String(-8*progress)+"px");
    $("walkMonolith").style.setProperty("--monolith-scale",String(.31+2.3*progress));
    // Perspective pushes into the original photoreal walkway plate as each step lands.
    $("walkCamera").querySelector(".void-sky").style.setProperty("--photo-walk-zoom",String(1.08+.9*progress));
    $("walkCamera").querySelector(".void-sky").style.setProperty("--photo-walk-shift",String(4*progress)+"px");
    if(window.portal3d)window.portal3d.step(progress);
  }
  function walk(){
    if(scene!=="walk")return;
    stepCount=Math.min(12,stepCount+1);
    footstep();updateWalk();persistJourney();
    if(!window.portal3d){const camera=$("walkCamera");camera.classList.remove("stepping");void camera.offsetWidth;camera.classList.add("stepping");}
    if(stepCount>=12){setTimeout(()=>{if(scene==="walk"){chord([155.6,233.1,311.1],.05,1.3);stage("slab");}},200);}
  }
  function renderSlab(){
    if(!snapshot)return;
    const alive=snapshot.relics.filter(r=>r.active);
    const symbols=['ᚠ','ᚹ','ᛉ','ᚱ','ᛚ','ᛟ','ᚨ','ᛃ','ᛏ','ᛒ','ᛞ'];
    const places=snapshot.places.filter(p=>alive.some(r=>r.place_id===p.id)).map(p=>({...p,rune:symbols[ui.locations.indexOf(p.id)]||p.rune||'ᛟ'}));
    const signature=JSON.stringify(places);if(signature===runeSignature)return;runeSignature=signature;
    if(window.portal3d)window.portal3d.setLocations(places,choose);
    const wheel=$('stoneRunes');wheel.replaceChildren();
    places.forEach((loc,i)=>{
      const b=document.createElement('button');b.type='button';b.className='stone-rune';
      b.dataset.placeId=loc.id;b.setAttribute('aria-label','Explore '+loc.name);b.title=loc.name;
      const angle=-Math.PI/2+i*2*Math.PI/places.length;b.style.setProperty('--x',(50+36*Math.cos(angle))+'%');b.style.setProperty('--y',(50+36*Math.sin(angle))+'%');
      ui.locationIcon(b,loc.id,'');b.addEventListener('click',()=>choose(loc.id));wheel.append(b);
    });
  }
  function renderBoard(){
    if(!snapshot)return;
    const wheel=$('runeWheel'),alive=snapshot.relics.filter(r=>r.active);
    const signature=JSON.stringify([snapshot.places,snapshot.relics]);if(signature===locationsSignature)return;locationsSignature=signature;
    wheel.style.setProperty('--columns',String(Math.max(1,Math.min(6,alive.length))));
    wheel.style.setProperty('--portrait-columns',String(Math.max(1,Math.min(3,alive.length))));wheel.dataset.count=String(alive.length);
    setLabel('boardSummary',alive.length+' of '+snapshot.relics.length+' objects remain.'+(displayMode?'':' Inspect an object to decide its fate.'));
    wheel.replaceChildren();
    for(const item of alive){
      const loc=snapshot.places.find(p=>p.id===item.place_id),button=document.createElement('button');
      button.type='button';button.className='location-card object-tile';button.dataset.itemId=item.id;button.dataset.placeId=item.place_id;button.setAttribute('aria-label',item.name);if(displayMode){button.setAttribute('aria-disabled','true');button.tabIndex=-1;}
      const origin=document.createElement('small');origin.className='object-location';origin.textContent=loc?.name||'Unknown destination';
      const title=document.createElement('strong');title.textContent=itemTitle(item);
      const summary=document.createElement('span');summary.className='object-summary';summary.textContent=item.short_description||item.power?.split('. ')[0]||'';
      button.append(origin,ui.createIcon(item.icon_key||item.id,item.name),title,summary);button.addEventListener('click',()=>openRelic(item.id));wheel.appendChild(button);
    }
    if(!alive.length){const text=document.createElement('p');text.textContent='The keeper is preparing the next transmission.';wheel.appendChild(text)}
  }
  function cancelReel(){for(const t of reelTimeouts)clearTimeout(t);reelTimeouts=[];reelInFlight=false;}
  function choose(id){
    if(!snapshot||!snapshot.places.some(x=>x.id===id))return;
    placeId=id;chord([196,293.66,392],.037,.95);
    stage("reel");startReel();
  }
  const photoPlaces=new Set(['iron','glasswind','emberfall','sanctum','verdant','bleakwater','stormglass']);
  const newPhotoPlaces=new Set(['pharmacy','outdoors','garden','studio']);
  function frames(loc){
    if(photoPlaces.has(loc.id))return [1,2,3].map(n=>'./assets/story-venues/'+loc.id+'-'+n+'.webp');
    if(newPhotoPlaces.has(loc.id))return [1,2,3].map(()=> './assets/story-venues/'+loc.id+'.jpg');
    return [];
  }
  function startReel(){
    cancelReel();reelInFlight=true;
    const loc=snapshot?.places.find(x=>x.id===placeId);
    if(!loc){stage('slab');return;}
    const shots=frames(loc),photo=$('reelPhoto'),icon=$('reelImage');$('reelLocationName').textContent=loc.name;
    photo.hidden=!shots.length;icon.hidden=!!shots.length;
    // Download/decode the following frames during the first shot, not during the cut.
    for(const url of new Set(shots.slice(1))){if(url!==shots[0]){const next=new Image();next.src=url;next.decode?.().catch(()=>{});}}
    if(!shots.length){ui.locationIcon(icon,loc.id,loc.name);reelTimeouts.push(setTimeout(()=>{if(scene==='reel')stage('place')},1200));return}
    shots.forEach((url,i)=>{
      const show=()=>{if(scene!=='reel')return;photo.hidden=false;icon.hidden=true;
        photo.src=url;photo.dataset.shot=String(i);photo.classList.remove('changing');void photo.offsetWidth;photo.classList.add('changing');
        $('reelProgress').textContent=Array.from({length:shots.length},(_,n)=>n===i?'●':'○').join(' ');
      };
      if(i===0)show();else reelTimeouts.push(setTimeout(show,i*REEL_FRAME_MS));
    });
    photo.onerror=()=>{photo.hidden=true;icon.hidden=false;ui.locationIcon(icon,loc.id,loc.name)};
    reelTimeouts.push(setTimeout(()=>{if(scene==='reel')stage('place')},shots.length*REEL_FRAME_MS));
  }
  function renderPlace(){
    const loc=snapshot?.places.find(p=>p.id===placeId);
    if(!loc){stage('slab');return;}
    const signature=JSON.stringify([loc,snapshot.relics.filter(r=>r.place_id===placeId)]);
    if(signature===placeSignature)return;placeSignature=signature;
    $('placeName').textContent=loc.name;$('placeDescription').textContent=loc.description||'';
    ui.locationIcon($('placeEmblem'),loc.id,'');
    const shots=frames(loc);$('placeBackground').style.setProperty('--place-photo',shots.length?'url("'+shots.at(-1)+'")':'none');
    const gallery=$('relicGallery');gallery.replaceChildren();
    for(const item of snapshot.relics.filter(o=>o.place_id===placeId&&o.active)){
      const b=document.createElement('button');b.type='button';b.className='relic-card'+(item.active?'':' eliminated');b.setAttribute('aria-label',item.name);
      const category=document.createElement('small');category.textContent=ui.category(item.icon_key||item.id).toUpperCase()+' · RELIC';
      const title=document.createElement('strong');title.textContent=itemTitle(item);
      const prompt=document.createElement('span');prompt.className='inspect-prompt';prompt.textContent=item.active?'INSPECT RELIC':'LOST · VIEW DESCRIPTION';
      b.append(category,ui.createIcon(item.icon_key||item.id,item.name),title,prompt);
      b.addEventListener('click',()=>openRelic(item.id));gallery.appendChild(b);
    }
  }
  function renderFocus(){
    const item=snapshot?.relics.find(r=>r.id===focusId);if(!item)return;
    const signature=JSON.stringify([item,snapshot.places]);
    if(signature===focusSignature)return;focusSignature=signature;
    paintItem('relicHero',item);$('itemName').textContent=itemTitle(item);
    $('itemCategory').textContent=ui.category(item.icon_key||item.id).toUpperCase()+' · RELIC FROM 2027';
    $('itemDescription').textContent=item.power||item.description||'No description supplied.';
    $('itemDrawback').textContent=item.catch||item.downside||'No drawback supplied.';
    const loc=snapshot.places.find(p=>p.id===item.place_id);
    $('itemLocation').textContent=loc?'Found at '+loc.name:'';
    $('itemState').textContent=item.active?'IN THE CROSSING':'ELIMINATED';
    $('itemState').classList.toggle('eliminated',!item.active);
  }
  function openRelic(id){
    if(displayMode)return;
    const item=snapshot?.relics.find(r=>r.id===id&&r.active);if(!item)return;
    if(scene!=='relic')focusReturn=scene==='reel'?'place':scene;
    focusId=id;chord([220,330,440],.02,.55);renderFocus();stage('relic');
  }
  function closeRelic(){if(scene==='relic'){focusId=null;stage(snapshot?.malfunction||snapshot?.session.phase==='final_choice'?'board':focusReturn||'place')}}
  function renderInventory(){
    if(!snapshot)return;
    const alive=snapshot.relics.filter(r=>r.active).length;
    setLabel('inventoryCount',alive+' / '+snapshot.relics.length);
    setLabel('inventorySummary',alive+' of '+snapshot.relics.length+' relics remain in the crossing.');
    const signature=JSON.stringify(snapshot.relics);
    if(signature===inventorySignature)return;inventorySignature=signature;
    const grid=$('inventoryGrid');grid.replaceChildren();
    for(const item of snapshot.relics.filter(r=>r.active)){
      const b=document.createElement('button');b.type='button';b.className='inventory-slot'+(item.active?'':' eliminated');b.dataset.itemId=item.id;
      const name=document.createElement('strong');name.textContent=itemTitle(item);
      const status=document.createElement('small');status.textContent=item.active?'AVAILABLE':'LOST';
      b.append(ui.createIcon(item.icon_key||item.id,item.name),name,status);
      b.addEventListener('click',()=>{$('inventoryDialog').close();openRelic(item.id)});grid.appendChild(b);
    }
  }
  function queueLosses(events){
    const ids=new Set(lossQueue.map(e=>e.id));
    events.forEach(e=>{if(!ids.has(e.id))lossQueue.push(e);});
    if(!lossBusy)playLoss();
  }
  function playLoss(){
    if(lossBusy||!lossQueue.length)return;
    const e=lossQueue.shift(),item=snapshot&&snapshot.relics.find(r=>r.id===e.item_id);
    if(!item){playLoss();return;}
    lossBusy=true;
    const overlay=$("lossOverlay");
    paintItem("lossRelic",item);
    overlay.hidden=false;overlay.classList.remove("active");void overlay.offsetWidth;overlay.classList.add("active");
    chord([74,92.5,110],.067,2.1);
    setTimeout(()=>{
      overlay.hidden=true;overlay.classList.remove("active");
      lossBusy=false;
      if(scene==="place")renderPlace();
      if(scene==="relic")renderFocus();
      if(lossQueue.length)setTimeout(playLoss,250);
    },3300);
  }
  function finalizeIfNeeded(){ $("finalOverlay").hidden=true; }
  function onSnapshot(s,cachedAge=0){
    if(!s||!s.session||!Array.isArray(s.relics)||!Array.isArray(s.places))return;
    if(snapshot?.session.run_id===s.session.run_id&&Number.isFinite(s.session.revision)&&Number.isFinite(snapshot.session.revision)&&s.session.revision<snapshot.session.revision)return;
    const newRun=runId!==null&&runId!==s.session.run_id;
    const sceneReset=journeyVersion!==null&&journeyVersion!==s.session.journey_version;
    snapshot=s;
    gameClock.update(s.session,performance.now(),cachedAge);
    renderInventory();updateClock();
    if(newRun||sceneReset){
      cancelReel();lossQueue=[];lossBusy=false;$("lossOverlay").hidden=true;$("finalOverlay").hidden=true;
      focusId=null;placeId=null;stepCount=0;seenEventId=null;stage("portal");
      if($("inventoryDialog").open)$("inventoryDialog").close();
    }
    if(scene==='relic'&&!s.relics.some(r=>r.id===focusId&&r.active)){focusId=null;stage('board');}
    runId=s.session.run_id;journeyVersion=s.session.journey_version;acceptPairLink();
    if(!restoredJourney){
      restoredJourney=true;
      const saved=readJourney();
      if(displayMode){stage('board')}
      else if(saved?.runId===runId&&saved?.journeyVersion===journeyVersion&&stages.includes(saved.scene)){
        stepCount=Math.max(0,Math.min(12,Number(saved.stepCount)||0));placeId=saved.placeId;focusId=saved.focusId;focusReturn=saved.focusReturn||'board';
        updateWalk();let target=saved.scene==='reel'?'place':saved.scene;
        if(target==='relic'&&!s.relics.some(r=>r.id===focusId&&r.active))target='board';
        if(target==='place'&&!s.places.some(p=>p.id===placeId))target='slab';
        if(target==='relic')renderFocus();stage(target);
      }
    }
    if(displayMode&&scene!=='board')stage('board');
    const sorted=(s.events||[]).slice().sort((a,b)=>Number(a.id)-Number(b.id));
    if(seenEventId===null){
      seenEventId=sorted.length?Number(sorted[sorted.length-1].id):0;
    } else {
      const fresh=sorted.filter(e=>Number(e.id)>seenEventId);
      if(fresh.length)seenEventId=Number(fresh[fresh.length-1].id);
      const losses=fresh.filter(e=>["hourly","bonus","manual","player","failure"].includes(e.kind));
      if(losses.length)queueLosses(losses);
    }
    if(scene==="place")renderPlace();
    if(scene==="slab")renderSlab();
    if(scene==="board")renderBoard();
    if(scene==="relic")renderFocus();
    if(s.session.status==="ended")finalizeIfNeeded();
    else $("finalOverlay").hidden=true;
    persistJourney();window.dispatchEvent(new CustomEvent("crossingstate",{detail:s}));
  }
  async function sync(){
    if(updating)return;
    updating=true;const epoch=snapshotEpoch;
    try{
      const res=await fetch(API,{method:"GET",cache:"no-store",signal:AbortSignal.timeout(8000)});
      if(!res.ok)throw Error("offline");
      const json=await res.json();
      if(json.ok&&epoch===snapshotEpoch&&!(snapshot?.session.run_id===json.session?.run_id&&Number.isFinite(json.session?.revision)&&Number.isFinite(snapshot.session.revision)&&json.session.revision<snapshot.session.revision)){
        connectionOnline=true;
        try{localStorage.setItem("larp_last_online_snapshot",JSON.stringify(json));localStorage.setItem("larp_snapshot_saved_at",String(Date.now()));}catch{}
        onSnapshot(json);
      }
    }catch{connectionOnline=false;updateClock();window.dispatchEvent(new Event('crossingconnection'));}
    finally{updating=false;}
  }
  function resizeCanvas(){
    if(!ctx)return;
    const r=canvas.getBoundingClientRect(),dpr=deviceCap(r.width,r.height);
    const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;portalDrawWidth=w;portalDrawHeight=h;}
  }
  const stars=Array.from({length:110},(_,i)=>({a:(i*2.399963)%6.283,r:Math.sqrt(((i*87)%223)/223),b:((i*197)%97)/97}));
  const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
  function stopVortex(){if(frameRequest)cancelAnimationFrame(frameRequest);frameRequest=0;}
  function startVortex(){
    if(displayMode||scene!=="portal"||document.hidden||!ctx||frameRequest)return;
    resizeCanvas();lastFrame=0;frameRequest=requestAnimationFrame(animateVortex);
  }
  function animateVortex(time){
    frameRequest=0;
    if(scene!=="portal"||!ctx||document.hidden)return;
    if(!reduceMotion)frameRequest=requestAnimationFrame(animateVortex);
    if(lastFrame&&time-lastFrame<55)return;
    lastFrame=time;
    const w=portalDrawWidth||canvas.width,h=portalDrawHeight||canvas.height;
    const cx=w/2,cy=h/2,radius=Math.max(w,h)*.77,phase=time*.00042;
    ctx.globalCompositeOperation="source-over";
    ctx.fillStyle="#020515";ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(cx,cy);
    let outer=ctx.createRadialGradient(0,0,8,0,0,radius);
    outer.addColorStop(0,"#f4c6ff");outer.addColorStop(.035,"#d084e9");
    outer.addColorStop(.12,"#452579");outer.addColorStop(.29,"#174394");
    outer.addColorStop(.49,"#0a246b");outer.addColorStop(.81,"#030b30");outer.addColorStop(1,"#01040e");
    ctx.fillStyle=outer;ctx.fillRect(-w/2,-h/2,w,h);
    ctx.globalCompositeOperation="screen";
    for(let arm=0;arm<12;arm++){
      const angle=arm*Math.PI*2/12+phase*.32;
      for(let layer=0;layer<2;layer++){
        ctx.beginPath();
        const twist=arm%2===0?4.8:5.8;
        for(let j=0;j<=28;j++){
          const t=j/28,r=radius*(.07+.95*t);
          const theta=angle+twist*(1-t)+Math.sin(t*10+phase*2+arm)*.15+(layer-1)*.11;
          const x=Math.cos(theta)*r,y=Math.sin(theta)*r*.86;
          if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        const light=arm%5===0?290:arm%2?209:229;
        ctx.strokeStyle='hsla('+light+',100%,'+(layer===1?66:53)+'%,'+(layer===1?.37:.12)+')';
        ctx.lineWidth=(layer===1?16:37)*(w/1300)*(1+(arm%3)*.26);
        ctx.shadowBlur=0;
        ctx.stroke();
      }
    }
    ctx.shadowBlur=0;
    for(const star of stars){
      const rr=(.12+star.r*.85)*radius;
      const th=star.a+phase*(1.05-star.r)+5*(1-star.r);
      ctx.fillStyle=star.b>.83?"rgba(255,174,242,.6)":"rgba(105,180,255,.48)";
      const size=(star.b>.89?2.5:1.2)*w/1400;
      ctx.fillRect(rr*Math.cos(th),rr*.86*Math.sin(th),size,size);
    }
    const core=ctx.createRadialGradient(0,0,0,0,0,radius*.24);
    core.addColorStop(0,"rgba(255,252,255,.99)");core.addColorStop(.12,"rgba(249,199,255,.98)");
    core.addColorStop(.37,"rgba(218,99,240,.63)");core.addColorStop(1,"rgba(141,48,221,0)");
    ctx.fillStyle=core;ctx.beginPath();ctx.arc(0,0,radius*.24,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  $("portalStage").addEventListener("pointerdown",enter);
  $("portalStage").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();enter();}});
  $("walkStage").addEventListener("pointerdown",walk);
  $("walkStage").addEventListener("keydown",e=>{if(e.key==="ArrowUp"||e.key===" "||e.key==="Enter"){e.preventDefault();walk();}});
  // Skip the reel on any screen touch, even when full-screen film layers cover the stage.
  window.addEventListener("pointerdown",event=>{
    if(scene!=="reel")return;
    // Consume the same physical tap before the photo scene is replaced.
    // Without this, iPad synthesizes a click on the relic underneath and
    // immediately opens its close-up instead of showing the location.
    event.preventDefault();
    event.stopImmediatePropagation();
    cancelReel();
    setTimeout(()=>{if(scene==="reel")stage("place");},160);
  },{capture:true,passive:false});
  $('skipReel').addEventListener('click',()=>{if(scene==='reel')stage('place')});
  $('stoneBrowse').addEventListener('click',()=>stage('board'));
  $('backToRunestone').addEventListener('click',()=>stage('slab'));
  $("backToStone").addEventListener("click",e=>{e.stopPropagation();chord([196,294],.025,.7);stage("slab");});
  $('closeRelic').addEventListener('click',closeRelic);
  $('inventoryToggle').addEventListener('click',()=>stage('board'));
  $('inventoryClose').addEventListener('click',()=>$('inventoryDialog').close());
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&scene==='relic'&&!$('inventoryDialog').open)closeRelic()});
  window.addEventListener("resize",()=>{if(scene==="portal"){resizeCanvas();if(reduceMotion)startVortex();}});
  window.addEventListener("portal3dready",()=>{
    if(!window.portal3d)return;
    window.portal3d.setPhase(scene==="walk"||scene==="slab"?scene:"off");
    if(scene==="walk")window.portal3d.step(stepCount/12);
    if(scene==="slab"&&snapshot){runeSignature="";renderSlab()}
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden){stopVortex();return;}sync();if(scene==="portal")startVortex();else keepAwake();});
  window.addEventListener("pagehide",releaseWake);
  if("serviceWorker" in navigator&&location.protocol==="https:"){
    window.addEventListener("load",()=>{
      const register=()=>navigator.serviceWorker.register("./sw.js").catch(()=>{});
      if("requestIdleCallback" in window)requestIdleCallback(register,{timeout:2500});else setTimeout(register,800);
    });
  }
  document.body.classList.toggle('display-mode',displayMode);document.body.dataset.scene='portal';$('playerHud').classList.add('immersive-hidden');startVortex();
  try{
    const offline=JSON.parse(localStorage.getItem("larp_last_online_snapshot")||"null");
    const saved=Number(localStorage.getItem("larp_snapshot_saved_at"))||Date.now();
    if(offline&&offline.ok)onSnapshot(offline,Math.max(0,Date.now()-saved)/1000);
  }catch{}
  window.CrossingPlayer={getSnapshot:()=>snapshot,getFocusedItem:()=>snapshot?.relics.find(r=>r.id===focusId),openRelic,closeRelic,showBoard:()=>stage('board'),getScene:()=>scene,playTone:chord,sync,isOnline:()=>connectionOnline,getPairCode,savePairCode,isDisplay:()=>displayMode,applySnapshot:s=>{snapshotEpoch++;connectionOnline=true;try{localStorage.setItem('larp_last_online_snapshot',JSON.stringify(s));localStorage.setItem('larp_snapshot_saved_at',String(Date.now()))}catch{}onSnapshot(s)}};
  window.addEventListener('resize',()=>{if(scene==='slab')renderSlab();if(scene==='board')renderBoard()});
  sync();setInterval(sync,2600);setInterval(updateClock,250);
  // Warm only the player world after its first frame, never the TV display.
  if(!displayMode){
    const warm=()=>{if(scene==="portal"&&!document.hidden)loadWorld();};
    if("requestIdleCallback" in window)requestIdleCallback(warm,{timeout:1600});else setTimeout(warm,350);
  }
})();

