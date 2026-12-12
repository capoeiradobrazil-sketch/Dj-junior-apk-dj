import { CrossfaderCurve, DeckFXState, DeckId, DJTrack, LoopState, SAMPLER_PADS, SamplerPadDef } from '../types/dj';
import { analyzeWaveform, detectBPM } from './waveformAnalyzer';
import { deleteCustomSampleFromDB, loadAllCustomSamplesFromDB, saveCustomSampleToDB } from './sampleStorage';
import { generateBuiltInTracks, synthesizeSamplerBuffers } from './trackSynthesizer';

interface DeckChannel {
  id: DeckId;
  track: DJTrack | null;
  reversedBuffer: AudioBuffer | null;
  source: AudioBufferSourceNode | null;
  isPlaying: boolean;
  isScratching: boolean;
  startCtxTime: number;
  startOffset: number;
  playbackRate: number;
  loop: LoopState;

  // Audio graph nodes
  trimGain: GainNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  filter: BiquadFilterNode;
  dryGain: GainNode;
  wetGain: GainNode;
  echoDelay: DelayNode;
  echoFeedback: GainNode;
  echoFilter: BiquadFilterNode;
  reverbConvolver: ConvolverNode;
  flangerDelay: DelayNode;
  flangerLfo: OscillatorNode;
  flangerLfoGain: GainNode;
  flangerFeedback: GainNode;
  fxMixOut: GainNode;
  channelFader: GainNode;
  crossfaderGain: GainNode;
  analyser: AnalyserNode;
  analyserData: Uint8Array<ArrayBuffer>;
  fxState: DeckFXState;
}

function createReverbImpulse(ctx: AudioContext, duration = 2.0, decay = 2.6): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * duration);
  const impulse = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return impulse;
}

function createReversedBuffer(ctx: AudioContext, src: AudioBuffer): AudioBuffer {
  const rev = ctx.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const input = src.getChannelData(ch);
    const output = rev.getChannelData(ch);
    const len = input.length;
    for (let i = 0; i < len; i++) {
      output[i] = input[len - 1 - i];
    }
  }
  return rev;
}

