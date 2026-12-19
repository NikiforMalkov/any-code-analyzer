import { CheckCircle2, Clock, XCircle, Ban } from 'lucide-react';
import type { PromiseCombinatorStep } from '../engine/concurrencyData';
import { useI18n } from '../i18n';

interface PromiseTimelineViewProps {
  step: PromiseCombinatorStep;
  combinatorLabel: string;
}

export function PromiseTimelineView({ step, combinatorLabel }: PromiseTimelineViewProps) {
  const { t } = useI18n();
  const timePercent = Math.min(100, (step.timeMs / step.maxTimeMs) * 100);
  const settledPercent =
    step.combinatorState.settledAtMs !== undefined
      ? Math.min(100, (step.combinatorState.settledAtMs / step.maxTimeMs) * 100)
      : null;

  return (
    <div className="conc-panel">
      {/* Time Axis Header */}
      <div className="pt-axis-header">
        <span className="pt-axis-label">{t.promiseTimelineAxis}</span>
        <span className="pt-time-badge">
          <Clock size={12} />
          <span>
            t = {step.timeMs}ms / {step.maxTimeMs}ms
          </span>
        </span>
      </div>

      {/* Tracks */}
      <div className="pt-tracks">
        {/* Vertical current-time playhead */}
        <div className="pt-playhead" style={{ left: `calc(118px + (100% - 134px) * ${timePercent / 100})` }} />
        {settledPercent !== null && (
          <div
            className={`pt-settle-line pt-settle-line--${step.combinatorState.status}`}
            style={{ left: `calc(118px + (100% - 134px) * ${settledPercent / 100})` }}
          />
        )}

        {step.tracks.map((track) => {
          const widthPct = Math.min(100, (track.elapsedMs / step.maxTimeMs) * 100);
          const targetPct = Math.min(100, (track.settleTimeMs / step.maxTimeMs) * 100);
          return (
            <div
              key={track.id}
              className={`pt-track ${track.ignored ? 'pt-track--ignored' : ''}`}
            >
              <div className="pt-track__name">
                <span>{track.label}</span>
                <span className="pt-track__ms">{track.settleTimeMs}ms</span>
              </div>
              <div className="pt-track__lane">
                {/* Target marker */}
                <div className="pt-track__target" style={{ left: `${targetPct}%` }} />
                {/* Progress bar */}
                <div
                  className={`pt-track__bar pt-track__bar--${track.status}`}
                  style={{ width: `${Math.max(widthPct, 2)}%` }}
                />
                {/* Settled pill */}
                {track.status !== 'pending' && (
                  <div
                    className={`pt-track__pill pt-track__pill--${track.status}`}
                    style={{ left: `${Math.min(targetPct, 78)}%` }}
                  >
                    {track.status === 'fulfilled' ? (
                      <CheckCircle2 size={11} />
                    ) : (
                      <XCircle size={11} />
                    )}
                    <span>{track.value ?? track.status}</span>
                    {track.ignored && <Ban size={10} className="pt-ignored-icon" />}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Combinator Outcome Card */}
      <div className={`pt-outcome pt-outcome--${step.combinatorState.status}`}>
        <div className="pt-outcome__header">
          <span className="pt-outcome__title">{combinatorLabel}</span>
          <span className={`pt-status-pill pt-status-pill--${step.combinatorState.status}`}>
            {step.combinatorState.status.toUpperCase()}
            {step.combinatorState.settledAtMs !== undefined
              ? ` @ ${step.combinatorState.settledAtMs}ms`
              : ''}
          </span>
        </div>
        {step.combinatorState.result && (
          <div className="pt-outcome__result">
            <code>{step.combinatorState.result}</code>
          </div>
        )}
      </div>
    </div>
  );
}
