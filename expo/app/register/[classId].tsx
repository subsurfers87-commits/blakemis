import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ErrorState, SkeletonRows } from "@/components/school/States";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { ApiError, getRegister, saveRegister, type GetRegisterOutput } from "@/lib/api.gen";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { isoDate, longDate, markTone, OTHER_MARKS, periodLabel, PERIODS, presentMark, type MarkCode } from "@/lib/school";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

type Pupil = GetRegisterOutput["pupils"][number];
type Marks = Record<string, MarkCode>;

const BAR_HEIGHT = 76;

const toneFill = {
  present: "bg-success",
  late: "bg-primary",
  absent: "bg-destructive",
  authorised: "bg-foreground",
  none: "bg-muted",
} as const;
const toneText = {
  present: "text-success-foreground",
  late: "text-primary-foreground",
  absent: "text-destructive-foreground",
  authorised: "text-background",
  none: "text-foreground",
} as const;

const KNOWN: readonly string[] = ["/", "\\", "L", "N", "I", "M", "C", "E"];

export default function RegisterScreen() {
  const params = useLocalSearchParams<{ classId: string; period?: string; date?: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const classId = params.classId;
  const date = params.date ?? isoDate(new Date());
  const fixedPeriod = params.period ? Number(params.period) : null;
  const [period, setPeriod] = useState(fixedPeriod ?? 1);

  const register = useLoad(() => getRegister({ classId, date, period }), [classId, date, period]);
  const [marks, setMarks] = useState<Marks>({});
  const [submitted, setSubmitted] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!register.data) return;
    const next: Marks = {};
    for (const p of register.data.pupils) if (p.mark && KNOWN.includes(p.mark)) next[p.id] = p.mark as MarkCode;
    setMarks(next);
    setSubmitted(register.data.submitted);
    setOpenId(null);
    setFailure(null);
  }, [register.data]);

  const pupils = register.data?.pupils ?? [];
  const unmarked = pupils.filter((p) => !marks[p.id]).length;
  const canAct = !!register.data && !submitted && pupils.length > 0;
  useToastClearance(canAct ? BAR_HEIGHT : 0);

  function setMark(pupilId: string, mark: MarkCode) {
    tick();
    setFailure(null);
    setMarks((current) => {
      const next = { ...current };
      if (next[pupilId] === mark) delete next[pupilId];
      else next[pupilId] = mark;
      return next;
    });
  }

  function fillPresent() {
    tick();
    const present = presentMark(period);
    setMarks((current) => {
      const next = { ...current };
      for (const p of pupils) if (!next[p.id]) next[p.id] = present;
      return next;
    });
  }

  async function submit() {
    if (saving) return;
    setSaving(true);
    setFailure(null);
    try {
      await saveRegister({
        classId,
        date,
        period,
        marks: pupils.flatMap((p) => {
          const mark = marks[p.id];
          return mark ? [{ pupilId: p.id, mark }] : [];
        }),
      });
      success();
      setSubmitted(true);
      toast.show({ message: "Register submitted" });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setFailure("Someone has already submitted this register.");
        register.reload();
      } else if (error instanceof ApiError && error.status === 403) {
        setFailure("You can't change this register. It may be locked.");
      } else {
        setFailure("The register wasn't saved. Check your connection and try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: register.data?.classCode ?? "Register" }} />
      <FlatList<Pupil>
        data={pupils}
        extraData={[marks, openId, submitted]}
        keyExtractor={(p) => p.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingBottom: (canAct ? BAR_HEIGHT : 0) + insets.bottom + 32 }}
        ListHeaderComponent={
          <View className="gap-item px-margin pb-item pt-stack">
            <View className="gap-inline">
              <Text className="text-[15px] text-muted-foreground">
                {longDate(date)}
                {fixedPeriod ? `, ${periodLabel(period)}` : ""}
              </Text>
              {register.data ? (
                <Text accessibilityRole="header" className="text-[22px] font-bold">
                  {register.data.room ? `${register.data.subject}, room ${register.data.room}` : register.data.subject}
                </Text>
              ) : null}
            </View>
            {fixedPeriod ? null : (
              <View className="flex-row flex-wrap gap-stack" accessibilityRole="tablist">
                {PERIODS.map((p) => {
                  const selected = p.num === period;
                  return (
                    <Pressable
                      key={p.num}
                      accessibilityRole="tab"
                      accessibilityState={{ selected }}
                      onPress={() => setPeriod(p.num)}
                      className={cn(
                        "min-h-[44px] min-w-[44px] items-center justify-center rounded-control px-item active:opacity-70",
                        selected ? "bg-primary" : "bg-muted",
                      )}
                    >
                      <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {register.data && pupils.length > 0 ? (
              submitted ? (
                <LockedNote />
              ) : (
                <Text className="text-[15px] text-muted-foreground">
                  {unmarked === 0 ? "Everyone is marked." : `${pupils.length - unmarked} of ${pupils.length} marked`}
                </Text>
              )
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <PupilRow
            pupil={item}
            mark={marks[item.id] ?? null}
            present={presentMark(period)}
            locked={submitted}
            open={openId === item.id}
            onToggle={() => setOpenId((id) => (id === item.id ? null : item.id))}
            onMark={(mark) => setMark(item.id, mark)}
          />
        )}
        ListEmptyComponent={
          register.loading ? (
            <SkeletonRows rows={8} />
          ) : register.problem ? (
            <ErrorState problem={register.problem} what="this register" onRetry={register.reload} />
          ) : (
            <Text className="px-margin text-[17px] text-muted-foreground">
              No pupils are in this class yet. Pupils are added to classes on the BlakeMIS website.
            </Text>
          )
        }
      />
      {canAct ? (
        <View className="absolute inset-x-0 bottom-0 bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
          <View style={readable} className="gap-stack">
            {failure ? (
              <Text accessibilityLiveRegion="polite" className="text-[15px] text-destructive">
                {failure}
              </Text>
            ) : null}
            {unmarked > 0 ? (
              <Button variant="tinted" onPress={fillPresent} className="min-h-[52px]">
                {unmarked === pupils.length ? "Mark everyone present" : `Mark the other ${unmarked} present`}
              </Button>
            ) : (
              <Button onPress={submit} disabled={saving} className="min-h-[52px]">
                {saving ? "Submitting…" : "Submit register"}
              </Button>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function LockedNote() {
  const c = useThemeColors();
  return (
    <View className="flex-row items-center gap-stack">
      <SymbolView {...symbolProps("lock")} size={18} tintColor={c.success} />
      <Text className="flex-1 text-[15px] font-semibold text-success">Submitted. Only an admin can reopen it.</Text>
    </View>
  );
}

function PupilRow({
  pupil,
  mark,
  present,
  locked,
  open,
  onToggle,
  onMark,
}: {
  pupil: Pupil;
  mark: MarkCode | null;
  present: MarkCode;
  locked: boolean;
  open: boolean;
  onToggle: () => void;
  onMark: (mark: MarkCode) => void;
}) {
  const router = useRouter();
  const name = `${pupil.firstName} ${pupil.lastName}`;
  const other = OTHER_MARKS.find((m) => m.code === mark);
  const flagged = pupil.codes.length > 0 || !!pupil.medicalNotes || pupil.hasDetention;

  return (
    <View>
      <View className="min-h-[64px] flex-row items-center gap-stack px-margin py-stack">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Details for ${name}`}
          accessibilityState={{ expanded: open }}
          onPress={onToggle}
          className="min-h-[44px] flex-1 justify-center gap-inline active:opacity-60"
        >
          <Text className="text-[17px]" numberOfLines={2}>
            {name}
          </Text>
          {flagged || other ? (
            <View className="flex-row flex-wrap items-center gap-inline">
              {pupil.codes.map((code) => (
                <Tag key={code.code} label={code.code} />
              ))}
              {pupil.medicalNotes ? <Tag label="Medical" tone="alert" /> : null}
              {pupil.hasDetention ? <Tag label="Detention" /> : null}
              {other ? <Tag label={other.label} /> : null}
            </View>
          ) : null}
        </Pressable>
        {locked ? (
          <MarkSquare label={mark ?? "–"} tone={markTone(mark)} />
        ) : (
          <>
            <MarkButton label={present} name={`Mark ${name} present`} selected={mark === "/" || mark === "\\"} tone="present" onPress={() => onMark(present)} />
            <MarkButton label="L" name={`Mark ${name} late`} selected={mark === "L"} tone="late" onPress={() => onMark("L")} />
            <MarkButton label="N" name={`Mark ${name} absent`} selected={mark === "N"} tone="absent" onPress={() => onMark("N")} />
          </>
        )}
      </View>
      {open ? (
        <View className="mx-margin mb-item gap-item rounded-card bg-card p-inset">
          {pupil.medicalNotes ? (
            <View className="gap-inline">
              <Text className="text-[13px] font-semibold text-destructive">Medical notes</Text>
              <Text className="text-[17px] text-card-foreground">{pupil.medicalNotes}</Text>
            </View>
          ) : null}
          {pupil.codes.length ? (
            <View className="gap-inline">
              <Text className="text-[13px] font-semibold text-muted-foreground">Pupil codes</Text>
              {pupil.codes.map((code) => (
                <Text key={code.code} className="text-[17px] text-card-foreground">
                  {code.code}: {code.label}
                </Text>
              ))}
            </View>
          ) : null}
          {pupil.hasDetention ? (
            <Text className="text-[17px] text-card-foreground">Has an after-school detention to sit.</Text>
          ) : null}
          {locked ? null : (
            <View className="gap-stack">
              <Text className="text-[13px] font-semibold text-muted-foreground">Other marks</Text>
              <View className="flex-row flex-wrap gap-stack">
                {OTHER_MARKS.map((m) => {
                  const selected = mark === m.code;
                  return (
                    <Pressable
                      key={m.code}
                      accessibilityRole="button"
                      accessibilityLabel={`Mark ${name}: ${m.label}`}
                      accessibilityState={{ selected }}
                      onPress={() => onMark(m.code)}
                      className={cn(
                        "min-h-[44px] items-center justify-center rounded-control px-item active:opacity-70",
                        selected ? "bg-foreground" : "bg-muted",
                      )}
                    >
                      <Text className={cn("text-[15px] font-semibold", selected ? "text-background" : "text-foreground")}>
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
          <Button
            variant="ghost"
            className="items-start px-0"
            onPress={() => router.push({ pathname: "/pupil/[pupilId]", params: { pupilId: pupil.id } })}
          >
            Open pupil page
          </Button>
        </View>
      ) : null}
    </View>
  );
}

function Tag({ label, tone }: { label: string; tone?: "alert" }) {
  return (
    <View className={cn("rounded-[6px] px-[6px] py-[2px]", tone === "alert" ? "bg-destructive/15" : "bg-muted")}>
      <Text className={cn("text-[13px] font-semibold", tone === "alert" ? "text-destructive" : "text-foreground")}>{label}</Text>
    </View>
  );
}

function MarkSquare({ label, tone }: { label: string; tone: keyof typeof toneFill }) {
  return (
    <View className={cn("h-[44px] w-[44px] items-center justify-center rounded-control", toneFill[tone])}>
      <Text className={cn("text-[17px] font-bold", toneText[tone])}>{label}</Text>
    </View>
  );
}

function MarkButton({
  label,
  name,
  selected,
  tone,
  onPress,
}: {
  label: string;
  name: string;
  selected: boolean;
  tone: "present" | "late" | "absent";
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        "min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:opacity-70",
        selected ? toneFill[tone] : "bg-muted",
      )}
    >
      <Text className={cn("text-[17px] font-bold", selected ? toneText[tone] : "text-muted-foreground")}>{label}</Text>
    </Pressable>
  );
}
