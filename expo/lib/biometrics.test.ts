import { expect, mock, test } from "bun:test";

mock.module("expo", () => ({ requireOptionalNativeModule: () => null }));
mock.module("@react-native-async-storage/async-storage", () => ({ default: {} }));

const { RELOCK_AFTER_MS, shouldRelock } = await import("./biometrics");

test("the app locks again after five minutes away, not before", () => {
  expect(RELOCK_AFTER_MS).toBe(5 * 60 * 1000);
  expect(shouldRelock(1000, 1000 + 4 * 60 * 1000)).toBe(false);
  expect(shouldRelock(1000, 1000 + 5 * 60 * 1000)).toBe(true);
});

test("an app that never left does not lock", () => {
  expect(shouldRelock(null, 10 ** 12)).toBe(false);
});
