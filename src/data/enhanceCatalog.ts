export interface EnhanceToolItem {
  id: string;
  name: string;
  description: string;
  gifSrc: string;
}

export const ENHANCE_TOOLS_CATALOG: EnhanceToolItem[] = [
  {
    id: 'ultra-ai-4k-upscale',
    name: 'Ultra AI 4K Upscale',
    description: 'Advanced neural upscaling restoring crisp high-resolution pixel detail and texture clarity.',
    gifSrc: '/assets/gifs/enhance/ultra-ai-4k-upscale.gif',
  },
  {
    id: 'ai-denoise',
    name: 'AI Denoise',
    description: 'Remove low-light sensor noise and grain while preserving sharp structural edges.',
    gifSrc: '/assets/gifs/enhance/ai-denoise.gif',
  },
  {
    id: 'detail-face-recovery',
    name: 'Detail & Face Recovery',
    description: 'Enhance facial features, skin texture, and portrait clarity using neural restoration.',
    gifSrc: '/assets/gifs/enhance/detail-face-recovery.gif',
  },
  {
    id: 'ai-stabilization',
    name: 'AI Stabilization',
    description: 'Smooth out handheld camera shake and jitter with smart motion estimation.',
    gifSrc: '/assets/gifs/enhance/ai-stabilization.gif',
  },
  {
    id: 'frame-interpolation',
    name: 'Frame Interpolation',
    description: 'Generate intermediate frames for ultra-smooth high framerate playback and slow motion.',
    gifSrc: '/assets/gifs/enhance/frame-interpolation.gif',
  },
  {
    id: 'motion-deblur',
    name: 'Motion Deblur',
    description: 'Restore sharp focus to blurred fast-moving action footage.',
    gifSrc: '/assets/gifs/enhance/motion-deblur.gif',
  },
  {
    id: 'video-restoration',
    name: 'Video Restoration',
    description: 'Repair compression artifacts, analog tape damage, and temporal jitter.',
    gifSrc: '/assets/gifs/enhance/video-restoration.gif',
  },
  {
    id: 'sdr-to-hdr',
    name: 'SDR to HDR Enhancement',
    description: 'Expand dynamic range, luminance depth, and vivid color brilliance.',
    gifSrc: '/assets/gifs/enhance/sdr-to-hdr.gif',
  },
  {
    id: 'ai-sharpening',
    name: 'AI Sharpening',
    description: 'Intelligent edge sharpening accentuating fine details without ringing artifacts.',
    gifSrc: '/assets/gifs/enhance/ai-sharpening.gif',
  },
];

export const ENHANCE_TOOLS_BY_ID: Record<string, EnhanceToolItem> = Object.fromEntries(
  ENHANCE_TOOLS_CATALOG.map((t) => [t.id, t])
);
