import type { AndroidSymbol, SFSymbol } from "expo-symbols";

/** The app's places, in order. Both tab layouts map over this list. */
export const tabs: {
  name: string;
  title: string;
  sf: SFSymbol | { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}[] = [
  { name: "index", title: "Today", sf: "checklist", md: "checklist", web: "checklist" },
  { name: "timetable", title: "Timetable", sf: "calendar", md: "calendar_today", web: "calendar_today" },
  { name: "behaviour", title: "Behaviour", sf: { default: "star", selected: "star.fill" }, md: "star", web: "star" },
];

/** The logo's gold, and a light tint of it for Android's selected-tab pill. */
export const accent = "#b8860b";
export const accentTint = "#f4ead0";
