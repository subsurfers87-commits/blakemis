import { useRouter } from "expo-router";
import { FlatList, RefreshControl, View } from "react-native";

import { EmptyState } from "@/components/native";
import { Badge, PageHeader, Panel, TopBar } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { ChildPicker, useTabPadding } from "@/components/school/TabScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listBehaviour, type ListBehaviourOutput } from "@/lib/api.gen";
import { useMe } from "@/lib/me";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Event = ListBehaviourOutput["events"][number];

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function BehaviourTab() {
  const router = useRouter();
  const pad = useTabPadding();
  const c = useThemeColors();
  const { me, pupilId } = useMe();
  const staff = !!me?.isStaff;
  const log = useLoad(
    () => (staff ? listBehaviour() : pupilId ? listBehaviour({ pupilId }) : Promise.resolve({ events: [] })),
    [staff, pupilId],
    { onFocus: true },
  );
  const houses = log.data?.houses ?? [];

  return (
    <FlatList<Event>
      className="flex-1 bg-background"
      data={log.data?.events ?? []}
      keyExtractor={(e) => e.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={pad}
      refreshControl={<RefreshControl refreshing={log.refreshing} onRefresh={log.refresh} tintColor={c.primary} />}
      ListHeaderComponent={
        <View>
          <TopBar />
          <PageHeader
            title="Behaviour"
            subtitle={staff ? "Conduct log and inter-house leaderboard" : "Praise points and incidents"}
            {...(staff ? { action: <Button onPress={() => router.push("/behaviour-new")}>Log event</Button> } : {})}
          />
          <ChildPicker />
          {staff && log.data ? (
            houses.length > 0 ? (
              <View className="flex-row flex-wrap gap-item p-inset pb-0">
                {houses.map((h, i) => (
                  <Panel key={h.house} className="min-w-[140px] flex-1 basis-[45%] p-inset" accessible accessibilityLabel={`${h.house}: ${h.points} house points`}>
                    <View className="flex-row items-center gap-stack">
                      <Text className="flex-1 text-[14px] font-medium" numberOfLines={1}>
                        {h.house}
                      </Text>
                      <Badge variant={i === 0 ? "default" : "secondary"}>{`#${i + 1}`}</Badge>
                    </View>
                    <Text className="pt-stack text-[24px] font-semibold leading-[30px]" style={{ fontVariant: ["tabular-nums"] }}>
                      {h.points}
                    </Text>
                    <Text className="text-[12px] text-muted-foreground">house points</Text>
                  </Panel>
                ))}
              </View>
            ) : (
              <Text className="px-inset pt-inset text-[14px] text-muted-foreground">
                No houses yet — set a house on student records and totals will appear here.
              </Text>
            )
          ) : null}
          <View className="h-[4px]" />
        </View>
      }
      renderItem={({ item }) => {
        const positive = item.type === "Positive";
        const kind = item.type === "__unknown__" ? "Other" : item.type;
        return (
          <Panel className="mx-inset mt-item gap-inline p-inset">
            <View className="flex-row items-center gap-stack">
              <Text className="flex-1 text-[15px] font-semibold" numberOfLines={1}>
                {item.pupilName || "—"}
              </Text>
              <Badge variant={positive ? "success" : item.type === "Negative" ? "destructive" : "secondary"}>{kind}</Badge>
              <Text className="min-w-[28px] text-right text-[15px] font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
                {positive ? `+${item.points}` : `-${item.points}`}
              </Text>
            </View>
            {item.category ? <Text className="text-[14px]">{item.category}</Text> : null}
            {item.notes ? <Text className="text-[14px] text-muted-foreground">{item.notes}</Text> : null}
            <Text className="text-[12px] text-muted-foreground">
              {item.house ? `${when(item.createdAt)} · ${item.house}` : when(item.createdAt)}
            </Text>
          </Panel>
        );
      }}
      ListEmptyComponent={
        log.loading ? (
          <SkeletonRows />
        ) : log.problem ? (
          <ErrorState problem={log.problem} what="the behaviour log" onRetry={log.reload} />
        ) : staff ? (
          <EmptyState
            title="No behaviour events logged"
            description="Log praise points and incidents here."
            action={{ label: "Log first event", onPress: () => router.push("/behaviour-new") }}
          />
        ) : (
          <EmptyState title="Nothing logged yet" description="Praise points and incidents from teachers will appear here." />
        )
      }
    />
  );
}
