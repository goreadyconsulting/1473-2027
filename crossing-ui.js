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
  const emojis=['📱','🧻','📖','🩺','🗺️','🔫','🔦','🛡️','💧','🌱','📷'];
  const destinationEmojis=['📱','🛒','📚','🏥','✈️','🛍️','🚦','💊','🏕️','🌱','📷'];
  const emoji=id=>emojis[items.indexOf(id)]||'📦';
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
  function icon(node,id,label=''){
    node.classList.add('item-icon');node.dataset.itemId=id;
    node.textContent=emoji(id);
    node.setAttribute('role','img');node.setAttribute('aria-label',label||id);
    return node;
  }
  function createIcon(id,label){return icon(document.createElement('span'),id,label);}
  function locationIcon(node,id,label=''){
    node.textContent=destinationEmojis[locations.indexOf(id)]||'📍';
    node.dataset.locationId=id;
    if(label)node.setAttribute('aria-label',label);
    return node;
  }
  return {items,locations,formatTime,createClock,emoji,icon,createIcon,locationIcon,
    category:id=>categories[items.indexOf(id)]||'Relic'};
});
