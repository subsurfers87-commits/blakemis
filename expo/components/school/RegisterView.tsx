import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, View, type ViewStyle } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { ApiError, getRegister, listClasses, saveRegister, type GetRegisterOutput } from "@/lib/api.gen";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { initials, longDate, MARK_CODES, markTone, OTHER_MARKS, periodLabel, PERIODS, type MarkCode } from "@/lib/school";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

import { BottomSheet, SheetOption } from "./BottomSheet";
import { Badge, Panel, SelectButton } from "./Shell";
import { ErrorState, SkeletonRows } from "./States";
import { BackToYears, YearClassPicker } from "./YearClassPicker";

type Pupil = GetRegisterOutput["pupils"][number];
type Marks = Record<string, MarkCode>;

const KNOWN: readonly string[] = MARK_CODES.map((m) => m.code);
const BAR_HEIGHT = 72;

const toneFill = {
  present: "bg-success",
  late: "bg-warning",
  absent: "bg-destructive",
  authorised: "bg-info",
  none: "bg-muted",
} as const;
const toneText = {
  present: "text-success-foreground",
  late: "text-warning-foreground",
  absent: "text-destructive-foreground",
  authorised: "text-info-foreground",
  none: "text-muted-foreground",
} as const;

/** The register, laid out as the website's mobile register is: pickers, lesson details, counts, pupils and Submit. */
export function RegisterView({
  classId,
  period,
  date,
  onClassChange,
  onPeriodChange,
  onChooseClass,
  header,
  contentStyle,
  dock,
}: {
  classId: string | null;
  period: number;
  date: string;
  onClassChange: (id: string) => void;
  onPeriodChange: (period: number) => void;
  /** Where the class is chosen elsewhere, such as on the Register tab: called instead of opening the class sheet. */
  onChooseClass?: () => void;
  /** Sits above the register and scrolls with it. */
  header?: ReactNode;
  contentStyle: ViewStyle;
  /** How far the Submit bar sits above the bottom edge. */
  dock: number;
}) {
  const c = useThemeColors();
  const toast = useToast();
  const classes = useLoad(listClasses, []);
  const register = useLoad(
    () => (classId ? getRegister({ classId, date, period }) : Promise.resolve(null)),
    [classId, date, period],
  );

  const [marks, setMarks] = useState<Marks>({});
  const [dirty, setDirty] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"class" | "period" | "all" | "other" | null>(null);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [sheetYear, setSheetYear] = useState<string | null>(null);

  useEffect(() => {
    const next: Marks = {};
    for (const p of register.data?.pupils ?? []) if (p.mark && KNOWN.includes(p.mark)) next[p.id] = p.mark as MarkCode;
    setMarks(next);
    setDirty(false);
    setSubmitted(register.data?.submitted ?? false);
    setFailure(null);
    setPickingId(null);
    setInfoId(null);
  }, [register.data]);

  const pupils = useMemo(() => register.data?.pupils ?? [], [register.data]);
  const total = pupils.length;
  const counts = pupils.reduce(
    (a, p) => {
      const tone = markTone(marks[p.id] ?? null);
      if (tone === "present") a.present++;
      else if (tone === "late") a.late++;
      else if (tone !== "none") a.other++;
      return a;
    },
    { present: 0, late: 0, other: 0 },
  );
  const showBar = !!register.data && total > 0 && !submitted;
  useToastClearance(showBar ? BAR_HEIGHT : 0);

  const classList = classes.data?.classes ?? [];
  const current = classList.find((k) => k.id === classId) ?? null;
  const classCode = register.data?.classCode ?? current?.code ?? null;
  const subject = register.data?.subject ?? current?.subject ?? null;
  const room = register.data?.room ?? current?.room ?? null;

  const picking = pupils.find((p) => p.id === pickingId) ?? null;
  const pickingIndex = picking ? pupils.indexOf(picking) : -1;
  const info = pupils.find((p) => p.id === infoId) ?? null;

  function setMark(pupilId: string, mark: MarkCode | null) {
    tick();
    setFailure(null);
    setDirty(true);
    setMarks((now) => {
      const next = { ...now };
      if (mark) next[pupilId] = mark;
      else delete next[pupilId];
      return next;
    });
  }

  function applyAll(mark: MarkCode) {
    tick();
    setFailure(null);
    setDirty(true);
    setMarks(Object.fromEntries(pupils.map((p) => [p.id, mark])));
    setSheet(null);
  }

  async function submit() {
    if (!classId || saving) return;
    const list = pupils.flatMap((p) => {
      const mark = marks[p.id];
      return mark ? [{ pupilId: p.id, mark }] : [];
    });
    if (list.length === 0) {
      setFailure("Mark at least one pupil before submitting.");
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      await saveRegister({ classId, date, period, marks: list });
      success();
      setSubmitted(true);
      setDirty(false);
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

  const top = (
    <View>
      {header}
      <View className="gap-stack border-b border-border bg-card px-inset py-item">
        <View className="gap-inline">
          <Text accessibilityRole="header" className="text-[18px] font-semibold leading-[24px] tracking-tight">
            Take Register
          </Text>
          <Text className="text-[14px] text-muted-foreground">{longDate(date)}</Text>
        </View>
        <View className="flex-row gap-stack">
          <SelectButton label="Class" value={classCode} placeholder="Class" onPress={() => (onChooseClass ? onChooseClass() : setSheet("class"))} />
          <SelectButton label="Period" value={periodLabel(period)} placeholder="Period" onPress={() => setSheet("period")} />
        </View>
      </View>

      <View className="border-b border-border bg-card">
        {(
          [
            ["Main Teacher", register.data?.teacherName || "—"],
            ["Class & Tutor Group", classCode ? `${classCode} · ${subject ?? ""}` : "—"],
            ["Room", room || "—"],
          ] as const
        ).map(([label, value], i) => (
          <View key={label} className={cn("min-h-[36px] flex-row items-center gap-item px-inset py-inline", i > 0 && "border-t border-border")}>
            <Text className="text-[14px] text-muted-foreground">{label}</Text>
            <Text className="flex-1 text-right text-[14px] font-medium" numberOfLines={1}>
              {value}
            </Text>
          </View>
        ))}
      </View>

      <View className="flex-row gap-stack px-inset py-item">
        {(
          [
            ["Present", counts.present, "text-success"],
            ["Late", counts.late, "text-warning-foreground"],
            ["Other", counts.other, "text-info"],
          ] as const
        ).map(([label, n, tone]) => (
          <Panel key={label} className="flex-1 items-center px-stack py-stack" accessible accessibilityLabel={`${label}: ${n} of ${total}`}>
            <View className="flex-row items-baseline">
              <Text className={cn("text-[24px] font-semibold leading-[30px]", tone)} style={{ fontVariant: ["tabular-nums"] }}>
                {n}
              </Text>
              <Text className="text-[14px] text-muted-foreground">/{total}</Text>
            </View>
            <Text className="text-[12px] text-muted-foreground">{label}</Text>
          </Panel>
        ))}
      </View>

      {submitted ? (
        <View className="flex-row items-center gap-stack px-inset pb-item">
          <SymbolView {...symbolProps("lock")} size={16} tintColor={c.success} />
          <Text className="flex-1 text-[14px] font-semibold text-success">Submitted. Only an admin can reopen it.</Text>
        </View>
      ) : null}

      <View className="min-h-[44px] flex-row items-center px-inset pb-stack">
        <Text accessibilityRole="header" className="flex-1 text-[14px] font-semibold">
          Pupils
        </Text>
        {total > 0 && !submitted ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setSheet("all")}
            className="min-h-[44px] items-center justify-center rounded-control border border-input bg-card px-item active:opacity-70"
          >
            <Text className="text-[14px] font-medium">Set All</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList<Pupil>
        data={pupils}
        extraData={marks}
        keyExtractor={(p) => p.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, ...contentStyle, paddingBottom: Number(contentStyle.paddingBottom ?? 0) + (showBar ? BAR_HEIGHT : 0) }}
        ListHeaderComponent={top}
        renderItem={({ item, index }) => {
          const mark = marks[item.id] ?? null;
          const tone = markTone(mark);
          const name = `${item.firstName} ${item.lastName}`;
          const hasInfo = item.codes.length > 0 || !!item.medicalNotes || item.hasDetention;
          return (
            <View className={cn("border-b border-border bg-card", index === 0 && "border-t")}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark ${name}`}
                accessibilityValue={{ text: mark ?? "not marked" }}
                disabled={submitted}
                onPress={() => setPickingId(item.id)}
                className="min-h-[52px] flex-row items-center gap-item px-inset pt-item active:opacity-70"
              >
                <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-accent">
                  <Text className="text-[14px] font-semibold text-accent-foreground">{initials(item.firstName, item.lastName)}</Text>
                </View>
                <Text className="flex-1 text-[16px] font-medium" numberOfLines={1}>
                  {name}
                </Text>
                <View className={cn("h-[40px] w-[40px] items-center justify-center rounded-[6px]", toneFill[tone])}>
                  <Text className={cn("text-[16px] font-bold", toneText[tone])}>{mark ?? "–"}</Text>
                </View>
                {submitted ? null : <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />}
              </Pressable>
              {hasInfo ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View pupil information for ${name}`}
                  onPress={() => setInfoId(item.id)}
                  className="min-h-[44px] flex-row flex-wrap items-center gap-[6px] pb-stack pl-[68px] pr-inset active:opacity-70"
                >
                  {item.codes.map((code) => (
                    <Badge key={code.code} variant="outline">
                      {code.code}
                    </Badge>
                  ))}
                  {item.medicalNotes ? <Badge variant="destructive">Medical</Badge> : null}
                  {item.hasDetention ? <Badge variant="secondary">Detention</Badge> : null}
                  <Text className="text-[12px] text-muted-foreground">Tap for details</Text>
                </Pressable>
              ) : (
                <View className="h-[12px]" />
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          !classId ? (
            <Text className="px-inset py-group text-center text-[14px] text-muted-foreground">Choose a class to take its register.</Text>
          ) : register.loading ? (
            <SkeletonRows rows={8} />
          ) : register.problem ? (
            <ErrorState problem={register.problem} what="this register" onRetry={register.reload} />
          ) : (
            <Text className="px-inset py-group text-center text-[14px] text-muted-foreground">No pupils in this class yet.</Text>
          )
        }
      />

      {showBar ? (
        <View className="absolute inset-x-0 border-t border-border bg-card p-item" style={{ bottom: dock }}>
          <View style={readable} className="gap-stack">
            {failure ? (
              <Text accessibilityLiveRegion="polite" className="text-[14px] text-destructive">
                {failure}
              </Text>
            ) : null}
            <Button onPress={submit} disabled={!dirty || saving} className={cn("min-h-[48px]", (!dirty || saving) && "opacity-50")}>
              {saving ? "Saving…" : "Submit register"}
            </Button>
          </View>
        </View>
      ) : null}

      <BottomSheet open={sheet === "class"} onClose={() => setSheet(null)} title={sheetYear ? `${sheetYear} — choose a class` : "Choose a year group"}>
        {classes.problem ? <ErrorState problem={classes.problem} what="the classes" onRetry={classes.reload} /> : null}
        {sheetYear ? (
          <View className="flex-row">
            <BackToYears onPress={() => setSheetYear(null)} />
          </View>
        ) : null}
        {classes.data ? (
          <YearClassPicker
            classes={classList}
            year={sheetYear}
            onYear={setSheetYear}
            selectedId={classId}
            onPick={(k) => {
              setSheet(null);
              onClassChange(k.id);
            }}
          />
        ) : null}
      </BottomSheet>

      <BottomSheet open={sheet === "period"} onClose={() => setSheet(null)} title="Period">
        {PERIODS.map((p) => (
          <SheetOption
            key={p.num}
            label={p.label}
            onPress={() => {
              setSheet(null);
              onPeriodChange(p.num);
            }}
            {...(p.num === period ? { selectedClassName: "bg-primary", selectedTextClassName: "text-primary-foreground" } : {})}
          />
        ))}
      </BottomSheet>

      <BottomSheet open={sheet === "all"} onClose={() => setSheet(null)} title="Set All">
        <SheetOption label="Present (/)" onPress={() => applyAll("/")} selectedClassName="bg-success" selectedTextClassName="text-success-foreground" />
        <SheetOption label="Late (L)" onPress={() => applyAll("L")} selectedClassName="bg-warning" selectedTextClassName="text-warning-foreground" />
        <SheetOption label="Other" onPress={() => setSheet("other")} />
      </BottomSheet>

      <BottomSheet open={sheet === "other"} onClose={() => setSheet(null)} title="Set All — Other">
        {OTHER_MARKS.map((m) => (
          <SheetOption key={m.code} code={m.code} label={m.label} onPress={() => applyAll(m.code)} />
        ))}
      </BottomSheet>

      <BottomSheet open={!!picking} onClose={() => setPickingId(null)} title={picking ? `${picking.firstName} ${picking.lastName}` : ""}>
        {MARK_CODES.map((m) => {
          const selected = !!picking && marks[picking.id] === m.code;
          const tone = markTone(m.code);
          return (
            <SheetOption
              key={m.code}
              code={m.code}
              label={m.label}
              onPress={() => picking && setMark(picking.id, m.code)}
              {...(selected ? { selectedClassName: toneFill[tone], selectedTextClassName: toneText[tone] } : {})}
            />
          );
        })}
        <Button
          variant="ghost"
          onPress={() => {
            if (picking) setMark(picking.id, null);
            setPickingId(null);
          }}
        >
          Clear mark
        </Button>
        <View className="flex-row gap-stack border-t border-border pt-item">
          <StepButton
            label="Previous"
            icon="chevron.left"
            disabled={pickingIndex <= 0}
            onPress={() => setPickingId(pupils[pickingIndex - 1]?.id ?? pickingId)}
          />
          <StepButton
            label="Next"
            icon="chevron.right"
            primary
            disabled={pickingIndex < 0 || pickingIndex >= total - 1}
            onPress={() => setPickingId(pupils[pickingIndex + 1]?.id ?? pickingId)}
          />
        </View>
      </BottomSheet>

      <BottomSheet open={!!info} onClose={() => setInfoId(null)} title={info ? `${info.firstName} ${info.lastName}` : "Pupil information"}>
        {info && info.codes.length > 0 ? (
          <View className="gap-stack pb-item">
            <Text className="text-[14px] font-semibold">Pupil codes</Text>
            <View className="flex-row flex-wrap gap-stack">
              {info.codes.map((code) => (
                <View key={code.code} className="rounded-[6px] border border-primary px-item py-[6px]">
                  <Text className="text-[14px] font-semibold text-primary">
                    {code.code} · {code.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        {info?.medicalNotes ? (
          <View className="gap-stack pb-item">
            <Text className="text-[14px] font-semibold">Medical notes</Text>
            <View className="rounded-[6px] bg-destructive/10 p-item">
              <Text className="text-[14px] text-destructive">{info.medicalNotes}</Text>
            </View>
          </View>
        ) : null}
        {info?.hasDetention ? <Text className="text-[14px]">Has an after-school detention to sit.</Text> : null}
      </BottomSheet>
    </View>
  );
}

function StepButton({
  label,
  icon,
  primary = false,
  disabled,
  onPress,
}: {
  label: string;
  icon: "chevron.left" | "chevron.right";
  primary?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const c = useThemeColors();
  const tint = primary ? c.primaryForeground : c.foreground;
  const arrow = <SymbolView {...symbolProps(icon)} size={16} tintColor={tint} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} pupil`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-[44px] flex-1 flex-row items-center justify-center gap-inline rounded-control active:opacity-70",
        primary ? "bg-primary" : "border border-input bg-card",
        disabled && "opacity-50",
      )}
    >
      {icon === "chevron.left" ? arrow : null}
      <Text className={cn("text-[15px] font-medium", primary ? "text-primary-foreground" : "text-foreground")}>{label}</Text>
      {icon === "chevron.right" ? arrow : null}
    </Pressable>
  );
}
