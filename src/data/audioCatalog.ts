export type AudioToolId =
  | 'import-music'
  | 'extract-video'
  | 'voice-recording'
  | 'text-to-speech';

export interface AudioMainTool {
  id: AudioToolId;
  name: string;
  description: string;
}

export const AUDIO_MAIN_TOOLS: AudioMainTool[] = [
  {
    id: 'import-music',
    name: 'Import Music',
    description: 'Import audio from your device or browse built-in tracks.',
  },
  {
    id: 'extract-video',
    name: 'Extract from Video',
    description: 'Separate an audio track from an imported video clip.',
  },
  {
    id: 'voice-recording',
    name: 'Voice Recording',
    description: 'Capture narration with microphone and waveform controls.',
  },
  {
    id: 'text-to-speech',
    name: 'Text to Speech',
    description: 'Convert written scripts into multi-style voice narration.',
  },
];

export type MusicCategory =
  | 'Cinematic'
  | 'Ambient'
  | 'Dramatic'
  | 'Upbeat'
  | 'Electronic'
  | 'Relaxing'
  | 'Background';

export const MUSIC_CATEGORIES: MusicCategory[] = [
  'Cinematic',
  'Ambient',
  'Dramatic',
  'Upbeat',
  'Electronic',
  'Relaxing',
  'Background',
];

export interface BuiltInMusicTrack {
  id: string;
  title: string;
  category: MusicCategory;
  durationSec: number;
  durationLabel: string;
  tempoLabel: string;
}

export const BUILT_IN_MUSIC_TRACKS: BuiltInMusicTrack[] = [
  { id: 'mus-cin-1', title: 'Horizon Overture', category: 'Cinematic', durationSec: 154, durationLabel: '02:34', tempoLabel: '86 BPM' },
  { id: 'mus-cin-2', title: 'Northern Ridge Strings', category: 'Cinematic', durationSec: 138, durationLabel: '02:18', tempoLabel: '92 BPM' },
  { id: 'mus-amb-1', title: 'Glass Mist Drift', category: 'Ambient', durationSec: 185, durationLabel: '03:05', tempoLabel: '68 BPM' },
  { id: 'mus-amb-2', title: 'Subtle Observatory', category: 'Ambient', durationSec: 162, durationLabel: '02:42', tempoLabel: '72 BPM' },
  { id: 'mus-drm-1', title: 'Iron Verdict Pulse', category: 'Dramatic', durationSec: 129, durationLabel: '02:09', tempoLabel: '110 BPM' },
  { id: 'mus-drm-2', title: 'Fracture Tension', category: 'Dramatic', durationSec: 116, durationLabel: '01:56', tempoLabel: '118 BPM' },
  { id: 'mus-upb-1', title: 'Bright Avenue Bounce', category: 'Upbeat', durationSec: 112, durationLabel: '01:52', tempoLabel: '122 BPM' },
  { id: 'mus-upb-2', title: 'Sunlit Groove', category: 'Upbeat', durationSec: 124, durationLabel: '02:04', tempoLabel: '126 BPM' },
  { id: 'mus-elc-1', title: 'Neon Telemetry', category: 'Electronic', durationSec: 141, durationLabel: '02:21', tempoLabel: '128 BPM' },
  { id: 'mus-elc-2', title: 'Cobalt Synth Drive', category: 'Electronic', durationSec: 133, durationLabel: '02:13', tempoLabel: '124 BPM' },
  { id: 'mus-rel-1', title: 'Warm Cedar Rain', category: 'Relaxing', durationSec: 194, durationLabel: '03:14', tempoLabel: '64 BPM' },
  { id: 'mus-rel-2', title: 'Quiet Harbor Piano', category: 'Relaxing', durationSec: 170, durationLabel: '02:50', tempoLabel: '70 BPM' },
  { id: 'mus-bkg-1', title: 'Clean Studio Underscore', category: 'Background', durationSec: 148, durationLabel: '02:28', tempoLabel: '98 BPM' },
  { id: 'mus-bkg-2', title: 'Minimal Tech Bed', category: 'Background', durationSec: 136, durationLabel: '02:16', tempoLabel: '104 BPM' },
];

