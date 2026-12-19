import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { IsoDate, LessonDto } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/lessons")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listLessons",
        summary: "The caller's own timetabled lessons on one date, and whether each register is submitted.",
        input: z.object({ date: IsoDate }),
        output: z.object({ lessons: z.array(LessonDto) }),
        handler: async ({ input, supabase, userId }) => {
          // Timetable days run 1 (Monday) to 5 (Friday).
          const day = new Date(`${input.date}T00:00:00Z`).getUTCDay();
          if (day < 1 || day > 5) return { lessons: [] };

          const slots = await supabase
            .from("timetable_slots")
            .select("id, class_id, period_num, room, classes!inner(class_code, subject, room_num, teacher_id)")
            .eq("day_of_week", day)
            .eq("classes.teacher_id", userId)
            .order("period_num")
            .order("id");
          if (slots.error) throw slots.error;
          const rows = slots.data ?? [];
          if (!rows.length) return { lessons: [] };

          const submissions = await supabase
            .from("register_submissions")
            .select("class_id, period")
            .eq("date", input.date)
            .in("class_id", [...new Set(rows.map((r) => r.class_id))]);
          if (submissions.error) throw submissions.error;
          const done = new Set((submissions.data ?? []).map((s) => `${s.class_id}:${s.period}`));

          return {
            lessons: rows.map((r) => ({
              id: r.id,
              classId: r.class_id,
              classCode: r.classes.class_code,
              subject: r.classes.subject,
              room: r.room ?? r.classes.room_num,
              period: r.period_num,
              submitted: done.has(`${r.class_id}:${r.period_num}`),
            })),
          };
        },
      }),
    ),
  },
});
