import { ArrowRight, Cpu, Layers } from 'lucide-react';
import type { GoChannelStep } from '../engine/concurrencyData';
import { useI18n } from '../i18n';

interface GoChannelsViewProps {
  step: GoChannelStep;
}

export function GoChannelsView({ step }: GoChannelsViewProps) {
  const { t } = useI18n();
  const { channel, goroutines } = step;
  const isUnbuffered = channel.capacity === 0;

  return (
    <div className="conc-panel">
      {/* Goroutines */}
      <div className="tm-section-title">
        <Cpu size={13} />
        <span>{t.goGoroutinesLabel}</span>
      </div>
      <div className="tm-threads-grid">
        {goroutines.map((g) => (
          <div key={g.id} className={`go-card go-card--${g.status}`}>
            <div className="go-card__header">
              <span className="go-card__name">{g.name}</span>
              <span className={`go-badge go-badge--${g.status}`}>
                {g.status.replace('-', ' ').toUpperCase()}
              </span>
            </div>
            <div className="go-card__action">{g.action}</div>
            {g.pendingValue && (
              <div className="go-card__pending">
                <span>pending:</span> <code>{g.pendingValue}</code>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Channel Pipe */}
      <div className="tm-section-title" style={{ marginTop: 8 }}>
        <Layers size={13} />
        <span>
          {t.goChannelLabel}: {channel.name}
        </span>
      </div>

      <div className={`go-channel-box ${isUnbuffered ? 'go-channel-box--unbuffered' : ''}`}>
        {isUnbuffered ? (
          channel.handoff ? (
            <div className="go-handoff">
              <span className="go-handoff__peer">{channel.handoff.from}</span>
              <ArrowRight size={15} className="go-handoff__arrow" />
              <span className="go-handoff__val">{channel.handoff.value}</span>
              <ArrowRight size={15} className="go-handoff__arrow" />
              <span className="go-handoff__peer">{channel.handoff.to}</span>
            </div>
          ) : (
            <div className="go-channel-empty">
              {t.goUnbufferedHint}
            </div>
          )
        ) : (
          <div className="go-buffer-slots">
            {Array.from({ length: channel.capacity }).map((_, idx) => {
              const val = channel.buffer[idx];
              return (
                <div
                  key={idx}
                  className={`go-slot ${val !== undefined ? 'go-slot--filled' : 'go-slot--empty'}`}
                >
                  <span className="go-slot__idx">slot {idx}</span>
                  <span className="go-slot__val">{val ?? '—'}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
