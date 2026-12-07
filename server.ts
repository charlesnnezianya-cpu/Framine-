import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { spawn, execFile, type ChildProcess } from 'child_process';
import { promisify } from 'util';
import { GoogleGenAI, Type } from '@google/genai';

const execFileAsync = promisify(execFile);

const PORT = 3000;
const TEMP_ROOT = path.join(os.tmpdir(), 'framine-studio');
fs.mkdirSync(TEMP_ROOT, { recursive: true });

// Shared Gemini AI clients (server-side only)
function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTtsAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface MediaJob {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  stage: string;
  outputPath?: string;
  outputFilename?: string;
  mimeType?: string;
  fileSize?: number;
  error?: string;
  process?: ChildProcess;
  createdAt: number;
  durationSec?: number;
}

const jobs = new Map<string, MediaJob>();

// Clean up jobs older than 30 minutes
setInterval(() => {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (now - job.createdAt > 30 * 60 * 1000) {
      if (job.outputPath && fs.existsSync(job.outputPath)) {
        fs.rmSync(path.dirname(job.outputPath), { recursive: true, force: true });
      }
      jobs.delete(id);
    }
  }
}, 5 * 60 * 1000);

const upload = multer({
  dest: path.join(TEMP_ROOT, 'uploads'),
  limits: {
    fileSize: 1024 * 1024 * 1024, // 1 GB max upload for local studio processing
  },
});

