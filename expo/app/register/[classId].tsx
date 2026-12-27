import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RegisterView } from "@/components/school/RegisterView";
import { isoDate } from "@/lib/school";

/** A register opened from a lesson or the class list; the class and period can still be changed here. */
export default function RegisterScreen() {
  const params = useLocalSearchParams<{ classId: string; period?: string; date?: string }>();
  const insets = useSafeAreaInsets();
  const [classId, setClassId] = useState<string>(params.classId);
  const [period, setPeriod] = useState(params.period ? Number(params.period) : 1);
  return (
    <RegisterView
      classId={classId}
      period={period}
      date={params.date ?? isoDate(new Date())}
      onClassChange={setClassId}
      onPeriodChange={setPeriod}
      contentStyle={{ paddingBottom: insets.bottom + 32 }}
      dock={0}
    />
  );
}
