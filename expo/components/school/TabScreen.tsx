import type { ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { useMe } from "@/lib/me";
import { cn } from "@/lib/utils";

/** Padding for a tab's scroll content: the iPhone tab bar insets it itself; Android and Quick view do not. */
export function useTabPadding() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return { ...readable, paddingTop: Platform.OS === "ios" ? 0 : insets.top, paddingBottom: clearance + 32 };
}

export function TabTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-item px-margin pb-stack pt-item">
      <Text accessibilityRole="header" className="flex-1 text-[34px] font-bold leading-[41px] tracking-tight" numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

/** For a parent with several children: which child the tab shows. */
export function ChildPicker() {
  const { me, pupilId, choosePupil } = useMe();
  if (!me || me.pupilId || me.children.length < 2) return null;
  return (
    <View className="flex-row flex-wrap gap-stack px-margin pb-item" accessibilityRole="tablist">
      {me.children.map((child) => {
        const selected = child.id === pupilId;
        return (
          <Pressable
            key={child.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => choosePupil(child.id)}
            className={cn("min-h-[44px] items-center justify-center rounded-control px-inset active:opacity-70", selected ? "bg-primary" : "bg-muted")}
          >
            <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>{child.firstName}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
