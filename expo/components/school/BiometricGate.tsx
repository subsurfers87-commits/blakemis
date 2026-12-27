import { Image } from "expo-image";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { askBiometric, biometricLockOn, setBiometricLock, shouldRelock } from "@/lib/biometrics";
import { signOut } from "@/lib/supabase-auth";

/**
 * Holds the app behind the phone's face or fingerprint prompt for an account that switched this on:
 * when the app opens, and when it comes back after a while away.
 */
export function BiometricGate({ userId, children }: { userId: string | null; children: ReactNode }) {
  // null while the saved choice is read, so nothing shows before the lock can.
  const [locked, setLocked] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const enabled = useRef(false);
  const leftAt = useRef<number | null>(null);
  const lastUser = useRef<string | null>(null);

  const ask = useCallback(async () => {
    setAsking(true);
    const ok = await askBiometric();
    setAsking(false);
    if (ok) setLocked(false);
  }, []);

  useEffect(() => {
    let live = true;
    if (!userId) {
      // Signing out switches the lock off, so the next person on this phone isn't held by it.
      if (lastUser.current) void setBiometricLock(lastUser.current, false).catch(() => {});
      lastUser.current = null;
      enabled.current = false;
      setLocked(false);
      return;
    }
    // Signing in just proved who this is; only a saved session from an earlier launch is locked.
    const fresh = lastUser.current === null && locked === false;
    lastUser.current = userId;
    void biometricLockOn(userId).then((on) => {
      if (!live) return;
      enabled.current = on;
      setLocked(on && !fresh);
      if (on && !fresh) void ask();
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        leftAt.current = Date.now();
        return;
      }
      if (state !== "active") return;
      const away = leftAt.current;
      leftAt.current = null;
      const user = lastUser.current;
      if (!user || !shouldRelock(away, Date.now())) return;
      // Read again: the switch in My profile may have changed since launch.
      void biometricLockOn(user).then((on) => {
        enabled.current = on;
        if (!on) return;
        setLocked(true);
        void ask();
      });
    });
    return () => sub.remove();
  }, [ask]);

  const covered = locked !== false;

  return (
    <View style={{ flex: 1 }}>
      {/* The app stays mounted under the lock, so an unsaved register is still there after unlocking. */}
      <View style={{ flex: 1 }} accessibilityElementsHidden={covered} importantForAccessibility={covered ? "no-hide-descendants" : "auto"}>
        {children}
      </View>
      {covered ? <LockScreen waiting={locked === null} asking={asking} onUnlock={() => void ask()} /> : null}
    </View>
  );
}

function LockScreen({ waiting, asking, onUnlock }: { waiting: boolean; asking: boolean; onUnlock: () => void }) {
  const insets = useSafeAreaInsets();
  if (waiting) return <View style={StyleSheet.absoluteFill} className="bg-background" />;
  return (
    <View
      style={[StyleSheet.absoluteFill, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      className="items-center justify-center gap-inset bg-background px-margin"
    >
      <Image source={require("../../assets/logo.png")} style={{ width: 72, height: 72 }} contentFit="contain" accessibilityLabel="BlakeMIS logo" />
      <View className="items-center gap-inline">
        <Text accessibilityRole="header" className="text-[20px] font-semibold">
          BlakeMIS is locked
        </Text>
        <Text className="text-center text-[14px] text-muted-foreground">Unlock with your face or fingerprint to carry on.</Text>
      </View>
      <View className="w-full max-w-[320px] gap-stack">
        <Button onPress={onUnlock} disabled={asking} className="min-h-[48px]">
          {asking ? "Checking…" : "Unlock"}
        </Button>
        <Button variant="ghost" onPress={() => void signOut()}>
          Sign out and use my password
        </Button>
      </View>
    </View>
  );
}
