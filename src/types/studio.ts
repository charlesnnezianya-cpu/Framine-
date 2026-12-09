export type AspectRatioId =
  | '16:9'
  | '9:16'
  | '1:1'
  | '4:5'
  | '5:4'
  | '4:3'
  | '3:4'
  | '2:1'
  | '21:9'
  | 'custom';

export type CanvasFitMode = 'fit' | 'fill' | 'crop' | 'preserve';

export interface AspectRatioOption {
  id: AspectRatioId;
  label: string;
  ratio: string;
  useCase: string;
  width: number;
  height: number;
}

export type MediaType = 'video' | 'image' | 'audio';

export interface MediaAsset {
  id: string;
  name: string;
  type: MediaType;
  mimeType: string;
  sizeBytes: number;
  duration: number; // seconds (default 5s for images)
  width: number;
  height: number;
  fps?: number;
  thumbnailDataUrl: string;
  waveformPeaks?: number[];
  missing?: boolean;
  isVoiceRecording?: boolean;
  isAiVoiceOver?: boolean;
  enhancedFromId?: string;
  enhancementNote?: string;
  createdAt: number;
}

export interface CurvePoint {
  x: number; // 0 to 1
  y: number; // 0 to 1
}

export interface ColorZoneTint {
  hue: number; // 0 to 360
  intensity: number; // 0 to 100
}

export interface ColorWheelZone {
  hue: number; // 0 to 360
  sat: number; // 0 to 100
  lum: number; // -50 to 50
}

export interface HslTriple {
  h: number; // -60 to 60
  s: number; // -100 to 100
  l: number; // -100 to 100
}

export type HslColorBand = 'reds' | 'yellows' | 'greens' | 'cyans' | 'blues' | 'magentas';

export interface SelectiveColorQuad {
  c: number; // -100 to 100
  m: number; // -100 to 100
  y: number; // -100 to 100
  k: number; // -100 to 100
}

export interface ColorAdjustments {
  brightness: number; // -100 to 100
  exposure: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  temperature: number; // -100 to 100
  tint: number; // -100 to 100
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  whites: number; // -100 to 100
  blacks: number; // -100 to 100
  sharpening: number; // 0 to 100
  blur: number; // 0 to 100
  clarity: number; // 0 to 100
  vignette: number; // 0 to 100
  grain: number; // 0 to 100
  fade: number; // 0 to 100
  presetId: string;
  filterIntensity?: number; // 0 to 100 (default 100)

  // Extended Light & Exposure
  gamma?: number; // -100 to 100
  lightness?: number; // -100 to 100

  // Extended Colour
  vibrance?: number; // -100 to 100
  hue?: number; // -180 to 180
  colorBalance?: { red: number; green: number; blue: number }; // -100 to 100
  colorIntensity?: number; // -100 to 100
  colorCorrection?: { lift: number; gamma: number; gain: number }; // -100 to 100

  // Extended Detail & Clarity
  smartSharpen?: number; // 0 to 100
  definition?: number; // 0 to 100
  texture?: number; // -100 to 100
  detailEnhancement?: number; // 0 to 100
  noiseReduction?: number; // 0 to 100
  grainReduction?: number; // 0 to 100

  // Extended Colour Grading
  shadowsColor?: ColorZoneTint;
  midtonesColor?: ColorZoneTint;
  highlightsColor?: ColorZoneTint;
  colorWheels?: {
    shadows: ColorWheelZone;
    midtones: ColorWheelZone;
    highlights: ColorWheelZone;
  };
  colorCurves?: CurvePoint[];
  rgbCurves?: {
    r: CurvePoint[];
    g: CurvePoint[];
    b: CurvePoint[];
  };
  splitToning?: {
    shadowHue: number;
    shadowSat: number;
    highlightHue: number;
    highlightSat: number;
    balance: number; // -100 to 100
  };
  colorMixer?: { red: number; green: number; blue: number }; // -100 to 100
  hslAdjustment?: Record<HslColorBand, HslTriple>;
  selectiveColor?: Record<HslColorBand, SelectiveColorQuad>;

