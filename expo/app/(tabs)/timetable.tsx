import { useRouter } from "expo-router";
import { RefreshControl, ScrollView, View } from "react-native";

import { PageHeader, Panel, TopBar } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { ChildPicker, useTabPadding } from "@/components/school/TabScreen";
import { WeekTimetable } from "@/components/school/WeekTimetable";
import { Text } from "@/components/ui/Text";
import { getPupilSummary, listMyTimetable } from "@/lib/api.gen";
import { useMe } from "@/lib/me";
import { isoDate } from "@/lib/school";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function TimetableTab() {
  const router = useRouter();
  const pad = useTabPadding();
  const c = useThemeColors();
  const { me, pupilId } = useMe();
  const staff = !!me?.isStaff;

  const week = useLoad(async () => {
    if (staff) return (await listMyTimetable()).slots.map((s) => ({ ...s, classId: s.classId as string | null }));
    if (!pupilId) return [];
    return (await getPupilSummary({ pupilId })).timetable.map((s) => ({ ...s, classId: null as string | null }));
  }, [staff, pupilId]);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={pad}
      refreshControl={<RefreshControl refreshing={week.refreshing} onRefresh={week.refresh} tintColor={c.primary} />}
    >
      <TopBar />
      <PageHeader title="Timetable" subtitle={staff ? "Your lessons this week" : "Lessons this week"} />
      <ChildPicker />
      {week.data ? (
        week.data.length === 0 ? (
          <Text className="p-inset text-[14px] text-muted-foreground">
            {staff ? "You have no timetabled lessons yet. Lessons are added to the timetable on the BlakeMIS website." : "No lessons are on the timetable yet."}
          </Text>
        ) : (
          <View className="p-inset">
            <Panel className="overflow-hidden py-item">
              <WeekTimetable
                slots={week.data}
                {...(staff
                  ? {
                      onOpen: (slot: { classId: string | null; period: number }) => {
                        if (!slot.classId) return;
                        router.push({
                          pathname: "/register/[classId]",
                          params: { classId: slot.classId, period: String(slot.period), date: isoDate(new Date()) },
                        });
                      },
                    }
                  : {})}
              />
            </Panel>
          </View>
        )
      ) : week.problem ? (
        <ErrorState problem={week.problem} what="the timetable" onRetry={week.reload} />
      ) : (
        <SkeletonRows />
      )}
    </ScrollView>
  );
}
