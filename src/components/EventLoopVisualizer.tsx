import { useEffect, useState } from 'react';
import {
  Code2,
  Cpu,
  Layers,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Terminal,
  Timer,
  Zap,
  Clock,
  Info,
} from 'lucide-react';
import {
  getEventLoopExamplesByRuntime,
  pickLocalized,
  type EventLoopRuntime,
  type LoopItem,
} from '../engine/eventLoopData';
import { CodeEditorPane } from './CodeEditorPane';
import { useI18n } from '../i18n';

export function EventLoopVisualizer() {
  const { locale, t } = useI18n();
  const [runtime, setRuntime] = useState<EventLoopRuntime>('js');
  const runtimeExamples = getEventLoopExamplesByRuntime(runtime);
  const [selectedExampleId, setSelectedExampleId] = useState<string>(runtimeExamples[0].id);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1400);

  const example =
    runtimeExamples.find((ex) => ex.id === selectedExampleId) ?? runtimeExamples[0];
  const steps = example.steps;
  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];

  const handleRuntimeChange = (nextRuntime: EventLoopRuntime) => {
    if (nextRuntime === runtime) return;
    setRuntime(nextRuntime);
    const nextList = getEventLoopExamplesByRuntime(nextRuntime);
    setSelectedExampleId(nextList[0].id);
    setStepIndex(0);
    setIsPlaying(false);
  };

  const handleSelectExample = (id: string) => {
    setSelectedExampleId(id);
    setStepIndex(0);
    setIsPlaying(false);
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

  const renderItems = (items: LoopItem[], emptyText: string, reverse = false) => {
    if (items.length === 0) {
      return <div className="el-box__empty">{emptyText}</div>;
    }
    const list = reverse ? [...items].reverse() : items;
    return (
      <div className="el-items">
        {list.map((item) => (
          <div key={item.id} className={`el-item el-item--${item.kind ?? 'sync'}`}>
            <span className="el-item__label">{item.label}</span>
            {item.detail && <span className="el-item__detail">{item.detail}</span>}
          </div>
        ))}
      </div>
    );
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
            <span>{t.eventLoopJsTab}</span>
          </button>
          <button
            className={`el-runtime-tab ${!isJs ? 'el-runtime-tab--active el-runtime-tab--python' : ''}`}
            onClick={() => handleRuntimeChange('python')}
          >
            <Cpu size={14} />
            <span>{t.eventLoopPythonTab}</span>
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
              <span>{pickLocalized(ex.title, locale)}</span>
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
              <span>{pickLocalized(example.title, locale)}</span>
              <span className="mode-pill">{example.badge}</span>
            </div>
          </div>

          <div className="el-desc-banner">
            <Info size={14} className="el-desc-banner__icon" />
            <span>{pickLocalized(example.description, locale)}</span>
          </div>

          <CodeEditorPane
            code={example.code}
            language={example.language}
            activeLine={currentStep.line}
            hotspots={[]}
            onChange={() => {}}
          />
        </section>

        {/* Right: Event Loop Diagram + Console + Playback */}
        <section className="pane pane--visual">
          <div className="pane-header">
            <div className="pane-header__left">
              <RefreshCw
                size={15}
                className={isPlaying ? 'el-spin' : ''}
                style={{ color: isJs ? '#38bdf8' : '#a78bfa' }}
              />
              <span>{isJs ? t.eventLoopJsTitle : t.eventLoopPythonTitle}</span>
              <span className="mode-pill">
                {t.playbackStep} {stepIndex + 1} / {steps.length}
              </span>
            </div>
          </div>

          <div className="el-visual-body">
            {/* Event Loop Status & Explanation Banner */}
            <div className={`el-status-card el-status-card--${currentStep.phase}`}>
              <div className="el-status-card__top">
                <span className="el-status-badge">
                  <RefreshCw size={12} className={currentStep.phase !== 'done' ? 'el-spin-slow' : ''} />
                  {pickLocalized(currentStep.loopStatus, locale)}
                </span>
                <span className="el-line-pill">Line {currentStep.line}</span>
              </div>
              <p className="el-status-card__text">
                {pickLocalized(currentStep.explanation, locale)}
              </p>
            </div>

            {/* 2x2 Architecture Grid */}
            <div className="el-grid">
              {/* Box 1: Call Stack / Running Coroutine */}
              <div
                className={`el-box el-box--stack ${
                  currentStep.activeTransfer === 'priority-to-stack' ||
                  currentStep.activeTransfer === 'secondary-to-stack'
                    ? 'el-box--highlight'
                    : ''
                }`}
              >
                <div className="el-box__header">
                  <Layers size={14} />
                  <span>{isJs ? t.elCallStack : t.elPyRunning}</span>
                  <span className="el-box__count">{currentStep.callStack.length}</span>
                </div>
                <div className="el-box__body">
                  {renderItems(currentStep.callStack, t.elEmpty, true)}
                </div>
              </div>

              {/* Box 2: Web APIs / I/O Selector & Scheduled Timers */}
              <div
                className={`el-box el-box--host ${
                  currentStep.activeTransfer === 'stack-to-host' ? 'el-box--highlight' : ''
                }`}
              >
                <div className="el-box__header">
                  <Timer size={14} />
                  <span>{isJs ? t.elWebApis : t.elPySelector}</span>
                  <span className="el-box__count">{currentStep.asyncHost.length}</span>
                </div>
                <div className="el-box__body">
                  {renderItems(currentStep.asyncHost, t.elEmpty)}
                </div>
              </div>

              {/* Box 3: Microtask Queue / Ready Queue */}
              <div
                className={`el-box el-box--priority ${
                  currentStep.activeTransfer === 'stack-to-priority' ||
                  currentStep.activeTransfer === 'host-to-priority'
                    ? 'el-box--highlight'
                    : ''
                }`}
              >
                <div className="el-box__header">
                  <Zap size={14} />
                  <span>{isJs ? t.elMicrotasks : t.elPyReadyQueue}</span>
                  <span className="el-box__count">{currentStep.priorityQueue.length}</span>
                </div>
                <div className="el-box__body">
                  {renderItems(currentStep.priorityQueue, t.elEmpty)}
                </div>
              </div>

              {/* Box 4: Macrotask Queue / Suspended Tasks */}
              <div
                className={`el-box el-box--secondary ${
                  currentStep.activeTransfer === 'host-to-secondary' ||
                  currentStep.activeTransfer === 'stack-to-secondary'
                    ? 'el-box--highlight'
                    : ''
                }`}
              >
                <div className="el-box__header">
                  <Clock size={14} />
                  <span>{isJs ? t.elMacrotasks : t.elPySuspended}</span>
                  <span className="el-box__count">{currentStep.secondaryQueue.length}</span>
                </div>
                <div className="el-box__body">
                  {renderItems(currentStep.secondaryQueue, t.elEmpty)}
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
                <option value={2200}>0.5x</option>
                <option value={1400}>1x</option>
                <option value={800}>1.5x</option>
                <option value={450}>2x</option>
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
