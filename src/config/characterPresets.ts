export type CharacterGender = 'male' | 'female';

export type MaleOutfitStyle = 'jacket' | 'hoodie' | 'blazer';
export type FemaleOutfitStyle = 'skirt' | 'cardigan' | 'varsity';
export type OutfitStyle = MaleOutfitStyle | FemaleOutfitStyle;

export type MaleHairStyle = 'short' | 'quiff' | 'cap';
export type FemaleHairStyle = 'ponytail' | 'long' | 'bob';
export type HairStyle = MaleHairStyle | FemaleHairStyle;

export type EyewearStyle = 'none' | 'glasses' | 'sunglasses';

export interface CharacterAppearance {
  guestName: string;
  presetId: string;
  gender: CharacterGender;
  outfit: OutfitStyle;
  hairStyle: HairStyle;
  skinHex: string;
  hairHex: string;
  topHex: string;
  bottomHex: string;
  accentHex: string;
  eyewear: EyewearStyle;
}

export interface CharacterPresetOption {
  id: string;
  name: string;
  subtitle: string;
  appearance: CharacterAppearance;
}

export const CHARACTER_APPEARANCE_STORAGE_KEY = 'caed-plaza-player-appearance-v1';

export const SKIN_TONES: { label: string; hex: string }[] = [
  { label: 'Fair', hex: '#f1ccb0' },
  { label: 'Light Warm', hex: '#e2b696' },
  { label: 'Golden Tan', hex: '#cc976e' },
  { label: 'Warm Bronze', hex: '#a9714b' },
  { label: 'Deep Espresso', hex: '#71472c' },
];

export const HAIR_COLORS: { label: string; hex: string }[] = [
  { label: 'Jet Black', hex: '#181a20' },
  { label: 'Dark Espresso', hex: '#2f241d' },
  { label: 'Chestnut', hex: '#643d27' },
  { label: 'Honey Blonde', hex: '#c89b54' },
  { label: 'Auburn', hex: '#833429' },
  { label: 'Silver Ash', hex: '#94a3b8' },
];

export const OUTFIT_PALETTES: {
  id: string;
  label: string;
  topHex: string;
  bottomHex: string;
  accentHex: string;
}[] = [
  { id: 'navy', label: 'Plaza Navy', topHex: '#27435c', bottomHex: '#2c3038', accentHex: '#c8643c' },
  { id: 'teal', label: 'Math Teal', topHex: '#0f766e', bottomHex: '#1e293b', accentHex: '#38bdf8' },
  { id: 'crimson', label: 'Varsity Red', topHex: '#9f2836', bottomHex: '#232730', accentHex: '#f8fafc' },
  { id: 'rose', label: 'Coral Rose', topHex: '#be4b6a', bottomHex: '#334155', accentHex: '#fde68a' },
  { id: 'forest', label: 'Campus Green', topHex: '#245843', bottomHex: '#3d3730', accentHex: '#eab308' },
  { id: 'amber', label: 'Golden Onyx', topHex: '#27272a', bottomHex: '#18181b', accentHex: '#f59e0b' },
];

export const MALE_OUTFITS: { id: MaleOutfitStyle; label: string }[] = [
  { id: 'jacket', label: 'Field Jacket' },
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'blazer', label: 'Smart Blazer' },
];

export const FEMALE_OUTFITS: { id: FemaleOutfitStyle; label: string }[] = [
  { id: 'skirt', label: 'Pleated Skirt' },
  { id: 'cardigan', label: 'Cardigan' },
  { id: 'varsity', label: 'Varsity Skirt' },
];

export const MALE_HAIRS: { id: MaleHairStyle; label: string }[] = [
  { id: 'short', label: 'Classic Short' },
  { id: 'quiff', label: 'Quiff' },
  { id: 'cap', label: 'Street Cap' },
];

export const FEMALE_HAIRS: { id: FemaleHairStyle; label: string }[] = [
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'long', label: 'Long Waves' },
  { id: 'bob', label: 'Chic Bob' },
];

