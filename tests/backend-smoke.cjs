const assert=require('node:assert/strict');
(async()=>{
 const url='https://mmheljndcdhzzuobjaxz.supabase.co/functions/v1/larp-portal?view=inventory';
 const res=await fetch(url,{signal:AbortSignal.timeout(14000)}),s=await res.json();
 assert.equal(res.status,200);assert.equal(s.ok,true);assert.ok(s.relics.length>=1);assert.equal(s.session.duration_seconds,28800);assert.equal(s.admin,undefined);
 for(const r of s.relics)assert.ok(s.places.some(p=>p.id===r.place_id));
 const post=body=>fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(14000)});
 assert.equal((await post({action:'admin',command:'login',secret:'intentionally-invalid-keeper-key'})).status,401);
 assert.equal((await post({action:'player',command:'destroy',item_id:s.relics[0].id,run_id:s.session.run_id,confirmation:false})).status,409);
 const unpaired=await post({action:'player',command:'destroy',item_id:s.relics[0].id,run_id:'00000000-0000-4000-8000-000000000000',confirmation:true});
 assert.ok([403,409].includes(unpaired.status),'Unpaired/stale decisions must be rejected');
 const legacy=await(await fetch(url.split('?')[0],{signal:AbortSignal.timeout(14000)})).json();assert.ok(legacy.places.length<=7);
 console.log('Live state, eight-hour duration, rejected keeper key, mandatory player confirmation and legacy view passed.');
})().catch(e=>{console.error(e);process.exitCode=1});