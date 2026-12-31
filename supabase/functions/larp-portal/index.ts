// Public game actions and private keeper controls use service-only Postgres RPCs.
const TRUSTED_ORIGINS=new Set(["https://goreadyconsulting.github.io","http://localhost:8080","http://127.0.0.1:8080","http://localhost:3000","http://127.0.0.1:3000"]);
const adminCommands=new Set(["login","pair_player","start","pause","resume","stop","reset","reset_scene","eliminate","restore","restore_all","trigger_malfunction","cancel_malfunction","trigger_glitch","begin_final","set_final","close_portal","archive_item","restore_archived","add_item","update_item","save_settings","save_media","remove_media"]);
function headers(origin:string|null){return {"Access-Control-Allow-Origin":origin&&TRUSTED_ORIGINS.has(origin)?origin:"https://goreadyconsulting.github.io","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Access-Control-Max-Age":"86400","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Vary":"Origin"}}
function reply(status:number,data:Record<string,unknown>,origin:string|null){return new Response(JSON.stringify(data),{status,headers:headers(origin)})}
function serverKey(){
 let keys:Record<string,string>={};try{keys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}")}catch{}
 const key=keys.default||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!key)throw Error("Internal service unavailable");return key;
}
// Legacy run-bound 144-bit player bearer code is retained for already paired devices.
// A separately configured four-digit PIN lives in Vault, never in the website.
async function playerCode(run:string):Promise<string>{
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",enc.encode(serverKey()),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode("larp-player-access:v1:"+run)));
 return btoa(String.fromCharCode(...sig.slice(0,18))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function sameCode(a:string,b:string){
 if(a.length!==b.length)return false;
 let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
 return diff===0;
}
async function rpc(name:string,args:Record<string,unknown>={}){
 const key=serverKey(),endpoint=Deno.env.get("SUPABASE_URL");if(!endpoint)throw Error("Internal service unavailable");
 const h:Record<string,string>={apikey:key,"content-type":"application/json",accept:"application/json"};
 if(!key.startsWith("sb_secret_"))h.Authorization="Bearer "+key;
 const res=await fetch(endpoint+"/rest/v1/rpc/"+name,{method:"POST",headers:h,body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});
 const data=await res.json().catch(()=>({}));
 if(!res.ok){const denied=data.code==="28000"||String(data.message||"").includes("Access denied");const domain=data.code==="P0001";throw Object.assign(Error(denied?"Incorrect access code":domain?String(data.message):"Connection temporarily unavailable"),{status:denied?401:domain?409:503})}
 return data;
}
async function configuredPlayerPin():Promise<string|null>{
 const value=await rpc("larp_portal_player_pin");
 return typeof value==="string"&&/^\d{4}$/.test(value)?value:null;
}
async function validPlayerCode(code:unknown,run:string):Promise<boolean>{
 if(typeof code!=="string")return false;
 if(code.length===24)return sameCode(code,await playerCode(run));
 if(!/^\d{4}$/.test(code))return false;
 const pin=await configuredPlayerPin();
 return pin!==null&&sameCode(code,pin);
}
function publicView(state:Record<string,unknown>,url:string){
 if(new URL(url).searchParams.get("view")==="inventory")return state;
 const oldPlaces=new Set(["emberfall","glasswind","verdant","stormglass","bleakwater","sanctum","iron"]);
 const legacy:Record<string,string>={pharmacy:"iron",outdoors:"sanctum",garden:"glasswind",studio:"iron"};
 const oldItems=new Set(["smartphone","toilet","history","medical","worldmap","firearm","led","condoms","filter","seeds"]);
 return {...state,places:Array.isArray(state.places)?state.places.filter(p=>oldPlaces.has(p.id)):[],relics:Array.isArray(state.relics)?state.relics.map(r=>({...r,place_id:legacy[r.place_id]||(oldPlaces.has(r.place_id)?r.place_id:"iron"),image:oldItems.has(r.id)?r.image:"./assets/objects/camera.svg"})):[]};
}
Deno.serve(async(request:Request)=>{
 const origin=request.headers.get("origin");if(origin&&!TRUSTED_ORIGINS.has(origin))return reply(403,{ok:false,error:"Origin rejected"},origin);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:headers(origin)});
 try{
  if(request.method==="GET")return reply(200,{ok:true,...publicView(await rpc("larp_portal_state"),request.url)},origin);
  if(request.method!=="POST")return reply(405,{ok:false,error:"Method not allowed"},origin);
  const raw=await request.text();if(raw.length>20000)return reply(413,{ok:false,error:"Request too large"},origin);
  let body;try{body=JSON.parse(raw)}catch{return reply(400,{ok:false,error:"Invalid request"},origin)}
  if(body?.action==="player"){
   if(!["destroy","choose_final"].includes(body.command)||typeof body.item_id!=="string"||typeof body.run_id!=="string")return reply(400,{ok:false,error:"Invalid player action"},origin);
   const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
   if(!uuid.test(body.run_id)||(body.challenge_id!=null&&!uuid.test(body.challenge_id)))return reply(400,{ok:false,error:"Invalid session"},origin);
   if(body.confirmation!==true)return reply(409,{ok:false,error:"Confirm this decision first"},origin);
   if(!await validPlayerCode(body.player_code,body.run_id))return reply(403,{ok:false,error:"This device needs the keeper’s player access code."},origin);
   const state=await rpc("larp_portal_player",{p_command:body.command,p_item_id:body.item_id.slice(0,64),p_run_id:body.run_id,p_confirmation:body.confirmation===true,p_challenge_id:body.challenge_id||null});
   return reply(200,{ok:true,...state},origin);
  }
  if(body?.action!=="admin"||typeof body.secret!=="string"||!adminCommands.has(body.command))return reply(400,{ok:false,error:"Invalid keeper action"},origin);
  if(body.secret.length<12||body.secret.length>128)return reply(401,{ok:false,error:"Incorrect access code"},origin);
  if(body.patch!=null&&(typeof body.patch!=="object"||Array.isArray(body.patch)))return reply(400,{ok:false,error:"Invalid request"},origin);
  if(body.command==="pair_player"){
   const state=await rpc("larp_portal_action",{p_secret:body.secret,p_command:"login",p_payload:{}});
   return reply(200,{ok:true,...state,pairing_code:(await configuredPlayerPin())||await playerCode(state.session.run_id)},origin);
  }
  const state=await rpc("larp_portal_action",{p_secret:body.secret,p_command:body.command,p_payload:{...(body.patch||{}),...(typeof body.item_id==="string"?{item_id:body.item_id.slice(0,64)}:{})}});
  return reply(200,{ok:true,...state},origin);
 }catch(e){const status=Number((e as {status?:number}).status)||503;return reply(status,{ok:false,error:status===401?"Incorrect access code":status===409?(e as Error).message:"Connection temporarily unavailable"},origin)}
});
