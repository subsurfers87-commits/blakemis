import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function RegisterMarkCell({ label, mark, tone, active, disabled, index, group, choices, onChange, fromKey, onFocus, largeTapTarget = false }: {
  label: string;
  mark: string;
  tone: string;
  active: boolean;
  disabled?: boolean;
  largeTapTarget?: boolean;
  index: number;
  group: string;
  choices: { value: string; label: string }[];
  onChange: (value: string) => void;
  fromKey: (key: string) => string | undefined;
  onFocus: () => void;
}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" aria-label={label} disabled={disabled} data-register-mark={`${group}-${index}`}
        className={`mis-mark-cell p-0 ${largeTapTarget ? "w-20! h-12! text-base!" : ""} ${tone} ${active ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""}`}
        onFocus={onFocus}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const move = (offset: number) => {
            const next = document.querySelector<HTMLButtonElement>(`[data-register-mark="${group}-${index + offset}"]`);
            if (next && !next.disabled) { next.focus(); next.scrollIntoView({ block: "nearest" }); }
          };
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); event.stopPropagation(); move(event.key === "ArrowDown" ? 1 : -1); return;
          }
          const value = fromKey(event.key);
          if (value === undefined) return;
          event.preventDefault(); event.stopPropagation(); onChange(value);
          if (event.key !== "Backspace" && event.key !== "Delete") move(1);
        }}
      >{mark}</Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      {choices.map((choice) => <DropdownMenuItem key={choice.value} onSelect={() => onChange(choice.value)}>{choice.label}</DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}