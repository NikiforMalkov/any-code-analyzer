import { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Shuffle,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  buildRace,
  generateRaceInput,
  RACE_PRESETS,
  type RaceAlgorithmTrace,
  type RacePresetId,
} from '../engine/raceEngine';
import { useI18n } from '../i18n';

const ARRAY_SIZES = [8, 12, 16, 24] as const;

const RACE_SPEEDS = [
  { label: '0.5x', ms: 420 },
  { label: '1x', ms: 180 },
  { label: '2x', ms: 85 },
  { label: '4x', ms: 35 },
];

export function AlgorithmRaceVisualizer() {
  const { t, locale } = useI18n();
  const [presetId, setPresetId] = useState<RacePresetId>('bubble-vs-quick');
  const [size, setSize] = useState<number>(12);
  const [seed, setSeed] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(180);

  const preset = useMemo(
    () => RACE_PRESETS.find((p) => p.id === presetId) ?? RACE_PRESETS[0],
    [presetId]
  );

  const raceInput = useMemo(
    () => generateRaceInput(preset.kind, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preset.kind, size, seed]
  );

  const [leftTrace, rightTrace] = useMemo(
    () => buildRace(presetId, raceInput.array, raceInput.target),
    [presetId, raceInput]
  );

  const maxSteps = Math.max(leftTrace.frames.length, rightTrace.frames.length);
  const maxValue = useMemo(
    () => Math.max(10, ...raceInput.array),
    [raceInput.array]
  );

  const handleResetRace = (newPresetId = presetId, newSize = size, bumpSeed = false) => {
    setIsPlaying(false);
    setStepIndex(0);
    if (newPresetId !== presetId) setPresetId(newPresetId);
    if (newSize !== size) setSize(newSize);
    if (bumpSeed) setSeed((s) => s + 1);
  };

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= maxSteps - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(maxSteps - 1, prev + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIndex, maxSteps, speedMs]);

  const handleTogglePlay = () => {
    if (stepIndex >= maxSteps - 1) {
      setStepIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const leftTotal = leftTrace.frames.length - 1;
  const rightTotal = rightTrace.frames.length - 1;
  const leftDone = stepIndex >= leftTotal;
  const rightDone = stepIndex >= rightTotal;
  const leftWon = leftDone && leftTotal < rightTotal;
  const rightWon = rightDone && rightTotal < leftTotal;

  const renderLane = (trace: RaceAlgorithmTrace, won: boolean) => {
    const clampedIdx = Math.min(stepIndex, trace.frames.length - 1);
    const frame = trace.frames[clampedIdx];
    const totalFrames = trace.frames.length - 1;
    const isFinished = stepIndex >= totalFrames;
    const progress = totalFrames > 0 ? Math.round((clampedIdx / totalFrames) * 100) : 100;

    return (
      <div className={`race-lane ${won ? 'race-lane--winner' : ''}`}>
        <div className="race-lane__header">
          <div className="race-lane__title-group">
            <span className="race-lane__dot" style={{ background: trace.color }} />
            <h3 className="race-lane__title">{trace.name}</h3>
            <span className="race-lane__complexity">{trace.complexity}</span>
          </div>
          {won && (
            <span className="race-winner-badge">
              <Trophy size={12} /> {t.raceWinner}
            </span>
          )}
          {!won && isFinished && (
            <span className="race-done-badge">{t.raceFinished}</span>
          )}
        </div>

        <div className="race-metrics">
          <div className="race-metric">
            <span className="race-metric__label">{t.raceComparisons}</span>
            <span className="race-metric__value">{frame.comparisons}</span>
          </div>
          <div className="race-metric">
            <span className="race-metric__label">{t.raceSwaps}</span>
            <span className="race-metric__value">{frame.swaps}</span>
          </div>
          <div className="race-metric">
            <span className="race-metric__label">{t.raceSteps}</span>
            <span className="race-metric__value">
              {clampedIdx} / {totalFrames}
            </span>
          </div>
        </div>

        <div className="race-progress-track">
          <div
            className="race-progress-fill"
            style={{ width: `${progress}%`, background: trace.color }}
          />
        </div>

        <div className="race-bars">
          {frame.array.map((val, idx) => {
            const isA = frame.highlightA.includes(idx);
            const isB = frame.highlightB.includes(idx);
            const isSorted = frame.sorted.includes(idx);
            const heightPct = Math.max(12, Math.round((val / maxValue) * 100));

            let barClass = 'race-bar';
            if (isSorted) barClass += ' race-bar--sorted';
            else if (isB) barClass += ' race-bar--swap';
            else if (isA) barClass += ' race-bar--compare';

            return (
              <div key={idx} className="race-bar-col">
                <div
                  className={barClass}
                  style={{ height: `${heightPct}%` }}
                  title={`[${idx}] = ${val}`}
                />
                {size <= 16 && <span className="race-bar-label">{val}</span>}
              </div>
            );
          })}
        </div>

        <div className="race-note">{frame.note}</div>
      </div>
    );
  };

  return (
    <main className="race-workspace">
      <div className="race-toolbar">
        <div className="race-toolbar__group">
          <span className="race-toolbar__label">
            <Zap size={14} /> {t.raceModeTitle}
          </span>
          <div className="race-preset-pills">
            {RACE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`race-pill ${presetId === p.id ? 'race-pill--active' : ''}`}
                onClick={() => handleResetRace(p.id, size, true)}
              >
                {p.label[locale]}
              </button>
            ))}
          </div>
        </div>

        <div className="race-toolbar__group">
          <span className="race-toolbar__label">{t.raceArraySize}</span>
          <div className="race-size-pills">
            {ARRAY_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                className={`speed-btn ${size === s ? 'speed-btn--active' : ''}`}
                onClick={() => handleResetRace(presetId, s, true)}
              >
                n={s}
              </button>
            ))}
          </div>

          {preset.kind === 'search' && (
            <span className="race-target-pill">
              target = <strong>{raceInput.target}</strong>
            </span>
          )}

          <button
            type="button"
            className="randomize-btn"
            onClick={() => handleResetRace(presetId, size, true)}
            title={t.randomizeInputs}
          >
            <Shuffle size={14} />
            <span>{t.randomizeInputsShort}</span>
          </button>
        </div>
      </div>

      <div className="race-grid">
        {renderLane(leftTrace, leftWon)}
        {renderLane(rightTrace, rightWon)}
      </div>

      <div className="playback-bar race-playback-bar">
        <div className="playback-controls">
          <button
            className="icon-btn"
            onClick={() => {
              setIsPlaying(false);
              setStepIndex(0);
            }}
            title={t.playbackReset}
            disabled={stepIndex === 0}
          >
            <RotateCcw size={16} />
          </button>
          <button
            className="icon-btn"
            onClick={() => {
              setIsPlaying(false);
              setStepIndex((p) => Math.max(0, p - 1));
            }}
            title={t.playbackPrev}
            disabled={stepIndex <= 0}
          >
            <SkipBack size={16} />
          </button>
          <button
            className="play-btn"
            onClick={handleTogglePlay}
            title={isPlaying ? t.playbackPause : t.playbackPlay}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            className="icon-btn"
            onClick={() => {
              setIsPlaying(false);
              setStepIndex((p) => Math.min(maxSteps - 1, p + 1));
            }}
            title={t.playbackNext}
            disabled={stepIndex >= maxSteps - 1}
          >
            <SkipForward size={16} />
          </button>
        </div>

        <div className="playback-timeline">
          <div className="playback-meta">
            <span className="playback-step-counter">
              {t.playbackStep} <strong>{stepIndex + 1}</strong> / {maxSteps}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, maxSteps - 1)}
            value={stepIndex}
            onChange={(e) => {
              setIsPlaying(false);
              setStepIndex(Number(e.target.value));
            }}
            className="playback-slider"
            disabled={maxSteps <= 1}
          />
        </div>

        <div className="playback-speed">
          {RACE_SPEEDS.map((s) => (
            <button
              key={s.label}
              className={`speed-btn ${speedMs === s.ms ? 'speed-btn--active' : ''}`}
              onClick={() => setSpeedMs(s.ms)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