export const CHARACTER_PRESETS: CharacterPresetOption[] = [
  {
    id: 'male-leo',
    name: 'Leo',
    subtitle: 'Explorer Jacket · Shades',
    appearance: {
      guestName: '',
      presetId: 'male-leo',
      gender: 'male',
      outfit: 'jacket',
      hairStyle: 'short',
      skinHex: '#e2b696',
      hairHex: '#2f241d',
      topHex: '#27435c',
      bottomHex: '#2c3038',
      accentHex: '#c8643c',
      eyewear: 'sunglasses',
    },
  },
  {
    id: 'male-ken',
    name: 'Ken',
    subtitle: 'Varsity Hoodie · Quiff',
    appearance: {
      guestName: '',
      presetId: 'male-ken',
      gender: 'male',
      outfit: 'hoodie',
      hairStyle: 'quiff',
      skinHex: '#f1ccb0',
      hairHex: '#181a20',
      topHex: '#9f2836',
      bottomHex: '#232730',
      accentHex: '#f8fafc',
      eyewear: 'glasses',
    },
  },
  {
    id: 'male-mateo',
    name: 'Mateo',
    subtitle: 'Smart Blazer · Street Cap',
    appearance: {
      guestName: '',
      presetId: 'male-mateo',
      gender: 'male',
      outfit: 'blazer',
      hairStyle: 'cap',
      skinHex: '#cc976e',
      hairHex: '#2f241d',
      topHex: '#245843',
      bottomHex: '#3d3730',
      accentHex: '#eab308',
      eyewear: 'none',
    },
  },
  {
    id: 'female-maya',
    name: 'Maya',
    subtitle: 'Pleated Skirt · Ponytail',
    appearance: {
      guestName: '',
      presetId: 'female-maya',
      gender: 'female',
      outfit: 'skirt',
      hairStyle: 'ponytail',
      skinHex: '#cc976e',
      hairHex: '#2f241d',
      topHex: '#0f766e',
      bottomHex: '#1e293b',
      accentHex: '#38bdf8',
      eyewear: 'glasses',
    },
  },
  {
    id: 'female-chloe',
    name: 'Chloe',
    subtitle: 'Cardigan · Long Waves',
    appearance: {
      guestName: '',
      presetId: 'female-chloe',
      gender: 'female',
      outfit: 'cardigan',
      hairStyle: 'long',
      skinHex: '#f1ccb0',
      hairHex: '#643d27',
      topHex: '#be4b6a',
      bottomHex: '#334155',
      accentHex: '#fde68a',
      eyewear: 'none',
    },
  },
  {
    id: 'female-zoe',
    name: 'Zoe',
    subtitle: 'Varsity Skirt · Chic Bob',
    appearance: {
      guestName: '',
      presetId: 'female-zoe',
      gender: 'female',
      outfit: 'varsity',
      hairStyle: 'bob',
      skinHex: '#a9714b',
      hairHex: '#181a20',
      topHex: '#27272a',
      bottomHex: '#18181b',
      accentHex: '#f59e0b',
      eyewear: 'sunglasses',
    },
  },
];

export const DEFAULT_CHARACTER_APPEARANCE: CharacterAppearance = {
  ...CHARACTER_PRESETS[0].appearance,
};

const VALID_MALE_OUTFITS = new Set<string>(['jacket', 'hoodie', 'blazer']);
const VALID_FEMALE_OUTFITS = new Set<string>(['skirt', 'cardigan', 'varsity']);
const VALID_MALE_HAIRS = new Set<string>(['short', 'quiff', 'cap']);
const VALID_FEMALE_HAIRS = new Set<string>(['ponytail', 'long', 'bob']);

export function normalizeAppearanceForGender(
  current: CharacterAppearance,
  nextGender: CharacterGender,
): CharacterAppearance {
  if (nextGender === 'male') {
    const outfit: MaleOutfitStyle = VALID_MALE_OUTFITS.has(current.outfit)
      ? (current.outfit as MaleOutfitStyle)
      : 'jacket';
    const hairStyle: MaleHairStyle = VALID_MALE_HAIRS.has(current.hairStyle)
      ? (current.hairStyle as MaleHairStyle)
      : 'short';
    return {
      ...current,
      presetId: 'custom',
      gender: 'male',
      outfit,
      hairStyle,
    };
  }
  const outfit: FemaleOutfitStyle = VALID_FEMALE_OUTFITS.has(current.outfit)
    ? (current.outfit as FemaleOutfitStyle)
    : 'skirt';
  const hairStyle: FemaleHairStyle = VALID_FEMALE_HAIRS.has(current.hairStyle)
    ? (current.hairStyle as FemaleHairStyle)
    : 'ponytail';
  return {
    ...current,
    presetId: 'custom',
    gender: 'female',
    outfit,
    hairStyle,
  };
}

