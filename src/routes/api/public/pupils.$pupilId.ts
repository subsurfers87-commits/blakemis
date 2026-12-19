import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { PupilSummaryDto } from "@/lib/api-schemas/school";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/pupils/$pupilId")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getPupilSummary",
        summary: "A pupil's positives, attendance, detentions to sit and weekly timetable.",
        input: z.object({ pupilId: z.uuid() }),
        output: PupilSummaryDto,
        handler: async ({ input, supabase }) => {
          const pupil = await supabase
            .from("students")
            .select("id, first_name, last_name, year_group, house")
            .eq("id", input.pupilId)
            .maybeSingle();
          if (pupil.error) throw pupil.error;
          if (!pupil.data) throw apiError(404, "Pupil not found");

          const present = ["/", "\\", "L"];
          const [points, marked, attended, detentions, enrolments] = await Promise.all([
            supabase.from("behaviour_events").select("points").eq("student_id", input.pupilId).gt("points", 0).limit(1000),
            supabase.from("attendance_records").select("id", { count: "exact", head: true }).eq("student_id", input.pupilId),
            supabase
              .from("attendance_records")
              .select("id", { count: "exact", head: true })
              .eq("student_id", input.pupilId)
              .in("mark_code", present),
            supabase
              .from("detentions")
              .select("id, scheduled_date, reason")
              .eq("student_id", input.pupilId)
              .in("status", ["Pending", "Rescheduled"])
              .order("scheduled_date"),
            supabase.from("class_enrolments").select("class_id").eq("student_id", input.pupilId),
          ]);
          if (points.error) throw points.error;
          if (detentions.error) throw detentions.error;
          if (enrolments.error) throw enrolments.error;

          const classIds = (enrolments.data ?? []).map((e) => e.class_id);
          const slots = classIds.length
            ? await supabase
                .from("timetable_slots")
                .select("id, day_of_week, period_num, room, classes(class_code, subject, room_num)")
                .in("class_id", classIds)
                .order("day_of_week")
                .order("period_num")
            : { data: [], error: null };
          if (slots.error) throw slots.error;

          const total = marked.count ?? 0;
          return {
            id: pupil.data.id,
            firstName: pupil.data.first_name,
            lastName: pupil.data.last_name,
            yearGroup: pupil.data.year_group,
            house: pupil.data.house,
            positivePoints: (points.data ?? []).reduce((sum, r) => sum + r.points, 0),
            attendancePercent: total ? Math.round(((attended.count ?? 0) / total) * 1000) / 10 : null,
            sessionsMarked: total,
            pendingDetentions: (detentions.data ?? []).map((d) => ({ id: d.id, date: d.scheduled_date, reason: d.reason })),
            timetable: (slots.data ?? []).map((s) => ({
              id: s.id,
              dayOfWeek: s.day_of_week,
              period: s.period_num,
              classCode: s.classes?.class_code ?? "",
              subject: s.classes?.subject ?? "",
              room: s.room ?? s.classes?.room_num ?? null,
            })),
          };
        },
      }),
    ),
  },
});
