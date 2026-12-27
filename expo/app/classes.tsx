import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ErrorState, RowLine, SkeletonRows } from "@/components/school/States";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { listClasses, type ListClassesOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type SchoolClass = ListClassesOutput["classes"][number];

export default function ClassesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const classes = useLoad(listClasses, []);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const all = classes.data?.classes ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((k) => `${k.code} ${k.subject} ${k.yearGroup ?? ""}`.toLowerCase().includes(q));
  }, [classes.data, query]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList<SchoolClass>
        className="flex-1 bg-background"
        data={rows}
        keyExtractor={(k) => k.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + 32 }}
        ListHeaderComponent={
          <View className="px-margin pb-item pt-stack">
            <Input
              accessibilityLabel="Search classes"
              placeholder="Search classes"
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              className="text-[17px]"
            />
          </View>
        }
        ItemSeparatorComponent={ClassLine}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.code}, ${item.subject}${item.mine ? ", your class" : ""}`}
            onPress={() => router.push({ pathname: "/register/[classId]", params: { classId: item.id } })}
            className="min-h-[64px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
          >
            <View className="flex-1 gap-inline">
              <Text className="text-[17px] font-semibold" numberOfLines={1}>
                {item.code}
              </Text>
              <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                {item.subject}
              </Text>
            </View>
            {item.mine ? <Text className="text-[13px] font-semibold text-primary">Yours</Text> : null}
            <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
          </Pressable>
        )}
        ListEmptyComponent={
          classes.loading ? (
            <SkeletonRows />
          ) : classes.problem ? (
            <ErrorState problem={classes.problem} what="the classes" onRetry={classes.reload} />
          ) : (
            <Text className="px-margin text-[17px] text-muted-foreground">
              {query.trim() ? "No class matches that search." : "No classes have been set up yet. They are added on the BlakeMIS website."}
            </Text>
          )
        }
      />
    </KeyboardAvoidingView>
  );
}

function ClassLine() {
  return <RowLine inset={20} />;
}
