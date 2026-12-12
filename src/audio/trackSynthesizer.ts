import { DJTrack } from '../types/dj';
import { analyzeWaveform } from './waveformAnalyzer';

interface TrackRecipe {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  camelotKey: string;
  crate: string;
  bars: number;
  style: 'techhouse' | 'deephouse' | 'hiphop' | 'techno' | 'afrolatin' | 'dnb';
  rootHz: number;
}

const TRACK_RECIPES: TrackRecipe[] = [
  {
    id: 'track-midnight-pulse',
    title: 'Midnight Pulse',
    artist: 'Kairo Vazquez',
    genre: 'Tech House',
    bpm: 128,
    camelotKey: '8A',
    crate: 'Club Primetime',
    bars: 32,
    style: 'techhouse',
    rootHz: 55, // A1
  },
  {
    id: 'track-solaris-groove',
    title: 'Solaris Groove',
    artist: 'Nia Solis',
    genre: 'Deep House',
    bpm: 124,
    camelotKey: '11B',
    crate: 'Club Primetime',
    bars: 32,
    style: 'deephouse',
    rootHz: 65.41, // C2
  },
  {
    id: 'track-favela-rhythm',
    title: 'Favela Rhythm',
    artist: 'Mateo Lima',
    genre: 'Afro Latin',
    bpm: 122,
    camelotKey: '9A',
    crate: 'Latin & Afro',
    bars: 32,
    style: 'afrolatin',
    rootHz: 61.74, // B1
  },
  {
    id: 'track-concrete-bounce',
    title: 'Concrete Bounce',
    artist: 'Dante Cruz',
    genre: 'Hip-Hop / Break',
    bpm: 94,
    camelotKey: '4A',
    crate: 'Urban & Bass',
    bars: 24,
    style: 'hiphop',
    rootHz: 49, // G1
  },
  {
    id: 'track-neon-circuit',
    title: 'Neon Circuit',
    artist: 'Vektor 9',
    genre: 'Peak Techno',
    bpm: 132,
    camelotKey: '6A',
    crate: 'Club Primetime',
    bars: 32,
    style: 'techno',
    rootHz: 51.91, // G#1
  },
  {
    id: 'track-velocity-rush',
    title: 'Velocity Rush',
    artist: 'Astra & Flux',
    genre: 'Drum & Bass',
    bpm: 174,
    camelotKey: '2A',
    crate: 'Urban & Bass',
    bars: 40,
    style: 'dnb',
    rootHz: 46.25, // F#1
  },
];

// Deterministic noise generator for percussion synthesis
function pseudoNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * Synthesizes a multi-bar musical stereo AudioBuffer with distinct intro, groove,
 * breakdown, and drop energy phases so waveform visuals and EQ mixing feel authentic.
 */
