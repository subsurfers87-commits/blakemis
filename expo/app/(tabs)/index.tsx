import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, HeaderActions } from "@/components/native";
import { PupilSummary } from "@/components/school/PupilSummary";
import { ErrorState, PeriodCell, RowLine, SkeletonRows } from "@/components/school/States";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getMe, listLessons, type GetMeOutput, type ListLessonsOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { isoDate, longDate, periodLabel } from "@/lib/school";
import { signOut } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Lesson = ListLessonsOutput["lessons"][number];
type Child = GetMeOutput["children"][number];

export default function TodayScreen() {
  const me = useLoad(getMe, []);

  const title = !me.data ? "Today" : me.data.isStaff ? "Today" : me.data.pupilId || me.data.children.length === 1 ? "My school" : "My children";

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title }} />
      <HeaderActions
        actions={[
          {
            icon: "person.circle",
            label: "Account",
            menu: [{ label: me.data?.fullName ? `Sign out ${me.data.fullName}` : "Sign out", onPress: () => void signOut() }],
          },
        ]}
      />
      {me.data ? (
        me.data.isStaff ? (
          <StaffToday />
        ) : (
          <FamilyHome me={me.data} />
        )
      ) : me.problem ? (
        <ErrorState problem={me.problem} what="your account" onRetry={me.reload} />
      ) : (
        <SkeletonRows />
      )}
    </View>
  );
}

function StaffToday() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const date = isoDate(new Date());
  const lessons = useLoad(() => listLessons({ date }), [date], { onFocus: true });
  const rows = lessons.data?.lessons ?? [];
  const left = rows.filter((l) => !l.submitted).length;

  const headline = !lessons.data
    ? " "
    : rows.length === 0
      ? "No lessons today"
      : left === 0
        ? "All registers submitted"
        : left === 1
          ? "1 register to take"
          : `${left} registers to take`;

  return (
    <FlatList
      data={rows}
      keyExtractor={(l) => l.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={lessons.refreshing} onRefresh={lessons.refresh} tintColor={c.primary} />}
      ListHeaderComponent={
        <View className="gap-inline px-margin pb-inset pt-stack">
          <Text className="text-[15px] text-muted-foreground">{longDate(date)}</Text>
          <Text
            accessibilityRole="header"
            className={left === 0 && rows.length > 0 ? "text-[22px] font-bold text-success" : "text-[22px] font-bold"}
          >
            {headline}
          </Text>
        </View>
      }
      ItemSeparatorComponent={RowLine}
      renderItem={({ item }) => (
        <LessonRow
          lesson={item}
          onPress={() =>
            router.push({
              pathname: "/register/[classId]",
              params: { classId: item.classId, period: String(item.period), date },
            })
          }
        />
      )}
      ListEmptyComponent={
        lessons.loading ? (
          <SkeletonRows />
        ) : lessons.problem ? (
          <ErrorState problem={lessons.problem} what="today's lessons" onRetry={lessons.reload} />
        ) : (
          <Text className="px-margin text-[17px] text-muted-foreground">
            Nothing is timetabled for you today. You can still take a register for any class.
          </Text>
        )
      }
      ListFooterComponent={
        lessons.data ? (
          <View className="px-margin pt-group">
            <Button variant="tinted" onPress={() => router.push("/classes")}>
              {rows.length === 0 ? "Choose a class" : "All classes"}
            </Button>
          </View>
        ) : undefined
      }
    />
  );
}

function LessonRow({ lesson, onPress }: { lesson: Lesson; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${periodLabel(lesson.period)}, ${lesson.classCode}, ${lesson.subject}, ${lesson.submitted ? "register submitted" : "register to take"}`}
      onPress={onPress}
      className="min-h-[72px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
    >
      <PeriodCell period={lesson.period} done={lesson.submitted} />
      <View className="flex-1 gap-inline">
        <Text className="text-[17px] font-semibold" numberOfLines={1}>
          {lesson.classCode}
        </Text>
        <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
          {lesson.room ? `${lesson.subject}, room ${lesson.room}` : lesson.subject}
        </Text>
      </View>
      {lesson.submitted ? (
        <SymbolView {...symbolProps("checkmark.circle")} size={24} tintColor={c.success} />
      ) : (
        <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
      )}
    </Pressable>
  );
}

function FamilyHome({ me }: { me: GetMeOutput }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const only = me.pupilId ?? (me.children.length === 1 ? me.children[0]?.id : undefined);

  if (only) return <PupilSummary pupilId={only} />;

  if (me.children.length === 0) {
    return (
      <EmptyState
        title="No pupil linked yet"
        description="Ask the school office to link this account to a pupil, then sign in again."
      />
    );
  }

  return (
    <FlatList<Child>
      data={me.children}
      keyExtractor={(k) => k.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + 32 }}
      ItemSeparatorComponent={ChildLine}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: "/pupil/[pupilId]", params: { pupilId: item.id } })}
          className="min-h-[64px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
        >
          <View className="flex-1 gap-inline">
            <Text className="text-[17px] font-semibold">
              {item.firstName} {item.lastName}
            </Text>
            {item.yearGroup ? <Text className="text-[15px] text-muted-foreground">{item.yearGroup}</Text> : null}
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
        </Pressable>
      )}
    />
  );
}

function ChildLine() {
  return <RowLine inset={20} />;
}
