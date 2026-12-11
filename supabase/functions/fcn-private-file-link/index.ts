import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: cors });

async function sha1(value: string) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-1", bytes);
  return [...new Uint8Array(hash)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "POST required" });

  const auth = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!auth || !url || !key) return reply(503, { error: "Function configuration is incomplete." });

  const client = createClient(url, key, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (authError || !user) return reply(401, { error: "Sign in is required." });

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return reply(400, { error: "Invalid request body." });
  }

  const table =
    input.table === "study_materials"
      ? "study_materials"
      : input.table === "file_records"
        ? "file_records"
        : input.table === "exco_reports"
          ? "exco_reports"
          : null;
  const id = String(input.id ?? "");
  if (!table || !/^[0-9a-f-]{36}$/i.test(id)) return reply(400, { error: "Invalid file reference." });

  const select =
    table === "study_materials"
      ? "id,title,file_url,file_name,mime_type,cloudinary_public_id,cloudinary_resource_type,cloudinary_delivery_type,cloudinary_version,upload_status,status"
      : table === "file_records"
        ? "id,title,file_url,file_name,mime_type,cloudinary_public_id,cloudinary_resource_type,cloudinary_delivery_type,cloudinary_version,upload_status,status,visibility"
        : "id,title,file_url,file_name,mime_type,cloudinary_public_id,cloudinary_resource_type,cloudinary_delivery_type,report_type,approval_status";

  let query = client.from(table).select(select).eq("id", id);
  if (table !== "exco_reports") {
    query = query.eq("status", "published");
  }
  const { data: asset, error } = await query.maybeSingle();
  if (error || !asset) return reply(404, { error: "This file is unavailable for your account." });

  const rec = asset as Record<string, unknown>;

  if (table === "file_records" && rec.visibility === "authorized") {
    const { data: profile } = await client.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (!profile || !["executive", "admin", "super_admin"].includes(profile.role)) {
      return reply(403, { error: "This file is restricted to authorised administrators." });
    }
  }

  if (table === "exco_reports") {
    const { data: profile } = await client
      .from("profiles")
      .select("role, exco_approved, exco_permissions")
      .eq("id", user.id)
      .maybeSingle();
    const isAdmin = profile && ["admin", "super_admin"].includes(profile.role);
    const isApprovedExco = profile && profile.role === "executive" && profile.exco_approved !== false;
    if (!isAdmin && !isApprovedExco) {
      return reply(403, { error: "Only approved executives and administrators can download EXCO reports." });
    }
    if (!isAdmin && rec.report_type === "financial_report") {
      const perms = Array.isArray(profile?.exco_permissions) ? profile.exco_permissions : [];
      if (!perms.includes("manage_financial_documents") && !perms.includes("view_reports")) {
        return reply(403, { error: "Financial report permission required." });
      }
    }
  }

  const secureDelivery =
    Boolean(rec.cloudinary_public_id) &&
    ["private", "authenticated"].includes(String(rec.cloudinary_delivery_type ?? ""));
  const requiresSecureDelivery =
    table === "study_materials" ||
    table === "exco_reports" ||
    (table === "file_records" && rec.visibility !== "public");

  if (table !== "exco_reports" && rec.cloudinary_public_id && rec.upload_status !== "uploaded") {
    return reply(409, { error: "The file upload is not marked complete." });
  }
  if (requiresSecureDelivery && !secureDelivery) {
    if (rec.file_url && table === "exco_reports") {
      return reply(200, { url: rec.file_url, expires_at: null, filename: rec.file_name });
    }
    return reply(409, { error: "This restricted file has not been migrated to authenticated Cloudinary delivery. Contact an administrator." });
  }
  if (!secureDelivery) {
    return reply(200, { url: rec.file_url, expires_at: null, filename: rec.file_name });
  }

  const cloud = Deno.env.get("CLOUDINARY_CLOUD_NAME") ?? "";
  const apiKey = Deno.env.get("CLOUDINARY_API_KEY") ?? "";
  const secret = Deno.env.get("CLOUDINARY_API_SECRET") ?? "";
  if (!cloud || !apiKey || !secret) {
    return reply(503, { error: "Private Cloudinary downloads need the project signing secrets configured." });
  }

  const publicId = String(rec.cloudinary_public_id);
  if (!publicId.startsWith("fcn-unimaid/") || publicId.includes("..")) {
    return reply(400, { error: "Invalid asset reference." });
  }
  const resource = String(rec.cloudinary_resource_type ?? "raw");
  if (!["image", "video", "raw"].includes(resource)) {
    return reply(400, { error: "Invalid media type." });
  }
  const ext = String(rec.file_name ?? "").match(/\.([a-z0-9]{1,12})$/i)?.[1]?.toLowerCase() ?? "pdf";
  const timestamp = Math.floor(Date.now() / 1000);
  const expires = timestamp + 300;
  const params: Record<string, string> = {
    attachment: "true",
    expires_at: String(expires),
    format: ext,
    public_id: publicId,
    timestamp: String(timestamp),
    type: String(rec.cloudinary_delivery_type),
  };
  const canonical = Object.keys(params)
    .sort()
    .map((k) => k + "=" + params[k])
    .join("&");
  const signature = await sha1(canonical + secret);
  const query = new URLSearchParams({ ...params, api_key: apiKey, signature });
  const download = "https://api.cloudinary.com/v1_1/" + cloud + "/" + resource + "/download?" + query.toString();
  return reply(200, { url: download, expires_at: expires, filename: rec.file_name });
});
