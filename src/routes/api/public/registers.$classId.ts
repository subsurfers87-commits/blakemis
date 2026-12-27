import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { IsoDate, RegisterPupilDto } from "@/lib/api-schemas/school";
import { apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";

const Period = z.number().int().min(1).max(7);
const MarkCode = z.enum(["/", "\\", "L", "N", "I", "M", "C", "E"]);

export const Route = createFileRoute("/api/public/registers/$classId")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getRegister",
        summary: "One class's register for one lesson: pupils, their marks and whether it is locked.",
        input: z.object({ classId: z.uuid(), date: IsoDate, period: Period }),
        output: z.object({
          classCode: z.string(),
          subject: z.string(),
          room: z.string().nullable(),
          teacherName: z.string().nullable().optional(),
          submitted: z.boolean(),
          pupils: z.array(RegisterPupilDto),
        }),
        handler: async ({ input, supabase }) => {
          const cls = await supabase
            .from("classes")
            .select("class_code, subject, room_num, teacher_id")
            .eq("id", input.classId)
            .maybeSingle();
          if (cls.error) throw cls.error;
          if (!cls.data) throw apiError(404, "Class not found");

          const teacher = cls.data.teacher_id
            ? await supabase.from("profiles").select("full_name").eq("id", cls.data.teacher_id).maybeSingle()
            : null;

          const roster = await supabase
            .from("class_enrolments")
            .select("students(id, first_name, last_name, medical_notes)")
            .eq("class_id", input.classId);
          if (roster.error) throw roster.error;
          const pupils = (roster.data ?? [])
            .map((r) => r.students)
            .filter((s): s is NonNullable<typeof s> => !!s);
          const ids = pupils.map((p) => p.id);

          const [marks, submission, detentions, codes] = await Promise.all([
            supabase
              .from("attendance_records")
              .select("student_id, mark_code, late_minutes")
              .eq("class_id", input.classId)
              .eq("date", input.date)
              .eq("period", input.period),
            supabase
              .from("register_submissions")
              .select("id")
              .eq("class_id", input.classId)
              .eq("date", input.date)
              .eq("period", input.period)
              .maybeSingle(),
            ids.length
              ? supabase
                  .from("detentions")
                  .select("student_id")
                  .in("student_id", ids)
                  .in("status", ["Pending", "Rescheduled"])
              : Promise.resolve({ data: [], error: null }),
            ids.length
              ? supabase
                  .from("student_code_assignments")
                  .select("student_id, student_codes(code, label)")
                  .in("student_id", ids)
              : Promise.resolve({ data: [], error: null }),
          ]);
          if (marks.error) throw marks.error;
          if (detentions.error) throw detentions.error;
          if (codes.error) throw codes.error;

          const markBy = new Map((marks.data ?? []).map((m) => [m.student_id, m]));
          const inDetention = new Set((detentions.data ?? []).map((d) => d.student_id));
          const codesBy = new Map<string, { code: string; label: string }[]>();
          for (const row of codes.data ?? []) {
            const c = row.student_codes;
            if (!c) continue;
            const list = codesBy.get(row.student_id) ?? [];
            list.push({ code: c.code, label: c.label });
            codesBy.set(row.student_id, list);
          }

          return {
            classCode: cls.data.class_code,
            subject: cls.data.subject,
            room: cls.data.room_num,
            teacherName: teacher?.data?.full_name ?? null,
            submitted: !!submission.data,
            pupils: pupils
              .sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name))
              .map((p) => ({
                id: p.id,
                firstName: p.first_name,
                lastName: p.last_name,
                mark: markBy.get(p.id)?.mark_code ?? null,
                lateMinutes: markBy.get(p.id)?.late_minutes ?? 0,
                hasDetention: inDetention.has(p.id),
                medicalNotes: p.medical_notes,
                codes: codesBy.get(p.id) ?? [],
              })),
          };
        },
      }),
      apiPut({
        name: "saveRegister",
        summary: "Saves one lesson's marks and submits it, which locks it until an admin unsubmits.",
        input: z.object({
          classId: z.uuid(),
          date: IsoDate,
          period: Period,
          marks: z
            .array(
              z.object({ pupilId: z.uuid(), mark: MarkCode, lateMinutes: z.number().int().min(0).max(600).optional() }),
            )
            .min(1)
            .max(200),
        }),
        output: z.object({ saved: z.number(), submitted: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const existing = await supabase
            .from("register_submissions")
            .select("id")
            .eq("class_id", input.classId)
            .eq("date", input.date)
            .eq("period", input.period)
            .maybeSingle();
          if (existing.error) throw existing.error;
          if (existing.data) throw apiError(409, "This register has already been submitted");

          const rows = input.marks.map((m) => ({
            student_id: m.pupilId,
            class_id: input.classId,
            date: input.date,
            period: input.period,
            mark_code: m.mark,
            late_minutes: m.mark === "L" ? (m.lateMinutes ?? 5) : 0,
            recorded_by: userId,
          }));
          const saved = await supabase.from("attendance_records").upsert(rows, { onConflict: "student_id,date,period" });
          if (saved.error) throw saved.error;

          const submitted = await supabase
            .from("register_submissions")
            .upsert(
              { class_id: input.classId, date: input.date, period: input.period, submitted_by: userId },
              { onConflict: "class_id,date,period", ignoreDuplicates: true },
            );
          if (submitted.error) throw submitted.error;
          return { saved: rows.length, submitted: true };
        },
      }),
    ),
  },
});
