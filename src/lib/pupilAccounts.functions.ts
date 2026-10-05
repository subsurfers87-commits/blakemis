import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const FRIENDLY_WORDS = [
  "badger",
  "birch",
  "comet",
  "falcon",
  "maple",
  "otter",
  "robin",
  "silver",
] as const;

function randomInt(max: number) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return (values[0] ?? 0) % max;
}

function loginBase(firstName: string, lastName: string) {
  return `${firstName}${lastName.slice(0, 1)}`.toLowerCase().replace(/[^a-z0-9]/g, "") || "pupil";
}

export const generatePupilLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can create pupil logins");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: student, error: studentError } = await supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, user_id")
      .eq("id", data.studentId)
      .maybeSingle();
    if (studentError || !student) throw new Error("Pupil not found");
    if (student.user_id) throw new Error("This pupil already has a login");

    const password = `${FRIENDLY_WORDS[randomInt(FRIENDLY_WORDS.length)]}-${randomInt(90) + 10}-${FRIENDLY_WORDS[randomInt(FRIENDLY_WORDS.length)]}`;
    for (let attempt = 0; attempt < 8; attempt++) {
      const username = `${loginBase(student.first_name, student.last_name)}${FRIENDLY_WORDS[randomInt(FRIENDLY_WORDS.length)]}${randomInt(90) + 10}`;
      const email = `${username}@pupil.blakemis.local`;
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: `${student.first_name} ${student.last_name}`, pupil_username: username },
      });
      if (error) {
        if (error.message.toLowerCase().includes("already")) continue;
        throw new Error(error.message);
      }
      if (!created.user) throw new Error("Could not create login");
      await supabaseAdmin.from("user_roles").delete().eq("user_id", created.user.id);
      const { error: roleError } = await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: created.user.id, role: "student" });
      const { error: linkError } = await supabaseAdmin
        .from("students")
        .update({ user_id: created.user.id })
        .eq("id", student.id);
      if (roleError || linkError) {
        await supabaseAdmin.auth.admin.deleteUser(created.user.id);
        throw new Error(roleError?.message ?? linkError?.message ?? "Could not link login");
      }
      return { username, password };
    }
    throw new Error("Could not generate a unique pupil login. Please try again.");
  });

export const createPupilLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        studentId: z.string().uuid(),
        email: z.string().trim().email().max(255),
        password: z.string().min(8).max(72),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can create pupil logins");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: student, error: sErr } = await supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, user_id")
      .eq("id", data.studentId)
      .maybeSingle();
    if (sErr || !student) throw new Error("Pupil not found");
    if (student.user_id) throw new Error("This pupil already has a login");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: `${student.first_name} ${student.last_name}` },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not create login");
    const uid = created.user.id;

    // Replace any default role with student only
    await supabaseAdmin.from("user_roles").delete().eq("user_id", uid);
    await supabaseAdmin.from("user_roles").insert({ user_id: uid, role: "student" });
    await supabaseAdmin.from("students").update({ user_id: uid }).eq("id", student.id);
    return { ok: true };
  });

export const removePupilLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can remove pupil logins");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: student } = await supabaseAdmin
      .from("students").select("user_id").eq("id", data.studentId).maybeSingle();
    if (!student?.user_id) return { ok: true };
    await supabaseAdmin.from("students").update({ user_id: null }).eq("id", data.studentId);
    await supabaseAdmin.auth.admin.deleteUser(student.user_id);
    return { ok: true };
  });

export const createParentLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        studentId: z.string().uuid(),
        email: z.string().trim().toLowerCase().email().max(255),
        fullName: z.string().trim().min(1).max(120),
        password: z.string().min(8).max(72),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can create parent logins");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: student } = await supabaseAdmin
      .from("students").select("id").eq("id", data.studentId).maybeSingle();
    if (!student) throw new Error("Pupil not found");

    // Reuse an existing parent account (siblings) when the email is already known
    const { data: existing } = await supabaseAdmin
      .from("profiles").select("id").ilike("email", data.email).maybeSingle();
    let uid = existing?.id ?? null;
    if (uid) {
      const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", uid);
      if (!(roles ?? []).some((r) => r.role === "parent"))
        throw new Error("That email belongs to a non-parent account");
    } else {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password,
        email_confirm: true,
        user_metadata: { full_name: data.fullName },
      });
      if (error || !created.user) throw new Error(error?.message ?? "Could not create login");
      uid = created.user.id;
      await supabaseAdmin.from("user_roles").delete().eq("user_id", uid);
      await supabaseAdmin.from("user_roles").insert({ user_id: uid, role: "parent" });
    }
    await supabaseAdmin.from("students").update({ parent_user_id: uid }).eq("id", data.studentId);
    return { ok: true, reused: !!existing };
  });

export const unlinkParent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can unlink parents");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("students").update({ parent_user_id: null }).eq("id", data.studentId);
    return { ok: true };
  });
