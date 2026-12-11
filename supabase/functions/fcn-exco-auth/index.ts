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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "POST required" });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    return reply(503, { error: "Authentication service is not configured." });
  }

  let body: {
    action?: string;
    identifier?: string;
    password?: string;
    mode?: "member" | "exco";
    target_user_id?: string;
    exco_office?: string;
    exco_username?: string;
    exco_approved?: boolean;
    exco_permissions?: string[];
    role?: string;
    new_password?: string;
    display_name?: string;
    registration_number?: string;
    phone?: string;
    email?: string;
  };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Invalid request payload." });
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Login with registered name, registration number, or email + individual password
  if (body.action === "login") {
    const rawId = (body.identifier ?? "").trim();
    const password = body.password ?? "";
    const mode = body.mode ?? "member";
    if (!rawId || !password) {
      return reply(400, { error: "Enter your registered name and password." });
    }

    let profile: {
      id: string;
      display_name: string;
      registration_number: string;
      role: string;
      account_status: string;
      exco_approved?: boolean;
      exco_office?: string | null;
      exco_permissions?: string[] | null;
    } | null = null;

    if (mode === "exco") {
      // EXCOs log in with their registered full name or exco_username (not ID numbers)
      if (/^\d{2}\/01\/06\/\d{4}$/i.test(rawId)) {
        return reply(400, {
          error: "EXCO login requires your registered full name or executive username, not your student ID number.",
        });
      }
      const { data: matches } = await admin
        .from("profiles")
        .select("id, display_name, registration_number, role, account_status, exco_approved, exco_office, exco_permissions")
        .or(`exco_username.ilike.${rawId},display_name.ilike.${rawId}`)
        .limit(5);
      if (matches && matches.length === 1) {
        profile = matches[0];
      } else if (matches && matches.length > 1) {
        profile = matches.find((m) => m.role !== "student") ?? matches[0];
      }
    } else {
      // Members can log in with registered name, registration number, or email
      if (/^\d{2}\/01\/06\/\d{4}$/i.test(rawId)) {
        const reg = rawId.toUpperCase();
        const { data } = await admin
          .from("profiles")
          .select("id, display_name, registration_number, role, account_status")
          .eq("registration_number", reg)
          .maybeSingle();
        profile = data;
      } else if (rawId.includes("@")) {
        const { data } = await admin
          .from("profiles")
          .select("id, display_name, registration_number, role, account_status")
          .ilike("email", rawId)
          .maybeSingle();
        profile = data;
      } else {
        const { data: matches } = await admin
          .from("profiles")
          .select("id, display_name, registration_number, role, account_status")
          .ilike("display_name", rawId)
          .limit(2);
        if (matches && matches.length === 1) {
          profile = matches[0];
        } else if (matches && matches.length > 1) {
          return reply(409, {
            error: "Multiple members share that name. Please sign in with your registration number (NN/01/06/NNNN).",
          });
        }
      }
    }

    if (!profile) {
      return reply(401, { error: "Invalid credentials or account not found." });
    }
    if (profile.account_status !== "active") {
      return reply(403, { error: "This account is currently suspended. Contact the central administrator." });
    }
    if (mode === "exco") {
      const isAuthorizedExco =
        ["admin", "super_admin"].includes(profile.role) ||
        (profile.role === "executive" && profile.exco_approved !== false);
      if (!isAuthorizedExco) {
        return reply(403, {
          error: "Access denied. This account has not been approved for the EXCO Administration Portal.",
        });
      }
    }

    const { data: authUser, error: userErr } = await admin.auth.admin.getUserById(profile.id);
    if (userErr || !authUser.user?.email) {
      return reply(401, { error: "Authentication record unavailable." });
    }

    const anonClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: signedIn, error: signErr } = await anonClient.auth.signInWithPassword({
      email: authUser.user.email,
      password,
    });
    if (signErr || !signedIn.session) {
      return reply(401, { error: "Invalid name/username or password." });
    }

    return reply(200, {
      success: true,
      session: {
        access_token: signedIn.session.access_token,
        refresh_token: signedIn.session.refresh_token,
      },
      profile: {
        id: profile.id,
        display_name: profile.display_name,
        role: profile.role,
        exco_office: profile.exco_office ?? null,
        exco_permissions: profile.exco_permissions ?? [],
      },
    });
  }

  // Authenticated administrative actions below
  const authorization = req.headers.get("Authorization");
  if (!authorization) return reply(401, { error: "Administrator sign in required." });

  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerAuth, error: callerErr } = await callerClient.auth.getUser();
  if (callerErr || !callerAuth.user) return reply(401, { error: "Invalid session." });

  const { data: callerProfile } = await admin
    .from("profiles")
    .select("id, display_name, role, exco_approved, exco_permissions")
    .eq("id", callerAuth.user.id)
    .maybeSingle();

  const canManageAccounts =
    callerProfile &&
    (["admin", "super_admin"].includes(callerProfile.role) ||
      (callerProfile.role === "executive" &&
        callerProfile.exco_approved === true &&
        Array.isArray(callerProfile.exco_permissions) &&
        callerProfile.exco_permissions.includes("manage_executive_accounts")));

  if (!canManageAccounts) {
    return reply(403, { error: "Central administrator or executive account-management permission required." });
  }

  // 2. Update EXCO role, office, approval & granular permissions
  if (body.action === "update_exco_access" && body.target_user_id) {
    const allowedRoles = ["student", "executive", "admin", "super_admin"];
    const nextRole = allowedRoles.includes(body.role ?? "") ? body.role : undefined;
    const patch: Record<string, unknown> = {
      exco_approved: Boolean(body.exco_approved),
      exco_office: body.exco_office?.trim() || null,
      exco_username: body.exco_username?.trim() || null,
      exco_permissions: Array.isArray(body.exco_permissions) ? body.exco_permissions : [],
    };
    if (nextRole) patch.role = nextRole;

    const { error: updErr } = await admin.from("profiles").update(patch).eq("id", body.target_user_id);
    if (updErr) return reply(500, { error: updErr.message });

    await admin.from("audit_logs").insert({
      actor_id: callerProfile.id,
      actor_name: callerProfile.display_name,
      action: "updated_exco_access",
      target_type: "profile",
      target_id: body.target_user_id,
      details: patch,
    });
    return reply(200, { success: true, message: "Executive access and permissions updated." });
  }

  // 3. Reset an executive or member password (for central admin password recovery)
  if (body.action === "reset_password" && body.target_user_id && body.new_password) {
    if (body.new_password.length < 8) {
      return reply(400, { error: "New password must be at least 8 characters." });
    }
    const { error: pwErr } = await admin.auth.admin.updateUserById(body.target_user_id, {
      password: body.new_password,
    });
    if (pwErr) return reply(500, { error: pwErr.message });

    await admin.from("audit_logs").insert({
      actor_id: callerProfile.id,
      actor_name: callerProfile.display_name,
      action: "reset_account_password",
      target_type: "profile",
      target_id: body.target_user_id,
    });
    return reply(200, { success: true, message: "Account password has been reset." });
  }

  // 4. Create a new approved EXCO account directly
  if (body.action === "create_exco_account") {
    const name = (body.display_name ?? "").trim();
    const username = (body.exco_username ?? name).trim();
    const office = (body.exco_office ?? "").trim();
    const password = body.password ?? "";
    const reg = (body.registration_number ?? "").trim().toUpperCase() || `EX/${Math.floor(1000 + Math.random() * 9000)}`;
    if (name.length < 3 || !office || password.length < 8) {
      return reply(400, { error: "Provide full name, office title, and an 8+ character password." });
    }
    const authEmail = `${username.toLowerCase().replace(/[^a-z0-9]+/g, ".")}.${Date.now()}@exco.fcnunimaid.invalid`;
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: body.email?.trim() || authEmail,
      password,
      email_confirm: true,
      user_metadata: { display_name: name, exco_office: office },
    });
    if (createErr || !created.user) {
      return reply(400, { error: createErr?.message ?? "Could not create EXCO account." });
    }
    const { error: profErr } = await admin.from("profiles").insert({
      id: created.user.id,
      display_name: name,
      registration_number: reg,
      phone: body.phone?.trim() || null,
      email: body.email?.trim() || null,
      current_level: "500",
      browsing_level: "500",
      role: body.role && ["executive", "admin"].includes(body.role) ? body.role : "executive",
      exco_office: office,
      exco_username: username,
      exco_approved: true,
      exco_permissions: Array.isArray(body.exco_permissions) ? body.exco_permissions : ["view_reports", "upload_reports"],
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return reply(500, { error: profErr.message });
    }
    await admin.from("audit_logs").insert({
      actor_id: callerProfile.id,
      actor_name: callerProfile.display_name,
      action: "created_exco_account",
      target_type: "profile",
      target_id: created.user.id,
      details: { display_name: name, office },
    });
    return reply(201, { success: true, message: "Executive account created and approved." });
  }

  return reply(400, { error: "Unsupported action." });
});
