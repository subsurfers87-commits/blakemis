import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, RefreshControl, ScrollView, View } from "react-native";

import { EmptyState } from "@/components/native";
import { PupilSummary } from "@/components/school/PupilSummary";
import { Badge, PageHeader, Panel, TopBar } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { useTabPadding } from "@/components/school/TabScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getDashboard, listLessons, type GetMeOutput } from "@/lib/api.gen";
import { useMe } from "@/lib/me";
import { isoDate, longDate, periodLabel } from "@/lib/school";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Child = GetMeOutput["children"][number];

export default function HomeScreen() {
  const { me } = useMe();
  if (!me) return null;
  return me.isStaff ? <StaffHome firstName={me.fullName.split(" ")[0] ?? ""} /> : <FamilyHome me={me} />;
}

function StaffHome({ firstName }: { firstName: string }) {
  const router = useRouter();
  const pad = useTabPadding();
  const c = useThemeColors();
  const date = isoDate(new Date());
  const school = useLoad(() => getDashboard({ date }), [date], { onFocus: true });
  const lessons = useLoad(() => listLessons({ date }), [date], { onFocus: true });
  const d = school.data;
  const rows = lessons.data?.lessons ?? [];

  const stats: { label: string; value: number; icon: Parameters<typeof symbolProps>[0]; onPress?: () => void }[] = [
    { label: "Students on roll", value: d?.pupilsOnRoll ?? 0, icon: "person.2" },
    { label: "Teaching classes", value: d?.classes ?? 0, icon: "books.vertical", onPress: () => router.push("/classes") },
    { label: "Detentions today", value: d?.detentionsToday ?? 0, icon: "clock" },
    { label: "Marks recorded today", value: d?.marksToday ?? 0, icon: "flame", onPress: () => router.navigate("/register") },
  ];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={pad}
      refreshControl={
        <RefreshControl
          refreshing={school.refreshing}
          onRefresh={() => {
            school.refresh();
            lessons.refresh();
          }}
          tintColor={c.primary}
        />
      }
    >
      <TopBar />
      <PageHeader
        title={firstName ? `Good day, ${firstName}` : "Good day"}
        subtitle={`${longDate(date)} ${date.slice(0, 4)}`}
        action={<Button onPress={() => router.navigate("/register")}>Take register</Button>}
      />

      {school.problem && !d ? (
        <ErrorState problem={school.problem} what="today's figures" onRetry={school.reload} />
      ) : (
        <View className="gap-inset p-inset">
          <View className="flex-row flex-wrap gap-item">
            {stats.map((s) => {
              const body = (
                <>
                  <View className="flex-row items-start gap-stack">
                    <Text className="flex-1 text-[12px] font-medium uppercase tracking-wide text-muted-foreground">{s.label}</Text>
                    <SymbolView {...symbolProps(s.icon)} size={16} tintColor={c.primary} />
                  </View>
                  <Text className="pt-stack text-[24px] font-semibold leading-[30px]" style={{ fontVariant: ["tabular-nums"] }}>
                    {d ? String(s.value) : "–"}
                  </Text>
                </>
              );
              return s.onPress ? (
                <Pressable
                  key={s.label}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.label}: ${s.value}`}
                  onPress={s.onPress}
                  className="min-w-[140px] flex-1 basis-[45%] rounded-control border border-border bg-card p-inset active:border-primary"
                >
                  {body}
                </Pressable>
              ) : (
                <Panel key={s.label} className="min-w-[140px] flex-1 basis-[45%] p-inset" accessible accessibilityLabel={`${s.label}: ${s.value}`}>
                  {body}
                </Panel>
              );
            })}
          </View>

          <Panel className="p-inset">
            <Text accessibilityRole="header" className="text-[14px] font-semibold">
              My lessons today
            </Text>
            {lessons.problem && !lessons.data ? (
              <Text className="pt-item text-[14px] text-muted-foreground">Today's lessons couldn't be loaded. Pull down to try again.</Text>
            ) : !lessons.data ? (
              <Text className="pt-item text-[14px] text-muted-foreground">Loading…</Text>
            ) : rows.length === 0 ? (
              <Text className="pt-item text-[14px] text-muted-foreground">
                Nothing is timetabled for you today. You can still take a register for any class.
              </Text>
            ) : (
              <View className="pt-stack">
                {rows.map((l) => (
                  <Pressable
                    key={l.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${periodLabel(l.period)}, ${l.classCode}, ${l.subject}, ${l.submitted ? "register submitted" : "register to take"}`}
                    onPress={() => router.push({ pathname: "/register/[classId]", params: { classId: l.classId, period: String(l.period), date } })}
                    className="min-h-[48px] flex-row items-center gap-item active:opacity-60"
                  >
                    <Text className="w-[56px] text-[13px] font-semibold text-muted-foreground">{periodLabel(l.period)}</Text>
                    <Text className="flex-1 text-[15px]" numberOfLines={1}>
                      {l.classCode} · {l.subject}
                    </Text>
                    {l.submitted ? <Badge variant="success">Submitted</Badge> : <Badge variant="secondary">To take</Badge>}
                  </Pressable>
                ))}
              </View>
            )}
          </Panel>

          <Panel className="p-inset">
            <Text accessibilityRole="header" className="text-[14px] font-semibold">
              Inter-house leaderboard
            </Text>
            <View className="gap-stack pt-inset">
              {(d?.houses ?? []).map((h, i) => (
                <View key={h.house} className="flex-row items-center gap-stack">
                  <Badge variant={i === 0 ? "default" : "secondary"}>{String(i + 1)}</Badge>
                  <Text className="flex-1 text-[14px]" numberOfLines={1}>
                    {h.house}
                  </Text>
                  <Text className="text-[14px] font-semibold">{h.points} pts</Text>
                </View>
              ))}
              {d && d.houses.length === 0 ? (
                <Text className="text-[14px] text-muted-foreground">
                  No houses yet — set a house on student records and totals will appear here.
                </Text>
              ) : null}
            </View>
          </Panel>

          <Panel className="p-inset">
            <Text accessibilityRole="header" className="text-[14px] font-semibold">
              Attendance today
            </Text>
            <View className="flex-row flex-wrap items-baseline gap-stack pt-inset">
              <Text className="text-[30px] font-semibold leading-[36px]" style={{ fontVariant: ["tabular-nums"] }}>
                {d ? String(d.presentToday) : "–"}
              </Text>
              <Text className="text-[16px] text-muted-foreground">of {d?.marksToday ?? 0} marks present</Text>
            </View>
            <Text className="pt-stack text-[14px] text-muted-foreground">Marks are counted as they are saved from class registers.</Text>
          </Panel>
        </View>
      )}
    </ScrollView>
  );
}

