export type SceneEffect = 'dust' | 'rain' | 'sunbeam' | 'dew' | 'pollen' | 'meadow';

export type SubtitleMode = 'bilingual' | 'en' | 'zh';

export type SubtitlePlacement = 'bottom-cinema' | 'bottom-bar';

export interface VocabItem {
  word: string;
  phonetic: string;
  pos: string;
  meaningZh: string;
  sceneId: number;
  contextEn: string;
}

export interface StoryScene {
  id: number;
  chapterTitle: string;
  chapterTitleZh: string;
  en: string;
  zh: string;
  image: string;
  effect: SceneEffect;
  defaultDurationSec: number;
  kenBurns: {
    startScale: number;
    endScale: number;
    startX: number;
    endX: number;
    startY: number;
    endY: number;
  };
  learningTip: string;
  narrationStyle: string;
}

export interface VoiceOption {
  id: 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';
  label: string;
  tone: string;
}

export const STORY_TITLE_EN = 'The Little Seed';
export const STORY_TITLE_ZH = '小种子';

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & gentle storyteller' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright & clear narrator' },
  { id: 'Puck', label: 'Puck', tone: 'Light & expressive' },
  { id: 'Charon', label: 'Charon', tone: 'Calm & steady' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Deep & resonant' },
];

export const STORY_SCENES: StoryScene[] = [
  {
    id: 1,
    chapterTitle: 'Beneath the Dry Soil',
    chapterTitleZh: '泥土之下',
    en: 'There was a tiny seed under the dry soil. It wanted to grow into a sunflower.',
    zh: '泥土下有一颗小小的种子，它想长成一株向日葵。',
    image: '/src/assets/images/scene_1_tiny_seed_1796979907461.jpg',
    effect: 'dust',
    defaultDurationSec: 6.2,
    kenBurns: { startScale: 1.0, endScale: 1.08, startX: 0, endX: 0, startY: -10, endY: 12 },
    learningTip: '"Grow into" means to develop and become something new over time.',
    narrationStyle: 'Warm, gentle English storybook opening at a calm, clear pace for learners',
  },
  {
    id: 2,
    chapterTitle: 'Wind, Rain & Doubts',
    chapterTitleZh: '风雨与质疑',
    en: 'The wind blew hard. The rain came again and again. Some small animals said, “You will never grow big.”',
    zh: '大风呼啸，雨水反复冲刷。有些小动物说：“你永远长不大。”',
    image: '/src/assets/images/scene_2_wind_rain_1796979907904.jpg',
    effect: 'rain',
    defaultDurationSec: 7.8,
    kenBurns: { startScale: 1.06, endScale: 1.0, startX: -8, endX: 8, startY: 0, endY: -8 },
    learningTip: '"Again and again" emphasizes something happening repeatedly.',
    narrationStyle: 'Slightly dramatic, expressive storytelling with clear pauses between sentences',
  },
  {
    id: 3,
    chapterTitle: 'Never Give Up',
    chapterTitleZh: '绝不放弃',
    en: 'But the seed did not give up. It tried its best to get water and sunshine.',
    zh: '但是种子没有放弃。它努力汲取水分和阳光。',
    image: '/src/assets/images/scene_3_water_sunshine_1796979906602.jpg',
    effect: 'sunbeam',
    defaultDurationSec: 6.0,
    kenBurns: { startScale: 1.0, endScale: 1.09, startX: 6, endX: -4, startY: 8, endY: -6 },
    learningTip: '"Try one\'s best" is a natural everyday idiom meaning to make the greatest effort.',
    narrationStyle: 'Determined, hopeful, and encouraging English storytelling voice',
  },
  {
    id: 4,
    chapterTitle: 'The Green Sprout',
    chapterTitleZh: '破土而出',
    en: 'Day by day, a green sprout came out. It grew taller and taller.',
    zh: '一天又一天，一棵嫩芽破土而出，越长越高。',
    image: '/src/assets/images/scene_4_green_sprout_1796979908746.jpg',
    effect: 'dew',
    defaultDurationSec: 5.8,
    kenBurns: { startScale: 1.04, endScale: 1.0, startX: 0, endX: 0, startY: 16, endY: -12 },
    learningTip: '"Taller and taller" uses comparative repetition to show gradual change.',
    narrationStyle: 'Bright, uplifting, steady narration celebrating steady progress',
  },
  {
    id: 5,
    chapterTitle: 'Blooming in the Sun',
    chapterTitleZh: '向阳绽放',
    en: 'Finally, it bloomed into a beautiful sunflower, facing the bright sun.',
    zh: '最后，它绽放成一朵美丽的向日葵，面向灿烂的太阳。',
    image: '/src/assets/images/scene_5_blooming_sunflower_1796979909177.jpg',
    effect: 'pollen',
    defaultDurationSec: 6.0,
    kenBurns: { startScale: 1.0, endScale: 1.08, startX: -6, endX: 6, startY: 10, endY: -10 },
    learningTip: '"Facing" here acts as a participle phrase showing direction toward the sun.',
    narrationStyle: 'Joyful, radiant, clear English narration with warm emphasis on "beautiful sunflower"',
  },
  {
    id: 6,
    chapterTitle: 'Wonderful Things',
    chapterTitleZh: '美好终会发生',
    en: 'We may meet difficulties, too. If we keep trying, wonderful things will happen.',
    zh: '我们也会遇到困难。只要坚持努力，美好的事情终会发生。',
    image: '/src/assets/images/scene_6_wonderful_meadow_1796979907500.jpg',
    effect: 'meadow',
    defaultDurationSec: 6.8,
    kenBurns: { startScale: 1.02, endScale: 1.1, startX: 0, endX: 0, startY: 6, endY: -10 },
    learningTip: '"Keep + -ing" (keep trying) expresses continuing an action despite challenges.',
    narrationStyle: 'Inspiring, heartfelt, calm closing moral delivered clearly for English learners',
  },
];

