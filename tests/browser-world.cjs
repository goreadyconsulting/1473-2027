/* Browser-level QA of the real iPad interaction. Playwright is only a test dependency. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fs = require("node:fs");

const canonical=JSON.parse(fs.readFileSync("portal-content.json","utf8"));
const runeMap={emberfall:"ᚠ",glasswind:"ᚹ",verdant:"ᛉ",stormglass:"ᚱ",bleakwater:"ᛚ",sanctum:"ᛟ",iron:"ᚨ"};
const positions=["emberfall","glasswind","verdant","stormglass","bleakwater","sanctum","iron"];
const places=positions.map(id=>{
  const p=canonical.places.find(x=>x.id===id);
  return {...p,rune:runeMap[id],
    background:"./assets/story-venues/"+id+"-3.webp",
    stills:[1,2,3].map(n=>"./assets/story-venues/"+id+"-"+n+".webp")};
});
const relics=canonical.relics.map(r=>({
  id:r.id,place_id:r.place_id,active:true,name:r.name,
  image:"./assets/objects-photography/"+r.id+".webp",
  power:r.description,catch:r.downside
}));

(async()=>{
 const browser=await chromium.launch({
   headless:true,channel:"chrome",
   args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",
     "--enable-webgl","--disable-dev-shm-usage","--no-sandbox"]
 });
 try{
   const page=await browser.newPage({viewport:{width:1024,height:768},deviceScaleFactor:1,isMobile:true,hasTouch:true});
   const errors=[];
   page.on("pageerror",e=>errors.push(String(e)));
   await page.route("https://mmheljndcdhzzuobjaxz.supabase.co/**",async route=>{
     await route.fulfill({status:200,contentType:"application/json",
       headers:{"access-control-allow-origin":"*"},
       body:JSON.stringify({ok:true,session:{
         run_id:"test-run",status:"ready",journey_version:1,elapsed_seconds:0,
         duration_seconds:25200,remaining_seconds:25200,processed_hours:0
       },places,relics,events:[]})});
   });
   await page.goto("http://127.0.0.1:8080/",{waitUntil:"networkidle",timeout:30000});
   await page.waitForFunction(()=>Boolean(window.portal3d),{timeout:15000});
   await page.waitForFunction(()=>document.querySelector("#portalStage.active"),{timeout:8000});
   assert.equal(await page.locator("h1,main p").count(),0);
   await page.screenshot({path:"browser-artifacts/01-approved-entrance.png"});
   await page.touchscreen.tap(500,345);
   await page.waitForFunction(()=>document.querySelector("#walkStage.active"),{timeout:9000});
   await page.waitForSelector("#continuousWorld3D",{state:"visible",timeout:10000});
   assert.equal(await page.evaluate(()=>document.querySelector("#continuousWorld3D").parentElement.id),"walkStage");
   await page.waitForTimeout(850);
   await page.screenshot({path:"browser-artifacts/02-actual-3d-bridge.png"});
   for(let i=0;i<12;i++){
     await page.touchscreen.tap(500,420);
     await page.waitForTimeout(120);
     if(i===5){await page.waitForTimeout(650);await page.screenshot({path:"browser-artifacts/02b-weathered-bridge-midway.png"});}
   }
   await page.waitForFunction(()=>document.querySelector("#slabStage.active"),{timeout:12000});
   await page.waitForTimeout(1700);
   assert.equal(await page.evaluate(()=>document.querySelector("#continuousWorld3D").parentElement.id),"slabStage");
   assert.equal(await page.locator("#runeWheel button").count(),7);
   await page.screenshot({path:"browser-artifacts/03-same-3d-rune-slab.png"});
   const positions=await page.evaluate(()=>window.portal3d.getRuneCenters());
   assert.equal(positions.length,7);
   const usable=positions.filter(p=>p.x>30&&p.x<994&&p.y>30&&p.y<738);
   assert.equal(usable.length,7,"All seven runes must be physically tappable in 1024x768");
   const where=usable[0];
   await page.touchscreen.tap(where.x,where.y);
   await page.waitForFunction(()=>document.querySelector("#reelStage.active"),{timeout:9000});
   await page.waitForTimeout(450);
   await page.screenshot({path:"browser-artifacts/04-real-location-photo-reel.png"});
   const pic=await page.locator("#reelImage").getAttribute("src");
   assert.ok(pic.includes("assets/story-venues/"),"Photo reel must use real licensed imagery");
   await page.touchscreen.tap(500,380);
   await page.waitForTimeout(6800); // generous autoplay fallback for software-rendered CI
   const activeStages=await page.evaluate(()=>[...document.querySelectorAll(".stage.active")].map(el=>el.id));
   console.log("After reel tap/autoplay:",JSON.stringify(activeStages),"Page errors:",JSON.stringify(errors));
   assert.ok(activeStages.includes("placeStage"),"Reel must enter a playable destination");
   await page.waitForTimeout(1100); // CSS crossfade needs time before visual inspection
   assert.ok((await page.locator("#relicGallery .relic-card").count())>=1,
     "Each location should reveal its surviving physical object(s)");
   assert.equal(relics.length,10);
   const relicShot=await page.locator("#relicGallery .relic-card img").first();
   assert.ok((await relicShot.getAttribute("src")).includes("/assets/objects-photography/"),
     "Players should see genuine photographed objects instead of SVG sketches");
   await relicShot.evaluate(async img=>{
     if(!img.complete)await new Promise(resolve=>img.addEventListener("load",resolve,{once:true}));
     if(img.naturalWidth<=0)throw Error("Real object photo failed to load");
   });
   await page.screenshot({path:"browser-artifacts/05-real-location-with-relic.png"});
   // Exercise every destination and confirm the altar remains the same scene.
   for(const place of places){
     await page.locator('#backToStone').click();
     await page.waitForFunction(()=>document.querySelector('#slabStage.active'));
     await page.waitForTimeout(250);
     const target=await page.evaluate(id=>window.portal3d.getRuneCenters().find(p=>p.id===id),place.id);
     await page.touchscreen.tap(target.x,target.y);
     await page.waitForFunction(()=>document.querySelector('#reelStage.active'));
     await page.touchscreen.tap(500,380);
     await page.waitForFunction(()=>document.querySelector('#placeStage.active'));
     assert.ok(await page.locator('#relicGallery .relic-card').count()>=1,place.name);
     await page.waitForTimeout(450);
     await page.screenshot({path:'browser-artifacts/location-'+place.id+'.png'});
   }
   await page.locator('#backToStone').click();
   await page.waitForFunction(()=>document.querySelector('#slabStage.active'));
   for(const viewport of [{width:768,height:1024},{width:1920,height:1080}]){
     await page.setViewportSize(viewport);await page.waitForTimeout(550);
     const centers=await page.evaluate(()=>window.portal3d.getRuneCenters());
     assert.equal(centers.filter(p=>p.x>20&&p.x<viewport.width-20&&p.y>20&&p.y<viewport.height-20).length,7,
       'All seven runes remain visible at '+viewport.width+'x'+viewport.height);
     await page.screenshot({path:'browser-artifacts/altar-'+viewport.width+'.png'});
   }
   await page.setViewportSize({width:390,height:844});
   await page.goto('http://127.0.0.1:8080/admin/',{waitUntil:'networkidle'});
   assert.equal(await page.locator('#loginView h2').textContent(),"THE KEEPER'S KEY");
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,
     'Phone admin must fit without horizontal scrolling');
   await page.screenshot({path:'browser-artifacts/admin-phone.png'});
   assert.equal(errors.length,0,"Browser page errors: "+errors.join(" / "));
   console.log("Browser QA passed: portal → real 3D walk → same 3D rune altar → real photo location → relic.");
 }finally{
   await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});

