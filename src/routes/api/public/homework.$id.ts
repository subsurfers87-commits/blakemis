import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { HomeworkDto, HomeworkPupilDto, HomeworkStatus } from "@/lib/api-schemas/school";
import { apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";

const asStatus = (value: string) => HomeworkStatus.safeParse(value).data ?? "Pending";

export const Route = createFileRoute("/api/public/homework/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getHomework",
        summary: "One piece of homework with the class's pupils and where each one is with it.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ homework: HomeworkDto, pupils: z.array(HomeworkPupilDto) }),
        handler: async ({ input, supabase }) => {
          const row = await supabase
            .from("homework_assignments")
            .select(
              "id, class_id, title, description, issue_date, due_date, duration_mins, max_marks, attachment_url, classes(class_code)",
            )
            .eq("id", input.id)
            .maybeSingle();
          if (row.error) throw row.error;
          if (!row.data) throw apiError(404, "Homework not found");

          const [roster, subs] = await Promise.all([
            supabase.from("class_enrolments").select("students(id, first_name, last_name)").eq("class_id", row.data.class_id),
            supabase
              .from("homework_submissions")
              .select("student_id, status, grade, feedback_notes")
              .eq("assignment_id", input.id),
          ]);
          if (roster.error) throw roster.error;
          if (subs.error) throw subs.error;
          const byPupil = new Map((subs.data ?? []).map((s) => [s.student_id, s]));

          const pupils = (roster.data ?? [])
            .map((r) => r.students)
            .filter((s): s is NonNullable<typeof s> => !!s)
            .sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name))
            .map((s) => {
              const sub = byPupil.get(s.id);
              return {
                pupilId: s.id,
                firstName: s.first_name,
                lastName: s.last_name,
                status: asStatus(sub?.status ?? "Pending"),
                grade: sub?.grade ?? null,
                feedback: sub?.feedback_notes ?? null,
              };
            });

          return {
            homework: {
              id: row.data.id,
              classId: row.data.class_id,
              classCode: row.data.classes?.class_code ?? "",
              title: row.data.title,
              description: row.data.description,
              issueDate: row.data.issue_date,
              dueDate: row.data.due_date,
              durationMins: row.data.duration_mins,
              maxMarks: row.data.max_marks,
              resourceUrl: row.data.attachment_url,
            },
            pupils,
          };
        },
      }),
      apiPut({
        name: "saveHomeworkProgress",
        summary: "Records one pupil's status, grade and feedback for a piece of homework. Staff only.",
        input: z.object({
          id: z.uuid(),
          pupilId: z.uuid(),
          status: z.enum(["Pending", "Submitted", "Late", "Graded"]),
          grade: z.number().min(0).max(1000).nullable(),
          feedback: z.string().trim().max(500).nullable(),
        }),
        output: HomeworkPupilDto.omit({ firstName: true, lastName: true }),
        handler: async ({ input, supabase }) => {
          const existing = await supabase
            .from("homework_submissions")
            .select("submission_date")
            .eq("assignment_id", input.id)
            .eq("student_id", input.pupilId)
            .maybeSingle();
          if (existing.error) throw existing.error;
          const now = new Date().toISOString();
          const saved = await supabase
            .from("homework_submissions")
            .upsert(
              {
                assignment_id: input.id,
                student_id: input.pupilId,
                status: input.status,
                grade: input.grade,
                feedback_notes: input.feedback || null,
                submission_date: input.status === "Pending" ? null : (existing.data?.submission_date ?? now),
                updated_at: now,
              },
              { onConflict: "assignment_id,student_id" },
            )
            .select("student_id, status, grade, feedback_notes")
            .single();
          if (saved.error) throw saved.error;
          return {
            pupilId: saved.data.student_id,
            status: asStatus(saved.data.status),
            grade: saved.data.grade,
            feedback: saved.data.feedback_notes,
          };
        },
      }),
    ),
  },
});
