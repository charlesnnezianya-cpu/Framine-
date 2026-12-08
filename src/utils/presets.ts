import {
  AspectRatioOption,
  BackgroundRemovalConfig,
  ColorAdjustments,
  ColorPreset,
  CurvePoint,
  HslColorBand,
  HslTriple,
  SelectiveColorQuad,
  TransformProps,
} from '../types/studio';

export const ASPECT_RATIO_PRESETS: AspectRatioOption[] = [
  {
    id: '16:9',
    label: '16:9',
    ratio: '16:9',
    useCase: 'Landscape video',
    width: 1920,
    height: 1080,
  },
  {
    id: '9:16',
    label: '9:16',
    ratio: '9:16',
    useCase: 'Vertical video',
    width: 1080,
    height: 1920,
  },
  {
    id: '1:1',
    label: '1:1',
    ratio: '1:1',
    useCase: 'Square',
    width: 1080,
    height: 1080,
  },
  {
    id: '4:5',
    label: '4:5',
    ratio: '4:5',
    useCase: 'Portrait social media',
    width: 1080,
    height: 1350,
  },
  {
    id: '5:4',
    label: '5:4',
    ratio: '5:4',
    useCase: 'Landscape photography',
    width: 1350,
    height: 1080,
  },
  {
    id: '4:3',
    label: '4:3',
    ratio: '4:3',
    useCase: 'Standard landscape',
    width: 1440,
    height: 1080,
  },
  {
    id: '3:4',
    label: '3:4',
    ratio: '3:4',
    useCase: 'Portrait',
    width: 1080,
    height: 1440,
  },
  {
    id: '2:1',
    label: '2:1',
    ratio: '2:1',
    useCase: 'Wide cinematic',
    width: 2160,
    height: 1080,
  },
  {
    id: '21:9',
    label: '21:9',
    ratio: '21:9',
    useCase: 'Ultrawide cinematic',
    width: 2560,
    height: 1080,
  },
  {
    id: 'custom',
    label: 'Custom',
    ratio: 'Custom',
    useCase: 'Custom dimensions',
    width: 1920,
    height: 1080,
  },
];

export const DEFAULT_CURVE_POINTS: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 0.25, y: 0.25 },
  { x: 0.5, y: 0.5 },
  { x: 0.75, y: 0.75 },
  { x: 1, y: 1 },
];

export const DEFAULT_RGB_CURVES = {
  r: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
  g: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
  b: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
};

export const DEFAULT_COLOR_WHEELS = {
  shadows: { hue: 0, sat: 0, lum: 0 },
  midtones: { hue: 0, sat: 0, lum: 0 },
  highlights: { hue: 0, sat: 0, lum: 0 },
};

export const DEFAULT_COLOR_BALANCE = { red: 0, green: 0, blue: 0 };
export const DEFAULT_COLOR_CORRECTION = { lift: 0, gamma: 0, gain: 0 };
export const DEFAULT_SPLIT_TONING = {
  shadowHue: 215,
  shadowSat: 0,
  highlightHue: 40,
  highlightSat: 0,
  balance: 0,
};
export const DEFAULT_COLOR_MIXER = { red: 0, green: 0, blue: 0 };
export const DEFAULT_ZONE_TINT = { hue: 210, intensity: 0 };

const makeHslBand = (): HslTriple => ({ h: 0, s: 0, l: 0 });
export const DEFAULT_HSL_ADJUSTMENT: Record<HslColorBand, HslTriple> = {
  reds: makeHslBand(),
  yellows: makeHslBand(),
  greens: makeHslBand(),
  cyans: makeHslBand(),
  blues: makeHslBand(),
  magentas: makeHslBand(),
};

const makeSelectiveBand = (): SelectiveColorQuad => ({ c: 0, m: 0, y: 0, k: 0 });
export const DEFAULT_SELECTIVE_COLOR: Record<HslColorBand, SelectiveColorQuad> = {
  reds: makeSelectiveBand(),
  yellows: makeSelectiveBand(),
  greens: makeSelectiveBand(),
  cyans: makeSelectiveBand(),
  blues: makeSelectiveBand(),
  magentas: makeSelectiveBand(),
};

