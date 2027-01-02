import { studioCharacter, studioOutfitViews, studioRenderImage, type StudioId } from "./studioCharacters";
import { restoreModuleSets } from "./turnaroundModuleSets";
import type { TurnaroundModuleSession } from "./turnaroundModuleSession";

// The set ID follows creation order. Its artwork follows the selected style.
const assetNumber = (variant: number) => String(variant + 1).padStart(2, "0");

export function studioModelSets(
  studioId: StudioId,
  concept: number,
  session?: TurnaroundModuleSession | null,
  legacyImages?: string[],
) {
  const styles = studioCharacter(studioId).sets;
  const sets = session
    ? restoreModuleSets(studioId, session.isModuleListConfirmed ? session.moduleSets : []).map(set => ({
        id: set.id, variant: set.variant, title: set.tag.trim() || set.title,
      }))
    : styles.slice(0, legacyImages?.length ?? 0).map((title, variant) => ({
        id: assetNumber(variant), title, variant,
      }));

  const resolveSet = (savedId?: string) => sets.find(set => set.id === savedId)
    ?? sets.find(set => assetNumber(set.variant) === savedId);

  const preview = (setId: string | undefined, angle: number) => {
    const set = resolveSet(setId);
    if (studioId === 2) {
      const asset = set ? assetNumber(set.variant) : "00";
      return `/images/orc_3DF/orc_${asset}_3dF${assetNumber(angle)}.png`;
    }
    return studioRenderImage(studioOutfitViews(studioId, set?.variant ?? concept)[angle]);
  };

  return { sets, resolveSet, preview };
}
