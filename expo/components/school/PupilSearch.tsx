import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { searchPupils, type SearchPupilsOutput } from "@/lib/api.gen";

export type PupilMatch = SearchPupilsOutput["pupils"][number];

/** Find one pupil by name: a search box with matches under it, then the chosen pupil with Change. */
export function PupilSearch({ pupil, onChange }: { pupil: PupilMatch | null; onChange: (pupil: PupilMatch | null) => void }) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<PupilMatch[] | null>(null);

  useEffect(() => {
    const words = query.trim();
    if (pupil || words.length < 2) {
      setMatches(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      searchPupils({ query: words })
        .then((found) => live && setMatches(found.pupils))
        .catch(() => live && setMatches([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, pupil]);

  if (pupil) {
    return (
      <View className="min-h-[44px] flex-row items-center gap-item rounded-control border border-input bg-card pl-item">
        <Text className="flex-1 text-[15px] font-medium" numberOfLines={1}>
          {pupil.firstName} {pupil.lastName}
          {pupil.yearGroup ? ` · ${pupil.yearGroup}` : ""}
        </Text>
        <Button
          variant="ghost"
          onPress={() => {
            onChange(null);
            setQuery("");
          }}
        >
          Change
        </Button>
      </View>
    );
  }

  return (
    <View className="gap-stack">
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name"
        autoCapitalize="words"
        autoCorrect={false}
        accessibilityLabel="Search for a student by name"
        className="border border-input bg-card"
      />
      {matches?.map((m) => (
        <Pressable
          key={m.id}
          accessibilityRole="button"
          onPress={() => onChange(m)}
          className="min-h-[44px] flex-row items-center gap-item rounded-control bg-muted px-item active:opacity-70"
        >
          <Text className="flex-1 text-[15px]" numberOfLines={1}>
            {m.firstName} {m.lastName}
          </Text>
          {m.yearGroup ? <Text className="text-[13px] text-muted-foreground">{m.yearGroup}</Text> : null}
        </Pressable>
      ))}
      {matches && matches.length === 0 ? <Text className="text-[14px] text-muted-foreground">No pupils match that name.</Text> : null}
    </View>
  );
}
