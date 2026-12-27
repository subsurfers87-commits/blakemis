import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField } from "@/components/native";
import { PupilSearch, type PupilMatch } from "@/components/school/PupilSearch";
import { Field } from "@/components/school/Shell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { issueDetention } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { isoDate } from "@/lib/school";
import { cn } from "@/lib/utils";

/** Put one pupil in an after-school detention, the only kind the school runs. */
export default function IssueDetentionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const params = useLocalSearchParams<{ date?: string }>();
  const [pupil, setPupil] = useState<PupilMatch | null>(null);
  const [day, setDay] = useState(() => {
    const [y, m, d] = (params.date ?? "").split("-").map(Number);
    return y && m && d ? new Date(y, m - 1, d) : new Date();
  });
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function save() {
    if (!pupil || saving) return;
    setSaving(true);
    setFailure(null);
    try {
      await issueDetention({ pupilId: pupil.id, date: isoDate(day), ...(reason.trim() ? { reason: reason.trim() } : {}) });
      success();
      toast.show({ message: "Detention issued" });
      router.back();
    } catch {
      setFailure("The detention wasn't saved. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        {...keyboardScrollProps}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: 16, paddingBottom: insets.bottom + 32, gap: 16 }}
      >
        <Text className="text-[14px] text-muted-foreground">After-school detention.</Text>
        <Field label="Student">
          <PupilSearch pupil={pupil} onChange={setPupil} />
        </Field>
        <View className="rounded-control border border-input bg-card px-item py-inline">
          <DateField label="Date" value={day} onChange={setDay} />
        </View>
        <Field label="Reason">
          <Input value={reason} onChangeText={setReason} maxLength={200} accessibilityLabel="Reason" className="border border-input bg-card" />
        </Field>
        {failure ? (
          <Text accessibilityLiveRegion="polite" className="text-[14px] text-destructive">
            {failure}
          </Text>
        ) : null}
        <Button onPress={save} disabled={!pupil || saving} className={cn("min-h-[48px]", (!pupil || saving) && "opacity-50")}>
          {saving ? "Saving…" : "Issue detention"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
