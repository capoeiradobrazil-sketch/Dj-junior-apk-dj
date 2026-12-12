import React, { useRef, useState } from 'react';
import { Circle, Download, Play, RotateCcw, Sliders, Square, Upload, Volume2, X, Zap } from 'lucide-react';
import {
  CrossfaderCurve,
  DeckId,
  DeckState,
  DJTrack,
  FxType,
  HOT_CUE_COLORS,
  MixerState,
  SamplerPadDef,
} from '../types/dj';
import { CrateLibrary } from './CrateLibrary';
import { PWAInstallButton } from './PWAInstallButton';
import { RotaryKnob } from './RotaryKnob';

interface LibraryModalProps {
  open: boolean;
  tracks: DJTrack[];
  deckATrackId: string | null;
  deckBTrackId: string | null;
  targetDeck: DeckId | null;
  isDecoding: boolean;
  onClose: () => void;
  onLoadTrack: (deckId: DeckId, track: DJTrack) => void;
  onUploadFiles: (files: FileList) => void;
}

export const LibraryModal: React.FC<LibraryModalProps> = ({
  open,
  tracks,
  deckATrackId,
  deckBTrackId,
  targetDeck,
  isDecoding,
  onClose,
  onLoadTrack,
  onUploadFiles,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#2C313E] bg-[#13151B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#222633] px-4 py-2.5">
          <span className="font-display text-base font-bold tracking-wide text-white">
            {targetDeck ? `CARGAR PISTA EN DECK ${targetDeck}` : 'EXPLORADOR DE CRATES Y AUDIO'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1E222D] hover:text-white"
            aria-label="Cerrar biblioteca"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3">
          <CrateLibrary
            tracks={tracks}
            deckATrackId={deckATrackId}
            deckBTrackId={deckBTrackId}
            targetDeckHint={targetDeck}
            isDecoding={isDecoding}
            onLoadTrack={(d, t) => {
              onLoadTrack(d, t);
              onClose();
            }}
            onUploadFiles={onUploadFiles}
          />
        </div>
      </div>
    </div>
  );
};

interface MixerEQModalProps {
  open: boolean;
  focusDeck: DeckId;
  deckA: DeckState;
  deckB: DeckState;
  mixer: MixerState;
  onClose: () => void;
  onDeckKnob: (
    deckId: DeckId,
    param: 'gain' | 'eqHigh' | 'eqMid' | 'eqLow' | 'filter',
    val: number
  ) => void;
  onMasterVolume: (val: number) => void;
  onSamplerVolume: (val: number) => void;
  onFxChange: (deckId: DeckId, patch: Partial<DeckState['fx']>) => void;
}

