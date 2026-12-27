import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, SegmentedControl, Toggle } from "@/components/native";
import { PupilSearch, type PupilMatch } from "@/components/school/PupilSearch";
import { Field } from "@/components/school/Shell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { issueDetention, logBehaviour } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { isoDate } from "@/lib/school";
import { keyboardScrollProps } from "@/lib/motion";
import { cn } from "@/lib/utils";

const TYPES = [
  { label: "Positive", value: "Positive" },
  { label: "Negative", value: "Negative" },
] as const;

export default function LogBehaviourScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [pupil, setPupil] = useState<PupilMatch | null>(null);
  const [type, setType] = useState<"Positive" | "Negative">("Positive");
  const [points, setPoints] = useState("1");
  const [category, setCategory] = useState("");
  const [notes, setNotes] = useState("");
  const [detention, setDetention] = useState(false);
  const [detentionDay, setDetentionDay] = useState(() => new Date());
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const amount = Number(points);
  const pointsOk = Number.isInteger(amount) && amount >= 1 && amount <= 20;

  async function save() {
    if (!pupil || saving) return;
    if (!pointsOk) {
      setFailure("Points must be a whole number from 1 to 20.");
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      await logBehaviour({
        pupilId: pupil.id,
        type,
        points: amount,
        ...(category.trim() ? { category: category.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
    } catch {
      setFailure("The event wasn't saved. Check your connection and try again.");
      setSaving(false);
      return;
    }
    if (type !== "Negative" || !detention) {
      success();
      toast.show({ message: "Behaviour event logged" });
      router.back();
      return;
    }
    try {
      const reason = (category.trim() || notes.trim()).slice(0, 200);
      await issueDetention({ pupilId: pupil.id, date: isoDate(detentionDay), ...(reason ? { reason } : {}) });
      success();
      toast.show({ message: "Event logged and detention issued" });
      router.back();
    } catch {
      // The event is saved, so saving again would log it twice.
      toast.show({ message: "The event was logged, but the detention wasn't issued. Issue it from Detentions." });
      router.back();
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
        <Text className="text-[14px] text-muted-foreground">Positive points add to the house total; negatives subtract.</Text>

        <Field label="Student">
          <PupilSearch pupil={pupil} onChange={setPupil} />
        </Field>

        <Field label="Type">
          <SegmentedControl options={[...TYPES]} value={type} onChange={setType} />
        </Field>

        <Field label="Points">
          <Input
            value={points}
            onChangeText={setPoints}
            keyboardType="number-pad"
            maxLength={2}
            accessibilityLabel="Points"
            className="border border-input bg-card"
          />
        </Field>

        <Field label="Category">
          <Input
            value={category}
            onChangeText={setCategory}
            placeholder="e.g. Excellent effort / Disruption"
            maxLength={60}
            accessibilityLabel="Category"
            className="border border-input bg-card"
          />
        </Field>

        <Field label="Notes">
          <Input
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={500}
            accessibilityLabel="Notes"
            className="min-h-[88px] border border-input bg-card"
            style={{ textAlignVertical: "top" }}
          />
        </Field>

        {type === "Negative" ? (
          <View className="rounded-control border border-input bg-card px-item py-inline">
            <Toggle label="Also issue a detention" detail="After school" value={detention} onChange={setDetention} />
            {detention ? <DateField label="Detention date" value={detentionDay} onChange={setDetentionDay} /> : null}
          </View>
        ) : null}

        {failure ? (
          <Text accessibilityLiveRegion="polite" className="text-[14px] text-destructive">
            {failure}
          </Text>
        ) : null}
        <Button onPress={save} disabled={!pupil || saving} className={cn("min-h-[48px]", (!pupil || saving) && "opacity-50")}>
          {saving ? "Saving…" : "Save event"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