export type VoiceCategoryId =
  | 'male-voices'
  | 'female-voices'
  | 'deep-voices'
  | 'soft-voices'
  | 'warm-voices'
  | 'calm-voices'
  | 'energetic-voices'
  | 'expressive-voices'
  | 'cinematic-narrators'
  | 'documentary-narrators'
  | 'commercial-voices'
  | 'advertising-voices'
  | 'news-presenters'
  | 'storytelling-voices'
  | 'audiobook-narrators'
  | 'corporate-voices'
  | 'conversational-voices'
  | 'podcast-hosts'
  | 'character-voices'
  | 'childrens-narration'
  | 'sports-commentators'
  | 'dramatic-voices'
  | 'professional-announcers';

export interface TtsVoiceCategory {
  id: VoiceCategoryId;
  title: string;
}

export interface TtsVoiceOption {
  id: string;
  categoryId: VoiceCategoryId;
  name: string;
  description: string;
  language: string;
  accent: string;
  styles: string[];
  sampleLine: string;
}

export const TTS_LANGUAGES: string[] = [
  'English (US)',
  'English (UK)',
  'English (AU)',
  'English (CA)',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Japanese',
];

export const TTS_ACCENTS: string[] = [
  'American Neutral',
  'British RP',
  'Mid-Atlantic',
  'Australian',
  'Canadian',
  'Scottish',
  'Irish',
  'Castilian',
  'Parisian',
  'Studio Neutral',
];

export const TTS_VOICE_CATEGORIES: TtsVoiceCategory[] = [
  { id: 'male-voices', title: 'Male Voices' },
  { id: 'female-voices', title: 'Female Voices' },
  { id: 'deep-voices', title: 'Deep Voices' },
  { id: 'soft-voices', title: 'Soft Voices' },
  { id: 'warm-voices', title: 'Warm Voices' },
  { id: 'calm-voices', title: 'Calm Voices' },
  { id: 'energetic-voices', title: 'Energetic Voices' },
  { id: 'expressive-voices', title: 'Expressive Voices' },
  { id: 'cinematic-narrators', title: 'Cinematic Narrators' },
  { id: 'documentary-narrators', title: 'Documentary Narrators' },
  { id: 'commercial-voices', title: 'Commercial Voices' },
  { id: 'advertising-voices', title: 'Advertising Voices' },
  { id: 'news-presenters', title: 'News Presenters' },
  { id: 'storytelling-voices', title: 'Storytelling Voices' },
  { id: 'audiobook-narrators', title: 'Audiobook Narrators' },
  { id: 'corporate-voices', title: 'Corporate Voices' },
  { id: 'conversational-voices', title: 'Conversational Voices' },
  { id: 'podcast-hosts', title: 'Podcast Hosts' },
  { id: 'character-voices', title: 'Character Voices' },
  { id: 'childrens-narration', title: "Children's Narration" },
  { id: 'sports-commentators', title: 'Sports Commentators' },
  { id: 'dramatic-voices', title: 'Dramatic Voices' },
  { id: 'professional-announcers', title: 'Professional Announcers' },
];

