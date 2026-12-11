import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

const categories: Record<string, { folder: string; adminOnly: boolean }> = {
  "member-profiles": { folder: "member-profiles", adminOnly: false },
  "member-covers": { folder: "member-covers", adminOnly: false },
  "community-posts": { folder: "community-posts", adminOnly: false },
  "announcements": { folder: "announcements", adminOnly: true },
  "study-materials": { folder: "study-materials", adminOnly: true },
  "cbt-resources": { folder: "cbt-resources", adminOnly: true },
  "gallery": { folder: "gallery", adminOnly: true },
  "events": { folder: "events", adminOnly: true },
  "fellowship-archive": { folder: "fellowship-archive", adminOnly: true },
  "admin-records": { folder: "admin-records", adminOnly: true },
};

const mimeGroups = [
  { match: /^image\/(jpeg|png|webp|gif)$/i, resource: "image", max: 10 * 1024 * 1024 },
  { match: /^video\/(mp4|webm|quicktime|mpeg|ogg|3gpp|x-matroska)$/i, resource: "video", max: 150 * 1024 * 1024 },
  { match: /^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation)|application\/vnd\.ms-excel|application\/vnd\.ms-powerpoint|text\/plain)$/i, resource: "raw", max: 50 * 1024 * 1024 },
  { match: /^audio\/(mpeg|mp4|wav|x-wav|aac|ogg|webm|flac|x-m4a)$/i, resource: "video", max: 150 * 1024 * 1024 },
];

async function sha1Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-1", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return response(405, { error: "POST required" });

  const cloudName = Deno.env.get("CLOUDINARY_CLOUD_NAME");
  const apiKey = Deno.env.get("CLOUDINARY_API_KEY");
  const apiSecret = Deno.env.get("CLOUDINARY_API_SECRET");
  if (!cloudName || !apiKey || !apiSecret) {
    return response(503, { error: "Cloudinary signing is not configured. Contact the project administrator." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authorization = req.headers.get("Authorization");
  if (!supabaseUrl || !supabaseKey || !authorization) {
    return response(401, { error: "Sign in is required." });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return response(401, { error: "Invalid user session." });

  let body: { category?: string; mime_type?: string; file_size_bytes?: number };
  try { body = await req.json(); } catch { return response(400, { error: "Invalid JSON body." }); }
  const category = categories[body.category ?? ""];
  if (!category) return response(400, { error: "Unsupported upload category." });

  const mime = body.mime_type ?? "";
  const fileSize = Number(body.file_size_bytes);
  const mimeGroup = mimeGroups.find((g) => g.match.test(mime));
  if (!mimeGroup || !Number.isFinite(fileSize) || fileSize <= 0) {
    return response(400, { error: "File type or size is not allowed." });
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
  if (profileError || !profile) return response(403, { error: "Member profile is not available." });
  const isAdmin = ["executive", "admin", "super_admin"].includes(profile.role);
  if (category.adminOnly && !isAdmin) return response(403, { error: "This upload category requires an authorized administrator." });

  // Cloudinary plan limits can be lower than the app's configured caps.
  // Read the live account quota before signing so the browser never starts
  // an upload that the connected plan is guaranteed to reject.
  let providerLimit = 0;
  let providerPlan = "Cloudinary plan";
  try {
    const usageResponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/usage`, {
      headers: { Authorization: "Basic " + btoa(apiKey + ":" + apiSecret) },
    });
    if (!usageResponse.ok) {
      return response(503, { error: "Could not verify Cloudinary's current upload limits. Please retry shortly." });
    }
    const usage = await usageResponse.json() as {
      plan?: string;
      media_limits?: Record<string, number>;
    };
    providerPlan = usage.plan ?? providerPlan;
    const limitKey = mimeGroup.resource === "image"
      ? "image_max_size_bytes"
      : mimeGroup.resource === "raw"
        ? "raw_max_size_bytes"
        : "video_max_size_bytes";
    providerLimit = Number(usage.media_limits?.[limitKey] ?? 0);
    if (!Number.isFinite(providerLimit) || providerLimit <= 0) {
      return response(503, { error: "Cloudinary did not return a valid upload limit for this file type." });
    }
  } catch {
    return response(503, { error: "Cloudinary's upload limits could not be checked. Please retry shortly." });
  }

  const maxAllowed = Math.min(mimeGroup.max, providerLimit);
  if (fileSize > maxAllowed) {
    const mb = Math.floor(maxAllowed / (1024 * 1024));
    return response(413, {
      error: `The connected ${providerPlan} plan currently allows up to ${mb} MB for this file type. Upgrade the Cloudinary plan to accept larger files.`,
      max_file_size_bytes: maxAllowed,
      provider_max_file_size_bytes: providerLimit,
      app_max_file_size_bytes: mimeGroup.max,
      plan: providerPlan,
    });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `fcn-unimaid/${category.folder}`;
  const publicId = crypto.randomUUID();
  const deliveryType = ["study-materials", "cbt-resources", "admin-records", "fellowship-archive"].includes(body.category ?? "") ? "authenticated" : "upload";
  const signParams = { folder, overwrite: "false", public_id: publicId, timestamp: String(timestamp), type: deliveryType };
  const canonical = Object.keys(signParams).sort().map((key) => `${key}=${signParams[key as keyof typeof signParams]}`).join("&");
  const signature = await sha1Hex(canonical + apiSecret);

  return response(200, {
    cloud_name: cloudName,
    api_key: apiKey,
    timestamp,
    signature,
    folder,
    public_id: publicId,
    overwrite: false,
    resource_type: mimeGroup.resource,
    type: deliveryType,
    upload_url: `https://api.cloudinary.com/v1_1/${cloudName}/${mimeGroup.resource}/upload`,
    max_file_size_bytes: maxAllowed,
    provider_max_file_size_bytes: providerLimit,
    app_max_file_size_bytes: mimeGroup.max,
    provider_plan: providerPlan,
    chunked_upload_recommended: fileSize > 20 * 1024 * 1024,
    expires_in_seconds: 300,
    authenticated_user_id: userData.user.id,
  });
});
