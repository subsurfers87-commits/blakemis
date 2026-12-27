import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f8fafc",
    foreground: "#0f172a",
    card: "#ffffff",
    cardForeground: "#0f172a",
    primary: "#cf941c",
    primaryForeground: "#2a1e08",
    secondary: "#f1f5f9",
    secondaryForeground: "#0f172a",
    muted: "#f1f5f9",
    mutedForeground: "#5b687d",
    destructive: "#dc2626",
    destructiveForeground: "#ffffff",
    success: "#0d9468",
    successForeground: "#ffffff",
    warning: "#f5a524",
    warningForeground: "#3d2a05",
    info: "#2a7fc4",
    infoForeground: "#ffffff",
    accent: "#fdf1d5",
    accentForeground: "#7a5410",
    border: "#e2e8f0",
    input: "#e2e8f0",
  },
  dark: {
    background: "#0b1020",
    foreground: "#f1f5f9",
    card: "#151b2e",
    cardForeground: "#f1f5f9",
    primary: "#e0b040",
    primaryForeground: "#1a1203",
    secondary: "#202840",
    secondaryForeground: "#f1f5f9",
    muted: "#202840",
    mutedForeground: "#9aa5b8",
    destructive: "#ff5a52",
    destructiveForeground: "#1a0504",
    success: "#3ccb8b",
    successForeground: "#04160d",
    warning: "#fbb740",
    warningForeground: "#2e2003",
    info: "#58a6e8",
    infoForeground: "#06192b",
    accent: "#3a2c0e",
    accentForeground: "#f0c86e",
    border: "#262e45",
    input: "#262e45",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
