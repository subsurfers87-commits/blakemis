import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { AccountGate } from "@/components/school/Shell";
import { useMe } from "@/lib/me";
import { accent, accentTint, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const options = usePlatformTabsOptions();
  const { me } = useMe();
  // The tabs depend on who is signed in, so they wait for the account.
  if (!me) return <AccountGate />;
  return (
    <NativeTabs {...options} tintColor={accent} indicatorColor={accentTint} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name} hidden={!!tab.staffOnly && !me.isStaff}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
