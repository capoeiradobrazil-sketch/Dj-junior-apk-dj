import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Circle, Download, Plus, Settings, Square } from 'lucide-react';
import { djEngine } from './audio/djEngine';
import { BottomConsoleBar } from './components/BottomConsoleBar';
import { CenterMiniMixer } from './components/CenterMiniMixer';
import { DeckPlatterPod } from './components/DeckPlatterPod';
import {
  LibraryModal,
  MixerEQModal,
  SamplerEditorModal,
  SettingsModal,
} from './components/OverlayModals';
import { OverviewWaveform } from './components/OverviewWaveform';
import { ParallelWaveforms } from './components/ParallelWaveforms';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  CrossfaderCurve,
  DeckId,
  DeckState,
  DJTrack,
  HOT_CUE_COLORS,
  MixerState,
  PadMode,
  SAMPLER_PADS,
  SamplerPadDef,
} from './types/dj';

function createInitialDeckState(id: DeckId): DeckState {
  return {
    id,
    track: null,
    isPlaying: false,
    isScratching: false,
    isCuePreviewing: false,
    currentTime: 0,
    cuePoint: 0,
    pitchPercent: 0,
    pitchRange: 8,
    keyLock: true,
    slipMode: false,
    vinylMode: true,
    gain: 1,
    eqLow: 1,
    eqMid: 1,
    eqHigh: 1,
    filter: 0,
    volume: 0.85,
    padMode: 'sampler',
    hotCues: Array(8).fill(null),
    loop: { active: false, inPoint: 0, outPoint: 0, beats: null },
    rollActiveIndex: null,
    fx: { enabled: false, type: 'echo', wet: 0.45, beatDiv: 0.5 },
    vuLevel: 0,
    syncMaster: false,
  };
}

