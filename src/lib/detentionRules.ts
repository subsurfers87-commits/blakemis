export const DETENTION_TYPES = ["After School"] as const;

export function detentionStatusFromKey(key: string): string | undefined {
  switch (key.toUpperCase()) {
    case "/": case "\\": return "Attended";
    case "L": return "Late";
    case "N": return "Failed to Attend";
    case "R": return "Rescheduled";
    case "BACKSPACE": case "DELETE": return "Pending";
    default: return undefined;
  }
}