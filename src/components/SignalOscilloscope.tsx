import React, { useMemo } from 'react';

export interface SignalSample {
  t: number;
  value: number;
  closed: boolean;
}

interface SignalOscilloscopeProps {
  samples: SignalSample[];
  threshold: number;
  currentValue: number;
  currentEar: number;
  confidence: number;
  isBlinkActive: boolean;
  blinkElapsedMs: number;
  shortMaxMs: number;
  longMinMs: number;
  longMaxMs: number;
  isRunning: boolean;
}

export const SignalOscilloscope: React.FC<SignalOscilloscopeProps> = ({
  samples,
  threshold,
  currentValue,
  currentEar,
  confidence,
  isBlinkActive,
  blinkElapsedMs,
  shortMaxMs,
  longMinMs,
  longMaxMs,
  isRunning,
}) => {
  const width = 760;
  const height = 144;
  const padTop = 14;
  const padBottom = 22;
  const padLeft = 38;
  const padRight = 14;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { linePath, areaPath, thresholdY } = useMemo(() => {
    const tY = padTop + (1 - Math.max(0, Math.min(1, threshold))) * plotH;
    if (samples.length < 2) {
      return { linePath: '', areaPath: '', thresholdY: tY };
    }

    const pts = samples.map((s, idx) => {
      const x = padLeft + (idx / Math.max(1, samples.length - 1)) * plotW;
      const clamped = Math.max(0, Math.min(1, s.value));
      const y = padTop + (1 - clamped) * plotH;
      return { x, y };
    });

    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

    return { linePath: line, areaPath: area, thresholdY: tY };
  }, [samples, threshold, plotH, plotW]);

  const blinkProgressPct = Math.min(100, (blinkElapsedMs / Math.max(1, longMaxMs)) * 100);
  const dotCutoffPct = Math.min(100, (shortMaxMs / Math.max(1, longMaxMs)) * 100);
  const isDashZone = blinkElapsedMs >= longMinMs;

  return (
    <div className="border-t border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-xs font-semibold tracking-wider text-slate-600 uppercase dark:text-slate-400">
            Eye Aspect Ratio &amp; Openness Trace
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">EAR {currentEar.toFixed(2)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Open {currentValue.toFixed(2)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Confidence {Math.round(confidence * 100)}%
            </span>
          </div>
        </div>

        {/* Live Blink Duration Bar */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {isBlinkActive
              ? isDashZone
                ? 'Long Blink — Dash'
                : 'Short Blink · Dot'
              : isRunning
                ? 'Eyes Open'
                : 'Standby'}
          </span>
          <div className="relative h-2.5 w-36 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full transition-colors duration-75 ${
                isBlinkActive
                  ? isDashZone
                    ? 'bg-amber-500'
                    : 'bg-teal-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
              style={{ width: `${isBlinkActive ? blinkProgressPct : 0}%` }}
            />
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 w-0.5 bg-slate-900/60 dark:bg-white/70"
              style={{ left: `${dotCutoffPct}%` }}
            />
          </div>
          <span className="w-16 text-right font-mono text-xs font-semibold text-slate-800 tabular-nums dark:text-slate-100">
            {Math.round(blinkElapsedMs)} ms
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-lg border border-slate-200 bg-[#F8FBFF] dark:border-slate-800 dark:bg-slate-950/60">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-32 w-full select-none"
          role="img"
          aria-label="Real-time eye openness and EAR signal waveform"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const y = padTop + (1 - tick) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[9px] tabular-nums dark:fill-slate-500"
                >
                  {tick.toFixed(2)}
                </text>
              </g>
            );
          })}

          <rect
            x={padLeft}
            y={thresholdY}
            width={plotW}
            height={Math.max(0, padTop + plotH - thresholdY)}
            className="fill-teal-500/[0.08] dark:fill-teal-400/[0.08]"
          />

          {areaPath && (
            <path d={areaPath} className="fill-blue-600/10 dark:fill-teal-400/10" />
          )}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              className="stroke-blue-600 dark:stroke-teal-400"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
          )}

          <line
            x1={padLeft}
            y1={thresholdY}
            x2={width - padRight}
            y2={thresholdY}
            className="stroke-amber-500"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />
          <text
            x={width - padRight - 4}
            y={Math.max(padTop + 10, thresholdY - 5)}
            textAnchor="end"
            className="fill-amber-600 font-mono text-[9px] font-medium dark:fill-amber-400"
          >
            BLINK THRESHOLD ({threshold.toFixed(2)})
          </text>
        </svg>
      </div>
    </div>
  );
};
