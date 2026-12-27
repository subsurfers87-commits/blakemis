import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DetentionDto, DetentionStatus } from "@/lib/api-schemas/school";
import { apiHandlers, apiPatch } from "@/lib/api-route";
import { DETENTION_COLUMNS, toDetention, type DetentionRow } from "@/lib/detentions.server";

export const Route = createFileRoute("/api/public/detentions/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "setDetentionStatus",
        summary: "Records whether a pupil attended a detention. Staff only.",
        input: z.object({ id: z.uuid(), status: DetentionStatus }),
        output: DetentionDto,
        handler: async ({ input, supabase }) => {
          const saved = await supabase
            .from("detentions")
            .update({ status: input.status })
            .eq("id", input.id)
            .select(DETENTION_COLUMNS)
            .single();
          if (saved.error) throw saved.error;
          return toDetention(saved.data as DetentionRow);
        },
      }),
    ),
  },
});
