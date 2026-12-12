import React, { useRef, useState } from 'react';
import { Pause, Pencil, Play, Repeat, SlidersVertical } from 'lucide-react';
import {
  AUTO_LOOP_BEATS,
  AUTO_LOOP_LABELS,
  DeckId,
  DeckState,
  HOT_CUE_COLORS,
  MixerState,
  PadMode,
  SamplerPadDef,
} from '../types/dj';

interface BottomConsoleBarProps {
  deckA: DeckState;
  deckB: DeckState;
  mixer: MixerState;
  samplerPads: SamplerPadDef[];
  isPortrait: boolean;
  isCompactLandscape?: boolean;
  onPlayToggle: (deckId: DeckId) => void;
  onCuePress: (deckId: DeckId) => void;
  onCueRelease: (deckId: DeckId) => void;
  onSync: (deckId: DeckId) => void;
  onAutoLoop4Toggle: (deckId: DeckId) => void;
  onCrossfader: (val: number) => void;
  onOpenMixerModal: (deckId: DeckId) => void;
  onOpenSamplerEditor: () => void;
  onPadModeCycle: (deckId: DeckId) => void;
  onHotCueTap: (deckId: DeckId, index: number) => void;
  onAutoLoopTap: (deckId: DeckId, beats: number) => void;
  onRollDown: (deckId: DeckId, index: number, beats: number) => void;
  onRollUp: (deckId: DeckId) => void;
  onSamplerTap: (index: number) => void;
}

const PAD_MODE_LABEL: Record<PadMode, string> = {
  sampler: 'SAMPLER',
  hotcue: 'HOT CUE',
  loop: 'AUTO LOOP',
  roll: 'BEAT ROLL',
};

