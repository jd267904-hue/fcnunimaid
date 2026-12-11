import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply(405,{error:"POST required"});
 const auth=req.headers.get("Authorization")??"",url=Deno.env.get("SUPABASE_URL")??"",anon=Deno.env.get("SUPABASE_ANON_KEY")??"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
 if(!auth||!url||!anon||!service)return reply(503,{error:"Function configuration is incomplete."});
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await userClient.auth.getUser(auth.replace(/^Bearer\s+/i,""));
 if(authError||!user)return reply(401,{error:"Sign in is required."});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile,error:roleError}=await admin.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(roleError||!profile||!["executive","admin","super_admin"].includes(profile.role))return reply(403,{error:"Administrator access required."});
 let payload:unknown;try{payload=await req.json()}catch{return reply(400,{error:"Invalid JSON body."})}
 const {data,error}=await admin.rpc("admin_create_practice_quiz",{p_payload:payload,p_actor_id:user.id});
 if(error)return reply(error.code==="42501"?403:400,{error:error.message});
 return reply(201,data as Record<string,unknown>);
});
