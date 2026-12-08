import { BackgroundRemovalConfig, ColorAdjustments } from '../types/studio';

export type BackgroundCategoryId =
  | 'removal'
  | 'replacement'
  | 'chroma'
  | 'blur'
  | 'solid'
  | 'gradient'
  | 'image'
  | 'video';

export interface BackgroundCategorySectionInfo {
  id: BackgroundCategoryId;
  title: string;
}

export const BACKGROUND_CATEGORIES: BackgroundCategorySectionInfo[] = [
  { id: 'removal', title: 'Background Removal' },
  { id: 'replacement', title: 'Background Replacement' },
  { id: 'chroma', title: 'Green Screen & Chroma Key' },
  { id: 'blur', title: 'Background Blur' },
  { id: 'solid', title: 'Solid Colour Backgrounds' },
  { id: 'gradient', title: 'Gradient Backgrounds' },
  { id: 'image', title: 'Image Backgrounds' },
  { id: 'video', title: 'Video Backgrounds' },
];

export interface BackgroundToolItem {
  id: string;
  categoryId: BackgroundCategoryId;
  name: string;
  description: string;
  gifSrc: string;
  defaultConfig?: Partial<BackgroundRemovalConfig>;
}

export const BACKGROUND_CATALOG: Array<{
  id: BackgroundCategoryId;
  title: string;
  tools: BackgroundToolItem[];
}> = [
  {
    id: 'removal',
    title: 'Background Removal',
    tools: [
      {
        id: 'ai-background-remover',
        categoryId: 'removal',
        name: 'AI Background Remover',
        description: 'Automatically separate subject from background using AI subject segmentation.',
        gifSrc: '/assets/gifs/backgrounds/ai-background-remover.gif',
        defaultConfig: { enabled: true, model: 'selfie', replacementMode: 'transparent' },
      },
      {
        id: 'smart-subject-cutout',
        categoryId: 'removal',
        name: 'Smart Subject Cutout',
        description: 'Precise edge detection for crisp subject isolation.',
        gifSrc: '/assets/gifs/backgrounds/smart-subject-cutout.gif',
        defaultConfig: { enabled: true, model: 'general', replacementMode: 'transparent' },
      },
      {
        id: 'green-screen-removal',
        categoryId: 'removal',
        name: 'Green Screen Removal',
        description: 'Remove green screen backdrops instantly with chroma suppression.',
        gifSrc: '/assets/gifs/backgrounds/green-screen-removal.gif',
        defaultConfig: { enabled: true, model: 'chromakey', chromaColor: '#00b140' },
      },
      {
        id: 'hair-detail-refinement',
        categoryId: 'removal',
        name: 'Hair Detail Refinement',
        description: 'Preserve individual hair strands and translucent edges during cutout.',
        gifSrc: '/assets/gifs/backgrounds/hair-detail-refinement.gif',
        defaultConfig: { enabled: true, edgeSoftness: 2 },
      },
      {
        id: 'edge-refinement',
        categoryId: 'removal',
        name: 'Edge Refinement',
        description: 'Smooth and feather matte boundaries to eliminate halos.',
        gifSrc: '/assets/gifs/backgrounds/edge-refinement.gif',
        defaultConfig: { edgeSoftness: 3 },
      },
      {
        id: 'object-isolation',
        categoryId: 'removal',
        name: 'Object Isolation',
        description: 'Isolate specific foreground elements from busy environments.',
        gifSrc: '/assets/gifs/backgrounds/object-isolation.gif',
        defaultConfig: { threshold: 0.5 },
      },
      {
        id: 'background-transparency',
        categoryId: 'removal',
        name: 'Background Transparency',
        description: 'Export or preview video with transparent alpha channel.',
        gifSrc: '/assets/gifs/backgrounds/background-transparency.gif',
        defaultConfig: { replacementMode: 'transparent' },
      },
      {
        id: 'subject-mask-refinement',
        categoryId: 'removal',
        name: 'Subject Mask Refinement',
        description: 'Fine-tune segmentation confidence thresholds and smoothing.',
        gifSrc: '/assets/gifs/backgrounds/subject-mask-refinement.gif',
        defaultConfig: { temporalSmoothing: 0.7 },
      },
    ],
  },
  {
    id: 'replacement',
    title: 'Background Replacement',
    tools: [
      {
        id: 'ai-background-replacement',
        categoryId: 'replacement',
        name: 'AI Background Replacement',
        description: 'Replace removed background with generated or selected environments.',
        gifSrc: '/assets/gifs/backgrounds/ai-background-replacement.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#1e293b' },
      },
      {
        id: 'custom-background-replacement',
        categoryId: 'replacement',
        name: 'Custom Background Replacement',
        description: 'Place subject over custom uploaded image or video backdrop.',
        gifSrc: '/assets/gifs/backgrounds/custom-background-replacement.gif',
        defaultConfig: { enabled: true, replacementMode: 'image' },
      },
      {
        id: 'studio-background',
        categoryId: 'replacement',
        name: 'Studio Background',
        description: 'Professional cyclorama studio lighting backdrop.',
        gifSrc: '/assets/gifs/backgrounds/studio-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#0f172a' },
      },
      {
        id: 'office-background',
        categoryId: 'replacement',
        name: 'Office Background',
        description: 'Modern corporate office interior setting.',
        gifSrc: '/assets/gifs/backgrounds/office-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#1e3a8a' },
      },
      {
        id: 'indoor-background',
        categoryId: 'replacement',
        name: 'Indoor Background',
        description: 'Cozy living room interior backdrop.',
        gifSrc: '/assets/gifs/backgrounds/indoor-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#78350f' },
      },
      {
        id: 'outdoor-background',
        categoryId: 'replacement',
        name: 'Outdoor Background',
        description: 'Sunlit natural outdoor environment.',
        gifSrc: '/assets/gifs/backgrounds/outdoor-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#065f46' },
      },
      {
        id: 'background-expansion',
        categoryId: 'replacement',
        name: 'Background Expansion',
        description: 'Extend background canvas aspect ratio seamlessly.',
        gifSrc: '/assets/gifs/backgrounds/background-expansion.gif',
      },
      {
        id: 'replace-scene',
        categoryId: 'replacement',
        name: 'Replace Scene',
        description: 'Switch entire scene composition instantly.',
        gifSrc: '/assets/gifs/backgrounds/replace-scene.gif',
      },
    ],
  },
  {
    id: 'chroma',
    title: 'Green Screen & Chroma Key',
    tools: [
      {
        id: 'chroma-key',
        categoryId: 'chroma',
        name: 'Chroma Key',
        description: 'Advanced green/blue screen removal with color tolerance.',
        gifSrc: '/assets/gifs/backgrounds/chroma-key.gif',
        defaultConfig: { enabled: true, model: 'chromakey', chromaColor: '#00b140', chromaTolerance: 0.3 },
      },
      {
        id: 'colour-picker',
        categoryId: 'chroma',
        name: 'Colour Picker',
        description: 'Sample backdrop color directly from video frame.',
        gifSrc: '/assets/gifs/backgrounds/colour-picker.gif',
        defaultConfig: { enabled: true, model: 'chromakey' },
      },
      {
        id: 'green-spill-removal',
        categoryId: 'chroma',
        name: 'Green Spill Removal',
        description: 'Suppress green light bounce on subject edges.',
        gifSrc: '/assets/gifs/backgrounds/green-spill-removal.gif',
        defaultConfig: { edgeSoftness: 2 },
      },
      {
        id: 'blue-screen-removal',
        categoryId: 'chroma',
        name: 'Blue Screen Removal',
        description: 'Optimized keying for blue backdrop stages.',
        gifSrc: '/assets/gifs/backgrounds/blue-screen-removal.gif',
        defaultConfig: { enabled: true, model: 'chromakey', chromaColor: '#2563eb' },
      },
      {
        id: 'key-edge-refinement',
        categoryId: 'chroma',
        name: 'Key Edge Refinement',
        description: 'Clean semi-transparent shadows and key edges.',
        gifSrc: '/assets/gifs/backgrounds/key-edge-refinement.gif',
      },
      {
        id: 'transparency-adjustment',
        categoryId: 'chroma',
        name: 'Transparency Adjustment',
        description: 'Control alpha clipping and feathering range.',
        gifSrc: '/assets/gifs/backgrounds/transparency-adjustment.gif',
      },
    ],
  },
  {
    id: 'blur',
    title: 'Background Blur',
    tools: [
      {
        id: 'gaussian-blur',
        categoryId: 'blur',
        name: 'Gaussian Blur',
        description: 'Smooth uniform background bokeh effect.',
        gifSrc: '/assets/gifs/backgrounds/gaussian-blur.gif',
      },
      {
        id: 'lens-blur',
        categoryId: 'blur',
        name: 'Lens Blur',
        description: 'Cinematic circular aperture blur simulation.',
        gifSrc: '/assets/gifs/backgrounds/lens-blur.gif',
      },
      {
        id: 'portrait-blur',
        categoryId: 'blur',
        name: 'Portrait Blur',
        description: 'Shallow depth of field isolating portrait subject.',
        gifSrc: '/assets/gifs/backgrounds/portrait-blur.gif',
      },
      {
        id: 'motion-blur',
        categoryId: 'blur',
        name: 'Motion Blur',
        description: 'Directional speed blur for dynamic background action.',
        gifSrc: '/assets/gifs/backgrounds/motion-blur.gif',
      },
      {
        id: 'radial-blur',
        categoryId: 'blur',
        name: 'Radial Blur',
        description: 'Zoom burst background focus effect.',
        gifSrc: '/assets/gifs/backgrounds/radial-blur.gif',
      },
      {
        id: 'soft-focus',
        categoryId: 'blur',
        name: 'Soft Focus',
        description: 'Dreamy ethereal background diffusion.',
        gifSrc: '/assets/gifs/backgrounds/soft-focus.gif',
      },
    ],
  },
  {
    id: 'solid',
    title: 'Solid Colour Backgrounds',
    tools: [
      {
        id: 'black-background',
        categoryId: 'solid',
        name: 'Black Background',
        description: 'Solid pure black backdrop (#000000).',
        gifSrc: '/assets/gifs/backgrounds/black-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#000000' },
      },
      {
        id: 'white-background',
        categoryId: 'solid',
        name: 'White Background',
        description: 'Solid clean white backdrop (#ffffff).',
        gifSrc: '/assets/gifs/backgrounds/white-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#ffffff' },
      },
      {
        id: 'blue-background',
        categoryId: 'solid',
        name: 'Blue Background',
        description: 'Vibrant studio blue backdrop.',
        gifSrc: '/assets/gifs/backgrounds/blue-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#1d9bf0' },
      },
      {
        id: 'red-background',
        categoryId: 'solid',
        name: 'Red Background',
        description: 'Bold expressive red backdrop.',
        gifSrc: '/assets/gifs/backgrounds/red-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#ef4444' },
      },
      {
        id: 'green-background',
        categoryId: 'solid',
        name: 'Green Background',
        description: 'Chroma green backdrop.',
        gifSrc: '/assets/gifs/backgrounds/green-background.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#22c55e' },
      },
      {
        id: 'custom-colour',
        categoryId: 'solid',
        name: 'Custom Colour',
        description: 'Pick any custom solid background colour.',
        gifSrc: '/assets/gifs/backgrounds/custom-colour.gif',
        defaultConfig: { enabled: true, replacementMode: 'color', replacementColor: '#8b5cf6' },
      },
    ],
  },
  {
    id: 'gradient',
    title: 'Gradient Backgrounds',
    tools: [
      {
        id: 'linear-gradient',
        categoryId: 'gradient',
        name: 'Linear Gradient',
        description: 'Smooth directional color transition.',
        gifSrc: '/assets/gifs/backgrounds/linear-gradient.gif',
      },
      {
        id: 'radial-gradient',
        categoryId: 'gradient',
        name: 'Radial Gradient',
        description: 'Circular vignette color gradient.',
        gifSrc: '/assets/gifs/backgrounds/radial-gradient.gif',
      },
      {
        id: 'sunset-gradient',
        categoryId: 'gradient',
        name: 'Sunset Gradient',
        description: 'Warm amber, pink and purple dusk gradient.',
        gifSrc: '/assets/gifs/backgrounds/sunset-gradient.gif',
      },
      {
        id: 'neon-gradient',
        categoryId: 'gradient',
        name: 'Neon Gradient',
        description: 'Electric cyan, violet and magenta glow.',
        gifSrc: '/assets/gifs/backgrounds/neon-gradient.gif',
      },
      {
        id: 'custom-gradient',
        categoryId: 'gradient',
        name: 'Custom Gradient',
        description: 'Design custom multi-stop color gradients.',
        gifSrc: '/assets/gifs/backgrounds/custom-gradient.gif',
      },
    ],
  },
  {
    id: 'image',
    title: 'Image Backgrounds',
    tools: [
      {
        id: 'nature-backgrounds',
        categoryId: 'image',
        name: 'Nature Backgrounds',
        description: 'Scenic forests, mountains and landscapes.',
        gifSrc: '/assets/gifs/backgrounds/nature-backgrounds.gif',
      },
      {
        id: 'city-backgrounds',
        categoryId: 'image',
        name: 'City Backgrounds',
        description: 'Urban skylines and architectural wonders.',
        gifSrc: '/assets/gifs/backgrounds/city-backgrounds.gif',
      },
      {
        id: 'studio-backgrounds',
        categoryId: 'image',
        name: 'Studio Backgrounds',
        description: 'Professional studio photography sets.',
        gifSrc: '/assets/gifs/backgrounds/studio-backgrounds.gif',
      },
      {
        id: 'architecture-backgrounds',
        categoryId: 'image',
        name: 'Architecture Backgrounds',
        description: 'Modern minimalist interior architecture.',
        gifSrc: '/assets/gifs/backgrounds/architecture-backgrounds.gif',
      },
      {
        id: 'abstract-backgrounds',
        categoryId: 'image',
        name: 'Abstract Backgrounds',
        description: 'Stylized graphic art and textures.',
        gifSrc: '/assets/gifs/backgrounds/abstract-backgrounds.gif',
      },
      {
        id: 'upload-image',
        categoryId: 'image',
        name: 'Upload Image',
        description: 'Import custom background photo from device.',
        gifSrc: '/assets/gifs/backgrounds/upload-image.gif',
      },
    ],
  },
  {
    id: 'video',
    title: 'Video Backgrounds',
    tools: [
      {
        id: 'nature-video-backgrounds',
        categoryId: 'video',
        name: 'Nature Video Backgrounds',
        description: 'Moving waterfalls, forests and skies.',
        gifSrc: '/assets/gifs/backgrounds/nature-video-backgrounds.gif',
      },
      {
        id: 'city-video-backgrounds',
        categoryId: 'video',
        name: 'City Video Backgrounds',
        description: 'Bustling city traffic and neon nightscapes.',
        gifSrc: '/assets/gifs/backgrounds/city-video-backgrounds.gif',
      },
      {
        id: 'abstract-motion-backgrounds',
        categoryId: 'video',
        name: 'Abstract Motion Backgrounds',
        description: 'Fluid wave animations and light leaks.',
        gifSrc: '/assets/gifs/backgrounds/abstract-motion-backgrounds.gif',
      },
      {
        id: 'particle-video-backgrounds',
        categoryId: 'video',
        name: 'Particle Video Backgrounds',
        description: 'Floating dust motes and bokeh particles.',
        gifSrc: '/assets/gifs/backgrounds/particle-video-backgrounds.gif',
      },
      {
        id: 'cinematic-video-backgrounds',
        categoryId: 'video',
        name: 'Cinematic Video Backgrounds',
        description: 'Atmospheric moving background footage.',
        gifSrc: '/assets/gifs/backgrounds/cinematic-video-backgrounds.gif',
      },
      {
        id: 'upload-video',
        categoryId: 'video',
        name: 'Upload Video',
        description: 'Import custom moving background video.',
        gifSrc: '/assets/gifs/backgrounds/upload-video.gif',
      },
    ],
  },
];

export const TOTAL_BACKGROUND_TOOLS_COUNT = BACKGROUND_CATALOG.reduce(
  (sum, sec) => sum + sec.tools.length,
  0
);

export const BACKGROUND_TOOLS_BY_ID: Record<string, BackgroundToolItem> = Object.fromEntries(
  BACKGROUND_CATALOG.flatMap((sec) => sec.tools.map((t) => [t.id, t]))
);
