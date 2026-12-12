import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { DeckId, DeckState } from '../types/dj';

interface ParallelWaveformsProps {
  deckA: DeckState;
  deckB: DeckState;
  onSeek: (deckId: DeckId, time: number) => void;
}

export const ParallelWaveforms: React.FC<ParallelWaveformsProps> = ({
  deckA,
  deckB,
  onSeek,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoomSeconds, setZoomSeconds] = useState(10);
  const dragDeckRef = useRef<DeckId | null>(null);
  const lastXRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Pure black Serato waveform stage
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    const laneHeight = height / 2;
    const centerX = width / 2;
    const pxPerSec = width / zoomSeconds;

    const drawDeckLane = (deck: DeckState, yTop: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, yTop, width, laneHeight);
      ctx.clip();

      const midY = yTop + laneHeight / 2;

      if (deck.track && deck.track.detailWaveform.length > 0) {
        const track = deck.track;
        const dur = track.duration;
        const cur = deck.currentTime;
        const buckets = track.detailWaveform;
        const numBuckets = buckets.length;

        // Subtle waveform center baseline
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(width, midY);
        ctx.stroke();

        // Active Loop highlight
        if (deck.loop.active && deck.loop.outPoint > deck.loop.inPoint) {
          const lx1 = centerX + (deck.loop.inPoint - cur) * pxPerSec;
          const lx2 = centerX + (deck.loop.outPoint - cur) * pxPerSec;
          ctx.fillStyle = 'rgba(34, 197, 94, 0.18)';
          ctx.fillRect(lx1, yTop, lx2 - lx1, laneHeight);
          ctx.strokeStyle = 'rgba(34, 197, 94, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(lx1, yTop);
          ctx.lineTo(lx1, yTop + laneHeight);
          ctx.moveTo(lx2, yTop);
          ctx.lineTo(lx2, yTop + laneHeight);
          ctx.stroke();
        }

        // Beatgrid lines + bar numbers
        const beatSec = 60 / track.bpm;
        const startSec = cur - zoomSeconds / 2;
        const endSec = cur + zoomSeconds / 2;
        const firstBeat = Math.floor(Math.max(0, startSec) / beatSec);
        const lastBeat = Math.ceil(Math.min(dur, endSec) / beatSec);

        for (let b = firstBeat; b <= lastBeat; b++) {
          const bt = b * beatSec + track.firstBeatOffset;
          const bx = centerX + (bt - cur) * pxPerSec;
          const isDownbeat = b % 4 === 0;
          ctx.strokeStyle = isDownbeat ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.09)';
          ctx.lineWidth = isDownbeat ? 1.25 : 1;
          ctx.beginPath();
          ctx.moveTo(bx, yTop);
          ctx.lineTo(bx, yTop + laneHeight);
          ctx.stroke();

          if (isDownbeat && b >= 0) {
            const barNum = Math.floor(b / 4) + 1;
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.font = '600 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(String(barNum), bx + 3, yTop + 10);
          }
        }

        // Razor-sharp Serato RGB Frequency Bars (sub-pixel sampled)
        const step = 1.5;
        const maxBarAmp = laneHeight * 0.46;

        for (let x = 0; x < width; x += step) {
          const t0 = cur + (x - centerX) / pxPerSec;
          const t1 = cur + (x + step - centerX) / pxPerSec;
          if (t1 < 0 || t0 >= dur) continue;

          const idx0 = Math.min(numBuckets - 1, Math.max(0, Math.floor((t0 / dur) * numBuckets)));
          const idx1 = Math.min(numBuckets - 1, Math.max(idx0, Math.floor((t1 / dur) * numBuckets)));

          let peak = 0;
          let low = 0;
          let mid = 0;
          let high = 0;
          for (let k = idx0; k <= idx1; k++) {
            const bk = buckets[k];
            if (bk.peak > peak) peak = bk.peak;
            if (bk.low > low) low = bk.low;
            if (bk.mid > mid) mid = bk.mid;
            if (bk.high > high) high = bk.high;
          }

          const hPeak = Math.max(1, peak * maxBarAmp);
          const hHigh = Math.max(hPeak, high * maxBarAmp);
          const hMid = Math.max(low * 0.82, mid * 0.96) * maxBarAmp;
          const hLow = low * 0.64 * maxBarAmp;

          // Highs / Air Transients: Electric Cyan-Blue
          ctx.fillStyle = '#00B8FF';
          ctx.fillRect(x, midY - hHigh, 1.15, hHigh * 2);

          // Mids / Body: Vibrant Serato Neon Green
          ctx.fillStyle = '#24EB4E';
          ctx.fillRect(x, midY - Math.min(hHigh, hMid), 1.15, Math.min(hHigh, hMid) * 2);

          // Lows / Bass Core: Warm Amber-Orange-Red
          if (hLow > 1) {
            ctx.fillStyle = low > 0.72 ? '#FF451A' : '#FF8800';
            ctx.fillRect(x, midY - hLow, 1.15, hLow * 2);
          }
        }

        // Hot Cues
        deck.hotCues.forEach((cue) => {
          if (!cue) return;
          const cxPos = centerX + (cue.time - cur) * pxPerSec;
          if (cxPos < -12 || cxPos > width + 12) return;
          ctx.strokeStyle = cue.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cxPos, yTop);
          ctx.lineTo(cxPos, yTop + laneHeight);
          ctx.stroke();

          ctx.fillStyle = cue.color;
          ctx.fillRect(cxPos, yTop + 3, 13, 12);
          ctx.fillStyle = '#050608';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(cue.index + 1), cxPos + 6.5, yTop + 12);
        });
      }

      // White center needle + top downward triangle per lane (matches screenshot)
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX, yTop);
      ctx.lineTo(centerX, yTop + laneHeight);
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(centerX - 5, yTop);
      ctx.lineTo(centerX + 5, yTop);
      ctx.lineTo(centerX, yTop + 6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    drawDeckLane(deckA, 0);
    drawDeckLane(deckB, laneHeight);

    // Center divider line
    ctx.strokeStyle = '#333846';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, laneHeight);
    ctx.lineTo(width, laneHeight);
    ctx.stroke();

    ctx.restore();
  }, [deckA, deckB, zoomSeconds]);

  const handlePointerDown = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const deckId: DeckId = relY < rect.height / 2 ? 'A' : 'B';
    dragDeckRef.current = deckId;
    lastXRef.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const deckId = dragDeckRef.current;
    if (!deckId) return;
    const deck = deckId === 'A' ? deckA : deckB;
    if (!deck.track) return;

    const width = e.currentTarget.clientWidth || 1;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;

    const pxPerSec = width / zoomSeconds;
    const dt = -dx / pxPerSec;
    onSeek(deckId, Math.max(0, Math.min(deck.track.duration, deck.currentTime + dt)));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    dragDeckRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative h-full w-full bg-[#050608] overflow-hidden">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="touch-none-control h-full w-full cursor-grab active:cursor-grabbing"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>

      {/* Subtle Zoom Controls */}
      <div className="absolute right-1.5 bottom-1.5 flex items-center gap-1 z-10">
        <button
          type="button"
          onClick={() => setZoomSeconds((z) => Math.max(4, z - 2))}
          className="flex h-7 w-7 items-center justify-center rounded bg-[#14171E]/85 border border-[#2A2F3B] text-slate-300 hover:text-white"
          title="Acercar Waveform"
          aria-label="Acercar Waveform"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoomSeconds((z) => Math.min(26, z + 2))}
          className="flex h-7 w-7 items-center justify-center rounded bg-[#14171E]/85 border border-[#2A2F3B] text-slate-300 hover:text-white"
          title="Alejar Waveform"
          aria-label="Alejar Waveform"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