function FamilyHome({ me }: { me: GetMeOutput }) {
  const router = useRouter();
  const pad = useTabPadding();
  const c = useThemeColors();
  const only = me.pupilId ?? (me.children.length === 1 ? me.children[0]?.id : undefined);
  const top = (
    <>
      <TopBar />
      <PageHeader title={me.pupilId ? "My page" : "My children"} {...(me.fullName ? { subtitle: me.fullName } : {})} />
    </>
  );

  if (only) return <PupilSummary pupilId={only} timetable={false} header={top} contentContainerStyle={pad} />;

  return (
    <FlatList<Child>
      className="flex-1 bg-background"
      data={me.children}
      keyExtractor={(k) => k.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={pad}
      ListHeaderComponent={top}
      ListEmptyComponent={
        <EmptyState title="No pupil linked yet" description="Ask the school office to link this account to a pupil, then sign in again." />
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: "/pupil/[pupilId]", params: { pupilId: item.id } })}
          className="mx-inset mt-item min-h-[64px] flex-row items-center gap-item rounded-control border border-border bg-card p-inset active:border-primary"
        >
          <View className="flex-1 gap-inline">
            <Text className="text-[16px] font-semibold">
              {item.firstName} {item.lastName}
            </Text>
            {item.yearGroup ? <Text className="text-[14px] text-muted-foreground">{item.yearGroup}</Text> : null}
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
        </Pressable>
      )}
    />
  );
}
