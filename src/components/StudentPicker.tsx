import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { fullName, type Student } from "@/lib/mis";

/** Type-to-search pupil picker. */
export function StudentPicker({
  students,
  value,
  onChange,
}: {
  students: Student[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const chosen = students.find((s) => s.id === value);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return students
      .filter((s) => `${s.first_name} ${s.last_name} ${s.roll_group ?? ""} ${s.admission_num ?? ""}`.toLowerCase().includes(t))
      .slice(0, 8);
  }, [q, students]);

  return (
    <div className="space-y-1">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input
          aria-label="Search for a pupil"
          className="pl-8"
          placeholder={chosen ? fullName(chosen) : "Search for a pupil by name…"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {chosen && !q && (
        <p className="text-xs text-muted-foreground">
          Selected: <span className="font-medium text-foreground">{fullName(chosen)}</span>
          {chosen.year_group ? ` · ${chosen.year_group}` : ""}
        </p>
      )}
      {matches.length > 0 && (
        <ul className="max-h-56 overflow-auto rounded-md border border-border bg-popover">
          {matches.map((s) => (
            <li key={s.id}>
              <Button
                type="button"
                variant="ghost"
                className="h-auto w-full justify-between gap-3 rounded-none px-3 py-2 text-left text-sm whitespace-normal"
                onClick={() => {
                  onChange(s.id);
                  setQ("");
                }}
              >
                <span>{fullName(s)}</span>
                <span className="text-xs text-muted-foreground">{s.year_group ?? ""} {s.roll_group ?? ""}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {q.trim() && matches.length === 0 && <p className="text-xs text-muted-foreground">No pupils match.</p>}
    </div>
  );
}
