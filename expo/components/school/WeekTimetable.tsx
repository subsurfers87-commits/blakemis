import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { PeriodCell, RowLine } from "./States";

const DAYS = [
  { label: "Mon", value: "1" },
  { label: "Tue", value: "2" },
  { label: "Wed", value: "3" },
  { label: "Thu", value: "4" },
  { label: "Fri", value: "5" },
] as const;
type Day = (typeof DAYS)[number]["value"];

export type Slot = { id: string; dayOfWeek: number; period: number; classCode: string; subject: string; room: string | null };

/** Today's weekday as a timetable day, or null at the weekend. */
export function todayDay(): Day | null {
  const day = new Date().getDay();
  return day >= 1 && day <= 5 ? (String(day) as Day) : null;
}

/** A week of lessons, one day at a time. `onOpen` makes today's lessons open something, such as their register. */
export function WeekTimetable<T extends Slot>({ slots, onOpen }: { slots: T[]; onOpen?: (slot: T) => void }) {
  const c = useThemeColors();
  const [day, setDay] = useState<Day>(() => todayDay() ?? "1");
  const lessons = slots.filter((s) => String(s.dayOfWeek) === day).sort((a, b) => a.period - b.period);
  const canOpen = !!onOpen && day === todayDay();

  return (
    <View>
      <View className="px-margin pb-item">
        <SegmentedControl options={[...DAYS]} value={day} onChange={setDay} />
      </View>
      {lessons.length === 0 ? (
        <Text className="px-margin pt-stack text-[15px] text-muted-foreground">No lessons on this day.</Text>
      ) : (
        lessons.map((s, i) => {
          const row = (
            <>
              <PeriodCell period={s.period} />
              <View className="flex-1 gap-inline">
                <Text className="text-[17px] font-semibold" numberOfLines={1}>
                  {s.subject}
                </Text>
                <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                  {s.room ? `${s.classCode}, room ${s.room}` : s.classCode}
                </Text>
              </View>
            </>
          );
          return (
            <View key={s.id}>
              {i > 0 ? <RowLine /> : null}
              {canOpen ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Take the register for ${s.classCode}`}
                  onPress={() => onOpen?.(s)}
                  className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
                >
                  {row}
                  <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
                </Pressable>
              ) : (
                <View className="min-h-[64px] flex-row items-center gap-item px-margin py-stack">{row}</View>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}
