import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Eraser,
  Pause,
  Play,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  TTS_ACCENTS,
  TTS_LANGUAGES,
  TTS_VOICES,
  TTS_VOICE_CATEGORIES,
  TtsVoiceOption,
  VoiceCategoryId,
} from '../../data/audioCatalog';

const MAX_SCRIPT_CHARS = 2500;
const SAMPLE_SCRIPT =
  'In every great edit, sound shapes how the audience feels long before they notice the cut.';

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const AudioTextToSpeechView: React.FC = () => {
  const [script, setScript] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<VoiceCategoryId>('male-voices');
  const [voiceSearch, setVoiceSearch] = useState('');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(TTS_VOICES[0].id);

  // Additional voice settings
  const [language, setLanguage] = useState<string>(TTS_VOICES[0].language);
  const [accent, setAccent] = useState<string>(TTS_VOICES[0].accent);
  const [speed, setSpeed] = useState<number>(1);
  const [pitch, setPitch] = useState<number>(0);
  const [style, setStyle] = useState<string>(TTS_VOICES[0].styles[0]);

  // Sample voice preview UI state
  const [samplePlayingId, setSamplePlayingId] = useState<string | null>(null);

  // Generated voiceover demonstration player state
  const [generatedTake, setGeneratedTake] = useState<{
    voiceName: string;
    categoryTitle: string;
    language: string;
    accent: string;
    style: string;
    speed: number;
    pitch: number;
    durationSec: number;
    charCount: number;
  } | null>(null);
  const [playerPlaying, setPlayerPlaying] = useState(false);
  const [playerElapsed, setPlayerElapsed] = useState(0);
  const [addedToTimelineDemo, setAddedToTimelineDemo] = useState(false);

  const selectedVoice = useMemo(
    () => TTS_VOICES.find((v) => v.id === selectedVoiceId) ?? TTS_VOICES[0],
    [selectedVoiceId]
  );

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    if (!q) {
      return TTS_VOICES.filter((v) => v.categoryId === activeCategoryId);
    }
    return TTS_VOICES.filter((v) => {
      const catTitle =
        TTS_VOICE_CATEGORIES.find((c) => c.id === v.categoryId)?.title.toLowerCase() ?? '';
      return (
        v.name.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.language.toLowerCase().includes(q) ||
        v.accent.toLowerCase().includes(q) ||
        catTitle.includes(q)
      );
    });
  }, [activeCategoryId, voiceSearch]);

  // Auto-stop sample preview after brief demonstration window
  useEffect(() => {
    if (!samplePlayingId) return;
    const timer = window.setTimeout(() => {
      setSamplePlayingId(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [samplePlayingId]);

  // Generated voiceover demo playback timer
  useEffect(() => {
    if (!playerPlaying || !generatedTake) return;
    const interval = window.setInterval(() => {
      setPlayerElapsed((prev) => {
        if (prev + 1 >= generatedTake.durationSec) {
          setPlayerPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [playerPlaying, generatedTake]);

  const handleSelectVoice = (voice: TtsVoiceOption) => {
    setSelectedVoiceId(voice.id);
    setLanguage(voice.language);
    setAccent(voice.accent);
    setStyle(voice.styles[0]);
  };

  const handleGenerateVoiceover = () => {
    const trimmed = script.trim();
    if (!trimmed) return;
    const wordCount = Math.max(1, trimmed.split(/\s+/).length);
    const estDuration = Math.max(3, Math.round((wordCount / 2.4) / Math.max(0.5, speed)));
    const catTitle =
      TTS_VOICE_CATEGORIES.find((c) => c.id === selectedVoice.categoryId)?.title ?? '';

    setGeneratedTake({
      voiceName: selectedVoice.name,
      categoryTitle: catTitle,
      language,
      accent,
      style,
      speed,
      pitch,
      durationSec: estDuration,
      charCount: trimmed.length,
    });
    setPlayerElapsed(0);
    setPlayerPlaying(false);
    setAddedToTimelineDemo(false);
  };

  return (
    <div className="space-y-3">
      {/* 1. Script Input */}
      <div className="rounded-lg bg-[#0B1018] border border-[#172030] p-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="tts-script-input"
            className="text-[11px] font-semibold uppercase tracking-wider text-slate-300"
          >
            Script Input
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScript(SAMPLE_SCRIPT)}
              className="text-[10px] text-[#7DD3FC] hover:text-white transition-colors"
            >
              Sample Script
            </button>
            <button
              type="button"
              disabled={!script.length}
              onClick={() => setScript('')}
              className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-white disabled:opacity-40 transition-colors"
            >
              <Eraser className="w-3 h-3" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          id="tts-script-input"
          rows={4}
          maxLength={MAX_SCRIPT_CHARS}
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder="Write or paste your narration script here..."
          className="w-full px-2.5 py-2 rounded bg-[#06090F] border border-[#1A2434] text-xs text-white placeholder-slate-500 resize-y min-h-[76px] focus:outline-none focus:border-[#38BDF8]"
        />

        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span>{script.length} / {MAX_SCRIPT_CHARS} characters</span>
          <span>
            {script.trim()
              ? `~${Math.max(1, Math.round(script.trim().split(/\s+/).length / (2.4 * speed)))}s estimated`
              : '0s'}
          </span>
        </div>
      </div>

      {/* 2. Voice Categories (23 Distinct Categories) & Search */}
      <div className="rounded-lg bg-[#0B1018] border border-[#172030] p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
            Voice Categories
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            {TTS_VOICE_CATEGORIES.length} categories · {TTS_VOICES.length} voices
          </span>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            value={voiceSearch}
            onChange={(e) => setVoiceSearch(e.target.value)}
            placeholder="Search voices, styles, languages, or accents..."
            className="w-full pl-8 pr-3 py-1.5 rounded bg-[#06090F] border border-[#192232] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        {!voiceSearch.trim() && (
          <div className="grid grid-cols-2 gap-1 max-h-36 overflow-y-auto pr-0.5">
            {TTS_VOICE_CATEGORIES.map((cat) => {
              const isActive = activeCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`px-2 py-1.5 rounded text-left text-[11px] truncate border transition-colors ${
                    isActive
                      ? 'bg-[#122035] border-[#38BDF8] text-[#BAE6FD] font-semibold'
                      : 'bg-[#070B12] hover:bg-[#0F1624] border-[#161F2E] text-slate-300'
                  }`}
                  title={cat.title}
                >
                  {cat.title}
                </button>
              );
            })}
          </div>
        )}

        {/* 3. Individual Voice Options */}
        <div className="pt-1 border-t border-[#151D2B] space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-300">
              {voiceSearch.trim()
                ? `Matching Voices (${filteredVoices.length})`
                : TTS_VOICE_CATEGORIES.find((c) => c.id === activeCategoryId)?.title}
            </span>
            <span className="text-[10px] text-[#7DD3FC] truncate max-w-[160px]">
              Selected: {selectedVoice.name}
            </span>
          </div>

          {filteredVoices.length === 0 ? (
            <p className="py-3 text-center text-xs text-slate-400">
              No voices match &ldquo;{voiceSearch.trim()}&rdquo;.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
              {filteredVoices.map((voice) => {
                const isSelected = selectedVoice.id === voice.id;
                const isSampling = samplePlayingId === voice.id;
                return (
                  <div
                    key={voice.id}
                    onClick={() => handleSelectVoice(voice)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectVoice(voice);
                      }
                    }}
                    className={`rounded-md border p-2 cursor-pointer transition-colors space-y-1 ${
                      isSelected
                        ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/40'
                        : 'bg-[#070B12] hover:bg-[#0D1420] border-[#182130]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-white truncate">
                            {voice.name}
                          </span>
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                          {voice.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSamplePlayingId((prev) =>
                            prev === voice.id ? null : voice.id
                          );
                        }}
                        title={isSampling ? 'Stop voice sample' : 'Preview voice sample'}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-medium shrink-0 transition-colors ${
                          isSampling
                            ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                            : 'bg-[#0E1522] hover:bg-[#162135] border-[#212E44] text-slate-200'
                        }`}
                      >
                        {isSampling ? (
                          <>
                            <Pause className="w-2.5 h-2.5" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-2.5 h-2.5 text-[#38BDF8]" />
                            <span>Sample</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span>
                        {voice.language} · {voice.accent}
                      </span>
                      <span>{voice.styles.join(' / ')}</span>
                    </div>

                    {isSampling && (
                      <div className="rounded bg-[#05080E] border border-[#1E324D] px-2 py-1 text-[10px] text-[#BAE6FD]">
                        Sample Preview (Demo): &ldquo;{voice.sampleLine}&rdquo;
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 4. Additional Voice Settings */}
      <div className="rounded-lg bg-[#0B1018] border border-[#172030] p-2.5 space-y-2">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Voice Settings
        </span>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor="tts-lang" className="block text-[10px] text-slate-400">
              Language
            </label>
            <select
              id="tts-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-2 py-1 rounded bg-[#06090F] border border-[#1B2536] text-[11px] text-white focus:outline-none focus:border-[#38BDF8]"
            >
              {TTS_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="tts-accent" className="block text-[10px] text-slate-400">
              Accent
            </label>
            <select
              id="tts-accent"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              className="w-full px-2 py-1 rounded bg-[#06090F] border border-[#1B2536] text-[11px] text-white focus:outline-none focus:border-[#38BDF8]"
            >
              {TTS_ACCENTS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="tts-style" className="block text-[10px] text-slate-400">
            Speaking Style ({selectedVoice.name})
          </label>
          <select
            id="tts-style"
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className="w-full px-2 py-1 rounded bg-[#06090F] border border-[#1B2536] text-[11px] text-white focus:outline-none focus:border-[#38BDF8]"
          >
            {selectedVoice.styles.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-0.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Speaking Speed</span>
              <span className="font-mono text-[#38BDF8] tabular-nums">
                {speed.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Pitch</span>
              <span className="font-mono text-[#38BDF8] tabular-nums">
                {pitch > 0 ? `+${pitch}` : pitch} st
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={pitch}
              onChange={(e) => setPitch(Number(e.target.value))}
              className="w-full studio-slider"
            />
          </div>
        </div>
      </div>

      {/* 5. Generate Voiceover Button & Preview Player */}
      <button
        type="button"
        disabled={!script.trim()}
        onClick={handleGenerateVoiceover}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-md bg-[#1D9BF0] hover:bg-[#38BDF8] disabled:bg-[#131C2B] disabled:text-slate-500 text-[#040810] text-xs font-semibold transition-colors"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>Generate Voiceover</span>
      </button>

      {generatedTake && (
        <div className="rounded-lg bg-[#0D121B] border border-[#1E314A] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {generatedTake.voiceName} · {generatedTake.style}
              </div>
              <div className="text-[10px] font-mono text-slate-400 truncate">
                {generatedTake.language} ({generatedTake.accent}) · {generatedTake.speed.toFixed(2)}× ·{' '}
                {generatedTake.pitch > 0 ? `+${generatedTake.pitch}` : generatedTake.pitch} st
              </div>
            </div>
            <span className="text-[10px] font-mono text-[#7DD3FC] shrink-0">
              {formatDuration(playerElapsed)} / {formatDuration(generatedTake.durationSec)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlayerPlaying((p) => !p)}
              className="w-7 h-7 rounded bg-[#121D2E] hover:bg-[#1B2B44] border border-[#284061] flex items-center justify-center text-[#38BDF8] shrink-0"
              title={playerPlaying ? 'Pause preview' : 'Play preview'}
            >
              {playerPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 ml-0.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(1, generatedTake.durationSec)}
              value={playerElapsed}
              onChange={(e) => setPlayerElapsed(Number(e.target.value))}
              className="flex-1 studio-slider"
            />
          </div>

          <button
            type="button"
            onClick={() => setAddedToTimelineDemo(true)}
            className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded text-xs font-semibold transition-colors ${
              addedToTimelineDemo
                ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-300'
                : 'bg-[#121D2E] hover:bg-[#1D9BF0] hover:text-[#040810] border border-[#253B59] text-[#7DD3FC]'
            }`}
          >
            {addedToTimelineDemo ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Voiceover Queued (Demo State)</span>
              </>
            ) : (
              <span>Add Voiceover to Timeline</span>
            )}
          </button>

          <p className="text-[10px] text-slate-400">
            Frontend demonstration player — AI speech synthesis engine is not connected yet.
          </p>
        </div>
      )}
    </div>
  );
};
