import { MediaAsset, MediaType } from '../types/studio';

export function detectMediaType(file: File): MediaType | null {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('audio/')) return 'audio';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['mp4', 'mov', 'webm', 'mkv', 'm4v'].includes(ext)) return 'video';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
  if (['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac'].includes(ext)) return 'audio';
  return null;
}

export async function extractAudioPeaks(blob: Blob, sampleCount = 80): Promise<{ duration: number; peaks: number[] }> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const channelData = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channelData.length / sampleCount));
    const peaks: number[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const start = i * blockSize;
      let max = 0;
      const step = Math.max(1, Math.floor(blockSize / 64));
      for (let j = start; j < Math.min(start + blockSize, channelData.length); j += step) {
        const v = Math.abs(channelData[j]);
        if (v > max) max = v;
      }
      peaks.push(Number(max.toFixed(3)));
    }
    const duration = decoded.duration || 5;
    await ctx.close();
    return { duration, peaks };
  } catch {
    return { duration: 0, peaks: Array.from({ length: sampleCount }, () => 0.35) };
  }
}

export async function probeMediaFile(file: File, existingId?: string): Promise<MediaAsset> {
  const mediaType = detectMediaType(file);
  if (!mediaType) {
    throw new Error(`Unsupported file format: ${file.name}`);
  }

  const id = existingId || `asset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const objectUrl = URL.createObjectURL(file);

  try {
    if (mediaType === 'image') {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Unable to decode image ${file.name}`));
        el.src = objectUrl;
      });
      const thumbCanvas = document.createElement('canvas');
      const scale = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight));
      thumbCanvas.width = Math.max(2, Math.round(img.naturalWidth * scale));
      thumbCanvas.height = Math.max(2, Math.round(img.naturalHeight * scale));
      const tctx = thumbCanvas.getContext('2d');
      tctx?.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);

      return {
        id,
        name: file.name,
        type: 'image',
        mimeType: file.type || 'image/png',
        sizeBytes: file.size,
        duration: 5,
        width: img.naturalWidth,
        height: img.naturalHeight,
        thumbnailDataUrl: thumbCanvas.toDataURL('image/jpeg', 0.8),
        createdAt: Date.now(),
      };
    }

    if (mediaType === 'video') {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.src = objectUrl;

      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error(`Unable to read video metadata for ${file.name}`));
      });

      const seekTarget = Math.min(0.5, Math.max(0, (video.duration || 1) * 0.15));
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        video.currentTime = seekTarget;
        setTimeout(resolve, 600);
      });

      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      const thumbCanvas = document.createElement('canvas');
      const scale = Math.min(1, 240 / Math.max(w, h));
      thumbCanvas.width = Math.max(2, Math.round(w * scale));
      thumbCanvas.height = Math.max(2, Math.round(h * scale));
      const tctx = thumbCanvas.getContext('2d');
      tctx?.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);

      // Extract waveform only for files <= 120MB to avoid mobile memory spikes
      let waveformPeaks: number[] | undefined;
      if (file.size <= 120 * 1024 * 1024) {
        const audioInfo = await extractAudioPeaks(file, 72);
        waveformPeaks = audioInfo.peaks;
      }

      return {
        id,
        name: file.name,
        type: 'video',
        mimeType: file.type || 'video/mp4',
        sizeBytes: file.size,
        duration: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5,
        width: w,
        height: h,
        fps: 30,
        thumbnailDataUrl: thumbCanvas.toDataURL('image/jpeg', 0.78),
        waveformPeaks,
        createdAt: Date.now(),
      };
    }

    // Audio
    const { duration: decodedDuration, peaks } = await extractAudioPeaks(file, 88);
    let fallbackDuration = decodedDuration;
    if (!fallbackDuration) {
      const audioEl = document.createElement('audio');
      audioEl.src = objectUrl;
      await new Promise<void>((resolve) => {
        audioEl.onloadedmetadata = () => resolve();
        audioEl.onerror = () => resolve();
        setTimeout(resolve, 1000);
      });
      fallbackDuration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 5;
    }

    return {
      id,
      name: file.name,
      type: 'audio',
      mimeType: file.type || 'audio/mpeg',
      sizeBytes: file.size,
      duration: fallbackDuration,
      width: 0,
      height: 0,
      thumbnailDataUrl: '',
      waveformPeaks: peaks,
      createdAt: Date.now(),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe % 1) * 30);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