export const BottomConsoleBar: React.FC<BottomConsoleBarProps> = ({
  deckA,
  deckB,
  mixer,
  samplerPads,
  isPortrait,
  isCompactLandscape = false,
  onPlayToggle,
  onCuePress,
  onCueRelease,
  onSync,
  onAutoLoop4Toggle,
  onCrossfader,
  onOpenMixerModal,
  onOpenSamplerEditor,
  onPadModeCycle,
  onHotCueTap,
  onAutoLoopTap,
  onRollDown,
  onRollUp,
  onSamplerTap,
}) => {
  const [pageA, setPageA] = useState<0 | 1>(0);
  const [pageB, setPageB] = useState<0 | 1>(0);
  const [portraitPadDeck, setPortraitPadDeck] = useState<DeckId>('A');

  const cfRef = useRef<HTMLDivElement | null>(null);
  const cfDraggingRef = useRef(false);
  const lastCfTapRef = useRef(0);

  const updateCf = (clientX: number) => {
    const el = cfRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const val = ratio * 2 - 1;
    onCrossfader(Math.abs(val) < 0.04 ? 0 : val);
  };

  const renderTransportCluster = (deck: DeckState, side: 'left' | 'right', compact = false) => {
    const btnSize = compact ? 'h-8 w-8' : 'h-10 w-10 sm:h-11 sm:w-11';
    const eqBtn = (
      <button
        type="button"
        onClick={() => onOpenMixerModal(deck.id)}
        className={`flex ${btnSize} items-center justify-center rounded-full border border-[#3B4252] bg-gradient-to-b from-[#2A2F3A] to-[#161921] text-slate-200 hover:border-slate-400 active:scale-95 transition-transform shadow-md shrink-0`}
        title={`EQ / Filtros / FX Deck ${deck.id}`}
        aria-label={`EQ y FX Deck ${deck.id}`}
      >
        <SlidersVertical className="w-4 h-4" />
      </button>
    );

    const playBtn = (
      <button
        type="button"
        onClick={() => onPlayToggle(deck.id)}
        disabled={!deck.track}
        className={`flex ${btnSize} items-center justify-center rounded-full border active:scale-95 transition-all shadow-md shrink-0 disabled:opacity-40 ${
          deck.isPlaying
            ? 'border-emerald-400 bg-emerald-500 text-slate-950 shadow-[0_0_14px_rgba(16,185,129,0.5)]'
            : 'border-[#3B4252] bg-gradient-to-b from-[#2A2F3A] to-[#161921] text-white hover:border-emerald-400/70'
        }`}
        aria-label={`Play / Pause Deck ${deck.id}`}
      >
        {deck.isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </button>
    );

    const cueBtn = (
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onCuePress(deck.id);
        }}
        onPointerUp={() => onCueRelease(deck.id)}
        onPointerLeave={() => onCueRelease(deck.id)}
        onPointerCancel={() => onCueRelease(deck.id)}
        disabled={!deck.track}
        className={`touch-none-control flex ${btnSize} items-center justify-center rounded-full border text-[10px] font-bold active:scale-95 transition-all shadow-md shrink-0 disabled:opacity-40 ${
          deck.isCuePreviewing
            ? 'border-amber-400 bg-amber-500 text-slate-950'
            : 'border-[#3B4252] bg-gradient-to-b from-[#2A2F3A] to-[#161921] text-slate-200 hover:border-amber-400/70'
        }`}
      >
        CUE
      </button>
    );

    const syncBtn = (
      <button
        type="button"
        onClick={() => onSync(deck.id)}
        disabled={!deck.track}
        className={`flex ${btnSize} items-center justify-center rounded-full border border-[#3B4252] bg-gradient-to-b from-[#2A2F3A] to-[#161921] text-[10px] font-bold text-slate-200 hover:border-[#00A8FF] active:scale-95 transition-all shadow-md shrink-0 disabled:opacity-40`}
      >
        SYNC
      </button>
    );

    const loopBtn = (
      <button
        type="button"
        onClick={() => onAutoLoop4Toggle(deck.id)}
        disabled={!deck.track}
        className={`flex flex-col ${btnSize} items-center justify-center rounded-full border active:scale-95 transition-all shadow-md shrink-0 disabled:opacity-40 ${
          deck.loop.active
            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-300'
            : 'border-[#3B4252] bg-gradient-to-b from-[#2A2F3A] to-[#161921] text-slate-200 hover:border-emerald-400/70'
        }`}
        title="Auto Loop 4 Beats"
      >
        <Repeat className="w-3 h-3" />
        <span className="font-mono-num text-[8px] font-bold leading-none mt-0.5">
          {deck.loop.active && deck.loop.beats ? deck.loop.beats : '4'}
        </span>
      </button>
    );

    return (
      <div className="flex items-center gap-1 sm:gap-2">
        {side === 'left' ? (
          <>
            {eqBtn}
            {playBtn}
            {cueBtn}
            {syncBtn}
            {loopBtn}
          </>
        ) : (
          <>
            {loopBtn}
            {syncBtn}
            {cueBtn}
            {playBtn}
            {eqBtn}
          </>
        )}
      </div>
    );
  };

  const renderCrossfader = (fullWidth = false) => (
    <div
      ref={cfRef}
      role="slider"
      aria-label="Crossfader"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={Number(mixer.crossfader.toFixed(2))}
      onPointerDown={(e) => {
        e.preventDefault();
        const now = Date.now();
        if (now - lastCfTapRef.current < 280) {
          onCrossfader(0);
          lastCfTapRef.current = 0;
          return;
        }
        lastCfTapRef.current = now;
        cfDraggingRef.current = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        updateCf(e.clientX);
      }}
      onPointerMove={(e) => {
        if (cfDraggingRef.current) updateCf(e.clientX);
      }}
      onPointerUp={(e) => {
        cfDraggingRef.current = false;
        try {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerCancel={() => {
        cfDraggingRef.current = false;
      }}
      onDoubleClick={() => onCrossfader(0)}
      className={`touch-none-control relative h-9 sm:h-10 rounded-xl border border-[#2B303C] bg-[#08090C] px-3 flex items-center cursor-ew-resize shadow-inner ${
        fullWidth ? 'w-full' : 'flex-1 min-w-[72px] max-w-[240px]'
      }`}
      title="Crossfader (Doble toque para centrar)"
    >
      <div className="h-[2px] w-full bg-[#1C2029]" />
      <div className="pointer-events-none absolute left-1/2 top-2 bottom-2 -translate-x-1/2 w-[1px] bg-slate-700" />
      <div
        className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-7 sm:h-8 w-8 rounded-md border border-slate-300 shadow-lg flex items-center justify-center"
        style={{
          left: `${((mixer.crossfader + 1) / 2) * 78 + 11}%`,
          background: 'linear-gradient(180deg, #E2E8F0 0%, #94A3B8 55%, #CBD5E1 100%)',
        }}
      >
        <div className="h-4 sm:h-5 w-[2px] rounded-full bg-white shadow-sm" />
      </div>
    </div>
  );

  const renderPadBank = (
    deck: DeckState,
    side: 'left' | 'right',
    page: 0 | 1,
    setPage: React.Dispatch<React.SetStateAction<0 | 1>>
  ) => {
    const startIdx = page * 4;
    const indices = [startIdx, startIdx + 1, startIdx + 2, startIdx + 3];

    const padH = isCompactLandscape ? 'h-8' : 'h-10 sm:h-11';
    const modeSelector = (
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onPadModeCycle(deck.id)}
          className={`flex flex-col items-center justify-center ${padH} ${
            isCompactLandscape ? 'w-12' : 'w-14 sm:w-16'
          } rounded-lg border border-[#323846] bg-[#161921] px-1 hover:border-slate-400 active:scale-95 transition-all shrink-0`}
          title="Cambiar modo de Pads (Sampler / Hot Cue / Loop / Roll)"
        >
          <span className="text-[7px] sm:text-[8px] font-semibold tracking-wider text-slate-400 leading-none">
            PADS
          </span>
          <span className="mt-0.5 text-[8px] sm:text-[10px] font-bold text-white leading-none whitespace-nowrap">
            {PAD_MODE_LABEL[deck.padMode]}
          </span>
        </button>

        {deck.padMode === 'sampler' && (
          <button
            type="button"
            onClick={onOpenSamplerEditor}
            className={`flex ${padH} ${
              isCompactLandscape ? 'w-7' : 'w-8'
            } items-center justify-center rounded-lg border border-[#323846] bg-[#161921] text-slate-300 hover:border-[#00A8FF] hover:text-white active:scale-95 transition-all shrink-0`}
            title="Editar sonidos de Samples"
            aria-label="Editar sonidos de Samples"
          >
            <Pencil className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </button>
        )}
      </div>
    );

    const pageDots = (
      <button
        type="button"
        onClick={() => setPage((p) => (p === 0 ? 1 : 0))}
        className={`flex flex-col items-center justify-center gap-1 ${padH} w-4 sm:w-5 rounded hover:bg-[#1E222D] shrink-0`}
        title="Cambiar página de pads (1-4 / 5-8)"
        aria-label="Cambiar página de pads"
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            page === 0 ? 'bg-[#00A8FF]' : 'bg-slate-600'
          }`}
        />
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            page === 1 ? 'bg-[#00A8FF]' : 'bg-slate-600'
          }`}
        />
      </button>
    );

    const pads = (
      <div className="grid grid-cols-4 gap-1 sm:gap-1.5 flex-1 min-w-0">
        {indices.map((idx) => {
          if (deck.padMode === 'sampler') {
            const pad = samplerPads[idx];
            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onSamplerTap(idx);
                }}
                className={`touch-none-control ${padH} min-w-0 w-full rounded-lg border-2 px-1 flex items-center justify-center active:scale-95 transition-transform shadow-inner overflow-hidden`}
                style={{
                  borderColor: pad.color,
                  background: `linear-gradient(180deg, ${pad.color}40 0%, ${pad.color}1F 100%)`,
                }}
              >
                <span className="truncate text-[9px] sm:text-[11px] font-bold text-white drop-shadow">
                  {pad.label}
                </span>
              </button>
            );
          }

          if (deck.padMode === 'hotcue') {
            const cue = deck.hotCues[idx];
            const c = HOT_CUE_COLORS[idx];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onHotCueTap(deck.id, idx)}
                disabled={!deck.track}
                className={`${padH} min-w-0 w-full rounded-lg border-2 px-1 flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40 overflow-hidden`}
                style={{
                  borderColor: cue ? c : '#343947',
                  background: cue
                    ? `linear-gradient(180deg, ${c}4D 0%, ${c}22 100%)`
                    : '#181B22',
                }}
              >
                <span className="truncate font-mono-num text-[9px] sm:text-[11px] font-bold text-white">
                  {cue ? `CUE ${idx + 1}` : '+'}
                </span>
              </button>
            );
          }

          if (deck.padMode === 'loop') {
            const beats = AUTO_LOOP_BEATS[idx];
            const active = deck.loop.active && deck.loop.beats === beats;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onAutoLoopTap(deck.id, beats)}
                disabled={!deck.track}
                className={`${padH} min-w-0 w-full rounded-lg border-2 font-mono-num text-[9px] sm:text-[11px] font-bold active:scale-95 transition-all disabled:opacity-40 truncate px-0.5 ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/30 text-white'
                    : 'border-[#384152] bg-[#181B22] text-slate-200'
                }`}
              >
                {AUTO_LOOP_LABELS[idx]} B
              </button>
            );
          }

          const beats = AUTO_LOOP_BEATS[idx];
          const active = deck.rollActiveIndex === idx;
          return (
            <button
              key={idx}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onRollDown(deck.id, idx, beats);
              }}
              onPointerUp={() => onRollUp(deck.id)}
              onPointerLeave={() => onRollUp(deck.id)}
              onPointerCancel={() => onRollUp(deck.id)}
              disabled={!deck.track}
              className={`touch-none-control ${padH} min-w-0 w-full rounded-lg border-2 font-mono-num text-[9px] sm:text-[10px] font-bold active:scale-95 transition-all disabled:opacity-40 truncate px-0.5 ${
                active
                  ? 'border-sky-400 bg-sky-500/35 text-white'
                  : 'border-[#384152] bg-[#181B22] text-slate-200'
              }`}
            >
              R {AUTO_LOOP_LABELS[idx]}
            </button>
          );
        })}
      </div>
    );

    return (
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        {side === 'left' ? (
          <>
            {modeSelector}
            <div className="flex items-center gap-1 flex-1 rounded-xl border border-[#2C313E] bg-[#111318] p-1 min-w-0">
              {pads}
              {pageDots}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1 flex-1 rounded-xl border border-[#2C313E] bg-[#111318] p-1 min-w-0">
              {pageDots}
              {pads}
            </div>
            {modeSelector}
          </>
        )}
      </div>
    );
  };

  if (isPortrait) {
    const activePadDeck = portraitPadDeck === 'A' ? deckA : deckB;
    const activePage = portraitPadDeck === 'A' ? pageA : pageB;
    const setActivePage = portraitPadDeck === 'A' ? setPageA : setPageB;

    return (
      <div
        className="w-full border-t border-[#2E3442] px-2 py-1.5 flex flex-col gap-1.5 shrink-0"
        style={{ background: 'linear-gradient(180deg, #1E222B 0%, #101217 100%)' }}
      >
        {/* Row 1: Dual Transport A & B */}
        <div className="flex items-center justify-between gap-2">
          {renderTransportCluster(deckA, 'left', true)}
          {renderTransportCluster(deckB, 'right', true)}
        </div>

        {/* Row 2: Full-Width Crossfader */}
        <div className="px-2">{renderCrossfader(true)}</div>

        {/* Row 3: Unified Portrait Pad Bank with A/B target toggle & Sample Editor */}
        <div className="flex items-center gap-1.5">
          <div className="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPortraitPadDeck((d) => (d === 'A' ? 'B' : 'A'))}
              className="rounded border border-[#323846] bg-[#161921] px-2 py-0.5 font-mono-num text-[9px] font-bold"
              style={{ color: portraitPadDeck === 'A' ? '#00A8FF' : '#FF6B00' }}
            >
              DECK {portraitPadDeck}
            </button>
          </div>
          {renderPadBank(activePadDeck, 'left', activePage, setActivePage)}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full border-t border-[#2E3442] px-1.5 sm:px-3 flex flex-col shrink-0 ${
        isCompactLandscape ? 'py-1 gap-1' : 'py-1.5 gap-1.5'
      }`}
      style={{
        background: 'linear-gradient(180deg, #1E222B 0%, #101217 100%)',
      }}
    >
      {/* Row 1: Transport Clusters + Center Crossfader */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-3">
        {renderTransportCluster(deckA, 'left', isCompactLandscape)}
        {renderCrossfader(false)}
        {renderTransportCluster(deckB, 'right', isCompactLandscape)}
      </div>

      {/* Row 2: 4+4 Performance Pads + Mode Switchers */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-4">
        {renderPadBank(deckA, 'left', pageA, setPageA)}
        {renderPadBank(deckB, 'right', pageB, setPageB)}
      </div>
    </div>
  );
};
