import { useState } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { BottomSheet } from "@/components/school/BottomSheet";
import { PupilSearch, type PupilMatch } from "@/components/school/PupilSearch";
import { PageHeader, Panel, SelectButton, TopBar } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { ChildPicker, useTabPadding } from "@/components/school/TabScreen";
import { WeekTimetable } from "@/components/school/WeekTimetable";
import { BackToYears, YearClassPicker } from "@/components/school/YearClassPicker";
import { Text } from "@/components/ui/Text";
import { getClassTimetable, getPupilSummary, listClasses } from "@/lib/api.gen";
import { useMe } from "@/lib/me";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const MODES = [
  { label: "Class", value: "class" },
  { label: "Student", value: "student" },
] as const;
type Mode = (typeof MODES)[number]["value"];

export default function TimetableTab() {
  const { me } = useMe();
  return me?.isStaff ? <StaffTimetable /> : <FamilyTimetable />;
}

/** Staff look up the week of any class or any student. Timetables are changed on the website only. */
function StaffTimetable() {
  const pad = useTabPadding();
  const c = useThemeColors();
  const [mode, setMode] = useState<Mode>("class");
  const [classId, setClassId] = useState<string | null>(null);
  const [pupil, setPupil] = useState<PupilMatch | null>(null);
  const [picking, setPicking] = useState(false);
  const [year, setYear] = useState<string | null>(null);
  const classes = useLoad(listClasses, []);
  const chosen = classes.data?.classes.find((k) => k.id === classId) ?? null;
  const pupilId = pupil?.id ?? null;

  const week = useLoad(async () => {
    if (mode === "class") return classId ? (await getClassTimetable({ classId })).slots : null;
    return pupilId ? (await getPupilSummary({ pupilId })).timetable : null;
  }, [mode, classId, pupilId]);
  const asked = mode === "class" ? !!classId : !!pupilId;
  const heading = mode === "class" ? (chosen ? `${chosen.code} · ${chosen.subject}` : "") : pupil ? `${pupil.firstName} ${pupil.lastName}` : "";

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={pad}
        refreshControl={<RefreshControl refreshing={week.refreshing} onRefresh={week.refresh} tintColor={c.primary} />}
      >
        <TopBar />
        <PageHeader title="Timetable" subtitle="See the week of a class or a student" />
        <View className="gap-item p-item">
          <SegmentedControl options={[...MODES]} value={mode} onChange={setMode} />
          {mode === "class" ? (
            <View className="flex-row">
              <SelectButton label="Class" value={chosen ? `${chosen.code} · ${chosen.subject}` : null} placeholder="Choose a class" onPress={() => setPicking(true)} />
            </View>
          ) : (
            <PupilSearch pupil={pupil} onChange={setPupil} />
          )}

          {!asked ? (
            <Text className="py-item text-center text-[14px] text-muted-foreground">
              {mode === "class" ? "Choose a class to see its timetable." : "Search for a student to see their timetable."}
            </Text>
          ) : week.data ? (
            <Panel className="overflow-hidden py-item">
              <Text accessibilityRole="header" className="px-margin pb-item text-[15px] font-semibold" numberOfLines={1}>
                {heading}
              </Text>
              {week.data.length === 0 ? (
                <Text className="px-margin text-[14px] text-muted-foreground">No lessons are on this timetable yet.</Text>
              ) : (
                <WeekTimetable slots={week.data} />
              )}
            </Panel>
          ) : week.problem ? (
            <ErrorState problem={week.problem} what="the timetable" onRetry={week.reload} />
          ) : (
            <SkeletonRows />
          )}
        </View>
      </ScrollView>

      <BottomSheet open={picking} onClose={() => setPicking(false)} title={year ? `${year} — choose a class` : "Choose a year group"}>
        {classes.problem ? <ErrorState problem={classes.problem} what="the classes" onRetry={classes.reload} /> : null}
        {year ? (
          <View className="flex-row">
            <BackToYears onPress={() => setYear(null)} />
          </View>
        ) : null}
        {classes.data ? (
          <YearClassPicker
            classes={classes.data.classes}
            year={year}
            onYear={setYear}
            selectedId={classId}
            onPick={(k) => {
              setPicking(false);
              setClassId(k.id);
            }}
          />
        ) : null}
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

function FamilyTimetable() {
  const pad = useTabPadding();
  const c = useThemeColors();
  const { pupilId } = useMe();
  const week = useLoad(async () => (pupilId ? (await getPupilSummary({ pupilId })).timetable : []), [pupilId]);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={pad}
      refreshControl={<RefreshControl refreshing={week.refreshing} onRefresh={week.refresh} tintColor={c.primary} />}
    >
      <TopBar />
      <PageHeader title="Timetable" subtitle="Lessons this week" />
      <ChildPicker />
      {week.data ? (
        week.data.length === 0 ? (
          <Text className="p-inset text-[14px] text-muted-foreground">No lessons are on the timetable yet.</Text>
        ) : (
          <View className="p-item">
            <Panel className="overflow-hidden py-item">
              <WeekTimetable slots={week.data} />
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
