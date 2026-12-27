import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** A panel that rises from the bottom edge for a short choice, like the website's mobile sheets. */
export function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} className="bg-black/40" />
        <View className="rounded-t-hero bg-background" style={{ maxHeight: "85%", paddingBottom: insets.bottom + 16 }}>
          <View style={readable} className="flex-row items-center gap-item pl-margin pr-stack pt-stack">
            <Text accessibilityRole="header" className="flex-1 text-[17px] font-semibold" numberOfLines={1}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
            >
              <SymbolView {...symbolProps("xmark")} size={20} tintColor={c.mutedForeground} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 4, gap: 8 }}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** One full-width choice in a sheet: an optional code letter, then its words. */
export function SheetOption({
  code,
  label,
  onPress,
  selectedClassName,
  selectedTextClassName,
}: {
  code?: string;
  label: string;
  onPress: () => void;
  /** Fill and text classes when this is the current choice. */
  selectedClassName?: string;
  selectedTextClassName?: string;
}) {
  const selected = !!selectedClassName;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={code ? `${code}, ${label}` : label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`min-h-[48px] flex-row items-center gap-item rounded-control px-inset active:opacity-70 ${selectedClassName ?? "bg-muted"}`}
    >
      {code ? <Text className={`w-[24px] text-[17px] font-bold ${selectedTextClassName ?? "text-foreground"}`}>{code}</Text> : null}
      <Text className={`flex-1 text-[17px] ${selectedTextClassName ?? "text-foreground"}`}>{label}</Text>
    </Pressable>
  );
}
