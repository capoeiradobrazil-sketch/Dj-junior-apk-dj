import React from 'react';
import { Zap } from 'lucide-react';
import { DeckId, DeckState, FxType, MixerState } from '../types/dj';
import { RotaryKnob } from './RotaryKnob';

interface CenterMiniMixerProps {
  deckA: DeckState;
  deckB: DeckState;
  mixer: MixerState;
  onDeckKnob: (
    deckId: DeckId,
    param: 'gain' | 'eqHigh' | 'eqMid' | 'eqLow' | 'filter',
    val: number
  ) => void;
  onFxChange: (deckId: DeckId, patch: Partial<DeckState['fx']>) => void;
}

const MiniVU: React.FC<{ level: number }> = ({ level }) => {
  const segs = 7;
  const active = Math.round(Math.min(1, level) * segs);
  return (
    <div className="flex flex-col-reverse gap-[1px] w-1.5 h-8 p-[1px] rounded bg-[#07080B] border border-[#222633]">
      {Array.from({ length: segs }).map((_, idx) => {
        const on = idx < active;
        const color = idx >= 6 ? 'bg-red-500' : idx >= 4 ? 'bg-amber-400' : 'bg-emerald-400';
        return (
          <div
            key={idx}
            className={`w-full flex-1 rounded-[1px] ${on ? color : 'bg-[#171A23]'}`}
          />
        );
      })}
    </div>
  );
};

export const CenterMiniMixer: React.FC<CenterMiniMixerProps> = ({
  deckA,
  deckB,
  mixer,
  onDeckKnob,
  onFxChange,
}) => {
  const cycleFx = (deck: DeckState) => {
    const order: FxType[] = ['echo', 'reverb', 'flanger'];
    if (!deck.fx.enabled) {
      onFxChange(deck.id, { enabled: true });
    } else {
      const idx = order.indexOf(deck.fx.type);
      if (idx === order.length - 1) {
        onFxChange(deck.id, { enabled: false, type: 'echo' });
      } else {
        onFxChange(deck.id, { type: order[idx + 1] });
      }
    }
  };

  const renderChannelStrip = (deck: DeckState, accent: string) => (
    <div className="flex flex-col items-center justify-between gap-0.5 flex-1 min-w-0">
      <div className="flex items-center justify-around gap-0.5 w-full">
        <RotaryKnob
          label="HI"
          value={deck.eqHigh}
          min={0}
          max={2}
          defaultValue={1}
          bipolar
          accentColor={accent}
          size="xs"
          onChange={(v) => onDeckKnob(deck.id, 'eqHigh', v)}
        />
        <RotaryKnob
          label="MID"
          value={deck.eqMid}
          min={0}
          max={2}
          defaultValue={1}
          bipolar
          accentColor={accent}
          size="xs"
          onChange={(v) => onDeckKnob(deck.id, 'eqMid', v)}
        />
        <RotaryKnob
          label="LOW"
          value={deck.eqLow}
          min={0}
          max={2}
          defaultValue={1}
          bipolar
          accentColor={accent}
          size="xs"
          onChange={(v) => onDeckKnob(deck.id, 'eqLow', v)}
        />
        <RotaryKnob
          label="FLT"
          value={deck.filter}
          min={-1}
          max={1}
          defaultValue={0}
          bipolar
          accentColor={deck.filter < 0 ? '#00A8FF' : '#FF6B00'}
          size="xs"
          onChange={(v) => onDeckKnob(deck.id, 'filter', v)}
        />
      </div>

      <button
        type="button"
        onClick={() => cycleFx(deck)}
        className={`flex items-center justify-center gap-1 w-full rounded px-1 py-[2px] text-[8px] sm:text-[9px] font-bold tracking-wider border transition-colors ${
          deck.fx.enabled
            ? 'text-slate-950 border-transparent'
            : 'bg-[#171A23] border-[#2C313E] text-slate-300 hover:text-white'
        }`}
        style={deck.fx.enabled ? { backgroundColor: accent } : undefined}
        title="Activar / Cambiar FX (Echo / Reverb / Flanger)"
      >
        <Zap className="w-2.5 h-2.5 shrink-0" />
        <span className="truncate">
          {deck.fx.enabled ? deck.fx.type.toUpperCase() : `FX ${deck.id}`}
        </span>
      </button>
    </div>
  );

  return (
    <div className="w-full border-t border-[#262A36] bg-[#0D0F14] px-1 sm:px-1.5 py-1 flex items-center justify-between gap-1 shrink-0 overflow-hidden">
      {renderChannelStrip(deckA, '#00A8FF')}

      {/* Center Stereo VU */}
      <div className="flex items-center gap-[2px] px-0.5 shrink-0" title="Niveles A / Master / B">
        <MiniVU level={deckA.vuLevel} />
        <MiniVU level={(mixer.masterVuLeft + mixer.masterVuRight) * 0.5} />
        <MiniVU level={deckB.vuLevel} />
      </div>

      {renderChannelStrip(deckB, '#FF6B00')}
    </div>
  );
};
