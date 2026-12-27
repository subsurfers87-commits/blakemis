import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BehaviourEventDto } from "@/lib/api-schemas/school";
import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";

const COLUMNS = "id, student_id, type, points, category, notes, created_at, students(first_name, last_name)";

type Row = {
  id: string;
  student_id: string;
  type: string;
  points: number;
  category: string | null;
  notes: string | null;
  created_at: string;
  students: { first_name: string; last_name: string } | null;
};

const toEvent = (row: Row) => ({
  id: row.id,
  pupilId: row.student_id,
  pupilName: row.students ? `${row.students.first_name} ${row.students.last_name}` : "",
  type: row.type === "Positive" ? ("Positive" as const) : ("Negative" as const),
  points: Math.abs(row.points),
  category: row.category,
  notes: row.notes,
  createdAt: new Date(row.created_at).toISOString(),
});

export const Route = createFileRoute("/api/public/behaviour")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBehaviour",
        summary: "The latest praise points and incidents the caller may see, for everyone or one pupil.",
        input: z.object({ pupilId: z.uuid().optional() }),
        output: z.object({ events: z.array(BehaviourEventDto) }),
        handler: async ({ input, supabase }) => {
          let query = supabase.from("behaviour_events").select(COLUMNS);
          if (input.pupilId) query = query.eq("student_id", input.pupilId);
          const events = await query.order("created_at", { ascending: false }).order("id").limit(50);
          if (events.error) throw events.error;
          return { events: (events.data ?? []).map((e) => toEvent(e as Row)) };
        },
      }),
      apiPost({
        name: "logBehaviour",
        summary: "Records praise points or an incident for one pupil. Staff only.",
        input: z.object({
          pupilId: z.uuid(),
          type: z.enum(["Positive", "Negative"]),
          points: z.number().int().min(1).max(20),
          category: z.string().trim().max(60).optional(),
          notes: z.string().trim().max(500).optional(),
        }),
        output: BehaviourEventDto,
        handler: async ({ input, supabase, userId }) => {
          // Negatives are stored below zero so house totals subtract them, as the website does.
          const saved = await supabase
            .from("behaviour_events")
            .insert({
              student_id: input.pupilId,
              type: input.type,
              points: input.type === "Positive" ? input.points : -input.points,
              category: input.category || null,
              notes: input.notes || null,
              logged_by: userId,
            })
            .select(COLUMNS)
            .single();
          if (saved.error) throw saved.error;
          return toEvent(saved.data as Row);
        },
      }),
    ),
  },
});