export const DEFAULT_ADJUSTMENTS: ColorAdjustments = {
  brightness: 0,
  exposure: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  sharpening: 0,
  blur: 0,
  clarity: 0,
  vignette: 0,
  grain: 0,
  fade: 0,
  presetId: 'none',
  filterIntensity: 100,
  gamma: 0,
  lightness: 0,
  vibrance: 0,
  hue: 0,
  colorBalance: { ...DEFAULT_COLOR_BALANCE },
  colorIntensity: 0,
  colorCorrection: { ...DEFAULT_COLOR_CORRECTION },
  smartSharpen: 0,
  definition: 0,
  texture: 0,
  detailEnhancement: 0,
  noiseReduction: 0,
  grainReduction: 0,
  shadowsColor: { ...DEFAULT_ZONE_TINT },
  midtonesColor: { ...DEFAULT_ZONE_TINT },
  highlightsColor: { hue: 40, intensity: 0 },
  colorWheels: {
    shadows: { ...DEFAULT_COLOR_WHEELS.shadows },
    midtones: { ...DEFAULT_COLOR_WHEELS.midtones },
    highlights: { ...DEFAULT_COLOR_WHEELS.highlights },
  },
  colorCurves: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
  rgbCurves: {
    r: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
    g: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
    b: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
  },
  splitToning: { ...DEFAULT_SPLIT_TONING },
  colorMixer: { ...DEFAULT_COLOR_MIXER },
  hslAdjustment: {
    reds: makeHslBand(),
    yellows: makeHslBand(),
    greens: makeHslBand(),
    cyans: makeHslBand(),
    blues: makeHslBand(),
    magentas: makeHslBand(),
  },
  selectiveColor: {
    reds: makeSelectiveBand(),
    yellows: makeSelectiveBand(),
    greens: makeSelectiveBand(),
    cyans: makeSelectiveBand(),
    blues: makeSelectiveBand(),
    magentas: makeSelectiveBand(),
  },
  bloom: 0,
  dehaze: 0,
  blackPoint: 0,
  whitePoint: 0,
};

export function createDefaultAdjustments(): ColorAdjustments {
  return {
    ...DEFAULT_ADJUSTMENTS,
    colorBalance: { ...DEFAULT_COLOR_BALANCE },
    colorCorrection: { ...DEFAULT_COLOR_CORRECTION },
    shadowsColor: { ...DEFAULT_ZONE_TINT },
    midtonesColor: { ...DEFAULT_ZONE_TINT },
    highlightsColor: { hue: 40, intensity: 0 },
    colorWheels: {
      shadows: { ...DEFAULT_COLOR_WHEELS.shadows },
      midtones: { ...DEFAULT_COLOR_WHEELS.midtones },
      highlights: { ...DEFAULT_COLOR_WHEELS.highlights },
    },
    colorCurves: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
    rgbCurves: {
      r: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
      g: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
      b: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
    },
    splitToning: { ...DEFAULT_SPLIT_TONING },
    colorMixer: { ...DEFAULT_COLOR_MIXER },
    hslAdjustment: {
      reds: makeHslBand(),
      yellows: makeHslBand(),
      greens: makeHslBand(),
      cyans: makeHslBand(),
      blues: makeHslBand(),
      magentas: makeHslBand(),
    },
    selectiveColor: {
      reds: makeSelectiveBand(),
      yellows: makeSelectiveBand(),
      greens: makeSelectiveBand(),
      cyans: makeSelectiveBand(),
      blues: makeSelectiveBand(),
      magentas: makeSelectiveBand(),
    },
  };
}

export const DEFAULT_TRANSFORM: TransformProps = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipH: false,
  flipV: false,
  opacity: 1,
  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,
};

export const DEFAULT_BG_REMOVAL: BackgroundRemovalConfig = {
  enabled: false,
  model: 'selfie',
  replacementMode: 'transparent',
  replacementColor: '#0f172a',
  edgeSoftness: 3,
  threshold: 0.48,
  temporalSmoothing: 0.65,
  chromaColor: '#00b140',
  chromaTolerance: 0.28,
};