function parseFfmpegTimeToSeconds(timeStr: string): number {
  const match = timeStr.match(/(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

async function probeDurationSeconds(filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const val = parseFloat(stdout.trim());
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // Capabilities endpoint
  app.get('/api/capabilities', async (_req, res) => {
    let ffmpegAvailable = false;
    let encoders = { h264: false, h265: false, vp9: false, gif: false };
    try {
      const { stdout } = await execFileAsync('ffmpeg', ['-hide_banner', '-encoders']);
      ffmpegAvailable = true;
      encoders = {
        h264: stdout.includes('libx264'),
        h265: stdout.includes('libx265'),
        vp9: stdout.includes('libvpx-vp9'),
        gif: stdout.includes(' gif '),
      };
    } catch {
      ffmpegAvailable = false;
    }

    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );

    res.json({
      ffmpegAvailable,
      encoders,
      geminiConfigured,
    });
  });

  // AI Voice-Over TTS endpoint using gemini-3.8-flash-lite-tts
  app.post('/api/ai/tts', async (req, res) => {
    try {
      const ttsAi = getTtsAiClient();
      if (!ttsAi) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets. Add it in Settings > Secrets to enable Gemini AI Voice-Over.',
        });
      }

      const { text, voiceName = 'Kore', style = 'Clear, natural studio narrator', language = 'English' } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Text prompt is required for voice generation.' });
      }

      const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const selectedVoice = allowedVoices.includes(voiceName) ? voiceName : 'Kore';

      const styleInstruction = `${style}${language && language !== 'English' ? ` (Speak naturally in ${language})` : ''}`;

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim().slice(0, 2000),
                speechMetadata: {
                  style: styleInstruction,
                },
              } as unknown as { text: string },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'TTS model returned no audio data.' });
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        voiceName: selectedVoice,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      res.status(500).json({ error: message });
    }
  });

  // AI Transcription endpoint using gemini-3.5-transcribe
  app.post('/api/ai/transcribe', upload.single('audio'), async (req, res) => {
    const file = req.file;
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }
      if (!file) {
        return res.status(400).json({ error: 'Audio file is required.' });
      }

      const base64Audio = fs.readFileSync(file.path).toString('base64');
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: file.mimetype || 'audio/wav',
                data: base64Audio,
              },
            },
            { text: 'Transcribe this audio accurately with punctuation.' },
          ],
        },
      });

      res.json({ transcript: response.text ?? '' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Transcription failed';
      res.status(500).json({ error: message });
    } finally {
      if (file && fs.existsSync(file.path)) {
        fs.rmSync(file.path, { force: true });
      }
    }
  });

  // AI Color Grade Assistant using gemini-4-hydrogen
  app.post('/api/ai/suggest-grade', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }
      const { imageBase64, intent = 'balanced cinematic color grade' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Frame image is required.' });
      }
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: cleanBase64 } },
            {
              text: `Analyze this video frame and suggest precision color grading parameters for: "${intent}". Return bounded integer adjustments.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              brightness: { type: Type.INTEGER, description: 'Range -40 to 40' },
              exposure: { type: Type.INTEGER, description: 'Range -40 to 40' },
              contrast: { type: Type.INTEGER, description: 'Range -40 to 50' },
              saturation: { type: Type.INTEGER, description: 'Range -60 to 50' },
              temperature: { type: Type.INTEGER, description: 'Range -40 to 40' },
              tint: { type: Type.INTEGER, description: 'Range -30 to 30' },
              highlights: { type: Type.INTEGER, description: 'Range -40 to 40' },
              shadows: { type: Type.INTEGER, description: 'Range -40 to 40' },
              clarity: { type: Type.INTEGER, description: 'Range 0 to 50' },
              vignette: { type: Type.INTEGER, description: 'Range 0 to 50' },
              rationale: { type: Type.STRING, description: 'Short 1-sentence grading note' },
            },
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}');
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Color analysis failed';
      res.status(500).json({ error: message });
    }
  });

  // Real FFmpeg Transcode & Export endpoint (MP4, MOV, WebM, GIF)
  app.post('/api/media/transcode', upload.single('media'), async (req, res) => {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'No source media uploaded for transcoding.' });
    }

    const jobId = `export-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const jobDir = path.join(TEMP_ROOT, jobId);
    fs.mkdirSync(jobDir, { recursive: true });

    const format = String(req.body.format || 'mp4').toLowerCase();
    const codec = String(req.body.codec || 'h264').toLowerCase();
    const width = Math.max(16, Math.min(7680, parseInt(req.body.width || '1920', 10) || 1920));
    const height = Math.max(16, Math.min(4320, parseInt(req.body.height || '1080', 10) || 1080));
    const fps = String(req.body.fps || '30');
    const bitrateKbps = Math.max(200, Math.min(100000, parseInt(req.body.bitrateKbps || '8000', 10) || 8000));
    const hasAudio = req.body.hasAudio !== 'false';
    const expectedDuration = parseFloat(req.body.durationSec || '0') || (await probeDurationSeconds(file.path));

    // Ensure even dimensions for YUV420p codecs
    const evenW = width % 2 === 0 ? width : width + 1;
    const evenH = height % 2 === 0 ? height : height + 1;

    const ext = format === 'mov' ? 'mov' : format === 'webm' ? 'webm' : format === 'gif' ? 'gif' : 'mp4';
    const mimeType =
      ext === 'mov'
        ? 'video/quicktime'
        : ext === 'webm'
        ? 'video/webm'
        : ext === 'gif'
        ? 'image/gif'
        : 'video/mp4';
    const outputFilename = `framine-studio-${evenW}x${evenH}.${ext}`;
    const outputPath = path.join(jobDir, outputFilename);

    const job: MediaJob = {
      id: jobId,
      status: 'processing',
      progress: 0,
      stage: `Encoding ${ext.toUpperCase()} (${evenW}×${evenH} @ ${fps} fps)`,
      outputPath,
      outputFilename,
      mimeType,
      createdAt: Date.now(),
      durationSec: expectedDuration,
    };
    jobs.set(jobId, job);

    const args: string[] = ['-y', '-i', file.path];

    if (ext === 'gif') {
      const gifFps = Math.min(25, Math.max(5, Math.round(parseFloat(fps) || 15)));
      args.push(
        '-vf',
        `fps=${gifFps},scale=${Math.min(evenW, 1280)}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=256[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3`,
        '-loop',
        '0',
        outputPath
      );
    } else if (ext === 'webm') {
      args.push(
        '-vf',
        `scale=${evenW}:${evenH}:flags=lanczos`,
        '-r',
        fps,
        '-c:v',
        'libvpx-vp9',
        '-b:v',
        `${bitrateKbps}k`,
        '-deadline',
        'realtime',
        '-cpu-used',
        '4',
        '-row-mt',
        '1',
        '-pix_fmt',
        'yuv420p'
      );
      if (hasAudio) {
        args.push('-c:a', 'libopus', '-b:a', '160k');
      } else {
        args.push('-an');
      }
      args.push(outputPath);
    } else {
      // MP4 or MOV
      const videoCodec = codec === 'h265' ? 'libx265' : 'libx264';
      args.push(
        '-vf',
        `scale=${evenW}:${evenH}:flags=lanczos`,
        '-r',
        fps,
        '-c:v',
        videoCodec,
        '-preset',
        'fast',
        '-b:v',
        `${bitrateKbps}k`,
        '-maxrate',
        `${Math.round(bitrateKbps * 1.4)}k`,
        '-bufsize',
        `${bitrateKbps * 2}k`,
        '-pix_fmt',
        'yuv420p'
      );
      if (videoCodec === 'libx265') {
        args.push('-tag:v', 'hvc1');
      }
      if (hasAudio) {
        args.push('-c:a', 'aac', '-b:a', '192k');
      } else {
        args.push('-an');
      }
      args.push('-movflags', '+faststart', outputPath);
    }

    const proc = spawn('ffmpeg', args);
    job.process = proc;
    let stderrLog = '';

    proc.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      stderrLog += text;
      const lines = text.split(/\r|\n/);
      for (const line of lines) {
        const timeMatch = line.match(/time=(\d+:\d+:\d+(?:\.\d+)?)/);
        if (timeMatch && expectedDuration > 0) {
          const sec = parseFfmpegTimeToSeconds(timeMatch[1]);
          job.progress = Math.min(98, Math.max(1, Math.round((sec / expectedDuration) * 100)));
        }
      }
    });

    proc.on('close', (code) => {
      fs.rmSync(file.path, { force: true });
      if (job.status === 'cancelled') return;
      if (code === 0 && fs.existsSync(outputPath)) {
        const stat = fs.statSync(outputPath);
        job.status = 'completed';
        job.progress = 100;
        job.fileSize = stat.size;
        job.stage = 'Export ready';
      } else {
        job.status = 'failed';
        job.error = stderrLog.slice(-500) || `FFmpeg exited with code ${code}`;
      }
    });

    res.json({ jobId });
  });

  // Real FFmpeg Video/Image Enhancement & Restoration endpoint
  app.post('/api/media/enhance', upload.single('media'), async (req, res) => {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'No media clip uploaded for enhancement.' });
    }

    const jobId = `enhance-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const jobDir = path.join(TEMP_ROOT, jobId);
    fs.mkdirSync(jobDir, { recursive: true });

    const mode = String(req.body.mode || 'restore');
    const strength = Math.max(0.1, Math.min(1.0, parseFloat(req.body.strength || '0.6') || 0.6));
    const targetScale = Math.max(1, Math.min(2, parseFloat(req.body.scale || '1') || 1));
    const targetFps = parseInt(req.body.targetFps || '0', 10) || 0;
    const isImage = Boolean(file.mimetype?.startsWith('image/'));
    const expectedDuration = isImage ? 1 : await probeDurationSeconds(file.path);

    const ext = isImage ? 'png' : 'mp4';
    const outputFilename = `enhanced-${mode}.${ext}`;
    const outputPath = path.join(jobDir, outputFilename);

    const filters: string[] = [];
    if (mode === 'deblock' || mode === 'restore') {
      filters.push(`deblock=filter=strong:block=4`);
    }
    if (mode === 'denoise' || mode === 'restore') {
      const luma = (2.5 + strength * 5).toFixed(1);
      const chroma = (1.8 + strength * 3.5).toFixed(1);
      filters.push(`hqdn3d=${luma}:${chroma}:4:3`);
    }
    if (mode === 'sharpen' || mode === 'detail' || mode === 'restore') {
      const amt = (0.4 + strength * 1.1).toFixed(2);
      filters.push(`unsharp=5:5:${amt}:5:5:0.0`);
    }
    if (targetScale > 1) {
      filters.push(`scale=trunc(iw*${targetScale}/2)*2:trunc(ih*${targetScale}/2)*2:flags=lanczos+accurate_rnd`);
    } else if (!isImage) {
      filters.push(`scale=trunc(iw/2)*2:trunc(ih/2)*2`);
    }
    if (!isImage && mode === 'interpolate' && targetFps >= 24) {
      filters.push(`minterpolate=fps=${targetFps}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`);
    }

    const job: MediaJob = {
      id: jobId,
      status: 'processing',
      progress: 0,
      stage: `Running ${mode} restoration pipeline`,
      outputPath,
      outputFilename,
      mimeType: isImage ? 'image/png' : 'video/mp4',
      createdAt: Date.now(),
      durationSec: expectedDuration,
    };
    jobs.set(jobId, job);

    const args = ['-y', '-i', file.path];
    if (filters.length > 0) {
      args.push('-vf', filters.join(','));
    }
    if (isImage) {
      args.push(outputPath);
    } else {
      args.push(
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'copy',
        '-movflags',
        '+faststart',
        outputPath
      );
    }

    const proc = spawn('ffmpeg', args);
    job.process = proc;
    let stderrLog = '';

    proc.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      stderrLog += text;
      const timeMatch = text.match(/time=(\d+:\d+:\d+(?:\.\d+)?)/);
      if (timeMatch && expectedDuration > 0) {
        const sec = parseFfmpegTimeToSeconds(timeMatch[1]);
        job.progress = Math.min(98, Math.max(2, Math.round((sec / expectedDuration) * 100)));
      }
    });

    proc.on('close', (code) => {
      fs.rmSync(file.path, { force: true });
      if (job.status === 'cancelled') return;
      if (code === 0 && fs.existsSync(outputPath)) {
        const stat = fs.statSync(outputPath);
        job.status = 'completed';
        job.progress = 100;
        job.fileSize = stat.size;
        job.stage = 'Enhancement ready for review';
      } else {
        job.status = 'failed';
        job.error = stderrLog.slice(-500) || `FFmpeg enhancement failed (${code})`;
      }
    });

    res.json({ jobId });
  });

  app.get('/api/media/job/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    res.json({
      id: job.id,
      status: job.status,
      progress: job.progress,
      stage: job.stage,
      outputFilename: job.outputFilename,
      mimeType: job.mimeType,
      fileSize: job.fileSize,
      error: job.error,
    });
  });

  app.post('/api/media/job/:jobId/cancel', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    job.status = 'cancelled';
    job.stage = 'Cancelled';
    if (job.process) {
      job.process.kill('SIGKILL');
    }
    if (job.outputPath && fs.existsSync(job.outputPath)) {
      fs.rmSync(path.dirname(job.outputPath), { recursive: true, force: true });
    }
    res.json({ cancelled: true });
  });

  app.get('/api/media/job/:jobId/download', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job || job.status !== 'completed' || !job.outputPath || !fs.existsSync(job.outputPath)) {
      return res.status(404).json({ error: 'Processed file not available' });
    }
    res.setHeader('Content-Type', job.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${job.outputFilename || 'output'}"`);
    res.sendFile(job.outputPath);
  });

  // Vite middleware in development, static serve in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FRAMINE STUDIO listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FRAMINE STUDIO server:', err);
  process.exit(1);
});
