export type TransitionCategoryId =
  | 'cinematic'
  | 'fade'
  | 'zoom'
  | 'slide'
  | 'spin'
  | 'glitch'
  | 'artistic';

export interface TransitionCategoryInfo {
  id: TransitionCategoryId;
  title: string;
}

export const TRANSITION_CATEGORIES: TransitionCategoryInfo[] = [
  { id: 'cinematic', title: 'Cinematic' },
  { id: 'fade', title: 'Fade' },
  { id: 'zoom', title: 'Zoom' },
  { id: 'slide', title: 'Slide' },
  { id: 'spin', title: 'Spin' },
  { id: 'glitch', title: 'Glitch' },
  { id: 'artistic', title: 'Artistic' }
];

export interface TransitionItem {
  id: string;
  categoryId: TransitionCategoryId;
  name: string;
  gifSrc: string;
}

export const TRANSITION_CATALOG: Array<{
  id: TransitionCategoryId;
  title: string;
  transitions: TransitionItem[];
}> = [
  {
    id: 'cinematic',
    title: 'Cinematic',
    transitions: [
      { id: 'cinematic-dissolve', categoryId: 'cinematic', name: 'Cinematic Dissolve', gifSrc: '/assets/gifs/transitions/cinematic/cinematic-dissolve.gif' },
      { id: 'film-burn', categoryId: 'cinematic', name: 'Film Burn', gifSrc: '/assets/gifs/transitions/cinematic/film-burn.gif' },
      { id: 'light-leak', categoryId: 'cinematic', name: 'Light Leak', gifSrc: '/assets/gifs/transitions/cinematic/light-leak.gif' },
      { id: 'lens-flare', categoryId: 'cinematic', name: 'Lens Flare', gifSrc: '/assets/gifs/transitions/cinematic/lens-flare.gif' },
      { id: 'film-flash', categoryId: 'cinematic', name: 'Film Flash', gifSrc: '/assets/gifs/transitions/cinematic/film-flash.gif' },
      { id: 'fade-through-black', categoryId: 'cinematic', name: 'Fade Through Black', gifSrc: '/assets/gifs/transitions/cinematic/fade-through-black.gif' },
      { id: 'fade-through-white', categoryId: 'cinematic', name: 'Fade Through White', gifSrc: '/assets/gifs/transitions/cinematic/fade-through-white.gif' },
      { id: 'cinematic-blur-dissolve', categoryId: 'cinematic', name: 'Cinematic Blur Dissolve', gifSrc: '/assets/gifs/transitions/cinematic/cinematic-blur-dissolve.gif' },
      { id: 'anamorphic-light-sweep', categoryId: 'cinematic', name: 'Anamorphic Light Sweep', gifSrc: '/assets/gifs/transitions/cinematic/anamorphic-light-sweep.gif' },
      { id: 'film-reel-transition', categoryId: 'cinematic', name: 'Film Reel Transition', gifSrc: '/assets/gifs/transitions/cinematic/film-reel-transition.gif' },
      { id: 'cinematic-exposure-flash', categoryId: 'cinematic', name: 'Cinematic Exposure Flash', gifSrc: '/assets/gifs/transitions/cinematic/cinematic-exposure-flash.gif' },
      { id: 'film-matte-reveal', categoryId: 'cinematic', name: 'Film Matte Reveal', gifSrc: '/assets/gifs/transitions/cinematic/film-matte-reveal.gif' }
    ]
  },
  {
    id: 'fade',
    title: 'Fade',
    transitions: [
      { id: 'cross-dissolve', categoryId: 'fade', name: 'Cross Dissolve', gifSrc: '/assets/gifs/transitions/fade/cross-dissolve.gif' },
      { id: 'fade-in', categoryId: 'fade', name: 'Fade In', gifSrc: '/assets/gifs/transitions/fade/fade-in.gif' },
      { id: 'fade-out', categoryId: 'fade', name: 'Fade Out', gifSrc: '/assets/gifs/transitions/fade/fade-out.gif' },
      { id: 'dip-to-black', categoryId: 'fade', name: 'Dip to Black', gifSrc: '/assets/gifs/transitions/fade/dip-to-black.gif' },
      { id: 'dip-to-white', categoryId: 'fade', name: 'Dip to White', gifSrc: '/assets/gifs/transitions/fade/dip-to-white.gif' },
      { id: 'smooth-dissolve', categoryId: 'fade', name: 'Smooth Dissolve', gifSrc: '/assets/gifs/transitions/fade/smooth-dissolve.gif' },
      { id: 'luma-fade', categoryId: 'fade', name: 'Luma Fade', gifSrc: '/assets/gifs/transitions/fade/luma-fade.gif' },
      { id: 'gradient-fade', categoryId: 'fade', name: 'Gradient Fade', gifSrc: '/assets/gifs/transitions/fade/gradient-fade.gif' },
      { id: 'colour-fade', categoryId: 'fade', name: 'Colour Fade', gifSrc: '/assets/gifs/transitions/fade/colour-fade.gif' },
      { id: 'blur-dissolve', categoryId: 'fade', name: 'Blur Dissolve', gifSrc: '/assets/gifs/transitions/fade/blur-dissolve.gif' }
    ]
  },
  {
    id: 'zoom',
    title: 'Zoom',
    transitions: [
      { id: 'zoom-in', categoryId: 'zoom', name: 'Zoom In', gifSrc: '/assets/gifs/transitions/zoom/zoom-in.gif' },
      { id: 'zoom-out', categoryId: 'zoom', name: 'Zoom Out', gifSrc: '/assets/gifs/transitions/zoom/zoom-out.gif' },
      { id: 'zoom-blur', categoryId: 'zoom', name: 'Zoom Blur', gifSrc: '/assets/gifs/transitions/zoom/zoom-blur.gif' },
      { id: 'whip-zoom', categoryId: 'zoom', name: 'Whip Zoom', gifSrc: '/assets/gifs/transitions/zoom/whip-zoom.gif' },
      { id: 'radial-zoom', categoryId: 'zoom', name: 'Radial Zoom', gifSrc: '/assets/gifs/transitions/zoom/radial-zoom.gif' },
      { id: 'push-zoom', categoryId: 'zoom', name: 'Push Zoom', gifSrc: '/assets/gifs/transitions/zoom/push-zoom.gif' },
      { id: 'snap-zoom', categoryId: 'zoom', name: 'Snap Zoom', gifSrc: '/assets/gifs/transitions/zoom/snap-zoom.gif' },
      { id: 'infinite-zoom', categoryId: 'zoom', name: 'Infinite Zoom', gifSrc: '/assets/gifs/transitions/zoom/infinite-zoom.gif' }
    ]
  },
  {
    id: 'slide',
    title: 'Slide',
    transitions: [
      { id: 'slide-left', categoryId: 'slide', name: 'Slide Left', gifSrc: '/assets/gifs/transitions/slide/slide-left.gif' },
      { id: 'slide-right', categoryId: 'slide', name: 'Slide Right', gifSrc: '/assets/gifs/transitions/slide/slide-right.gif' },
      { id: 'slide-up', categoryId: 'slide', name: 'Slide Up', gifSrc: '/assets/gifs/transitions/slide/slide-up.gif' },
      { id: 'slide-down', categoryId: 'slide', name: 'Slide Down', gifSrc: '/assets/gifs/transitions/slide/slide-down.gif' },
      { id: 'push-left', categoryId: 'slide', name: 'Push Left', gifSrc: '/assets/gifs/transitions/slide/push-left.gif' },
      { id: 'push-right', categoryId: 'slide', name: 'Push Right', gifSrc: '/assets/gifs/transitions/slide/push-right.gif' },
      { id: 'diagonal-wipe', categoryId: 'slide', name: 'Diagonal Wipe', gifSrc: '/assets/gifs/transitions/slide/diagonal-wipe.gif' },
      { id: 'split-wipe', categoryId: 'slide', name: 'Split Wipe', gifSrc: '/assets/gifs/transitions/slide/split-wipe.gif' },
      { id: 'vertical-wipe', categoryId: 'slide', name: 'Vertical Wipe', gifSrc: '/assets/gifs/transitions/slide/vertical-wipe.gif' },
      { id: 'horizontal-wipe', categoryId: 'slide', name: 'Horizontal Wipe', gifSrc: '/assets/gifs/transitions/slide/horizontal-wipe.gif' }
    ]
  },
  {
    id: 'spin',
    title: 'Spin',
    transitions: [
      { id: 'spin', categoryId: 'spin', name: 'Spin', gifSrc: '/assets/gifs/transitions/spin/spin.gif' },
      { id: 'clock-wipe', categoryId: 'spin', name: 'Clock Wipe', gifSrc: '/assets/gifs/transitions/spin/clock-wipe.gif' },
      { id: 'circle-wipe', categoryId: 'spin', name: 'Circle Wipe', gifSrc: '/assets/gifs/transitions/spin/circle-wipe.gif' },
      { id: 'rotating-zoom', categoryId: 'spin', name: 'Rotating Zoom', gifSrc: '/assets/gifs/transitions/spin/rotating-zoom.gif' },
      { id: 'flip-transition', categoryId: 'spin', name: 'Flip Transition', gifSrc: '/assets/gifs/transitions/spin/flip-transition.gif' },
      { id: '3d-cube-transition', categoryId: 'spin', name: '3D Cube Transition', gifSrc: '/assets/gifs/transitions/spin/3d-cube-transition.gif' },
      { id: 'page-turn', categoryId: 'spin', name: 'Page Turn', gifSrc: '/assets/gifs/transitions/spin/page-turn.gif' },
      { id: 'swirl-rotation', categoryId: 'spin', name: 'Swirl Rotation', gifSrc: '/assets/gifs/transitions/spin/swirl-rotation.gif' }
    ]
  },
  {
    id: 'glitch',
    title: 'Glitch',
    transitions: [
      { id: 'digital-glitch', categoryId: 'glitch', name: 'Digital Glitch', gifSrc: '/assets/gifs/transitions/glitch/digital-glitch.gif' },
      { id: 'rgb-split', categoryId: 'glitch', name: 'RGB Split', gifSrc: '/assets/gifs/transitions/glitch/rgb-split.gif' },
      { id: 'pixelate', categoryId: 'glitch', name: 'Pixelate', gifSrc: '/assets/gifs/transitions/glitch/pixelate.gif' },
      { id: 'vhs-glitch', categoryId: 'glitch', name: 'VHS Glitch', gifSrc: '/assets/gifs/transitions/glitch/vhs-glitch.gif' },
      { id: 'signal-distortion', categoryId: 'glitch', name: 'Signal Distortion', gifSrc: '/assets/gifs/transitions/glitch/signal-distortion.gif' },
      { id: 'digital-displacement', categoryId: 'glitch', name: 'Digital Displacement', gifSrc: '/assets/gifs/transitions/glitch/digital-displacement.gif' },
      { id: 'data-corruption', categoryId: 'glitch', name: 'Data Corruption', gifSrc: '/assets/gifs/transitions/glitch/data-corruption.gif' },
      { id: 'scanline-transition', categoryId: 'glitch', name: 'Scanline Transition', gifSrc: '/assets/gifs/transitions/glitch/scanline-transition.gif' }
    ]
  },
  {
    id: 'artistic',
    title: 'Artistic',
    transitions: [
      { id: 'ink-reveal', categoryId: 'artistic', name: 'Ink Reveal', gifSrc: '/assets/gifs/transitions/artistic/ink-reveal.gif' },
      { id: 'paint-reveal', categoryId: 'artistic', name: 'Paint Reveal', gifSrc: '/assets/gifs/transitions/artistic/paint-reveal.gif' },
      { id: 'shatter', categoryId: 'artistic', name: 'Shatter', gifSrc: '/assets/gifs/transitions/artistic/shatter.gif' },
      { id: 'particle-dissolve', categoryId: 'artistic', name: 'Particle Dissolve', gifSrc: '/assets/gifs/transitions/artistic/particle-dissolve.gif' },
      { id: 'mosaic-reveal', categoryId: 'artistic', name: 'Mosaic Reveal', gifSrc: '/assets/gifs/transitions/artistic/mosaic-reveal.gif' },
      { id: 'liquid-transition', categoryId: 'artistic', name: 'Liquid Transition', gifSrc: '/assets/gifs/transitions/artistic/liquid-transition.gif' },
      { id: 'smoke-reveal', categoryId: 'artistic', name: 'Smoke Reveal', gifSrc: '/assets/gifs/transitions/artistic/smoke-reveal.gif' },
      { id: 'mask-reveal', categoryId: 'artistic', name: 'Mask Reveal', gifSrc: '/assets/gifs/transitions/artistic/mask-reveal.gif' },
      { id: 'shape-morph', categoryId: 'artistic', name: 'Shape Morph', gifSrc: '/assets/gifs/transitions/artistic/shape-morph.gif' },
      { id: 'organic-reveal', categoryId: 'artistic', name: 'Organic Reveal', gifSrc: '/assets/gifs/transitions/artistic/organic-reveal.gif' },
      { id: 'whip-pan', categoryId: 'artistic', name: 'Whip Pan', gifSrc: '/assets/gifs/transitions/artistic/whip-pan.gif' },
      { id: 'motion-blur', categoryId: 'artistic', name: 'Motion Blur', gifSrc: '/assets/gifs/transitions/artistic/motion-blur.gif' },
      { id: 'directional-blur', categoryId: 'artistic', name: 'Directional Blur', gifSrc: '/assets/gifs/transitions/artistic/directional-blur.gif' },
      { id: 'speed-blur', categoryId: 'artistic', name: 'Speed Blur', gifSrc: '/assets/gifs/transitions/artistic/speed-blur.gif' },
      { id: 'smooth-motion-transition', categoryId: 'artistic', name: 'Smooth Motion Transition', gifSrc: '/assets/gifs/transitions/artistic/smooth-motion-transition.gif' },
      { id: 'blur-to-clear', categoryId: 'artistic', name: 'Blur to Clear', gifSrc: '/assets/gifs/transitions/artistic/blur-to-clear.gif' },
      { id: 'spin-blur', categoryId: 'artistic', name: 'Spin Blur', gifSrc: '/assets/gifs/transitions/artistic/spin-blur.gif' },
      { id: 'motion-trail-transition', categoryId: 'artistic', name: 'Motion Trail Transition', gifSrc: '/assets/gifs/transitions/artistic/motion-trail-transition.gif' }
    ]
  }
];

export const TRANSITIONS_BY_ID: Record<string, TransitionItem> = Object.fromEntries(
  TRANSITION_CATALOG.flatMap((sec) => sec.transitions.map((t) => [t.id, t]))
);