export const BUILT_IN_COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'none',
    name: 'Original',
    category: 'built-in',
    adjustments: {},
  },
  {
    id: 'bw-noir',
    name: 'Noir Monochrome',
    category: 'built-in',
    adjustments: {
      saturation: -100,
      contrast: 28,
      blacks: -18,
      whites: 14,
      vignette: 32,
      grain: 18,
    },
  },
  {
    id: 'warm-golden',
    name: 'Golden Hour',
    category: 'built-in',
    adjustments: {
      temperature: 28,
      tint: 6,
      saturation: 14,
      highlights: -10,
      shadows: 12,
      contrast: 8,
    },
  },
  {
    id: 'cool-nordic',
    name: 'Cool Nordic',
    category: 'built-in',
    adjustments: {
      temperature: -24,
      tint: -4,
      saturation: -14,
      contrast: 16,
      blacks: -8,
      clarity: 18,
    },
  },
  {
    id: 'cinema-teal',
    name: 'Cinema Amber-Teal',
    category: 'built-in',
    adjustments: {
      contrast: 22,
      saturation: 12,
      temperature: -12,
      highlights: 16,
      shadows: -14,
      vignette: 24,
      clarity: 15,
    },
  },
  {
    id: 'matte-film',
    name: 'Matte Film Stock',
    category: 'built-in',
    adjustments: {
      fade: 28,
      contrast: 10,
      saturation: -12,
      temperature: 10,
      grain: 22,
      blacks: 12,
    },
  },
];

export const SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.5, 2, 4];

export interface ResolutionPreset {
  id: string;
  label: string;
  shortName: string;
  height: number;
  standard16x9: string;
  note: string;
}

export const EXPORT_RESOLUTIONS: ResolutionPreset[] = [
  { id: '240p', label: '240p', shortName: '240p', height: 240, standard16x9: '426 × 240', note: 'Ultra-light preview' },
  { id: '360p', label: '360p', shortName: '360p', height: 360, standard16x9: '640 × 360', note: 'Mobile web draft' },
  { id: '480p', label: '480p SD', shortName: '480p', height: 480, standard16x9: '854 × 480', note: 'Standard definition' },
  { id: '720p', label: '720p HD', shortName: '720p', height: 720, standard16x9: '1280 × 720', note: 'High definition' },
  { id: '1080p', label: '1080p Full HD', shortName: '1080p', height: 1080, standard16x9: '1920 × 1080', note: 'Broadcast standard' },
  { id: '1440p', label: '1440p QHD / 2K-class', shortName: '1440p', height: 1440, standard16x9: '2560 × 1440', note: 'QHD (distinct from DCI 2K 2048×1080)' },
  { id: '2160p', label: '2160p UHD 4K', shortName: '4K UHD', height: 2160, standard16x9: '3840 × 2160', note: 'UHD 4K (distinct from DCI 4K 4096×2160)' },
  { id: '4320p', label: '4320p UHD 8K', shortName: '8K UHD', height: 4320, standard16x9: '7680 × 4320', note: 'Server FFmpeg encode (high memory)' },
  { id: 'custom', label: 'Custom Resolution', shortName: 'Custom', height: 1080, standard16x9: 'Custom W × H', note: 'User-defined pixel dimensions' },
];

export const EXPORT_FPS_OPTIONS = [
  { value: '23.976', num: 23.976, label: '23.976 FPS (Cinema NTSC)' },
  { value: '24', num: 24, label: '24 FPS (True Cinema)' },
  { value: '25', num: 25, label: '25 FPS (PAL Broadcast)' },
  { value: '29.97', num: 29.97, label: '29.97 FPS (NTSC Broadcast)' },
  { value: '30', num: 30, label: '30 FPS (Standard Web)' },
  { value: '50', num: 50, label: '50 FPS (PAL High Motion)' },
  { value: '59.94', num: 59.94, label: '59.94 FPS (NTSC Smooth)' },
  { value: '60', num: 60, label: '60 FPS (High Frame Rate)' },
  { value: '120', num: 120, label: '120 FPS (Ultra High Rate)' },
];

export const QUALITY_PRESETS = [
  { id: 'low', label: 'Low', bitrateKbps: 2500, desc: 'Compact sharing' },
  { id: 'standard', label: 'Standard', bitrateKbps: 6000, desc: 'Balanced web delivery' },
  { id: 'high', label: 'High', bitrateKbps: 12000, desc: 'Crisp master quality' },
  { id: 'very_high', label: 'Very High', bitrateKbps: 24000, desc: 'Archival / heavy motion' },
  { id: 'custom', label: 'Custom Bitrate', bitrateKbps: 10000, desc: 'Manual Kbps target' },
];
