import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loginBase, simplePassword } from "@/lib/loginFormat";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
type PupilRow = { id: string; first_name: string; last_name: string; user_id: string | null };

/** Keeps a staff-viewable copy of the pupil's login so it can be looked up again later. */
async function saveLogin(admin: Admin, studentId: string, username: string, password: string) {
  await admin
    .from("pupil_logins")
    .upsert({ student_id: studentId, username, password, updated_at: new Date().toISOString() });
}

async function resetOne(admin: Admin, s: PupilRow) {
  if (!s.user_id) throw new Error("This pupil has no login");
  const password = simplePassword();
  const { data: u, error } = await admin.auth.admin.updateUserById(s.user_id, { password });
  if (error || !u.user) throw new Error(error?.message ?? "Could not reset");
  const email = u.user.email ?? "";
  const username = email.endsWith("@pupil.blakemis.local")
    ? ((u.user.user_metadata?.["pupil_username"] as string | undefined) ?? email.split("@")[0] ?? "")
    : email;
  await saveLogin(admin, s.id, username, password);
  return { username, password };
}

/** Creates a login like "elijahd" / "octopus27"; adds 2, 3… when the username is taken. */
async function makePupilLogin(admin: Admin, student: PupilRow) {
  const base = loginBase(student.first_name, student.last_name);
  const password = simplePassword();
  for (let n = 1; n < 50; n++) {
    const username = n === 1 ? base : `${base}${n}`;
    const { data: created, error } = await admin.auth.admin.createUser({
      email: `${username}@pupil.blakemis.local`,
      password,
      email_confirm: true,
      user_metadata: { full_name: `${student.first_name} ${student.last_name}`, pupil_username: username },
    });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes("already") || m.includes("exists")) continue;
      throw new Error(error.message);
    }
    if (!created.user) throw new Error("Could not create login");
    await admin.from("user_roles").delete().eq("user_id", created.user.id);
    const { error: roleError } = await admin.from("user_roles").insert({ user_id: created.user.id, role: "student" });
    const { error: linkError } = await admin.from("students").update({ user_id: created.user.id }).eq("id", student.id);
    if (roleError || linkError) {
      await admin.auth.admin.deleteUser(created.user.id);
      throw new Error(roleError?.message ?? linkError?.message ?? "Could not link login");
    }
    await saveLogin(admin, student.id, username, password);
    return { username, password };
  }
  throw new Error("Could not find a free username");
}

export const generatePupilLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can create pupil logins");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: student } = await supabaseAdmin
      .from("students").select("id, first_name, last_name, user_id").eq("id", data.studentId).maybeSingle();
    if (!student) throw new Error("Pupil not found");
    if (student.user_id) throw new Error("This pupil already has a login");
    return makePupilLogin(supabaseAdmin, student);
  });

/** Bulk: creates logins for up to 10 pupils per call (client sends batches). */
export const generatePupilLoginsBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentIds: z.array(z.string().uuid()).min(1).max(10) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can create pupil logins");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: students } = await supabaseAdmin
      .from("students").select("id, first_name, last_name, user_id").in("id", data.studentIds);
    const results: { studentId: string; name: string; username: string; password: string; error?: string }[] = [];
    for (const s of students ?? []) {
      if (s.user_id) continue;
      try {
        const r = await makePupilLogin(supabaseAdmin, s);
        results.push({ studentId: s.id, name: `${s.first_name} ${s.last_name}`, ...r });
      } catch (e) {
        results.push({ studentId: s.id, name: `${s.first_name} ${s.last_name}`, username: "", password: "", error: (e as Error).message });
      }
    }
    return results;
  });

export const createPupilLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        studentId: z.string().uuid(),
        email: z.string().trim().email().max(255),
        password: z.string().min(6).max(72),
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
    await saveLogin(supabaseAdmin, student.id, data.email, data.password);
    return { ok: true };
  });

export const resetPupilPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can reset pupil logins");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: student } = await supabaseAdmin
      .from("students").select("id, first_name, last_name, user_id").eq("id", data.studentId).maybeSingle();
    if (!student) throw new Error("Pupil not found");
    return resetOne(supabaseAdmin, student);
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
    await supabaseAdmin.from("pupil_logins").delete().eq("student_id", data.studentId);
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
        password: z.string().min(6).max(72),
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

async function requireAdmin(context: { supabase: any; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Only an Admin can do this");
}

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      fullName: z.string().trim().min(1).max(120),
      email: z.string().trim().toLowerCase().email().max(255),
      password: z.string().min(6).max(72),
      role: z.enum(["teacher", "admin"]),
      department: z.string().trim().max(120).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not create account");
    const uid = created.user.id;
    await supabaseAdmin.from("user_roles").delete().eq("user_id", uid);
    await supabaseAdmin.from("user_roles").insert({ user_id: uid, role: data.role });
    if (data.department) await supabaseAdmin.from("profiles").update({ department: data.department }).eq("id", uid);
    return { ok: true };
  });

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.userId === context.userId) throw new Error("You can't delete your own account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: linked } = await supabaseAdmin.from("students").select("id").eq("user_id", data.userId);
    const linkedIds = (linked ?? []).map((r) => r.id);
    if (linkedIds.length) await supabaseAdmin.from("pupil_logins").delete().in("student_id", linkedIds);
    await supabaseAdmin.from("students").update({ user_id: null }).eq("user_id", data.userId);
    await supabaseAdmin.from("students").update({ parent_user_id: null }).eq("parent_user_id", data.userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("profiles").delete().eq("id", data.userId);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Gives pupils who already have a login a fresh "octopus27"-style password so their details can be downloaded. */
export const resetPupilPasswordsBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentIds: z.array(z.string().uuid()).min(1).max(10) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only staff can reset pupil logins");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: students } = await supabaseAdmin
      .from("students").select("id, first_name, last_name, user_id").in("id", data.studentIds);
    const results: { studentId: string; name: string; username: string; password: string; error?: string }[] = [];
    for (const s of students ?? []) {
      const name = `${s.first_name} ${s.last_name}`;
      if (!s.user_id) continue;
      try {
        results.push({ studentId: s.id, name, ...(await resetOne(supabaseAdmin, s)) });
      } catch (e) {
        results.push({ studentId: s.id, name, username: "", password: "", error: (e as Error).message });
      }
    }
    return results;
  });
