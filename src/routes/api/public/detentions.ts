import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DetentionDto, IsoDate } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { DETENTION_COLUMNS, toDetention, type DetentionRow } from "@/lib/detentions.server";

export const Route = createFileRoute("/api/public/detentions")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listDetentions",
        summary: "After-school detentions the caller may see, for one day or one pupil, newest first.",
        input: z.object({ date: IsoDate.optional(), pupilId: z.uuid().optional() }),
        output: z.object({ detentions: z.array(DetentionDto) }),
        handler: async ({ input, supabase }) => {
          let query = supabase.from("detentions").select(DETENTION_COLUMNS);
          if (input.date) query = query.eq("scheduled_date", input.date);
          if (input.pupilId) query = query.eq("student_id", input.pupilId);
          const found = await query.order("scheduled_date", { ascending: false }).order("id").limit(300);
          if (found.error) throw found.error;
          const detentions = (found.data ?? []).map((d) => toDetention(d as DetentionRow));
          detentions.sort((a, b) => b.date.localeCompare(a.date) || a.pupilName.localeCompare(b.pupilName));
          return { detentions };
        },
      }),
      apiPost({
        name: "issueDetention",
        summary: "Puts one pupil in an after-school detention on a day. Staff only.",
        input: z.object({ pupilId: z.uuid(), date: IsoDate, reason: z.string().trim().max(200).optional() }),
        output: DetentionDto,
        handler: async ({ input, supabase, userId }) => {
          const saved = await supabase
            .from("detentions")
            .insert({
              student_id: input.pupilId,
              detention_type: "After School",
              scheduled_date: input.date,
              reason: input.reason || null,
              created_by: userId,
            })
            .select(DETENTION_COLUMNS)
            .single();
          if (saved.error) throw saved.error;
          return toDetention(saved.data as DetentionRow);
        },
      }),
    ),
  },
});
