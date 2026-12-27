import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { PupilMatchDto } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/pupil-search")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchPupils",
        summary: "Up to 20 pupils the caller may see whose name matches the words typed.",
        input: z.object({ query: z.string().trim().min(1).max(60) }),
        output: z.object({ pupils: z.array(PupilMatchDto) }),
        handler: async ({ input, supabase }) => {
          // Letters, hyphens and apostrophes only, so the words are safe inside a filter.
          const words = input.query
            .split(/\s+/)
            .map((w) => w.replace(/[^\p{L}'-]/gu, ""))
            .filter(Boolean)
            .slice(0, 3);
          if (!words.length) return { pupils: [] };

          let query = supabase.from("students").select("id, first_name, last_name, year_group");
          for (const word of words) query = query.or(`first_name.ilike.%${word}%,last_name.ilike.%${word}%`);
          const found = await query.order("last_name").order("first_name").order("id").limit(20);
          if (found.error) throw found.error;
          return {
            pupils: (found.data ?? []).map((p) => ({
              id: p.id,
              firstName: p.first_name,
              lastName: p.last_name,
              yearGroup: p.year_group,
            })),
          };
        },
      }),
    ),
  },
});
