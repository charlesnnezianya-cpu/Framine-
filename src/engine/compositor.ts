import { CanvasFitMode, ColorAdjustments, StudioProject, TimelineClip } from '../types/studio';
import { segmentationService } from './segmentation';

export interface LoadedMediaMap {
  videos: Map<string, HTMLVideoElement>;
  images: Map<string, HTMLImageElement>;
  audioElements: Map<string, HTMLAudioElement>;
  urls: Map<string, string>;
}

const offscreenClipCanvas = document.createElement('canvas');
const grainPatternCanvas = document.createElement('canvas');
let grainSeeded = false;

function ensureGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (!grainSeeded) {
    grainPatternCanvas.width = 128;
    grainPatternCanvas.height = 128;
    const gctx = grainPatternCanvas.getContext('2d');
    if (gctx) {
      const img = gctx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(Math.random() * 255);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      gctx.putImageData(img, 0, 0);
      grainSeeded = true;
    }
  }
  return ctx.createPattern(grainPatternCanvas, 'repeat');
}

function buildCssFilter(adj: ColorAdjustments): string {
  const brightness = 1 + adj.brightness / 100 + adj.exposure / 110 + adj.whites / 220;
  const contrast = 1 + adj.contrast / 100 + adj.clarity / 160 - adj.fade / 250;
  const saturate = Math.max(0, 1 + adj.saturation / 100);
  const sepia = adj.temperature > 0 ? (adj.temperature / 100) * 0.35 : 0;
  const hueRotate = adj.tint * 0.45 + (adj.temperature < 0 ? adj.temperature * 0.25 : 0);
  const blur = adj.blur > 0 ? (adj.blur / 100) * 8 : 0;

  const filters = [
    `brightness(${Math.max(0.1, brightness).toFixed(3)})`,
    `contrast(${Math.max(0.2, contrast).toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
  ];
  if (sepia > 0.005) filters.push(`sepia(${sepia.toFixed(3)})`);
  if (Math.abs(hueRotate) > 0.2) filters.push(`hue-rotate(${hueRotate.toFixed(1)}deg)`);
  if (blur > 0.05) filters.push(`blur(${blur.toFixed(2)}px)`);
  return filters.join(' ');
}

function needsPixelGrading(adj: ColorAdjustments): boolean {
  return (
    Math.abs(adj.temperature) > 2 ||
    Math.abs(adj.tint) > 2 ||
    Math.abs(adj.highlights) > 2 ||
    Math.abs(adj.shadows) > 2 ||
    Math.abs(adj.whites) > 2 ||
    Math.abs(adj.blacks) > 2 ||
    adj.sharpening > 2 ||
    adj.clarity > 5
  );
}

function applyPixelGrading(ctx: CanvasRenderingContext2D, w: number, h: number, adj: ColorAdjustments) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const tempShift = adj.temperature * 0.45;
  const tintShift = adj.tint * 0.35;
  const shadowsGain = adj.shadows * 0.55;
  const highlightsGain = adj.highlights * 0.55;
  const blacksOffset = adj.blacks * 0.4;
  const whitesOffset = adj.whites * 0.4;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Temperature & tint
    r += tempShift;
    b -= tempShift;
    g += tintShift;

    // Shadows & highlights curves
    if (shadowsGain !== 0) {
      const shadowWeight = Math.pow(1 - lum, 2);
      const delta = shadowsGain * shadowWeight;
      r += delta;
      g += delta;
      b += delta;
    }
    if (highlightsGain !== 0) {
      const hiWeight = Math.pow(lum, 2);
      const delta = highlightsGain * hiWeight;
      r += delta;
      g += delta;
      b += delta;
    }

    // Blacks & whites endpoints
    if (blacksOffset !== 0 && lum < 0.25) {
      const bw = 1 - lum / 0.25;
      r += blacksOffset * bw;
      g += blacksOffset * bw;
      b += blacksOffset * bw;
    }
    if (whitesOffset !== 0 && lum > 0.75) {
      const ww = (lum - 0.75) / 0.25;
      r += whitesOffset * ww;
      g += whitesOffset * ww;
      b += whitesOffset * ww;
    }

    data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }

  // Optional sharpening / clarity unsharp pass
  const sharpAmount = (adj.sharpening + adj.clarity * 0.5) / 100;
  if (sharpAmount > 0.04 && w > 4 && h > 4) {
    const src = new Uint8ClampedArray(data);
    const k = sharpAmount * 0.9;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        if (src[idx + 3] === 0) continue;
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const avg =
            (src[((y - 1) * w + x) * 4 + c] +
              src[((y + 1) * w + x) * 4 + c] +
              src[(y * w + (x - 1)) * 4 + c] +
              src[(y * w + (x + 1)) * 4 + c]) *
            0.25;
          const val = center + (center - avg) * k;
          data[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function computeFitRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  fitMode: CanvasFitMode
): { drawW: number; drawH: number; sx: number; sy: number; sw: number; sh: number } {
  const srcAspect = srcW / Math.max(1, srcH);
  const dstAspect = dstW / Math.max(1, dstH);

  if (fitMode === 'crop' || fitMode === 'fill') {
    if (srcAspect > dstAspect) {
      const sw = srcH * dstAspect;
      const sx = (srcW - sw) / 2;
      return { drawW: dstW, drawH: dstH, sx, sy: 0, sw, sh: srcH };
    } else {
      const sh = srcW / dstAspect;
      const sy = (srcH - sh) / 2;
      return { drawW: dstW, drawH: dstH, sx: 0, sy, sw: srcW, sh };
    }
  }

  if (fitMode === 'preserve') {
    const scale = Math.min(1, dstW / srcW, dstH / srcH);
    return {
      drawW: srcW * scale,
      drawH: srcH * scale,
      sx: 0,
      sy: 0,
      sw: srcW,
      sh: srcH,
    };
  }

  // Default 'fit' — preserve proportions inside canvas without stretching
  if (srcAspect > dstAspect) {
    return {
      drawW: dstW,
      drawH: dstW / srcAspect,
      sx: 0,
      sy: 0,
      sw: srcW,
      sh: srcH,
    };
  }
  return {
    drawW: dstH * srcAspect,
    drawH: dstH,
    sx: 0,
    sy: 0,
    sw: srcW,
    sh: srcH,
  };
}

export interface RenderFrameOptions {
  project: StudioProject;
  currentTime: number;
  mediaMap: LoadedMediaMap;
  targetCtx: CanvasRenderingContext2D;
  targetWidth: number;
  targetHeight: number;
  selectedClipId?: string | null;
  compareSplitX?: number | null; // 0..1 when before/after split preview is active
  transparentCanvas?: boolean;
}

export function renderCompositeFrame(opts: RenderFrameOptions) {
  const {
    project,
    currentTime,
    mediaMap,
    targetCtx: ctx,
    targetWidth: W,
    targetHeight: H,
    compareSplitX = null,
    transparentCanvas = false,
  } = opts;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (!transparentCanvas) {
    ctx.fillStyle = '#06070a';
    ctx.fillRect(0, 0, W, H);
  }

  // Order tracks bottom-to-top: video tracks first (lower index in UI is bottom or reverse)
  // In tracks array, index 0 = top overlay, last video track = bottom base layer.
  const visualTracks = project.tracks
    .filter((t) => (t.type === 'video' || t.type === 'overlay') && !t.hidden)
    .slice()
    .reverse();

  for (const track of visualTracks) {
    const activeClips = project.clips.filter(
      (c) =>
        c.trackId === track.id &&
        currentTime >= c.startTime &&
        currentTime < c.startTime + c.duration
    );

    for (const clip of activeClips) {
      drawClipLayer(ctx, W, H, project, clip, track.type === 'overlay', mediaMap, compareSplitX);
    }
  }

  ctx.restore();
}

function resolveDrawableSource(
  assetId: string,
  mediaMap: LoadedMediaMap
): { element: HTMLVideoElement | HTMLImageElement; w: number; h: number } | null {
  const vid = mediaMap.videos.get(assetId);
  if (vid && vid.readyState >= 2 && vid.videoWidth > 0) {
    return { element: vid, w: vid.videoWidth, h: vid.videoHeight };
  }
  const img = mediaMap.images.get(assetId);
  if (img && img.complete && img.naturalWidth > 0) {
    return { element: img, w: img.naturalWidth, h: img.naturalHeight };
  }
  return null;
}

function drawClipLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  project: StudioProject,
  clip: TimelineClip,
  isOverlayTrack: boolean,
  mediaMap: LoadedMediaMap,
  compareSplitX: number | null
) {
  const src = resolveDrawableSource(clip.assetId, mediaMap);
  if (!src) return;

  const { element, w: naturalW, h: naturalH } = src;
  const cropL = clip.transform.cropLeft;
  const cropR = clip.transform.cropRight;
  const cropT = clip.transform.cropTop;
  const cropB = clip.transform.cropBottom;

  const croppedW = Math.max(2, naturalW * (1 - cropL - cropR));
  const croppedH = Math.max(2, naturalH * (1 - cropT - cropB));
  const cropOriginX = naturalW * cropL;
  const cropOriginY = naturalH * cropT;

  const fit = isOverlayTrack
    ? computeFitRect(croppedW, croppedH, W * 0.45, H * 0.45, 'fit')
    : computeFitRect(croppedW, croppedH, W, H, project.canvas.fitMode);

  // If background removal is active, render replacement background first
  if (clip.bgRemoval.enabled && clip.bgRemoval.replacementMode !== 'transparent') {
    if (clip.bgRemoval.replacementMode === 'color') {
      ctx.save();
      ctx.fillStyle = clip.bgRemoval.replacementColor || '#0f172a';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else if (clip.bgRemoval.replacementAssetId) {
      const bgSrc = resolveDrawableSource(clip.bgRemoval.replacementAssetId, mediaMap);
      if (bgSrc) {
        const bgFit = computeFitRect(bgSrc.w, bgSrc.h, W, H, 'fill');
        ctx.drawImage(
          bgSrc.element,
          bgFit.sx,
          bgFit.sy,
          bgFit.sw,
          bgFit.sh,
          (W - bgFit.drawW) / 2,
          (H - bgFit.drawH) / 2,
          bgFit.drawW,
          bgFit.drawH
        );
      }
    }
  }

  // Helper to draw either raw (before) or graded+segmented (after)
  const renderPass = (applyEffects: boolean) => {
    let drawable: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement = element;
    let dSx = cropOriginX + fit.sx * (croppedW / naturalW);
    let dSy = cropOriginY + fit.sy * (croppedH / naturalH);
    let dSw = fit.sw;
    let dSh = fit.sh;

    if (applyEffects && clip.bgRemoval.enabled) {
      const segCanvas = segmentationService.applySegmentation(
        clip.id,
        element,
        naturalW,
        naturalH,
        clip.bgRemoval
      );
      if (segCanvas) {
        const scaleX = segCanvas.width / naturalW;
        const scaleY = segCanvas.height / naturalH;
        drawable = segCanvas;
        dSx *= scaleX;
        dSy *= scaleY;
        dSw *= scaleX;
        dSh *= scaleY;
      }
    }

    const adj = clip.adjustments;
    const usePixelPass = applyEffects && needsPixelGrading(adj);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, clip.transform.opacity));

    const cx = W / 2 + (clip.transform.x / 100) * W;
    const cy = H / 2 + (clip.transform.y / 100) * H;
    ctx.translate(cx, cy);
    ctx.rotate((clip.transform.rotation * Math.PI) / 180);
    ctx.scale(
      clip.transform.scale * (clip.transform.flipH ? -1 : 1),
      clip.transform.scale * (clip.transform.flipV ? -1 : 1)
    );

    if (usePixelPass) {
      // Grade into bounded offscreen canvas for smooth FPS
      const maxProc = 640;
      const pScale = Math.min(1, maxProc / Math.max(fit.drawW, fit.drawH));
      const pw = Math.max(8, Math.round(fit.drawW * pScale));
      const ph = Math.max(8, Math.round(fit.drawH * pScale));
      if (offscreenClipCanvas.width !== pw || offscreenClipCanvas.height !== ph) {
        offscreenClipCanvas.width = pw;
        offscreenClipCanvas.height = ph;
      }
      const octx = offscreenClipCanvas.getContext('2d', { willReadFrequently: true });
      if (octx) {
        octx.clearRect(0, 0, pw, ph);
        octx.filter = buildCssFilter(adj);
        octx.drawImage(drawable, dSx, dSy, dSw, dSh, 0, 0, pw, ph);
        octx.filter = 'none';
        applyPixelGrading(octx, pw, ph, adj);
        ctx.drawImage(offscreenClipCanvas, -fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
      }
    } else {
      ctx.filter = applyEffects ? buildCssFilter(adj) : 'none';
      ctx.drawImage(drawable, dSx, dSy, dSw, dSh, -fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
      ctx.filter = 'none';
    }

    // Fade (lifted blacks)
    if (applyEffects && adj.fade > 0) {
      ctx.fillStyle = `rgba(34, 38, 46, ${(adj.fade / 100) * 0.35})`;
      ctx.fillRect(-fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
    }

    // Grain overlay
    if (applyEffects && adj.grain > 2) {
      const pattern = ensureGrainPattern(ctx);
      if (pattern) {
        ctx.save();
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = (adj.grain / 100) * 0.25 * clip.transform.opacity;
        ctx.fillStyle = pattern;
        ctx.fillRect(-fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
        ctx.restore();
      }
    }

    // Vignette
    if (applyEffects && adj.vignette > 2) {
      const rad = Math.max(fit.drawW, fit.drawH) * 0.72;
      const grad = ctx.createRadialGradient(0, 0, rad * 0.25, 0, 0, rad);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100) * 0.82})`);
      ctx.fillStyle = grad;
      ctx.fillRect(-fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
    }

    ctx.restore();
  };

  if (compareSplitX !== null && compareSplitX > 0 && compareSplitX < 1) {
    const splitPx = W * compareSplitX;
    // Left: Original (ungraded)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitPx, H);
    ctx.clip();
    renderPass(false);
    ctx.restore();

    // Right: Graded / Enhanced / Segmented
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitPx, 0, W - splitPx, H);
    ctx.clip();
    renderPass(true);
    ctx.restore();
  } else {
    renderPass(true);
  }
}

export function getClipEnvelopeGain(clip: TimelineClip, timelineTime: number, trackMuted: boolean): number {
  if (trackMuted || clip.muted) return 0;
  const local = timelineTime - clip.startTime;
  if (local < 0 || local > clip.duration) return 0;
  let gain = clip.volume;
  if (clip.fadeIn > 0 && local < clip.fadeIn) {
    gain *= local / clip.fadeIn;
  }
  if (clip.fadeOut > 0 && local > clip.duration - clip.fadeOut) {
    gain *= Math.max(0, (clip.duration - local) / clip.fadeOut);
  }
  return Math.max(0, Math.min(2, gain));
}
