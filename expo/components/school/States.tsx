import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { periodLabel } from "@/lib/school";
import type { LoadProblem } from "@/lib/use-load";
import { cn } from "@/lib/utils";

/** Rows in the shape of a list while it loads. */
export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <View className="gap-inset px-margin pt-item" accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center gap-item">
          <View className="h-[48px] w-[64px] rounded-control bg-muted" />
          <View className="flex-1 gap-stack">
            <View className="h-[16px] w-2/3 rounded-control bg-muted" />
            <View className="h-[12px] w-1/3 rounded-control bg-muted" />
          </View>
        </View>
      ))}
    </View>
  );
}

const messages: Record<LoadProblem, (what: string) => string> = {
  unavailable: () => "School records can't be reached from this preview.",
  forbidden: (what) => `You don't have access to ${what}.`,
  missing: (what) => `We couldn't find ${what}.`,
  failed: (what) => `We couldn't load ${what}. Check your connection and try again.`,
};

export function ErrorState({ problem, what, onRetry }: { problem: LoadProblem; what: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-item px-margin py-pause">
      <Text className="text-center text-[17px]">{messages[problem](what)}</Text>
      <Button variant="tinted" onPress={onRetry}>
        Try again
      </Button>
    </View>
  );
}

/** The register square a lesson's period is written in. */
export function PeriodCell({ period, done = false }: { period: number; done?: boolean }) {
  return (
    <View className={cn("min-h-[48px] w-[64px] items-center justify-center rounded-control", done ? "bg-success/15" : "bg-muted")}>
      <Text className={cn("text-[13px] font-semibold", done ? "text-success" : "text-foreground")}>{periodLabel(period)}</Text>
    </View>
  );
}

/** A hairline between touching rows, from the text edge to the trailing edge. */
export function RowLine({ inset = 96 }: { inset?: number }) {
  return <View className="h-hairline bg-border" style={{ marginLeft: inset, marginRight: 20 }} />;
}
