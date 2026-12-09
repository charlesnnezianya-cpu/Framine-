import {
  CanvasFitMode,
  ColorAdjustments,
  CurvePoint,
  HslColorBand,
  StudioProject,
  TimelineClip,
  TimelineEffect,
} from '../types/studio';
import { segmentationService } from './segmentation';
import { FILTERS_BY_ID } from '../data/filtersCatalog';
import { BUILT_IN_COLOR_PRESETS } from '../utils/presets';
import { detectTrackTransitionBoundaries } from '../utils/timelineMagnetic';
import { toolConfigManager } from './toolRegistry/toolConfigManager';

export interface LoadedMediaMap {
  videos: Map<string, HTMLVideoElement>;
  images: Map<string, HTMLImageElement>;
  audioElements: Map<string, HTMLAudioElement>;
  urls: Map<string, string>;
}

const offscreenClipCanvas = document.createElement('canvas');
const bloomCanvas = document.createElement('canvas');
const grainPatternCanvas = document.createElement('canvas');
const transitionLeftCanvas = document.createElement('canvas');
const transitionRightCanvas = document.createElement('canvas');
let grainSeeded = false;

const HSL_BAND_CENTERS: Record<HslColorBand, number> = {
  reds: 0,
  yellows: 60,
  greens: 120,
  cyans: 180,
  blues: 240,
  magentas: 300,
};

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function hueDegToRgb(hueDeg: number): [number, number, number] {
  const h = (((hueDeg % 360) + 360) % 360) / 60;
  const x = 1 - Math.abs((h % 2) - 1);
  if (h < 1) return [1, x, 0];
  if (h < 2) return [x, 1, 0];
  if (h < 3) return [0, 1, x];
  if (h < 4) return [0, x, 1];
  if (h < 5) return [x, 0, 1];
  return [1, 0, x];
}

