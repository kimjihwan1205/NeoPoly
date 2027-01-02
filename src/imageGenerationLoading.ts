import { REVEAL_GAP_MS, startSequentialReveal } from "./sequentialReveal";
import { CONCEPT_BATCH_SIZE } from "./studioCharacters";

// The last card finishes at the original deadline. Earlier cards dissolve
// at the same cadence as module previews, without delaying the whole batch.
export const IMAGE_GENERATION_LOADING_MS = 5600;
export const IMAGE_EDIT_LOADING_MS = 2400;
export const conceptDuration = (slot: number) =>
  IMAGE_GENERATION_LOADING_MS - (CONCEPT_BATCH_SIZE - 1 - slot) * REVEAL_GAP_MS;

export function startImageGenerationLoading(
  images: readonly HTMLImageElement[],
  onShow: (count: number) => void,
) {
  const loading = images.map(image => image.decode?.() ?? Promise.resolve());
  return startSequentialReveal(loading, onShow, conceptDuration(0));
}
