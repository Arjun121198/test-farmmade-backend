export enum EggType {
  WHITE_EGG = 'white_egg',
  BROWN_EGG = 'brown_egg',
  FREE_RANGE = 'free_range',
  CAGE_FREE = 'cage_free',
  ORGANIC = 'organic',
}

export const EGG_TYPE_LABELS: Record<EggType, string> = {
  [EggType.WHITE_EGG]: 'White Egg',
  [EggType.BROWN_EGG]: 'Brown Egg',
  [EggType.FREE_RANGE]: 'Free Range',
  [EggType.CAGE_FREE]: 'Cage Free',
  [EggType.ORGANIC]: 'Organic',
};
