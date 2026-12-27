import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPut } from "@/lib/api-route";

const Profile = z.object({
  fullName: z.string(),
  email: z.string().nullable(),
  department: z.string().nullable(),
  roles: z.array(z.string()),
});

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProfile",
        summary: "The caller's own name, department and roles.",
        output: Profile,
        handler: async ({ supabase, userId }) => {
          const [profile, roles] = await Promise.all([
            supabase.from("profiles").select("full_name, email, department").eq("id", userId).maybeSingle(),
            supabase.from("user_roles").select("role").eq("user_id", userId),
          ]);
          if (profile.error) throw profile.error;
          if (roles.error) throw roles.error;
          return {
            fullName: profile.data?.full_name ?? "",
            email: profile.data?.email ?? null,
            department: profile.data?.department ?? null,
            roles: (roles.data ?? []).map((r) => r.role as string),
          };
        },
      }),
      apiPut({
        name: "updateProfile",
        summary: "Changes the caller's own name and department.",
        input: z.object({ fullName: z.string().trim().min(1).max(100), department: z.string().trim().max(100).optional() }),
        output: z.object({ fullName: z.string(), department: z.string().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const saved = await supabase
            .from("profiles")
            .update({ full_name: input.fullName, department: input.department || null })
            .eq("id", userId)
            .select("full_name, department")
            .single();
          if (saved.error) throw saved.error;
          return { fullName: saved.data.full_name, department: saved.data.department };
        },
      }),
    ),
  },
});
