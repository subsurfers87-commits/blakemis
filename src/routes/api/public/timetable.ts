import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TimetableSlotDto } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers } from "@/lib/api-route";

const Slot = TimetableSlotDto.extend({ classId: z.uuid() });

export const Route = createFileRoute("/api/public/timetable")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyTimetable",
        summary: "The weekly lessons of the classes the caller teaches.",
        output: z.object({ slots: z.array(Slot) }),
        handler: async ({ supabase, userId }) => {
          const slots = await supabase
            .from("timetable_slots")
            .select("id, class_id, day_of_week, period_num, room, classes!inner(class_code, subject, room_num, teacher_id)")
            .eq("classes.teacher_id", userId)
            .order("day_of_week")
            .order("period_num")
            .order("id");
          if (slots.error) throw slots.error;
          return {
            slots: (slots.data ?? []).map((s) => ({
              id: s.id,
              classId: s.class_id,
              dayOfWeek: s.day_of_week,
              period: s.period_num,
              classCode: s.classes.class_code,
              subject: s.classes.subject,
              room: s.room ?? s.classes.room_num,
            })),
          };
        },
      }),
    ),
  },
});