export function randomizeAppearance(gender?: CharacterGender, guestName = ''): CharacterAppearance {
  const chosenGender: CharacterGender = gender ?? (Math.random() < 0.5 ? 'male' : 'female');
  const skin = SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)].hex;
  const hair = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)].hex;
  const palette = OUTFIT_PALETTES[Math.floor(Math.random() * OUTFIT_PALETTES.length)];
  const eyewearOptions: EyewearStyle[] = ['none', 'glasses', 'sunglasses'];
  const eyewear = eyewearOptions[Math.floor(Math.random() * eyewearOptions.length)];

  if (chosenGender === 'male') {
    const outfit = MALE_OUTFITS[Math.floor(Math.random() * MALE_OUTFITS.length)].id;
    const hairStyle = MALE_HAIRS[Math.floor(Math.random() * MALE_HAIRS.length)].id;
    return {
      guestName,
      presetId: 'custom',
      gender: 'male',
      outfit,
      hairStyle,
      skinHex: skin,
      hairHex: hair,
      topHex: palette.topHex,
      bottomHex: palette.bottomHex,
      accentHex: palette.accentHex,
      eyewear,
    };
  }

  const outfit = FEMALE_OUTFITS[Math.floor(Math.random() * FEMALE_OUTFITS.length)].id;
  const hairStyle = FEMALE_HAIRS[Math.floor(Math.random() * FEMALE_HAIRS.length)].id;
  return {
    guestName,
    presetId: 'custom',
    gender: 'female',
    outfit,
    hairStyle,
    skinHex: skin,
    hairHex: hair,
    topHex: palette.topHex,
    bottomHex: palette.bottomHex,
    accentHex: palette.accentHex,
    eyewear,
  };
}

export function loadCharacterAppearance(): CharacterAppearance {
  try {
    const raw = window.localStorage.getItem(CHARACTER_APPEARANCE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CHARACTER_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<CharacterAppearance>;
    const gender: CharacterGender = parsed.gender === 'female' ? 'female' : 'male';
    const base: CharacterAppearance = {
      guestName: typeof parsed.guestName === 'string' ? parsed.guestName.slice(0, 24) : '',
      presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'custom',
      gender,
      outfit: typeof parsed.outfit === 'string' ? (parsed.outfit as OutfitStyle) : gender === 'male' ? 'jacket' : 'skirt',
      hairStyle:
        typeof parsed.hairStyle === 'string'
          ? (parsed.hairStyle as HairStyle)
          : gender === 'male'
            ? 'short'
            : 'ponytail',
      skinHex: typeof parsed.skinHex === 'string' ? parsed.skinHex : DEFAULT_CHARACTER_APPEARANCE.skinHex,
      hairHex: typeof parsed.hairHex === 'string' ? parsed.hairHex : DEFAULT_CHARACTER_APPEARANCE.hairHex,
      topHex: typeof parsed.topHex === 'string' ? parsed.topHex : DEFAULT_CHARACTER_APPEARANCE.topHex,
      bottomHex: typeof parsed.bottomHex === 'string' ? parsed.bottomHex : DEFAULT_CHARACTER_APPEARANCE.bottomHex,
      accentHex: typeof parsed.accentHex === 'string' ? parsed.accentHex : DEFAULT_CHARACTER_APPEARANCE.accentHex,
      eyewear:
        parsed.eyewear === 'none' || parsed.eyewear === 'glasses' || parsed.eyewear === 'sunglasses'
          ? parsed.eyewear
          : 'sunglasses',
    };
    const normalized = normalizeAppearanceForGender(base, gender);
    normalized.presetId = base.presetId;
    return normalized;
  } catch {
    return { ...DEFAULT_CHARACTER_APPEARANCE };
  }
}

export function saveCharacterAppearance(appearance: CharacterAppearance): void {
  try {
    window.localStorage.setItem(CHARACTER_APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
  } catch {
    // Ignore storage quota errors
  }
}
