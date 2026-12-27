import { useState } from "react";
import { Platform, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { RegisterView } from "@/components/school/RegisterView";
import { PageHeader, TopBar } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { useTabPadding } from "@/components/school/TabScreen";
import { BackToYears, YearClassPicker } from "@/components/school/YearClassPicker";
import { listClasses } from "@/lib/api.gen";
import { isoDate } from "@/lib/school";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

// The iPhone tab bar floats over the screen, so the Submit bar rests above it.
const IOS_TAB_BAR = 64;

/** Year group, then class, then that class's register. */
export default function RegisterTab() {
  const pad = useTabPadding();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const classes = useLoad(listClasses, []);
  const [year, setYear] = useState<string | null>(null);
  const [classId, setClassId] = useState<string | null>(null);
  const [period, setPeriod] = useState(1);
  const dock = Platform.OS === "web" ? clearance - 16 : Platform.OS === "ios" ? insets.bottom + IOS_TAB_BAR : 0;

  if (classId) {
    return (
      <RegisterView
        classId={classId}
        period={period}
        date={isoDate(new Date())}
        onClassChange={setClassId}
        onPeriodChange={setPeriod}
        onChooseClass={() => setClassId(null)}
        header={<TopBar />}
        contentStyle={pad}
        dock={dock}
      />
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...pad, flexGrow: 1, paddingBottom: Number(pad.paddingBottom) - 20 }}
      refreshControl={<RefreshControl refreshing={classes.refreshing} onRefresh={classes.refresh} tintColor={c.primary} />}
    >
      <TopBar />
      <PageHeader
        title="Take Register"
        subtitle={year ? `${year} — choose a class` : "Choose a year group"}
        {...(year ? { action: <BackToYears onPress={() => setYear(null)} /> } : {})}
      />
      {classes.data ? (
        <View className="flex-1 p-item">
          <YearClassPicker fill classes={classes.data.classes} year={year} onYear={setYear} onPick={(k) => setClassId(k.id)} />
        </View>
      ) : classes.problem ? (
        <ErrorState problem={classes.problem} what="the classes" onRetry={classes.reload} />
      ) : (
        <SkeletonRows />
      )}
    </ScrollView>
  );
}
