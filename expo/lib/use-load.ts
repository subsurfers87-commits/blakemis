import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "./api.gen";
import { BackendUnavailableError } from "./lovable-api";

export type LoadProblem = "unavailable" | "forbidden" | "missing" | "failed";

export function problemOf(error: unknown): LoadProblem {
  if (error instanceof BackendUnavailableError) return "unavailable";
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return "forbidden";
    if (error.status === 404) return "missing";
  }
  return "failed";
}

/** Loads one thing for a screen: first load, pull to refresh, and a quiet reload when the screen is returned to. */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[], options: { onFocus?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [problem, setProblem] = useState<LoadProblem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);
  const latest = useRef(load);
  latest.current = load;

  const run = useCallback(async (mode: "initial" | "refresh" | "quiet") => {
    const id = ++seq.current;
    if (mode === "initial") {
      setLoading(true);
      setData(null);
      setProblem(null);
    }
    if (mode === "refresh") setRefreshing(true);
    try {
      const result = await latest.current();
      if (id !== seq.current) return;
      setData(result);
      setProblem(null);
    } catch (error) {
      if (id !== seq.current) return;
      setProblem(problemOf(error));
    } finally {
      if (id === seq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void run("initial");
    // The caller lists what the load depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const firstFocus = useRef(true);
  const onFocus = options.onFocus === true;
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      if (onFocus) void run("quiet");
    }, [onFocus, run]),
  );

  return {
    data,
    problem,
    loading,
    refreshing,
    reload: () => void run("initial"),
    refresh: () => void run("refresh"),
  };
}