function rgbToHsl01(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hsl01ToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  if (s <= 0.0001) {
    const v = clamp255(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t0: number) => {
    let t = t0;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [
    clamp255(hue2rgb(h + 1 / 3) * 255),
    clamp255(hue2rgb(h) * 255),
    clamp255(hue2rgb(h - 1 / 3) * 255),
  ];
}

function isCurveModified(points?: CurvePoint[]): boolean {
  if (!points || points.length < 2) return false;
  return points.some((p) => Math.abs(p.x - p.y) > 0.008);
}

function evalCurve(points: CurvePoint[], x: number): number {
  const sorted = points.slice().sort((a, b) => a.x - b.x);
  if (x <= sorted[0].x) return sorted[0].y;
  const last = sorted[sorted.length - 1];
  if (x >= last.x) return last.y;
  for (let i = 0; i < sorted.length - 1; i++) {
    const p0 = sorted[i];
    const p1 = sorted[i + 1];
    if (x >= p0.x && x <= p1.x) {
      const span = Math.max(0.0001, p1.x - p0.x);
      const t = (x - p0.x) / span;
      // Smooth Hermite ease between control points
      const st = t * t * (3 - 2 * t);
      return Math.max(0, Math.min(1, p0.y + (p1.y - p0.y) * (0.4 * t + 0.6 * st)));
    }
  }
  return x;
}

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

function clampNum(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function resolveEffectiveAdjustments(adj: ColorAdjustments): ColorAdjustments {
  const presetId = adj.presetId;
  if (!presetId || presetId === 'none') return adj;

  const recipe =
    FILTERS_BY_ID[presetId]?.recipe ??
    BUILT_IN_COLOR_PRESETS.find((p) => p.id === presetId)?.adjustments;

  if (!recipe) return adj;

  const strength = clampNum((adj.filterIntensity ?? 100) / 100, 0, 1);
  if (strength <= 0.001) return adj;

  const addSigned = (base: number | undefined, delta: number | undefined, min = -100, max = 100) =>
    delta === undefined ? base ?? 0 : clampNum((base ?? 0) + delta * strength, min, max);

  const addPos = (base: number | undefined, delta: number | undefined, max = 100) =>
    delta === undefined ? base ?? 0 : clampNum((base ?? 0) + delta * strength, 0, max);

  const mergeZone = (
    base: ColorAdjustments['shadowsColor'],
    delta: ColorAdjustments['shadowsColor']
  ) => {
    if (!delta || delta.intensity <= 0.01) return base;
    const scaled = delta.intensity * strength;
    if (!base || base.intensity <= 0.5) {
      return { hue: delta.hue, intensity: clampNum(scaled, 0, 100) };
    }
    return {
      hue: scaled >= base.intensity ? delta.hue : base.hue,
      intensity: clampNum(base.intensity + scaled * 0.75, 0, 100),
    };
  };

  let nextSplit = adj.splitToning;
  if (recipe.splitToning) {
    const rSt = recipe.splitToning;
    const baseSt = adj.splitToning;
    const baseShSat = baseSt?.shadowSat ?? 0;
    const baseHiSat = baseSt?.highlightSat ?? 0;
    nextSplit = {
      shadowHue:
        baseShSat <= 0.5 ? rSt.shadowHue : rSt.shadowSat * strength >= baseShSat ? rSt.shadowHue : baseSt!.shadowHue,
      shadowSat: clampNum(baseShSat + rSt.shadowSat * strength, 0, 100),
      highlightHue:
        baseHiSat <= 0.5 ? rSt.highlightHue : rSt.highlightSat * strength >= baseHiSat ? rSt.highlightHue : baseSt!.highlightHue,
      highlightSat: clampNum(baseHiSat + rSt.highlightSat * strength, 0, 100),
      balance: clampNum((baseSt?.balance ?? 0) + rSt.balance * strength, -100, 100),
    };
  }

  let nextBalance = adj.colorBalance;
  if (recipe.colorBalance) {
    const b = adj.colorBalance ?? { red: 0, green: 0, blue: 0 };
    nextBalance = {
      red: clampNum(b.red + recipe.colorBalance.red * strength, -100, 100),
      green: clampNum(b.green + recipe.colorBalance.green * strength, -100, 100),
      blue: clampNum(b.blue + recipe.colorBalance.blue * strength, -100, 100),
    };
  }

  return {
    ...adj,
    brightness: addSigned(adj.brightness, recipe.brightness),
    exposure: addSigned(adj.exposure, recipe.exposure),
    contrast: addSigned(adj.contrast, recipe.contrast),
    saturation: addSigned(adj.saturation, recipe.saturation),
    temperature: addSigned(adj.temperature, recipe.temperature),
    tint: addSigned(adj.tint, recipe.tint),
    highlights: addSigned(adj.highlights, recipe.highlights),
    shadows: addSigned(adj.shadows, recipe.shadows),
    whites: addSigned(adj.whites, recipe.whites),
    blacks: addSigned(adj.blacks, recipe.blacks),
    sharpening: addPos(adj.sharpening, recipe.sharpening),
    blur: addPos(adj.blur, recipe.blur),
    clarity: addPos(adj.clarity, recipe.clarity),
    vignette: addPos(adj.vignette, recipe.vignette),
    grain: addPos(adj.grain, recipe.grain),
    fade: addPos(adj.fade, recipe.fade),
    vibrance: addSigned(adj.vibrance, recipe.vibrance),
    hue: addSigned(adj.hue, recipe.hue, -180, 180),
    bloom: addPos(adj.bloom, recipe.bloom),
    dehaze: addSigned(adj.dehaze, recipe.dehaze),
    noiseReduction: addPos(adj.noiseReduction, recipe.noiseReduction),
    grainReduction: addPos(adj.grainReduction, recipe.grainReduction),
    colorBalance: nextBalance,
    shadowsColor: mergeZone(adj.shadowsColor, recipe.shadowsColor),
    midtonesColor: mergeZone(adj.midtonesColor, recipe.midtonesColor),
    highlightsColor: mergeZone(adj.highlightsColor, recipe.highlightsColor),
    splitToning: nextSplit,
  };
}

function buildCssFilter(adj: ColorAdjustments, extraBlur = 0): string {
  const lightness = adj.lightness ?? 0;
  const definition = adj.definition ?? 0;
  const dehaze = adj.dehaze ?? 0;
  const colorIntensity = adj.colorIntensity ?? 0;
  const hue = adj.hue ?? 0;

  const brightness = 1 + adj.brightness / 100 + adj.exposure / 110 + adj.whites / 220 + lightness / 115;
  const contrast = 1 + adj.contrast / 100 + adj.clarity / 160 - adj.fade / 250 + definition / 180 + dehaze / 220;
  const saturate = Math.max(0, 1 + adj.saturation / 100 + colorIntensity / 120);
  const sepia = adj.temperature > 0 ? (adj.temperature / 100) * 0.35 : 0;
  const hueRotate = adj.tint * 0.45 + (adj.temperature < 0 ? adj.temperature * 0.25 : 0) + hue;
  const blur = (adj.blur > 0 ? (adj.blur / 100) * 8 : 0) + extraBlur;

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

function hasAnyHslOffset(adj: ColorAdjustments): boolean {
  if (adj.hslAdjustment) {
    for (const band of Object.keys(HSL_BAND_CENTERS) as HslColorBand[]) {
      const b = adj.hslAdjustment[band];
      if (b && (Math.abs(b.h) > 0.5 || Math.abs(b.s) > 0.5 || Math.abs(b.l) > 0.5)) return true;
    }
  }
  if (adj.selectiveColor) {
    for (const band of Object.keys(HSL_BAND_CENTERS) as HslColorBand[]) {
      const s = adj.selectiveColor[band];
      if (s && (Math.abs(s.c) > 0.5 || Math.abs(s.m) > 0.5 || Math.abs(s.y) > 0.5 || Math.abs(s.k) > 0.5)) return true;
    }
  }
  return false;
}

function needsPixelGrading(adj: ColorAdjustments): boolean {
  const cb = adj.colorBalance;
  const cc = adj.colorCorrection;
  const cw = adj.colorWheels;
  const st = adj.splitToning;
  const cm = adj.colorMixer;
  return (
    Math.abs(adj.temperature) > 2 ||
    Math.abs(adj.tint) > 2 ||
    Math.abs(adj.highlights) > 2 ||
    Math.abs(adj.shadows) > 2 ||
    Math.abs(adj.whites) > 2 ||
    Math.abs(adj.blacks) > 2 ||
    adj.sharpening > 2 ||
    adj.clarity > 5 ||
    Math.abs(adj.gamma ?? 0) > 1 ||
    Math.abs(adj.vibrance ?? 0) > 1 ||
    Math.abs(adj.dehaze ?? 0) > 1 ||
    (adj.blackPoint ?? 0) > 1 ||
    (adj.whitePoint ?? 0) > 1 ||
    (adj.smartSharpen ?? 0) > 1 ||
    (adj.definition ?? 0) > 2 ||
    Math.abs(adj.texture ?? 0) > 1 ||
    (adj.detailEnhancement ?? 0) > 1 ||
    (adj.noiseReduction ?? 0) > 1 ||
    (adj.grainReduction ?? 0) > 1 ||
    (cb !== undefined && (Math.abs(cb.red) > 0.5 || Math.abs(cb.green) > 0.5 || Math.abs(cb.blue) > 0.5)) ||
    (cc !== undefined && (Math.abs(cc.lift) > 0.5 || Math.abs(cc.gamma) > 0.5 || Math.abs(cc.gain) > 0.5)) ||
    (cm !== undefined && (Math.abs(cm.red) > 0.5 || Math.abs(cm.green) > 0.5 || Math.abs(cm.blue) > 0.5)) ||
    (adj.shadowsColor?.intensity ?? 0) > 0.5 ||
    (adj.midtonesColor?.intensity ?? 0) > 0.5 ||
    (adj.highlightsColor?.intensity ?? 0) > 0.5 ||
    (cw !== undefined &&
      (cw.shadows.sat > 0.5 ||
        Math.abs(cw.shadows.lum) > 0.5 ||
        cw.midtones.sat > 0.5 ||
        Math.abs(cw.midtones.lum) > 0.5 ||
        cw.highlights.sat > 0.5 ||
        Math.abs(cw.highlights.lum) > 0.5)) ||
    (st !== undefined && (st.shadowSat > 0.5 || st.highlightSat > 0.5)) ||
    isCurveModified(adj.colorCurves) ||
    isCurveModified(adj.rgbCurves?.r) ||
    isCurveModified(adj.rgbCurves?.g) ||
    isCurveModified(adj.rgbCurves?.b) ||
    hasAnyHslOffset(adj)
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

  const gammaVal = adj.gamma ?? 0;
  const gammaPow = Math.max(0.35, Math.min(2.8, 1 / Math.pow(2, gammaVal / 100)));
  const blackPt = Math.min(0.45, Math.max(0, (adj.blackPoint ?? 0) / 220));
  const whitePt = Math.max(blackPt + 0.1, 1 - (adj.whitePoint ?? 0) / 220);
  const dehazeAmt = (adj.dehaze ?? 0) / 100;

  const masterCurveActive = isCurveModified(adj.colorCurves);
  const rCurveActive = isCurveModified(adj.rgbCurves?.r);
  const gCurveActive = isCurveModified(adj.rgbCurves?.g);
  const bCurveActive = isCurveModified(adj.rgbCurves?.b);
  const ccGamma = adj.colorCorrection?.gamma ?? 0;
  const ccLift = (adj.colorCorrection?.lift ?? 0) * 0.45;
  const ccGain = 1 + (adj.colorCorrection?.gain ?? 0) / 150;
  const ccGammaPow = Math.max(0.4, Math.min(2.4, 1 / Math.pow(2, ccGamma / 120)));

  // Prebuild 256-entry RGB LUTs for fast tone mapping
  const lutR = new Uint8ClampedArray(256);
  const lutG = new Uint8ClampedArray(256);
  const lutB = new Uint8ClampedArray(256);
  const hasLut =
    Math.abs(gammaVal) > 1 ||
    blackPt > 0.002 ||
    whitePt < 0.998 ||
    Math.abs(dehazeAmt) > 0.01 ||
    Math.abs(ccGamma) > 0.5 ||
    Math.abs(ccLift) > 0.2 ||
    Math.abs(ccGain - 1) > 0.003 ||
    masterCurveActive ||
    rCurveActive ||
    gCurveActive ||
    bCurveActive;

  if (hasLut) {
    for (let v = 0; v < 256; v++) {
      let base = v / 255;
      if (blackPt > 0.002 || whitePt < 0.998) {
        base = Math.max(0, Math.min(1, (base - blackPt) / (whitePt - blackPt)));
      }
      if (Math.abs(dehazeAmt) > 0.01) {
        // Dehaze subtracts atmospheric veil and increases low-mid depth
        base = Math.max(0, Math.min(1, (base - dehazeAmt * 0.08) / (1 - Math.abs(dehazeAmt) * 0.06)));
      }
      if (Math.abs(gammaVal) > 1) {
        base = Math.pow(base, gammaPow);
      }
      if (Math.abs(ccGamma) > 0.5) {
        base = Math.pow(base, ccGammaPow);
      }
      if (Math.abs(ccLift) > 0.2 || Math.abs(ccGain - 1) > 0.003) {
        base = Math.max(0, Math.min(1, base * ccGain + (ccLift / 255) * (1 - base)));
      }
      if (masterCurveActive && adj.colorCurves) {
        base = evalCurve(adj.colorCurves, base);
      }
      const rV = rCurveActive && adj.rgbCurves?.r ? evalCurve(adj.rgbCurves.r, base) : base;
      const gV = gCurveActive && adj.rgbCurves?.g ? evalCurve(adj.rgbCurves.g, base) : base;
      const bV = bCurveActive && adj.rgbCurves?.b ? evalCurve(adj.rgbCurves.b, base) : base;
      lutR[v] = clamp255(rV * 255);
      lutG[v] = clamp255(gV * 255);
      lutB[v] = clamp255(bV * 255);
    }
  }

  const cbR = (adj.colorBalance?.red ?? 0) * 0.45;
  const cbG = (adj.colorBalance?.green ?? 0) * 0.45;
  const cbB = (adj.colorBalance?.blue ?? 0) * 0.45;

  const vibranceAmt = (adj.vibrance ?? 0) / 100;
  const cmR = (adj.colorMixer?.red ?? 0) / 100;
  const cmG = (adj.colorMixer?.green ?? 0) / 100;
  const cmB = (adj.colorMixer?.blue ?? 0) / 100;
  const hasMixer = Math.abs(cmR) > 0.005 || Math.abs(cmG) > 0.005 || Math.abs(cmB) > 0.005;

  const zoneSh = adj.shadowsColor && adj.shadowsColor.intensity > 0.5 ? { rgb: hueDegToRgb(adj.shadowsColor.hue), amt: adj.shadowsColor.intensity * 0.55 } : null;
  const zoneMid = adj.midtonesColor && adj.midtonesColor.intensity > 0.5 ? { rgb: hueDegToRgb(adj.midtonesColor.hue), amt: adj.midtonesColor.intensity * 0.5 } : null;
  const zoneHi = adj.highlightsColor && adj.highlightsColor.intensity > 0.5 ? { rgb: hueDegToRgb(adj.highlightsColor.hue), amt: adj.highlightsColor.intensity * 0.55 } : null;

  const cw = adj.colorWheels;
  const cwShRgb = cw && cw.shadows.sat > 0.5 ? hueDegToRgb(cw.shadows.hue) : null;
  const cwMidRgb = cw && cw.midtones.sat > 0.5 ? hueDegToRgb(cw.midtones.hue) : null;
  const cwHiRgb = cw && cw.highlights.sat > 0.5 ? hueDegToRgb(cw.highlights.hue) : null;

  const st = adj.splitToning;
  const stShRgb = st && st.shadowSat > 0.5 ? hueDegToRgb(st.shadowHue) : null;
  const stHiRgb = st && st.highlightSat > 0.5 ? hueDegToRgb(st.highlightHue) : null;
  const stPivot = 0.5 - ((st?.balance ?? 0) / 100) * 0.3;

  const useHslPass = hasAnyHslOffset(adj);

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    let r = hasLut ? lutR[data[i]] : data[i];
    let g = hasLut ? lutG[data[i + 1]] : data[i + 1];
    let b = hasLut ? lutB[data[i + 2]] : data[i + 2];

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Temperature, tint & color balance
    r += tempShift + cbR - cbG * 0.35 - cbB * 0.35;
    g += tintShift + cbG - cbR * 0.35 - cbB * 0.35;
    b += -tempShift + cbB - cbR * 0.35 - cbG * 0.35;

    const shW = Math.pow(1 - lum, 2);
    const hiW = Math.pow(lum, 2);
    const midW = Math.max(0, 1 - Math.abs(lum - 0.5) * 2);

    // Shadows & highlights
    if (shadowsGain !== 0) {
      const delta = shadowsGain * shW;
      r += delta;
      g += delta;
      b += delta;
    }
    if (highlightsGain !== 0) {
      const delta = highlightsGain * hiW;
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

    // Color Zone Tints (Shadows Color / Midtones Color / Highlights Color)
    if (zoneSh) {
      const wZ = shW * zoneSh.amt;
      r += (zoneSh.rgb[0] - 0.5) * wZ;
      g += (zoneSh.rgb[1] - 0.5) * wZ;
      b += (zoneSh.rgb[2] - 0.5) * wZ;
    }
    if (zoneMid) {
      const wZ = midW * zoneMid.amt;
      r += (zoneMid.rgb[0] - 0.5) * wZ;
      g += (zoneMid.rgb[1] - 0.5) * wZ;
      b += (zoneMid.rgb[2] - 0.5) * wZ;
    }
    if (zoneHi) {
      const wZ = hiW * zoneHi.amt;
      r += (zoneHi.rgb[0] - 0.5) * wZ;
      g += (zoneHi.rgb[1] - 0.5) * wZ;
      b += (zoneHi.rgb[2] - 0.5) * wZ;
    }

    // Color Wheels (3-way tint + luma)
    if (cw) {
      if (cwShRgb) {
        const wZ = shW * cw.shadows.sat * 0.55;
        r += (cwShRgb[0] - 0.5) * wZ;
        g += (cwShRgb[1] - 0.5) * wZ;
        b += (cwShRgb[2] - 0.5) * wZ;
      }
      if (Math.abs(cw.shadows.lum) > 0.5) {
        const dL = shW * cw.shadows.lum * 0.85;
        r += dL;
        g += dL;
        b += dL;
      }
      if (cwMidRgb) {
        const wZ = midW * cw.midtones.sat * 0.5;
        r += (cwMidRgb[0] - 0.5) * wZ;
        g += (cwMidRgb[1] - 0.5) * wZ;
        b += (cwMidRgb[2] - 0.5) * wZ;
      }
      if (Math.abs(cw.midtones.lum) > 0.5) {
        const dL = midW * cw.midtones.lum * 0.85;
        r += dL;
        g += dL;
        b += dL;
      }
      if (cwHiRgb) {
        const wZ = hiW * cw.highlights.sat * 0.55;
        r += (cwHiRgb[0] - 0.5) * wZ;
        g += (cwHiRgb[1] - 0.5) * wZ;
        b += (cwHiRgb[2] - 0.5) * wZ;
      }
      if (Math.abs(cw.highlights.lum) > 0.5) {
        const dL = hiW * cw.highlights.lum * 0.85;
        r += dL;
        g += dL;
        b += dL;
      }
    }

    // Split Toning
    if (st) {
      if (stShRgb && lum < stPivot + 0.25) {
        const wS = Math.max(0, 1 - lum / Math.max(0.1, stPivot + 0.25)) * (st.shadowSat * 0.55);
        r += (stShRgb[0] - 0.5) * wS;
        g += (stShRgb[1] - 0.5) * wS;
        b += (stShRgb[2] - 0.5) * wS;
      }
      if (stHiRgb && lum > stPivot - 0.25) {
        const wH = Math.max(0, (lum - (stPivot - 0.25)) / Math.max(0.1, 1.25 - stPivot)) * (st.highlightSat * 0.55);
        r += (stHiRgb[0] - 0.5) * wH;
        g += (stHiRgb[1] - 0.5) * wH;
        b += (stHiRgb[2] - 0.5) * wH;
      }
    }

    // Color Mixer
    if (hasMixer) {
      const r0 = r;
      const g0 = g;
      const b0 = b;
      r = r0 * (1 + cmR * 0.5) + g0 * (cmR * 0.2) + b0 * (cmR * 0.15);
      g = g0 * (1 + cmG * 0.5) + r0 * (cmG * 0.2) + b0 * (cmG * 0.15);
      b = b0 * (1 + cmB * 0.5) + g0 * (cmB * 0.2) + r0 * (cmB * 0.15);
    }

    // Vibrance (adaptive saturation protecting already saturated colors)
    if (Math.abs(vibranceAmt) > 0.01) {
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const satNorm = mx > 0 ? (mx - mn) / 255 : 0;
      const avg = (r + g + b) / 3;
      const scale = 1 + vibranceAmt * (1 - satNorm) * 0.85;
      r = avg + (r - avg) * scale;
      g = avg + (g - avg) * scale;
      b = avg + (b - avg) * scale;
    }

    // HSL Adjustment & Selective Color bands
    if (useHslPass) {
      r = clamp255(r);
      g = clamp255(g);
      b = clamp255(b);
      let [pxH, pxS, pxL] = rgbToHsl01(r, g, b);
      if (pxS > 0.02) {
        for (const band of Object.keys(HSL_BAND_CENTERS) as HslColorBand[]) {
          const center = HSL_BAND_CENTERS[band];
          let diff = Math.abs(pxH - center);
          if (diff > 180) diff = 360 - diff;
          if (diff < 60) {
            const weight = Math.cos((diff / 60) * (Math.PI * 0.5));
            const hCfg = adj.hslAdjustment?.[band];
            if (hCfg) {
              pxH += hCfg.h * weight;
              pxS = Math.max(0, Math.min(1, pxS * (1 + (hCfg.s / 100) * weight)));
              pxL = Math.max(0, Math.min(1, pxL + (hCfg.l / 220) * weight * pxS));
            }
            const scCfg = adj.selectiveColor?.[band];
            if (scCfg) {
              [r, g, b] = hsl01ToRgb(pxH, pxS, pxL);
              const kShift = (scCfg.k / 100) * weight * 70;
              r -= (scCfg.c / 100) * weight * 85 + kShift;
              g -= (scCfg.m / 100) * weight * 85 + kShift;
              b -= (scCfg.y / 100) * weight * 85 + kShift;
              [pxH, pxS, pxL] = rgbToHsl01(clamp255(r), clamp255(g), clamp255(b));
            }
          }
        }
        [r, g, b] = hsl01ToRgb(pxH, pxS, pxL);
      }
    }

    data[i] = clamp255(r);
    data[i + 1] = clamp255(g);
    data[i + 2] = clamp255(b);
  }

  // Detail & Clarity sharpening / texture pass OR Noise/Grain reduction smoothing
  const sharpCombined =
    adj.sharpening +
    adj.clarity * 0.5 +
    (adj.smartSharpen ?? 0) * 1.15 +
    (adj.definition ?? 0) * 0.55 +
    (adj.texture ?? 0) * 0.7 +
    (adj.detailEnhancement ?? 0) * 0.9;
  const smoothCombined =
    (adj.noiseReduction ?? 0) * 0.75 +
    (adj.grainReduction ?? 0) * 0.75 +
    ((adj.texture ?? 0) < 0 ? -(adj.texture ?? 0) * 0.65 : 0);

  if (w > 4 && h > 4 && (Math.abs(sharpCombined) > 4 || smoothCombined > 2)) {
    const src = new Uint8ClampedArray(data);
    if (smoothCombined > 2) {
      const blend = Math.min(0.85, smoothCombined / 110);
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
            // Edge-aware preserve strong edges while smoothing grain
            const diff = Math.abs(center - avg);
            const localBlend = diff > 28 ? blend * 0.25 : blend;
            data[idx + c] = clamp255(center + (avg - center) * localBlend);
          }
        }
      }
    } else if (sharpCombined > 4) {
      const k = Math.min(2.2, (sharpCombined / 100) * 0.95);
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
            data[idx + c] = clamp255(center + (center - avg) * k);
          }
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

function applyEasing(t: number, easing?: string): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x;
    case 'ease-out':
      return 1 - (1 - x) * (1 - x);
    case 'ease-in-out':
    default:
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }
}

function renderActiveBoundaryTransition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  project: StudioProject,
  leftClip: TimelineClip,
  rightClip: TimelineClip,
  isOverlayTrack: boolean,
  mediaMap: LoadedMediaMap,
  compareSplitX: number | null,
  transitionId: string,
  progress: number,
  intensityPct: number,
  direction: 'left' | 'right' | 'up' | 'down'
) {
  if (transitionLeftCanvas.width !== W || transitionLeftCanvas.height !== H) {
    transitionLeftCanvas.width = W;
    transitionLeftCanvas.height = H;
  }
  if (transitionRightCanvas.width !== W || transitionRightCanvas.height !== H) {
    transitionRightCanvas.width = W;
    transitionRightCanvas.height = H;
  }

  const lctx = transitionLeftCanvas.getContext('2d');
  const rctx = transitionRightCanvas.getContext('2d');
  if (!lctx || !rctx) {
    drawClipLayer(ctx, W, H, project, progress < 0.5 ? leftClip : rightClip, isOverlayTrack, mediaMap, compareSplitX);
    return;
  }

  lctx.clearRect(0, 0, W, H);
  rctx.clearRect(0, 0, W, H);
  drawClipLayer(lctx, W, H, project, leftClip, isOverlayTrack, mediaMap, compareSplitX);
  drawClipLayer(rctx, W, H, project, rightClip, isOverlayTrack, mediaMap, compareSplitX);

  const p = Math.max(0, Math.min(1, progress));
  const intensity = Math.max(0.1, Math.min(1, intensityPct / 100));
  const id = transitionId.toLowerCase();

  ctx.save();

  if (id.includes('black')) {
    if (p < 0.5) {
      const a = 1 - p * 2;
      ctx.drawImage(transitionLeftCanvas, 0, 0);
      ctx.fillStyle = `rgba(0,0,0,${((1 - a) * intensity).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    } else {
      const a = (p - 0.5) * 2;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = a;
      ctx.drawImage(transitionRightCanvas, 0, 0);
    }
  } else if (id.includes('white') || id.includes('flash') || id.includes('lens-flare')) {
    if (p < 0.5) {
      ctx.drawImage(transitionLeftCanvas, 0, 0);
      ctx.fillStyle = `rgba(255,255,255,${(p * 2 * intensity * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.drawImage(transitionRightCanvas, 0, 0);
      ctx.fillStyle = `rgba(255,255,255,${((1 - (p - 0.5) * 2) * intensity * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  } else if (id.includes('slide') || id.includes('push') || id.includes('pan')) {
    const dir = id.includes('right')
      ? 'right'
      : id.includes('up')
      ? 'up'
      : id.includes('down')
      ? 'down'
      : direction || 'left';
    const dx = dir === 'left' ? -W : dir === 'right' ? W : 0;
    const dy = dir === 'up' ? -H : dir === 'down' ? H : 0;
    ctx.drawImage(transitionLeftCanvas, dx * p * (id.includes('push') ? 1 : 0.35), dy * p * (id.includes('push') ? 1 : 0.35));
    ctx.drawImage(transitionRightCanvas, -dx * (1 - p), -dy * (1 - p));
  } else if (id.includes('wipe') || id.includes('mask') || id.includes('reveal')) {
    ctx.drawImage(transitionLeftCanvas, 0, 0);
    ctx.save();
    ctx.beginPath();
    if (id.includes('circle')) {
      const maxR = Math.hypot(W, H) * 0.6;
      ctx.arc(W / 2, H / 2, maxR * p, 0, Math.PI * 2);
    } else if (id.includes('clock')) {
      const maxR = Math.hypot(W, H);
      ctx.moveTo(W / 2, H / 2);
      ctx.arc(W / 2, H / 2, maxR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      ctx.closePath();
    } else if (id.includes('vertical') || direction === 'up' || direction === 'down') {
      ctx.rect(0, direction === 'up' ? H * (1 - p) : 0, W, H * p);
    } else {
      ctx.rect(direction === 'right' ? W * (1 - p) : 0, 0, W * p, H);
    }
    ctx.clip();
    ctx.drawImage(transitionRightCanvas, 0, 0);
    ctx.restore();
  } else if (id.includes('zoom')) {
    const zoomOut = id.includes('zoom-out');
    const sL = zoomOut ? 1 - 0.35 * p * intensity : 1 + 0.55 * p * intensity;
    const sR = zoomOut ? 1 + 0.4 * (1 - p) * intensity : 0.65 + 0.35 * p;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.translate(W / 2, H / 2);
    ctx.scale(sL, sL);
    ctx.drawImage(transitionLeftCanvas, -W / 2, -H / 2);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(W / 2, H / 2);
    ctx.scale(sR, sR);
    ctx.drawImage(transitionRightCanvas, -W / 2, -H / 2);
    ctx.restore();
  } else if (id.includes('spin') || id.includes('swirl') || id.includes('flip')) {
    const angle = (p < 0.5 ? p : p - 1) * Math.PI * 0.65 * intensity;
    const srcCanvas = p < 0.5 ? transitionLeftCanvas : transitionRightCanvas;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(angle);
    const scale = 1 + Math.sin(p * Math.PI) * 0.2;
    ctx.scale(scale, scale);
    ctx.drawImage(srcCanvas, -W / 2, -H / 2);
    ctx.restore();
  } else if (id.includes('glitch') || id.includes('rgb') || id.includes('scanline')) {
    ctx.drawImage(transitionLeftCanvas, 0, 0);
    ctx.globalAlpha = p;
    ctx.drawImage(transitionRightCanvas, 0, 0);
    const jitter = Math.sin(p * Math.PI) * 18 * intensity;
    if (jitter > 1) {
      const sliceH = Math.max(12, Math.round(H * 0.14));
      for (let y = 0; y < H; y += sliceH * 2) {
        const offset = ((y % 3) - 1) * jitter;
        ctx.drawImage(
          p < 0.5 ? transitionLeftCanvas : transitionRightCanvas,
          0,
          y,
          W,
          sliceH,
          offset,
          y,
          W,
          sliceH
        );
      }
    }
  } else {
    // Smooth Cross Dissolve / Blur Dissolve / Film Burn / Luma Fade
    const blurPeak = id.includes('blur') ? Math.sin(p * Math.PI) * 8 * intensity : 0;
    ctx.save();
    if (blurPeak > 0.2) ctx.filter = `blur(${blurPeak.toFixed(1)}px)`;
    ctx.globalAlpha = 1 - p;
    ctx.drawImage(transitionLeftCanvas, 0, 0);
    ctx.globalAlpha = p;
    ctx.drawImage(transitionRightCanvas, 0, 0);
    ctx.filter = 'none';
    ctx.restore();
  }

  ctx.restore();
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

  // Order tracks bottom-to-top: base Main Track ('video') first, then Overlays ('overlay') in ascending order (Overlay 1, Overlay 2, ...)
  const visibleVisualTracks = project.tracks.filter(
    (t) => (t.type === 'video' || t.type === 'overlay') && !t.hidden
  );
  const baseTracks = visibleVisualTracks.filter((t) => t.type === 'video');
  const overlayTracks = visibleVisualTracks.filter((t) => t.type === 'overlay').slice().reverse();
  const orderedVisualTracks = [...baseTracks, ...overlayTracks];

  const boundariesByTrack = detectTrackTransitionBoundaries(
    orderedVisualTracks,
    project.clips,
    project.transitions
  );

  for (const track of orderedVisualTracks) {
    const trackBoundaries = boundariesByTrack[track.id] ?? [];
    let activeTransitionRendered = false;
    const suppressedClipIds = new Set<string>();

    for (const b of trackBoundaries) {
      if (!b.hasTransition || !b.transitionData) continue;
      const maxHalf = Math.min(b.leftClip.duration * 0.49, b.rightClip.duration * 0.49);
      const halfDur = Math.min(b.transitionData.duration / 2, maxHalf);
      if (halfDur <= 0.02) continue;

      const tStart = b.boundaryTime - halfDur;
      const tEnd = b.boundaryTime + halfDur;
      if (currentTime >= tStart && currentTime <= tEnd) {
        const rawProgress = (currentTime - tStart) / Math.max(0.001, tEnd - tStart);
        const eased = applyEasing(rawProgress, b.transitionData.easing);
        renderActiveBoundaryTransition(
          ctx,
          W,
          H,
          project,
          b.leftClip,
          b.rightClip,
          track.type === 'overlay',
          mediaMap,
          compareSplitX,
          b.transitionData.transitionId,
          eased,
          b.transitionData.intensity ?? 75,
          b.transitionData.direction ?? 'left'
        );
        suppressedClipIds.add(b.leftClip.id);
        suppressedClipIds.add(b.rightClip.id);
        activeTransitionRendered = true;
        break;
      }
    }

    const activeTrackEffects = (project.effects || []).filter(
      (eff) =>
        eff.enabled &&
        eff.targetTrackId === track.id &&
        currentTime >= eff.startTime &&
        currentTime < eff.startTime + eff.duration
    );

    const activeClips = project.clips.filter(
      (c) =>
        c.trackId === track.id &&
        !suppressedClipIds.has(c.id) &&
        currentTime >= c.startTime &&
        currentTime < c.startTime + c.duration
    );

    for (const clip of activeClips) {
      drawClipLayer(
        ctx,
        W,
        H,
        project,
        clip,
        track.type === 'overlay',
        mediaMap,
        compareSplitX,
        activeTrackEffects,
        currentTime
      );
    }

    if (activeTransitionRendered) {
      continue;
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
  compareSplitX: number | null,
  activeTrackEffects?: TimelineEffect[],
  currentTime = 0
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

    const adj = applyEffects ? resolveEffectiveAdjustments(clip.adjustments) : clip.adjustments;
    const usePixelPass = applyEffects && needsPixelGrading(adj);

    // Calculate effect modifications for active track effects
    let effShakeX = 0;
    let effShakeY = 0;
    let effExtraBlur = 0;
    if (applyEffects && activeTrackEffects && activeTrackEffects.length > 0) {
      for (const eff of activeTrackEffects) {
        const effParams = toolConfigManager.evaluateTimelineTime(eff.toolInstanceId, currentTime - eff.startTime);
        if (eff.effectDefinitionId.includes('shake')) {
          const intensity = effParams.intensity ?? 25;
          const speed = effParams.speed ?? 50;
          const freq = (speed / 50) * 8;
          const mag = (intensity / 100) * (W * 0.03);
          effShakeX += Math.sin(currentTime * freq * 6.28) * mag;
          effShakeY += Math.cos(currentTime * freq * 4.15) * mag;
        }
        if (eff.effectDefinitionId.includes('blur')) {
          effExtraBlur += effParams.radius ?? 10;
        }
      }
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, clip.transform.opacity));

    const cx = W / 2 + (clip.transform.x / 100) * W + effShakeX;
    const cy = H / 2 + (clip.transform.y / 100) * H + effShakeY;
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
        octx.filter = buildCssFilter(adj, effExtraBlur);
        octx.drawImage(drawable, dSx, dSy, dSw, dSh, 0, 0, pw, ph);
        octx.filter = 'none';
        applyPixelGrading(octx, pw, ph, adj);
        ctx.drawImage(offscreenClipCanvas, -fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
      }
    } else {
      ctx.filter = applyEffects ? buildCssFilter(adj, effExtraBlur) : 'none';
      ctx.drawImage(drawable, dSx, dSy, dSw, dSh, -fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
      ctx.filter = 'none';
    }

    // Bloom (soft optical highlight glow)
    if (applyEffects && (adj.bloom ?? 0) > 1) {
      const bloomAmt = adj.bloom ?? 0;
      const bw = 180;
      const bh = Math.max(60, Math.round((fit.drawH / Math.max(1, fit.drawW)) * bw));
      if (bloomCanvas.width !== bw || bloomCanvas.height !== bh) {
        bloomCanvas.width = bw;
        bloomCanvas.height = bh;
      }
      const bctx = bloomCanvas.getContext('2d');
      if (bctx) {
        bctx.clearRect(0, 0, bw, bh);
        bctx.filter = `contrast(1.85) brightness(1.05) blur(${(4 + (bloomAmt / 100) * 14).toFixed(1)}px)`;
        bctx.drawImage(
          usePixelPass ? offscreenClipCanvas : drawable,
          usePixelPass ? 0 : dSx,
          usePixelPass ? 0 : dSy,
          usePixelPass ? offscreenClipCanvas.width : dSw,
          usePixelPass ? offscreenClipCanvas.height : dSh,
          0,
          0,
          bw,
          bh
        );
        bctx.filter = 'none';
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = (bloomAmt / 100) * 0.58 * clip.transform.opacity;
        ctx.drawImage(bloomCanvas, -fit.drawW / 2, -fit.drawH / 2, fit.drawW, fit.drawH);
        ctx.restore();
      }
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
