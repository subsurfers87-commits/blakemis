import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TimetableSlotDto } from "@/lib/api-schemas/school";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/classes/$classId/timetable")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClassTimetable",
        summary: "One class's weekly lessons, for a caller who may see the class.",
        input: z.object({ classId: z.uuid() }),
        output: z.object({ classCode: z.string(), subject: z.string(), slots: z.array(TimetableSlotDto) }),
        handler: async ({ input, supabase }) => {
          const [found, slots] = await Promise.all([
            supabase.from("classes").select("id, class_code, subject, room_num").eq("id", input.classId).maybeSingle(),
            supabase
              .from("timetable_slots")
              .select("id, day_of_week, period_num, room")
              .eq("class_id", input.classId)
              .order("day_of_week")
              .order("period_num")
              .order("id"),
          ]);
          if (found.error) throw found.error;
          if (slots.error) throw slots.error;
          const group = found.data;
          if (!group) throw apiError(404, "Class not found");
          return {
            classCode: group.class_code,
            subject: group.subject,
            slots: (slots.data ?? []).map((s) => ({
              id: s.id,
              dayOfWeek: s.day_of_week,
              period: s.period_num,
              classCode: group.class_code,
              subject: group.subject,
              room: s.room ?? group.room_num,
            })),
          };
        },
      }),
    ),
  },
});
