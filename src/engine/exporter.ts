import { jsPDF } from 'jspdf';
import { StudioProject } from '../types/studio';
import { LoadedMediaMap, getClipEnvelopeGain, renderCompositeFrame } from './compositor';
import { formatTimecode } from '../utils/mediaProbe';
import { loadMediaBlobFromDB } from '../utils/storage';
import {
  buildWebAudioPlaybackRateCurve,
  getClipEffectiveAverageSpeed,
  getClipSourceTimeAtTimelineTime,
} from '../utils/speedCurve';

export interface VideoExportConfig {
  format: 'mp4' | 'mov' | 'webm' | 'gif';
  codec: 'h264' | 'h265' | 'vp9' | 'gif';
  width: number;
  height: number;
  fps: number;
  bitrateKbps: number;
  hasAudio: boolean;
}

export interface ExportProgressUpdate {
  stage: string;
  progress: number; // 0..100
  jobId?: string;
}

export function computeTimelineDuration(project: StudioProject): number {
  if (project.clips.length === 0) return 0;
  return Math.max(...project.clips.map((c) => c.startTime + c.duration));
}

export function estimateFileSizeBytes(durationSec: number, bitrateKbps: number, format: string): number {
  if (durationSec <= 0) return 0;
  if (format === 'gif') {
    return Math.round(durationSec * 450 * 1024);
  }
  // Video bitrate + 160kbps audio
  return Math.round(((bitrateKbps + 160) * 1000 * durationSec) / 8);
}

async function seekMediaTo(el: HTMLVideoElement, timeSec: number): Promise<void> {
  if (Math.abs(el.currentTime - timeSec) < 0.015) return;
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.removeEventListener('seeked', finish);
      resolve();
    };
    el.addEventListener('seeked', finish);
    el.currentTime = Math.max(0, Math.min(el.duration || timeSec, timeSec));
    setTimeout(finish, 250);
  });
}

export async function exportCurrentFrameImage(
  project: StudioProject,
  currentTime: number,
  mediaMap: LoadedMediaMap,
  format: 'png' | 'jpeg' | 'webp',
  width: number,
  height: number,
  transparentBg = false
): Promise<{ blob: Blob; filename: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create export canvas context.');

  renderCompositeFrame({
    project,
    currentTime,
    mediaMap,
    targetCtx: ctx,
    targetWidth: width,
    targetHeight: height,
    transparentCanvas: transparentBg && format !== 'jpeg',
  });

  const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas image encoding failed.'))),
      mime,
      0.94
    );
  });

  const safeName = project.name.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase() || 'framine_studio';
  return {
    blob,
    filename: `${safeName}-frame-${Math.round(currentTime * 1000)}ms.${format}`,
  };
}

export async function exportFrameSequenceImages(
  project: StudioProject,
  mediaMap: LoadedMediaMap,
  times: number[],
  format: 'png' | 'jpeg' | 'webp',
  width: number,
  height: number
): Promise<Array<{ blob: Blob; filename: string }>> {
  const results: Array<{ blob: Blob; filename: string }> = [];
  for (let i = 0; i < times.length; i++) {
    const res = await exportCurrentFrameImage(project, times[i], mediaMap, format, width, height);
    results.push({
      blob: res.blob,
      filename: `sequence-${String(i + 1).padStart(3, '0')}.${format}`,
    });
  }
  return results;
}

