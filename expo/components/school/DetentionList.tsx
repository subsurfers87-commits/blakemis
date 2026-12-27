import { useRouter } from "expo-router";
import { type ReactElement, useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, View, type ViewStyle } from "react-native";

import { DateField, EmptyState } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listDetentions, setDetentionStatus, type ListDetentionsOutput, type SetDetentionStatusInput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { isoDate, longDate } from "@/lib/school";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

import { BottomSheet, SheetOption } from "./BottomSheet";
import { Badge, Panel } from "./Shell";
import { ErrorState, SkeletonRows } from "./States";

type Detention = ListDetentionsOutput["detentions"][number];
type Status = SetDetentionStatusInput["status"];

const STATUSES: Status[] = ["Pending", "Attended", "Late", "Failed to Attend", "Rescheduled"];
const tone = (status: Detention["status"]) =>
  status === "Attended" ? "success" : status === "Late" ? "default" : status === "Failed to Attend" ? "destructive" : "secondary";
const words = (status: Detention["status"]) => (status === "__unknown__" ? "Other" : status);

/** After-school detentions: staff see one day's list and record who came; families see their pupil's. */
export function DetentionList({ staff, pupilId, header, contentStyle }: { staff: boolean; pupilId: string | null; header: ReactElement; contentStyle: ViewStyle }) {
  const router = useRouter();
  const c = useThemeColors();
  const toast = useToast();
  const [day, setDay] = useState(() => new Date());
  const date = isoDate(day);
  const list = useLoad(
    () => (staff ? listDetentions({ date }) : pupilId ? listDetentions({ pupilId }) : Promise.resolve({ detentions: [] })),
    [staff, date, pupilId],
    { onFocus: true },
  );
  const [rows, setRows] = useState<Detention[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => setRows(list.data?.detentions ?? []), [list.data]);
  const editing = rows.find((r) => r.id === editingId) ?? null;
  const came = rows.filter((r) => r.status === "Attended" || r.status === "Late").length;
  const issue = () => router.push({ pathname: "/detention-new", params: { date } });

  async function mark(row: Detention, status: Status) {
    setEditingId(null);
    if (row.status === status) return;
    tick();
    setRows((now) => now.map((r) => (r.id === row.id ? { ...r, status } : r)));
    try {
      await setDetentionStatus({ id: row.id, status });
    } catch {
      setRows((now) => now.map((r) => (r.id === row.id ? { ...r, status: row.status } : r)));
      toast.show({ message: "That wasn't saved. Check your connection and try again." });
    }
  }

  return (
    <>
      <FlatList<Detention>
        className="flex-1 bg-background"
        data={rows}
        keyExtractor={(d) => d.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={contentStyle}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={c.primary} />}
        ListHeaderComponent={
          <View>
            {header}
            {staff ? (
              <View className="mx-item mt-item gap-inline rounded-control border border-border bg-card px-item py-inline">
                <DateField label="After-school detention on" value={day} onChange={setDay} />
                {list.data ? (
                  <Text className="pb-stack text-[13px] font-semibold text-success">
                    {came} of {rows.length} present
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const body = (
            <>
              <View className="flex-row items-center gap-stack">
                <Text className="flex-1 text-[15px] font-semibold" numberOfLines={1}>
                  {staff ? item.pupilName || "—" : longDate(item.date)}
                </Text>
                <Badge variant={tone(item.status)}>{words(item.status)}</Badge>
              </View>
              {staff && item.yearGroup ? <Text className="text-[13px] text-muted-foreground">{item.yearGroup}</Text> : null}
              {item.reason ? <Text className="text-[14px]">{item.reason}</Text> : null}
            </>
          );
          return staff ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.pupilName}, ${words(item.status)}. Change attendance`}
              onPress={() => setEditingId(item.id)}
              className="mx-item mt-stack min-h-[52px] justify-center gap-inline rounded-control border border-border bg-card p-item active:border-primary"
            >
              {body}
            </Pressable>
          ) : (
            <Panel className="mx-item mt-stack gap-inline p-item">{body}</Panel>
          );
        }}
        ListEmptyComponent={
          list.loading ? (
            <SkeletonRows />
          ) : list.problem ? (
            <ErrorState problem={list.problem} what="the detentions" onRetry={list.reload} />
          ) : staff ? (
            <EmptyState
              title="No detentions on this day"
              description="Pupils given an after-school detention for this date appear here."
              action={{ label: "Issue detention", onPress: issue }}
            />
          ) : (
            <EmptyState title="No detentions" description="After-school detentions set by teachers will appear here." />
          )
        }
      />
      <BottomSheet open={!!editing} onClose={() => setEditingId(null)} title={editing?.pupilName ?? ""}>
        {STATUSES.map((status) => (
          <SheetOption
            key={status}
            label={status}
            onPress={() => editing && void mark(editing, status)}
            {...(editing?.status === status ? { selectedClassName: "bg-primary", selectedTextClassName: "text-primary-foreground" } : {})}
          />
        ))}
      </BottomSheet>
    </>
  );
}
