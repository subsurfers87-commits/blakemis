import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField } from "@/components/native";
import { BottomSheet, SheetOption } from "@/components/school/BottomSheet";
import { Field, SelectButton } from "@/components/school/Shell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createHomework, listClasses } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { isoDate } from "@/lib/school";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

const field = "border border-input bg-card";

export default function NewHomeworkScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const classes = useLoad(listClasses, []);
  const [classId, setClassId] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [issue, setIssue] = useState(() => new Date());
  const [due, setDue] = useState(() => new Date());
  const [duration, setDuration] = useState("30");
  const [maxMarks, setMaxMarks] = useState("20");
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const list = classes.data?.classes ?? [];
  const chosen = list.find((k) => k.id === classId) ?? null;
  const ready = !!classId && title.trim().length > 0;

  async function save() {
    if (!classId || !ready || saving) return;
    const mins = duration.trim() ? Number(duration) : null;
    const marks = maxMarks.trim() ? Number(maxMarks) : null;
    const url = link.trim();
    if (mins !== null && (!Number.isInteger(mins) || mins < 5 || mins > 600)) return setFailure("Duration must be a whole number of minutes, 5 or more.");
    if (marks !== null && (!Number.isInteger(marks) || marks < 1 || marks > 1000)) return setFailure("Max marks must be a whole number, 1 or more.");
    if (url && !/^https?:\/\/\S+\.\S+/.test(url)) return setFailure("The resource link must start with https://");
    if (isoDate(due) < isoDate(issue)) return setFailure("The due date can't be before the issue date.");
    setSaving(true);
    setFailure(null);
    try {
      await createHomework({
        classId,
        title: title.trim(),
        issueDate: isoDate(issue),
        dueDate: isoDate(due),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(mins !== null ? { durationMins: mins } : {}),
        ...(marks !== null ? { maxMarks: marks } : {}),
        ...(url ? { resourceUrl: url } : {}),
      });
      success();
      toast.show({ message: "Homework set" });
      router.back();
    } catch {
      setFailure("The homework wasn't saved. Check your connection and try again.");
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
        <Text className="text-[14px] text-muted-foreground">Pupils and parents see this on their homework planner.</Text>
        <Field label="Class">
          <View className="flex-row">
            <SelectButton
              label="Class"
              value={chosen ? `${chosen.code} — ${chosen.subject}` : null}
              placeholder="Select class"
              onPress={() => setChoosing(true)}
            />
          </View>
        </Field>
        <Field label="Title">
          <Input value={title} onChangeText={setTitle} maxLength={120} accessibilityLabel="Title" className={field} />
        </Field>
        <Field label="Description">
          <Input
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={2000}
            accessibilityLabel="Description"
            className={cn(field, "min-h-[88px]")}
            style={{ textAlignVertical: "top" }}
          />
        </Field>
        <View className="rounded-control border border-input bg-card px-item py-inline">
          <DateField label="Issue date" value={issue} onChange={setIssue} />
          <DateField label="Due date" value={due} onChange={setDue} />
        </View>
        <View className="flex-row gap-item">
          <View className="flex-1">
            <Field label="Duration (mins)">
              <Input value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={3} accessibilityLabel="Duration in minutes" className={field} />
            </Field>
          </View>
          <View className="flex-1">
            <Field label="Max marks">
              <Input value={maxMarks} onChangeText={setMaxMarks} keyboardType="number-pad" maxLength={4} accessibilityLabel="Max marks" className={field} />
            </Field>
          </View>
        </View>
        <Field label="Resource link">
          <Input
            value={link}
            onChangeText={setLink}
            placeholder="https://…"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Resource link"
            className={field}
          />
        </Field>
        {failure ? (
          <Text accessibilityLiveRegion="polite" className="text-[14px] text-destructive">
            {failure}
          </Text>
        ) : null}
        <Button onPress={save} disabled={!ready || saving} className={cn("min-h-[48px]", (!ready || saving) && "opacity-50")}>
          {saving ? "Saving…" : "Set homework"}
        </Button>
      </ScrollView>

      <BottomSheet open={choosing} onClose={() => setChoosing(false)} title="Class">
        {list.map((k) => (
          <SheetOption
            key={k.id}
            label={`${k.code} — ${k.subject}`}
            onPress={() => {
              setClassId(k.id);
              setChoosing(false);
            }}
            {...(k.id === classId ? { selectedClassName: "bg-primary", selectedTextClassName: "text-primary-foreground" } : {})}
          />
        ))}
        {classes.data && list.length === 0 ? <Text className="text-[15px] text-muted-foreground">Create a class on the BlakeMIS website first.</Text> : null}
        {classes.problem ? <Text className="text-[15px] text-muted-foreground">The classes couldn't be loaded.</Text> : null}
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}
