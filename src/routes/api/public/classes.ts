import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { SchoolClassDto } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/classes")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listClasses",
        summary: "Classes the caller may see, their own first.",
        output: z.object({ classes: z.array(SchoolClassDto) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("classes")
            .select("id, class_code, subject, room_num, year_group, teacher_id")
            .order("class_code")
            .order("id");
          if (error) throw error;
          const classes = (data ?? []).map((c) => ({
            id: c.id,
            code: c.class_code,
            subject: c.subject,
            room: c.room_num,
            yearGroup: c.year_group,
            mine: c.teacher_id === userId,
          }));
          classes.sort(
            (a, b) => Number(b.mine) - Number(a.mine) || a.code.localeCompare(b.code, undefined, { numeric: true }),
          );
          return { classes };
        },
      }),
    ),
  },
});
