import React, { useRef, useState } from 'react';
import { DeckState } from '../types/dj';
import { JogWheel } from './JogWheel';

interface DeckPlatterPodProps {
  deck: DeckState;
  side: 'left' | 'right';
  accentColor: string;
  compactPortrait?: boolean;
  onScratchStart: () => void;
  onScratchDelta: (delta: number) => void;
  onScratchEnd: () => void;
  onNudge: (factor: number) => void;
  onToggleKeyLock: () => void;
  onToggleSlip: () => void;
  onSync: () => void;
  onVolumeChange: (val: number) => void;
  onPitchChange: (percent: number) => void;
}

export const DeckPlatterPod: React.FC<DeckPlatterPodProps> = ({
  deck,
  side,
  accentColor,
  compactPortrait = false,
  onScratchStart,
  onScratchDelta,
  onScratchEnd,
  onNudge,
  onToggleKeyLock,
  onToggleSlip,
  onSync,
  onVolumeChange,
  onPitchChange,
}) => {
  const [sliderMode, setSliderMode] = useState<'VOL' | 'BPM'>('VOL');
  const [quantize, setQuantize] = useState(true);
  const faderTrackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastTapRef = useRef(0);

  const updateSliderFromPointer = (clientY: number) => {
    const el = faderTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratioFromBottom = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    if (sliderMode === 'VOL') {
      onVolumeChange(ratioFromBottom);
    } else {
      const ratioFromTop = 1 - ratioFromBottom;
      const pct = (ratioFromTop * 2 - 1) * deck.pitchRange;
      onPitchChange(Math.abs(pct) < 0.25 ? 0 : Number(pct.toFixed(2)));
    }
  };

  const sliderPosRatio =
    sliderMode === 'VOL'
      ? deck.volume
      : 1 - (deck.pitchPercent / deck.pitchRange + 1) / 2;

  const sliderBlock = (
    <div className="flex flex-col items-center justify-between h-full py-0.5 gap-1 shrink-0">
      {/* VOL / BPM Mode Pill */}
      <button
        type="button"
        onClick={() => setSliderMode((m) => (m === 'VOL' ? 'BPM' : 'VOL'))}
        className={`flex flex-col items-center justify-center rounded-full border border-[#3B4252] bg-gradient-to-b from-[#2A2F3A] to-[#171A21] shadow-inner ${
          compactPortrait ? 'px-1.5 py-0.5 min-w-[34px]' : 'px-2 py-0.5 min-w-[42px]'
        }`}
        title="Cambiar slider entre Volumen y Pitch BPM"
      >
        <span
          className={`font-bold leading-tight ${compactPortrait ? 'text-[8px]' : 'text-[9px]'} ${
            sliderMode === 'VOL' ? 'text-[#00A8FF]' : 'text-slate-400'
          }`}
        >
          VOL
        </span>
        <span
          className={`font-bold leading-tight ${compactPortrait ? 'text-[8px]' : 'text-[9px]'} ${
            sliderMode === 'BPM' ? 'text-[#00A8FF]' : 'text-slate-400'
          }`}
        >
          BPM
        </span>
      </button>

      {/* Hardware Vertical Notched Fader */}
      <div
        ref={faderTrackRef}
        role="slider"
        aria-label={sliderMode === 'VOL' ? `Volumen Deck ${deck.id}` : `Pitch Deck ${deck.id}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(sliderPosRatio * 100)}
        onPointerDown={(e) => {
          e.preventDefault();
          const now = Date.now();
          if (now - lastTapRef.current < 280) {
            if (sliderMode === 'VOL') onVolumeChange(0.85);
            else onPitchChange(0);
            lastTapRef.current = 0;
            return;
          }
          lastTapRef.current = now;
          draggingRef.current = true;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          updateSliderFromPointer(e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateSliderFromPointer(e.clientY);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className={`touch-none-control relative flex-1 min-h-[48px] cursor-ns-resize flex items-center justify-center ${
          compactPortrait ? 'w-8' : 'w-9'
        }`}
      >
        {/* Dual-Column LED VU Meter Fader Slot */}
        <div className="relative h-full w-6 sm:w-7 rounded-md bg-[#06070A] border border-[#2C313E] p-[3px] flex gap-[2px] shadow-inner overflow-hidden">
          {[0, 1].map((col) => {
            const totalSegs = 18;
            const colLevel = Math.max(0, Math.min(1, deck.vuLevel * (col === 0 ? 1 : 0.94)));
            const activeSegs = Math.round(colLevel * totalSegs);
            return (
              <div key={col} className="flex-1 flex flex-col-reverse gap-[1.5px]">
                {Array.from({ length: totalSegs }).map((_, idx) => {
                  const isLit = idx < activeSegs;
                  const segColor =
                    idx >= 15
                      ? 'bg-[#FF3B30] shadow-[0_0_4px_rgba(255,59,48,0.75)]'
                      : idx >= 12
                        ? 'bg-[#FACC15] shadow-[0_0_4px_rgba(250,204,21,0.65)]'
                        : 'bg-[#1EF25E] shadow-[0_0_4px_rgba(30,242,94,0.65)]';
                  return (
                    <div
                      key={idx}
                      className={`w-full flex-1 rounded-[1px] transition-colors duration-75 ${
                        isLit ? segColor : 'bg-[#1D212C]'
                      }`}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>

        <div
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 h-4 sm:h-5 rounded-md border border-slate-300 shadow-lg flex items-center justify-center ${
            compactPortrait ? 'w-7' : 'w-8'
          }`}
          style={{
            bottom: `calc(${Math.max(0.08, Math.min(0.92, sliderPosRatio)) * 100}% - 9px)`,
            background: 'linear-gradient(180deg, #E2E8F0 0%, #94A3B8 55%, #CBD5E1 100%)',
          }}
        >
          <div className="h-[2px] w-4 rounded-full bg-white shadow-sm" />
        </div>
      </div>

      {/* - | + Pitch Bend Nudge Buttons */}
      <div className="flex items-center rounded-md border border-[#323846] bg-[#161921] overflow-hidden shadow">
        <button
          type="button"
          onPointerDown={() => onNudge(-0.05)}
          onPointerUp={() => onNudge(0)}
          onPointerLeave={() => onNudge(0)}
          onPointerCancel={() => onNudge(0)}
          className={`touch-none-control flex items-center justify-center font-bold text-slate-200 hover:bg-[#232836] active:bg-[#00A8FF]/30 border-r border-[#323846] ${
            compactPortrait ? 'h-5 w-5 text-xs' : 'h-6 w-5 sm:w-6 text-xs sm:text-sm'
          }`}
          aria-label="Frenar tempo"
        >
          −
        </button>
        <button
          type="button"
          onPointerDown={() => onNudge(0.05)}
          onPointerUp={() => onNudge(0)}
          onPointerLeave={() => onNudge(0)}
          onPointerCancel={() => onNudge(0)}
          className={`touch-none-control flex items-center justify-center font-bold text-slate-200 hover:bg-[#232836] active:bg-[#00A8FF]/30 ${
            compactPortrait ? 'h-5 w-5 text-xs' : 'h-6 w-5 sm:w-6 text-xs sm:text-sm'
          }`}
          aria-label="Acelerar tempo"
        >
          +
        </button>
      </div>
    </div>
  );

  const platterBlock = (
    <div className="relative flex-1 min-w-0 min-h-0 h-full flex items-center justify-center py-0.5">
      {/* Top Corner BEAT LOCK Pill */}
      <button
        type="button"
        onClick={onSync}
        className={`absolute top-0.5 z-30 rounded-full border border-[#38BDF8]/60 bg-gradient-to-b from-[#0C4A6E] to-[#082F49] font-bold tracking-wider text-sky-200 hover:brightness-110 shadow-sm whitespace-nowrap ${
          compactPortrait ? 'px-1.5 py-[1px] text-[7px]' : 'px-2 py-0.5 text-[8px] sm:text-[9px]'
        } ${side === 'left' ? 'right-0' : 'left-0'}`}
      >
        BEAT LOCK
      </button>

      {/* Auto-fitting Complete White Jog Wheel */}
      <div className="h-full w-full flex items-center justify-center">
        <JogWheel
          deck={deck}
          accentColor={accentColor}
          onScratchStart={onScratchStart}
          onScratchDelta={onScratchDelta}
          onScratchEnd={onScratchEnd}
          onNudge={onNudge}
          onToggleKeyLock={onToggleKeyLock}
        />
      </div>

      {/* Bottom Corner SLIP & QUANTIZE Pills */}
      <button
        type="button"
        onClick={onToggleSlip}
        className={`absolute bottom-0.5 z-30 rounded-full border font-bold tracking-wider transition-colors ${
          compactPortrait ? 'px-1.5 py-[1px] text-[7px]' : 'px-2 py-0.5 text-[8px] sm:text-[9px]'
        } ${side === 'left' ? 'left-0' : 'right-0'} ${
          deck.slipMode
            ? 'border-[#38BDF8] bg-[#0C4A6E] text-white'
            : 'border-[#3B4252] bg-[#1E222B] text-slate-300'
        }`}
      >
        SLIP
      </button>
      <button
        type="button"
        onClick={() => setQuantize((q) => !q)}
        className={`absolute bottom-0.5 z-30 rounded-full border font-bold tracking-wider transition-colors ${
          compactPortrait ? 'px-1.5 py-[1px] text-[7px]' : 'px-2 py-0.5 text-[8px] sm:text-[9px]'
        } ${side === 'left' ? 'right-0' : 'left-0'} ${
          quantize
            ? 'border-[#38BDF8] bg-[#0C4A6E] text-white'
            : 'border-[#3B4252] bg-[#1E222B] text-slate-300'
        }`}
      >
        QUANTIZE
      </button>
    </div>
  );

  return (
    <div
      className={`flex items-stretch gap-1.5 sm:gap-2 rounded-2xl border border-[#2C313E] px-2 py-1.5 shadow-2xl h-full min-h-0 transition-all ${
        side === 'left' ? 'flex-row' : 'flex-row-reverse'
      }`}
      style={{
        background: deck.isPlaying
          ? `radial-gradient(circle at ${side === 'left' ? '62%' : '38%'} 46%, ${accentColor}26 0%, #171B22 52%, #111318 100%)`
          : 'linear-gradient(180deg, #1E2129 0%, #121419 100%)',
      }}
    >
      {sliderBlock}
      {platterBlock}
    </div>
  );
};
