import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
} from 'lucide-react';
import type { ExecutionStep } from '../engine/types';
import { useI18n } from '../i18n';

interface PlaybackBarProps {
  steps: ExecutionStep[];
  currentStepIndex: number;
  isPlaying: boolean;
  speedMs: number;
  onStepChange: (index: number) => void;
  onTogglePlay: () => void;
  onReset: () => void;
  onSpeedChange: (ms: number) => void;
}

const SPEEDS = [
  { label: '0.5x', ms: 1200 },
  { label: '1x', ms: 650 },
  { label: '2x', ms: 320 },
  { label: '4x', ms: 140 },
];

export function PlaybackBar({
  steps,
  currentStepIndex,
  isPlaying,
  speedMs,
  onStepChange,
  onTogglePlay,
  onReset,
  onSpeedChange,
}: PlaybackBarProps) {
  const { t } = useI18n();
  const total = steps.length;
  const current = steps[currentStepIndex];

  return (
    <div className="playback-bar">
      <div className="playback-controls">
        <button
          className="icon-btn"
          onClick={onReset}
          title={t.playbackReset}
          disabled={total === 0}
        >
          <RotateCcw size={16} />
        </button>
        <button
          className="icon-btn"
          onClick={() => onStepChange(Math.max(0, currentStepIndex - 1))}
          title={t.playbackPrev}
          disabled={currentStepIndex <= 0}
        >
          <SkipBack size={16} />
        </button>
        <button
          className="play-btn"
          onClick={onTogglePlay}
          title={isPlaying ? t.playbackPause : t.playbackPlay}
          disabled={total === 0}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          className="icon-btn"
          onClick={() => onStepChange(Math.min(total - 1, currentStepIndex + 1))}
          title={t.playbackNext}
          disabled={currentStepIndex >= total - 1}
        >
          <SkipForward size={16} />
        </button>
      </div>

      <div className="playback-timeline">
        <div className="playback-meta">
          <span className="playback-step-counter">
            {t.playbackStep} <strong>{total > 0 ? currentStepIndex + 1 : 0}</strong> / {total}
          </span>
          {current && (
            <span className="playback-desc" title={current.description}>
              <span className="playback-line-pill">L{current.line}</span>
              {current.description}
            </span>
          )}
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          value={currentStepIndex}
          onChange={(e) => onStepChange(Number(e.target.value))}
          className="playback-slider"
          disabled={total <= 1}
        />
      </div>

      <div className="playback-speed">
        {SPEEDS.map((s) => (
          <button
            key={s.label}
            className={`speed-btn ${speedMs === s.ms ? 'speed-btn--active' : ''}`}
            onClick={() => onSpeedChange(s.ms)}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
