import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { PupilSummary } from "@/components/school/PupilSummary";

export default function PupilScreen() {
  const { pupilId } = useLocalSearchParams<{ pupilId: string }>();
  return (
    <View className="flex-1 bg-background">
      <PupilSummary pupilId={pupilId} />
    </View>
  );
}