export async function exportPDFDocument(
  project: StudioProject,
  mediaMap: LoadedMediaMap,
  mode: 'storyboard' | 'contact_sheet' | 'overview',
  quality: 'standard' | 'high',
  orientation: 'landscape' | 'portrait'
): Promise<{ blob: Blob; filename: string }> {
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const duration = computeTimelineDuration(project);
  const jpegQuality = quality === 'high' ? 0.92 : 0.72;

  const renderThumbAt = async (time: number): Promise<string> => {
    for (const clip of project.clips) {
      if (time >= clip.startTime && time < clip.startTime + clip.duration) {
        const vid = mediaMap.videos.get(clip.assetId);
        if (vid) {
          const srcTime = getClipSourceTimeAtTimelineTime(clip, time);
          await seekMediaTo(vid, srcTime);
        }
      }
    }
    const cw = 640;
    const ch = Math.max(180, Math.round((cw * project.canvas.height) / project.canvas.width));
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d')!;
    renderCompositeFrame({
      project,
      currentTime: time,
      mediaMap,
      targetCtx: ctx,
      targetWidth: cw,
      targetHeight: ch,
    });
    return c.toDataURL('image/jpeg', jpegQuality);
  };

  // Header (FRAMINE STUDIO Deep Black + Metallic Silver + Electric Blue)
  doc.setFillColor(5, 6, 8);
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setDrawColor(29, 155, 240);
  doc.line(0, 24, pageW, 24);
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(14);
  doc.text(`FRAMINE STUDIO  ·  ${project.name || 'Untitled Project'}`, 14, 11);
  doc.setFontSize(9);
  doc.setTextColor(56, 189, 248);
  const modeLabel =
    mode === 'storyboard'
      ? 'Production Storyboard'
      : mode === 'contact_sheet'
      ? 'Timeline Contact Sheet'
      : 'Project Technical Overview';
  doc.text(
    `${modeLabel}  |  ${project.canvas.width}×${project.canvas.height} (${project.canvas.aspectRatioId})  |  Duration ${formatTimecode(duration)}`,
    14,
    18
  );

  doc.setTextColor(30, 35, 45);

  if (mode === 'overview') {
    let y = 34;
    doc.setFontSize(11);
    doc.text('Project Specification', 14, y);
    y += 7;
    doc.setFontSize(9);
    const specs = [
      `Canvas Resolution: ${project.canvas.width} × ${project.canvas.height} px (${project.canvas.aspectRatioId})`,
      `Canvas Fit Policy: ${project.canvas.fitMode}`,
      `Total Timeline Duration: ${formatTimecode(duration)} (${duration.toFixed(2)}s)`,
      `Tracks: ${project.tracks.length}  |  Clips: ${project.clips.length}  |  Imported Assets: ${project.assets.length}`,
    ];
    for (const line of specs) {
      doc.text(line, 14, y);
      y += 6;
    }

    y += 4;
    doc.setFontSize(11);
    doc.text('Media Inventory', 14, y);
    y += 6;
    doc.setFontSize(8.5);
    for (const asset of project.assets.slice(0, 14)) {
      doc.text(
        `• ${asset.name} (${asset.type.toUpperCase()}, ${asset.width ? `${asset.width}×${asset.height}, ` : ''}${asset.duration.toFixed(1)}s)`,
        16,
        y
      );
      y += 5;
      if (y > pageH - 55) break;
    }

    if (duration > 0) {
      const heroThumb = await renderThumbAt(Math.min(duration * 0.25, duration));
      const imgW = Math.min(120, pageW - 28);
      const imgH = (imgW * project.canvas.height) / project.canvas.width;
      if (y + imgH < pageH - 12) {
        doc.addImage(heroThumb, 'JPEG', 14, y + 4, imgW, Math.min(imgH, pageH - y - 16));
      }
    }
  } else if (mode === 'storyboard') {
    const visualClips = project.clips
      .filter((c) => {
        const asset = project.assets.find((a) => a.id === c.assetId);
        return asset && (asset.type === 'video' || asset.type === 'image');
      })
      .sort((a, b) => a.startTime - b.startTime);

    const cols = orientation === 'landscape' ? 3 : 2;
    const margin = 14;
    const gap = 8;
    const cardW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
    const thumbH = Math.min(48, (cardW * project.canvas.height) / project.canvas.width);
    const rowH = thumbH + 18;

    let col = 0;
    let y = 32;

    const samples = visualClips.length > 0 ? visualClips : [];
    for (let i = 0; i < samples.length; i++) {
      const clip = samples[i];
      const x = margin + col * (cardW + gap);
      const midTime = clip.startTime + clip.duration * 0.35;
      const thumb = await renderThumbAt(midTime);
      doc.setDrawColor(210, 214, 222);
      doc.rect(x, y, cardW, thumbH);
      doc.addImage(thumb, 'JPEG', x, y, cardW, thumbH);
      doc.setFontSize(8.5);
      doc.text(`Scene ${i + 1}: ${clip.name.slice(0, 26)}`, x, y + thumbH + 5);
      doc.setFontSize(7.5);
      doc.setTextColor(100, 108, 120);
      doc.text(
        `In ${formatTimecode(clip.startTime)} · Dur ${clip.duration.toFixed(1)}s · ${
          clip.speedMode === 'curve'
            ? `Curve ${getClipEffectiveAverageSpeed(clip).toFixed(2)}x`
            : `Speed ${clip.speed}x`
        }`,
        x,
        y + thumbH + 10
      );
      doc.setTextColor(30, 35, 45);

      col++;
      if (col >= cols) {
        col = 0;
        y += rowH;
        if (y + rowH > pageH - 12 && i < samples.length - 1) {
          doc.addPage();
          y = 18;
        }
      }
    }
    if (samples.length === 0) {
      doc.setFontSize(10);
      doc.text('No visual clips in timeline to render storyboard frames.', 14, 40);
    }
  } else {
    // Contact sheet: evenly spaced samples
    const count = 12;
    const cols = orientation === 'landscape' ? 4 : 3;
    const margin = 14;
    const gap = 6;
    const cardW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
    const thumbH = Math.min(40, (cardW * project.canvas.height) / project.canvas.width);
    const rowH = thumbH + 10;

    let col = 0;
    let y = 32;
    for (let i = 0; i < count; i++) {
      const t = duration > 0 ? (i / Math.max(1, count - 1)) * Math.max(0, duration - 0.05) : 0;
      const thumb = await renderThumbAt(t);
      const x = margin + col * (cardW + gap);
      doc.addImage(thumb, 'JPEG', x, y, cardW, thumbH);
      doc.setFontSize(7.5);
      doc.text(formatTimecode(t), x, y + thumbH + 4.5);

      col++;
      if (col >= cols) {
        col = 0;
        y += rowH;
        if (y + rowH > pageH - 12 && i < count - 1) {
          doc.addPage();
          y = 18;
        }
      }
    }
  }

  const blob = doc.output('blob');
  const safeName = project.name.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase() || 'framine_studio';
  return {
    blob,
    filename: `${safeName}-${mode}.pdf`,
  };
}

