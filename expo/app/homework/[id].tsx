import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge, Field } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { getHomework, saveHomeworkProgress, type GetHomeworkOutput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

type Row = GetHomeworkOutput["pupils"][number];
const STATUSES = ["Pending", "Submitted", "Late", "Graded"] as const;
type Status = (typeof STATUSES)[number];

/** The submission tracker and markbook for one piece of homework. */
export default function HomeworkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const loaded = useLoad(() => getHomework({ id }), [id]);
  const [rows, setRows] = useState<Row[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => setRows(loaded.data?.pupils ?? []), [loaded.data]);
  const hw = loaded.data?.homework;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList<Row>
        className="flex-1 bg-background"
        data={rows}
        extraData={openId}
        keyExtractor={(r) => r.pupilId}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + 32 }}
        ListHeaderComponent={
          hw ? (
            <View className="gap-inline border-b border-border bg-card p-inset">
              <Text accessibilityRole="header" className="text-[17px] font-semibold">
                {hw.title}
              </Text>
              <Text className="text-[13px] text-muted-foreground">
                {hw.classCode} · Issued {hw.issueDate} · due {hw.dueDate}
              </Text>
              {hw.description ? <Text className="pt-stack text-[14px]">{hw.description}</Text> : null}
              {hw.resourceUrl ? (
                <Button variant="ghost" className="items-start px-0" onPress={() => void Linking.openURL(hw.resourceUrl ?? "")}>
                  Open resource
                </Button>
              ) : null}
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <PupilProgress
            row={item}
            maxMarks={hw?.maxMarks ?? null}
            open={openId === item.pupilId}
            onToggle={() => setOpenId((now) => (now === item.pupilId ? null : item.pupilId))}
            onSave={async (next) => {
              const saved = await saveHomeworkProgress({ id, pupilId: item.pupilId, ...next });
              const status = saved.status === "__unknown__" ? next.status : saved.status;
              setRows((now) => now.map((r) => (r.pupilId === item.pupilId ? { ...r, status, grade: saved.grade, feedback: saved.feedback } : r)));
              setOpenId(null);
            }}
          />
        )}
        ListEmptyComponent={
          loaded.loading ? (
            <SkeletonRows />
          ) : loaded.problem ? (
            <ErrorState problem={loaded.problem} what="this homework" onRetry={loaded.reload} />
          ) : (
            <Text className="p-inset text-[14px] text-muted-foreground">No students enrolled in this class yet.</Text>
          )
        }
      />
    </KeyboardAvoidingView>
  );
}

function PupilProgress({
  row,
  maxMarks,
  open,
  onToggle,
  onSave,
}: {
  row: Row;
  maxMarks: number | null;
  open: boolean;
  onToggle: () => void;
  onSave: (next: { status: Status; grade: number | null; feedback: string | null }) => Promise<void>;
}) {
  const shown: Status = row.status === "__unknown__" ? "Pending" : row.status;
  const [status, setStatus] = useState<Status>(shown);
  const [grade, setGrade] = useState(row.grade === null ? "" : String(row.grade));
  const [feedback, setFeedback] = useState(row.feedback ?? "");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(shown);
    setGrade(row.grade === null ? "" : String(row.grade));
    setFeedback(row.feedback ?? "");
    setFailure(null);
    // Reset the form each time the row opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function save() {
    const typed = grade.trim().replace(",", ".");
    const mark = typed === "" ? null : Number(typed);
    if (mark !== null && (!Number.isFinite(mark) || mark < 0 || mark > (maxMarks ?? 1000))) {
      setFailure(maxMarks ? `The grade must be between 0 and ${maxMarks}.` : "The grade must be a number.");
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      // A grade marks the work as graded, as on the website.
      await onSave({ status: mark !== null && row.grade !== mark ? "Graded" : status, grade: mark, feedback: feedback.trim() || null });
    } catch {
      setFailure("That wasn't saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View className="border-b border-border bg-card">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${row.firstName} ${row.lastName}, ${shown}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        className="min-h-[52px] flex-row items-center gap-item px-inset py-stack active:opacity-70"
      >
        <Text className="flex-1 text-[15px] font-medium" numberOfLines={1}>
          {row.lastName}, {row.firstName}
        </Text>
        {row.grade !== null ? (
          <Text className="text-[14px] font-semibold">
            {row.grade}
            {maxMarks ? `/${maxMarks}` : ""}
          </Text>
        ) : null}
        <Badge variant={shown === "Pending" ? "secondary" : shown === "Late" ? "destructive" : "success"}>{shown}</Badge>
      </Pressable>
      {open ? (
        <View className="gap-item px-inset pb-inset">
          <Field label="Status">
            <View className="flex-row flex-wrap gap-stack">
              {STATUSES.map((s) => {
                const selected = s === status;
                return (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      tick();
                      setStatus(s);
                    }}
                    className={cn("min-h-[44px] items-center justify-center rounded-control px-item active:opacity-70", selected ? "bg-primary" : "bg-muted")}
                  >
                    <Text className={cn("text-[14px] font-medium", selected ? "text-primary-foreground" : "text-foreground")}>{s}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <Field label={maxMarks ? `Grade (out of ${maxMarks})` : "Grade"}>
            <Input value={grade} onChangeText={setGrade} keyboardType="decimal-pad" accessibilityLabel="Grade" className="border border-input bg-background" />
          </Field>
          <Field label="Feedback">
            <Input
              value={feedback}
              onChangeText={setFeedback}
              placeholder="Feedback comment"
              maxLength={500}
              accessibilityLabel="Feedback"
              className="border border-input bg-background"
            />
          </Field>
          {failure ? (
            <Text accessibilityLiveRegion="polite" className="text-[14px] text-destructive">
              {failure}
            </Text>
          ) : null}
          <Button onPress={save} disabled={saving} className={cn(saving && "opacity-50")}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </View>
      ) : null}
    </View>
  );
}
