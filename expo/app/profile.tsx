import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Toggle } from "@/components/native";
import { Badge, Field, Panel } from "@/components/school/Shell";
import { ErrorState, SkeletonRows } from "@/components/school/States";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { changePassword } from "@/lib/account";
import { getProfile, updateProfile } from "@/lib/api.gen";
import { askBiometric, biometricLockOn, biometricSupport, setBiometricLock, type BiometricSupport } from "@/lib/biometrics";
import { readable } from "@/lib/layout";
import { useMe } from "@/lib/me";
import { keyboardScrollProps } from "@/lib/motion";
import { signOut, useSession } from "@/lib/supabase-auth";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

const field = "border border-input bg-background";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const me = useMe();
  const profile = useLoad(getProfile, []);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"profile" | "password" | null>(null);
  const [failure, setFailure] = useState<{ where: "profile" | "password"; text: string } | null>(null);

  const userId = useSession().session?.user.id ?? null;
  const [support, setSupport] = useState<BiometricSupport | null>(null);
  const [lockOn, setLockOn] = useState(false);

  useEffect(() => {
    let live = true;
    void biometricSupport().then((s) => live && setSupport(s));
    if (userId) void biometricLockOn(userId).then((on) => live && setLockOn(on));
    return () => {
      live = false;
    };
  }, [userId]);

  async function changeLock(on: boolean) {
    if (!userId) return;
    // Switching it on asks once, so nobody is locked behind a prompt that doesn't work for them.
    if (on && !(await askBiometric())) {
      toast.show({ message: "Unlock wasn't switched on because the check didn't pass." });
      return;
    }
    try {
      await setBiometricLock(userId, on);
      setLockOn(on);
    } catch {
      toast.show({ message: "That setting couldn't be saved on this phone." });
    }
  }

  useEffect(() => {
    if (!profile.data) return;
    setName(profile.data.fullName);
    setDepartment(profile.data.department ?? "");
  }, [profile.data]);

  async function saveProfile() {
    if (busy || !name.trim()) return;
    setBusy("profile");
    setFailure(null);
    try {
      await updateProfile({ fullName: name.trim(), ...(department.trim() ? { department: department.trim() } : {}) });
      toast.show({ message: "Profile updated" });
      me.reload();
    } catch {
      setFailure({ where: "profile", text: "Your profile wasn't saved. Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  }

  async function savePassword() {
    if (busy || password.length < 6) return;
    setBusy("password");
    setFailure(null);
    try {
      await changePassword(password);
      setPassword("");
      toast.show({ message: "Password changed" });
    } catch {
      setFailure({ where: "password", text: "Your password wasn't changed. Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        {...keyboardScrollProps}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: 16, paddingBottom: insets.bottom + 32, gap: 16 }}
      >
        {!profile.data ? (
          profile.problem ? (
            <ErrorState problem={profile.problem} what="your profile" onRetry={profile.reload} />
          ) : (
            <SkeletonRows rows={3} />
          )
        ) : (
          <>
            {profile.data.email ? <Text className="text-[14px] text-muted-foreground">{profile.data.email}</Text> : null}
            <Panel className="gap-item p-inset">
              {profile.data.roles.length > 0 ? (
                <View className="flex-row flex-wrap gap-inline">
                  {profile.data.roles.map((r) => (
                    <Badge key={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</Badge>
                  ))}
                </View>
              ) : null}
              <Field label="Full name">
                <Input value={name} onChangeText={setName} maxLength={100} autoComplete="name" accessibilityLabel="Full name" className={field} />
              </Field>
              <Field label="Department">
                <Input
                  value={department}
                  onChangeText={setDepartment}
                  maxLength={100}
                  placeholder="e.g. Mathematics"
                  accessibilityLabel="Department"
                  className={field}
                />
              </Field>
              {failure?.where === "profile" ? <Text className="text-[14px] text-destructive">{failure.text}</Text> : null}
              <Button onPress={saveProfile} disabled={!name.trim() || busy !== null} className={cn((!name.trim() || busy !== null) && "opacity-50")}>
                {busy === "profile" ? "Saving…" : "Save changes"}
              </Button>
            </Panel>

            <Panel className="gap-item p-inset">
              <Text accessibilityRole="header" className="text-[14px] font-semibold">
                Change password
              </Text>
              <Input
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                placeholder="New password"
                accessibilityLabel="New password"
                className={field}
              />
              {failure?.where === "password" ? <Text className="text-[14px] text-destructive">{failure.text}</Text> : null}
              <Button
                onPress={savePassword}
                disabled={password.length < 6 || busy !== null}
                className={cn((password.length < 6 || busy !== null) && "opacity-50")}
              >
                {busy === "password" ? "Updating…" : "Update password"}
              </Button>
            </Panel>
          </>
        )}
        <Panel className="gap-inline px-inset py-item">
          <Toggle
            label="Face or fingerprint unlock"
            detail="Ask when the app opens, and after 5 minutes away"
            value={lockOn}
            onChange={(on) => void changeLock(on)}
            disabled={support !== "ready" || !userId}
          />
          {support === "not-set-up" ? (
            <Text className="text-[13px] text-muted-foreground">Set up Face ID or a fingerprint in this phone's settings first.</Text>
          ) : support === "unavailable" ? (
            <Text className="text-[13px] text-muted-foreground">Not available here. It works in the app installed on an iPhone or Android phone.</Text>
          ) : null}
        </Panel>
        <Button variant="tinted" onPress={() => void signOut()}>
          Sign out
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