export async function exportTimelineVideo(
  project: StudioProject,
  mediaMap: LoadedMediaMap,
  config: VideoExportConfig,
  onProgress: (u: ExportProgressUpdate) => void,
  signal: AbortSignal
): Promise<{ blob: Blob; filename: string }> {
  const duration = computeTimelineDuration(project);
  if (duration <= 0) {
    throw new Error('Timeline has no clips to export.');
  }

  // Render at capped browser capture dimensions for fast compositing, then let FFmpeg scale/encode exact target dimensions (including 4K/8K)
  const needsServerTranscode = config.format !== 'webm' || config.codec === 'h265' || config.width > 1920 || config.height > 1080;
  const renderScale = needsServerTranscode ? Math.min(1, 1920 / Math.max(config.width, config.height)) : 1;
  const renderW = Math.max(16, Math.round((config.width * renderScale) / 2) * 2);
  const renderH = Math.max(16, Math.round((config.height * renderScale) / 2) * 2);

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = renderW;
  exportCanvas.height = renderH;
  const ctx = exportCanvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize export canvas.');

  // Prepare Web Audio mixer for real offline/realtime audio capture
  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  const scheduledSources: AudioBufferSourceNode[] = [];

  if (config.hasAudio) {
    try {
      const AudioContextCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioContextCtor();
      audioDest = audioCtx.createMediaStreamDestination();

      for (const clip of project.clips) {
        const track = project.tracks.find((t) => t.id === clip.trackId);
        if (!track || track.muted || clip.muted) continue;
        const asset = project.assets.find((a) => a.id === clip.assetId);
        if (!asset || asset.type === 'image') continue;

        const blob = await loadMediaBlobFromDB(asset.id);
        if (!blob) continue;

        try {
          const buf = await audioCtx.decodeAudioData(await blob.arrayBuffer());
          const srcNode = audioCtx.createBufferSource();
          srcNode.buffer = buf;
          if (clip.speedMode === 'curve' && clip.speedCurve && clip.speedCurve.points.length >= 2) {
            const curveSamples = buildWebAudioPlaybackRateCurve(clip, 64);
            srcNode.playbackRate.setValueCurveAtTime(
              curveSamples,
              audioCtx.currentTime + clip.startTime,
              Math.max(0.05, clip.duration)
            );
          } else {
            srcNode.playbackRate.value = Math.max(0.25, Math.min(4, clip.speed));
          }

          const gainNode = audioCtx.createGain();
          const baseVol = Math.max(0, Math.min(2, clip.volume));
          gainNode.gain.setValueAtTime(clip.fadeIn > 0 ? 0.001 : baseVol, audioCtx.currentTime + clip.startTime);
          if (clip.fadeIn > 0) {
            gainNode.gain.linearRampToValueAtTime(baseVol, audioCtx.currentTime + clip.startTime + clip.fadeIn);
          }
          if (clip.fadeOut > 0) {
            const fadeOutStart = Math.max(clip.startTime, clip.startTime + clip.duration - clip.fadeOut);
            gainNode.gain.setValueAtTime(baseVol, audioCtx.currentTime + fadeOutStart);
            gainNode.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + clip.startTime + clip.duration);
          }

          srcNode.connect(gainNode);
          gainNode.connect(audioDest);
          const sourceDuration = Math.max(0.05, clip.sourceOut - clip.sourceIn);
          srcNode.start(audioCtx.currentTime + clip.startTime, clip.sourceIn, sourceDuration);
          scheduledSources.push(srcNode);
        } catch {
          // Asset may have no audio track
        }
      }
    } catch {
      audioCtx = null;
      audioDest = null;
    }
  }

  const captureFps = Math.min(60, Math.max(15, Math.round(config.fps)));
  const videoStream = exportCanvas.captureStream(captureFps);
  const combinedTracks = [...videoStream.getVideoTracks()];
  if (audioDest && audioDest.stream.getAudioTracks().length > 0) {
    combinedTracks.push(...audioDest.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(combinedTracks);

  const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
    ? 'video/webm;codecs=vp8,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: preferredMime,
    videoBitsPerSecond: Math.min(20_000_000, config.bitrateKbps * 1000),
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  onProgress({ stage: 'Rendering timeline frames & audio mix...', progress: 5 });
  recorder.start(250);

  const startWall = performance.now();
  const durationMs = duration * 1000;

  try {
    while (true) {
      if (signal.aborted) {
        recorder.stop();
        throw new Error('Export cancelled by user.');
      }

      const elapsedSec = (performance.now() - startWall) / 1000;
      if (elapsedSec >= duration) break;

      // Sync video elements to exact timeline time
      for (const clip of project.clips) {
        if (elapsedSec >= clip.startTime && elapsedSec < clip.startTime + clip.duration) {
          const vid = mediaMap.videos.get(clip.assetId);
          if (vid) {
            const srcTime = getClipSourceTimeAtTimelineTime(clip, elapsedSec);
            await seekMediaTo(vid, srcTime);
            const track = project.tracks.find((t) => t.id === clip.trackId);
            vid.volume = getClipEnvelopeGain(clip, elapsedSec, Boolean(track?.muted));
          }
        }
      }

      renderCompositeFrame({
        project,
        currentTime: elapsedSec,
        mediaMap,
        targetCtx: ctx,
        targetWidth: renderW,
        targetHeight: renderH,
      });

      const pct = Math.min(needsServerTranscode ? 55 : 95, Math.round((elapsedSec / duration) * (needsServerTranscode ? 55 : 95)));
      onProgress({ stage: 'Rendering timeline frames & audio mix...', progress: pct });

      await new Promise((r) => setTimeout(r, Math.max(10, Math.round(1000 / captureFps))));
      if (performance.now() - startWall > durationMs + 5000) break;
    }

    const webmBlob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      recorder.stop();
    });

    if (signal.aborted) throw new Error('Export cancelled by user.');

    const safeName = project.name.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase() || 'framine_studio';

    if (!needsServerTranscode && config.format === 'webm') {
      onProgress({ stage: 'Finalizing WebM export...', progress: 100 });
      return { blob: webmBlob, filename: `${safeName}-${config.width}x${config.height}.webm` };
    }

    // Send rendered master to FFmpeg server transcode pipeline
    onProgress({
      stage: `Transcoding ${config.format.toUpperCase()} (${config.width}×${config.height} @ ${config.fps} fps)...`,
      progress: 60,
    });

    const form = new FormData();
    form.append('media', webmBlob, 'master.webm');
    form.append('format', config.format);
    form.append('codec', config.codec);
    form.append('width', String(config.width));
    form.append('height', String(config.height));
    form.append('fps', String(config.fps));
    form.append('bitrateKbps', String(config.bitrateKbps));
    form.append('hasAudio', String(config.hasAudio));
    form.append('durationSec', String(duration));

    const startResp = await fetch('/api/media/transcode', {
      method: 'POST',
      body: form,
      signal,
    });

    if (!startResp.ok) {
      const errData = await startResp.json().catch(() => ({ error: 'Transcode request failed.' }));
      throw new Error(errData.error || 'FFmpeg transcode failed.');
    }

    const { jobId } = (await startResp.json()) as { jobId: string };

    // Poll job status
    while (true) {
      if (signal.aborted) {
        await fetch(`/api/media/job/${jobId}/cancel`, { method: 'POST' }).catch(() => {});
        throw new Error('Export cancelled by user.');
      }

      const statusRes = await fetch(`/api/media/job/${jobId}`);
      if (!statusRes.ok) throw new Error('Lost connection to export worker.');
      const job = await statusRes.json();

      if (job.status === 'failed') {
        throw new Error(job.error || 'FFmpeg encoding failed.');
      }
      if (job.status === 'cancelled') {
        throw new Error('Export cancelled.');
      }
      if (job.status === 'completed') {
        onProgress({ stage: 'Downloading finished export...', progress: 98, jobId });
        const dlRes = await fetch(`/api/media/job/${jobId}/download`);
        if (!dlRes.ok) throw new Error('Failed to retrieve exported file.');
        const finalBlob = await dlRes.blob();
        onProgress({ stage: 'Export completed', progress: 100, jobId });
        return {
          blob: finalBlob,
          filename: job.outputFilename || `${safeName}.${config.format}`,
        };
      }

      onProgress({
        stage: job.stage || 'Encoding video...',
        progress: 60 + Math.round((job.progress || 0) * 0.36),
        jobId,
      });

      await new Promise((r) => setTimeout(r, 450));
    }
  } finally {
    scheduledSources.forEach((s) => {
      try {
        s.stop();
      } catch {
        // ignore
      }
    });
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
  }
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
