import type { StudioId } from "./studioCharacters";
import { elfIllustrationParts } from "./elfIllustrationParts";
import { wyvernIllustrationParts } from "./wyvernIllustrationParts";
import { dinosaurIllustrationParts } from "./dinosaurIllustrationParts";
import { streetIllustrationParts } from "./streetIllustrationParts";
import { rhinoIllustrationParts } from "./rhinoIllustrationParts";

const drawings = {
  1: elfIllustrationParts,
  3: wyvernIllustrationParts,
  4: dinosaurIllustrationParts,
  5: streetIllustrationParts,
  6: rhinoIllustrationParts,
};

export function equipmentFor(id: Exclude<StudioId, 2>, index: number) {
  return drawings[id](index);
}
