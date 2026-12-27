import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import type * as LocalAuthentication from "expo-local-authentication";

// The app shell on a phone has this only after a rebuild; Quick view never has it.
const local: typeof LocalAuthentication | null = requireOptionalNativeModule("ExpoLocalAuthentication")
  ? (require("expo-local-authentication") as typeof LocalAuthentication)
  : null;

/** How long the app may sit in the background before it asks again. */
export const RELOCK_AFTER_MS = 5 * 60 * 1000;

/** Whether the app should lock again after being away since `leftAt`. */
export function shouldRelock(leftAt: number | null, now: number): boolean {
  return leftAt !== null && now - leftAt >= RELOCK_AFTER_MS;
}

export type BiometricSupport = "ready" | "not-set-up" | "unavailable";

/** Whether this phone can unlock with a face or fingerprint, and whether one is enrolled. */
export async function biometricSupport(): Promise<BiometricSupport> {
  if (!local) return "unavailable";
  try {
    if (!(await local.hasHardwareAsync())) return "unavailable";
    return (await local.isEnrolledAsync()) ? "ready" : "not-set-up";
  } catch {
    return "unavailable";
  }
}

/** Shows the phone's own face or fingerprint prompt. */
export async function askBiometric(): Promise<boolean> {
  if (!local) return false;
  try {
    const result = await local.authenticateAsync({ promptMessage: "Unlock BlakeMIS", cancelLabel: "Cancel" });
    return result.success;
  } catch {
    return false;
  }
}

const key = (userId: string) => `biometric-unlock:${userId}`;

/** The choice is kept per account on this phone; it is a preference, not a credential. */
export async function biometricLockOn(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(key(userId))) === "1";
  } catch {
    return false;
  }
}

export async function setBiometricLock(userId: string, on: boolean): Promise<void> {
  if (on) await AsyncStorage.setItem(key(userId), "1");
  else await AsyncStorage.removeItem(key(userId));
}
