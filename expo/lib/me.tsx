import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { getMe, type GetMeOutput } from "./api.gen";
import { useLoad, type LoadProblem } from "./use-load";

type MeState = {
  me: GetMeOutput | null;
  problem: LoadProblem | null;
  reload: () => void;
  /** The pupil the timetable and behaviour show: the pupil themselves, or the child a parent picked. */
  pupilId: string | null;
  choosePupil: (id: string) => void;
};

const MeContext = createContext<MeState>({ me: null, problem: null, reload: () => {}, pupilId: null, choosePupil: () => {} });

/** Who is signed in, shared by every tab. Loads again when the account changes. */
export function MeProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const loaded = useLoad(() => (userId ? getMe() : Promise.resolve(null)), [userId]);
  const [chosen, setChosen] = useState<string | null>(null);
  const me = loaded.data;

  const value = useMemo<MeState>(() => {
    const own = me?.pupilId ?? null;
    const child = me?.children.find((k) => k.id === chosen)?.id ?? me?.children[0]?.id ?? null;
    return { me, problem: loaded.problem, reload: me ? loaded.refresh : loaded.reload, pupilId: own ?? child, choosePupil: setChosen };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, loaded.problem, chosen]);

  return <MeContext.Provider value={value}>{children}</MeContext.Provider>;
}

export function useMe(): MeState {
  return useContext(MeContext);
}