function synthesizeTrackBuffer(ctx: BaseAudioContext, recipe: TrackRecipe): AudioBuffer {
  const sr = ctx.sampleRate;
  const beatSec = 60 / recipe.bpm;
  const sixteenthSec = beatSec / 4;
  const totalBeats = recipe.bars * 4;
  const duration = totalBeats * beatSec;
  const length = Math.floor(duration * sr);
  const buffer = ctx.createBuffer(2, length, sr);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const total16ths = recipe.bars * 16;

  for (let step = 0; step < total16ths; step++) {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;
    const stepStart = Math.floor(step * sixteenthSec * sr);

    // Musical arrangement curve: Intro (0-3), Groove (4-15), Breakdown (16-19), Drop (20+)
    const isIntro = bar < 4;
    const isBreakdown = bar >= 16 && bar < 20;
    const isBuild = bar === 19;
    const isDrop = bar >= 20;

    // 1. Kick drum
    let hasKick = false;
    if (recipe.style === 'hiphop') {
      hasKick = !isBreakdown && (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || (bar % 2 === 1 && stepInBar === 14));
    } else if (recipe.style === 'dnb') {
      hasKick = !isBreakdown && (stepInBar === 0 || stepInBar === 10);
    } else {
      hasKick = (!isBreakdown || (isBuild && stepInBar % 4 === 0)) && stepInBar % 4 === 0;
    }

    if (hasKick) {
      const kickLen = Math.floor(Math.min(sr * 0.28, length - stepStart));
      const baseFreq = recipe.style === 'techno' ? 50 : recipe.style === 'hiphop' ? 46 : 54;
      for (let i = 0; i < kickLen; i++) {
        const t = i / sr;
        const env = Math.exp(-t * (recipe.style === 'hiphop' ? 7 : 12));
        const pitchEnv = baseFreq + 130 * Math.exp(-t * 48);
        const s = Math.sin(2 * Math.PI * pitchEnv * t) * env * 0.72;
        left[stepStart + i] += s;
        right[stepStart + i] += s;
      }
    }

    // 2. Snare / Clap
    let hasClap = false;
    if (recipe.style === 'dnb') {
      hasClap = !isBreakdown && (stepInBar === 4 || stepInBar === 12);
    } else if (recipe.style === 'hiphop') {
      hasClap = !isBreakdown && (stepInBar === 4 || stepInBar === 12);
    } else {
      hasClap = !isIntro && !isBreakdown && (stepInBar === 4 || stepInBar === 12);
      if (isBuild && stepInBar % 2 === 0) hasClap = true;
    }

    if (hasClap) {
      const clapLen = Math.floor(Math.min(sr * 0.16, length - stepStart));
      for (let i = 0; i < clapLen; i++) {
        const t = i / sr;
        const env = Math.exp(-t * (isBuild ? 28 : 18));
        const tone = Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 32) * 0.35;
        const noise = pseudoNoise(step * 1000 + i) * env * 0.38;
        const s = tone + noise;
        left[stepStart + i] += s * 0.95;
        right[stepStart + i] += s * 1.05;
      }
    }

    // 3. Hi-hats / Shakers
    let hasHat = false;
    let hatAccent = 0.22;
    if (recipe.style === 'dnb') {
      hasHat = stepInBar % 2 === 0;
      hatAccent = stepInBar % 4 === 2 ? 0.3 : 0.15;
    } else if (recipe.style === 'afrolatin') {
      hasHat = stepInBar % 2 === 0 || stepInBar === 3 || stepInBar === 11;
      hatAccent = stepInBar % 4 === 2 ? 0.3 : 0.16;
    } else {
      hasHat = stepInBar % 4 === 2 || (!isIntro && stepInBar % 2 === 0);
      hatAccent = stepInBar % 4 === 2 ? 0.28 : 0.12;
    }

    if (hasHat) {
      const hatLen = Math.floor(Math.min(sr * (stepInBar % 4 === 2 ? 0.12 : 0.045), length - stepStart));
      for (let i = 0; i < hatLen; i++) {
        const t = i / sr;
        const env = Math.exp(-t * (stepInBar % 4 === 2 ? 22 : 58));
        // High-frequency metallic noise approx
        const n1 = pseudoNoise(i * 3.17 + step);
        const n2 = pseudoNoise(i * 3.17 + step - 1);
        const hp = (n1 - n2) * 0.5;
        const s = hp * env * hatAccent;
        const pan = step % 2 === 0 ? 0.88 : 1.12;
        left[stepStart + i] += s * pan;
        right[stepStart + i] += s * (2 - pan);
      }
    }

    // 4. Rolling Bassline
    let hasBass = false;
    let bassFreq = recipe.rootHz;
    if (!isIntro && !isBreakdown) {
      if (recipe.style === 'techhouse' || recipe.style === 'techno') {
        hasBass = stepInBar % 4 === 2 || stepInBar === 11 || (isDrop && stepInBar === 15);
        const pattern = [1, 1, 1.189, 1.334];
        bassFreq = recipe.rootHz * pattern[bar % pattern.length];
      } else if (recipe.style === 'deephouse') {
        hasBass = stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14;
        const notes = [1, 1.189, 1.334, 1.498];
        bassFreq = recipe.rootHz * notes[(bar + Math.floor(stepInBar / 4)) % notes.length];
      } else if (recipe.style === 'afrolatin') {
        hasBass = stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11 || stepInBar === 14;
        bassFreq = recipe.rootHz * (stepInBar >= 8 ? 1.334 : 1);
      } else if (recipe.style === 'hiphop') {
        hasBass = stepInBar === 0 || stepInBar === 10;
        bassFreq = recipe.rootHz * (bar % 2 === 1 ? 1.122 : 1);
      } else if (recipe.style === 'dnb') {
        hasBass = stepInBar === 0 || stepInBar === 6;
        bassFreq = recipe.rootHz * (bar % 2 === 1 ? 1.189 : 1);
      }
    }

    if (hasBass) {
      const bassLen = Math.floor(Math.min(sixteenthSec * 2.2 * sr, length - stepStart));
      for (let i = 0; i < bassLen; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 7.5);
        const sub = Math.sin(2 * Math.PI * bassFreq * t);
        const harm = Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.35 + Math.sin(2 * Math.PI * bassFreq * 3 * t) * 0.18;
        const s = (sub * 0.65 + harm * (isDrop ? 0.55 : 0.35)) * env * 0.42;
        left[stepStart + i] += s;
        right[stepStart + i] += s;
      }
    }

    // 5. Chord Stabs / Lead Synth / Breakdown Atmosphere
    const hasChord =
      (recipe.style === 'deephouse' && (stepInBar === 0 || stepInBar === 6 || stepInBar === 12)) ||
      (recipe.style === 'techhouse' && (isBreakdown || isDrop) && (stepInBar === 0 || stepInBar === 10)) ||
      (recipe.style === 'afrolatin' && (stepInBar === 2 || stepInBar === 8 || stepInBar === 14)) ||
      (recipe.style === 'techno' && isDrop && stepInBar % 4 === 0) ||
      (recipe.style === 'hiphop' && stepInBar === 0 && bar % 2 === 0) ||
      (recipe.style === 'dnb' && stepInBar === 0);

    if (hasChord) {
      const chordLen = Math.floor(Math.min(beatSec * (isBreakdown ? 1.8 : 0.9) * sr, length - stepStart));
      const root = recipe.rootHz * 4;
      const chordRatios = [1, 1.1892, 1.4983, 1.7818]; // minor 7th
      for (let i = 0; i < chordLen; i++) {
        const t = i / sr;
        const env = (1 - Math.exp(-t * 45)) * Math.exp(-t * (isBreakdown ? 2.2 : 5.5));
        let sumL = 0;
        let sumR = 0;
        for (let c = 0; c < chordRatios.length; c++) {
          const f = root * chordRatios[c];
          const w1 = Math.sin(2 * Math.PI * f * t);
          const w2 = Math.sin(2 * Math.PI * (f * 1.004) * t);
          sumL += (w1 + 0.4 * w2) * 0.1;
          sumR += (w2 + 0.4 * w1) * 0.1;
        }
        left[stepStart + i] += sumL * env;
        right[stepStart + i] += sumR * env;
      }
    }
  }

  // Soft limiter to prevent clipping
  for (let i = 0; i < length; i++) {
    left[i] = Math.tanh(left[i]);
    right[i] = Math.tanh(right[i]);
  }

  return buffer;
}

