import { DetentionStatus } from "@/lib/api-schemas/school";

export const DETENTION_COLUMNS = "id, student_id, scheduled_date, status, reason, students(first_name, last_name, year_group)";

export type DetentionRow = {
  id: string;
  student_id: string;
  scheduled_date: string;
  status: string;
  reason: string | null;
  students: { first_name: string; last_name: string; year_group: string | null } | null;
};

export function toDetention(row: DetentionRow) {
  const status = DetentionStatus.safeParse(row.status);
  return {
    id: row.id,
    pupilId: row.student_id,
    pupilName: row.students ? `${row.students.first_name} ${row.students.last_name}` : "",
    yearGroup: row.students?.year_group ?? null,
    date: row.scheduled_date,
    // A status the phone has no word for is one still to be dealt with.
    status: status.success ? status.data : ("Pending" as const),
    reason: row.reason,
  };
}
