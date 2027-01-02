import { studioCharacter, type StudioId } from "./studioCharacters";

export type ModuleSet = {
  id: string;
  title: string;
  tag: string;
  accent: string;
  variant: number;
};

const accents = ["#A3E635", "#C084FC", "#60A5FA", "#F97316", "#2DD4BF"];

function setIdentity(index: number) {
  const number = String(index + 1).padStart(2, "0");
  return { id: `set-${number}`, title: `Set ${number}`, accent: accents[index % accents.length] };
}

// Saved projects may predate the variant field or have multiple sets using
// the same art. Their IDs and names belong to the user and must survive.
export function restoreModuleSets(studioId: StudioId, saved?: unknown[]): ModuleSet[] {
  const styles = studioCharacter(studioId).sets;
  return (saved ?? []).flatMap((value, index) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const set = value as Partial<ModuleSet>;
    const fallback = setIdentity(index);
    const variant = Number.isInteger(set.variant) && styles[set.variant] ? set.variant : index % styles.length;
    return [{
      id: typeof set.id === "string" && set.id ? set.id : fallback.id,
      title: typeof set.title === "string" && set.title ? set.title : fallback.title,
      accent: typeof set.accent === "string" && set.accent ? set.accent : fallback.accent,
      tag: typeof set.tag === "string" ? set.tag : styles[variant],
      variant,
    }];
  });
}

export function moduleSetOptions(studioId: StudioId, sets: ModuleSet[], input: string, sourceIndex: number) {
  const styles = studioCharacter(studioId).sets;
  const availableStyles = styles.filter((_, i) => studioId === 2 || !sets.some(set => set.variant === i));
  const tag = input.trim();
  const duplicateStyle = styles.includes(tag) && !availableStyles.includes(tag);
  if (!tag || !availableStyles.length || duplicateStyle) {
    return { availableStyles, duplicateStyle, nextSet: null };
  }

  const suggested = styles.indexOf(tag);
  const preferred = suggested >= 0 ? suggested : (sets.length + (studioId === 2 ? 0 : sourceIndex)) % styles.length;
  const variant = availableStyles.includes(styles[preferred]) ? preferred : styles.indexOf(availableStyles[0]);
  let index = sets.length;
  while (sets.some(set => set.id === setIdentity(index).id)) index++;
  return { availableStyles, duplicateStyle, nextSet: { ...setIdentity(index), tag, variant } };
}
