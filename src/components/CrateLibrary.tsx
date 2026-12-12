import React, { useMemo, useRef, useState } from 'react';
import { FolderPlus, Music, Search, Upload } from 'lucide-react';
import { DeckId, DJTrack } from '../types/dj';

interface CrateLibraryProps {
  tracks: DJTrack[];
  deckATrackId: string | null;
  deckBTrackId: string | null;
  targetDeckHint: DeckId | null;
  isDecoding: boolean;
  onLoadTrack: (deckId: DeckId, track: DJTrack) => void;
  onUploadFiles: (files: FileList) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const CrateLibrary: React.FC<CrateLibraryProps> = ({
  tracks,
  deckATrackId,
  deckBTrackId,
  targetDeckHint,
  isDecoding,
  onLoadTrack,
  onUploadFiles,
}) => {
  const [selectedCrate, setSelectedCrate] = useState<string>('Todos');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'bpm' | 'key'>('bpm');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const crates = useMemo(() => {
    const unique = Array.from(new Set(tracks.map((t) => t.crate)));
    return ['Todos', ...unique];
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks
      .filter((t) => {
        if (selectedCrate !== 'Todos' && t.crate !== selectedCrate) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q) ||
          String(t.bpm).includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'bpm') return a.bpm - b.bpm;
        if (sortBy === 'key') return a.camelotKey.localeCompare(b.camelotKey);
        return a.title.localeCompare(b.title);
      });
  }, [tracks, selectedCrate, search, sortBy]);

  return (
    <section
      className="rounded-xl border border-[#262A36] bg-[#13151B] overflow-hidden"
      aria-label="Biblioteca y Crates"
    >
      {/* Library Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222633] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Music className="w-4 h-4 text-[#00A8FF]" />
          <h2 className="font-display text-lg font-bold tracking-wide text-white">
            BIBLIOTECA / CRATES
          </h2>
          {targetDeckHint && (
            <span className="text-xs font-medium text-slate-400">
              · Elige pista para Deck {targetDeckHint}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar track, artista, BPM..."
              className="min-h-[40px] w-48 sm:w-60 rounded-lg border border-[#262A36] bg-[#0D0F14] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#00A8FF] focus:outline-none"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isDecoding}
            className="flex min-h-[40px] items-center gap-2 rounded-lg bg-[#00A8FF] px-3.5 text-xs font-semibold text-slate-950 hover:bg-[#38BDF8] active:scale-[0.98] transition-all disabled:opacity-60 whitespace-nowrap"
          >
            {isDecoding ? (
              <>
                <FolderPlus className="w-4 h-4 animate-spin" />
                <span>Analizando audio...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Cargar MP3 / Audio</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Crates & Sort Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222633] bg-[#0F1117] px-4 py-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {crates.map((crate) => (
            <button
              key={crate}
              type="button"
              onClick={() => setSelectedCrate(crate)}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCrate === crate
                  ? 'bg-[#232836] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {crate}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 text-xs text-slate-400">
          <span>Orden:</span>
          {(['bpm', 'title', 'key'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSortBy(s)}
              className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                sortBy === s ? 'bg-[#232836] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {s === 'bpm' ? 'BPM' : s === 'title' ? 'Nombre' : 'Key'}
            </button>
          ))}
        </div>
      </div>

      {/* Track List Table */}
      <div className="max-h-72 overflow-y-auto divide-y divide-[#1D212C]">
        {filteredTracks.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            No se encontraron pistas. Prueba otra búsqueda o carga un archivo MP3/WAV desde tu dispositivo.
          </div>
        ) : (
          filteredTracks.map((track) => {
            const onA = deckATrackId === track.id;
            const onB = deckBTrackId === track.id;
            return (
              <div
                key={track.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#191C25] transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {track.title}
                    </span>
                    {onA && (
                      <span className="text-[11px] font-bold text-[#00A8FF] shrink-0">
                        · DECK A
                      </span>
                    )}
                    {onB && (
                      <span className="text-[11px] font-bold text-[#FF6B00] shrink-0">
                        · DECK B
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
                    <span>{track.artist}</span>
                    <span aria-hidden="true">·</span>
                    <span>{track.genre}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{formatDuration(track.duration)}</span>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-4 font-mono-num text-xs text-slate-300 shrink-0">
                  <span className="w-14 text-right font-semibold">{track.bpm} BPM</span>
                  <span className="w-8 text-center text-slate-400">{track.camelotKey}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadTrack('A', track)}
                    className={`min-h-[40px] min-w-[48px] rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                      onA
                        ? 'border-[#00A8FF] bg-[#00A8FF] text-slate-950'
                        : 'border-[#00A8FF]/50 bg-[#0D1A24] text-[#00A8FF] hover:bg-[#00A8FF]/20'
                    }`}
                  >
                    DECK A
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadTrack('B', track)}
                    className={`min-h-[40px] min-w-[48px] rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                      onB
                        ? 'border-[#FF6B00] bg-[#FF6B00] text-slate-950'
                        : 'border-[#FF6B00]/50 bg-[#24160D] text-[#FF6B00] hover:bg-[#FF6B00]/20'
                    }`}
                  >
                    DECK B
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
