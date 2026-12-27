import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { ListClassesOutput } from "@/lib/api.gen";
import { yearOf, yearsOf } from "@/lib/school";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type SchoolClass = ListClassesOutput["classes"][number];

/** Choose a year group, then one of its classes, as the website's register does. */
export function YearClassPicker({
  classes,
  year,
  onYear,
  onPick,
  selectedId,
}: {
  classes: SchoolClass[];
  /** The year group whose classes are showing, or null while choosing a year group. */
  year: string | null;
  onYear: (year: string | null) => void;
  onPick: (group: SchoolClass) => void;
  selectedId?: string | null;
}) {
  if (classes.length === 0) {
    return <Text className="text-[14px] text-muted-foreground">No classes have been set up yet. They are added on the BlakeMIS website.</Text>;
  }
  const inYear = classes
    .filter((k) => yearOf(k) === year)
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  return (
    <View className="gap-stack">
      {year === null
        ? yearsOf(classes).map((y) => {
            const count = classes.filter((k) => yearOf(k) === y).length;
            return <Tile key={y} kind="Year group" title={y} detail={count === 1 ? "1 class" : `${count} classes`} onPress={() => onYear(y)} />;
          })
        : inYear.map((k) => (
            <Tile key={k.id} kind="Class" title={k.code} detail={k.subject} selected={k.id === selectedId} onPress={() => onPick(k)} />
          ))}
    </View>
  );
}

function Tile({ kind, title, detail, selected = false, onPress }: { kind: string; title: string; detail: string; selected?: boolean; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        "min-h-[60px] w-full flex-row items-center gap-item rounded-control border px-inset py-stack active:border-primary active:bg-accent",
        selected ? "border-primary bg-accent" : "border-border bg-card",
      )}
    >
      <View className="flex-1">
        <Text className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{kind}</Text>
        <Text className="text-[18px] font-semibold leading-[24px]" numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Text className="text-[14px] text-muted-foreground" numberOfLines={1}>
        {detail}
      </Text>
      <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
    </Pressable>
  );
}

/** The "Year groups" step back, shown while a year group's classes are listed. */
export function BackToYears({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[44px] items-center justify-center rounded-control border border-input bg-card px-item active:opacity-70"
    >
      <Text className="text-[14px] font-medium">Year groups</Text>
    </Pressable>
  );
}
