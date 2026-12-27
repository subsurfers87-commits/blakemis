import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Field } from "@/components/school/Shell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { logBehaviour, searchPupils, type SearchPupilsOutput } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Match = SearchPupilsOutput["pupils"][number];
const TYPES = [
  { label: "Positive", value: "Positive" },
  { label: "Negative", value: "Negative" },
] as const;

export default function LogBehaviourScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [pupil, setPupil] = useState<Match | null>(null);
  const [type, setType] = useState<"Positive" | "Negative">("Positive");
  const [points, setPoints] = useState("1");
  const [category, setCategory] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    const words = query.trim();
    if (pupil || words.length < 2) {
      setMatches(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      searchPupils({ query: words })
        .then((found) => live && setMatches(found.pupils))
        .catch(() => live && setMatches([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, pupil]);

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
      success();
      toast.show({ message: "Behaviour event logged" });
      router.back();
    } catch {
      setFailure("The event wasn't saved. Check your connection and try again.");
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
        <Text className="text-[14px] text-muted-foreground">Positive points add to the house total; negatives subtract.</Text>

        <Field label="Student">
          {pupil ? (
            <View className="min-h-[44px] flex-row items-center gap-item rounded-control border border-input bg-card pl-item">
              <Text className="flex-1 text-[15px] font-medium" numberOfLines={1}>
                {pupil.firstName} {pupil.lastName}
                {pupil.yearGroup ? ` · ${pupil.yearGroup}` : ""}
              </Text>
              <Button
                variant="ghost"
                onPress={() => {
                  setPupil(null);
                  setQuery("");
                }}
              >
                Change
              </Button>
            </View>
          ) : (
            <>
              <Input
                value={query}
                onChangeText={setQuery}
                placeholder="Search by name"
                autoCapitalize="words"
                autoCorrect={false}
                accessibilityLabel="Search for a student by name"
                className="border border-input bg-card"
              />
              {matches?.map((m) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  onPress={() => setPupil(m)}
                  className="min-h-[44px] flex-row items-center gap-item rounded-control bg-muted px-item active:opacity-70"
                >
                  <Text className="flex-1 text-[15px]" numberOfLines={1}>
                    {m.firstName} {m.lastName}
                  </Text>
                  {m.yearGroup ? <Text className="text-[13px] text-muted-foreground">{m.yearGroup}</Text> : null}
                </Pressable>
              ))}
              {matches && matches.length === 0 ? <Text className="text-[14px] text-muted-foreground">No pupils match that name.</Text> : null}
            </>
          )}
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
