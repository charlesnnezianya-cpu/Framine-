import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import { BackgroundRemovalConfig } from '../types/studio';

export type SegmentationEngineStatus = 'idle' | 'loading' | 'ready' | 'error';

class SegmentationService {
  private selfieSegmenter: ImageSegmenter | null = null;
  private generalSegmenter: ImageSegmenter | null = null;
  private status: SegmentationEngineStatus = 'idle';
  private errorMessage: string | null = null;
  private loadingPromise: Promise<void> | null = null;

  // Temporal alpha history per clipId to prevent video frame-to-frame flicker
  private temporalMasks = new Map<string, { width: number; height: number; alpha: Float32Array }>();
  private workCanvas = document.createElement('canvas');
  private maskCanvas = document.createElement('canvas');

  public getStatus(): { status: SegmentationEngineStatus; error: string | null } {
    return { status: this.status, error: this.errorMessage };
  }

  public async ensureLoaded(modelType: 'selfie' | 'general'): Promise<ImageSegmenter> {
    if (modelType === 'selfie' && this.selfieSegmenter) return this.selfieSegmenter;
    if (modelType === 'general' && this.generalSegmenter) return this.generalSegmenter;

    if (!this.loadingPromise) {
      this.status = 'loading';
      this.errorMessage = null;
      this.loadingPromise = (async () => {
        try {
          const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
          this.selfieSegmenter = await ImageSegmenter.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: '/mediapipe/models/selfie_segmenter.tflite',
              delegate: 'GPU',
            },
            runningMode: 'IMAGE',
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          });
          this.status = 'ready';
        } catch (err) {
          this.status = 'error';
          this.errorMessage =
            err instanceof Error ? err.message : 'Failed to initialize MediaPipe segmentation model.';
          this.loadingPromise = null;
          throw err;
        }
      })();
    }

    await this.loadingPromise;

    if (modelType === 'general' && !this.generalSegmenter) {
      try {
        const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        this.generalSegmenter = await ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/mediapipe/models/deeplab_v3.tflite',
            delegate: 'GPU',
          },
          runningMode: 'IMAGE',
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        });
      } catch (err) {
        this.status = 'error';
        this.errorMessage =
          err instanceof Error ? err.message : 'Failed to initialize DeepLab v3 segmentation model.';
        throw err;
      }
    }

    return modelType === 'general' ? this.generalSegmenter! : this.selfieSegmenter!;
  }

  public clearTemporalCache(clipId?: string) {
    if (clipId) {
      this.temporalMasks.delete(clipId);
    } else {
      this.temporalMasks.clear();
    }
  }

  public applySegmentation(
    clipId: string,
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    sourceW: number,
    sourceH: number,
    config: BackgroundRemovalConfig
  ): HTMLCanvasElement | null {
    // Limit segmentation working resolution for smooth mobile & desktop frame rates
    const maxDim = 512;
    const scale = Math.min(1, maxDim / Math.max(sourceW, sourceH));
    const w = Math.max(16, Math.round(sourceW * scale));
    const h = Math.max(16, Math.round(sourceH * scale));

    if (this.workCanvas.width !== w || this.workCanvas.height !== h) {
      this.workCanvas.width = w;
      this.workCanvas.height = h;
      this.maskCanvas.width = w;
      this.maskCanvas.height = h;
    }

    const wctx = this.workCanvas.getContext('2d', { willReadFrequently: true });
    const mctx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
    if (!wctx || !mctx) return null;

    wctx.clearRect(0, 0, w, h);
    wctx.drawImage(source, 0, 0, w, h);

    if (config.model === 'chromakey') {
      const imgData = wctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const targetRgb = hexToRgb(config.chromaColor);
      const tol = config.chromaTolerance * 255 * 1.732;
      const edge = Math.max(8, config.edgeSoftness * 8);

      for (let i = 0; i < data.length; i += 4) {
        const dr = data[i] - targetRgb.r;
        const dg = data[i + 1] - targetRgb.g;
        const db = data[i + 2] - targetRgb.b;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < tol) {
          data[i + 3] = 0;
        } else if (dist < tol + edge) {
          const factor = (dist - tol) / edge;
          data[i + 3] = Math.round(data[i + 3] * factor);
        }
      }
      wctx.putImageData(imgData, 0, 0);
      return this.workCanvas;
    }

    const segmenter = config.model === 'general' ? this.generalSegmenter : this.selfieSegmenter;
    if (!segmenter) {
      // Trigger async model load without blocking frame render
      void this.ensureLoaded(config.model).catch(() => {});
      return null;
    }

    const result = segmenter.segment(this.workCanvas);
    const imgData = wctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    const pixelCount = w * h;

    let currentAlpha = new Float32Array(pixelCount);

    if (config.model === 'selfie' && result.confidenceMasks && result.confidenceMasks.length > 0) {
      // Confidence mask index 0 or 1 depending on model output
      const maskIdx = result.confidenceMasks.length > 1 ? 1 : 0;
      const mask = result.confidenceMasks[maskIdx].getAsFloat32Array();
      const thresh = config.threshold;
      const softness = Math.max(0.02, config.edgeSoftness * 0.04);

      for (let i = 0; i < pixelCount; i++) {
        const conf = mask[i] ?? 0;
        if (conf >= thresh + softness) {
          currentAlpha[i] = 1;
        } else if (conf <= thresh - softness) {
          currentAlpha[i] = 0;
        } else {
          currentAlpha[i] = (conf - (thresh - softness)) / (2 * softness);
        }
      }
    } else if (result.categoryMask) {
      const cat = result.categoryMask.getAsUint8Array();
      for (let i = 0; i < pixelCount; i++) {
        currentAlpha[i] = cat[i] > 0 ? 1 : 0;
      }
    }

    result.close();

    // Temporal smoothing across video frames to prevent edge flicker
    const smooth = config.temporalSmoothing;
    const prev = this.temporalMasks.get(clipId);
    if (prev && prev.width === w && prev.height === h && smooth > 0) {
      const oneMinus = 1 - smooth;
      for (let i = 0; i < pixelCount; i++) {
        currentAlpha[i] = prev.alpha[i] * smooth + currentAlpha[i] * oneMinus;
      }
    }
    this.temporalMasks.set(clipId, { width: w, height: h, alpha: currentAlpha });

    for (let i = 0; i < pixelCount; i++) {
      pixels[i * 4 + 3] = Math.round(pixels[i * 4 + 3] * Math.max(0, Math.min(1, currentAlpha[i])));
    }

    wctx.putImageData(imgData, 0, 0);
    return this.workCanvas;
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return { r: 0, g: 177, b: 64 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export const segmentationService = new SegmentationService();
