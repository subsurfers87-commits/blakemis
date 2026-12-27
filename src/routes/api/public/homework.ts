import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { HomeworkDto, HomeworkStatus, IsoDate } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";

const COLUMNS =
  "id, class_id, title, description, issue_date, due_date, duration_mins, max_marks, attachment_url, classes(class_code)";

type Row = {
  id: string;
  class_id: string;
  title: string;
  description: string | null;
  issue_date: string;
  due_date: string;
  duration_mins: number | null;
  max_marks: number | null;
  attachment_url: string | null;
  classes: { class_code: string } | null;
};

const toHomework = (row: Row) => ({
  id: row.id,
  classId: row.class_id,
  classCode: row.classes?.class_code ?? "",
  title: row.title,
  description: row.description,
  issueDate: row.issue_date,
  dueDate: row.due_date,
  durationMins: row.duration_mins,
  maxMarks: row.max_marks,
  resourceUrl: row.attachment_url,
});

const Listed = HomeworkDto.extend({
  /** One pupil's own progress, when the list was asked for a pupil. */
  mine: z.object({ status: HomeworkStatus, grade: z.number().nullable(), feedback: z.string().nullable() }).optional(),
});

const asStatus = (value: string) => HomeworkStatus.safeParse(value).data ?? "Pending";

export const Route = createFileRoute("/api/public/homework")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listHomework",
        summary: "Homework the caller may see, soonest due first; with one pupil's progress when a pupil is named.",
        input: z.object({ pupilId: z.uuid().optional() }),
        output: z.object({ homework: z.array(Listed) }),
        handler: async ({ input, supabase }) => {
          let query = supabase.from("homework_assignments").select(COLUMNS);
          if (input.pupilId) {
            const enrolled = await supabase.from("class_enrolments").select("class_id").eq("student_id", input.pupilId);
            if (enrolled.error) throw enrolled.error;
            const classIds = (enrolled.data ?? []).map((e) => e.class_id);
            if (classIds.length === 0) return { homework: [] };
            query = query.in("class_id", classIds);
          }
          const rows = await query.order("due_date").order("id").limit(200);
          if (rows.error) throw rows.error;
          const list = (rows.data ?? []).map((r) => toHomework(r as Row));
          if (!input.pupilId || list.length === 0) return { homework: list };

          const subs = await supabase
            .from("homework_submissions")
            .select("assignment_id, status, grade, feedback_notes")
            .eq("student_id", input.pupilId)
            .in(
              "assignment_id",
              list.map((h) => h.id),
            );
          if (subs.error) throw subs.error;
          const byId = new Map((subs.data ?? []).map((s) => [s.assignment_id, s]));
          return {
            homework: list.map((h) => {
              const sub = byId.get(h.id);
              return {
                ...h,
                mine: {
                  status: asStatus(sub?.status ?? "Pending"),
                  grade: sub?.grade ?? null,
                  feedback: sub?.feedback_notes ?? null,
                },
              };
            }),
          };
        },
      }),
      apiPost({
        name: "createHomework",
        summary: "Sets homework for a class. Staff only.",
        input: z.object({
          classId: z.uuid(),
          title: z.string().trim().min(1).max(120),
          description: z.string().trim().max(2000).optional(),
          issueDate: IsoDate,
          dueDate: IsoDate,
          durationMins: z.number().int().min(5).max(600).optional(),
          maxMarks: z.number().int().min(1).max(1000).optional(),
          resourceUrl: z.url().max(500).optional(),
        }),
        output: HomeworkDto,
        handler: async ({ input, supabase, userId }) => {
          const saved = await supabase
            .from("homework_assignments")
            .insert({
              class_id: input.classId,
              teacher_id: userId,
              title: input.title,
              description: input.description || null,
              issue_date: input.issueDate,
              due_date: input.dueDate,
              duration_mins: input.durationMins ?? null,
              max_marks: input.maxMarks ?? null,
              attachment_url: input.resourceUrl ?? null,
            })
            .select(COLUMNS)
            .single();
          if (saved.error) throw saved.error;
          return toHomework(saved.data as Row);
        },
      }),
    ),
  },
});
