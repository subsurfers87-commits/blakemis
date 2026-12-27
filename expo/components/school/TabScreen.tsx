import { Pressable, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { useMe } from "@/lib/me";
import { cn } from "@/lib/utils";

/** Padding for a tab's scroll content. The top bar covers the top edge itself; the iPhone tab bar insets the bottom, Android and Quick view do not. */
export function useTabPadding() {
  const clearance = useTabBarClearance();
  return { ...readable, paddingBottom: clearance + 32 };
}

/** For a parent with several children: which child the tab shows. */
export function ChildPicker() {
  const { me, pupilId, choosePupil } = useMe();
  if (!me || me.pupilId || me.children.length < 2) return null;
  return (
    <View className="flex-row flex-wrap gap-stack px-inset pt-inset" accessibilityRole="tablist">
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
