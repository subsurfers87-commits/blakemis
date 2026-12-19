import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

const Child = z.object({ id: z.uuid(), firstName: z.string(), lastName: z.string(), yearGroup: z.string().nullable() });

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        summary: "Who is signed in, what they may do, and the pupils linked to them.",
        output: z.object({
          fullName: z.string(),
          isStaff: z.boolean(),
          isAdmin: z.boolean(),
          pupilId: z.uuid().nullable(),
          children: z.array(Child),
        }),
        handler: async ({ supabase, userId }) => {
          const [roles, profile, own, kids] = await Promise.all([
            supabase.from("user_roles").select("role").eq("user_id", userId),
            supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
            supabase.from("students").select("id").eq("user_id", userId).maybeSingle(),
            supabase
              .from("students")
              .select("id, first_name, last_name, year_group")
              .eq("parent_user_id", userId)
              .order("last_name"),
          ]);
          if (roles.error) throw roles.error;
          if (kids.error) throw kids.error;
          const names = (roles.data ?? []).map((r) => r.role as string);
          return {
            fullName: profile.data?.full_name ?? "",
            isStaff: names.includes("admin") || names.includes("teacher"),
            isAdmin: names.includes("admin"),
            pupilId: own.data?.id ?? null,
            children: (kids.data ?? []).map((k) => ({
              id: k.id,
              firstName: k.first_name,
              lastName: k.last_name,
              yearGroup: k.year_group,
            })),
          };
        },
      }),
    ),
  },
});