function formatShortTime(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const [tracks, setTracks] = useState<DJTrack[]>([]);
  const [deckA, setDeckA] = useState<DeckState>(() => createInitialDeckState('A'));
  const [deckB, setDeckB] = useState<DeckState>(() => createInitialDeckState('B'));
  const [samplerPads, setSamplerPads] = useState<SamplerPadDef[]>(() =>
    SAMPLER_PADS.map((p) => ({ ...p }))
  );
  const [mixer, setMixer] = useState<MixerState>({
    crossfader: 0,
    crossfaderCurve: 'power',
    masterVolume: 0.85,
    masterVuLeft: 0,
    masterVuRight: 0,
    samplerVolume: 0.85,
    isRecording: false,
    recordingDuration: 0,
    recordedUrl: null,
  });

  const [libraryOpenFor, setLibraryOpenFor] = useState<DeckId | null>(null);
  const [mixerModalDeck, setMixerModalDeck] = useState<DeckId | null>(null);
  const [samplerEditorOpen, setSamplerEditorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isPortrait, setIsPortrait] = useState(false);
  const [isCompactLandscape, setIsCompactLandscape] = useState(false);

  const deckARef = useRef(deckA);
  const deckBRef = useRef(deckB);
  deckARef.current = deckA;
  deckBRef.current = deckB;

  const rollMetaRef = useRef<
    Record<DeckId, { active: boolean; startWall: number; startPos: number; prevLoop: DeckState['loop'] }>
  >({
    A: { active: false, startWall: 0, startPos: 0, prevLoop: { active: false, inPoint: 0, outPoint: 0, beats: null } },
    B: { active: false, startWall: 0, startPos: 0, prevLoop: { active: false, inPoint: 0, outPoint: 0, beats: null } },
  });

  // Dynamic portrait vs landscape adaptation on Android rotation
  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      setIsCompactLandscape(!portrait && window.innerHeight < 520);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Automatically stay expanded in immersive mode on mobile touch devices
  useEffect(() => {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (!isTouch) return;

    const tryExpand = async () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      if (document.fullscreenElement || doc.webkitFullscreenElement) return;
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      try {
        if (root.requestFullscreen) {
          await root.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
        }
      } catch {
        // Ignore if browser or iframe policy disallows programmatic fullscreen
      }
    };

    window.addEventListener('pointerdown', tryExpand, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', tryExpand);
    };
  }, []);

  // Load built-in tracks and hydrate custom samples on mount
  useEffect(() => {
    let mounted = true;

    djEngine.hydrateCustomSamples().then((pads) => {
      if (mounted) setSamplerPads(pads);
    });

    djEngine.getBuiltInTracks().then(async (builtIn) => {
      if (!mounted) return;
      setTracks(builtIn);
      if (builtIn[0]) {
        await djEngine.loadTrack('A', builtIn[0]);
        setDeckA((prev) => ({
          ...prev,
          track: builtIn[0],
          currentTime: 0,
          cuePoint: 0,
          hotCues: [
            { index: 0, time: 0, color: HOT_CUE_COLORS[0], label: 'Intro' },
            { index: 1, time: (16 * 60) / builtIn[0].bpm, color: HOT_CUE_COLORS[1], label: 'Groove' },
            { index: 2, time: (64 * 60) / builtIn[0].bpm, color: HOT_CUE_COLORS[2], label: 'Break' },
            { index: 3, time: (80 * 60) / builtIn[0].bpm, color: HOT_CUE_COLORS[3], label: 'Drop' },
            null,
            null,
            null,
            null,
          ],
        }));
      }
      if (builtIn[1]) {
        await djEngine.loadTrack('B', builtIn[1]);
        setDeckB((prev) => ({
          ...prev,
          track: builtIn[1],
          currentTime: 0,
          cuePoint: 0,
          hotCues: [
            { index: 0, time: 0, color: HOT_CUE_COLORS[0], label: 'Intro' },
            { index: 1, time: (16 * 60) / builtIn[1].bpm, color: HOT_CUE_COLORS[1], label: 'Groove' },
            { index: 2, time: (64 * 60) / builtIn[1].bpm, color: HOT_CUE_COLORS[2], label: 'Break' },
            { index: 3, time: (80 * 60) / builtIn[1].bpm, color: HOT_CUE_COLORS[3], label: 'Drop' },
            null,
            null,
            null,
            null,
          ],
        }));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // 60fps real-time playhead & meter updates
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const posA = djEngine.getCurrentTime('A');
      const posB = djEngine.getCurrentTime('B');
      const levels = djEngine.getMeterLevels();

      setDeckA((prev) => {
        const dur = prev.track?.duration || 0;
        const finished = prev.isPlaying && !prev.loop.active && dur > 0 && posA >= dur - 0.03;
        if (finished) djEngine.pause('A');
        return {
          ...prev,
          currentTime: posA,
          isPlaying: finished ? false : prev.isPlaying,
          vuLevel: levels.deckA,
        };
      });

      setDeckB((prev) => {
        const dur = prev.track?.duration || 0;
        const finished = prev.isPlaying && !prev.loop.active && dur > 0 && posB >= dur - 0.03;
        if (finished) djEngine.pause('B');
        return {
          ...prev,
          currentTime: posB,
          isPlaying: finished ? false : prev.isPlaying,
          vuLevel: levels.deckB,
        };
      });

      setMixer((prev) => ({
        ...prev,
        masterVuLeft: levels.masterL,
        masterVuRight: levels.masterR,
      }));

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (!mixer.isRecording) return;
    const id = window.setInterval(() => {
      setMixer((prev) => ({ ...prev, recordingDuration: prev.recordingDuration + 1 }));
    }, 1000);
    return () => clearInterval(id);
  }, [mixer.isRecording]);

  const setDeck = useCallback((deckId: DeckId, updater: (prev: DeckState) => DeckState) => {
    if (deckId === 'A') setDeckA(updater);
    else setDeckB(updater);
  }, []);

  const getDeck = useCallback((deckId: DeckId): DeckState => {
    return deckId === 'A' ? deckARef.current : deckBRef.current;
  }, []);

  const handleLoadTrack = useCallback(
    async (deckId: DeckId, track: DJTrack) => {
      await djEngine.loadTrack(deckId, track);
      setDeck(deckId, (prev) => ({
        ...prev,
        track,
        isPlaying: false,
        isCuePreviewing: false,
        currentTime: 0,
        cuePoint: 0,
        pitchPercent: 0,
        loop: { active: false, inPoint: 0, outPoint: 0, beats: null },
        hotCues: Array(8).fill(null),
      }));
      djEngine.setPlaybackRate(deckId, 1);
    },
    [setDeck]
  );

  const handlePlayToggle = useCallback(
    async (deckId: DeckId) => {
      const deck = getDeck(deckId);
      if (!deck.track) return;
      if (deck.isPlaying) {
        djEngine.pause(deckId);
        setDeck(deckId, (p) => ({ ...p, isPlaying: false, isCuePreviewing: false }));
      } else {
        await djEngine.play(deckId);
        setDeck(deckId, (p) => ({ ...p, isPlaying: true, isCuePreviewing: false }));
      }
    },
    [getDeck, setDeck]
  );

  const handleCuePress = useCallback(
    async (deckId: DeckId) => {
      const deck = getDeck(deckId);
      if (!deck.track) return;
      const pos = djEngine.getCurrentTime(deckId);

      if (deck.isPlaying) {
        djEngine.pause(deckId);
        djEngine.seek(deckId, deck.cuePoint);
        setDeck(deckId, (p) => ({ ...p, isPlaying: false, currentTime: deck.cuePoint }));
      } else {
        const nearCue = Math.abs(pos - deck.cuePoint) < 0.08;
        if (!nearCue) {
          setDeck(deckId, (p) => ({ ...p, cuePoint: pos }));
        } else {
          await djEngine.play(deckId, deck.cuePoint);
          setDeck(deckId, (p) => ({ ...p, isPlaying: true, isCuePreviewing: true }));
        }
      }
    },
    [getDeck, setDeck]
  );

  const handleCueRelease = useCallback(
    (deckId: DeckId) => {
      const deck = getDeck(deckId);
      if (deck.isCuePreviewing) {
        djEngine.pause(deckId);
        djEngine.seek(deckId, deck.cuePoint);
        setDeck(deckId, (p) => ({
          ...p,
          isPlaying: false,
          isCuePreviewing: false,
          currentTime: deck.cuePoint,
        }));
      }
    },
    [getDeck, setDeck]
  );

  const handleSync = useCallback(
    (deckId: DeckId) => {
      const deck = getDeck(deckId);
      const other = getDeck(deckId === 'A' ? 'B' : 'A');
      if (!deck.track || !other.track) return;

      const otherEffectiveBpm = other.track.bpm * (1 + other.pitchPercent / 100);
      const neededRate = otherEffectiveBpm / deck.track.bpm;
      const neededPercent = (neededRate - 1) * 100;

      let newRange = deck.pitchRange;
      if (Math.abs(neededPercent) > 16) newRange = 50;
      else if (Math.abs(neededPercent) > 8) newRange = 16;

      const clampedPercent = Math.max(-newRange, Math.min(newRange, Number(neededPercent.toFixed(2))));
      djEngine.setPlaybackRate(deckId, 1 + clampedPercent / 100);
      setDeck(deckId, (p) => ({
        ...p,
        pitchRange: newRange,
        pitchPercent: clampedPercent,
      }));
    },
    [getDeck, setDeck]
  );

  const handleSeek = useCallback(
    (deckId: DeckId, time: number) => {
      djEngine.seek(deckId, time);
      setDeck(deckId, (p) => ({ ...p, currentTime: time }));
    },
    [setDeck]
  );

  const handlePitchChange = useCallback(
    (deckId: DeckId, percent: number) => {
      djEngine.setPlaybackRate(deckId, 1 + percent / 100);
      setDeck(deckId, (p) => ({ ...p, pitchPercent: percent }));
    },
    [setDeck]
  );

  const handleCyclePitchRange = useCallback(() => {
    (['A', 'B'] as DeckId[]).forEach((id) => {
      setDeck(id, (p) => {
        const next: 8 | 16 | 50 = p.pitchRange === 8 ? 16 : p.pitchRange === 16 ? 50 : 8;
        const clamped = Math.max(-next, Math.min(next, p.pitchPercent));
        djEngine.setPlaybackRate(id, 1 + clamped / 100);
        return { ...p, pitchRange: next, pitchPercent: clamped };
      });
    });
  }, [setDeck]);

  const handleNudge = useCallback(
    (deckId: DeckId, factor: number) => {
      const deck = getDeck(deckId);
      const baseRate = 1 + deck.pitchPercent / 100;
      djEngine.setPlaybackRate(deckId, baseRate + factor);
    },
    [getDeck]
  );

  const handleHotCueTap = useCallback(
    async (deckId: DeckId, index: number) => {
      const deck = getDeck(deckId);
      if (!deck.track) return;
      const existing = deck.hotCues[index];
      if (!existing) {
        const time = djEngine.getCurrentTime(deckId);
        setDeck(deckId, (p) => {
          const next = [...p.hotCues];
          next[index] = {
            index,
            time,
            color: HOT_CUE_COLORS[index],
            label: `CUE ${index + 1}`,
          };
          return { ...p, hotCues: next };
        });
      } else {
        djEngine.seek(deckId, existing.time);
        if (!deck.isPlaying) {
          await djEngine.play(deckId, existing.time);
          setDeck(deckId, (p) => ({ ...p, isPlaying: true, currentTime: existing.time }));
        } else {
          setDeck(deckId, (p) => ({ ...p, currentTime: existing.time }));
        }
      }
    },
    [getDeck, setDeck]
  );

  const handleAutoLoopTap = useCallback(
    (deckId: DeckId, beats: number) => {
      const deck = getDeck(deckId);
      if (!deck.track) return;

      if (deck.loop.active && deck.loop.beats === beats) {
        const offLoop = { ...deck.loop, active: false };
        djEngine.setLoop(deckId, offLoop);
        setDeck(deckId, (p) => ({ ...p, loop: offLoop }));
        return;
      }

      const cur = djEngine.getCurrentTime(deckId);
      const beatSec = 60 / deck.track.bpm;
      const inPoint = cur;
      const outPoint = Math.min(deck.track.duration - 0.02, cur + beats * beatSec);
      const newLoop = { active: true, inPoint, outPoint, beats };
      djEngine.setLoop(deckId, newLoop);
      setDeck(deckId, (p) => ({ ...p, loop: newLoop }));
    },
    [getDeck, setDeck]
  );

  const handleRollDown = useCallback(
    (deckId: DeckId, index: number, beats: number) => {
      const deck = getDeck(deckId);
      if (!deck.track) return;
      const cur = djEngine.getCurrentTime(deckId);
      rollMetaRef.current[deckId] = {
        active: true,
        startWall: performance.now(),
        startPos: cur,
        prevLoop: { ...deck.loop },
      };
      const beatSec = 60 / deck.track.bpm;
      const rollLoop = {
        active: true,
        inPoint: cur,
        outPoint: Math.min(deck.track.duration - 0.02, cur + beats * beatSec),
        beats,
      };
      djEngine.setLoop(deckId, rollLoop);
      setDeck(deckId, (p) => ({ ...p, rollActiveIndex: index, loop: rollLoop }));
    },
    [getDeck, setDeck]
  );

  const handleRollUp = useCallback(
    (deckId: DeckId) => {
      const meta = rollMetaRef.current[deckId];
      if (!meta.active) return;
      meta.active = false;
      const deck = getDeck(deckId);
      const rate = 1 + deck.pitchPercent / 100;
      const elapsedSec = ((performance.now() - meta.startWall) / 1000) * rate;
      const slipTarget = deck.track
        ? Math.min(deck.track.duration - 0.05, meta.startPos + elapsedSec)
        : meta.startPos;

      djEngine.setLoop(deckId, meta.prevLoop);
      if (deck.isPlaying) {
        djEngine.seek(deckId, slipTarget);
      }
      setDeck(deckId, (p) => ({
        ...p,
        rollActiveIndex: null,
        loop: meta.prevLoop,
        currentTime: deck.isPlaying ? slipTarget : p.currentTime,
      }));
    },
    [getDeck, setDeck]
  );

  const handlePadModeCycle = useCallback(
    (deckId: DeckId) => {
      const order: PadMode[] = ['sampler', 'hotcue', 'loop', 'roll'];
      setDeck(deckId, (p) => ({
        ...p,
        padMode: order[(order.indexOf(p.padMode) + 1) % order.length],
      }));
    },
    [setDeck]
  );

  const handleDeckKnob = useCallback(
    (deckId: DeckId, param: 'gain' | 'eqHigh' | 'eqMid' | 'eqLow' | 'filter', val: number) => {
      if (param === 'gain') djEngine.setTrim(deckId, val);
      else if (param === 'eqHigh') djEngine.setEQ(deckId, 'high', val);
      else if (param === 'eqMid') djEngine.setEQ(deckId, 'mid', val);
      else if (param === 'eqLow') djEngine.setEQ(deckId, 'low', val);
      else if (param === 'filter') djEngine.setFilter(deckId, val);

      setDeck(deckId, (p) => ({ ...p, [param]: val }));
    },
    [setDeck]
  );

  const handleDeckVolume = useCallback(
    (deckId: DeckId, val: number) => {
      djEngine.setChannelVolume(deckId, val);
      setDeck(deckId, (p) => ({ ...p, volume: val }));
    },
    [setDeck]
  );

  const handleCrossfader = useCallback((val: number) => {
    djEngine.setCrossfader(val);
    setMixer((p) => ({ ...p, crossfader: val }));
  }, []);

  const handleCrossfaderCurve = useCallback(
    (curve: CrossfaderCurve) => {
      djEngine.setCrossfader(mixer.crossfader, curve);
      setMixer((p) => ({ ...p, crossfaderCurve: curve }));
    },
    [mixer.crossfader]
  );

  const handleFxChange = useCallback(
    (deckId: DeckId, patch: Partial<DeckState['fx']>) => {
      setDeck(deckId, (p) => {
        const nextFx = { ...p.fx, ...patch };
        djEngine.updateFXRouting(deckId, nextFx);
        return { ...p, fx: nextFx };
      });
    },
    [setDeck]
  );

  const handleUploadFiles = useCallback(
    async (files: FileList) => {
      setIsDecoding(true);
      setErrorToast(null);
      try {
        const decoded: DJTrack[] = [];
        for (const file of Array.from(files)) {
          const track = await djEngine.decodeUploadedFile(file);
          decoded.push(track);
        }
        setTracks((prev) => [...decoded, ...prev]);
        if (decoded[0]) {
          const target = libraryOpenFor || (!deckARef.current.isPlaying ? 'A' : 'B');
          await handleLoadTrack(target, decoded[0]);
        }
      } catch {
        setErrorToast('No se pudo decodificar el archivo de audio.');
      } finally {
        setIsDecoding(false);
      }
    },
    [libraryOpenFor, handleLoadTrack]
  );

  const handleUploadCustomSample = useCallback(async (index: number, file: File) => {
    setErrorToast(null);
    try {
      const updated = await djEngine.setCustomSample(index, file);
      setSamplerPads((prev) => prev.map((p, i) => (i === index ? updated : p)));
    } catch {
      setErrorToast('No se pudo cargar el archivo de sample. Usa MP3, WAV o OGG.');
    }
  }, []);

  const handleUpdatePadMeta = useCallback((index: number, label: string, color: string) => {
    setSamplerPads((prev) =>
      prev.map((p, i) => (i === index ? { ...p, label: label.toUpperCase(), color } : p))
    );
    void djEngine.updateCustomSampleMeta(index, label, color);
  }, []);

  const handleResetSamplePad = useCallback(async (index: number) => {
    const restored = await djEngine.resetCustomSample(index);
    setSamplerPads((prev) => prev.map((p, i) => (i === index ? restored : p)));
  }, []);

  const handleRecordToggle = useCallback(async () => {
    if (mixer.isRecording) {
      const url = await djEngine.stopRecording();
      setMixer((p) => ({ ...p, isRecording: false, recordedUrl: url }));
    } else {
      if (mixer.recordedUrl) URL.revokeObjectURL(mixer.recordedUrl);
      const started = await djEngine.startRecording();
      if (started) {
        setMixer((p) => ({ ...p, isRecording: true, recordingDuration: 0, recordedUrl: null }));
      } else {
        setErrorToast('La grabación no está soportada en este navegador.');
      }
    }
  }, [mixer.isRecording, mixer.recordedUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handlePlayToggle('A');
      } else if (e.code === 'Enter') {
        e.preventDefault();
        handlePlayToggle('B');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayToggle]);

  const renderDeckHeaderBlock = (deck: DeckState, accentColor: string, compact = false) => {
    const bpmText = deck.track
      ? (deck.track.bpm * (1 + deck.pitchPercent / 100)).toFixed(0)
      : '--';

    const loadBtn = (
      <button
        type="button"
        onClick={() => setLibraryOpenFor(deck.id)}
        className={`flex flex-col items-center justify-center rounded-lg border border-[#323846] bg-gradient-to-b from-[#252A36] to-[#14171E] text-slate-200 active:scale-95 transition-all shrink-0 shadow ${
          compact ? 'h-9 w-9' : 'h-10 w-11'
        }`}
        style={{ borderColor: undefined }}
        title={`Cargar canción en Deck ${deck.id}`}
      >
        <Plus className="w-3.5 h-3.5 text-slate-300" />
        <span className="text-[7px] font-bold tracking-wider text-slate-400">LOAD</span>
      </button>
    );

    const bpmBox = (
      <div
        className={`flex flex-col items-center justify-center rounded-lg border border-[#2C313E] bg-[#0D0F14] shrink-0 ${
          compact ? 'h-9 w-10' : 'h-10 w-11'
        }`}
      >
        <span className="font-mono-num text-[11px] font-bold text-white leading-none">
          {bpmText}
        </span>
        <span className="text-[7px] font-semibold text-slate-400 mt-0.5">BPM</span>
      </div>
    );

    const trackInfo = (
      <div
        onClick={() => setLibraryOpenFor(deck.id)}
        className="flex-1 min-w-0 cursor-pointer flex flex-col justify-between gap-0.5"
      >
        <div className="flex items-baseline justify-between gap-1.5">
          <div className="truncate text-[11px] sm:text-xs font-bold text-white">
            {deck.track ? deck.track.title : 'Sin pista'}
          </div>
          <span className="font-mono-num text-[10px] font-semibold text-slate-300 shrink-0">
            {deck.track ? formatShortTime(deck.track.duration - deck.currentTime) : '0:00'}
          </span>
        </div>
        <div className="h-4 sm:h-5 overflow-hidden rounded border border-[#282D3A]">
          <OverviewWaveform
            deck={deck}
            accentColor={accentColor}
            onSeek={(t) => handleSeek(deck.id, t)}
          />
        </div>
      </div>
    );

    return (
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        {deck.id === 'A' ? (
          <>
            {loadBtn}
            {trackInfo}
            {!isPortrait && bpmBox}
          </>
        ) : (
          <>
            {!isPortrait && bpmBox}
            {trackInfo}
            {loadBtn}
          </>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 h-[100dvh] w-screen overflow-hidden bg-[#060709] text-slate-100 flex flex-col select-none"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* TOP HARDWARE HEADER BAR */}
      <header
        className="flex items-center justify-between gap-1.5 sm:gap-2 border-b border-[#2B303D] px-2 py-1 shrink-0"
        style={{ background: 'linear-gradient(180deg, #1E222B 0%, #111318 100%)' }}
      >
        {isPortrait ? (
          <>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-display text-base font-bold tracking-tight text-white">
                DeckGrid<span className="text-[#00A8FF]">DJ</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <PWAInstallButton />
              <button
                type="button"
                onClick={handleRecordToggle}
                className={`flex h-8 items-center gap-1 rounded-md border px-2 text-[10px] font-bold transition-colors ${
                  mixer.isRecording
                    ? 'border-red-500 bg-red-500/20 text-red-300'
                    : 'border-[#323846] bg-[#161921] text-slate-200 hover:text-white'
                }`}
                title="Grabar mezcla Master"
                aria-label="Grabar mezcla"
              >
                {mixer.isRecording ? (
                  <>
                    <Square className="w-2.5 h-2.5 fill-red-500 text-red-500" />
                    <span className="font-mono-num">
                      {Math.floor(mixer.recordingDuration / 60)}:
                      {String(mixer.recordingDuration % 60).padStart(2, '0')}
                    </span>
                  </>
                ) : (
                  <>
                    <Circle className="w-2.5 h-2.5 fill-red-500 text-red-500" />
                    <span>REC</span>
                  </>
                )}
              </button>
              {mixer.recordedUrl && (
                <a
                  href={mixer.recordedUrl}
                  download={`DeckGrid-Set-${new Date().toISOString().slice(0, 10)}.webm`}
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500 text-slate-950"
                  title="Descargar grabación"
                  aria-label="Descargar grabación"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#323846] bg-[#161921] text-slate-300 hover:text-white"
                title="Ajustes, Samples y Grabación"
                aria-label="Ajustes"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            {renderDeckHeaderBlock(deckA, '#00A8FF', isCompactLandscape)}
            <div className="flex items-center gap-1.5 px-1 shrink-0">
              <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white leading-none">
                DeckGrid<span className="text-[#00A8FF]">DJ</span>
              </span>
              <PWAInstallButton compact />
            </div>
            {renderDeckHeaderBlock(deckB, '#FF6B00', isCompactLandscape)}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleRecordToggle}
                className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 font-bold transition-all active:scale-95 shrink-0 ${
                  isCompactLandscape ? 'h-9 text-[9px]' : 'h-10 text-[10px]'
                } ${
                  mixer.isRecording
                    ? 'border-red-500 bg-red-500/20 text-red-300'
                    : 'border-[#323846] bg-[#161921] text-slate-200 hover:text-white'
                }`}
                title="Grabar mezcla Master"
                aria-label="Grabar mezcla"
              >
                {mixer.isRecording ? (
                  <>
                    <Square className="w-2.5 h-2.5 fill-red-500 text-red-500" />
                    <span className="font-mono-num">
                      {Math.floor(mixer.recordingDuration / 60)}:
                      {String(mixer.recordingDuration % 60).padStart(2, '0')}
                    </span>
                  </>
                ) : (
                  <>
                    <Circle className="w-2.5 h-2.5 fill-red-500 text-red-500" />
                    <span>REC</span>
                  </>
                )}
              </button>
              {mixer.recordedUrl && (
                <a
                  href={mixer.recordedUrl}
                  download={`DeckGrid-Set-${new Date().toISOString().slice(0, 10)}.webm`}
                  className={`flex items-center justify-center rounded-lg bg-emerald-500 text-slate-950 shrink-0 ${
                    isCompactLandscape ? 'h-9 w-8' : 'h-10 w-9'
                  }`}
                  title="Descargar grabación"
                  aria-label="Descargar grabación"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className={`flex items-center justify-center rounded-lg border border-[#323846] bg-[#161921] text-slate-300 hover:text-white active:scale-95 transition-all shrink-0 ${
                  isCompactLandscape ? 'h-9 w-8' : 'h-10 w-9'
                }`}
                title="Ajustes, Samples y Grabación"
                aria-label="Ajustes"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </header>

      {/* Portrait Track Load Strip */}
      {isPortrait && (
        <div className="flex items-center gap-2 border-b border-[#222633] bg-[#0D0F14] px-2 py-1 shrink-0">
          {renderDeckHeaderBlock(deckA, '#00A8FF', true)}
          <div className="w-[1px] h-7 bg-[#262A36] shrink-0" />
          {renderDeckHeaderBlock(deckB, '#FF6B00', true)}
        </div>
      )}

      {/* Error Toast */}
      {errorToast && (
        <div className="bg-red-500/20 border-b border-red-500/40 px-3 py-1 text-xs text-red-200 flex items-center justify-between shrink-0">
          <span>{errorToast}</span>
          <button type="button" onClick={() => setErrorToast(null)} className="underline ml-2">
            Cerrar
          </button>
        </div>
      )}

      {/* MIDDLE STAGE: Adapts cleanly between Horizontal & Vertical */}
      {isPortrait ? (
        <main className="flex-1 min-h-0 flex flex-col bg-[#050608] overflow-hidden">
          {/* Top Waveforms Stack */}
          <div className="h-20 border-b border-[#262A36] shrink-0">
            <ParallelWaveforms deckA={deckA} deckB={deckB} onSeek={handleSeek} />
          </div>

          {/* Inline EQ, Filter, FX & VU Meters */}
          <CenterMiniMixer
            deckA={deckA}
            deckB={deckB}
            mixer={mixer}
            onDeckKnob={handleDeckKnob}
            onFxChange={handleFxChange}
          />

          {/* Side-by-Side Dual Complete Platters */}
          <div className="flex-1 min-h-[116px] grid grid-cols-2 gap-1 p-0.5 sm:p-1">
            <DeckPlatterPod
              deck={deckA}
              side="left"
              accentColor="#00A8FF"
              compactPortrait
              onScratchStart={() => djEngine.startScratch('A')}
              onScratchDelta={(dt) => djEngine.scratchDelta('A', dt)}
              onScratchEnd={() => djEngine.endScratch('A')}
              onNudge={(f) => handleNudge('A', f)}
              onToggleKeyLock={() => setDeck('A', (p) => ({ ...p, keyLock: !p.keyLock }))}
              onToggleSlip={() => setDeck('A', (p) => ({ ...p, slipMode: !p.slipMode }))}
              onSync={() => handleSync('A')}
              onVolumeChange={(v) => handleDeckVolume('A', v)}
              onPitchChange={(pct) => handlePitchChange('A', pct)}
            />
            <DeckPlatterPod
              deck={deckB}
              side="right"
              accentColor="#FF6B00"
              compactPortrait
              onScratchStart={() => djEngine.startScratch('B')}
              onScratchDelta={(dt) => djEngine.scratchDelta('B', dt)}
              onScratchEnd={() => djEngine.endScratch('B')}
              onNudge={(f) => handleNudge('B', f)}
              onToggleKeyLock={() => setDeck('B', (p) => ({ ...p, keyLock: !p.keyLock }))}
              onToggleSlip={() => setDeck('B', (p) => ({ ...p, slipMode: !p.slipMode }))}
              onSync={() => handleSync('B')}
              onVolumeChange={(v) => handleDeckVolume('B', v)}
              onPitchChange={(pct) => handlePitchChange('B', pct)}
            />
          </div>
        </main>
      ) : (
        <main className="relative flex-1 min-h-0 flex items-stretch bg-[#050608] overflow-hidden">
          <div className="p-0.5 sm:p-1 z-10 shrink-0 h-full min-h-0 w-[31%] md:w-[33%] lg:w-[34%]">
            <DeckPlatterPod
              deck={deckA}
              side="left"
              accentColor="#00A8FF"
              onScratchStart={() => djEngine.startScratch('A')}
              onScratchDelta={(dt) => djEngine.scratchDelta('A', dt)}
              onScratchEnd={() => djEngine.endScratch('A')}
              onNudge={(f) => handleNudge('A', f)}
              onToggleKeyLock={() => setDeck('A', (p) => ({ ...p, keyLock: !p.keyLock }))}
              onToggleSlip={() => setDeck('A', (p) => ({ ...p, slipMode: !p.slipMode }))}
              onSync={() => handleSync('A')}
              onVolumeChange={(v) => handleDeckVolume('A', v)}
              onPitchChange={(pct) => handlePitchChange('A', pct)}
            />
          </div>

          <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0">
              <ParallelWaveforms deckA={deckA} deckB={deckB} onSeek={handleSeek} />
            </div>
            <CenterMiniMixer
              deckA={deckA}
              deckB={deckB}
              mixer={mixer}
              onDeckKnob={handleDeckKnob}
              onFxChange={handleFxChange}
            />
          </div>

          <div className="p-0.5 sm:p-1 z-10 shrink-0 h-full min-h-0 w-[31%] md:w-[33%] lg:w-[34%]">
            <DeckPlatterPod
              deck={deckB}
              side="right"
              accentColor="#FF6B00"
              onScratchStart={() => djEngine.startScratch('B')}
              onScratchDelta={(dt) => djEngine.scratchDelta('B', dt)}
              onScratchEnd={() => djEngine.endScratch('B')}
              onNudge={(f) => handleNudge('B', f)}
              onToggleKeyLock={() => setDeck('B', (p) => ({ ...p, keyLock: !p.keyLock }))}
              onToggleSlip={() => setDeck('B', (p) => ({ ...p, slipMode: !p.slipMode }))}
              onSync={() => handleSync('B')}
              onVolumeChange={(v) => handleDeckVolume('B', v)}
              onPitchChange={(pct) => handlePitchChange('B', pct)}
            />
          </div>
        </main>
      )}

      {/* BOTTOM CONSOLE BAR */}
      <BottomConsoleBar
        deckA={deckA}
        deckB={deckB}
        mixer={mixer}
        samplerPads={samplerPads}
        isPortrait={isPortrait}
        isCompactLandscape={isCompactLandscape}
        onPlayToggle={handlePlayToggle}
        onCuePress={handleCuePress}
        onCueRelease={handleCueRelease}
        onSync={handleSync}
        onAutoLoop4Toggle={(id) => handleAutoLoopTap(id, 4)}
        onCrossfader={handleCrossfader}
        onOpenMixerModal={(id) => setMixerModalDeck(id)}
        onOpenSamplerEditor={() => setSamplerEditorOpen(true)}
        onPadModeCycle={handlePadModeCycle}
        onHotCueTap={handleHotCueTap}
        onAutoLoopTap={handleAutoLoopTap}
        onRollDown={handleRollDown}
        onRollUp={handleRollUp}
        onSamplerTap={(idx) => djEngine.triggerSamplerPad(idx)}
      />

      {/* OVERLAY MODALS */}
      <LibraryModal
        open={libraryOpenFor !== null}
        tracks={tracks}
        deckATrackId={deckA.track?.id || null}
        deckBTrackId={deckB.track?.id || null}
        targetDeck={libraryOpenFor}
        isDecoding={isDecoding}
        onClose={() => setLibraryOpenFor(null)}
        onLoadTrack={handleLoadTrack}
        onUploadFiles={handleUploadFiles}
      />

      <MixerEQModal
        open={mixerModalDeck !== null}
        focusDeck={mixerModalDeck || 'A'}
        deckA={deckA}
        deckB={deckB}
        mixer={mixer}
        onClose={() => setMixerModalDeck(null)}
        onDeckKnob={handleDeckKnob}
        onMasterVolume={(v) => {
          djEngine.setMasterVolume(v);
          setMixer((p) => ({ ...p, masterVolume: v }));
        }}
        onSamplerVolume={(v) => {
          djEngine.setSamplerVolume(v);
          setMixer((p) => ({ ...p, samplerVolume: v }));
        }}
        onFxChange={handleFxChange}
      />

      <SamplerEditorModal
        open={samplerEditorOpen}
        pads={samplerPads}
        onClose={() => setSamplerEditorOpen(false)}
        onPreviewPad={(idx) => djEngine.triggerSamplerPad(idx)}
        onUploadSample={handleUploadCustomSample}
        onUpdatePadMeta={handleUpdatePadMeta}
        onResetPad={handleResetSamplePad}
      />

      <SettingsModal
        open={settingsOpen}
        mixer={mixer}
        pitchRange={deckA.pitchRange}
        onClose={() => setSettingsOpen(false)}
        onCrossfaderCurve={handleCrossfaderCurve}
        onCyclePitchRange={handleCyclePitchRange}
        onRecordToggle={handleRecordToggle}
        onOpenSamplerEditor={() => setSamplerEditorOpen(true)}
      />

      <OfflineIndicator />
    </div>
  );
}
