import { useRouter } from "expo-router";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { EmptyState } from "@/components/native";
import { Badge, PageHeader, TopBar } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { ChildPicker, useTabPadding } from "@/components/school/TabScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listHomework, type ListHomeworkOutput } from "@/lib/api.gen";
import { dueLabel } from "@/lib/homework";
import { useMe } from "@/lib/me";
import { isoDate } from "@/lib/school";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Homework = ListHomeworkOutput["homework"][number];

export default function HomeworkTab() {
  const router = useRouter();
  const pad = useTabPadding();
  const c = useThemeColors();
  const { me, pupilId } = useMe();
  const staff = !!me?.isStaff;
  const today = isoDate(new Date());
  const list = useLoad(
    () => (staff ? listHomework() : pupilId ? listHomework({ pupilId }) : Promise.resolve({ homework: [] })),
    [staff, pupilId],
    { onFocus: true },
  );

  return (
    <FlatList<Homework>
      className="flex-1 bg-background"
      data={list.data?.homework ?? []}
      keyExtractor={(h) => h.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={pad}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={c.primary} />}
      ListHeaderComponent={
        <View>
          <TopBar />
          <PageHeader
            title="Homework"
            subtitle={staff ? "Assignments, submission tracker and markbook" : "Homework set for your classes"}
            {...(staff ? { action: <Button onPress={() => router.push("/homework-new")}>Set homework</Button> } : {})}
          />
          <ChildPicker />
          <View className="h-[4px]" />
        </View>
      }
      renderItem={({ item }) => {
        const due = dueLabel(item.dueDate, today);
        const body = (
          <>
            <View className="flex-row items-start gap-stack">
              <Text className="flex-1 text-[15px] font-semibold">{item.title}</Text>
              <Badge variant={due.tone}>{due.text}</Badge>
            </View>
            <Text className="pt-inline text-[12px] text-muted-foreground">
              {item.classCode} · {item.durationMins ?? "—"} mins · {item.maxMarks ?? "—"} marks
            </Text>
            {item.mine ? (
              <View className="gap-inline pt-stack">
                {item.description ? <Text className="text-[14px]">{item.description}</Text> : null}
                <View className="flex-row items-center gap-stack pt-inline">
                  <Badge variant={item.mine.status === "Pending" ? "secondary" : "success"}>
                    {item.mine.status === "__unknown__" ? "Other" : item.mine.status}
                  </Badge>
                  {item.mine.grade !== null ? (
                    <Text className="text-[14px] font-semibold">
                      {item.mine.grade}
                      {item.maxMarks ? ` / ${item.maxMarks}` : ""}
                    </Text>
                  ) : null}
                </View>
                {item.mine.feedback ? <Text className="text-[14px] text-muted-foreground">{item.mine.feedback}</Text> : null}
              </View>
            ) : null}
          </>
        );
        return staff ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.classCode}, ${due.text}`}
            onPress={() => router.push({ pathname: "/homework/[id]", params: { id: item.id } })}
            className="mx-inset mt-item rounded-control border border-border bg-card p-item active:border-primary"
          >
            {body}
          </Pressable>
        ) : (
          <View className="mx-inset mt-item rounded-control border border-border bg-card p-item">{body}</View>
        );
      }}
      ListEmptyComponent={
        list.loading ? (
          <SkeletonRows />
        ) : list.problem ? (
          <ErrorState problem={list.problem} what="the homework" onRetry={list.reload} />
        ) : staff ? (
          <EmptyState
            title="No homework set yet"
            description="Create your first assignment with a due date, duration and max marks."
            action={{ label: "Create assignment", onPress: () => router.push("/homework-new") }}
          />
        ) : (
          <EmptyState title="No homework yet" description="Homework your teachers set will appear here." />
        )
      }
    />
  );
}
