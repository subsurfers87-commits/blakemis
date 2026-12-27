import { Image } from "expo-image";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { toLoginEmail } from "@/lib/school";
import { signIn } from "@/lib/supabase-auth";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const passwordRef = useRef<TextInputInstance>(null);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (!login.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The root layout moves on to the app as soon as the session arrives.
      await signIn(toLoginEmail(login), password);
    } catch (e) {
      const status = (e as { status?: number } | null)?.status;
      setError(
        status === 400
          ? "That username or password isn't right."
          : "We couldn't sign you in. Check your connection and try again.",
      );
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        {...keyboardScrollProps}
        contentContainerStyle={{
          ...readable,
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 20,
          paddingTop: insets.top + 32,
          paddingBottom: insets.bottom + 32,
        }}
      >
        <View className="items-center gap-item pb-group">
          <Image
            source={require("../assets/logo.png")}
            style={{ width: 96, height: 96 }}
            contentFit="contain"
            accessibilityLabel="BlakeMIS logo"
          />
          <Text className="text-[34px] font-bold leading-[41px] tracking-tight">BlakeMIS</Text>
          <Text variant="caption" className="text-center text-[15px]">
            Sign in with your school account.
          </Text>
        </View>

        <View className="gap-item">
          <View className="gap-inline">
            <Text className="text-[13px] font-semibold text-muted-foreground">Username or email</Text>
            <Input
              accessibilityLabel="Username or email"
              value={login}
              onChangeText={setLogin}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              className="text-[17px]"
            />
          </View>
          <View className="gap-inline">
            <Text className="text-[13px] font-semibold text-muted-foreground">Password</Text>
            <Input
              ref={passwordRef}
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              className="text-[17px]"
            />
          </View>
          {error ? (
            <Text accessibilityLiveRegion="polite" className="text-[15px] text-destructive">
              {error}
            </Text>
          ) : null}
          <Button onPress={submit} disabled={busy} className="mt-stack min-h-[52px]">
            {busy ? "Signing in…" : "Sign in"}
          </Button>
          <Text variant="caption" className="pt-stack text-center text-[13px]">
            Accounts are set up by your school. Ask a teacher if you can't sign in.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