export const TTS_VOICES: TtsVoiceOption[] = [
  // Male Voices
  { id: 'v-male-1', categoryId: 'male-voices', name: 'Daniel Mercer', description: 'Balanced mid-baritone with clean studio articulation.', language: 'English (US)', accent: 'American Neutral', styles: ['Neutral', 'Clear', 'Direct'], sampleLine: 'Precision starts with every frame you cut.' },
  { id: 'v-male-2', categoryId: 'male-voices', name: 'Oliver Grant', description: 'Crisp British tenor suited for modern explainers.', language: 'English (UK)', accent: 'British RP', styles: ['Neutral', 'Polished', 'Articulate'], sampleLine: 'Let us walk through the visual sequence step by step.' },
  { id: 'v-male-3', categoryId: 'male-voices', name: 'Mateo Alvarez', description: 'Natural bilingual male delivery with rhythmic phrasing.', language: 'Spanish', accent: 'Castilian', styles: ['Natural', 'Warm', 'Confident'], sampleLine: 'Cada toma cobra vida con el ritmo adecuado.' },

  // Female Voices
  { id: 'v-fem-1', categoryId: 'female-voices', name: 'Claire Bennett', description: 'Clear alto presence with effortless studio clarity.', language: 'English (US)', accent: 'American Neutral', styles: ['Neutral', 'Bright', 'Informative'], sampleLine: 'Discover a cleaner way to shape your next edit.' },
  { id: 'v-fem-2', categoryId: 'female-voices', name: 'Hannah Gallagher', description: 'Poised Dublin cadence with crisp consonant detail.', language: 'English (UK)', accent: 'Irish', styles: ['Friendly', 'Clear', 'Steady'], sampleLine: 'Every scene holds a subtle story waiting to surface.' },
  { id: 'v-fem-3', categoryId: 'female-voices', name: 'Camille Laurent', description: 'Silky soprano diction tailored for global lifestyle edits.', language: 'French', accent: 'Parisian', styles: ['Poised', 'Refined', 'Light'], sampleLine: 'Une lumière douce transforme immédiatement le plan.' },

  // Deep Voices
  { id: 'v-deep-1', categoryId: 'deep-voices', name: 'Gideon Stone', description: 'Low-register bass resonance built for high-impact openers.', language: 'English (US)', accent: 'American Neutral', styles: ['Authoritative', 'Low', 'Measured'], sampleLine: 'Beyond the horizon lies an uncharted frontier.' },
  { id: 'v-deep-2', categoryId: 'deep-voices', name: 'Callum MacLeod', description: 'Gravel-edged Highland baritone with rich low harmonics.', language: 'English (UK)', accent: 'Scottish', styles: ['Commanding', 'Stoic', 'Grounded'], sampleLine: 'Built to endure storms that never make the headlines.' },
  { id: 'v-deep-3', categoryId: 'deep-voices', name: 'Victor Kaine', description: 'Heavy chest-voice timbre with deliberate pacing.', language: 'English (US)', accent: 'Mid-Atlantic', styles: ['Intense', 'Focused', 'Deep'], sampleLine: 'One decision changes the entire timeline.' },

  // Soft Voices
  { id: 'v-soft-1', categoryId: 'soft-voices', name: 'Lila Chen', description: 'Whisper-light breathy tone ideal for gentle reflection.', language: 'English (US)', accent: 'American Neutral', styles: ['Gentle', 'Intimate', 'Airy'], sampleLine: 'Slow down and notice the quiet movement between frames.' },
  { id: 'v-soft-2', categoryId: 'soft-voices', name: 'Nora Lindqvist', description: 'Delicate, close-mic voice with minimal sibilance.', language: 'English (UK)', accent: 'Studio Neutral', styles: ['Soft', 'Soothing', 'Tender'], sampleLine: 'Soft morning light settles across the studio.' },
  { id: 'v-soft-3', categoryId: 'soft-voices', name: 'Aoi Takahashi', description: 'Featherlight melodic delivery with calm breath spacing.', language: 'Japanese', accent: 'Studio Neutral', styles: ['Quiet', 'Poetic', 'Serene'], sampleLine: '静かな瞬間が映像に深みを与えます。' },

  // Warm Voices
  { id: 'v-warm-1', categoryId: 'warm-voices', name: 'Samira Patel', description: 'Rich golden midrange that feels welcoming and personal.', language: 'English (UK)', accent: 'British RP', styles: ['Warm', 'Welcoming', 'Heartfelt'], sampleLine: 'Welcome back to a space crafted for your creativity.' },
  { id: 'v-warm-2', categoryId: 'warm-voices', name: 'Noah Sinclair', description: 'Mellow acoustic timbre with reassuring inflection.', language: 'English (CA)', accent: 'Canadian', styles: ['Reassuring', 'Friendly', 'Natural'], sampleLine: 'Gather the moments that mattered most this season.' },
  { id: 'v-warm-3', categoryId: 'warm-voices', name: 'Elena Morales', description: 'Velvety empathetic tone for human-interest reels.', language: 'English (US)', accent: 'American Neutral', styles: ['Empathetic', 'Sincere', 'Warm'], sampleLine: 'Behind every craft is a lifetime of quiet dedication.' },

  // Calm Voices
  { id: 'v-calm-1', categoryId: 'calm-voices', name: 'Julian Reid', description: 'Even, unhurried cadence suited for mindfulness guides.', language: 'English (US)', accent: 'American Neutral', styles: ['Meditative', 'Even', 'Calm'], sampleLine: 'Breathe in steadily as the frame fades to stillness.' },
  { id: 'v-calm-2', categoryId: 'calm-voices', name: 'Maya Brooks', description: 'Serene low-variance tone for wellness and tutorials.', language: 'English (AU)', accent: 'Australian', styles: ['Relaxed', 'Composed', 'Gentle'], sampleLine: 'Let each transition flow without rushing the pace.' },
  { id: 'v-calm-3', categoryId: 'calm-voices', name: 'Lukas Weber', description: 'Controlled, grounded voice with calm pacing.', language: 'German', accent: 'Studio Neutral', styles: ['Steady', 'Balanced', 'Quiet'], sampleLine: 'Ruhe und Klarheit prägen jede Einstellung.' },

  // Energetic Voices
  { id: 'v-eng-1', categoryId: 'energetic-voices', name: 'Zane Cooper', description: 'High-momentum upbeat delivery for fast-cut montages.', language: 'English (US)', accent: 'American Neutral', styles: ['Hype', 'Fast', 'Punchy'], sampleLine: 'Turn up the tempo and jump straight into the action!' },
  { id: 'v-eng-2', categoryId: 'energetic-voices', name: 'Chloe Hart', description: 'Sparkling, animated vocal lift for social launches.', language: 'English (AU)', accent: 'Australian', styles: ['Vibrant', 'Upbeat', 'Playful'], sampleLine: 'Ready to see what happens when you push speed to two-x?' },
  { id: 'v-eng-3', categoryId: 'energetic-voices', name: 'Devon Brooks', description: 'Dynamic forward-leaning cadence with crisp energy.', language: 'English (US)', accent: 'American Neutral', styles: ['Driven', 'Lively', 'Bold'], sampleLine: 'Three, two, one—let us bring this sequence alive!' },

  // Expressive Voices
  { id: 'v-exp-1', categoryId: 'expressive-voices', name: 'Aria Montgomery', description: 'Wide pitch dynamics capturing subtle emotional turns.', language: 'English (US)', accent: 'American Neutral', styles: ['Expressive', 'Emotional', 'Lyrical'], sampleLine: 'We never expected the quietest shot to say the most.' },
  { id: 'v-exp-2', categoryId: 'expressive-voices', name: 'Sebastian Cole', description: 'Theatrical range shifting smoothly from awe to intrigue.', language: 'English (UK)', accent: 'British RP', styles: ['Vivid', 'Nuanced', 'Dynamic'], sampleLine: 'Wait—did you catch what flickered across the lens?' },
  { id: 'v-exp-3', categoryId: 'expressive-voices', name: 'Isabella Rossi', description: 'Passionate melodic cadence with rich vocal color.', language: 'English (US)', accent: 'Mid-Atlantic', styles: ['Passionate', 'Spirited', 'Warm'], sampleLine: 'Color, motion, and sound finally meet in harmony.' },

  // Cinematic Narrators
  { id: 'v-cin-1', categoryId: 'cinematic-narrators', name: 'Morgan Sterling', description: 'Widescreen theatrical voice built for film trailers.', language: 'English (US)', accent: 'Mid-Atlantic', styles: ['Trailer', 'Epic', 'Solemn'], sampleLine: 'In a world shaped by memory, one frame holds the truth.' },
  { id: 'v-cin-2', categoryId: 'cinematic-narrators', name: 'Alistair Vance', description: 'Commanding dramatic baritone with theatrical gravitas.', language: 'English (UK)', accent: 'British RP', styles: ['Grand', 'Reverent', 'Cinematic'], sampleLine: 'Every empire leaves behind echoes written in light.' },
  { id: 'v-cin-3', categoryId: 'cinematic-narrators', name: 'Sienna Thorne', description: 'Haunting contralto narration for prestige drama teasers.', language: 'English (US)', accent: 'American Neutral', styles: ['Atmospheric', 'Poised', 'Tense'], sampleLine: 'Nothing stays hidden once the reel begins to turn.' },

  // Documentary Narrators
  { id: 'v-doc-1', categoryId: 'documentary-narrators', name: 'Arthur Pendelton', description: 'Observational, trustworthy voice for nature and history.', language: 'English (UK)', accent: 'British RP', styles: ['Observational', 'Curated', 'Reflective'], sampleLine: 'High above the timberline, the season turns overnight.' },
  { id: 'v-doc-2', categoryId: 'documentary-narrators', name: 'Rachel Donovan', description: 'Investigative, measured tone with journalistic poise.', language: 'English (US)', accent: 'American Neutral', styles: ['Investigative', 'Clear', 'Neutral'], sampleLine: 'Archive footage from nineteen-eighty reveals a different story.' },
  { id: 'v-doc-3', categoryId: 'documentary-narrators', name: 'Henrik Solberg', description: 'Clean international cadence for science and expedition films.', language: 'English (CA)', accent: 'Studio Neutral', styles: ['Analytical', 'Steady', 'Thoughtful'], sampleLine: 'Beneath the ice shelf lies an ecosystem untouched for centuries.' },

  // Commercial Voices
  { id: 'v-com-1', categoryId: 'commercial-voices', name: 'Taylor Rhodes', description: 'Modern lifestyle announcer balancing polish and warmth.', language: 'English (US)', accent: 'American Neutral', styles: ['Friendly', 'Polished', 'Retail'], sampleLine: 'Designed for creators who refuse to compromise on detail.' },
  { id: 'v-com-2', categoryId: 'commercial-voices', name: 'Liam Kensington', description: 'Sleek luxury brand voice with restrained confidence.', language: 'English (UK)', accent: 'British RP', styles: ['Luxury', 'Smooth', 'Refined'], sampleLine: 'Crafted from aerospace aluminum for silent precision.' },
  { id: 'v-com-3', categoryId: 'commercial-voices', name: 'Brooke Dawson', description: 'Crisp relatable commercial read with natural smile.', language: 'English (CA)', accent: 'Canadian', styles: ['Upbeat', 'Relatable', 'Clean'], sampleLine: 'Edit faster, grade smarter, and publish straight from studio.' },

  // Advertising Voices
  { id: 'v-adv-1', categoryId: 'advertising-voices', name: 'Chase Maddox', description: 'Punchy promo read engineered to cut through busy mixes.', language: 'English (US)', accent: 'American Neutral', styles: ['Promo', 'Urgent', 'Bold'], sampleLine: 'Upgrade your workflow today—only in the latest release.' },
  { id: 'v-adv-2', categoryId: 'advertising-voices', name: 'Kendra Hollis', description: 'High-clarity campaign voice with rhythmic hook emphasis.', language: 'English (US)', accent: 'American Neutral', styles: ['Bright', 'Persuasive', 'Crisp'], sampleLine: 'Make every second count with studio-grade color tools.' },
  { id: 'v-adv-3', categoryId: 'advertising-voices', name: 'Rafael Costa', description: 'Vibrant international ad voice for product launches.', language: 'Portuguese', accent: 'Studio Neutral', styles: ['Energetic', 'Modern', 'Confident'], sampleLine: 'Apresentamos uma nova forma de criar sem limites.' },

  // News Presenters
  { id: 'v-news-1', categoryId: 'news-presenters', name: 'Katherine Shaw', description: 'Authoritative broadcast anchor cadence with crisp pacing.', language: 'English (US)', accent: 'American Neutral', styles: ['Broadcast', 'Formal', 'Urgent'], sampleLine: 'Breaking developments tonight from the global summit.' },
  { id: 'v-news-2', categoryId: 'news-presenters', name: 'Martin Whitaker', description: 'Classic evening bulletin delivery with measured emphasis.', language: 'English (UK)', accent: 'British RP', styles: ['Bulletin', 'Objective', 'Steady'], sampleLine: 'Here is our full report on this week’s technology shift.' },
  { id: 'v-news-3', categoryId: 'news-presenters', name: 'Priya Nair', description: 'Sharp live-desk presenter with clear statistical phrasing.', language: 'English (US)', accent: 'Studio Neutral', styles: ['Live Desk', 'Analytical', 'Crisp'], sampleLine: 'New quarterly figures show rapid adoption across independent studios.' },

  // Storytelling Voices
  { id: 'v-sty-1', categoryId: 'storytelling-voices', name: 'Owen Fletcher', description: 'Fireside cadence that draws listeners into long narratives.', language: 'English (UK)', accent: 'Irish', styles: ['Intimate', 'Fireside', 'Lyrical'], sampleLine: 'Nobody in the harbor town quite remembered when the lighthouse went dark.' },
  { id: 'v-sty-2', categoryId: 'storytelling-voices', name: 'Clara Morales', description: 'Evocative voice with natural pause sensitivity.', language: 'English (US)', accent: 'American Neutral', styles: ['Folklore', 'Expressive', 'Warm'], sampleLine: 'She opened the brass locket and heard the ocean again.' },
  { id: 'v-sty-3', categoryId: 'storytelling-voices', name: 'Darius Vance', description: 'Rich rhythmic storyteller with dramatic suspense control.', language: 'English (US)', accent: 'Mid-Atlantic', styles: ['Suspense', 'Captivating', 'Deep'], sampleLine: 'Footsteps echoed down the corridor just before midnight.' },

  // Audiobook Narrators
  { id: 'v-aud-1', categoryId: 'audiobook-narrators', name: 'Eleanor Wright', description: 'Sustained, fatigue-free prose voice with clean dialogue shifts.', language: 'English (UK)', accent: 'British RP', styles: ['Prose', 'Literary', 'Measured'], sampleLine: 'Chapter One: The train pulled away beneath a slate-colored sky.' },
  { id: 'v-aud-2', categoryId: 'audiobook-narrators', name: 'Thomas Halvorsen', description: 'Steady baritone suited for thrillers and non-fiction.', language: 'English (US)', accent: 'American Neutral', styles: ['Thriller', 'Focused', 'Neutral'], sampleLine: 'He checked the coordinates twice before closing the ledger.' },
  { id: 'v-aud-3', categoryId: 'audiobook-narrators', name: 'Miriam Delgado', description: 'Nuanced literary narrator balancing warmth and tension.', language: 'English (US)', accent: 'American Neutral', styles: ['Memoir', 'Gentle', 'Reflective'], sampleLine: 'Every summer returned with the same scent of cedar and salt.' },

  // Corporate Voices
  { id: 'v-crp-1', categoryId: 'corporate-voices', name: 'Andrew Wallace', description: 'Clean executive tone built for keynotes and onboarding.', language: 'English (US)', accent: 'American Neutral', styles: ['Executive', 'Professional', 'Clear'], sampleLine: 'Our fourth-quarter roadmap focuses on reliability and speed.' },
  { id: 'v-crp-2', categoryId: 'corporate-voices', name: 'Victoria Hayes', description: 'Confident enterprise narrator for training and product decks.', language: 'English (UK)', accent: 'British RP', styles: ['Briefing', 'Polished', 'Calm'], sampleLine: 'Let us review the core security controls across your workspace.' },
  { id: 'v-crp-3', categoryId: 'corporate-voices', name: 'Kenji Sato', description: 'Structured, articulate voice for technical briefings.', language: 'English (US)', accent: 'Studio Neutral', styles: ['Technical', 'Precise', 'Steady'], sampleLine: 'This architecture scales seamlessly as project complexity grows.' },

  // Conversational Voices
  { id: 'v-cnv-1', categoryId: 'conversational-voices', name: 'Jordan Lee', description: 'Unscripted-sounding everyday voice with natural cadence.', language: 'English (US)', accent: 'American Neutral', styles: ['Casual', 'Friendly', 'Natural'], sampleLine: 'Honestly, once you try this shortcut, you will use it every day.' },
  { id: 'v-cnv-2', categoryId: 'conversational-voices', name: 'Sophie Harper', description: 'Warm, approachable chat style for vlogs and reels.', language: 'English (AU)', accent: 'Australian', styles: ['Vlog', 'Chatty', 'Light'], sampleLine: 'So here is a quick behind-the-scenes look at how we shot this.' },
  { id: 'v-cnv-3', categoryId: 'conversational-voices', name: 'Alex Rivera', description: 'Relaxed peer-to-peer delivery with subtle conversational pauses.', language: 'English (CA)', accent: 'Canadian', styles: ['Down-to-earth', 'Easy', 'Sincere'], sampleLine: 'Let me show you the exact settings that fixed that clip.' },

  // Podcast Hosts
  { id: 'v-pod-1', categoryId: 'podcast-hosts', name: 'Evan Carmichael', description: 'Close-mic host presence ideal for interviews and essays.', language: 'English (US)', accent: 'American Neutral', styles: ['Host', 'Engaging', 'Inquisitive'], sampleLine: 'Welcome back to Studio Notes—today we unpack sound design.' },
  { id: 'v-pod-2', categoryId: 'podcast-hosts', name: 'Tessa Okafor', description: 'Charismatic roundtable voice with crisp timing.', language: 'English (UK)', accent: 'British RP', styles: ['Dynamic', 'Thoughtful', 'Warm'], sampleLine: 'That brings us to the question every creator asks first.' },
  { id: 'v-pod-3', categoryId: 'podcast-hosts', name: 'Gabe Morales', description: 'Laid-back studio host tone for culture and tech shows.', language: 'English (US)', accent: 'American Neutral', styles: ['Relaxed', 'Witty', 'Natural'], sampleLine: 'Stick around—we are testing the timeline workflow right after this.' },

  // Character Voices
  { id: 'v-chr-1', categoryId: 'character-voices', name: 'Professor Barnaby', description: 'Eccentric scholarly rasp with playful theatrical quirks.', language: 'English (UK)', accent: 'British RP', styles: ['Quirky', 'Animated', 'Theatrical'], sampleLine: 'Aha! Look closely at gear number forty-two—pure genius!' },
  { id: 'v-chr-2', categoryId: 'character-voices', name: 'Captain Vex', description: 'Gruff sci-fi commander with metallic grit and urgency.', language: 'English (US)', accent: 'American Neutral', styles: ['Gruff', 'Heroic', 'Command'], sampleLine: 'All stations, hold course through the asteroid belt!' },
  { id: 'v-chr-3', categoryId: 'character-voices', name: 'Pip the Tinker', description: 'Nimble high-spirited sprite tone for animation dialogue.', language: 'English (UK)', accent: 'Irish', styles: ['Mischievous', 'Quick', 'Playful'], sampleLine: 'Wait up! You nearly left the glowing compass behind!' },

  // Children's Narration
  { id: 'v-cld-1', categoryId: 'childrens-narration', name: 'Lucy Meadows', description: 'Gentle storybook read full of wonder and clear phrasing.', language: 'English (UK)', accent: 'British RP', styles: ['Storybook', 'Gentle', 'Cheerful'], sampleLine: 'Once upon a rainy Tuesday, a tiny fox found a silver key.' },
  { id: 'v-cld-2', categoryId: 'childrens-narration', name: 'Benny Park', description: 'Warm encouraging voice tailored for young learners.', language: 'English (US)', accent: 'American Neutral', styles: ['Playful', 'Clear', 'Encouraging'], sampleLine: 'Can you spot all three bright stars hiding in the clouds?' },
  { id: 'v-cld-3', categoryId: 'childrens-narration', name: 'Auntie Clara', description: 'Comforting bedtime cadence with musical vowel warmth.', language: 'English (CA)', accent: 'Canadian', styles: ['Bedtime', 'Soothing', 'Sweet'], sampleLine: 'Soon the little lantern drifted softly over the sleepy meadow.' },

  // Sports Commentators
  { id: 'v-spt-1', categoryId: 'sports-commentators', name: 'Rex Callahan', description: 'High-octane play-by-play voice built for stadium highlights.', language: 'English (US)', accent: 'American Neutral', styles: ['Play-by-Play', 'Explosive', 'Fast'], sampleLine: 'Down the sideline—he breaks free at the final second!' },
  { id: 'v-spt-2', categoryId: 'sports-commentators', name: 'Alistair Keane', description: 'Sharp touchline analyst with rapid match cadence.', language: 'English (UK)', accent: 'Scottish', styles: ['Match Live', 'Passionate', 'Crisp'], sampleLine: 'What a strike from twenty-five yards into the top corner!' },
  { id: 'v-spt-3', categoryId: 'sports-commentators', name: 'Marco Delgado', description: 'Electrifying championship broadcaster for highlight reels.', language: 'English (US)', accent: 'American Neutral', styles: ['Championship', 'Loud', 'Thrilling'], sampleLine: 'Unbelievable finish—history is written right here tonight!' },

  // Dramatic Voices
  { id: 'v-drm-1', categoryId: 'dramatic-voices', name: 'Damian Cross', description: 'Brooding, high-stakes delivery heavy with tension.', language: 'English (US)', accent: 'Mid-Atlantic', styles: ['Brooding', 'Tense', 'Gravitas'], sampleLine: 'When the clock strikes zero, there is no second take.' },
  { id: 'v-drm-2', categoryId: 'dramatic-voices', name: 'Vivienne Locke', description: 'Sharp, emotionally charged voice for intense monologues.', language: 'English (UK)', accent: 'British RP', styles: ['Fierce', 'Tragic', 'Commanding'], sampleLine: 'You asked for the truth—now watch what it costs.' },
  { id: 'v-drm-3', categoryId: 'dramatic-voices', name: 'Gabriel Reyes', description: 'Resonant tragic baritone with slow dramatic pauses.', language: 'English (US)', accent: 'American Neutral', styles: ['Solemn', 'Emotional', 'Deep'], sampleLine: 'Every promise we made still echoes through the empty hall.' },

  // Professional Announcers
  { id: 'v-ann-1', categoryId: 'professional-announcers', name: 'Harrison Wells', description: 'Classic gala and broadcast announcer with velvet clarity.', language: 'English (US)', accent: 'Mid-Atlantic', styles: ['Broadcast', 'Formal', 'Gala'], sampleLine: 'Ladies and gentlemen, please welcome tonight’s keynote presentation.' },
  { id: 'v-ann-2', categoryId: 'professional-announcers', name: 'Diana Sterling', description: 'Crisp venue and awards presenter with commanding diction.', language: 'English (UK)', accent: 'British RP', styles: ['Awards', 'Prestigious', 'Clear'], sampleLine: 'And now, presenting the award for Best Cinematography.' },
  { id: 'v-ann-3', categoryId: 'professional-announcers', name: 'Grant Kowalski', description: 'Polished station-ID and event announcer with steady projection.', language: 'English (CA)', accent: 'Canadian', styles: ['Station ID', 'Event', 'Clean'], sampleLine: 'You are watching Framine Studio Live—crafted for creators.' },
];
