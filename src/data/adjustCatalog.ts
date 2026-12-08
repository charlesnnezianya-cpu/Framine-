export type AdjustToolId =
  | 'brightness'
  | 'contrast'
  | 'exposure'
  | 'hue'
  | 'saturation'
  | 'hsl-adjustment'
  | 'color-curves'
  | 'highlights'
  | 'shadows'
  | 'temperature'
  | 'tint'
  | 'vignette'
  | 'sharpness';

export interface AdjustToolItem {
  id: AdjustToolId;
  name: string;
  description: string;
  gifSrc: string;
}

export const ADJUST_TOOLS: AdjustToolItem[] = [
  {
    id: 'brightness',
    name: 'Brightness',
    description: 'Adjust overall clip brightness.',
    gifSrc: '/assets/gifs/adjust/light-exposure/brightness.gif',
  },
  {
    id: 'contrast',
    name: 'Contrast',
    description: 'Adjust tonal separation between darks and brights.',
    gifSrc: '/assets/gifs/adjust/light-exposure/contrast.gif',
  },
  {
    id: 'exposure',
    name: 'Exposure',
    description: 'Adjust exposure stops for overall light intensity.',
    gifSrc: '/assets/gifs/adjust/light-exposure/exposure.gif',
  },
  {
    id: 'hue',
    name: 'Hue',
    description: 'Shift colors smoothly across the color spectrum.',
    gifSrc: '/assets/gifs/adjust/colour/hue.gif',
  },
  {
    id: 'saturation',
    name: 'Saturation',
    description: 'Increase or reduce color vividness.',
    gifSrc: '/assets/gifs/adjust/colour/saturation.gif',
  },
  {
    id: 'hsl-adjustment',
    name: 'HSL',
    description: 'Fine-tune Hue, Saturation, and Luminance per color range.',
    gifSrc: '/assets/gifs/adjust/colour-grading/hsl-adjustment.gif',
  },
  {
    id: 'color-curves',
    name: 'Curves',
    description: 'Shape tonal response and RGB channel curves.',
    gifSrc: '/assets/gifs/adjust/colour-grading/color-curves.gif',
  },
  {
    id: 'highlights',
    name: 'Highlights',
    description: 'Recover or boost bright highlight details.',
    gifSrc: '/assets/gifs/adjust/light-exposure/highlights.gif',
  },
  {
    id: 'shadows',
    name: 'Shadows',
    description: 'Lift or deepen dark shadow regions.',
    gifSrc: '/assets/gifs/adjust/light-exposure/shadows.gif',
  },
  {
    id: 'temperature',
    name: 'Temperature',
    description: 'Shift white balance between cool blue and warm amber.',
    gifSrc: '/assets/gifs/adjust/colour/temperature.gif',
  },
  {
    id: 'tint',
    name: 'Tint',
    description: 'Balance green-to-magenta color cast.',
    gifSrc: '/assets/gifs/adjust/colour/tint.gif',
  },
  {
    id: 'vignette',
    name: 'Vignette',
    description: 'Gradually darken frame edges to draw focus.',
    gifSrc: '/assets/gifs/adjust/finishing/vignette.gif',
  },
  {
    id: 'sharpness',
    name: 'Sharpen',
    description: 'Enhance fine edge clarity and crispness.',
    gifSrc: '/assets/gifs/adjust/detail-clarity/sharpness.gif',
  },
];

export const ADJUST_TOOLS_BY_ID: Record<AdjustToolId, AdjustToolItem> = Object.fromEntries(
  ADJUST_TOOLS.map((tool) => [tool.id, tool])
) as Record<AdjustToolId, AdjustToolItem>;
