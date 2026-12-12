import React, { useEffect, useRef } from 'react';
import { DeckState } from '../types/dj';

interface OverviewWaveformProps {
  deck: DeckState;
  accentColor: string;
  onSeek: (time: number) => void;
}

export const OverviewWaveform: React.FC<OverviewWaveformProps> = ({
  deck,
  accentColor,
  onSeek,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#07080B';
    ctx.fillRect(0, 0, width, height);

    if (!deck.track || deck.track.overviewWaveform.length === 0) {
      ctx.restore();
      return;
    }

    const buckets = deck.track.overviewWaveform;
    const dur = deck.track.duration || 1;
    const numBuckets = buckets.length;
    const midY = height / 2;
    const maxH = height * 0.47;
    const playX = (deck.currentTime / dur) * width;
    const step = 1.5;

    for (let x = 0; x < width; x += step) {
      const idx = Math.min(numBuckets - 1, Math.floor((x / width) * numBuckets));
      const b = buckets[idx];
      const isPlayed = x < playX;
      ctx.globalAlpha = isPlayed ? 0.48 : 1;

      const hPeak = Math.max(1.5, b.peak * maxH);
      const hMid = Math.max(b.low * 0.8, b.mid * 0.94) * maxH;
      const hLow = b.low * 0.65 * maxH;

      // Highs: Electric Cyan/Blue
      ctx.fillStyle = '#00B4FF';
      ctx.fillRect(x, midY - hPeak, 1.2, hPeak * 2);

      // Mids: Bright Serato Green
      ctx.fillStyle = '#24EC4E';
      ctx.fillRect(x, midY - hMid, 1.2, hMid * 2);

      // Lows: Warm Amber / Red Core
      if (hLow > 0.8) {
        ctx.fillStyle = b.low > 0.7 ? '#FF4D1A' : '#FF9900';
        ctx.fillRect(x, midY - hLow, 1.2, hLow * 2);
      }
    }
    ctx.globalAlpha = 1;

    // Active Loop highlight
    if (deck.loop.active && deck.loop.outPoint > deck.loop.inPoint) {
      const lx1 = (deck.loop.inPoint / dur) * width;
      const lx2 = (deck.loop.outPoint / dur) * width;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
      ctx.fillRect(lx1, 0, Math.max(2, lx2 - lx1), height);
    }

    // Hot Cues ticks
    deck.hotCues.forEach((cue) => {
      if (!cue) return;
      const cx = (cue.time / dur) * width;
      ctx.fillStyle = cue.color;
      ctx.fillRect(cx - 1, 0, 2, height);
    });

    // Playhead needle + top marker triangle
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(playX - 1, 0, 2, height);
    ctx.fillStyle = accentColor === '#00A8FF' ? '#FF7A00' : accentColor;
    ctx.beginPath();
    ctx.moveTo(playX - 3.5, 0);
    ctx.lineTo(playX + 3.5, 0);
    ctx.lineTo(playX, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [deck.track, deck.currentTime, deck.loop, deck.hotCues, accentColor]);

  const seekFromEvent = (e: React.PointerEvent) => {
    if (!deck.track) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * deck.track.duration);
  };

  return (
    <div
      onPointerDown={(e) => {
        draggingRef.current = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        seekFromEvent(e);
      }}
      onPointerMove={(e) => {
        if (draggingRef.current) seekFromEvent(e);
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
      className="touch-none-control relative h-full min-h-[14px] w-full cursor-pointer overflow-hidden rounded bg-[#0D0F14]"
      title="Toca o desliza para saltar en la pista"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
};
