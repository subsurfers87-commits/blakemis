import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type StudentCode = { id: string; code: string; label: string };

export const studentCodesQuery = queryOptions({
  queryKey: ["student-codes"],
  queryFn: async (): Promise<StudentCode[]> => {
    const { data, error } = await supabase.from("student_codes").select("id,code,label").order("code");
    if (error) throw error;
    return data ?? [];
  },
});

/** Map of student id -> codes assigned to that pupil. */
export const codeAssignmentsQuery = queryOptions({
  queryKey: ["student-code-assignments"],
  queryFn: async (): Promise<Record<string, StudentCode[]>> => {
    const { data, error } = await supabase
      .from("student_code_assignments")
      .select("student_id, student_codes(id,code,label)");
    if (error) throw error;
    const map: Record<string, StudentCode[]> = {};
    for (const r of (data ?? []) as unknown as { student_id: string; student_codes: StudentCode | null }[]) {
      if (!r.student_codes) continue;
      (map[r.student_id] ??= []).push(r.student_codes);
    }
    return map;
  },
});