export async function generateBuiltInTracks(ctx: BaseAudioContext): Promise<DJTrack[]> {
  const tracks: DJTrack[] = [];
  for (const recipe of TRACK_RECIPES) {
    const buffer = synthesizeTrackBuffer(ctx, recipe);
    const overviewWaveform = analyzeWaveform(buffer, 360);
    const detailWaveform = analyzeWaveform(buffer, 4000);
    tracks.push({
      id: recipe.id,
      title: recipe.title,
      artist: recipe.artist,
      genre: recipe.genre,
      bpm: recipe.bpm,
      camelotKey: recipe.camelotKey,
      duration: buffer.duration,
      crate: recipe.crate,
      buffer,
      overviewWaveform,
      detailWaveform,
      firstBeatOffset: 0,
    });
  }
  return tracks;
}

export function getBuiltInTrackMetadata(): Omit<DJTrack, 'buffer' | 'overviewWaveform' | 'detailWaveform'>[] {
  return TRACK_RECIPES.map((r) => ({
    id: r.id,
    title: r.title,
    artist: r.artist,
    genre: r.genre,
    bpm: r.bpm,
    camelotKey: r.camelotKey,
    duration: (r.bars * 4 * 60) / r.bpm,
    crate: r.crate,
    firstBeatOffset: 0,
  }));
}

