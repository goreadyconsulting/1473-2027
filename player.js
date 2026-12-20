/* The Crossing — player journey, shared countdown and RPG inventory. */
(() => {
  "use strict";
  const API = "https://mmheljndcdhzzuobjaxz.supabase.co/functions/v1/larp-portal?view=inventory";
  const $ = id => document.getElementById(id);
  const stages = ["portal","walk","slab","board","place","relic"];
  let scene="portal",snapshot=null,runId=null,journeyVersion=null,seenEventId=null,placeId=null,focusId=null;
  let stepCount=0,lossQueue=[],lossBusy=false,updating=false;
  let audio=null,wakeLock=null,frameRequest=0,lastFrame=0,portalDrawWidth=0,portalDrawHeight=0;
  const canvas=$("portalCanvas"),ctx=canvas.getContext("2d",{alpha:false});
  // Draw the procedural vortex at a bounded resolution for responsiveness.
  const deviceCap=(w,h)=>Math.min(window.devicePixelRatio||1,.85,Math.sqrt(540000/Math.max(1,w*h)));
  let worldLoad=null;
  function loadWorld(){
    if(!worldLoad)worldLoad=import("./world3d.js").catch(()=>{/* use the built-in geometric and accessible rune fallback */});
    return worldLoad;
  }
  const ui=window.CrossingUI,gameClock=ui.createClock();
  let focusReturn='place',connectionOnline=false;
  let inventorySignature='',locationsSignature='',runeSignature='',placeSignature='',focusSignature='',snapshotEpoch=0,restoredJourney=false;
  const JOURNEY_KEY='larp_journey_v2';
  const PAIR_KEY='larp_player_pair_v1';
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
    scene=next;
    document.body.dataset.scene=next;
    const immersive=['portal','walk'].includes(next);
    $("playerHud").classList.toggle("immersive-hidden",immersive);
    $("inventoryToggle").hidden=immersive||next==="board";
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
    $("walkStage").classList.add("arrival");
    setTimeout(()=>$("walkStage").classList.remove("arrival"),650);
  }
  function updateWalk(){
    const progress=Math.min(1,stepCount/12);
    $("walkPath").style.setProperty("--walk-scale",String(1+.62*progress));
    $("walkPath").style.setProperty("--step-shift",String(-8*progress)+"px");
    $("walkMonolith").style.setProperty("--monolith-scale",String(.31+2.3*progress));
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
    setLabel('boardSummary',alive.length+' of '+snapshot.relics.length+' objects remain. Inspect an object to decide its fate.');
    wheel.replaceChildren();
    for(const item of alive){
      const loc=snapshot.places.find(p=>p.id===item.place_id),button=document.createElement('button');
      button.type='button';button.className='location-card object-tile';button.dataset.itemId=item.id;button.dataset.placeId=item.place_id;button.setAttribute('aria-label',item.name);
      const origin=document.createElement('small');origin.className='object-location';origin.textContent=loc?.name||'Unknown destination';
      const title=document.createElement('strong');title.textContent=itemTitle(item);
      const summary=document.createElement('span');summary.className='object-summary';summary.textContent=item.short_description||item.power?.split('. ')[0]||'';
      button.append(origin,ui.createIcon(item.icon_key||item.id,item.name),title,summary);button.addEventListener('click',()=>openRelic(item.id));wheel.appendChild(button);
    }
    if(!alive.length){const text=document.createElement('p');text.textContent='The keeper is preparing the next transmission.';wheel.appendChild(text)}
  }
  function choose(id){
    if(!snapshot||!snapshot.places.some(x=>x.id===id))return;
    placeId=id;
    const available=snapshot.relics.filter(r=>r.place_id===id&&r.active);
    // Skip the photo reel and extra location tap: the normal one-object rune
    // goes directly to its emoji and lore. Keep a list for custom multi-object locations.
    if(available.length===1){openRelic(available[0].id);return;}
    stage("place");
  }
  function renderPlace(){
    const loc=snapshot?.places.find(p=>p.id===placeId);
    if(!loc){stage('slab');return;}
    const signature=JSON.stringify([loc,snapshot.relics.filter(r=>r.place_id===placeId)]);
    if(signature===placeSignature)return;placeSignature=signature;
    $('placeName').textContent=loc.name;$('placeDescription').textContent=loc.description||'';
    ui.locationIcon($('placeEmblem'),loc.id,'');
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
    const item=snapshot?.relics.find(r=>r.id===id&&r.active);if(!item)return;
    if(scene!=='relic')focusReturn=scene;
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
      lossQueue=[];lossBusy=false;$("lossOverlay").hidden=true;$("finalOverlay").hidden=true;
      focusId=null;placeId=null;stepCount=0;seenEventId=null;stage("portal");
      if($("inventoryDialog").open)$("inventoryDialog").close();
    }
    if(scene==='relic'&&!s.relics.some(r=>r.id===focusId&&r.active)){focusId=null;stage('board');}
    runId=s.session.run_id;journeyVersion=s.session.journey_version;acceptPairLink();
    if(!restoredJourney){
      restoredJourney=true;
      const saved=readJourney();
      if(saved?.runId===runId&&saved?.journeyVersion===journeyVersion&&(stages.includes(saved.scene)||saved.scene==='reel')){
        stepCount=Math.max(0,Math.min(12,Number(saved.stepCount)||0));placeId=saved.placeId;focusId=saved.focusId;focusReturn=saved.focusReturn||'board';
        updateWalk();let target=saved.scene==='reel'?'place':saved.scene;
        if(target==='relic'&&!s.relics.some(r=>r.id===focusId&&r.active))target='board';
        if(target==='place'&&!s.places.some(p=>p.id===placeId))target='slab';
        if(target==='relic')renderFocus();stage(target);
      }
    }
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
    if(scene!=="portal"||document.hidden||!ctx||frameRequest)return;
    resizeCanvas();lastFrame=0;frameRequest=requestAnimationFrame(animateVortex);
  }
  // Paint the surrounding realm only when the viewport changes. Every frame
  // after that is just the aperture, animated filaments and drifting sparks.
  const portalBackdrop=document.createElement("canvas");
  const backdrop=portalBackdrop.getContext("2d");
  function portalDimensions(w,h){
    const ry=h*.405,rx=Math.min(w*.39,ry*.88);
    return {cx:w*.5,cy:h*.485,rx,ry};
  }
  function paintBackdrop(w,h){
    portalBackdrop.width=w;portalBackdrop.height=h;
    const b=backdrop,{cx,cy,rx,ry}=portalDimensions(w,h);
    const sky=b.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,"#08091e");sky.addColorStop(.48,"#211746");sky.addColorStop(.77,"#393064");sky.addColorStop(1,"#0b1025");
    b.fillStyle=sky;b.fillRect(0,0,w,h);
    const bloom=(x,y,r,stops)=>{
      const g=b.createRadialGradient(x,y,0,x,y,r);
      stops.forEach(([p,c])=>g.addColorStop(p,c));b.fillStyle=g;b.fillRect(x-r,y-r,r*2,r*2);
    };
    bloom(w*.13,h*.51,h*.48,[[0,"rgba(116,85,206,.44)"],[.55,"rgba(64,54,127,.22)"],[1,"rgba(35,28,85,0)"]]);
    bloom(w*.85,h*.33,h*.46,[[0,"rgba(33,126,157,.32)"],[.4,"rgba(87,56,140,.25)"],[1,"rgba(31,28,90,0)"]]);
    for(let i=0;i<230;i++){
      const x=((i*197+37)%991)/991*w,y=((i*109+79)%977)/977*h*.79;
      b.fillStyle=i%11===0?"#e3d7ff":i%3===0?"#91d8ed":"#a0a3d7";
      b.globalAlpha=.27+(i%7)/11;const size=i%11===0?1.65:.65;b.fillRect(x,y,size,size);
    }
    b.globalAlpha=1;
    // Jagged floating silhouettes, carved into the procedural skyline.
    for(let row=0;row<2;row++){
      const col=row===0?"#201d41":"#12162d";
      b.fillStyle=col;
      for(let i=0;i<9;i++){
        const x=w*((i+.23+(row*.5))/8.8),y=h*(.57+row*.13+Math.sin(i*2.1+row)*.064);
        const r=h*(.025+((i*17)%9)*.007+row*.012);
        b.beginPath();b.moveTo(x-r*1.6,y);b.lineTo(x-r*.65,y-r*.22);
        b.lineTo(x+r*.45,y-r*.30);b.lineTo(x+r*1.5,y-r*.02);
        b.lineTo(x+r*.7,y+r*.73);b.lineTo(x+r*.06,y+r*2.1);
        b.lineTo(x-r*.8,y+r*.82);b.closePath();b.fill();
        if(i%3===0){b.fillRect(x-r*.43,y-r*1.1,r*.20,r);b.fillRect(x+r*.36,y-r*.87,r*.19,r*.8);}
      }
    }
    bloom(cx,cy+ry*.88,ry*.85,[[0,"rgba(149,116,251,.46)"],[.42,"rgba(58,99,171,.24)"],[1,"rgba(31,28,90,0)"]]);
    b.fillStyle="#080c1c";b.beginPath();b.moveTo(0,h);b.lineTo(0,h*.91);b.lineTo(w*.17,h*.89);
    b.lineTo(w*.30,h*.92);b.lineTo(w*.41,h*.865);b.lineTo(w*.59,h*.865);b.lineTo(w*.73,h*.92);b.lineTo(w,h*.895);b.lineTo(w,h);b.closePath();b.fill();
    // A luminous threshold under the doorway.
    const path=b.createLinearGradient(0,h*.86,0,h);
    path.addColorStop(0,"#44406c");path.addColorStop(1,"#11172d");b.fillStyle=path;
    b.beginPath();b.moveTo(cx-rx*.41,cy+ry*.96);b.lineTo(cx+rx*.41,cy+ry*.96);b.lineTo(cx+rx*.95,h);b.lineTo(cx-rx*.95,h);b.closePath();b.fill();
    b.strokeStyle="rgba(155,167,243,.28)";b.lineWidth=1;
    for(let i=0;i<8;i++){const p=i/7,y=cy+ry*.97+(h-cy-ry*.97)*p*p;b.beginPath();b.moveTo(cx-rx*(.41+.54*p),y);b.lineTo(cx+rx*(.41+.54*p),y);b.stroke();}
    // Segmented obsidian arch, gold engravings and detached fragments.
    b.save();b.translate(cx,cy);b.scale(rx,ry);
    const aura=b.createRadialGradient(0,0,.68,0,0,1.33);
    aura.addColorStop(0,"rgba(111,69,242,0)");aura.addColorStop(.45,"rgba(160,99,251,.40)");aura.addColorStop(1,"rgba(110,62,246,0)");
    b.fillStyle=aura;b.fillRect(-1.34,-1.34,2.68,2.68);
    for(let i=0;i<18;i++){
      const a=i*Math.PI*2/18+.024,z=(i+1)*Math.PI*2/18-.025,outer=1.15+(i%3)*.021;
      b.beginPath();b.arc(0,0,outer,a,z);b.arc(0,0,1.018,z,a,true);b.closePath();
      b.fillStyle=i%3===1?"#36304c":"#1d203a";b.fill();b.strokeStyle="#72678f";b.lineWidth=.006;b.stroke();
      b.beginPath();b.arc(0,0,1.078,a+.05,z-.05);b.strokeStyle=i%3===0?"#ecc997":"#8076b5";b.lineWidth=.009;b.stroke();
      const mid=(a+z)/2;b.save();b.rotate(mid);b.translate(1.105,0);
      b.strokeStyle="#e6c995";b.lineWidth=.005;b.beginPath();b.moveTo(-.024,-.023);b.lineTo(.024,0);b.lineTo(-.024,.023);b.moveTo(.003,-.018);b.lineTo(.003,.018);b.stroke();b.restore();
    }
    b.restore();
  }
  function animateVortex(time){
    frameRequest=0;
    if(scene!=="portal"||!ctx||document.hidden)return;
    if(!reduceMotion)frameRequest=requestAnimationFrame(animateVortex);
    if(lastFrame&&time-lastFrame<42)return;
    lastFrame=time;
    const w=portalDrawWidth||canvas.width,h=portalDrawHeight||canvas.height;
    if(portalBackdrop.width!==w||portalBackdrop.height!==h)paintBackdrop(w,h);
    const {cx,cy,rx,ry}=portalDimensions(w,h),phase=reduceMotion?0:time*.00032;
    ctx.globalCompositeOperation="source-over";ctx.drawImage(portalBackdrop,0,0);
    ctx.save();ctx.translate(cx,cy);ctx.scale(rx,ry);
    ctx.save();ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.clip();
    const deep=ctx.createRadialGradient(-.08,.025,0,0,0,1);
    deep.addColorStop(0,"#fbe9ff");deep.addColorStop(.08,"#bb80f0");deep.addColorStop(.26,"#492c93");
    deep.addColorStop(.55,"#1b225f");deep.addColorStop(.85,"#31206d");deep.addColorStop(1,"#a270ef");
    ctx.fillStyle=deep;ctx.fillRect(-1,-1,2,2);
    ctx.globalCompositeOperation="screen";
    for(let arm=0;arm<27;arm++){
      const angle=arm*Math.PI*2/27+phase*.65;
      ctx.beginPath();
      for(let j=0;j<=42;j++){
        const t=j/42,r=.035+.995*t;
        const theta=angle+(4.2+arm%4*.36)*(1-t)+Math.sin(t*12+phase*3+arm)*(.05+.06*t);
        const x=Math.cos(theta)*r,y=Math.sin(theta)*r;
        j===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
      }
      ctx.strokeStyle=arm%5===0?"rgba(255,116,224,.13)":arm%3===0?"rgba(73,215,253,.16)":"rgba(133,94,255,.15)";
      ctx.lineWidth=.075;ctx.stroke();
      ctx.strokeStyle=arm%5===0?"rgba(255,194,245,.53)":arm%3===0?"rgba(135,232,255,.53)":"rgba(185,158,255,.46)";
      ctx.lineWidth=.006+(arm%4)*.002;ctx.stroke();
    }
    for(const star of stars){
      const r=.04+.95*((star.r+1-(phase*.08)%1)%1);
      const a=star.a+phase*(.65+1.7*(1-r))+4*(1-r);
      const size=star.b>.87?.009:.004;ctx.fillStyle=star.b>.75?"rgba(255,213,248,.82)":"rgba(146,220,255,.57)";
      ctx.fillRect(Math.cos(a)*r,Math.sin(a)*r,size,size);
    }
    const core=ctx.createRadialGradient(0,0,0,0,0,.24);
    core.addColorStop(0,"rgba(255,252,255,.98)");core.addColorStop(.3,"rgba(245,191,255,.85)");core.addColorStop(.65,"rgba(165,119,255,.35)");core.addColorStop(1,"rgba(111,63,237,0)");
    ctx.fillStyle=core;ctx.fillRect(-.24,-.24,.48,.48);
    ctx.restore();
    // Fine light ribbons trace the luminous edge of the rift.
    ctx.globalCompositeOperation="screen";
    for(let band=0;band<5;band++){
      ctx.beginPath();
      for(let j=0;j<=100;j++){
        const a=j*Math.PI*2/100,r=.965+band*.013+Math.sin(a*7+phase*3+band)*.011+Math.sin(a*13-phase*2)*.006;
        const x=Math.cos(a)*r,y=Math.sin(a)*r;j===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
      }
      ctx.strokeStyle=band<2?"rgba(219,184,255,.55)":band===3?"rgba(122,233,255,.75)":"rgba(175,114,255,.40)";
      ctx.lineWidth=band===3?.009:.004;ctx.stroke();
    }
    ctx.restore();
  }
  $("portalStage").addEventListener("pointerdown",enter);
  $("portalStage").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();enter();}});
  // A tap still advances one step; dragging explores the view without moving.
  let walkPointer=null;
  const walkStage=$("walkStage");
  walkStage.addEventListener("pointerdown",e=>{
    if(scene!=="walk"||walkPointer||e.button!==0)return;
    walkPointer={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,drag:false};
    walkStage.setPointerCapture?.(e.pointerId);
  });
  walkStage.addEventListener("pointermove",e=>{
    const p=walkPointer;if(!p||p.id!==e.pointerId||scene!=="walk")return;
    if(!p.drag&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)>7)p.drag=true;
    if(p.drag){window.portal3d?.look(e.clientX-p.x,e.clientY-p.y);p.x=e.clientX;p.y=e.clientY;}
  });
  walkStage.addEventListener("pointerup",e=>{
    const p=walkPointer;if(!p||p.id!==e.pointerId)return;
    walkPointer=null;if(!p.drag)walk();
  });
  walkStage.addEventListener("pointercancel",()=>walkPointer=null);
  walkStage.addEventListener("lostpointercapture",()=>walkPointer=null);
  $("walkStage").addEventListener("keydown",e=>{if(e.key==="ArrowUp"||e.key===" "||e.key==="Enter"){e.preventDefault();walk();}});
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
  document.body.dataset.scene='portal';$('playerHud').classList.add('immersive-hidden');startVortex();
  try{
    const offline=JSON.parse(localStorage.getItem("larp_last_online_snapshot")||"null");
    const saved=Number(localStorage.getItem("larp_snapshot_saved_at"))||Date.now();
    if(offline&&offline.ok)onSnapshot(offline,Math.max(0,Date.now()-saved)/1000);
  }catch{}
  window.CrossingPlayer={getSnapshot:()=>snapshot,getFocusedItem:()=>snapshot?.relics.find(r=>r.id===focusId),openRelic,closeRelic,showBoard:()=>stage('board'),getScene:()=>scene,playTone:chord,sync,isOnline:()=>connectionOnline,getPairCode,savePairCode,applySnapshot:s=>{snapshotEpoch++;connectionOnline=true;try{localStorage.setItem('larp_last_online_snapshot',JSON.stringify(s));localStorage.setItem('larp_snapshot_saved_at',String(Date.now()))}catch{}onSnapshot(s)}};
  window.addEventListener('resize',()=>{if(scene==='slab')renderSlab();if(scene==='board')renderBoard()});
  sync();setInterval(sync,2600);setInterval(updateClock,250);
  // Warm the player world after its first frame.
  const warm=()=>{if(scene==="portal"&&!document.hidden)loadWorld();};
  if("requestIdleCallback" in window)requestIdleCallback(warm,{timeout:1600});else setTimeout(warm,350);
})();

