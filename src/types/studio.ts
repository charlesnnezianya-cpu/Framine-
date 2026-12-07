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

export interface TimelineClip {
  id: string;
  trackId: string;
  assetId: string;
  name: string;
  startTime: number; // timeline start in seconds
  duration: number; // timeline duration in seconds
  sourceIn: number; // source media start offset in seconds
  sourceOut: number; // source media end offset in seconds
  speed: number; // 0.25 to 4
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
