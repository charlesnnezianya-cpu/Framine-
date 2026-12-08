export type EffectCategoryId =
  | 'shake'
  | 'motion'
  | 'light-glow'
  | 'particle'
  | 'glitch-digital'
  | 'atmospheric'
  | 'distortion-lens'
  | 'artistic'
  | 'cinematic'
  | 'sharpness-detail';

export interface EffectItem {
  id: string;
  categoryId: EffectCategoryId;
  name: string;
  gifSrc: string;
}

export interface EffectCategorySection {
  id: EffectCategoryId;
  title: string;
  shortTitle: string;
  effects: EffectItem[];
}

function makeCategory(
  id: EffectCategoryId,
  title: string,
  shortTitle: string,
  names: string[]
): EffectCategorySection {
  return {
    id,
    title,
    shortTitle,
    effects: names.map((name) => {
      const slug = name
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      return {
        id: slug,
        categoryId: id,
        name,
        gifSrc: `/assets/gifs/effects/${id}/${slug}.gif`,
      };
    }),
  };
}

export const EFFECTS_CATALOG: EffectCategorySection[] = [
  makeCategory('shake', 'Shake Effects', 'Shake', [
    'Camera Shake',
    'Handheld Shake',
    'Impact Shake',
    'Zoom Shake',
    'Directional Shake',
    'Micro Shake',
    'Heavy Shake',
    'Random Shake',
    'Horizontal Shake',
    'Vertical Shake',
    'Earthquake Shake',
    'Beat Shake',
  ]),
  makeCategory('motion', 'Motion Effects', 'Motion', [
    'Motion Blur',
    'Directional Blur',
    'Radial Blur',
    'Zoom Blur',
    'Spin Blur',
    'Motion Trails',
    'Echo',
    'Frame Blending',
    'Shutter Blur',
    'Speed Blur',
    'Ghost Trail',
    'Strobe Motion',
  ]),
  makeCategory('light-glow', 'Light & Glow Effects', 'Light & Glow', [
    'Lens Flare',
    'Light Leaks',
    'Glow',
    'Bloom',
    'Light Rays',
    'God Rays',
    'Neon Glow',
    'Light Sweep',
    'Anamorphic Streaks',
    'Flash Effect',
    'Soft Glow',
    'Pulsing Glow',
    'Edge Glow',
    'Electric Glow',
  ]),
  makeCategory('particle', 'Particle Effects', 'Particles', [
    'Particle Burst',
    'Floating Particles',
    'Sparks',
    'Fireflies',
    'Snow',
    'Rain',
    'Ash',
    'Dust',
    'Particle Disintegration',
    'Energy Particles',
    'Confetti',
    'Bubbles',
    'Embers',
    'Star Particles',
  ]),
  makeCategory('glitch-digital', 'Glitch & Digital Effects', 'Glitch & Digital', [
    'RGB Split',
    'Digital Glitch',
    'VHS',
    'Signal Interference',
    'Scanlines',
    'Pixel Sorting',
    'Digital Displacement',
    'Chromatic Aberration',
    'Datamosh',
    'Pixel Glitch',
    'Screen Tear',
    'Digital Noise',
    'RGB Flicker',
    'Corrupted Frame',
  ]),
  makeCategory('atmospheric', 'Atmospheric Effects', 'Atmospheric', [
    'Smoke',
    'Fog',
    'Haze',
    'Mist',
    'Heat Distortion',
    'Underwater Distortion',
    'Wind-blown Dust',
    'Storm Atmosphere',
    'Rainfall',
    'Heavy Rain',
    'Snowstorm',
    'Cloud Movement',
    'Volumetric Fog',
    'Dust Storm',
  ]),
  makeCategory('distortion-lens', 'Distortion & Lens Effects', 'Distortion & Lens', [
    'Fisheye',
    'Lens Distortion',
    'Barrel Distortion',
    'Pincushion Distortion',
    'Ripple',
    'Wave Distortion',
    'Displacement',
    'Lens Warp',
    'Tilt Shift',
    'Liquid Distortion',
    'Swirl',
    'Pinch',
    'Bulge',
    'Heat Wave Warp',
  ]),
  makeCategory('artistic', 'Artistic Effects', 'Artistic', [
    'Posterize',
    'Sketch',
    'Cartoon',
    'Oil Painting',
    'Infrared',
    'Halftone',
    'Negative',
    'Duotone',
    'Color Inversion',
    'Watercolor',
    'Comic Book',
    'Pencil Drawing',
    'Vintage Illustration',
    'Mosaic',
    'Pixel Art',
  ]),
  makeCategory('cinematic', 'Cinematic Effects', 'Cinematic', [
    'Film Grain',
    'Vignette',
    'Cinematic Glow',
    'Film Damage',
    'Film Burn',
    'Subject Spotlight',
    'Cinematic Light Streaks',
    'Color Bleed',
    'Double Exposure',
    'Film Scratches',
    'Film Flicker',
    'Gate Weave',
    'Vintage Film',
    'Letterbox',
    'Anamorphic Look',
  ]),
  makeCategory('sharpness-detail', 'Sharpness & Detail Effects', 'Sharpness & Detail', [
    'Sharpen',
    'Smart Sharpen',
    'Edge Sharpen',
    'Detail Enhancement',
    'Clarity',
    'Texture Enhancement',
    'High-Pass Sharpen',
    'Fine Detail',
    'Edge Contrast',
    'Soft Detail Recovery',
  ]),
];

export const TOTAL_EFFECTS_COUNT = EFFECTS_CATALOG.reduce(
  (sum, section) => sum + section.effects.length,
  0
);

export const EFFECTS_BY_ID: Record<string, EffectItem> = Object.fromEntries(
  EFFECTS_CATALOG.flatMap((section) => section.effects.map((fx) => [fx.id, fx]))
);
