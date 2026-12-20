import { useEffect, useMemo, useRef, useState } from 'react';
import {
  TrendingUp,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import {
  computeComplexityData,
  JS_MAX_STEPS,
  SAMPLE_SIZES,
  type ComplexityPoint,
  type ComplexityWorkerRequest,
  type ComplexityWorkerResponse,
} from '../engine/complexityWorker';
import type { ComplexityInfo, SupportedLanguage } from '../engine/types';
import { useI18n } from '../i18n';

interface ComplexityChartProps {
  code: string;
  language: SupportedLanguage;
  complexity: ComplexityInfo;
  baseStepsCount: number;
}

export function ComplexityChart({
  code,
  language,
  complexity,
  baseStepsCount,
}: ComplexityChartProps) {
  const { t, locale } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [runSeed, setRunSeed] = useState(0);
  const [isComputing, setIsComputing] = useState(false);
  const [points, setPoints] = useState<ComplexityPoint[]>([]);
  const [usedFallback, setUsedFallback] = useState(false);
  const [hitLimit, setHitLimit] = useState(false);
  const [stepLimit, setStepLimit] = useState(JS_MAX_STEPS);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  // Create Web Worker lazily while chart is expanded, terminate on unmount
  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;

    const requestId = ++requestIdRef.current;
    const payload: ComplexityWorkerRequest = {
      requestId,
      code,
      language,
      locale,
      bigO: complexity.time,
      baseStepsCount,
    };

    const applyResponse = (res: ComplexityWorkerResponse) => {
      if (res.requestId !== requestIdRef.current) return;
      setPoints(res.points);
      setUsedFallback(res.usedFallback);
      setHitLimit(res.hitLimit);
      setStepLimit(res.stepLimit);
      setIsComputing(false);
    };

    setIsComputing(true);

    try {
      if (!workerRef.current) {
        workerRef.current = new Worker(
          new URL('../engine/complexityWorker.ts', import.meta.url),
          { type: 'module' }
        );
      }
      const worker = workerRef.current;
      worker.onmessage = (event: MessageEvent<ComplexityWorkerResponse>) => {
        applyResponse(event.data);
      };
      worker.onerror = () => {
        applyResponse(computeComplexityData(payload));
      };
      worker.postMessage(payload);
    } catch {
      // Fallback for environments where module workers are unavailable
      const timer = window.setTimeout(() => {
        applyResponse(computeComplexityData(payload));
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [expanded, code, language, complexity.time, baseStepsCount, locale, runSeed]);

  // Chart geometry
  const W = 280;
  const H = 132;
  const PAD_L = 34;
  const PAD_R = 12;
  const PAD_T = 14;
  const PAD_B = 24;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const maxY = useMemo(() => {
    if (points.length === 0) return 10;
    const m = Math.max(
      ...points.map((p) => Math.max(p.empirical, p.theoretical))
    );
    return Math.max(10, Math.ceil(m * 1.15));
  }, [points]);

  const xFor = (idx: number) =>
    PAD_L + (idx / Math.max(1, SAMPLE_SIZES.length - 1)) * plotW;
  const yFor = (val: number) =>
    PAD_T + plotH - (Math.min(val, maxY) / maxY) * plotH;

  const empiricalPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.empirical).toFixed(1)}`)
    .join(' ');
  const theoreticalPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.theoretical).toFixed(1)}`)
    .join(' ');

  return (
    <div className="complexity-chart-wrap">
      <button
        type="button"
        className="complexity-chart-toggle"
        onClick={() => setExpanded((e) => !e)}
      >
        <span className="complexity-chart-toggle__left">
          <TrendingUp size={13} />
          <span>{expanded ? t.complexityChartCollapse : t.complexityChartExpand}</span>
        </span>
        {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>

      {expanded && (
        <div className="complexity-chart-body">
          <div className="complexity-chart-header">
            <span className="complexity-chart-title">
              {t.complexityChartTitle}
              {isComputing && (
                <span className="complexity-chart-status" title={t.complexityChartComputing}>
                  <Loader2 size={11} className="complexity-chart-spinner" />
                </span>
              )}
            </span>
            <button
              type="button"
              className="complexity-chart-rerun"
              onClick={() => setRunSeed((s) => s + 1)}
              title={t.complexityChartRun}
              disabled={isComputing}
            >
              <RefreshCw size={11} />
            </button>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="complexity-chart-svg">
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((frac) => {
              const y = PAD_T + plotH * (1 - frac);
              const label = Math.round(maxY * frac);
              return (
                <g key={frac}>
                  <line
                    x1={PAD_L}
                    y1={y}
                    x2={W - PAD_R}
                    y2={y}
                    stroke="rgba(148, 163, 184, 0.16)"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={PAD_L - 5}
                    y={y + 3}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="8.5"
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {/* Theoretical Big-O line */}
            {theoreticalPath && (
              <path
                d={theoreticalPath}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.75"
                strokeDasharray="4 3"
              />
            )}

            {/* Empirical line */}
            {empiricalPath && (
              <path
                d={empiricalPath}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data points & X-axis labels */}
            {points.map((p, i) => {
              const cx = xFor(i);
              const cy = yFor(p.empirical);
              const dotColor = p.capped ? '#f97316' : '#38bdf8';
              return (
                <g key={p.n}>
                  <circle cx={cx} cy={cy} r="3.2" fill={dotColor} stroke="#0f172a" strokeWidth="1.2" />
                  <text
                    x={cx}
                    y={cy - 6}
                    textAnchor="middle"
                    fill={p.capped ? '#fdba74' : '#e2e8f0'}
                    fontSize="8"
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    {p.capped ? `${p.empirical}+` : p.empirical}
                  </text>
                  <text
                    x={cx}
                    y={H - 8}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="8.5"
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    n={p.n}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="complexity-chart-legend">
            <span className="legend-item">
              <span className="legend-dot legend-dot--empirical" />
              {t.complexityChartEmpirical}
            </span>
            <span className="legend-item">
              <span className="legend-dot legend-dot--theoretical" />
              {t.complexityChartTheoretical(complexity.time)}
            </span>
          </div>

          {hitLimit && (
            <div className="complexity-chart-limit-warn">
              <AlertTriangle size={11} />
              <span>{t.complexityChartLimitReached(stepLimit)}</span>
            </div>
          )}

          {usedFallback && (
            <p className="complexity-chart-hint">{t.complexityChartNoArrayHint}</p>
          )}
        </div>
      )}
    </div>
  );
}
