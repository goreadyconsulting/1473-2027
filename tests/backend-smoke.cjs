const assert=require("node:assert/strict");
(async()=>{
 const url="https://mmheljndcdhzzuobjaxz.supabase.co/functions/v1/larp-portal?view=inventory";
 const res=await fetch(url,{signal:AbortSignal.timeout(14000),headers:{"Cache-Control":"no-cache"}});
 const body=await res.json();
 assert.equal(res.status,200,"public game state endpoint must return HTTP 200");
 assert.equal(body.ok,true);
 assert.equal(body.places.length,10);
 assert.equal(body.relics.length,10);
 for(const place of body.places)assert.equal(body.relics.filter(r=>r.place_id===place.id).length,1);
 assert.equal(body.session.duration_seconds,25200);
 const denied=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"admin",command:"login",secret:"intentionally-invalid-keeper-key"}),signal:AbortSignal.timeout(14000)});
 assert.equal(denied.status,401,"admin must reject an invalid keeper key");
 const legacy=await (await fetch(url.split('?')[0],{signal:AbortSignal.timeout(14000)})).json();
 assert.equal(legacy.places.length,7,'Already-open seven-door clients remain compatible');
 console.log(`Live backend: ten locations, ten items, seven-hour clock, secured admin and legacy compatibility ✓`);
})().catch(e=>{console.error(e);process.exitCode=1;});