export const VOCABULARY_ITEMS: VocabItem[] = [
  {
    word: 'tiny',
    phonetic: '/ˈtaɪni/',
    pos: 'adj.',
    meaningZh: '微小的；极小的',
    sceneId: 1,
    contextEn: 'There was a tiny seed under the dry soil.',
  },
  {
    word: 'soil',
    phonetic: '/sɔɪl/',
    pos: 'n.',
    meaningZh: '泥土；土壤',
    sceneId: 1,
    contextEn: 'under the dry soil',
  },
  {
    word: 'sunflower',
    phonetic: '/ˈsʌnflaʊər/',
    pos: 'n.',
    meaningZh: '向日葵',
    sceneId: 1,
    contextEn: 'grow into a sunflower',
  },
  {
    word: 'blew',
    phonetic: '/bluː/',
    pos: 'v. (past of blow)',
    meaningZh: '吹；刮（风）',
    sceneId: 2,
    contextEn: 'The wind blew hard.',
  },
  {
    word: 'again and again',
    phonetic: '/əˈɡen ənd əˈɡen/',
    pos: 'phrase',
    meaningZh: '一次又一次；反复地',
    sceneId: 2,
    contextEn: 'The rain came again and again.',
  },
  {
    word: 'never',
    phonetic: '/ˈnevər/',
    pos: 'adv.',
    meaningZh: '从不；绝不',
    sceneId: 2,
    contextEn: 'You will never grow big.',
  },
  {
    word: 'give up',
    phonetic: '/ɡɪv ʌp/',
    pos: 'phrasal v.',
    meaningZh: '放弃',
    sceneId: 3,
    contextEn: 'But the seed did not give up.',
  },
  {
    word: 'tried its best',
    phonetic: '/traɪd ɪts best/',
    pos: 'phrase',
    meaningZh: '尽最大努力',
    sceneId: 3,
    contextEn: 'It tried its best to get water and sunshine.',
  },
  {
    word: 'sunshine',
    phonetic: '/ˈsʌnʃaɪn/',
    pos: 'n.',
    meaningZh: '阳光；日照',
    sceneId: 3,
    contextEn: 'water and sunshine',
  },
  {
    word: 'day by day',
    phonetic: '/deɪ baɪ deɪ/',
    pos: 'phrase',
    meaningZh: '一天又一天；日复一日',
    sceneId: 4,
    contextEn: 'Day by day, a green sprout came out.',
  },
  {
    word: 'sprout',
    phonetic: '/spraʊt/',
    pos: 'n.',
    meaningZh: '嫩芽；新芽',
    sceneId: 4,
    contextEn: 'a green sprout came out',
  },
  {
    word: 'taller and taller',
    phonetic: '/ˈtɔːlər ənd ˈtɔːlər/',
    pos: 'phrase',
    meaningZh: '越来越高',
    sceneId: 4,
    contextEn: 'It grew taller and taller.',
  },
  {
    word: 'finally',
    phonetic: '/ˈfaɪnəli/',
    pos: 'adv.',
    meaningZh: '最后；终于',
    sceneId: 5,
    contextEn: 'Finally, it bloomed into a beautiful sunflower.',
  },
  {
    word: 'bloomed',
    phonetic: '/bluːmd/',
    pos: 'v. (past of bloom)',
    meaningZh: '绽放；开花',
    sceneId: 5,
    contextEn: 'it bloomed into a beautiful sunflower',
  },
  {
    word: 'facing',
    phonetic: '/ˈfeɪsɪŋ/',
    pos: 'prep. / v.',
    meaningZh: '面向；面对',
    sceneId: 5,
    contextEn: 'facing the bright sun',
  },
  {
    word: 'difficulties',
    phonetic: '/ˈdɪfɪkəltiz/',
    pos: 'n. (pl.)',
    meaningZh: '困难；难题',
    sceneId: 6,
    contextEn: 'We may meet difficulties, too.',
  },
  {
    word: 'keep trying',
    phonetic: '/kiːp ˈtraɪɪŋ/',
    pos: 'phrase',
    meaningZh: '坚持尝试；继续努力',
    sceneId: 6,
    contextEn: 'If we keep trying, wonderful things will happen.',
  },
  {
    word: 'wonderful',
    phonetic: '/ˈwʌndərfəl/',
    pos: 'adj.',
    meaningZh: '美好的；精彩的',
    sceneId: 6,
    contextEn: 'wonderful things will happen',
  },
];
