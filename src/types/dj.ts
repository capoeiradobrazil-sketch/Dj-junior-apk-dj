export type DeckId = 'A' | 'B';

export type PadMode = 'hotcue' | 'loop' | 'roll' | 'sampler';

export type FxType = 'echo' | 'reverb' | 'flanger';

export type CrossfaderCurve = 'linear' | 'power' | 'scratch';

export type ViewMode = '2deck' | 'deckA' | 'deckB' | 'library';

export interface HotCue {
  index: number; // 0..7
  time: number; // seconds
  color: string;
  label: string;
}

export interface WaveformBucket {
  low: number;  // 0..1 bass energy
  mid: number;  // 0..1 mid energy
  high: number; // 0..1 high energy
  peak: number; // 0..1 overall peak
}

export interface DJTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  camelotKey: string;
  duration: number; // seconds
  crate: string;
  isCustom?: boolean;
  buffer?: AudioBuffer;
  overviewWaveform: WaveformBucket[];
  detailWaveform: WaveformBucket[];
  firstBeatOffset: number; // seconds
}

export interface LoopState {
  active: boolean;
  inPoint: number;
  outPoint: number;
  beats: number | null;
}

export interface DeckFXState {
  enabled: boolean;
  type: FxType;
  wet: number; // 0..1
  beatDiv: number; // 0.25, 0.5, 1, 2
}

export interface DeckState {
  id: DeckId;
  track: DJTrack | null;
  isPlaying: boolean;
  isScratching: boolean;
  isCuePreviewing: boolean;
  currentTime: number;
  cuePoint: number;
  pitchPercent: number; // -pitchRange..+pitchRange
  pitchRange: 8 | 16 | 50;
  keyLock: boolean;
  slipMode: boolean;
  vinylMode: boolean;
  gain: number; // 0..2 (1 = 0dB)
  eqLow: number; // 0..2 (1 = 0dB, 0 = kill)
  eqMid: number; // 0..2
  eqHigh: number; // 0..2
  filter: number; // -1 (LPF) .. 0 (OFF) .. +1 (HPF)
  volume: number; // 0..1
  padMode: PadMode;
  hotCues: (HotCue | null)[];
  loop: LoopState;
  rollActiveIndex: number | null;
  fx: DeckFXState;
  vuLevel: number; // 0..1
  syncMaster: boolean;
}

export interface MixerState {
  crossfader: number; // -1 (Deck A) .. 0 (Center) .. +1 (Deck B)
  crossfaderCurve: CrossfaderCurve;
  masterVolume: number; // 0..1
  masterVuLeft: number;
  masterVuRight: number;
  samplerVolume: number; // 0..1
  isRecording: boolean;
  recordingDuration: number;
  recordedUrl: string | null;
}

export const HOT_CUE_COLORS = [
  '#EF4444', // 1: Red
  '#F97316', // 2: Orange
  '#EAB308', // 3: Yellow
  '#22C55E', // 4: Green
  '#06B6D4', // 5: Cyan
  '#3B82F6', // 6: Blue
  '#8B5CF6', // 7: Purple
  '#EC4899', // 8: Pink
];

export const AUTO_LOOP_BEATS = [0.125, 0.25, 0.5, 1, 2, 4, 8, 16];
export const AUTO_LOOP_LABELS = ['1/8', '1/4', '1/2', '1', '2', '4', '8', '16'];

export interface SamplerPadDef {
  id: number;
  label: string;
  color: string;
  isCustom?: boolean;
}

export const SAMPLER_PADS: SamplerPadDef[] = [
  { id: 0, label: '808 KICK', color: '#EF4444' },
  { id: 1, label: 'CLAP SNAP', color: '#F97316' },
  { id: 2, label: 'OPEN HAT', color: '#EAB308' },
  { id: 3, label: 'AIRHORN', color: '#22C55E' },
  { id: 4, label: 'DUB SIREN', color: '#06B6D4' },
  { id: 5, label: 'RISER FX', color: '#3B82F6' },
  { id: 6, label: 'SUB DROP', color: '#8B5CF6' },
  { id: 7, label: 'LASER ZAP', color: '#EC4899' },
];
