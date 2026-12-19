import { AlertTriangle, CheckCircle2, Cpu, Database, Lock, Unlock } from 'lucide-react';
import type { ThreadStep } from '../engine/concurrencyData';
import { pickLocalized } from '../engine/eventLoopData';
import { useI18n } from '../i18n';

interface ThreadsMutexViewProps {
  step: ThreadStep;
}

export function ThreadsMutexView({ step }: ThreadsMutexViewProps) {
  const { locale, t } = useI18n();

  return (
    <div className="conc-panel">
      {/* Alert Banner (Race / Deadlock / Safe) */}
      {step.alert && (
        <div className={`tm-alert tm-alert--${step.alert.kind}`}>
          {step.alert.kind === 'safe' ? (
            <CheckCircle2 size={15} />
          ) : (
            <AlertTriangle size={15} />
          )}
          <span>{pickLocalized(step.alert.text, locale)}</span>
        </div>
      )}

      {/* Threads Row */}
      <div className="tm-section-title">
        <Cpu size={13} />
        <span>{t.threadsSectionLabel}</span>
      </div>
      <div className="tm-threads-grid">
        {step.threads.map((th) => (
          <div key={th.id} className={`tm-thread-card tm-thread-card--${th.status}`}>
            <div className="tm-thread-card__header">
              <span className="tm-thread-card__name">{th.name}</span>
              <span className={`tm-badge tm-badge--${th.status}`}>
                {th.status.toUpperCase()}
              </span>
            </div>
            <div className="tm-thread-card__op">{th.currentOp}</div>

            {Object.keys(th.localRegs).length > 0 && (
              <div className="tm-regs">
                {Object.entries(th.localRegs).map(([k, v]) => (
                  <span key={k} className="tm-reg-chip">
                    {k} = <strong>{v}</strong>
                  </span>
                ))}
              </div>
            )}

            <div className="tm-locks-row">
              {th.holdingLocks.map((lk) => (
                <span key={lk} className="tm-lock-chip tm-lock-chip--held">
                  <Lock size={10} />
                  <span>{lk}</span>
                </span>
              ))}
              {th.waitingForLock && (
                <span className="tm-lock-chip tm-lock-chip--wait">
                  <AlertTriangle size={10} />
                  <span>wait: {th.waitingForLock}</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Mutexes & Shared Memory Row */}
      <div className="tm-bottom-grid">
        {step.mutexes.length > 0 && (
          <div className="tm-box">
            <div className="tm-section-title">
              <Lock size={13} />
              <span>{t.mutexesSectionLabel}</span>
            </div>
            <div className="tm-list">
              {step.mutexes.map((mx) => (
                <div
                  key={mx.id}
                  className={`tm-mutex-row ${mx.owner ? 'tm-mutex-row--locked' : 'tm-mutex-row--free'}`}
                >
                  <div className="tm-mutex-row__left">
                    {mx.owner ? <Lock size={13} /> : <Unlock size={13} />}
                    <strong>{mx.name}</strong>
                  </div>
                  <div className="tm-mutex-row__right">
                    <span>
                      {mx.owner ? `${t.mutexOwnerLabel}: ${mx.owner}` : t.mutexFreeLabel}
                    </span>
                    {mx.waitQueue.length > 0 && (
                      <span className="tm-wait-queue">
                        {t.mutexQueueLabel}: [{mx.waitQueue.join(', ')}]
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="tm-box">
          <div className="tm-section-title">
            <Database size={13} />
            <span>{t.sharedMemoryLabel}</span>
          </div>
          <div className="tm-list">
            {step.sharedResources.map((res) => (
              <div
                key={res.name}
                className={`tm-resource-row ${
                  res.corrupted
                    ? 'tm-resource-row--corrupted'
                    : res.highlight
                      ? 'tm-resource-row--highlight'
                      : ''
                }`}
              >
                <span className="tm-resource-row__name">{res.name}</span>
                <code className="tm-resource-row__val">{res.value}</code>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
