import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { AccountGate } from "@/components/school/Shell";
import { useMe } from "@/lib/me";
import { accent, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const { me } = useMe();
  if (!me) return <AccountGate />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: accent }} tabBar={(props) => <FloatingTabBar {...props} />}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.web }} tintColor={color} size={size} />,
            ...(tab.staffOnly && !me.isStaff ? { href: null } : {}),
          }}
        />
      ))}
    </Tabs>
  );
}
