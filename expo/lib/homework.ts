/** How a due date reads on a homework card, as on the website. */
export function dueLabel(dueDate: string, today: string): { text: string; tone: "destructive" | "default" | "secondary" } {
  if (dueDate < today) return { text: "Overdue", tone: "destructive" };
  if (dueDate === today) return { text: "Due today", tone: "default" };
  return { text: dueDate, tone: "secondary" };
}