export class DJAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private samplerGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private dataL: Uint8Array<ArrayBuffer> | null = null;
  private dataR: Uint8Array<ArrayBuffer> | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  private decks: Record<DeckId, DeckChannel | null> = { A: null, B: null };
  private defaultSamplerBuffers: AudioBuffer[] = [];
  private samplerBuffers: AudioBuffer[] = [];
  private customSamplerRaw: Map<number, AudioBuffer> = new Map();
  private builtInTracks: DJTrack[] | null = null;
  private crossfader = 0;
  private crossfaderCurve: CrossfaderCurve = 'power';

  // Scratch grain throttling
  private lastScratchGrainTime = 0;
  private activeScratchSource: AudioBufferSourceNode | null = null;

  public async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.samplerGain = this.ctx.createGain();
      this.samplerGain.gain.value = 0.85;

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -2;
      this.limiter.knee.value = 4;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.002;
      this.limiter.release.value = 0.12;

      const splitter = this.ctx.createChannelSplitter(2);
      this.analyserL = this.ctx.createAnalyser();
      this.analyserR = this.ctx.createAnalyser();
      this.analyserL.fftSize = 256;
      this.analyserR.fftSize = 256;
      this.dataL = new Uint8Array(new ArrayBuffer(this.analyserL.frequencyBinCount));
      this.dataR = new Uint8Array(new ArrayBuffer(this.analyserR.frequencyBinCount));

      this.mediaDest = this.ctx.createMediaStreamDestination();

      this.samplerGain.connect(this.masterGain);
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);
      this.limiter.connect(this.mediaDest);
      this.limiter.connect(splitter);
      splitter.connect(this.analyserL, 0);
      splitter.connect(this.analyserR, 1);

      this.decks.A = this.createDeckChannel('A', this.ctx);
      this.decks.B = this.createDeckChannel('B', this.ctx);
      this.applyCrossfader();

      this.defaultSamplerBuffers = synthesizeSamplerBuffers(this.ctx);
      this.samplerBuffers = [...this.defaultSamplerBuffers];
      this.customSamplerRaw.forEach((buf, idx) => {
        this.samplerBuffers[idx] = buf;
      });
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    return this.ctx;
  }

  public async getBuiltInTracks(): Promise<DJTrack[]> {
    if (!this.builtInTracks) {
      const offlineCtx = new OfflineAudioContext(2, 1, 44100);
      this.builtInTracks = await generateBuiltInTracks(offlineCtx);
    }
    return this.builtInTracks;
  }

  public async decodeUploadedFile(file: File): Promise<DJTrack> {
    const ctx = await this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const overviewWaveform = analyzeWaveform(audioBuffer, 360);
    const detailWaveform = analyzeWaveform(audioBuffer, 4000);
    const bpm = detectBPM(audioBuffer);

    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    const parts = cleanName.split(' - ');
    const artist = parts.length > 1 ? parts[0].trim() : 'Local Audio';
    const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;

    return {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      artist,
      genre: 'Audio Local',
      bpm,
      camelotKey: '—',
      duration: audioBuffer.duration,
      crate: 'Mis Archivos',
      isCustom: true,
      buffer: audioBuffer,
      overviewWaveform,
      detailWaveform,
      firstBeatOffset: 0,
    };
  }

  private createDeckChannel(id: DeckId, ctx: AudioContext): DeckChannel {
    const trimGain = ctx.createGain();
    trimGain.gain.value = 1;

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 240;
    eqLow.gain.value = 0;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1000;
    eqMid.Q.value = 1.0;
    eqMid.gain.value = 0;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 3400;
    eqHigh.gain.value = 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'allpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.2;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 1;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0;

    // Echo chain
    const echoDelay = ctx.createDelay(2.0);
    echoDelay.delayTime.value = 0.375;
    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.45;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 3800;

    echoDelay.connect(echoFilter);
    echoFilter.connect(echoFeedback);
    echoFeedback.connect(echoDelay);

    // Reverb chain
    const reverbConvolver = ctx.createConvolver();
    reverbConvolver.buffer = createReverbImpulse(ctx, 2.2, 2.8);

    // Flanger chain
    const flangerDelay = ctx.createDelay(0.05);
    flangerDelay.delayTime.value = 0.005;
    const flangerLfo = ctx.createOscillator();
    flangerLfo.type = 'sine';
    flangerLfo.frequency.value = 0.45;
    const flangerLfoGain = ctx.createGain();
    flangerLfoGain.gain.value = 0.003;
    const flangerFeedback = ctx.createGain();
    flangerFeedback.gain.value = 0.55;
    flangerLfo.connect(flangerLfoGain);
    flangerLfoGain.connect(flangerDelay.delayTime);
    flangerDelay.connect(flangerFeedback);
    flangerFeedback.connect(flangerDelay);
    flangerLfo.start();

    const fxMixOut = ctx.createGain();
    fxMixOut.gain.value = 1;

    const channelFader = ctx.createGain();
    channelFader.gain.value = 0.85;

    const crossfaderGain = ctx.createGain();
    crossfaderGain.gain.value = 1;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    trimGain.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(filter);

    // Dry path
    filter.connect(dryGain);
    dryGain.connect(fxMixOut);

    // Default Echo FX wired initially (switched dynamically when FX type changes)
    filter.connect(echoDelay);
    echoDelay.connect(wetGain);
    wetGain.connect(fxMixOut);

    fxMixOut.connect(channelFader);
    channelFader.connect(crossfaderGain);
    crossfaderGain.connect(analyser);
    if (this.masterGain) {
      analyser.connect(this.masterGain);
    }

    return {
      id,
      track: null,
      reversedBuffer: null,
      source: null,
      isPlaying: false,
      isScratching: false,
      startCtxTime: 0,
      startOffset: 0,
      playbackRate: 1,
      loop: { active: false, inPoint: 0, outPoint: 0, beats: null },
      trimGain,
      eqLow,
      eqMid,
      eqHigh,
      filter,
      dryGain,
      wetGain,
      echoDelay,
      echoFeedback,
      echoFilter,
      reverbConvolver,
      flangerDelay,
      flangerLfo,
      flangerLfoGain,
      flangerFeedback,
      fxMixOut,
      channelFader,
      crossfaderGain,
      analyser,
      analyserData: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      fxState: { enabled: false, type: 'echo', wet: 0.45, beatDiv: 0.5 },
    };
  }

  public async loadTrack(deckId: DeckId, track: DJTrack): Promise<void> {
    await this.ensureContext();
    const ch = this.decks[deckId];
    if (!ch) return;

    this.stopSource(ch);
    ch.track = track;
    ch.reversedBuffer = null;
    ch.isPlaying = false;
    ch.startOffset = 0;
    ch.loop = { active: false, inPoint: 0, outPoint: 0, beats: null };
    this.updateFXRouting(deckId, ch.fxState);
  }

  private stopSource(ch: DeckChannel) {
    if (ch.source) {
      try {
        ch.source.onended = null;
        ch.source.stop();
        ch.source.disconnect();
      } catch {
        // Ignore already stopped
      }
      ch.source = null;
    }
  }

  private startSourceAt(ch: DeckChannel, offset: number) {
    if (!this.ctx || !ch.track?.buffer) return;
    this.stopSource(ch);

    const dur = ch.track.buffer.duration;
    const clampedOffset = Math.max(0, Math.min(dur - 0.01, offset));

    const source = this.ctx.createBufferSource();
    source.buffer = ch.track.buffer;
    source.playbackRate.value = ch.playbackRate;

    if (ch.loop.active && ch.loop.outPoint > ch.loop.inPoint + 0.03) {
      source.loop = true;
      source.loopStart = ch.loop.inPoint;
      source.loopEnd = ch.loop.outPoint;
    } else {
      source.loop = false;
    }

    source.connect(ch.trimGain);
    ch.startCtxTime = this.ctx.currentTime;
    ch.startOffset = clampedOffset;
    ch.source = source;

    source.onended = () => {
      if (ch.source === source && ch.isPlaying && !ch.loop.active) {
        ch.isPlaying = false;
        ch.startOffset = dur;
        ch.source = null;
      }
    };

    source.start(0, clampedOffset);
  }

  public getCurrentTime(deckId: DeckId): number {
    const ch = this.decks[deckId];
    if (!ch || !ch.track) return 0;
    const dur = ch.track.duration;
    if (!ch.isPlaying || !this.ctx || ch.isScratching) {
      return Math.max(0, Math.min(dur, ch.startOffset));
    }

    const elapsed = (this.ctx.currentTime - ch.startCtxTime) * ch.playbackRate;
    let pos = ch.startOffset + elapsed;

    if (ch.loop.active && ch.loop.outPoint > ch.loop.inPoint + 0.03) {
      const loopLen = ch.loop.outPoint - ch.loop.inPoint;
      if (pos >= ch.loop.outPoint) {
        pos = ch.loop.inPoint + ((pos - ch.loop.inPoint) % loopLen);
      }
    }

    return Math.max(0, Math.min(dur, pos));
  }

  public async play(deckId: DeckId, fromOffset?: number): Promise<void> {
    await this.ensureContext();
    const ch = this.decks[deckId];
    if (!ch || !ch.track?.buffer) return;

    const offset = fromOffset !== undefined ? fromOffset : ch.startOffset >= ch.track.duration - 0.05 ? 0 : ch.startOffset;
    ch.isPlaying = true;
    this.startSourceAt(ch, offset);
  }

  public pause(deckId: DeckId): void {
    const ch = this.decks[deckId];
    if (!ch) return;
    const current = this.getCurrentTime(deckId);
    ch.isPlaying = false;
    ch.startOffset = current;
    this.stopSource(ch);
  }

  public seek(deckId: DeckId, time: number): void {
    const ch = this.decks[deckId];
    if (!ch || !ch.track) return;
    const clamped = Math.max(0, Math.min(ch.track.duration - 0.02, time));
    ch.startOffset = clamped;
    if (ch.isPlaying && !ch.isScratching) {
      this.startSourceAt(ch, clamped);
    }
  }

  public setPlaybackRate(deckId: DeckId, rate: number): void {
    const ch = this.decks[deckId];
    if (!ch) return;
    const current = this.getCurrentTime(deckId);
    ch.playbackRate = Math.max(0.4, Math.min(2.0, rate));
    if (ch.isPlaying && ch.source && this.ctx) {
      ch.startOffset = current;
      ch.startCtxTime = this.ctx.currentTime;
      ch.source.playbackRate.setValueAtTime(ch.playbackRate, this.ctx.currentTime);
    }
    this.updateFXRouting(deckId, ch.fxState);
  }

  public setLoop(deckId: DeckId, loop: LoopState): void {
    const ch = this.decks[deckId];
    if (!ch) return;
    const current = this.getCurrentTime(deckId);
    ch.loop = { ...loop };
    if (ch.isPlaying && !ch.isScratching) {
      // Restart source cleanly so Web Audio loopStart/loopEnd take effect immediately
      const targetPos = loop.active && current >= loop.outPoint ? loop.inPoint : current;
      this.startSourceAt(ch, targetPos);
    }
  }

  // Real vinyl scratch start/move/end
  public async startScratch(deckId: DeckId): Promise<void> {
    await this.ensureContext();
    const ch = this.decks[deckId];
    if (!ch || !ch.track?.buffer) return;
    ch.startOffset = this.getCurrentTime(deckId);
    ch.isScratching = true;
    this.stopSource(ch);
  }

  public scratchDelta(deckId: DeckId, deltaSeconds: number): void {
    const ch = this.decks[deckId];
    if (!ch || !ch.track?.buffer || !this.ctx) return;

    const dur = ch.track.duration;
    const prevOffset = ch.startOffset;
    const nextOffset = Math.max(0, Math.min(dur - 0.02, prevOffset + deltaSeconds));
    ch.startOffset = nextOffset;

    const now = performance.now();
    if (now - this.lastScratchGrainTime < 28) return;
    this.lastScratchGrainTime = now;

    const absDelta = Math.abs(deltaSeconds);
    if (absDelta < 0.002) return;

    if (this.activeScratchSource) {
      try {
        this.activeScratchSource.stop();
        this.activeScratchSource.disconnect();
      } catch {
        // ignore
      }
    }

    const grainRate = Math.max(0.35, Math.min(2.6, (absDelta / 0.03) * 0.85));
    const grainSrc = this.ctx.createBufferSource();

    if (deltaSeconds >= 0) {
      grainSrc.buffer = ch.track.buffer;
      grainSrc.playbackRate.value = grainRate;
      grainSrc.connect(ch.trimGain);
      grainSrc.start(0, nextOffset, 0.055);
    } else {
      if (!ch.reversedBuffer) {
        ch.reversedBuffer = createReversedBuffer(this.ctx, ch.track.buffer);
      }
      const revOffset = Math.max(0, Math.min(dur - 0.06, dur - nextOffset));
      grainSrc.buffer = ch.reversedBuffer;
      grainSrc.playbackRate.value = grainRate;
      grainSrc.connect(ch.trimGain);
      grainSrc.start(0, revOffset, 0.055);
    }
    this.activeScratchSource = grainSrc;
  }

  public endScratch(deckId: DeckId): void {
    const ch = this.decks[deckId];
    if (!ch) return;
    ch.isScratching = false;
    if (this.activeScratchSource) {
      try {
        this.activeScratchSource.stop();
      } catch {
        // ignore
      }
      this.activeScratchSource = null;
    }
    if (ch.isPlaying) {
      this.startSourceAt(ch, ch.startOffset);
    }
  }

  public setTrim(deckId: DeckId, val: number): void {
    const ch = this.decks[deckId];
    if (!ch || !this.ctx) return;
    ch.trimGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.015);
  }

  public setEQ(deckId: DeckId, band: 'low' | 'mid' | 'high', val: number): void {
    const ch = this.decks[deckId];
    if (!ch || !this.ctx) return;
    // val 0..2 (1 = 0dB, 0 = -36dB kill, 2 = +12dB)
    const db = val <= 1 ? (val - 1) * 36 : (val - 1) * 12;
    const node = band === 'low' ? ch.eqLow : band === 'mid' ? ch.eqMid : ch.eqHigh;
    node.gain.setTargetAtTime(db, this.ctx.currentTime, 0.015);
  }

  public setFilter(deckId: DeckId, val: number): void {
    const ch = this.decks[deckId];
    if (!ch || !this.ctx) return;
    // val: -1 (LPF 120Hz) .. 0 (allpass) .. +1 (HPF 8kHz)
    if (Math.abs(val) < 0.04) {
      ch.filter.type = 'allpass';
      ch.filter.Q.setTargetAtTime(0.7, this.ctx.currentTime, 0.02);
    } else if (val < 0) {
      ch.filter.type = 'lowpass';
      const norm = 1 + val; // 0..1 (0 = most filtered)
      const freq = 110 * Math.pow(160, norm);
      ch.filter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
      ch.filter.Q.setTargetAtTime(2.4, this.ctx.currentTime, 0.02);
    } else {
      ch.filter.type = 'highpass';
      const freq = 40 * Math.pow(170, val);
      ch.filter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
      ch.filter.Q.setTargetAtTime(2.4, this.ctx.currentTime, 0.02);
    }
  }

  public setChannelVolume(deckId: DeckId, vol: number): void {
    const ch = this.decks[deckId];
    if (!ch || !this.ctx) return;
    ch.channelFader.gain.setTargetAtTime(Math.max(0, Math.min(1.2, vol)), this.ctx.currentTime, 0.012);
  }

  public setCrossfader(val: number, curve?: CrossfaderCurve): void {
    this.crossfader = Math.max(-1, Math.min(1, val));
    if (curve) this.crossfaderCurve = curve;
    this.applyCrossfader();
  }

  private applyCrossfader(): void {
    const a = this.decks.A;
    const b = this.decks.B;
    if (!a || !b) return;

    const x = (this.crossfader + 1) / 2; // 0 (Full A) .. 1 (Full B)
    let gainA = 1;
    let gainB = 1;

    if (this.crossfaderCurve === 'linear') {
      gainA = 1 - x;
      gainB = x;
    } else if (this.crossfaderCurve === 'power') {
      gainA = Math.cos(x * Math.PI * 0.5);
      gainB = Math.sin(x * Math.PI * 0.5);
    } else {
      // Sharp scratch curve
      gainA = x < 0.92 ? Math.min(1, (1 - x) * 6) : (1 - x) * 12.5;
      gainB = x > 0.08 ? Math.min(1, x * 6) : x * 12.5;
      gainA = Math.max(0, Math.min(1, gainA));
      gainB = Math.max(0, Math.min(1, gainB));
    }

    if (this.ctx) {
      a.crossfaderGain.gain.setTargetAtTime(gainA, this.ctx.currentTime, 0.01);
      b.crossfaderGain.gain.setTargetAtTime(gainB, this.ctx.currentTime, 0.01);
    } else {
      a.crossfaderGain.gain.value = gainA;
      b.crossfaderGain.gain.value = gainB;
    }
  }

  public setMasterVolume(vol: number): void {
    if (!this.masterGain || !this.ctx) return;
    this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1.2, vol)), this.ctx.currentTime, 0.015);
  }

  public setSamplerVolume(vol: number): void {
    if (!this.samplerGain || !this.ctx) return;
    this.samplerGain.gain.setTargetAtTime(Math.max(0, Math.min(1.2, vol)), this.ctx.currentTime, 0.015);
  }

  public updateFXRouting(deckId: DeckId, fx: DeckFXState): void {
    const ch = this.decks[deckId];
    if (!ch || !this.ctx) return;
    ch.fxState = { ...fx };

    // Disconnect old FX sends safely
    try {
      ch.filter.disconnect(ch.echoDelay);
      ch.echoDelay.disconnect(ch.wetGain);
    } catch {
      // ignore
    }
    try {
      ch.filter.disconnect(ch.reverbConvolver);
      ch.reverbConvolver.disconnect(ch.wetGain);
    } catch {
      // ignore
    }
    try {
      ch.filter.disconnect(ch.flangerDelay);
      ch.flangerDelay.disconnect(ch.wetGain);
    } catch {
      // ignore
    }

    const bpm = (ch.track?.bpm || 124) * ch.playbackRate;
    const beatSec = 60 / bpm;

    if (fx.type === 'echo') {
      ch.echoDelay.delayTime.setTargetAtTime(Math.min(1.8, beatSec * fx.beatDiv), this.ctx.currentTime, 0.02);
      ch.filter.connect(ch.echoDelay);
      ch.echoDelay.connect(ch.wetGain);
    } else if (fx.type === 'reverb') {
      ch.filter.connect(ch.reverbConvolver);
      ch.reverbConvolver.connect(ch.wetGain);
    } else {
      ch.flangerLfo.frequency.setTargetAtTime(0.35 / Math.max(0.25, fx.beatDiv), this.ctx.currentTime, 0.02);
      ch.filter.connect(ch.flangerDelay);
      ch.flangerDelay.connect(ch.wetGain);
    }

    const wet = fx.enabled ? fx.wet : 0;
    const dry = fx.enabled ? Math.max(0.45, 1 - fx.wet * 0.45) : 1;
    ch.wetGain.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.02);
    ch.dryGain.gain.setTargetAtTime(dry, this.ctx.currentTime, 0.02);
  }

  public async hydrateCustomSamples(): Promise<SamplerPadDef[]> {
    const pads: SamplerPadDef[] = SAMPLER_PADS.map((p) => ({ ...p }));
    const saved = await loadAllCustomSamplesFromDB();
    if (saved.length === 0) return pads;

    const decodeCtx = this.ctx || new OfflineAudioContext(2, 1, 44100);
    for (const item of saved) {
      if (item.index < 0 || item.index >= pads.length) continue;
      try {
        const copy = item.arrayBuffer.slice(0);
        const buf = await decodeCtx.decodeAudioData(copy);
        this.customSamplerRaw.set(item.index, buf);
        if (this.samplerBuffers.length > item.index) {
          this.samplerBuffers[item.index] = buf;
        }
        pads[item.index] = {
          id: item.index,
          label: item.label,
          color: item.color,
          isCustom: true,
        };
      } catch {
        // Skip corrupted sample
      }
    }
    return pads;
  }

  public async setCustomSample(
    index: number,
    file: File,
    customLabel?: string,
    customColor?: string
  ): Promise<SamplerPadDef> {
    const ctx = await this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));

    this.customSamplerRaw.set(index, decoded);
    this.samplerBuffers[index] = decoded;

    const fallbackName = file.name.replace(/\.[^/.]+$/, '').slice(0, 14).toUpperCase();
    const label = (customLabel?.trim() || fallbackName || `SAMPLE ${index + 1}`).toUpperCase();
    const color = customColor || SAMPLER_PADS[index]?.color || '#00A8FF';

    await saveCustomSampleToDB({
      index,
      label,
      color,
      arrayBuffer,
      mimeType: file.type || 'audio/mpeg',
    });

    return {
      id: index,
      label,
      color,
      isCustom: true,
    };
  }

  public async updateCustomSampleMeta(index: number, label: string, color: string): Promise<void> {
    const saved = await loadAllCustomSamplesFromDB();
    const existing = saved.find((s) => s.index === index);
    if (existing) {
      await saveCustomSampleToDB({ ...existing, label: label.toUpperCase(), color });
    }
  }

  public async resetCustomSample(index: number): Promise<SamplerPadDef> {
    this.customSamplerRaw.delete(index);
    if (this.defaultSamplerBuffers[index]) {
      this.samplerBuffers[index] = this.defaultSamplerBuffers[index];
    }
    await deleteCustomSampleFromDB(index);
    return { ...SAMPLER_PADS[index], isCustom: false };
  }

  public async triggerSamplerPad(index: number): Promise<void> {
    const ctx = await this.ensureContext();
    const buf = this.samplerBuffers[index];
    if (!buf || !this.samplerGain) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.samplerGain);
    src.start(0);
  }

  public getMeterLevels(): { deckA: number; deckB: number; masterL: number; masterR: number } {
    const calcRms = (analyser: AnalyserNode | null, buf: Uint8Array<ArrayBuffer> | null): number => {
      if (!analyser || !buf) return 0;
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / buf.length) * 2.6);
    };

    const a = this.decks.A;
    const b = this.decks.B;

    return {
      deckA: a ? calcRms(a.analyser, a.analyserData) : 0,
      deckB: b ? calcRms(b.analyser, b.analyserData) : 0,
      masterL: calcRms(this.analyserL, this.dataL),
      masterR: calcRms(this.analyserR, this.dataR),
    };
  }

  public async startRecording(): Promise<boolean> {
    await this.ensureContext();
    if (!this.mediaDest || typeof MediaRecorder === 'undefined') return false;

    this.recordedChunks = [];
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

    this.recorder = mimeType
      ? new MediaRecorder(this.mediaDest.stream, { mimeType })
      : new MediaRecorder(this.mediaDest.stream);

    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.recorder.start(250);
    return true;
  }

  public stopRecording(): Promise<string | null> {
    return new Promise((resolve) => {
      if (!this.recorder || this.recorder.state === 'inactive') {
        resolve(null);
        return;
      }
      this.recorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: this.recorder?.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        this.recorder = null;
        resolve(url);
      };
      this.recorder.stop();
    });
  }
}

export const djEngine = new DJAudioEngine();
