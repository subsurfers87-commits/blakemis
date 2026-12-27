import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { HouseTotalDto, IsoDate } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { houseTotals } from "@/lib/house-points.server";

export const Route = createFileRoute("/api/public/dashboard")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getDashboard",
        summary: "The school at a glance on one date: counts, attendance marks and the house table.",
        input: z.object({ date: IsoDate }),
        output: z.object({
          pupilsOnRoll: z.number(),
          classes: z.number(),
          detentionsToday: z.number(),
          marksToday: z.number(),
          presentToday: z.number(),
          houses: z.array(HouseTotalDto),
        }),
        handler: async ({ input, supabase }) => {
          const [pupils, classes, detentions, marks, present, houses] = await Promise.all([
            supabase.from("students").select("id", { count: "exact", head: true }),
            supabase.from("classes").select("id", { count: "exact", head: true }),
            supabase.from("detentions").select("id", { count: "exact", head: true }).eq("scheduled_date", input.date),
            supabase.from("attendance_records").select("id", { count: "exact", head: true }).eq("date", input.date),
            supabase
              .from("attendance_records")
              .select("id", { count: "exact", head: true })
              .eq("date", input.date)
              .in("mark_code", ["/", "\\", "L"]),
            houseTotals(supabase),
          ]);
          for (const r of [pupils, classes, detentions, marks, present]) if (r.error) throw r.error;
          return {
            pupilsOnRoll: pupils.count ?? 0,
            classes: classes.count ?? 0,
            detentionsToday: detentions.count ?? 0,
            marksToday: marks.count ?? 0,
            presentToday: present.count ?? 0,
            houses,
          };
        },
      }),
    ),
  },
});