export const MixerEQModal: React.FC<MixerEQModalProps> = ({
  open,
  deckA,
  deckB,
  mixer,
  onClose,
  onDeckKnob,
  onMasterVolume,
  onSamplerVolume,
  onFxChange,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#2C313E] bg-[#13151B] shadow-2xl p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#222633]">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#00A8FF]" />
            <h3 className="font-display text-lg font-bold tracking-wide text-white">
              MEZCLADOR EQ · FILTROS · RACK FX
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1E222D] hover:text-white"
            aria-label="Cerrar mezclador"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
          {([
            { deck: deckA, color: '#00A8FF', title: 'DECK A' },
            { deck: deckB, color: '#FF6B00', title: 'DECK B' },
          ] as const).map(({ deck, color, title }) => (
            <div
              key={deck.id}
              className="rounded-xl border border-[#262A36] bg-[#0D0F14] p-3 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold tracking-wider" style={{ color }}>
                  {title} · {deck.track?.title || 'Sin pista'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <RotaryKnob
                  label="TRIM"
                  value={deck.gain}
                  min={0}
                  max={1.8}
                  defaultValue={1}
                  accentColor={color}
                  size="sm"
                  onChange={(v) => onDeckKnob(deck.id, 'gain', v)}
                />
                <RotaryKnob
                  label="HIGH"
                  value={deck.eqHigh}
                  min={0}
                  max={2}
                  defaultValue={1}
                  bipolar
                  accentColor={color}
                  size="sm"
                  onChange={(v) => onDeckKnob(deck.id, 'eqHigh', v)}
                />
                <RotaryKnob
                  label="MID"
                  value={deck.eqMid}
                  min={0}
                  max={2}
                  defaultValue={1}
                  bipolar
                  accentColor={color}
                  size="sm"
                  onChange={(v) => onDeckKnob(deck.id, 'eqMid', v)}
                />
                <RotaryKnob
                  label="LOW"
                  value={deck.eqLow}
                  min={0}
                  max={2}
                  defaultValue={1}
                  bipolar
                  accentColor={color}
                  size="sm"
                  onChange={(v) => onDeckKnob(deck.id, 'eqLow', v)}
                />
                <RotaryKnob
                  label="FILTER"
                  value={deck.filter}
                  min={-1}
                  max={1}
                  defaultValue={0}
                  bipolar
                  accentColor={deck.filter < 0 ? '#00A8FF' : '#FF6B00'}
                  size="sm"
                  onChange={(v) => onDeckKnob(deck.id, 'filter', v)}
                />
              </div>

              {/* FX Strip */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D212C]">
                <button
                  type="button"
                  onClick={() => onFxChange(deck.id, { enabled: !deck.fx.enabled })}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    deck.fx.enabled
                      ? 'text-slate-950'
                      : 'bg-[#1A1D26] text-slate-300 border border-[#2C313E]'
                  }`}
                  style={deck.fx.enabled ? { backgroundColor: color } : undefined}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{deck.fx.enabled ? 'FX ON' : 'FX OFF'}</span>
                </button>

                <div className="flex rounded-md bg-[#161922] p-0.5 border border-[#262A36]">
                  {(['echo', 'reverb', 'flanger'] as FxType[]).map((fx) => (
                    <button
                      key={fx}
                      type="button"
                      onClick={() => onFxChange(deck.id, { type: fx })}
                      className={`px-2 py-1 text-[10px] font-semibold rounded ${
                        deck.fx.type === fx ? 'bg-[#282E3D] text-white' : 'text-slate-400'
                      }`}
                    >
                      {fx === 'echo' ? 'ECHO' : fx === 'reverb' ? 'REVERB' : 'FLANGE'}
                    </button>
                  ))}
                </div>

                <RotaryKnob
                  label="DEPTH"
                  value={deck.fx.wet}
                  min={0}
                  max={1}
                  defaultValue={0.45}
                  accentColor={color}
                  size="sm"
                  onChange={(wet) => onFxChange(deck.id, { wet })}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Master & Sampler Output */}
        <div className="mt-3 flex items-center justify-center gap-8 rounded-xl border border-[#262A36] bg-[#0D0F14] py-2.5">
          <RotaryKnob
            label="MASTER VOL"
            value={mixer.masterVolume}
            min={0}
            max={1}
            defaultValue={0.85}
            accentColor="#E2E8F0"
            size="sm"
            onChange={onMasterVolume}
          />
          <RotaryKnob
            label="SAMPLER VOL"
            value={mixer.samplerVolume}
            min={0}
            max={1}
            defaultValue={0.85}
            accentColor="#8B5CF6"
            size="sm"
            onChange={onSamplerVolume}
          />
        </div>
      </div>
    </div>
  );
};

interface SamplerEditorModalProps {
  open: boolean;
  pads: SamplerPadDef[];
  onClose: () => void;
  onPreviewPad: (index: number) => void;
  onUploadSample: (index: number, file: File) => Promise<void>;
  onUpdatePadMeta: (index: number, label: string, color: string) => void;
  onResetPad: (index: number) => Promise<void>;
}

export const SamplerEditorModal: React.FC<SamplerEditorModalProps> = ({
  open,
  pads,
  onClose,
  onPreviewPad,
  onUploadSample,
  onUpdatePadMeta,
  onResetPad,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [targetPadIndex, setTargetPadIndex] = useState<number>(0);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#2C313E] bg-[#13151B] p-4 sm:p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#222633] pb-3">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#00A8FF]" />
            <h3 className="font-display text-lg font-bold tracking-wide text-white">
              EDITOR DE SAMPLES · CARGA TUS SONIDOS
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1E222D] hover:text-white"
            aria-label="Cerrar editor de samples"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-2.5 text-xs text-slate-400">
          Carga cualquier archivo MP3, WAV, OGG o M4A de tu Android en los 8 pads del sampler. Tus sonidos se guardan localmente en tu dispositivo.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setUploadingIndex(targetPadIndex);
            try {
              await onUploadSample(targetPadIndex, file);
            } finally {
              setUploadingIndex(null);
              e.target.value = '';
            }
          }}
        />

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {pads.map((pad, idx) => (
            <div
              key={pad.id}
              className="flex flex-col gap-2 rounded-xl border border-[#262A36] bg-[#0D0F14] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: pad.color }}
                  />
                  <input
                    type="text"
                    value={pad.label}
                    maxLength={16}
                    onChange={(e) => onUpdatePadMeta(idx, e.target.value, pad.color)}
                    className="w-full rounded border border-[#262A36] bg-[#161922] px-2 py-1 text-xs font-bold text-white focus:border-[#00A8FF] focus:outline-none"
                    aria-label={`Nombre del Pad ${idx + 1}`}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onPreviewPad(idx)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2C313E] bg-[#181B23] text-emerald-400 hover:bg-emerald-500/20 shrink-0"
                  title="Probar sonido"
                  aria-label={`Probar Pad ${idx + 1}`}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                {/* Color picker dots */}
                <div className="flex items-center gap-1">
                  {HOT_CUE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdatePadMeta(idx, pad.label, c)}
                      className={`h-4 w-4 rounded-full transition-transform ${
                        pad.color === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {pad.isCustom && (
                    <button
                      type="button"
                      onClick={() => onResetPad(idx)}
                      className="flex items-center gap-1 rounded-md border border-[#2C313E] bg-[#181B23] px-2 py-1 text-[10px] font-semibold text-slate-300 hover:text-white"
                      title="Restaurar sonido original"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setTargetPadIndex(idx);
                      fileInputRef.current?.click();
                    }}
                    disabled={uploadingIndex === idx}
                    className="flex items-center gap-1 rounded-md bg-[#00A8FF] px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-[#38BDF8] disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{uploadingIndex === idx ? 'Cargando...' : 'Cargar Audio'}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  open: boolean;
  mixer: MixerState;
  pitchRange: 8 | 16 | 50;
  onClose: () => void;
  onCrossfaderCurve: (curve: CrossfaderCurve) => void;
  onCyclePitchRange: () => void;
  onRecordToggle: () => void;
  onOpenSamplerEditor: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  mixer,
  pitchRange,
  onClose,
  onCrossfaderCurve,
  onCyclePitchRange,
  onRecordToggle,
  onOpenSamplerEditor,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#2C313E] bg-[#13151B] p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#222633] pb-3">
          <h3 className="font-display text-lg font-bold tracking-wide text-white">
            AJUSTES DE CONSOLA & GRABACIÓN
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1E222D] hover:text-white"
            aria-label="Cerrar ajustes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-300">Curva del Crossfader</span>
          <div className="flex rounded-lg bg-[#0D0F14] p-1 border border-[#262A36]">
            {(['linear', 'power', 'scratch'] as CrossfaderCurve[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onCrossfaderCurve(c)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  mixer.crossfaderCurve === c ? 'bg-[#262A36] text-white' : 'text-slate-400'
                }`}
              >
                {c === 'linear' ? 'Lineal' : c === 'power' ? 'Suave' : 'Scratch'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-300">Rango de Pitch / Tempo</span>
          <button
            type="button"
            onClick={onCyclePitchRange}
            className="rounded-lg border border-[#262A36] bg-[#0D0F14] px-4 py-1.5 font-mono-num text-xs font-bold text-white hover:border-[#00A8FF]"
          >
            ±{pitchRange}%
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#222633]">
          <span className="text-sm text-slate-300">Samples Personalizados</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSamplerEditor();
            }}
            className="rounded-lg border border-[#00A8FF]/50 bg-[#0D1A24] px-3 py-1.5 text-xs font-bold text-[#00A8FF] hover:bg-[#00A8FF]/20"
          >
            Editar 8 Samples
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#222633]">
          <span className="text-sm text-slate-300">Grabar Mezcla Master</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRecordToggle}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                mixer.isRecording
                  ? 'border-red-500 bg-red-500/20 text-red-300'
                  : 'border-[#2A2F3D] bg-[#181B23] text-white'
              }`}
            >
              {mixer.isRecording ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-red-500 text-red-500" />
                  <span className="font-mono-num">
                    Detener ({Math.floor(mixer.recordingDuration / 60)}:
                    {String(mixer.recordingDuration % 60).padStart(2, '0')})
                  </span>
                </>
              ) : (
                <>
                  <Circle className="w-3.5 h-3.5 fill-red-500 text-red-500" />
                  <span>Iniciar REC</span>
                </>
              )}
            </button>
            {mixer.recordedUrl && (
              <a
                href={mixer.recordedUrl}
                download={`DeckGrid-Set-${new Date().toISOString().slice(0, 10)}.webm`}
                className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Guardar</span>
              </a>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#222633]">
          <span className="text-sm text-slate-300">Instalar en Android</span>
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
};
