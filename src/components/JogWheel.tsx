import React, { useEffect, useRef, useState } from 'react';
import { DeckState } from '../types/dj';

interface JogWheelProps {
  deck: DeckState;
  accentColor: string;
  onScratchStart: () => void;
  onScratchDelta: (deltaSeconds: number) => void;
  onScratchEnd: () => void;
  onNudge: (factor: number) => void;
  onToggleKeyLock: () => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const ds = Math.floor((safe % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ds}`;
}

export const JogWheel: React.FC<JogWheelProps> = ({
  deck,
  accentColor,
  onScratchStart,
  onScratchDelta,
  onScratchEnd,
  onNudge,
  onToggleKeyLock,
}) => {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<'none' | 'scratch' | 'nudge'>('none');
  const lastAngleRef = useRef(0);
  const [isTouched, setIsTouched] = useState(false);
  const [platterSize, setPlatterSize] = useState(144);

  // Measure available platter container so the complete circle NEVER clips
  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const updateSize = () => {
      const rect = slot.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const next = Math.max(108, Math.min(rect.width - 2, rect.height - 2, 260));
        setPlatterSize(Math.floor(next));
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(slot);
    return () => ro.disconnect();
  }, []);

  const rotationDeg = ((deck.currentTime % 1.8) / 1.8) * 360;
  const remaining = deck.track ? Math.max(0, deck.track.duration - deck.currentTime) : 0;
  const rate = 1 + deck.pitchPercent / 100;
  const effectiveBpm = deck.track ? (deck.track.bpm * rate).toFixed(1) : '--.-';
  const pitchStr = `${deck.pitchPercent >= 0 ? '+' : ''}${deck.pitchPercent.toFixed(1)}%`;

  const getPointerAngle = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return { angle: 0, distRatio: 0 };
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    return {
      angle: Math.atan2(dy, dx),
      distRatio: dist / (rect.width / 2),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!deck.track) return;
    if ((e.target as HTMLElement).closest('[data-keylock-btn="true"]')) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const { angle, distRatio } = getPointerAngle(e.clientX, e.clientY);
    lastAngleRef.current = angle;
    setIsTouched(true);

    if (distRatio > 0.85 || !deck.vinylMode) {
      modeRef.current = 'nudge';
    } else {
      modeRef.current = 'scratch';
      onScratchStart();
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (modeRef.current === 'none' || !deck.track) return;
    const { angle } = getPointerAngle(e.clientX, e.clientY);
    let diff = angle - lastAngleRef.current;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    lastAngleRef.current = angle;

    if (modeRef.current === 'scratch') {
      const deltaSeconds = (diff / (Math.PI * 2)) * 1.8;
      onScratchDelta(deltaSeconds);
    } else if (modeRef.current === 'nudge') {
      if (Math.abs(diff) > 0.002) {
        onNudge(diff > 0 ? 0.06 : -0.06);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (modeRef.current === 'scratch') {
      onScratchEnd();
    } else if (modeRef.current === 'nudge') {
      onNudge(0);
    }
    modeRef.current = 'none';
    setIsTouched(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const isCompact = platterSize < 126;
  const isLarge = platterSize >= 175;

  return (
    <div
      ref={slotRef}
      className="w-full h-full min-h-[108px] min-w-[108px] flex items-center justify-center"
    >
      <div
        ref={wheelRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="touch-none-control relative rounded-full cursor-grab active:cursor-grabbing flex items-center justify-center select-none shrink-0"
        style={{
          width: platterSize,
          height: platterSize,
          background: 'linear-gradient(145deg, #272B35 0%, #0E1015 100%)',
          boxShadow: isTouched
            ? `0 0 0 2px ${accentColor}, 0 6px 18px rgba(0,0,0,0.85)`
            : '0 0 0 1px #363C4B, 0 6px 18px rgba(0,0,0,0.75)',
        }}
      >
        {/* Brushed Dark Outer Rim */}
        <div className="absolute inset-1 rounded-full bg-gradient-to-b from-[#171A22] to-[#0B0C10] border border-[#2F3543]" />

        {/* Serato White Vinyl Platter Face */}
        <div
          className="relative z-10 h-[87%] w-[87%] rounded-full flex flex-col items-center justify-center overflow-hidden shadow-inner"
          style={{
            background: 'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #EAECEF 78%, #D6DAE2 100%)',
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.28)',
          }}
        >
          {/* Progress ring */}
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 h-full w-full -rotate-90 pointer-events-none"
          >
            {deck.track && (
              <circle
                cx="50"
                cy="50"
                r="47.5"
                fill="none"
                stroke={accentColor}
                strokeWidth="2.5"
                strokeDasharray={298.4}
                strokeDashoffset={
                  298.4 * (1 - Math.min(1, deck.currentTime / Math.max(0.1, deck.track.duration)))
                }
              />
            )}
          </svg>

          {/* Platter Telemetry */}
          <div className="relative z-10 flex flex-col items-center justify-center w-full px-1.5 pointer-events-none">
            <span
              className={`font-bold tracking-widest text-slate-500 uppercase leading-none ${
                isCompact ? 'text-[7px]' : isLarge ? 'text-[10px]' : 'text-[9px]'
              }`}
            >
              BPM
            </span>
            <span
              className={`font-mono-num font-extrabold tracking-tight text-slate-950 leading-none mt-0.5 ${
                isCompact ? 'text-sm' : isLarge ? 'text-2xl sm:text-3xl' : 'text-xl'
              }`}
            >
              {effectiveBpm}
            </span>

            <div
              className={`flex w-full items-center justify-between ${
                isCompact ? 'mt-0.5 px-1.5' : 'mt-1 px-3'
              }`}
            >
              <span
                className={`font-mono-num font-semibold text-slate-700 ${
                  isCompact ? 'text-[8px]' : 'text-[10px]'
                }`}
              >
                {pitchStr}
              </span>
              <button
                type="button"
                data-keylock-btn="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleKeyLock();
                }}
                className={`pointer-events-auto rounded-full font-bold tracking-wider transition-colors ${
                  isCompact ? 'px-1.5 py-[1px] text-[7px]' : 'px-2 py-0.5 text-[9px]'
                } ${
                  deck.keyLock ? 'bg-[#0088E8] text-white shadow-sm' : 'bg-slate-300 text-slate-700'
                }`}
              >
                KEY
              </button>
            </div>

            <span
              className={`font-mono-num font-bold text-slate-500 leading-none ${
                isCompact ? 'mt-1 text-[9px]' : 'mt-1.5 text-xs'
              }`}
            >
              {formatTime(deck.currentTime)}
            </span>
            <span
              className={`font-mono-num font-extrabold text-slate-950 leading-none mt-0.5 ${
                isCompact ? 'text-[9px]' : 'text-xs'
              }`}
            >
              {formatTime(remaining)}
            </span>
          </div>

          {/* Rotating Red Needle Arm + Center Metallic Spindle */}
          <div
            className="pointer-events-none absolute inset-0 z-20 will-change-transform"
            style={{ transform: `rotate(${rotationDeg}deg)` }}
          >
            <div
              className={`absolute left-1/2 top-0 -translate-x-1/2 h-[50%] rounded-b-full bg-[#E11D48] shadow-sm ${
                isCompact ? 'w-1' : 'w-1.5'
              }`}
              style={{ opacity: 0.92 }}
            />
            <div
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-400 shadow-md ${
                isCompact ? 'h-3 w-3' : 'h-4 w-4'
              }`}
              style={{
                background: 'radial-gradient(circle at 35% 35%, #F8FAFC 0%, #94A3B8 75%, #475569 100%)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
