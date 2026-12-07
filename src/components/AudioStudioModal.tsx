import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Plus, RotateCcw, Sparkles, Square, Volume2, X } from 'lucide-react';
import { formatTimecode } from '../utils/mediaProbe';

interface AudioStudioModalProps {
  open: boolean;
  geminiConfigured: boolean;
  onClose: () => void;
  onAddAudioBlobToTimeline: (blob: Blob, filename: string, meta?: { isVoiceRecording?: boolean; isAiVoiceOver?: boolean }) => Promise<void>;
}

const VOICES = [
  { id: 'Kore', label: 'Kore — Clear Studio Narrator' },
  { id: 'Puck', label: 'Puck — Bright & Energetic' },
  { id: 'Charon', label: 'Charon — Deep Documentary' },
  { id: 'Fenrir', label: 'Fenrir — Crisp Warm Baritone' },
  { id: 'Zephyr', label: 'Zephyr — Calm Editorial' },
];

const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Japanese'];

export const AudioStudioModal: React.FC<AudioStudioModalProps> = ({
  open,
  geminiConfigured,
  onClose,
  onAddAudioBlobToTimeline,
}) => {
  const [tab, setTab] = useState<'record' | 'tts'>('record');

  // Voice Recording State
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused' | 'recorded'>('idle');
  const [recSeconds, setRecSeconds] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const analyserRafRef = useRef<number | null>(null);

  // AI Voice-Over (TTS) State
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState('Kore');
  const [ttsLanguage, setTtsLanguage] = useState('English');
  const [ttsStyle, setTtsStyle] = useState('Clear, expressive documentary voice-over');
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [ttsBlob, setTtsBlob] = useState<Blob | null>(null);
  const [ttsUrl, setTtsUrl] = useState<string | null>(null);
  const [addingBusy, setAddingBusy] = useState(false);

  useEffect(() => {
    return () => {
      stopStreams();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      if (ttsUrl) URL.revokeObjectURL(ttsUrl);
    };
  }, []);

  if (!open) return null;

  function stopStreams() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (analyserRafRef.current) cancelAnimationFrame(analyserRafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  const startRecording = async () => {
    setRecError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];

      // Input level meter
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const tickMeter = () => {
        if (!streamRef.current) {
          audioCtx.close().catch(() => {});
          return;
        }
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
        analyserRafRef.current = requestAnimationFrame(tickMeter);
      };
      tickMeter();

      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      mediaRecorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mime });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        setRecState('recorded');
        setMicLevel(0);
        stopStreams();
      };

      setRecSeconds(0);
      rec.start(200);
      setRecState('recording');
      timerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setRecError(
        err instanceof Error
          ? `Microphone permission denied or unavailable: ${err.message}`
          : 'Unable to access microphone.'
      );
    }
  };

  const pauseOrResumeRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (recState === 'recording' && typeof rec.pause === 'function') {
      rec.pause();
      if (timerRef.current) window.clearInterval(timerRef.current);
      setRecState('paused');
    } else if (recState === 'paused' && typeof rec.resume === 'function') {
      rec.resume();
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
      setRecState('recording');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
  };

  const generateAiVoice = async () => {
    setTtsError(null);
    if (!ttsText.trim()) {
      setTtsError('Enter narration script text before generating.');
      return;
    }
    setTtsLoading(true);
    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: ttsText,
          voiceName: ttsVoice,
          language: ttsLanguage,
          style: ttsStyle,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Voice-over generation failed.');
      }

      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      if (ttsUrl) URL.revokeObjectURL(ttsUrl);
      setTtsBlob(blob);
      setTtsUrl(URL.createObjectURL(blob));
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'TTS request failed.');
    } finally {
      setTtsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#12161F] border border-[#242B38] rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2430]">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-white font-[var(--font-display)]">
              Audio &amp; Voice Studio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Record live microphone narration or generate Gemini AI voice-over directly onto audio tracks
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Audio Studio"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1C222F]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0E14] rounded-xl border border-[#1E2430]">
            <button
              type="button"
              onClick={() => setTab('record')}
              className={`inline-flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                tab === 'record' ? 'bg-[#1F2736] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Mic className="w-4 h-4 text-sky-400" />
              Voice Recording
            </button>
            <button
              type="button"
              onClick={() => setTab('tts')}
              className={`inline-flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                tab === 'tts' ? 'bg-[#1F2736] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4 text-sky-400" />
              AI Voice-Over (TTS)
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'record' ? (
            <div className="space-y-4">
              {recError && (
                <div className="p-3 rounded-xl bg-[#0D1624] border border-slate-500/50 text-xs text-slate-200">
                  {recError}
                </div>
              )}

              <div className="p-6 rounded-2xl bg-[#080A0F] border border-[#1E2634] flex flex-col items-center space-y-4">
                <div className="text-3xl font-mono font-semibold text-white tabular-nums">
                  {formatTimecode(recSeconds)}
                </div>

                {/* Live input meter */}
                <div className="w-full max-w-xs h-2 bg-[#141A26] rounded-full overflow-hidden">
                  <div
                    style={{ width: `${micLevel}%` }}
                    className="h-full bg-sky-400 transition-all duration-75"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  {recState === 'idle' && (
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-sm font-semibold min-h-[44px]"
                    >
                      <Mic className="w-4 h-4" />
                      Start Recording
                    </button>
                  )}

                  {(recState === 'recording' || recState === 'paused') && (
                    <>
                      <button
                        type="button"
                        onClick={pauseOrResumeRecording}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2534] hover:bg-[#283145] text-white text-xs font-medium min-h-[44px]"
                      >
                        {recState === 'recording' ? (
                          <>
                            <Pause className="w-4 h-4" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            Resume
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={stopRecording}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#334155] border border-sky-400/50 text-white text-xs font-semibold min-h-[44px]"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        Stop
                      </button>
                    </>
                  )}

                  {recState === 'recorded' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecordedBlob(null);
                        setRecState('idle');
                        setRecSeconds(0);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2534] hover:bg-[#283145] text-slate-200 text-xs font-medium min-h-[44px]"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Re-record
                    </button>
                  )}
                </div>
              </div>

              {recState === 'recorded' && recordedUrl && recordedBlob && (
                <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="font-medium">Recording Preview</span>
                    <span className="font-mono text-slate-400 tabular-nums">{recSeconds}s</span>
                  </div>
                  <audio src={recordedUrl} controls className="w-full" />
                  <button
                    type="button"
                    disabled={addingBusy}
                    onClick={async () => {
                      setAddingBusy(true);
                      try {
                        await onAddAudioBlobToTimeline(
                          recordedBlob,
                          `Voice-Recording-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.webm`,
                          { isVoiceRecording: true }
                        );
                        onClose();
                      } finally {
                        setAddingBusy(false);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#091018] text-xs font-semibold min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" />
                    {addingBusy ? 'Adding to Timeline...' : 'Add Recording to Timeline'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {!geminiConfigured && (
                <div className="p-3 rounded-xl bg-[#0B1626] border border-sky-500/40 text-xs text-sky-200 leading-relaxed">
                  Gemini API key is not set in server environment secrets. Add <code>GEMINI_API_KEY</code> in Settings &gt; Secrets to enable live Gemini Text-to-Speech generation.
                </div>
              )}

              {ttsError && (
                <div className="p-3 rounded-xl bg-[#0D1624] border border-slate-500/50 text-xs text-slate-200">
                  {ttsError}
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Narration Script</span>
                <textarea
                  rows={4}
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  placeholder="Write your narration, voice-over, or dialogue script..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0D1017] border border-[#252D3B] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Voice Profile</span>
                  <select
                    value={ttsVoice}
                    onChange={(e) => setTtsVoice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0D1017] border border-[#252D3B] text-xs text-white"
                  >
                    {VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Language</span>
                  <select
                    value={ttsLanguage}
                    onChange={(e) => setTtsLanguage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0D1017] border border-[#252D3B] text-xs text-white"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Delivery Style Direction</span>
                <input
                  value={ttsStyle}
                  onChange={(e) => setTtsStyle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1017] border border-[#252D3B] text-xs text-white focus:outline-none focus:border-sky-400"
                />
              </label>

              <button
                type="button"
                disabled={ttsLoading}
                onClick={() => void generateAiVoice()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#091018] text-xs font-semibold min-h-[44px]"
              >
                <Volume2 className="w-4 h-4" />
                {ttsLoading ? 'Synthesizing 24kHz WAV...' : 'Generate AI Voice-Over'}
              </button>

              {ttsUrl && ttsBlob && (
                <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-3">
                  <div className="text-xs font-medium text-slate-200">
                    Generated Voice-Over Preview ({ttsVoice})
                  </div>
                  <audio src={ttsUrl} controls className="w-full" />
                  <button
                    type="button"
                    disabled={addingBusy}
                    onClick={async () => {
                      setAddingBusy(true);
                      try {
                        await onAddAudioBlobToTimeline(
                          ttsBlob,
                          `AI-Voice-${ttsVoice}-${Date.now().toString().slice(-4)}.wav`,
                          { isAiVoiceOver: true }
                        );
                        onClose();
                      } finally {
                        setAddingBusy(false);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" />
                    {addingBusy ? 'Adding to Timeline...' : 'Add Voice-Over to Timeline'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
