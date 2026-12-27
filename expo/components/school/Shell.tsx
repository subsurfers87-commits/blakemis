import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useMe } from "@/lib/me";
import { signOut } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { ErrorState, SkeletonRows } from "./States";

/** The strip at the top of every main page, as on the website: the crest, the name, your profile and sign out. */
export function TopBar() {
  const router = useRouter();
  const c = useThemeColors();
  return (
    <View className="flex-row items-center gap-stack border-b border-border bg-card pl-inset pr-stack">
      <Image source={require("../../assets/logo.png")} style={{ width: 28, height: 28 }} contentFit="contain" accessibilityLabel="BlakeMIS logo" />
      <Text className="flex-1 text-[15px] font-semibold">BlakeMIS</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="My profile"
        onPress={() => router.push("/profile")}
        className="min-h-[48px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("person.circle")} size={22} tintColor={c.foreground} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={() => void signOut()}
        className="min-h-[48px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("rectangle.portrait.and.arrow.right")} size={20} tintColor={c.foreground} />
      </Pressable>
    </View>
  );
}

/** A page's title band, as on the website. */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center gap-item border-b border-border bg-card px-inset py-inset">
      <View className="min-w-[160px] flex-1 gap-inline">
        <Text accessibilityRole="header" className="text-[20px] font-semibold leading-[26px] tracking-tight">
          {title}
        </Text>
        {subtitle ? <Text className="text-[14px] text-muted-foreground">{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

/** A white bordered card, as on the website. */
export function Panel({ className, ...props }: ViewProps) {
  return <View className={cn("rounded-control border border-border bg-card", className)} {...props} />;
}

const badgeFill = {
  default: "bg-primary",
  secondary: "bg-secondary",
  success: "bg-success",
  destructive: "bg-destructive",
  outline: "border border-primary",
} as const;
const badgeText = {
  default: "text-primary-foreground",
  secondary: "text-secondary-foreground",
  success: "text-success-foreground",
  destructive: "text-destructive-foreground",
  outline: "text-primary",
} as const;

export function Badge({ children, variant = "default" }: { children: string; variant?: keyof typeof badgeFill }) {
  return (
    <View className={cn("rounded-[6px] px-[8px] py-[2px]", badgeFill[variant])}>
      <Text className={cn("text-[12px] font-semibold", badgeText[variant])}>{children}</Text>
    </View>
  );
}

/** A field that opens a list of choices, like the website's drop-downs. */
export function SelectButton({ label, value, placeholder, onPress }: { label: string; value: string | null; placeholder: string; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? placeholder}`}
      onPress={onPress}
      className="min-h-[44px] flex-1 flex-row items-center gap-stack rounded-control border border-input bg-background px-item active:opacity-70"
    >
      <Text className={cn("flex-1 text-[15px]", value ? "text-foreground" : "text-muted-foreground")} numberOfLines={1}>
        {value ?? placeholder}
      </Text>
      <SymbolView {...symbolProps("chevron.down")} size={16} tintColor={c.mutedForeground} />
    </Pressable>
  );
}

/** A small label above a form control. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-inline">
      <Text className="text-[13px] font-medium text-foreground">{label}</Text>
      {children}
    </View>
  );
}

/** Shown in place of the tabs while the account loads, or when it cannot be read. */
export function AccountGate() {
  const insets = useSafeAreaInsets();
  const { problem, reload } = useMe();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <TopBar />
      {problem ? <ErrorState problem={problem} what="your account" onRetry={reload} /> : <SkeletonRows />}
    </View>
  );
}
