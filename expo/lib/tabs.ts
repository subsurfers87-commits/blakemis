import type { AndroidSymbol, SFSymbol } from "expo-symbols";

/** The app's places, in the website's order. Both tab layouts map over this list. */
export const tabs: {
  name: string;
  title: string;
  sf: SFSymbol | { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
  /** Shown to teachers and admins only. */
  staffOnly?: boolean;
}[] = [
  { name: "index", title: "Home", sf: { default: "house", selected: "house.fill" }, md: "home", web: "home" },
  { name: "timetable", title: "Timetable", sf: "calendar", md: "calendar_today", web: "calendar_today" },
  { name: "register", title: "Register", sf: "checklist", md: "checklist", web: "checklist", staffOnly: true },
  {
    name: "behaviour",
    title: "Behaviour",
    sf: { default: "flame", selected: "flame.fill" },
    md: "local_fire_department",
    web: "local_fire_department",
  },
  { name: "homework", title: "Homework", sf: { default: "book", selected: "book.fill" }, md: "menu_book", web: "menu_book" },
];

/** The logo's gold, and a light tint of it for Android's selected-tab pill. */
export const accent = "#cf941c";
export const accentTint = "#fdf1d5";
