import React, { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  bipolar?: boolean;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md';
  onChange: (value: number) => void;
  formatValue?: (val: number) => string;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  bipolar = false,
  accentColor = '#00A8FF',
  size = 'md',
  onChange,
  formatValue,
}) => {
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const startValRef = useRef(value);
  const lastTapRef = useRef(0);

  const norm = Math.max(0, Math.min(1, (value - min) / (max - min)));
  // -135 deg to +135 deg
  const angle = -135 + norm * 270;

  const pxSize = size === 'xs' ? 24 : size === 'sm' ? 42 : 50;
  const r = size === 'xs' ? 9 : size === 'sm' ? 15 : 19;
  const cx = pxSize / 2;
  const cy = pxSize / 2;

  const degToRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const polarToCartesian = (deg: number) => ({
    x: cx + r * Math.cos(degToRad(deg)),
    y: cy + r * Math.sin(degToRad(deg)),
  });

  const describeArc = (startDeg: number, endDeg: number) => {
    const start = polarToCartesian(startDeg);
    const end = polarToCartesian(endDeg);
    const diff = endDeg - startDeg;
    const largeArc = Math.abs(diff) > 180 ? 1 : 0;
    const sweep = diff >= 0 ? 1 : 0;
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} ${sweep} ${end.x} ${end.y}`;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      onChange(defaultValue);
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
    startYRef.current = e.clientY;
    startValRef.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const dy = startYRef.current - e.clientY;
    const sensitivity = 120;
    const deltaNorm = dy / sensitivity;
    const next = Math.max(min, Math.min(max, startValRef.current + deltaNorm * (max - min)));
    onChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragging) return;
    setDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const isNeutral = Math.abs(value - defaultValue) < (max - min) * 0.025;
  const activeColor = isNeutral ? '#64748B' : accentColor;

  const activeArcPath = bipolar
    ? Math.abs(angle) > 2
      ? describeArc(0, angle)
      : ''
    : norm > 0.01
      ? describeArc(-135, angle)
      : '';

  return (
    <div className="flex flex-col items-center select-none shrink-0">
      <div
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Number(value.toFixed(2))}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => onChange(defaultValue)}
        className="touch-none-control relative flex items-center justify-center cursor-ns-resize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8FF] rounded-full"
        style={{ width: pxSize, height: pxSize }}
        title={`${label} (Doble toque para centrar)`}
      >
        <svg width={pxSize} height={pxSize} className="overflow-visible">
          {/* Background track arc */}
          <path
            d={describeArc(-135, 135)}
            fill="none"
            stroke="#262A36"
            strokeWidth={size === 'xs' ? 2.5 : 3}
            strokeLinecap="round"
          />
          {/* Active value arc */}
          {activeArcPath && (
            <path
              d={activeArcPath}
              fill="none"
              stroke={activeColor}
              strokeWidth={size === 'xs' ? 2.5 : 3}
              strokeLinecap="round"
            />
          )}
          {/* Hardware knob cap */}
          <circle
            cx={cx}
            cy={cy}
            r={size === 'xs' ? r - 3.5 : r - 4.5}
            fill="#1A1D26"
            stroke={dragging ? accentColor : '#323848'}
            strokeWidth={1.5}
          />
          {/* Pointer line */}
          <line
            x1={cx}
            y1={cy}
            x2={cx + (size === 'xs' ? r - 4.5 : r - 6) * Math.cos(degToRad(angle))}
            y2={cy + (size === 'xs' ? r - 4.5 : r - 6) * Math.sin(degToRad(angle))}
            stroke={isNeutral ? '#E2E8F0' : accentColor}
            strokeWidth={size === 'xs' ? 1.5 : 2}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <span
        className={`font-semibold tracking-wider text-slate-400 leading-none ${
          size === 'xs' ? 'mt-0.5 text-[8px]' : 'mt-0.5 text-[10px]'
        }`}
      >
        {label}
      </span>
      {dragging && formatValue && (
        <span className="font-mono-num text-[10px] text-white">
          {formatValue(value)}
        </span>
      )}
    </div>
  );
};
