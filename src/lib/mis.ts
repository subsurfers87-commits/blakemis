import { supabase } from "@/integrations/supabase/client";

export type Student = {
  id: string;
  first_name: string;
  user_id?: string | null;
  last_name: string;
  dob: string | null;
  gender: string | null;
  year_group: string | null;
  roll_group: string | null;
  admission_num: string | null;
  house: string | null;
  medical_notes: string | null;
  media_consent: boolean;
  parent_contact: string | null;
  photo_url: string | null;
};

export type SchoolClass = {
  id: string;
  class_code: string;
  subject: string;
  room_num: string | null;
  year_group: string | null;
  teacher_id: string | null;
};

export type AttendanceRecord = {
  id: string;
  student_id: string;
  class_id: string | null;
  date: string;
  period: number;
  mark_code: string;
  late_minutes: number;
};

export type HomeworkAssignment = {
  id: string;
  class_id: string;
  title: string;
  description: string | null;
  issue_date: string;
  due_date: string;
  duration_mins: number | null;
  max_marks: number | null;
  attachment_url: string | null;
};

export type HomeworkSubmission = {
  id: string;
  assignment_id: string;
  student_id: string;
  submission_date: string | null;
  file_url: string | null;
  status: string;
  grade: number | null;
  feedback_notes: string | null;
};

export type Detention = {
  id: string;
  student_id: string;
  scheduled_date: string;
  detention_type: string;
  status: string;
  reason: string | null;
  escalated_from_id: string | null;
};

export type FurnitureItem = {
  id: string;
  kind: "student_desk" | "paired_desk" | "teacher_desk" | "door" | "whiteboard" | "window";
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  label?: string;
};

export type GridConfig = { cols: number; rows: number; snap: boolean };

export type ClassroomLayout = {
  id: string;
  name: string;
  room_num: string | null;
  grid_config: GridConfig;
  furniture_objects: FurnitureItem[];
};

export const MARK_CODES = [
  { code: "/", label: "Present (AM)", tone: "present" },
  { code: "\\", label: "Present (PM)", tone: "present" },
  { code: "L", label: "Late", tone: "late" },
  { code: "N", label: "Absent - no reason yet", tone: "absent" },
  { code: "I", label: "Illness", tone: "authorised" },
  { code: "M", label: "Medical appointment", tone: "authorised" },
  { code: "C", label: "Authorised other", tone: "authorised" },
  { code: "E", label: "Excluded", tone: "absent" },
] as const;

export const PERIODS = [
  { num: 1, label: "AM Reg" },
  { num: 2, label: "P1" },
  { num: 3, label: "P2" },
  { num: 4, label: "P3" },
  { num: 5, label: "PM Reg" },
  { num: 6, label: "P4" },
  { num: 7, label: "P5" },
];

export const DETENTION_TYPES = ["Break", "After School", "Headteacher"] as const;
export const DETENTION_STATUSES = [
  "Pending",
  "Attended",
  "Failed to Attend",
  "Late",
  "Rescheduled",
] as const;

export const HOUSES = ["Oak", "Willow", "Birch", "Rowan"];

export function markTone(code: string): string {
  const entry = MARK_CODES.find((m) => m.code === code);
  switch (entry?.tone) {
    case "present":
      return "bg-primary text-primary-foreground border-primary";
    case "late":
      return "bg-warning text-warning-foreground border-warning";
    case "absent":
      return "bg-destructive text-destructive-foreground border-destructive";
    case "authorised":
      return "bg-info text-info-foreground border-info";
    default:
      return "";
  }
}

export function fullName(s: { first_name: string; last_name: string }) {
  return `${s.last_name}, ${s.first_name}`;
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function nextSchoolDay(from: string) {
  const d = new Date(from + "T00:00:00Z");
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

export function escalate(type: string) {
  if (type === "Break") return "After School";
  return "Headteacher";
}

/* ---------- queries ---------- */

export const studentsQuery = {
  queryKey: ["students"],
  queryFn: async (): Promise<Student[]> => {
    const { data, error } = await supabase
      .from("students")
      .select("*")
      .order("last_name", { ascending: true });
    if (error) throw error;
    return (data ?? []) as Student[];
  },
};

export const classesQuery = {
  queryKey: ["classes"],
  queryFn: async (): Promise<SchoolClass[]> => {
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .order("class_code", { ascending: true });
    if (error) throw error;
    return (data ?? []) as SchoolClass[];
  },
};

export function classRosterQuery(classId: string | null) {
  return {
    queryKey: ["roster", classId],
    enabled: !!classId,
    queryFn: async (): Promise<Student[]> => {
      if (!classId) return [];
      const { data, error } = await supabase
        .from("class_enrolments")
        .select("students(*)")
        .eq("class_id", classId);
      if (error) throw error;
      return ((data ?? []).map((r) => r.students).filter(Boolean) as unknown as Student[]).sort(
        (a, b) => a.last_name.localeCompare(b.last_name),
      );
    },
  };
}

export function attendanceQuery(classId: string | null, date: string) {
  return {
    queryKey: ["attendance", classId, date],
    enabled: !!classId,
    queryFn: async (): Promise<AttendanceRecord[]> => {
      if (!classId) return [];
      const { data, error } = await supabase
        .from("attendance_records")
        .select("*")
        .eq("class_id", classId)
        .eq("date", date);
      if (error) throw error;
      return (data ?? []) as AttendanceRecord[];
    },
  };
}

export const layoutsQuery = {
  queryKey: ["layouts"],
  queryFn: async (): Promise<ClassroomLayout[]> => {
    const { data, error } = await supabase
      .from("classroom_layouts")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      ...row,
      grid_config: (row.grid_config ?? { cols: 12, rows: 8, snap: true }) as GridConfig,
      furniture_objects: (row.furniture_objects ?? []) as FurnitureItem[],
    })) as ClassroomLayout[];
  },
};