  // Extended Finishing
  bloom?: number; // 0 to 100
  dehaze?: number; // -100 to 100
  blackPoint?: number; // 0 to 100
  whitePoint?: number; // 0 to 100
}

export interface ColorPreset {
  id: string;
  name: string;
  category: 'built-in' | 'custom';
  adjustments: Partial<ColorAdjustments>;
}

export interface TransformProps {
  x: number; // -100 to 100 (% of canvas width offset from center)
  y: number; // -100 to 100 (% of canvas height offset from center)
  scale: number; // 0.1 to 4.0
  rotation: number; // -180 to 180 deg
  flipH: boolean;
  flipV: boolean;
  opacity: number; // 0 to 1
  cropTop: number; // 0 to 0.45
  cropRight: number; // 0 to 0.45
  cropBottom: number; // 0 to 0.45
  cropLeft: number; // 0 to 0.45
}

export interface BackgroundRemovalConfig {
  enabled: boolean;
  model: 'selfie' | 'general' | 'chromakey';
  replacementMode: 'transparent' | 'color' | 'image' | 'video';
  replacementColor: string;
  replacementAssetId?: string;
  edgeSoftness: number; // 0 to 10
  threshold: number; // 0.1 to 0.9
  temporalSmoothing: number; // 0 to 0.9
  chromaColor: string;
  chromaTolerance: number; // 0.05 to 0.6
}

export type TrackType = 'video' | 'overlay' | 'audio' | 'voiceover';

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  locked: boolean;
  hidden: boolean;
  muted: boolean;
  opacity?: number;
  volume?: number;
}

export interface WaveformDisplayConfig {
  amplitude: number; // 0.5 to 2.5
  normalize: boolean;
}

export type SpeedMode = 'normal' | 'curve';

export type SpeedCurvePresetId =
  | 'custom'
  | 'montage'
  | 'hero'
  | 'bullet-time'
  | 'flash-in'
  | 'flash-out';

export interface SpeedCurvePoint {
  id: string;
  position: number; // 0.0 to 1.0 normalized timeline progress along clip
  speed: number; // 0.25 to 2.0 playback speed multiplier
  handleTension?: number; // 0 to 1 (0 = crisp/linear corner, 1 = smooth ease)
  interpolation?: 'smooth' | 'linear';
}

export interface SpeedCurveConfig {
  presetId: SpeedCurvePresetId;
  points: SpeedCurvePoint[];
}

export interface TimelineClip {
  id: string;
  trackId: string;
  assetId: string;
  name: string;
  startTime: number; // timeline start in seconds
  duration: number; // timeline duration in seconds
  sourceIn: number; // source media start offset in seconds
  sourceOut: number; // source media end offset in seconds
  speed: number; // 0.25 to 2.0 normal playback rate
  speedMode?: SpeedMode;
  speedCurve?: SpeedCurveConfig;
  reversed: boolean;
  volume: number; // 0 to 2
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  muted: boolean;
  waveformDisplay?: WaveformDisplayConfig;
  transform: TransformProps;
  adjustments: ColorAdjustments;
  bgRemoval: BackgroundRemovalConfig;
}

export interface ProjectCanvas {
  width: number;
  height: number;
  aspectRatioId: AspectRatioId;
  fitMode: CanvasFitMode;
  fps: number;
}

export interface TimelineEffect {
  id: string;
  effectDefinitionId: string;
  name: string;
  startTime: number;
  duration: number;
  targetTrackId: string;
  enabled: boolean;
  toolInstanceId: string;
}

export interface StudioProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  thumbnailDataUrl: string;
  canvas: ProjectCanvas;
  assets: MediaAsset[];
  tracks: Track[];
  clips: TimelineClip[];
  effects?: TimelineEffect[];
  transitions?: Record<string, {
    transitionId: string;
    duration: number;
    intensity?: number;
    direction?: 'left' | 'right' | 'up' | 'down';
    easing?: string;
  }>;
  customPresets: ColorPreset[];
}

export interface ServerCapabilities {
  ffmpegAvailable: boolean;
  encoders: {
    h264: boolean;
    h265: boolean;
    vp9: boolean;
    gif: boolean;
  };
  geminiConfigured: boolean;
}
