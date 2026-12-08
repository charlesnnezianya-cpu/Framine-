import { ColorAdjustments } from '../types/studio';

export type FilterCategoryId =
  | 'cinematic'
  | 'vintage-retro'
  | 'social-media'
  | 'color-creative'
  | 'professional-photography'
  | 'black-white';

export interface FilterItem {
  id: string;
  categoryId: FilterCategoryId;
  name: string;
  gifSrc: string;
  recipe: Partial<ColorAdjustments>;
}

export interface FilterCategorySection {
  id: FilterCategoryId;
  title: string;
  filters: FilterItem[];
}

function slugifyFilter(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function makeFilterCategory(
  id: FilterCategoryId,
  title: string,
  entries: Array<{ name: string; recipe: Partial<ColorAdjustments> }>
): FilterCategorySection {
  return {
    id,
    title,
    filters: entries.map(({ name, recipe }) => {
      const slug = slugifyFilter(name);
      return {
        id: slug,
        categoryId: id,
        name,
        gifSrc: `/assets/gifs/filters/${id}/${slug}.gif`,
        recipe,
      };
    }),
  };
}

export const FILTERS_CATALOG: FilterCategorySection[] = [
  makeFilterCategory('cinematic', 'Cinematic Filters', [
    {
      name: 'Teal & Orange',
      recipe: {
        contrast: 22,
        clarity: 16,
        temperature: -8,
        vignette: 22,
        splitToning: { shadowHue: 192, shadowSat: 48, highlightHue: 30, highlightSat: 52, balance: 6 },
      },
    },
    {
      name: 'Moody Blue',
      recipe: {
        brightness: -6,
        contrast: 18,
        saturation: -18,
        temperature: -34,
        shadows: -12,
        vignette: 28,
        shadowsColor: { hue: 215, intensity: 40 },
      },
    },
    {
      name: 'Golden Hour',
      recipe: {
        brightness: 4,
        contrast: 10,
        saturation: 16,
        temperature: 34,
        tint: 6,
        highlights: -10,
        bloom: 18,
        highlightsColor: { hue: 40, intensity: 36 },
      },
    },
    {
      name: 'Dark Cinema',
      recipe: {
        brightness: -14,
        exposure: -10,
        contrast: 30,
        blacks: -22,
        shadows: -16,
        saturation: -20,
        vignette: 38,
      },
    },
    {
      name: 'Hollywood',
      recipe: {
        contrast: 24,
        saturation: 14,
        vibrance: 18,
        clarity: 20,
        highlights: 10,
        shadows: -10,
        splitToning: { shadowHue: 205, shadowSat: 28, highlightHue: 42, highlightSat: 34, balance: 0 },
      },
    },
    {
      name: 'Silver Screen',
      recipe: {
        saturation: -78,
        contrast: 26,
        highlights: 16,
        blacks: -16,
        grain: 20,
        vignette: 24,
      },
    },
    {
      name: 'Cinematic Warmth',
      recipe: {
        temperature: 24,
        tint: 4,
        contrast: 14,
        saturation: 10,
        shadows: 6,
        fade: 10,
        vignette: 18,
      },
    },
    {
      name: 'Cool Cinema',
      recipe: {
        temperature: -28,
        tint: -6,
        contrast: 20,
        clarity: 16,
        saturation: -12,
        vignette: 22,
      },
    },
    {
      name: 'Bleach Bypass',
      recipe: {
        saturation: -58,
        contrast: 42,
        clarity: 28,
        highlights: 14,
        blacks: -20,
        grain: 14,
      },
    },
    {
      name: 'Filmic Contrast',
      recipe: {
        contrast: 28,
        fade: 14,
        blacks: -12,
        whites: 12,
        saturation: -8,
        grain: 12,
        vignette: 18,
      },
    },
    {
      name: 'Epic Cinema',
      recipe: {
        contrast: 32,
        clarity: 24,
        dehaze: 18,
        saturation: 12,
        splitToning: { shadowHue: 200, shadowSat: 35, highlightHue: 36, highlightSat: 40, balance: 0 },
        vignette: 30,
      },
    },
    {
      name: 'Desaturated Cinema',
      recipe: {
        saturation: -46,
        contrast: 20,
        temperature: -10,
        fade: 16,
        blacks: -10,
        vignette: 22,
      },
    },
  ]),

  makeFilterCategory('vintage-retro', 'Vintage & Retro Filters', [
    {
      name: 'Vintage',
      recipe: {
        fade: 26,
        temperature: 18,
        tint: 6,
        saturation: -18,
        contrast: 8,
        grain: 22,
        vignette: 24,
      },
    },
    {
      name: 'Polaroid',
      recipe: {
        fade: 30,
        contrast: -6,
        temperature: 14,
        tint: -8,
        saturation: -14,
        highlightsColor: { hue: 48, intensity: 28 },
        shadowsColor: { hue: 175, intensity: 24 },
        vignette: 18,
      },
    },
    {
      name: 'Kodak Film',
      recipe: {
        contrast: 16,
        saturation: 16,
        temperature: 16,
        highlights: -8,
        blacks: -8,
        grain: 18,
        colorBalance: { red: 12, green: 2, blue: -10 },
      },
    },
    {
      name: 'VHS Retro',
      recipe: {
        contrast: 14,
        saturation: 22,
        hue: -8,
        fade: 24,
        grain: 38,
        blur: 4,
        splitToning: { shadowHue: 255, shadowSat: 32, highlightHue: 330, highlightSat: 24, balance: 0 },
      },
    },
    {
      name: 'Faded Film',
      recipe: {
        fade: 38,
        blackPoint: 0,
        contrast: -10,
        saturation: -22,
        temperature: 10,
        grain: 16,
      },
    },
    {
      name: 'Classic B&W',
      recipe: {
        saturation: -100,
        contrast: 18,
        blacks: -10,
        whites: 10,
        grain: 18,
      },
    },
    {
      name: '1970s Film',
      recipe: {
        temperature: 28,
        tint: 8,
        fade: 28,
        saturation: -10,
        shadowsColor: { hue: 34, intensity: 32 },
        grain: 24,
        vignette: 20,
      },
    },
    {
      name: '1980s Retro',
      recipe: {
        saturation: 24,
        contrast: 18,
        tint: 16,
        bloom: 22,
        splitToning: { shadowHue: 270, shadowSat: 34, highlightHue: 325, highlightSat: 30, balance: 0 },
        grain: 16,
      },
    },
    {
      name: '1990s Film',
      recipe: {
        tint: -10,
        contrast: 14,
        fade: 18,
        saturation: -8,
        highlights: 8,
        grain: 20,
        colorBalance: { red: -4, green: 10, blue: 4 },
      },
    },
    {
      name: 'Analog Film',
      recipe: {
        contrast: 12,
        fade: 20,
        temperature: 12,
        grain: 28,
        vignette: 16,
        highlights: -10,
      },
    },
    {
      name: 'Retro Warmth',
      recipe: {
        temperature: 34,
        tint: 8,
        fade: 22,
        saturation: 8,
        grain: 16,
        vignette: 20,
      },
    },
    {
      name: 'Instant Camera',
      recipe: {
        fade: 24,
        contrast: 10,
        saturation: -12,
        temperature: 8,
        tint: -6,
        vignette: 28,
        shadowsColor: { hue: 195, intensity: 22 },
      },
    },
    {
      name: 'Sepia',
      recipe: {
        saturation: -88,
        temperature: 56,
        contrast: 12,
        fade: 18,
        midtonesColor: { hue: 36, intensity: 46 },
        grain: 14,
      },
    },
    {
      name: 'Old Photograph',
      recipe: {
        saturation: -76,
        temperature: 44,
        fade: 34,
        contrast: -6,
        grain: 36,
        vignette: 42,
        midtonesColor: { hue: 38, intensity: 34 },
      },
    },
  ]),

  makeFilterCategory('social-media', 'Social Media Filters', [
    {
      name: 'Clean',
      recipe: {
        brightness: 8,
        contrast: 10,
        whites: 10,
        clarity: 10,
        saturation: 4,
      },
    },
    {
      name: 'Pastel',
      recipe: {
        brightness: 12,
        contrast: -12,
        fade: 20,
        saturation: -16,
        tint: 10,
        highlightsColor: { hue: 320, intensity: 20 },
      },
    },
    {
      name: 'Vibrant',
      recipe: {
        saturation: 32,
        vibrance: 28,
        contrast: 14,
        clarity: 12,
      },
    },
    {
      name: 'Matte',
      recipe: {
        fade: 34,
        contrast: 8,
        blacks: 16,
        saturation: -12,
      },
    },
    {
      name: 'Airy',
      recipe: {
        exposure: 14,
        brightness: 10,
        highlights: 14,
        shadows: 18,
        contrast: -8,
        saturation: -10,
      },
    },
    {
      name: 'Moody',
      recipe: {
        exposure: -12,
        contrast: 18,
        saturation: -24,
        shadows: -14,
        temperature: -12,
        vignette: 28,
      },
    },
    {
      name: 'Soft Aesthetic',
      recipe: {
        brightness: 6,
        contrast: -10,
        fade: 18,
        bloom: 22,
        temperature: 10,
        saturation: -10,
      },
    },
    {
      name: 'Bright Lifestyle',
      recipe: {
        brightness: 14,
        exposure: 8,
        contrast: 8,
        saturation: 12,
        whites: 12,
      },
    },
    {
      name: 'Warm Lifestyle',
      recipe: {
        temperature: 22,
        brightness: 6,
        saturation: 10,
        shadows: 10,
        contrast: 6,
      },
    },
    {
      name: 'Cool Lifestyle',
      recipe: {
        temperature: -22,
        brightness: 6,
        clarity: 12,
        saturation: -6,
        contrast: 10,
      },
    },
    {
      name: 'Dreamy',
      recipe: {
        bloom: 36,
        fade: 18,
        brightness: 8,
        contrast: -10,
        tint: 10,
        blur: 2,
      },
    },
    {
      name: 'Minimal',
      recipe: {
        saturation: -28,
        contrast: 8,
        brightness: 6,
        whites: 10,
        clarity: 8,
      },
    },
    {
      name: 'Fresh',
      recipe: {
        temperature: -6,
        tint: -6,
        vibrance: 22,
        brightness: 8,
        contrast: 8,
        clarity: 12,
      },
    },
    {
      name: 'Natural',
      recipe: {
        contrast: 6,
        vibrance: 10,
        shadows: 8,
        highlights: -6,
        clarity: 6,
      },
    },
  ]),

  makeFilterCategory('color-creative', 'Color & Creative Filters', [
    {
      name: 'Duotone',
      recipe: {
        saturation: -82,
        contrast: 24,
        splitToning: { shadowHue: 235, shadowSat: 78, highlightHue: 335, highlightSat: 72, balance: 0 },
      },
    },
    {
      name: 'Cyberpunk',
      recipe: {
        contrast: 26,
        saturation: 28,
        tint: 26,
        bloom: 24,
        splitToning: { shadowHue: 195, shadowSat: 62, highlightHue: 315, highlightSat: 64, balance: 0 },
      },
    },
    {
      name: 'Infrared',
      recipe: {
        hue: 142,
        contrast: 28,
        saturation: 24,
        whites: 16,
        blacks: -14,
      },
    },
    {
      name: 'Monochrome',
      recipe: {
        saturation: -100,
        contrast: 16,
        clarity: 12,
      },
    },
    {
      name: 'Lavender',
      recipe: {
        tint: 26,
        temperature: -14,
        fade: 14,
        midtonesColor: { hue: 275, intensity: 36 },
        saturation: -6,
      },
    },
    {
      name: 'Amber',
      recipe: {
        temperature: 46,
        saturation: 18,
        contrast: 14,
        midtonesColor: { hue: 34, intensity: 40 },
      },
    },
    {
      name: 'Neon',
      recipe: {
        saturation: 46,
        vibrance: 34,
        contrast: 28,
        bloom: 28,
        clarity: 16,
      },
    },
    {
      name: 'Rose',
      recipe: {
        tint: 34,
        temperature: 10,
        fade: 12,
        highlightsColor: { hue: 342, intensity: 36 },
      },
    },
    {
      name: 'Emerald',
      recipe: {
        tint: -34,
        temperature: -12,
        contrast: 16,
        midtonesColor: { hue: 152, intensity: 42 },
      },
    },
    {
      name: 'Arctic Blue',
      recipe: {
        temperature: -48,
        saturation: -14,
        contrast: 18,
        whites: 14,
        midtonesColor: { hue: 205, intensity: 40 },
      },
    },
    {
      name: 'Sunset',
      recipe: {
        temperature: 42,
        tint: 18,
        saturation: 24,
        splitToning: { shadowHue: 280, shadowSat: 32, highlightHue: 24, highlightSat: 58, balance: 12 },
      },
    },
    {
      name: 'Color Pop',
      recipe: {
        vibrance: 44,
        saturation: 26,
        contrast: 18,
        clarity: 18,
      },
    },
    {
      name: 'Split Tone',
      recipe: {
        contrast: 16,
        splitToning: { shadowHue: 220, shadowSat: 54, highlightHue: 44, highlightSat: 54, balance: 0 },
      },
    },
    {
      name: 'Color Shift',
      recipe: {
        hue: -42,
        saturation: 20,
        contrast: 14,
      },
    },
  ]),

  makeFilterCategory('professional-photography', 'Professional Photography Filters', [
    {
      name: 'Portrait',
      recipe: {
        contrast: 8,
        shadows: 14,
        highlights: -10,
        temperature: 8,
        vibrance: 10,
        vignette: 12,
      },
    },
    {
      name: 'Studio Light',
      recipe: {
        brightness: 10,
        contrast: 16,
        whites: 14,
        shadows: 12,
        clarity: 14,
        sharpening: 16,
      },
    },
    {
      name: 'Natural Skin',
      recipe: {
        temperature: 6,
        tint: 4,
        highlights: -8,
        shadows: 10,
        vibrance: 8,
        saturation: -4,
      },
    },
    {
      name: 'Soft Skin',
      recipe: {
        brightness: 6,
        contrast: -6,
        grainReduction: 28,
        bloom: 14,
        temperature: 8,
      },
    },
    {
      name: 'Editorial',
      recipe: {
        contrast: 22,
        saturation: -16,
        clarity: 18,
        blacks: -12,
        whites: 10,
        vignette: 16,
      },
    },
    {
      name: 'Fashion',
      recipe: {
        contrast: 26,
        saturation: -10,
        temperature: -8,
        clarity: 22,
        sharpening: 18,
        blacks: -14,
      },
    },
    {
      name: 'Wedding',
      recipe: {
        brightness: 10,
        exposure: 6,
        contrast: -4,
        fade: 12,
        temperature: 10,
        highlights: -12,
        shadows: 18,
      },
    },
    {
      name: 'Food Photography',
      recipe: {
        temperature: 16,
        saturation: 22,
        vibrance: 20,
        contrast: 14,
        clarity: 20,
        sharpening: 18,
      },
    },
    {
      name: 'Product Photography',
      recipe: {
        contrast: 18,
        whites: 16,
        blacks: -10,
        clarity: 24,
        sharpening: 24,
        dehaze: 10,
      },
    },
    {
      name: 'Landscape',
      recipe: {
        contrast: 18,
        dehaze: 18,
        vibrance: 24,
        clarity: 22,
        highlights: -14,
        shadows: 14,
      },
    },
    {
      name: 'Travel',
      recipe: {
        temperature: 12,
        vibrance: 22,
        contrast: 14,
        shadows: 14,
        clarity: 16,
      },
    },
    {
      name: 'Night Photography',
      recipe: {
        exposure: 10,
        contrast: 20,
        highlights: -18,
        shadows: 16,
        noiseReduction: 24,
        temperature: -14,
        dehaze: 14,
      },
    },
    {
      name: 'Commercial',
      recipe: {
        brightness: 8,
        contrast: 18,
        saturation: 14,
        whites: 12,
        clarity: 18,
        sharpening: 16,
      },
    },
    {
      name: 'Luxury Editorial',
      recipe: {
        contrast: 24,
        saturation: -22,
        temperature: 6,
        blacks: -18,
        clarity: 16,
        vignette: 22,
      },
    },
    {
      name: 'Natural Light',
      recipe: {
        brightness: 6,
        shadows: 14,
        highlights: -10,
        vibrance: 10,
        temperature: 6,
      },
    },
  ]),

  makeFilterCategory('black-white', 'Black & White Filters', [
    {
      name: 'Pure Black & White',
      recipe: {
        saturation: -100,
        contrast: 20,
        whites: 10,
        blacks: -10,
      },
    },
    {
      name: 'Noir',
      recipe: {
        saturation: -100,
        contrast: 38,
        blacks: -26,
        shadows: -18,
        vignette: 42,
      },
    },
    {
      name: 'High Contrast B&W',
      recipe: {
        saturation: -100,
        contrast: 48,
        whites: 20,
        blacks: -24,
        clarity: 24,
      },
    },
    {
      name: 'Soft Monochrome',
      recipe: {
        saturation: -100,
        contrast: -8,
        fade: 16,
        shadows: 14,
        highlights: -10,
      },
    },
    {
      name: 'Silver Gelatin',
      recipe: {
        saturation: -100,
        contrast: 28,
        whites: 16,
        blacks: -16,
        clarity: 18,
        grain: 14,
      },
    },
    {
      name: 'Matte B&W',
      recipe: {
        saturation: -100,
        fade: 34,
        contrast: 14,
        blacks: 14,
        grain: 16,
      },
    },
    {
      name: 'Classic Noir',
      recipe: {
        saturation: -100,
        contrast: 34,
        blacks: -22,
        vignette: 36,
        grain: 22,
      },
    },
    {
      name: 'Fine Grain B&W',
      recipe: {
        saturation: -100,
        contrast: 22,
        clarity: 14,
        grain: 34,
      },
    },
    {
      name: 'Dramatic Monochrome',
      recipe: {
        saturation: -100,
        contrast: 42,
        clarity: 28,
        dehaze: 20,
        blacks: -20,
        vignette: 30,
      },
    },
    {
      name: 'Vintage Monochrome',
      recipe: {
        saturation: -100,
        fade: 28,
        temperature: 18,
        contrast: 14,
        grain: 28,
        vignette: 26,
      },
    },
  ]),
];

export const TOTAL_FILTERS_COUNT = FILTERS_CATALOG.reduce(
  (sum, sec) => sum + sec.filters.length,
  0
);

export const FILTERS_BY_ID: Record<string, FilterItem> = Object.fromEntries(
  FILTERS_CATALOG.flatMap((sec) => sec.filters.map((flt) => [flt.id, flt]))
);
