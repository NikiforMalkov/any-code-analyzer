import { useEffect, useState } from 'react';
import {
  Code2,
  Cpu,
  Info,
  Layers,
  MemoryStick,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  FastForward,
  X,
  Terminal,
  Trash2,
  Zap,
  ArrowRight,
  Link2,
} from 'lucide-react';
import {
  getGcExamplesByRuntime,
  pickGcText,
  type GcRuntime,
} from '../engine/gcMemoryData';
import { CodeEditorPane } from './CodeEditorPane';
import { useI18n } from '../i18n';

export function GcMemoryVisualizer() {
  const { locale, t } = useI18n();
  const [runtime, setRuntime] = useState<GcRuntime>('js');
  const runtimeExamples = getGcExamplesByRuntime(runtime);
  const [selectedExampleId, setSelectedExampleId] = useState<string>(runtimeExamples[0].id);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1600);
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set());

  const handleToggleBreakpoint = (line: number) => {
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });
  };

  const handleClearBreakpoints = () => setBreakpoints(new Set());

  const handleContinueToBreakpoint = () => {
    setIsPlaying(false);
    for (let i = stepIndex + 1; i < steps.length; i++) {
      if (breakpoints.has(steps[i].line)) {
        setStepIndex(i);
        return;
      }
    }
    setStepIndex(steps.length - 1);
  };

  const example =
    runtimeExamples.find((ex) => ex.id === selectedExampleId) ?? runtimeExamples[0];
  const steps = example.steps;
  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];

  const handleRuntimeChange = (nextRuntime: GcRuntime) => {
    if (nextRuntime === runtime) return;
    setRuntime(nextRuntime);
    const nextList = getGcExamplesByRuntime(nextRuntime);
    setSelectedExampleId(nextList[0].id);
    setStepIndex(0);
    setIsPlaying(false);
    setBreakpoints(new Set());
  };

  const handleSelectExample = (id: string) => {
    setSelectedExampleId(id);
    setStepIndex(0);
    setIsPlaying(false);
    setBreakpoints(new Set());
  };

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIndex, steps.length, speedMs]);

  const handleTogglePlay = () => {
    if (stepIndex >= steps.length - 1) {
      setStepIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const isJs = runtime === 'js';

  const statusLabel = (status: string) => {
    if (status === 'marked') return t.gcStatusMarked;
    if (status === 'unreachable') return t.gcStatusUnreachable;
    if (status === 'swept') return t.gcStatusSwept;
    if (status === 'closure-env') return t.gcStatusClosureEnv;
    return t.gcStatusActive;
  };

  return (
    <div className="el-shell">
      {/* Sub-toolbar: Runtime switcher + Examples */}
      <div className="el-toolbar">
        <div className="el-runtime-tabs">
          <button
            className={`el-runtime-tab ${isJs ? 'el-runtime-tab--active' : ''}`}
            onClick={() => handleRuntimeChange('js')}
          >
            <Zap size={14} />
            <span>{t.gcJsTab}</span>
          </button>
          <button
            className={`el-runtime-tab ${!isJs ? 'el-runtime-tab--active el-runtime-tab--python' : ''}`}
            onClick={() => handleRuntimeChange('python')}
          >
            <Cpu size={14} />
            <span>{t.gcPythonTab}</span>
          </button>
        </div>

        <div className="el-examples">
          <span className="el-examples__label">{t.eventLoopExamplesLabel}:</span>
          {runtimeExamples.map((ex) => (
            <button
              key={ex.id}
              className={`example-pill ${ex.id === example.id ? 'example-pill--active' : ''}`}
              onClick={() => handleSelectExample(ex.id)}
            >
              <span>{pickGcText(ex.title, locale)}</span>
              <span className="example-pill__badge">{ex.badge}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split */}
      <div className="workspace-split">
        {/* Left: Code & Description */}
        <section className="pane pane--editor">
          <div className="pane-header">
            <div className="pane-header__left">
              <Code2 size={15} />
              <span>{pickGcText(example.title, locale)}</span>
              <span className="mode-pill">{example.badge}</span>
            </div>
          </div>

          <div className="el-desc-banner">
            <Info size={14} className="el-desc-banner__icon" />
            <span>{pickGcText(example.description, locale)}</span>
          </div>

          <CodeEditorPane
            code={example.code}
            language={example.language}
            activeLine={currentStep.line}
            hotspots={[]}
            breakpoints={breakpoints}
            onToggleBreakpoint={handleToggleBreakpoint}
            onChange={() => {}}
          />
        </section>

        {/* Right: Stack vs Heap + GC Diagram + Console + Playback */}
        <section className="pane pane--visual">
          <div className="pane-header">
            <div className="pane-header__left">
              <Trash2 size={15} style={{ color: isJs ? '#38bdf8' : '#a78bfa' }} />
              <span>{isJs ? t.gcJsTitle : t.gcPythonTitle}</span>
              <span className="mode-pill">
                {t.playbackStep} {stepIndex + 1} / {steps.length}
              </span>
            </div>
            <span className="gc-lang-note">{t.gcSupportedNote}</span>
          </div>

          <div className="el-visual-body">
            {/* Phase Status Banner */}
            <div className={`el-status-card gc-phase--${currentStep.phase}`}>
              <div className="el-status-card__top">
                <span className="el-status-badge">
                  <MemoryStick size={12} />
                  {pickGcText(currentStep.statusBadge, locale)}
                </span>
                <span className="el-line-pill">Line {currentStep.line}</span>
              </div>
              <p className="el-status-card__text">
                {pickGcText(currentStep.explanation, locale)}
              </p>
            </div>

            {/* Two-column Stack (Roots) -> Heap Visualization */}
            <div className="gc-board">
              {/* Stack / GC Roots */}
              <div className="gc-column gc-column--stack">
                <div className="gc-column__header">
                  <Layers size={14} />
                  <span>{t.gcStackRoots}</span>
                </div>
                <div className="gc-column__body">
                  {currentStep.stackFrames.map((frame) => (
                    <div key={frame.id} className={`gc-frame gc-frame--${frame.kind}`}>
                      <div className="gc-frame__title">{frame.label}</div>
                      {frame.vars.length === 0 ? (
                        <div className="gc-frame__empty">{t.elEmpty}</div>
                      ) : (
                        <div className="gc-frame__vars">
                          {frame.vars.map((v) => (
                            <div
                              key={v.name}
                              className={`gc-var-row ${v.isNull ? 'gc-var-row--null' : ''}`}
                            >
                              <span className="gc-var-row__name">{v.name}</span>
                              <span className="gc-var-row__val">
                                {v.targetHeapId && <ArrowRight size={11} className="gc-ref-arrow" />}
                                {v.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Heap Objects */}
              <div className="gc-column gc-column--heap">
                <div className="gc-column__header">
                  <MemoryStick size={14} />
                  <span>{t.gcHeapMemory}</span>
                  <span className="el-box__count">
                    {currentStep.heapObjects.filter((o) => o.status !== 'swept').length}
                  </span>
                </div>
                <div className="gc-column__body">
                  {currentStep.heapObjects.map((obj) => (
                    <div key={obj.id} className={`gc-heap-card gc-heap-card--${obj.status}`}>
                      <div className="gc-heap-card__top">
                        <div className="gc-heap-card__title-group">
                          <span className="gc-heap-card__id">{obj.id}</span>
                          <span className="gc-heap-card__label">{obj.label}</span>
                        </div>
                        <div className="gc-heap-card__badges">
                          {obj.refCount !== undefined && (
                            <span
                              className={`gc-refcount-pill ${
                                obj.refCount === 0
                                  ? 'gc-refcount-pill--zero'
                                  : obj.status === 'unreachable'
                                    ? 'gc-refcount-pill--leak'
                                    : ''
                              }`}
                            >
                              ref: {obj.refCount}
                            </span>
                          )}
                          <span className={`gc-status-pill gc-status-pill--${obj.status}`}>
                            {statusLabel(obj.status)}
                          </span>
                        </div>
                      </div>
                      <div className="gc-heap-card__fields">{obj.fields}</div>
                      {obj.pointsTo && obj.pointsTo.length > 0 && (
                        <div className="gc-heap-card__links">
                          {obj.pointsTo.map((link, idx) => (
                            <span key={idx} className="gc-heap-link-chip">
                              <Link2 size={10} />
                              {link.label} → {link.targetHeapId}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Console Output */}
            <div className="el-console">
              <div className="el-console__header">
                <Terminal size={13} />
                <span>{t.consoleOutput}</span>
              </div>
              <div className="el-console__body">
                {currentStep.consoleOutput.length === 0 ? (
                  <span className="el-console__empty">{t.noConsoleOutput}</span>
                ) : (
                  currentStep.consoleOutput.map((line, idx) => (
                    <div key={`${idx}-${line}`} className="el-console__line">
                      <span className="el-console__prompt">&gt;</span>
                      <span>{line}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="playback-bar">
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
                <RotateCcw size={15} />
              </button>
              <button
                className="icon-btn"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((p) => Math.max(0, p - 1));
                }}
                title={t.playbackPrev}
                disabled={stepIndex === 0}
              >
                <SkipBack size={15} />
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
                  setStepIndex((p) => Math.min(steps.length - 1, p + 1));
                }}
                title={t.playbackNext}
                disabled={stepIndex >= steps.length - 1}
              >
                <SkipForward size={15} />
              </button>
              <button
                className={`icon-btn breakpoint-continue-btn ${breakpoints.size > 0 ? 'breakpoint-continue-btn--active' : ''}`}
                onClick={handleContinueToBreakpoint}
                title={t.continueToBreakpoint}
                disabled={steps.length === 0 || breakpoints.size === 0 || stepIndex >= steps.length - 1}
              >
                <FastForward size={15} />
                {breakpoints.size > 0 && (
                  <span className="breakpoint-count-badge">{breakpoints.size}</span>
                )}
              </button>
              {breakpoints.size > 0 && (
                <button
                  className="icon-btn breakpoint-clear-btn"
                  onClick={handleClearBreakpoints}
                  title={t.clearBreakpoints}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="playback-scrubber">
              <span className="playback-counter">
                {t.playbackStep} <strong>{stepIndex + 1}</strong> / {steps.length}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, steps.length - 1)}
                value={stepIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  setStepIndex(Number(e.target.value));
                }}
                className="scrubber-input"
              />
            </div>

            <div className="playback-speed">
              <select
                className="speed-select"
                value={speedMs}
                onChange={(e) => setSpeedMs(Number(e.target.value))}
              >
                <option value={2400}>0.5x</option>
                <option value={1600}>1x</option>
                <option value={950}>1.5x</option>
                <option value={500}>2x</option>
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