export function synthesizeSamplerBuffers(ctx: BaseAudioContext): AudioBuffer[] {
  const sr = ctx.sampleRate;

  const makeBuf = (dur: number, fn: (t: number, i: number) => [number, number]): AudioBuffer => {
    const len = Math.floor(sr * dur);
    const b = ctx.createBuffer(2, len, sr);
    const l = b.getChannelData(0);
    const r = b.getChannelData(1);
    for (let i = 0; i < len; i++) {
      const [vl, vr] = fn(i / sr, i);
      l[i] = Math.tanh(vl);
      r[i] = Math.tanh(vr);
    }
    return b;
  };

  // 0: 808 KICK
  const kick = makeBuf(0.45, (t) => {
    const f = 45 + 140 * Math.exp(-t * 42);
    const s = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6.5) * 0.9;
    return [s, s];
  });

  // 1: CLAP SNAP
  const clap = makeBuf(0.25, (t, i) => {
    const burst = t < 0.03 ? Math.abs(Math.sin(t * 280)) : 1;
    const s = pseudoNoise(i) * Math.exp(-t * 16) * burst * 0.75;
    return [s * 0.95, s * 1.05];
  });

  // 2: OPEN HAT
  const hat = makeBuf(0.32, (t, i) => {
    const hp = (pseudoNoise(i) - pseudoNoise(i - 1)) * 0.5;
    const s = hp * Math.exp(-t * 10) * 0.65;
    return [s, s];
  });

  // 3: AIRHORN (classic DJ horn chord)
  const airhorn = makeBuf(0.75, (t) => {
    const env = (1 - Math.exp(-t * 60)) * Math.exp(-Math.max(0, t - 0.55) * 14);
    const f1 = 440;
    const f2 = 554.37;
    const f3 = 659.25;
    const saw = (f: number) => ((t * f) % 1) * 2 - 1;
    const s = (saw(f1) + saw(f2) + saw(f3)) * 0.22 * env;
    return [s, s];
  });

  // 4: DUB SIREN
  const siren = makeBuf(0.9, (t) => {
    const lfo = Math.sin(2 * Math.PI * 6 * t);
    const freq = 720 + lfo * 240;
    const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 2.1) * 0.45;
    return [s, s];
  });

  // 5: RISER FX
  const riser = makeBuf(1.2, (t) => {
    const freq = 180 + t * 1400;
    const env = Math.min(1, t / 1.0) * Math.exp(-Math.max(0, t - 1.05) * 22);
    const s = (Math.sin(2 * Math.PI * freq * t) * 0.35 + pseudoNoise(Math.floor(t * 44100)) * 0.25) * env;
    return [s, s];
  });

  // 6: SUB DROP
  const subDrop = makeBuf(1.1, (t) => {
    const freq = 95 * Math.exp(-t * 1.4);
    const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 2.2) * 0.85;
    return [s, s];
  });

  // 7: LASER ZAP
  const laser = makeBuf(0.35, (t) => {
    const freq = 1600 * Math.exp(-t * 14) + 120;
    const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 11) * 0.55;
    return [s, s];
  });

  return [kick, clap, hat, airhorn, siren, riser, subDrop, laser];
}
