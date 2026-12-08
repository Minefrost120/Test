import type { ChapterId, FreeRoamChapter } from './types';
import { CHAPTER_ONE } from './levels/ChapterOne';
import { CHAPTER_TWO } from './levels/ChapterTwo';
import { CHAPTER_THREE } from './levels/ChapterThree';
import { EXPLORE_LEVEL, EXPLORE_SECRETS } from './levels/ExploreLevel';

export const FREE_ROAM_CHAPTERS: Record<ChapterId, FreeRoamChapter> = {
  1: CHAPTER_ONE,
  2: CHAPTER_TWO,
  3: CHAPTER_THREE,
};

export const CHAPTER_ORDER: ChapterId[] = [1, 2, 3];

export function getChapter(id: ChapterId): FreeRoamChapter {
  return FREE_ROAM_CHAPTERS[id];
}

export { EXPLORE_LEVEL, EXPLORE_SECRETS };
