import { useState } from "react";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { RegisterView } from "@/components/school/RegisterView";
import { TopBar } from "@/components/school/Shell";
import { useTabPadding } from "@/components/school/TabScreen";
import { isoDate } from "@/lib/school";

// The iPhone tab bar floats over the screen, so the Submit bar rests above it.
const IOS_TAB_BAR = 64;

export default function RegisterTab() {
  const pad = useTabPadding();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [classId, setClassId] = useState<string | null>(null);
  const [period, setPeriod] = useState(1);
  const dock = Platform.OS === "web" ? clearance - 16 : Platform.OS === "ios" ? insets.bottom + IOS_TAB_BAR : 0;
  return (
    <RegisterView
      classId={classId}
      period={period}
      date={isoDate(new Date())}
      onClassChange={setClassId}
      onPeriodChange={setPeriod}
      header={<TopBar />}
      contentStyle={pad}
      dock={dock}
    />
  );
}
