import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { getPupilSummary } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { longDate } from "@/lib/school";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

import { ErrorState, PeriodCell, RowLine, SkeletonRows } from "./States";

const DAYS = [
  { label: "Mon", value: "1" },
  { label: "Tue", value: "2" },
  { label: "Wed", value: "3" },
  { label: "Thu", value: "4" },
  { label: "Fri", value: "5" },
] as const;
type Day = (typeof DAYS)[number]["value"];

function startDay(): Day {
  const day = new Date().getDay();
  return day >= 1 && day <= 5 ? (String(day) as Day) : "1";
}

/** A pupil's own page: how they are doing, detentions to sit and their timetable. */
export function PupilSummary({ pupilId }: { pupilId: string }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const pupil = useLoad(() => getPupilSummary({ pupilId }), [pupilId], { onFocus: true });
  const [day, setDay] = useState<Day>(startDay);

  if (!pupil.data) {
    return pupil.problem ? (
      <ErrorState problem={pupil.problem} what="this pupil's page" onRetry={pupil.reload} />
    ) : (
      <SkeletonRows />
    );
  }

  const p = pupil.data;
  const lessons = p.timetable.filter((s) => String(s.dayOfWeek) === day).sort((a, b) => a.period - b.period);
  const about = [p.yearGroup, p.house ? `${p.house} house` : null].filter(Boolean).join(", ");

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={pupil.refreshing} onRefresh={pupil.refresh} tintColor={c.primary} />}
    >
      <View className="gap-inline px-margin pt-stack">
        <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px] tracking-tight">
          {p.firstName} {p.lastName}
        </Text>
        {about ? <Text className="text-[15px] text-muted-foreground">{about}</Text> : null}
      </View>

      <View className="flex-row gap-item px-margin pt-group">
        <Measure
          label="Attendance"
          value={p.attendancePercent === null ? "–" : `${Math.round(p.attendancePercent)}%`}
        />
        <Measure label="Positive points" value={String(p.positivePoints)} tone="good" />
        <Measure
          label={p.pendingDetentions.length === 1 ? "Detention to sit" : "Detentions to sit"}
          value={String(p.pendingDetentions.length)}
          tone={p.pendingDetentions.length ? "warn" : undefined}
        />
      </View>

      {p.pendingDetentions.length ? (
        <View className="pt-group">
          <Text accessibilityRole="header" className="px-margin pb-item text-[17px] font-semibold">
            After-school detentions
          </Text>
          {p.pendingDetentions.map((d, i) => (
            <View key={d.id}>
              {i > 0 ? <RowLine inset={20} /> : null}
              <View className="min-h-[52px] justify-center gap-inline px-margin py-item">
                <Text className="text-[17px]">{longDate(d.date)}</Text>
                {d.reason ? <Text className="text-[15px] text-muted-foreground">{d.reason}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View className="pt-group">
        <Text accessibilityRole="header" className="px-margin pb-item text-[17px] font-semibold">
          Timetable
        </Text>
        <View className="px-margin pb-item">
          <SegmentedControl options={[...DAYS]} value={day} onChange={setDay} />
        </View>
        {lessons.length === 0 ? (
          <Text className="px-margin pt-stack text-[15px] text-muted-foreground">No lessons on this day.</Text>
        ) : (
          lessons.map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <RowLine /> : null}
              <View className="min-h-[64px] flex-row items-center gap-item px-margin py-stack">
                <PeriodCell period={s.period} />
                <View className="flex-1 gap-inline">
                  <Text className="text-[17px] font-semibold" numberOfLines={1}>
                    {s.subject}
                  </Text>
                  <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                    {s.room ? `${s.classCode}, room ${s.room}` : s.classCode}
                  </Text>
                </View>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function Measure({ label, value, tone }: { label: string; value: string; tone?: "good" | "warn" }) {
  return (
    <View className="flex-1 gap-inline" accessible accessibilityLabel={`${label}: ${value}`}>
      <Text
        className={cn(
          "text-[28px] font-bold leading-[34px]",
          tone === "good" && "text-success",
          tone === "warn" && "text-destructive",
        )}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
    </View>
  );
}
