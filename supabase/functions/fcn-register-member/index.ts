import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { error: "POST required" });
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return reply(503, { error: "Registration service is not configured." });

  let body: {
    registration_number?: string;
    display_name?: string;
    phone?: string;
    email?: string;
    department?: string;
    current_level?: string;
    membership_status?: string;
    graduation_session?: string;
    workplace_or_specialty?: string;
    password?: string;
  };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Invalid request." });
  }

  const membershipStatus = ["active_member", "alumni", "visitor"].includes(body.membership_status ?? "")
    ? (body.membership_status as "active_member" | "alumni" | "visitor")
    : "active_member";
  const rawReg = (body.registration_number ?? "").trim().toUpperCase();
  const registration =
    rawReg ||
    (membershipStatus === "alumni"
      ? `ALUM/${new Date().getFullYear().toString().slice(-2)}/${Math.floor(1000 + Math.random() * 9000)}`
      : "");
  const name = (body.display_name ?? "").trim();
  const phone = (body.phone ?? "").trim();
  const email = (body.email ?? "").trim();
  const department = (body.department ?? "Nursing Science").trim() || "Nursing Science";
  const level = (body.current_level ?? (membershipStatus === "alumni" ? "500" : "100")).trim();
  const password = body.password ?? "";

  if (membershipStatus === "active_member" && !/^\d{2}\/01\/06\/\d{4}$/.test(registration)) {
    return reply(400, { error: "Registration number must follow NN/01/06/NNNN." });
  }
  if (name.length < 3 || name.length > 100) return reply(400, { error: "Enter your full name." });
  if (phone.length < 7 || phone.length > 20) return reply(400, { error: "Enter a valid phone number." });
  if (!["100", "200", "300", "400", "500"].includes(level)) {
    return reply(400, { error: "Choose a valid nursing level." });
  }
  if (password.length < 8) return reply(400, { error: "Password must be at least 8 characters." });

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: exists, error: checkError } = await admin
    .from("profiles")
    .select("id")
    .eq("registration_number", registration)
    .maybeSingle();
  if (checkError) return reply(500, { error: "Could not validate registration. Try again." });
  if (exists) return reply(409, { error: "This registration number is already registered." });

  const localEmail =
    email && email.includes("@")
      ? email
      : registration.replaceAll("/", "-") + "@members.fcnunimaid.invalid";

  const { data: user, error: userError } = await admin.auth.admin.createUser({
    email: localEmail,
    password,
    email_confirm: true,
    user_metadata: { registration_number: registration, display_name: name },
  });
  if (userError || !user.user) {
    return reply(400, { error: userError?.message ?? "Account could not be created." });
  }

  const profileInsert: Record<string, unknown> = {
    id: user.user.id,
    registration_number: registration,
    display_name: name,
    phone,
    email: email || null,
    department,
    current_level: level,
    browsing_level: level,
    membership_status: membershipStatus,
    graduation_session: body.graduation_session?.trim() || null,
    workplace_or_specialty: body.workplace_or_specialty?.trim() || null,
    role: "student",
  };

  let { error: profileError } = await admin.from("profiles").insert(profileInsert);
  if (profileError && /column/i.test(profileError.message)) {
    // Graceful fallback if extended institutional columns haven't been migrated yet
    ({ error: profileError } = await admin.from("profiles").insert({
      id: user.user.id,
      registration_number: registration,
      display_name: name,
      phone,
      current_level: level,
      browsing_level: level,
      role: "student",
    }));
  }

  if (profileError) {
    await admin.auth.admin.deleteUser(user.user.id);
    return reply(500, { error: "Member profile could not be created. Registration was rolled back." });
  }

  return reply(201, {
    success: true,
    message: "Account created. You can now sign in with your registered name or registration number and password.",
  });
});
