import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply(405,{error:"POST required"});
 const cloud=Deno.env.get("CLOUDINARY_CLOUD_NAME"),key=Deno.env.get("CLOUDINARY_API_KEY"),secret=Deno.env.get("CLOUDINARY_API_SECRET");
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),auth=req.headers.get("Authorization");
 if(!cloud||!key||!secret||!url||!anon||!auth)return reply(503,{error:"Storage administration is not configured."});
 const db=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user)return reply(401,{error:"Sign in required."});
 const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(!profile||!["executive","admin","super_admin"].includes(profile.role))return reply(403,{error:"Administrator access required."});
 let body:{action?:string;table?:string;id?:string};
 try{body=await req.json();}catch{return reply(400,{error:"Invalid request body."});}
 const basic="Basic "+btoa(key+":"+secret);
 if(body.action==="usage"){
  const response=await fetch("https://api.cloudinary.com/v1_1/"+cloud+"/usage",{headers:{Authorization:basic}});
  const data=await response.json();
  if(!response.ok)return reply(response.status,{error:data.error?.message??"Could not retrieve Cloudinary usage."});
  return reply(200,{usage:data});
 }
 if(body.action==="delete"&&["file_records","study_materials"].includes(body.table??"")&&body.id){
  const table=body.table as "file_records"|"study_materials";
  const {data:asset,error}=await db.from(table).select("id,cloudinary_public_id,cloudinary_resource_type,cloudinary_delivery_type,cloudinary_asset_id").eq("id",body.id).maybeSingle();
  if(error||!asset)return reply(404,{error:"Storage record not found or inaccessible."});
  if(!asset.cloudinary_public_id||!asset.cloudinary_resource_type||!asset.cloudinary_delivery_type)return reply(400,{error:"This legacy record has no Cloudinary identifiers; remove it manually from the provider console."});
  const path=[asset.cloudinary_resource_type,asset.cloudinary_delivery_type,asset.cloudinary_public_id].map(encodeURIComponent).join("/");
  const response=await fetch("https://api.cloudinary.com/v1_1/"+cloud+"/resources/"+path,{method:"DELETE",headers:{Authorization:basic}});
  const data=await response.json();
  if(!response.ok)return reply(response.status,{error:data.error?.message??"Cloudinary deletion failed."});
  const {error:updateError}=await db.from(table).update({status:"archived",upload_status:"deleted"}).eq("id",body.id);
  if(updateError)return reply(500,{error:"Asset was removed from Cloudinary but its database status could not be updated: "+updateError.message});
  return reply(200,{success:true,message:"Asset deleted from provider storage; its metadata remains archived for audit."});
 }
 return reply(400,{error:"Unsupported storage action."});
});
