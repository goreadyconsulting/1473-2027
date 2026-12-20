/* Shared presentation helpers. The server remains authoritative for time and inventory. */
((root,factory)=>{
  const ui=factory();
  if(typeof module==='object'&&module.exports)module.exports=ui;
  else root.CrossingUI=ui;
})(typeof window==='object'?window:globalThis,()=>{
  'use strict';
  const items=['smartphone','toilet','history','medical','worldmap','firearm','led','condoms','filter','seeds','camera'];
  const locations=['iron','glasswind','emberfall','sanctum','verdant','bleakwater','stormglass','pharmacy','outdoors','garden','studio'];
  const categories=['Communication','Comfort','Knowledge','Healing','Navigation','Weapon','Light','Protection','Survival','Harvest','Memory'];
  function formatTime(seconds){
    const n=Math.max(0,Math.ceil(Number(seconds)||0));
    return [Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
  }
  function createClock(){
    let remaining=28800,anchor=0,running=false;
    return {
      update(session,now,ageSeconds=0){
        running=session.status==='running';anchor=now;
        remaining=Math.max(0,Number(session.remaining_seconds)||0);
        if(running)remaining=Math.max(0,remaining-Math.max(0,ageSeconds));
      },
      seconds(now){return Math.max(0,remaining-(running?Math.max(0,now-anchor)/1000:0));}
    };
  }
  const base=typeof document==='object'?new URL('./',document.currentScript?.src||location.href).href:'';
  function icon(node,id,label=''){
    const index=items.indexOf(id);
    node.classList.add('item-icon');node.dataset.itemId=id;
    node.style.backgroundImage=id==='camera'?'url("'+base+'assets/icons/camera.webp")':index<0?'url("'+base+'assets/locations/relic.svg")':'';
    node.style.backgroundSize=id==='camera'||index<0?'contain':'';node.style.backgroundPosition=id==='camera'||index<0?'center':'';
    node.style.setProperty('--icon-x',`${Math.max(0,index)%5*25}%`);
    node.style.setProperty('--icon-y',index>=5?'100%':'0%');
    node.setAttribute('role','img');node.setAttribute('aria-label',label||id);
    return node;
  }
  function createIcon(id,label){return icon(document.createElement('span'),id,label);}
  function locationIcon(node,id,label=''){
    node.replaceChildren();
    const img=document.createElement('img');
    img.src=(location.pathname.includes('/admin/')?'../':'./')+'assets/locations/'+(locations.includes(id)?id:'relic')+'.svg';
    img.alt=label;img.draggable=false;node.appendChild(img);return node;
  }
  return {items,locations,formatTime,createClock,icon,createIcon,locationIcon,
    category:id=>categories[items.indexOf(id)]||'Relic'};
});
