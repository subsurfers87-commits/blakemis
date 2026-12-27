import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

const PAGE = 1000;

/** House totals as the website shows them: every house in use, positives added and negatives taken away, highest first. */
export async function houseTotals(supabase: SupabaseClient<Database>): Promise<{ house: string; points: number }[]> {
  const totals = new Map<string, number>();

  for (let from = 0; ; from += PAGE) {
    const pupils = await supabase
      .from("students")
      .select("id, house")
      .not("house", "is", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (pupils.error) throw pupils.error;
    for (const p of pupils.data ?? []) {
      const house = p.house?.trim();
      if (house && !totals.has(house)) totals.set(house, 0);
    }
    if ((pupils.data?.length ?? 0) < PAGE) break;
  }

  for (let from = 0; ; from += PAGE) {
    const events = await supabase
      .from("behaviour_events")
      .select("id, points, type, students(house)")
      .order("id")
      .range(from, from + PAGE - 1);
    if (events.error) throw events.error;
    for (const e of events.data ?? []) {
      const house = e.students?.house?.trim();
      if (!house) continue;
      const change = e.type === "Positive" ? Math.abs(e.points) : -Math.abs(e.points);
      totals.set(house, (totals.get(house) ?? 0) + change);
    }
    if ((events.data?.length ?? 0) < PAGE) break;
  }

  return [...totals.entries()]
    .map(([house, points]) => ({ house, points }))
    .sort((a, b) => b.points - a.points || a.house.localeCompare(b.house));
}
